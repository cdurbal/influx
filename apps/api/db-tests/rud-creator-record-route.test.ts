// RUD commit 03 — RUD-T06 and RUD-T03.1 to RUD-T03.8 (jalons/rud/03.md; annexe.md; modele-archi.md §3;
// modele-secu.md S-1, S-8, S-10; 03 P7; 15 RG40, RG42; F0 4-i):
//   GET /v1/bo/accounts/:id                     the creator's legal name, alias, topics, handles,
//                                               pseudonyms, audience shares, profile state, decisions,
//                                               approved visuals (no bytes), inviter, under RG40;
//   GET /v1/bo/creators/:id/visuals/:visualId   the bytes of ONE approved visual, at the gesture, one
//                                               `profiles.visual_read` line (door of 0335).
// The next-entry labels of the nine queues (RUD-T06, RUD-T03.9) are asserted where each queue's decision is
// already tested (t14-backoffice-queue-route, t14-creator-queue-route, t14-verification-queue-route,
// campaign-review-route, team-selection-queue-route).
// The fixtures are COMMITTED (random identifiers, disposable local stack, like the other T14 files): the
// storefront, the identity, the lines, the audience, the visuals and the decisions are written by the local
// superuser with the triggers out of the way (the doors are not under test here, the reads are). Values are
// MARKED (`@pseudo_test`, a legal name, a contact, an address, a profile URL, a caption) and looked for in the
// raw answer (method of T1). Every row of the file is removed after it; internal profiles are deactivated.
import type { LightMyRequestResponse } from "fastify";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { localRoleUrl, type LoginRole } from "@influx/test-kit/db";
import {
  closeDatabase,
  createApiDatabase,
  type ApiDatabase,
} from "../src/db/index.ts";
import type { ObjectStore } from "../src/platform/storage.ts";
import { buildServer } from "../src/server.ts";
import {
  BACKOFFICE_ORIGIN,
  BACKOFFICE_SECRET,
  captureLogs,
  testApiConfig,
} from "../tests/helpers.ts";
import {
  actAsInternal,
  letterName,
  localSuperuser,
  sharedMigrationRole,
  testDataSet,
} from "./support.ts";

let database: ApiDatabase;
const internals: string[] = [];
const creators: string[] = [];

const DOOR = "profiles.read_creator_visual_for_agent(uuid, uuid, text)";

function localConnection(role: LoginRole) {
  return { url: localRoleUrl(role), role, tls: false };
}

function sha256(bytes: Buffer): Buffer {
  return createHash("sha256").update(bytes).digest();
}

type Internal = { accountId: string; name: string; session: string };

/** An active agent or admin with a backoffice session proven by TOTP (aal2). */
async function newInternal(role: "agent" | "admin"): Promise<Internal> {
  const accountId = randomUUID();
  const name = `Prenom${letterName(accountId.slice(0, 6))}`;
  const token = randomBytes(32);
  await sharedMigrationRole().begin(async (tx) => {
    await tx`
      insert into identity.accounts
        (id, auth_user_id, email, email_verified_at, country_code, preferred_language,
         display_name, is_adult_attested, adult_attested_at, declared_status)
      values (${accountId}, ${randomUUID()}, ${`rud-03-${role}-${accountId}@example.test`},
              now(), 'FR', 'fr', ${name}, true, now(), 'business')`;
    await tx`
      insert into identity.account_roles (account_id, role)
      values (${accountId}, ${role}::identity.account_role)`;
    await tx`
      insert into identity.agent_profiles
        (account_id, first_name, activated_at, mfa_enrolled_at, mfa_factor_id)
      values (${accountId}, ${name}, now(), now(), ${randomUUID()})`;
    await tx`
      insert into identity.sessions
        (token_hash, account_id, surface, mfa_method, user_agent_summary)
      values (${sha256(token)}, ${accountId}, 'backoffice', 'totp', 'firefox.linux')`;
  });
  internals.push(accountId);
  return { accountId, name, session: token.toString("base64url") };
}

type Creator = {
  accountId: string;
  alias: string;
  marks: Record<string, string>;
  /** Approved visuals, by place 1, 2, 3. */
  approved: string[];
  pending: string;
  rejected: string;
  withdrawn: string;
};

/**
 * A creator account invited by `inviter`, its storefront (published unless told), its legal identity and
 * contact, one line with its audience, three approved visuals placed 3, 1, 2 (the record orders them), a
 * pending, a rejected and a withdrawn visual, a published decision of queue 2 and a pending revision.
 */
