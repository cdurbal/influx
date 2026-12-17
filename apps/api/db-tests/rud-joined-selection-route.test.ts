// RUD commit 08 — the shortlist joined to a request for a selection (RU-22) and the failures of the
// synchronisation by line (E21-Q02), 0338 (jalons/rud/08.md; rud-fiche.md invariants 4, 6, 9, 10, 12;
// jalons/rud/modele-archi.md §8; modele-secu.md S-4, S-7, RUD-T08.1 to RUD-T08.10; 10 RG61.1 to RG61.6,
// CA39.1 to CA39.5; 05 RG99 to RG101; 18 T14). Through fastify.inject(), straight to apps/api:
//   RUD-T08.7   (CA39.1, RG61.2, RG61.3) a joined list: the answer names no creator, the request is flagged
//               and its visible creators frozen in the order of the list; the register {campaign_id,
//               joined_count}, never a creator; neither the name of the list nor a note anywhere;
//   RUD-T08.5   itemsPerList at most, the creators added last;
//   RUD-T08.4   (RG61.4) a creator hidden at that instant is not joined; zero visible: flagged, no line;
//   RUD-T08.3   (RG61.4, CA39.2) a list of another brand or unknown: the 404 of an unknown address,
//               nothing written; CA39.5: `aliases` is a 400;
//   RUD-T08.6   (RG61.5, CA39.4) nothing to the outbox, matching, messaging nor a creator;
//   RUD-T08.9   (D85 (1), S-4 (2)) the lock of the brand held elsewhere: 429 after a second, a list joined;
//   RUD-T08.10  (CA39.3) the agent reads the frozen creators by alias under the one queue.entry_opened of
//               the opening, whatever became of the list; null without a list;
//   RUD-T08.2   (S-4 (4)) no right of a member role on the table, the agents read in aal2;
//   RUD-T08.1   POST /v1/bo/sync-failures/search: one line per pair in failure, codes only (never the
//               provider's message, its contact id nor an address), its filters, its cursor, no total;
//               the normal cases apart; a member refused.
// Accounts COMMITTED through campaign-review-kit.ts and creator-search-kit.ts; the lists, requests, blocks
// and synchronisation states of the file leave the stack when it ends.
import { randomUUID } from "node:crypto";
import type { LightMyRequestResponse } from "fastify";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  answer,
  openReviewKit,
  type Internal,
  type ReviewKit,
} from "./campaign-review-kit.ts";
import type { Member } from "./campaign-routes-kit.ts";
import {
  closeSearch,
  expectLockTimeoutRefusal,
  forgetSelections,
  HERE,
  openSearch,
  searchableCreator,
  searchableCreators,
  sendAsMember,
  sideEffectsOf,
  URL_SELECTION_REQUESTS,
  withSearchSetting,
  type SearchCreator,
} from "./creator-search-kit.ts";

const ENTRIES = "/v1/bo/team-selection/entries";
const SYNC_FAILURES = "/v1/bo/sync-failures/search";
const LIST_NAME = "RUD08 private list name";
const NOTE = "RUD08 private note";
const BLOCK_REASON = "rud_eight_block";

let kit: ReviewKit;
let agent: Internal;
let admin: Internal;
/** Four creators visible to every brand of the file (published, searchable). */
let creators: SearchCreator[];
const brands: Member[] = [];
/** The answer of an address that does not exist (T14.4), without its request id. */
let unknownAddress: string;

type Stored = {
  id: string;
  joined: boolean;
  creators: { creator: string; position: number }[];
};

let calls = 0;
function freshAddress(): string {
  calls += 1;
  return `10.78.${Math.floor(calls / 250)}.${(calls % 250) + 1}`;
}

function withoutRequestId(response: LightMyRequestResponse): string {
  return response.body.replace(/"requestId":"[^"]*"/, "");
}

async function newBrand(): Promise<Member> {
  const brand = await kit.newBrand();
  brands.push(brand);
  return brand;
}

const request = (brand: Member, body: unknown) =>
  sendAsMember(
    kit.server,
    brand,
    "POST",
    URL_SELECTION_REQUESTS,
    body,
    freshAddress(),
  );