async function newCreator(
  inviter: Internal,
  options: { published?: boolean } = {},
): Promise<Creator> {
  const accountId = randomUUID();
  const invitationId = randomUUID();
  const tag = letterName(accountId.slice(0, 8));
  const marks = {
    legalFirstName: `Rudfirst${tag}`,
    legalLastName: `Rudlast${tag}`,
    contactEmail: `rud03-contact-${tag.toLowerCase()}@example.test`,
    contactPhone: "+33612340003",
    addressLine: `RUD03 rue ${tag}`,
    city: `Rudville${tag}`,
    postalCode: "75093",
    profileUrl: `https://www.instagram.com/rud03url${tag.toLowerCase()}`,
    handle: `@pseudo_test_${tag.toLowerCase()}`,
    pseudonym: `Pseudo ${tag}`,
    caption: `rud03-caption-${tag}`,
  };
  const published = options.published !== false;
  const approved: string[] = [];
  let pending = "";
  let rejected = "";
  let withdrawn = "";
  let alias = "";
  await localSuperuser().begin(async (tx) => {
    await tx`set local session_replication_role = replica`;
    await tx`
      insert into backoffice.member_invitations
        (id, code_hash, email, proposed_role, preferred_language, created_by_account_id,
         created_at, expires_at, redeemed_at, account_id)
      values (${invitationId}, ${sha256(randomBytes(32))}, ${`rud-03-creator-${accountId}@example.test`},
              'creator', 'fr', ${inviter.accountId}, '2026-11-02T10:00:00Z', now() + interval '3 days',
              now(), ${accountId})`;
    await tx`
      insert into identity.accounts
        (id, auth_user_id, email, email_verified_at, country_code, preferred_language,
         is_adult_attested, adult_attested_at, declared_status, signup_invitation_id)
      values (${accountId}, ${randomUUID()}, ${`rud-03-creator-${accountId}@example.test`},
              now(), 'FR', 'fr', true, now(), 'individual', ${invitationId})`;
    await tx`
      insert into identity.account_roles (account_id, role) values (${accountId}, 'creator')`;
    const [profile] = await tx<{ alias: string }[]>`
      insert into profiles.creator_public_profiles
        (account_id, alias, residence_country_code, status, published_at, headline,
         primary_topic_code)
      values (${accountId}, profiles.new_creator_alias(), 'FR',
              ${published ? "published" : "pending_review"}::profiles.creator_profile_status,
              ${published ? new Date() : null}, 'Cuisine de saison et petits producteurs', 'food')
      returning alias`;
    alias = profile?.alias ?? "";
    await tx`
      insert into profiles.creator_identities
        (account_id, legal_first_name, legal_last_name, contact_email, contact_phone,
         address_line, postal_code, city, country_code, completeness_percent)
      values (${accountId}, ${marks.legalFirstName}, ${marks.legalLastName}, ${marks.contactEmail},
              ${marks.contactPhone}, ${marks.addressLine}, ${marks.postalCode}, ${marks.city}, 'FR',
              85)`;
    await tx`
      insert into profiles.creator_topics (account_id, slot, topic_code)
      values (${accountId}, 1, 'travel'), (${accountId}, 2, 'beauty')`;
    const [line] = await tx<{ id: string }[]>`
      insert into profiles.creator_social_accounts
        (account_id, network_code, is_primary, handle, pseudonym, profile_url, followers_count,
         posts_last_30_days, figures_measured_at)
      values (${accountId}, 'instagram', true, ${marks.handle}, ${marks.pseudonym},
              ${marks.profileUrl}, 52000, 11, '2026-10-01T09:00:00Z')
      returning id::text`;
    const lineId = line?.id ?? "";
    await tx`
      insert into profiles.creator_audience_countries
        (social_account_id, account_id, slot, country_code, share_percent)
      values (${lineId}, ${accountId}, 1, 'BE', 20), (${lineId}, ${accountId}, 0, 'FR', 60)`;
    await tx`
      insert into profiles.creator_audience_ages
        (social_account_id, account_id, age_band_code, share_percent)
      values (${lineId}, ${accountId}, '25_34', 40), (${lineId}, ${accountId}, '18_24', 30)`;
    await tx`
      insert into profiles.creator_audience_genders
        (social_account_id, account_id, gender_code, share_percent)
      values (${lineId}, ${accountId}, 'male', 30), (${lineId}, ${accountId}, 'female', 70)`;
    const visual = async (
      state: string,
      order: number | null,
      decided: boolean,
      reason: string | null,
    ): Promise<string> => {
      const [row] = await tx<{ id: string }[]>`
        insert into profiles.portfolio_items
          (account_id, state, display_order, received_bytes, byte_size, width, height, checksum,
           exif_stripped, stored_at, sla_due_at, escalate_at, caption, decided_by_account_id,
           decided_at, rejection_reason_code, retention_due_at, withdrawn_at)
        values (${accountId}, ${state}::profiles.portfolio_item_state, ${order}, 1000, 900,
                ${1000 + (order ?? 0)}, 1350, ${createHash("sha256").update(randomBytes(16)).digest("hex")},
                true, now() - interval '2 days', now() - interval '1 day', now(), ${marks.caption},
                ${decided ? inviter.accountId : null}, ${decided ? new Date() : null}, ${reason},
                ${state === "rejected" || state === "withdrawn" ? new Date(Date.now() + 864e5 * 30) : null},
                ${state === "withdrawn" ? new Date() : null})
        returning id::text`;
      return row?.id ?? "";
    };
    const third = await visual("approved", 3, true, null);
    const first = await visual("approved", 1, true, null);
    const second = await visual("approved", 2, true, null);
    approved.push(first, second, third);
    pending = await visual("pending", 4, false, null);
    rejected = await visual("rejected", null, true, "watermark");
    withdrawn = await visual("withdrawn", null, false, null);
    // a published decision of queue 2, by the inviter, before its deadline
    await tx`
      insert into profiles.creator_review_entries
        (account_id, kind, state, created_at, sla_due_at, escalate_at, decided_by_account_id,
         decided_at, closed_at)
      values (${accountId}, 'submission', 'published', '2026-11-03T09:00:00Z',
              '2026-11-04T09:00:00Z', '2026-11-05T09:00:00Z', ${inviter.accountId},
              '2026-11-03T15:00:00Z', '2026-11-03T15:00:00Z')`;
    // an open revision of the headline (07 RG9): « headline » waits for a decision
    const [entry] = await tx<{ id: string }[]>`
      insert into profiles.creator_review_entries
        (account_id, kind, created_at, sla_due_at, escalate_at)
      values (${accountId}, 'revision', now(), now() + interval '1 day', now() + interval '2 days')
      returning id::text`;
    await tx`
      insert into profiles.creator_field_revisions
        (account_id, field_code, proposed_value, creator_review_entry_id)
      values (${accountId}, 'creator.headline', ${JSON.stringify("Cuisine de saison")}::jsonb,
              ${entry?.id ?? null})`;
  });
  creators.push(accountId);
  return { accountId, alias, marks, approved, pending, rejected, withdrawn };
}

/** Storage in memory: what the route reads by the key of the database, and what it was asked for. */
function memoryStore(
  objects: Map<string, Uint8Array>,
): ObjectStore & { asked: string[] } {
  const asked: string[] = [];
  return {
    asked,
    write: async () => ({ ok: true, value: null }),
    remove: async () => ({ ok: true, value: null }),
    read: async (_bucket, key) => {
      asked.push(key);
      return { ok: true, value: objects.get(key) ?? null };
    },
  };
}

async function keyOf(itemId: string): Promise<string> {
  const [row] = await sharedMigrationRole()<{ object_key: string }[]>`
    select object_key from profiles.portfolio_items where id = ${itemId}`;
  return row?.object_key ?? "";
}

function app(storage?: ObjectStore) {
  return buildServer(testApiConfig(), {
    logDestination: captureLogs().destination,
    database,
    ...(storage === undefined ? {} : { storage }),
  });
}

type Server = ReturnType<typeof app>;

function get(
  server: Server,
  url: string,
  session: string,
): Promise<LightMyRequestResponse> {
  return server.inject({
    method: "GET",
    url,
    headers: {
      "x-influx-internal": BACKOFFICE_SECRET,
      origin: BACKOFFICE_ORIGIN,
      "x-request-id": randomUUID(),
      cookie: `__Host-influx-ops-session=${session}`,
    },
  });
}