/** A list of `brand` holding `members`, the first added last (the order of read_shortlist). */
async function newList(
  brand: Member,
  members: SearchCreator[],
): Promise<string> {
  const [row] = await kit.fx.migration<{ id: string }[]>`
    insert into search.shortlists (advertiser_account_id, name)
    values (${brand.accountId}, ${LIST_NAME}) returning id::text`;
  const id = row?.id ?? "";
  for (const [index, member] of members.entries()) {
    await kit.fx.migration`
      insert into search.shortlist_items (shortlist_id, creator_account_id, added_at, note)
      values (${id}, ${member.accountId}, now() - ${`${index} minutes`}::interval, ${NOTE})`;
  }
  return id;
}

/** The requests of `brand`, their flag and their frozen creators in their place. */
async function storedOf(brand: Member): Promise<Stored[]> {
  const rows = await kit.fx.migration<
    { id: string; joined: boolean; creators: Stored["creators"] | null }[]
  >`
    select r.id::text as id, r.selection_joined as joined,
           (select json_agg(json_build_object('creator', j.creator_account_id::text,
                                              'position', j.position) order by j.position)
              from search.selection_request_creators j where j.request_id = r.id) as creators
      from search.selection_requests r
     where r.advertiser_account_id = ${brand.accountId}
     order by r.created_at, r.id`;
  return rows.map((row) => ({ ...row, creators: row.creators ?? [] }));
}

const frozen = (members: SearchCreator[]) =>
  members.map((member, index) => ({
    creator: member.accountId,
    position: index + 1,
  }));

async function block(brand: Member, creator: SearchCreator): Promise<void> {
  await kit.fx.migration`
    insert into matching.block_reasons (code, label_key, available_to_side)
    values (${BLOCK_REASON}, ${`block.reason.${BLOCK_REASON}`}, 'any')
    on conflict (code) do nothing`;
  await kit.fx.migration`
    insert into matching.party_blocks
      (advertiser_account_id, creator_account_id, blocked_by_account_id, blocked_by_side,
       reason_code, comment)
    values (${brand.accountId}, ${creator.accountId}, ${brand.accountId}, 'advertiser',
            ${BLOCK_REASON}, 'RUD 08 why')`;
}

beforeAll(async () => {
  kit = await openReviewKit();
  agent = await kit.newInternal("agent", "Alix");
  admin = await kit.newInternal("admin", "Dominique");
  await openSearch(kit.fx);
  creators = await searchableCreators(kit.fx, 4);
  const owner = await newBrand();
  unknownAddress = withoutRequestId(
    await sendAsMember(
      kit.server,
      owner,
      "GET",
      "/v1/me/selection-requests-nothing",
      undefined,
      freshAddress(),
    ),
  );
  expect(unknownAddress).toContain('"not_found"');
});

afterAll(async () => {
  const ids = brands.map((brand) => brand.accountId);
  await kit.fx.migration`
    delete from matching.party_blocks where advertiser_account_id = any(${ids}::uuid[])`;
  // the reason of the file goes with its blocks: the base loads none at Lot 3 (L3E-T4)
  await kit.fx
    .migration`delete from matching.block_reasons where code = ${BLOCK_REASON}`;
  await forgetSelections(kit.fx, brands);
  await closeSearch(kit.fx);
  await kit.close();
});