/** The error body, its request id aside (it differs per request by design). */
function answer(response: LightMyRequestResponse) {
  const body = response.json<{ error?: Record<string, unknown> }>();
  return {
    status: response.statusCode,
    error: { ...body.error, requestId: null },
  };
}

type Line = {
  event: string;
  actor: string | null;
  payload: Record<string, unknown>;
};

/** The register lines whose subject is this account, in order. */
async function accountLines(accountId: string): Promise<Line[]> {
  return sharedMigrationRole()<Line[]>`
    select event_type as event, actor_account_id::text as actor, payload
      from audit.audit_events
     where subject_type = 'account' and subject_id::text = ${accountId}
     order by seq`;
}

type CreatorBlock = {
  networks: {
    handle: string | null;
    pseudonym: string | null;
    audienceShares: {
      dimension: string;
      code: string;
      sharePercent: number | null;
    }[];
  }[];
  portfolio: {
    deposited: number;
    pending: number;
    visuals: { id: string; order: number; width: number; height: number }[];
  };
  identity: {
    legalFirstName: string | null;
    legalLastName: string | null;
    alias: string | null;
  };
  topics: { primary: string | null; secondary: string[] };
  profile: {
    status: string;
    completenessPercent: number | null;
    changedFields: string[];
    decisions: Record<string, unknown>[];
    hasMoreDecisions: boolean;
  };
};
type Record_ = {
  invitation: {
    invitedBy: { accountId: string; displayName: string | null } | null;
    invitedAt: string;
  } | null;
  creator: CreatorBlock | null;
};

const visualUrl = (
  accountId: string,
  visualId: string,
  context = "account_record",
) => `/v1/bo/creators/${accountId}/visuals/${visualId}?context=${context}`;

/** Calls the door of 0335 inside a rolled-back transaction, as an internal; the SQLSTATE of a refusal. */
async function door(
  caller: Internal,
  role: "agent" | "admin",
  args: { account: string; item: string; context: string },
  aal: "aal1" | "aal2" = "aal2",
): Promise<{ code: string | null; rows: number }> {
  const sentinel = new Error("rollback");
  let rows = 0;
  try {
    await localSuperuser().begin(async (tx) => {
      await actAsInternal(
        tx,
        role === "agent" ? "influx_agent" : "influx_admin",
        { accountId: caller.accountId, role, aal },
        async () => {
          const found = await tx`
            select * from profiles.read_creator_visual_for_agent(
              ${args.account}::uuid, ${args.item}::uuid, ${args.context})`;
          rows = found.length;
        },
      );
      throw sentinel;
    });
  } catch (error) {
    if (error === sentinel) {
      return { code: null, rows };
    }
    return { code: (error as { code?: string }).code ?? "unknown", rows };
  }
  return { code: null, rows };
}

let agent: Internal;
let inviter: Internal;
let admin: Internal;
let creator: Creator;
let other: Creator;
let unpublished: Creator;

beforeAll(async () => {
  await testDataSet();
  database = createApiDatabase(
    {
      app: localConnection("influx_app"),
      auth: localConnection("influx_auth_login"),
      ops: localConnection("influx_ops_login"),
    },
    { info: () => undefined, warn: () => undefined, error: () => undefined },
  );
  agent = await newInternal("agent");
  inviter = await newInternal("agent");
  admin = await newInternal("admin");
  creator = await newCreator(inviter);
  other = await newCreator(inviter);
  unpublished = await newCreator(inviter, { published: false });
});

afterAll(async () => {
  if (creators.length > 0) {
    await localSuperuser().begin(async (tx) => {
      await tx`set local session_replication_role = replica`;
      await tx`delete from profiles.creator_field_revisions where account_id = any(${creators}::uuid[])`;
      await tx`delete from profiles.creator_review_entries where account_id = any(${creators}::uuid[])`;
      await tx`delete from profiles.portfolio_items where account_id = any(${creators}::uuid[])`;
    });
  }
  if (internals.length > 0) {
    await sharedMigrationRole()`
      update identity.agent_profiles
         set is_active = false, deactivated_at = now(), deactivated_by_account_id = account_id
       where account_id = any(${internals}::uuid[]) and is_active`;
  }
  await closeDatabase(database);
});

// ---------------------------------------------------------------------------------------------