describe("RUD-T08 the brand joins one of its shortlists (10 RG61.1 to RG61.6; S-4)", () => {
  it("RUD-T08.7 E09.3-T04, CA39.1: three visible creators frozen in the order of the list; the answer names none; the register {campaign_id, joined_count} without a creator; neither the list's name nor a note anywhere", async () => {
    const brand = await newBrand();
    const members = creators.slice(0, 3);
    const list = await newList(brand, members);
    const response = await request(brand, { filters: HERE, shortlistId: list });
    expect(response.statusCode, response.body).toBe(200);
    expect(Object.keys(response.json() as object).sort()).toEqual([
      "answerBy",
      "state",
    ]);
    for (const member of members) {
      expect(response.body).not.toContain(member.alias);
      expect(response.body).not.toContain(member.accountId);
    }
    expect(response.body).not.toContain(list);
    const [stored] = await storedOf(brand);
    expect(stored).toMatchObject({ joined: true, creators: frozen(members) });
    const register = await kit.register(
      stored?.id ?? "",
      "search.selection_requested",
    );
    expect(register.map((line) => line.payload)).toEqual([
      { campaign_id: null, joined_count: 3 },
    ]);
    const [traces] = await kit.fx.migration<{ n: number }[]>`
      select count(*)::int as n from audit.audit_events e
       where e.subject_id = ${stored?.id ?? ""}
         and (e.payload::text like ${`%${LIST_NAME}%`} or e.payload::text like ${`%${NOTE}%`}
              or e.payload::text like ${`%${members[0]?.accountId ?? "none"}%`})`;
    expect(traces?.n).toBe(0);
  });

  it("RUD-T08.5 RG61.3: itemsPerList at most, the creators added last; a request without a list is not flagged and joins nothing", async () => {
    const brand = await newBrand();
    const list = await newList(brand, creators.slice(0, 3));
    const [limits] = await kit.fx.migration<
      { value: Record<string, number> }[]
    >`
      select value from search.search_settings where key = 'selection_limits'`;
    await withSearchSetting(
      kit.fx,
      "selection_limits",
      { ...limits?.value, itemsPerList: 2 },
      async () => {
        const response = await request(brand, {
          filters: HERE,
          shortlistId: list,
        });
        expect(response.statusCode, response.body).toBe(200);
      },
    );
    const plain = await request(brand, { filters: HERE });
    expect(plain.statusCode, plain.body).toBe(200);
    const stored = await storedOf(brand);
    expect(
      stored.map(({ joined, creators: rows }) => ({ joined, rows })),
    ).toEqual([
      { joined: true, rows: frozen(creators.slice(0, 2)) },
      { joined: false, rows: [] },
    ]);
  });

  it("RUD-T08.4 RG61.4: a creator hidden from the brand at that instant is not joined; a list all hidden, or empty, is accepted, flagged, without a line", async () => {
    const brand = await newBrand();
    const [first, second] = creators as [SearchCreator, SearchCreator];
    const list = await newList(brand, [first, second]);
    const empty = await newList(brand, []);
    await block(brand, second);
    for (const shortlistId of [list, empty]) {
      const response = await request(brand, { filters: HERE, shortlistId });
      expect(response.statusCode, response.body).toBe(200);
    }
    await block(brand, first);
    const hidden = await request(brand, { filters: HERE, shortlistId: list });
    expect(hidden.statusCode, hidden.body).toBe(200);
    const stored = await storedOf(brand);
    expect(
      stored.map(({ joined, creators: rows }) => ({ joined, rows })),
    ).toEqual([
      { joined: true, rows: frozen([first]) },
      { joined: true, rows: [] },
      { joined: true, rows: [] },
    ]);
  });

  it("RUD-T08.3 CA39.2, CA39.5: a list of another brand or unknown answers byte for byte as an unknown address, nothing written; `aliases`, a malformed id: 400", async () => {
    const brand = await newBrand();
    const stranger = await newBrand();
    const theirs = await newList(stranger, creators.slice(0, 2));
    const [before] = await kit.fx.migration<{ n: number }[]>`
      select count(*)::int as n from audit.audit_events
       where event_type = 'search.selection_requested' and actor_account_id = ${brand.accountId}`;
    for (const shortlistId of [theirs, randomUUID()]) {
      const refused = await request(brand, { filters: HERE, shortlistId });
      expect(refused.statusCode, refused.body).toBe(404);
      expect(withoutRequestId(refused)).toBe(unknownAddress);
    }
    for (const body of [
      { filters: HERE, aliases: [creators[0]?.alias] },
      { filters: HERE, shortlistId: "not-a-uuid" },
      { filters: HERE, shortlistId: theirs, creators: [] },
    ]) {
      const refused = await request(brand, body);
      expect(refused.statusCode, JSON.stringify(body)).toBe(400);
      expect(kit.fx.errorBody(refused).code).toBe("validation_failed");
    }
    expect(await storedOf(brand)).toEqual([]);
    const [after] = await kit.fx.migration<{ n: number }[]>`
      select count(*)::int as n from audit.audit_events
       where event_type = 'search.selection_requested' and actor_account_id = ${brand.accountId}`;
    expect(after?.n).toBe(before?.n);
  });

  it("RUD-T08.6 RG61.5, CA39.4: a joined list writes nothing to the outbox, matching, messaging nor a creator", async () => {
    const brand = await newBrand();
    const members = creators.slice(0, 2);
    const list = await newList(brand, members);
    const digests = () => kit.fx.migration<{ digest: string }[]>`
      select md5(p::text) as digest from profiles.creator_public_profiles p
       where p.account_id = any(${members.map((m) => m.accountId)}::uuid[])
       order by p.account_id`;
    const before = {
      side: await sideEffectsOf(kit.fx),
      creators: await digests(),
    };
    const response = await request(brand, { filters: HERE, shortlistId: list });
    expect(response.statusCode, response.body).toBe(200);
    expect({
      side: await sideEffectsOf(kit.fx),
      creators: await digests(),
    }).toEqual(before);
  });

  it("RUD-T08.9 D85 (1): the lock of the brand's requests held elsewhere, a list joined: 429 after a second, nothing written", async () => {
    const brand = await newBrand();
    const list = await newList(brand, creators.slice(0, 2));
    await expectLockTimeoutRefusal(
      kit.fx,
      `search.selection_requests:${brand.accountId}`,
      () => request(brand, { filters: HERE, shortlistId: list }),
    );
    expect(await storedOf(brand)).toEqual([]);
  });
});