describe("RUD-T06 GET /v1/bo/accounts/:id: the creator's identity in the record, under RG40 (E06-Q04, F0 4-i, S-8)", () => {
  it("RUD-T06 serves the legal name, alias, topics, handle, pseudonym, audience shares, state, decisions and visuals, the same for an agent and an admin", async () => {
    const server = app();
    const asAgent = await get(
      server,
      `/v1/bo/accounts/${creator.accountId}`,
      agent.session,
    );
    expect(asAgent.statusCode, asAgent.body).toBe(200);
    expect(asAgent.headers["cache-control"]).toBe("no-store");
    const block = asAgent.json<Record_>().creator;
    expect(block?.identity).toEqual({
      legalFirstName: creator.marks.legalFirstName,
      legalLastName: creator.marks.legalLastName,
      alias: creator.alias,
    });
    expect(block?.topics).toEqual({
      primary: "food",
      secondary: ["travel", "beauty"],
    });
    expect(block?.profile).toEqual({
      status: "published",
      completenessPercent: 85,
      changedFields: ["headline"],
      decisions: [
        {
          outcome: "published",
          decidedAt: "2026-11-03T15:00:00.000Z",
          decidedBy: {
            accountId: inviter.accountId,
            displayName: inviter.name,
          },
          late: false,
          reasonCode: null,
        },
      ],
      hasMoreDecisions: false,
    });
    expect(block?.networks).toHaveLength(1);
    expect(block?.networks[0]).toMatchObject({
      handle: creator.marks.handle,
      pseudonym: creator.marks.pseudonym,
      // countries by slot (the main one first), then age bands, then genders
      audienceShares: [
        { dimension: "country", code: "FR", sharePercent: 60 },
        { dimension: "country", code: "BE", sharePercent: 20 },
        { dimension: "age", code: "18_24", sharePercent: 30 },
        { dimension: "age", code: "25_34", sharePercent: 40 },
        { dimension: "gender", code: "female", sharePercent: 70 },
        { dimension: "gender", code: "male", sharePercent: 30 },
      ],
    });
    const asAdmin = await get(
      server,
      `/v1/bo/accounts/${creator.accountId}`,
      admin.session,
    );
    expect(asAdmin.json<Record_>().creator).toEqual(block);
  });

  it("RUD-T03.1 journals one `history.account_read` per opening, and nothing of its own", async () => {
    const server = app();
    const before = await accountLines(creator.accountId);
    const response = await get(
      server,
      `/v1/bo/accounts/${creator.accountId}`,
      agent.session,
    );
    expect(response.statusCode).toBe(200);
    const after = await accountLines(creator.accountId);
    expect(
      after.slice(before.length).map((line) => [line.event, line.actor]),
    ).toEqual([["history.account_read", agent.accountId]]);
  });

  it("RUD-T03.1 serves nothing when the journal of the opening fails (S-8: the answer leaves after the COMMIT)", async () => {
    const server = app();
    const sql = localSuperuser();
    const id = creator.accountId;
    await sql.unsafe(`
      create or replace function audit.rud03_refuse_journal() returns trigger
      language plpgsql as $f$ begin raise exception 'rud03 simulated journal failure'; end $f$`);
    await sql.unsafe(`
      create trigger rud03_refuse_journal before insert on audit.audit_events
      for each row when (new.subject_id = '${id}'::uuid and new.event_type = 'history.account_read')
      execute function audit.rud03_refuse_journal()`);
    let response: LightMyRequestResponse;
    try {
      response = await get(server, `/v1/bo/accounts/${id}`, agent.session);
    } finally {
      await sql.unsafe(
        "drop trigger if exists rud03_refuse_journal on audit.audit_events",
      );
      await sql.unsafe("drop function if exists audit.rud03_refuse_journal()");
    }
    expect(response.statusCode).toBeGreaterThanOrEqual(500);
    for (const value of [
      creator.marks.legalFirstName,
      creator.marks.legalLastName,
      creator.marks.handle,
      creator.marks.pseudonym,
      creator.alias,
    ]) {
      expect(response.body, value).not.toContain(value);
    }
  });

  it("RUD-T03.2 never serves the contact, the address, the profile URL nor a caption (S-8, charge brute)", async () => {
    const response = await get(
      app(),
      `/v1/bo/accounts/${creator.accountId}`,
      agent.session,
    );
    expect(response.statusCode).toBe(200);
    for (const key of [
      "contactEmail",
      "contactPhone",
      "addressLine",
      "city",
      "profileUrl",
      "caption",
    ]) {
      const value = creator.marks[key] ?? "";
      expect(response.body, key).not.toContain(value);
    }
    expect(response.body).not.toContain(creator.marks.postalCode);
    expect(response.body).not.toMatch(
      /object_?key|checksum|contact_?email|address_?line/i,
    );
  });

  it("RUD-T03.8 lists the approved visuals by their place, 8 at most, sides only: no caption, no key, no pending nor ended one", async () => {
    const response = await get(
      app(),
      `/v1/bo/accounts/${creator.accountId}`,
      agent.session,
    );
    const block = response.json<Record_>().creator;
    expect(block?.portfolio.visuals).toEqual([
      { id: creator.approved[0], order: 1, width: 1001, height: 1350 },
      { id: creator.approved[1], order: 2, width: 1002, height: 1350 },
      { id: creator.approved[2], order: 3, width: 1003, height: 1350 },
    ]);
    for (const id of [creator.pending, creator.rejected, creator.withdrawn]) {
      expect(response.body).not.toContain(id);
    }
    for (const id of creator.approved) {
      expect(response.body).not.toContain(await keyOf(id));
    }
  });

  it("serves the inviter and the date to the inviter and to an admin; another agent reads null (0142, EC-RUD-03-1)", async () => {
    const server = app();
    const expected = {
      invitedBy: { accountId: inviter.accountId, displayName: inviter.name },
      invitedAt: "2026-11-02T10:00:00.000Z",
    };
    for (const who of [inviter, admin]) {
      const response = await get(
        server,
        `/v1/bo/accounts/${creator.accountId}`,
        who.session,
      );
      expect(response.json<Record_>().invitation, who.name).toEqual(expected);
    }
    const colleague = await get(
      server,
      `/v1/bo/accounts/${creator.accountId}`,
      agent.session,
    );
    expect(colleague.json<Record_>().invitation).toBeNull();
  });
});