describe("RUD-T08.10 the agent reads the frozen selection in queue 9 (CA39.3; RG40)", () => {
  it("serves the joined creators by alias in their place under ONE queue.entry_opened, whatever became of the list; null without a list, [] when none was visible", async () => {
    const brand = await newBrand();
    const members = creators.slice(1, 4);
    const list = await newList(brand, members);
    const empty = await newList(brand, []);
    for (const body of [
      { filters: HERE, shortlistId: list },
      { filters: HERE },
      { filters: HERE, shortlistId: empty },
    ]) {
      expect((await request(brand, body)).statusCode).toBe(200);
    }
    // CA39.3: the list emptied, then deleted, after the deposit
    await kit.fx
      .migration`delete from search.shortlist_items where shortlist_id = ${list}`;
    await kit.fx.migration`delete from search.shortlists where id = ${list}`;
    const [joined, plain, none] = await storedOf(brand);
    const opened = async (id: string) => {
      const response = await kit.bo(
        "POST",
        `${ENTRIES}/${id}/open`,
        agent.session,
      );
      expect(response.statusCode, response.body).toBe(200);
      return response;
    };
    const response = await opened(joined?.id ?? "");
    const body = response.json() as {
      request: { joinedSelection: unknown };
    };
    expect(body.request.joinedSelection).toEqual({
      creators: members.map((member) => ({
        accountId: member.accountId,
        alias: member.alias,
      })),
    });
    expect(response.body).not.toContain(LIST_NAME);
    expect(response.body).not.toContain(NOTE);
    expect(
      await kit.register(joined?.id ?? "", "queue.entry_opened"),
    ).toHaveLength(1);
    const plainBody = (await opened(plain?.id ?? "")).json() as {
      request: { joinedSelection: unknown };
    };
    expect(plainBody.request.joinedSelection).toBeNull();
    const noneBody = (await opened(none?.id ?? "")).json() as {
      request: { joinedSelection: unknown };
    };
    expect(noneBody.request.joinedSelection).toEqual({ creators: [] });
  });
});

describe("RUD-T08.2 the table of the frozen creators (S-4 (4); T2)", () => {
  it("gives no right to a member nor an execution role, a SELECT in aal2 to the agents, an INSERT to the door's owner alone; a restrictive member policy", async () => {
    const rights = await kit.fx.migration<{ role: string; rights: string }[]>`
      select r.rolname as role,
             concat_ws(',',
               case when has_any_column_privilege(r.oid, 'search.selection_request_creators', 'SELECT')
                    then 'select' end,
               case when has_any_column_privilege(r.oid, 'search.selection_request_creators', 'INSERT')
                    then 'insert' end,
               case when has_any_column_privilege(r.oid, 'search.selection_request_creators', 'UPDATE')
                    then 'update' end,
               case when has_table_privilege(r.oid, 'search.selection_request_creators', 'DELETE')
                    then 'delete' end) as rights
        from pg_catalog.pg_roles r
       where r.rolname in ('influx_advertiser', 'influx_creator', 'influx_agent', 'influx_admin',
                           'influx_app', 'influx_worker', 'influx_creator_search_definer',
                           'influx_privacy_definer', 'anon', 'authenticated', 'service_role')
       order by r.rolname`;
    expect(
      Object.fromEntries(rights.map((row) => [row.role, row.rights])),
    ).toEqual({
      anon: "",
      authenticated: "",
      influx_admin: "select",
      influx_advertiser: "",
      influx_agent: "select",
      influx_app: "",
      influx_creator: "",
      influx_creator_search_definer: "insert",
      influx_privacy_definer: "select,delete",
      influx_worker: "",
      service_role: "",
    });
    const policies = await kit.fx.migration<
      { name: string; permissive: boolean; qual: string }[]
    >`
      select p.polname as name, p.polpermissive as permissive,
             coalesce(pg_catalog.pg_get_expr(p.polqual, p.polrelid), '') as qual
        from pg_catalog.pg_policy p
       where p.polrelid = 'search.selection_request_creators'::regclass
       order by p.polname`;
    expect(
      policies.find((p) => p.name.endsWith("_no_member_access")),
    ).toMatchObject({
      permissive: false,
      qual: "false",
    });
    expect(
      policies.find((p) => p.name.endsWith("_internal_select"))?.qual,
    ).toContain("has_aal2()");
  });
});