describe("RUD-T03 GET /v1/bo/creators/:id/visuals/:visualId: one visual at the gesture, journaled (RU-42, S-1)", () => {
  it("RUD-T03.6, RUD-T03.7 serves an approved visual of this account, one `profiles.visual_read` {context, item_id} line, never the key nor the caption", async () => {
    const objects = new Map<string, Uint8Array>();
    const store = memoryStore(objects);
    const server = app(store);
    const visualId = creator.approved[1] ?? "";
    const key = await keyOf(visualId);
    const bytes = randomBytes(1500);
    objects.set(key, bytes);
    const before = await accountLines(creator.accountId);
    const response = await get(
      server,
      visualUrl(creator.accountId, visualId),
      agent.session,
    );
    expect(response.statusCode, response.body).toBe(200);
    expect(response.headers["cache-control"]).toBe("no-store");
    expect(response.headers["x-content-type-options"]).toBe("nosniff");
    const image = response.json<{
      contentType: string;
      width: number;
      data: string;
    }>();
    expect(image.contentType).toBe("image/webp");
    expect(image.width).toBe(1002);
    expect(Buffer.from(image.data, "base64").equals(Buffer.from(bytes))).toBe(
      true,
    );
    // the key went to Storage, never to the answer nor its headers
    expect(store.asked).toEqual([key]);
    expect(response.body).not.toContain(key);
    expect(JSON.stringify(response.headers)).not.toContain(key);
    const lines = (await accountLines(creator.accountId)).slice(before.length);
    expect(lines).toEqual([
      {
        event: "profiles.visual_read",
        actor: agent.accountId,
        payload: { context: "account_record", item_id: visualId },
      },
    ]);
    expect(JSON.stringify(lines)).not.toContain(key);
    expect(JSON.stringify(lines)).not.toContain(creator.marks.caption);
  });

  it("RUD-T03.4 answers a pending, rejected, withdrawn, unknown visual, one of another account, and a brand or unknown account alike (404), no line, no Storage", async () => {
    const store = memoryStore(new Map());
    const server = app(store);
    const before = await accountLines(creator.accountId);
    const beforeOther = await accountLines(other.accountId);
    const unknown = answer(
      await get(server, visualUrl(randomUUID(), randomUUID()), agent.session),
    );
    expect(unknown.status).toBe(404);
    for (const [label, url] of [
      ["pending", visualUrl(creator.accountId, creator.pending)],
      ["rejected", visualUrl(creator.accountId, creator.rejected)],
      ["withdrawn", visualUrl(creator.accountId, creator.withdrawn)],
      ["unknown visual", visualUrl(creator.accountId, randomUUID())],
      // S-1: the visual of another account than the one the URL names
      [
        "another account's visual",
        visualUrl(creator.accountId, other.approved[0] ?? ""),
      ],
      [
        "internal account",
        visualUrl(admin.accountId, creator.approved[0] ?? ""),
      ],
    ] as const) {
      expect(answer(await get(server, url, agent.session)), label).toEqual(
        unknown,
      );
    }
    expect(store.asked).toEqual([]);
    expect(await accountLines(creator.accountId)).toEqual(before);
    expect(await accountLines(other.accountId)).toEqual(beforeOther);
  });

  it("RUD-T03.5 refuses `identified_search` on an unpublished storefront (404, no line) and an unknown context (400)", async () => {
    const server = app(memoryStore(new Map()));
    const before = await accountLines(unpublished.accountId);
    const refused = await get(
      server,
      visualUrl(
        unpublished.accountId,
        unpublished.approved[0] ?? "",
        "identified_search",
      ),
      agent.session,
    );
    expect(refused.statusCode).toBe(404);
    expect(await accountLines(unpublished.accountId)).toEqual(before);
    const odd = await get(
      server,
      visualUrl(creator.accountId, creator.approved[0] ?? "", "everywhere"),
      agent.session,
    );
    expect(odd.statusCode).toBe(400);
  });

  it("RUD-T03.5 the door: 22023 for an unknown context, 42501 outside aal2 or for an unpublished storefront under `identified_search`; served to an admin", async () => {
    const item = creator.approved[0] ?? "";
    expect(
      await door(agent, "agent", {
        account: creator.accountId,
        item,
        context: "elsewhere",
      }),
    ).toEqual({ code: "22023", rows: 0 });
    expect(
      await door(
        agent,
        "agent",
        { account: creator.accountId, item, context: "account_record" },
        "aal1",
      ),
    ).toEqual({ code: "42501", rows: 0 });
    expect(
      await door(agent, "agent", {
        account: unpublished.accountId,
        item: unpublished.approved[0] ?? "",
        context: "identified_search",
      }),
    ).toEqual({ code: "42501", rows: 0 });
    expect(
      await door(agent, "agent", {
        account: unpublished.accountId,
        item: unpublished.approved[0] ?? "",
        context: "account_record",
      }),
    ).toEqual({ code: null, rows: 1 });
    expect(
      await door(admin, "admin", {
        account: creator.accountId,
        item,
        context: "identified_search",
      }),
    ).toEqual({ code: null, rows: 1 });
  });

  it("RUD-T03.3 the door is executable by agent and admin only, owned by a NOLOGIN role without member, empty search_path", async () => {
    const sql = localSuperuser();
    const [fn] = await sql<
      {
        owner: string;
        definer: boolean;
        config: string[] | null;
        volatility: string;
      }[]
    >`
      select pg_catalog.pg_get_userbyid(p.proowner) as owner, p.prosecdef as definer,
             p.proconfig as config, p.provolatile::text as volatility
        from pg_catalog.pg_proc p
       where p.oid = ${DOOR}::regprocedure`;
    expect(fn).toEqual({
      owner: "influx_moderation_definer",
      definer: true,
      config: ['search_path=""'],
      volatility: "v",
    });
    const [owner] = await sql<{ login: boolean; members: number }[]>`
      select r.rolcanlogin as login,
             (select count(*)::int from pg_catalog.pg_auth_members m
               where m.roleid = r.oid and (m.inherit_option or m.set_option)) as members
        from pg_catalog.pg_roles r
       where r.rolname = 'influx_moderation_definer'`;
    expect(owner).toEqual({ login: false, members: 0 });
    const rows = await sql<{ role: string; allowed: boolean }[]>`
      select r as role, pg_catalog.has_function_privilege(r, ${DOOR}::regprocedure, 'EXECUTE') as allowed
        from unnest(array['influx_agent', 'influx_admin', 'influx_advertiser', 'influx_creator',
                          'influx_app', 'influx_worker']) r`;
    expect(
      Object.fromEntries(rows.map((row) => [row.role, row.allowed])),
    ).toEqual({
      influx_agent: true,
      influx_admin: true,
      influx_advertiser: false,
      influx_creator: false,
      influx_app: false,
      influx_worker: false,
    });
  });
});