// RUD-T08.1: the failures of the synchronisation by line ---------------------------------------------------

describe("RUD-T08.1 POST /v1/bo/sync-failures/search (E21-Q02; 05 RG99 to RG101; S-7)", () => {
  let brand: Member;
  // a fourth pair in failure, so that a page of three always has a next page, whatever else the database holds
  let otherBrand: Member;
  let creator: SearchCreator;
  const provider = {
    message: "RUD08 provider says the address bounced",
    contact: "rud08-provider-contact-id",
  };
  type Page = {
    asOf: string;
    items: Record<string, unknown>[];
    nextCursor: string | null;
    summary: {
      failed: { brevo: number; apollo: number };
      oldestAt: string | null;
      normalCases: { brevo: number; apollo: number };
    };
  };
  let before: Page["summary"];

  const search = async (who: Internal, body: object = {}) => {
    const response = await kit.bo("POST", SYNC_FAILURES, who.session, body);
    expect(response.statusCode, response.body).toBe(200);
    expect(response.headers["cache-control"]).toBe("no-store");
    return { response, page: response.json() as Page };
  };

  beforeAll(async () => {
    before = (await search(agent)).page.summary;
    brand = await newBrand();
    otherBrand = await newBrand();
    creator = await searchableCreator(kit.fx);
    // the oldest attempts of the stack: these lines lead every page
    await kit.fx.migration`
      insert into leads.contact_sync_states
        (account_id, destination, last_attempt_at, last_status, last_error_code, external_contact_id)
      values (${brand.accountId}, 'brevo_contact', '2001-01-01T00:00:01Z', 'failed', 'brevo.rejected',
              ${provider.contact}),
             (${brand.accountId}, 'apollo_contact', '2001-01-01T00:00:02Z', 'failed',
              'apollo_settings_invalid', null),
             (${creator.accountId}, 'brevo_contact', '2001-01-01T00:00:03Z', 'failed',
              'brevo.rud08_unknown', null),
             (${creator.accountId}, 'apollo_contact', '2001-01-01T00:00:04Z', 'skipped',
              'no_consent', null),
             (${otherBrand.accountId}, 'brevo_contact', '2001-01-01T00:00:05Z', 'failed',
              'brevo.rejected', null)
      on conflict (account_id, destination) do update
        set last_attempt_at = excluded.last_attempt_at, last_status = excluded.last_status,
            last_error_code = excluded.last_error_code,
            external_contact_id = excluded.external_contact_id`;
    const event = randomUUID();
    await kit.fx.migration`
      insert into leads.outbox_events
        (event_id, event_type, destination, subject_key, payload, idempotency_key, status,
         attempts, last_error_code, last_error_message, provider_contact_id, completed_at)
      values (${event}, 'lead.created', 'brevo_contact', ${`account:${brand.accountId}`},
              jsonb_build_object('event_id', ${event}::uuid), ${`lead.created:${event}`},
              'failed', 4, 'brevo.rejected', ${provider.message}, ${provider.contact}, now())`;
  });

  afterAll(async () => {
    const ids = [brand.accountId, otherBrand.accountId, creator.accountId];
    await kit.fx.migration`
      delete from leads.outbox_events
       where subject_key = any(${ids.map((id) => `account:${id}`)}::text[])`;
    await kit.fx.migration`
      delete from leads.contact_sync_states where account_id = any(${ids}::uuid[])`;
  });

  it("serves one line per pair in failure, oldest first, its cause in clear and its attempts; codes only, never the provider's message, its contact id nor an address; the normal case apart", async () => {
    const { response, page } = await search(agent, { limit: 3 });
    expect(Object.keys(page).sort()).toEqual([
      "asOf",
      "items",
      "nextCursor",
      "summary",
    ]);
    expect(page.items).toEqual([
      {
        accountId: brand.accountId,
        role: "advertiser",
        publicName: expect.any(String),
        destination: "brevo",
        cause: "address_refused",
        setting: null,
        attempts: 4,
        lastAttemptAt: "2001-01-01T00:00:01.000Z",
      },
      {
        accountId: brand.accountId,
        role: "advertiser",
        publicName: expect.any(String),
        destination: "apollo",
        cause: "configuration_missing",
        setting: "apollo_settings",
        attempts: null,
        lastAttemptAt: "2001-01-01T00:00:02.000Z",
      },
      {
        accountId: creator.accountId,
        role: "creator",
        publicName: creator.alias,
        destination: "brevo",
        cause: "other_failure",
        setting: null,
        attempts: null,
        lastAttemptAt: "2001-01-01T00:00:03.000Z",
      },
    ]);
    expect(page.nextCursor).not.toBeNull();
    // the next page opens on the fourth seeded pair, the next oldest attempt after the three above
    const next = (
      await search(agent, { limit: 3, cursor: page.nextCursor ?? "" })
    ).page;
    expect(next.items[0]).toMatchObject({
      accountId: otherBrand.accountId,
      destination: "brevo",
      lastAttemptAt: "2001-01-01T00:00:05.000Z",
    });
    for (const text of [
      provider.message,
      provider.contact,
      "@",
      "rud08_unknown",
    ]) {
      expect(response.body, text).not.toContain(text);
    }
    expect(page.summary.failed.brevo - before.failed.brevo).toBe(3);
    expect(page.summary.failed.apollo - before.failed.apollo).toBe(1);
    expect(page.summary.normalCases.apollo - before.normalCases.apollo).toBe(1);
    expect(page.summary.oldestAt).toBe("2001-01-01T00:00:01.000Z");
    expect(Object.keys(page.summary).sort()).toEqual([
      "failed",
      "normalCases",
      "oldestAt",
    ]);
  });

  it("filters by destination and by cause, pages by an opaque cursor without a total; refuses a forged cursor, a limit beyond 50, another key", async () => {
    const first = (await search(admin, { limit: 1 })).page;
    expect(first.items[0]).toMatchObject({ destination: "brevo" });
    const second = (
      await search(admin, { limit: 1, cursor: first.nextCursor ?? "" })
    ).page;
    expect(second.items[0]).toMatchObject({
      accountId: brand.accountId,
      destination: "apollo",
    });
    expect(
      (await search(agent, { destination: "apollo", limit: 1 })).page.items[0],
    ).toMatchObject({
      accountId: brand.accountId,
      cause: "configuration_missing",
    });
    expect(
      (
        await search(agent, {
          cause: "other_failure",
          destination: "brevo",
          limit: 1,
        })
      ).page.items[0],
    ).toMatchObject({ accountId: creator.accountId });
    expect(
      (await search(agent, { cause: "address_refused", limit: 1 })).page
        .items[0],
    ).toMatchObject({ accountId: brand.accountId, destination: "brevo" });
    const forged = Buffer.from(
      JSON.stringify({
        t: "yesterday",
        a: brand.accountId,
        d: "brevo_contact",
      }),
    ).toString("base64url");
    for (const body of [
      { cursor: "nonsense" },
      { cursor: forged },
      { limit: 51 },
      { limit: 0 },
      { cause: "synced" },
      { total: true },
    ]) {
      const refused = await kit.bo("POST", SYNC_FAILURES, agent.session, body);
      expect(refused.statusCode, JSON.stringify(body)).toBe(400);
    }
  });

  it("RUK-06a names the missing setting of a configuration incident (05 RG160 point 4), null on another cause", async () => {
    const missing = (
      await search(agent, {
        cause: "configuration_missing",
        destination: "apollo",
        limit: 1,
      })
    ).page.items[0];
    expect(missing).toMatchObject({
      accountId: brand.accountId,
      cause: "configuration_missing",
      setting: "apollo_settings",
    });
    const refused = (
      await search(agent, { cause: "address_refused", limit: 1 })
    ).page.items[0];
    expect(refused).toMatchObject({
      accountId: brand.accountId,
      cause: "address_refused",
      setting: null,
    });
  });

  it("refuses a member session (401) and the web surface (404), without a session (401)", async () => {
    const member = await kit.memberSession();
    expect(answer(await kit.bo("POST", SYNC_FAILURES, null, {})).status).toBe(
      401,
    );
    expect(answer(await kit.bo("POST", SYNC_FAILURES, member, {})).status).toBe(
      401,
    );
    expect(
      answer(
        await kit.bo(
          "POST",
          SYNC_FAILURES,
          member,
          {},
          {
            surface: "web",
            cookie: "__Host-influx-session",
          },
        ),
      ).status,
    ).toBe(404);
  });
});
