// L4C-03 (archives/jalons/l4c/03.md; l4c/modele.md §6, §7; 13 RG35, RG39 to RG47, RG83, RG109.4; 11 RG92; 15 RG36; 18
// TM3.6, T16, L4C-R1, L4C-R2): the decisions of queue 8 through fastify.inject(), straight to apps/api, the doors
// of 0410 and 0421 behind it, as agents of a backoffice session in aal2:
//   - L4C-R1: both acceptances there, an approval without the gesture is 409 `reveal` and writes nothing; with
//     it, a stale second factor is 403 reauthentication_required and writes nothing; a fresh one reveals;
//   - one acceptance: approved, the caller its owner, one line of the history, nothing revealed;
//   - RG109.4: approve and reject belong to the holder of the live claim (409 `claim`, the holder named);
//   - TM3.6: a refusal by a reason of the list of the entry's origin, `other` with a comment; the initiator
//     reads the reason (never the comment) whose neutral sentence the reasons route serves; the target party
//     reads nothing through read_own_introductions;
//   - L4C-R2: a reassignment by a typed reason, `other` with a comment, the history of two lines;
//   - the candidates of a reassignment, the reasons by origin;
//   - L4C-fix-7 (0424, L4CS-1; D50): reassign and its candidates belong to the owner or an admin, any other
//     agent gets the 404 of an unknown entry;
//   - 13 RG35: the agent who holds a party's account gets the 404 of an unknown entry on every route;
//   - T16: no key of a schema names an amount, a price, a rate or a budget.
// Accounts and entries COMMITTED by the local superuser, removed when the file ends with what the doors wrote.
import {
  approveIntroductionRequestSchema,
  approveIntroductionResponseSchema,
  introductionReasonsQuerySchema,
  introductionReasonsResponseSchema,
  introductionReassignCandidatesResponseSchema,
  reassignIntroductionRequestSchema,
  reassignIntroductionResponseSchema,
  rejectIntroductionRequestSchema,
  rejectIntroductionResponseSchema,
} from "@influx/contracts/backoffice-introductions";
import { CAMPAIGN_IDS } from "@influx/test-kit/db";
import type { LightMyRequestResponse } from "fastify";
import { randomInt, randomUUID } from "node:crypto";
import type postgres from "postgres";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { z } from "zod";
import { BACKOFFICE_ORIGIN, BACKOFFICE_SECRET } from "../tests/helpers.ts";
import {
  issuesOf,
  NIL,
  openReviewKit,
  type Internal,
  type ReviewKit,
} from "./campaign-review-kit.ts";
import { actAsMember, localSuperuser, testDataSet } from "./support.ts";

const PATH = "/v1/bo/introductions";
const ALIAS_CHARACTERS = "23456789BCDFGHJKLMNPQRSTVWXZ";
const PITCH =
  "Bonjour, notre marque aimerait construire avec vous une série de contenus autour de nos produits, " +
  "pour une campagne de printemps sur deux réseaux.";
const COMMENT =
  "Note interne L4C-03 : brief hors sujet, jamais montrée au membre.";

type Db = postgres.Sql | postgres.TransactionSql;
type Origin = "brand_contact_request" | "creator_application";
type Side = "advertiser" | "creator";
type Pair = { brand: string; creator: string };
type ErrorBody = { error: { code: string } };
type EntryState = {
  status: string;
  owner: string | null;
  revealed: boolean;
  reason: string | null;
  comment: string | null;
  owners: number;
  conversations: number;
};

let kit: ReviewKit;
let agent: Internal;
let colleague: Internal;
let ownerAgent: Internal;
let revealer: Internal;
const introductions: string[] = [];
const accounts: string[] = [];

let address = randomInt(0, 200);

function nextAddress(): string {
  address += 1;
  return `198.51.100.${(address % 250) + 1}`;
}

function call(
  method: "GET" | "POST",
  url: string,
  session: string | null,
  body?: object,
): Promise<LightMyRequestResponse> {
  return kit.server.inject({
    method,
    url,
    headers: {
      "x-influx-internal": BACKOFFICE_SECRET,
      origin: BACKOFFICE_ORIGIN,
      "x-request-id": randomUUID(),
      "x-real-ip": nextAddress(),
      ...(session === null
        ? {}
        : { cookie: `__Host-influx-ops-session=${session}` }),
    },
    ...(body === undefined ? {} : { payload: body }),
  });
}

function codeOf(response: LightMyRequestResponse): string {
  return response.json<ErrorBody>().error.code;
}

/** T16: no key names an amount, a price, a rate or a net (D48, D78). */
function expectNoAmountKey(value: unknown, path = "$"): void {
  if (Array.isArray(value)) {
    value.forEach((item, i) => expectNoAmountKey(item, `${path}[${i}]`));
  } else if (value !== null && typeof value === "object") {
    for (const [key, inner] of Object.entries(value)) {
      expect(
        /price|amount|budget|commission|currency|tariff|tarif|^fee/i.test(
          key,
        ) ||
          /percent/i.test(key) ||
          /^(net|rate)([A-Z_]|$)/.test(key),
        `${path}.${key}`,
      ).toBe(false);
      expectNoAmountKey(inner, `${path}.${key}`);
    }
  }
}

// the fixtures ------------------------------------------------------------------------------------

function randomAlias(): string {
  return Array.from(
    { length: 6 },
    () => ALIAS_CHARACTERS[randomInt(0, ALIAS_CHARACTERS.length)],
  ).join("");
}

async function newAccount(tx: Db, role: Side): Promise<string> {
  const id = randomUUID();
  await tx`
    insert into identity.accounts
      (id, auth_user_id, email, email_verified_at, country_code, preferred_language, display_name,
       is_adult_attested, adult_attested_at, declared_status)
    values (${id}, ${randomUUID()}, ${`l4c-03-${id}@example.test`}, now(), 'FR', 'fr',
            'L4C 03 Person', true, now(),
            ${role === "creator" ? "individual" : "business"})`;
  await tx`insert into identity.account_roles (account_id, role) values (${id}, ${role})`;
  accounts.push(id);
  return id;
}

async function newPair(tx: Db): Promise<Pair> {
  const brand = await newAccount(tx, "advertiser");
  const creator = await newAccount(tx, "creator");
  await tx`
    insert into profiles.advertiser_profiles (account_id, legal_name)
    values (${brand}, ${`L4C Trading ${brand.slice(0, 8)}`})`;
  await tx`
    insert into profiles.creator_public_profiles (account_id, alias, residence_country_code)
    values (${creator}, ${randomAlias()}, 'FR')`;
  return { brand, creator };
}

let sequence = randomInt(0, 900000);

function nextReference(): string {
  sequence += 1;
  return `MER-2097-${String(sequence % 1000000).padStart(6, "0")}`;
}

type EntryOptions = {
  origin?: Origin;
  brandAccepted?: boolean;
  creatorAccepted?: boolean;
  /** The agent who holds a live claim of the entry (`in_review`). */
  claimedBy?: string;
  /** Approved, this agent its owner (no line of the history). */
  approvedFor?: string;
};

/** An entry of queue 8 and the initiator's submission, written by the superuser. */
async function newEntry(options: EntryOptions = {}): Promise<{
  id: string;
  pair: Pair;
}> {
  const origin = options.origin ?? "brand_contact_request";
  const applies = origin === "creator_application";
  return localSuperuser().begin(async (tx) => {
    const pair = await newPair(tx);
    const [terms] = await tx<{ id: string }[]>`
      select id::text from identity.terms_in_force('terms_of_service', 'fr')`;
    if (terms === undefined) throw new Error("no CGU version in force");
    const brandAccepted = options.brandAccepted ?? false;
    const creatorAccepted = options.creatorAccepted ?? false;
    const [row] = await tx<{ id: string }[]>`
      insert into matching.introductions
        (reference, origin, advertiser_account_id, creator_account_id, campaign_id,
         advertiser_country_at_intro, creator_country_at_intro, status, sla_due_at,
         advertiser_accepted_at, advertiser_terms_version_id, creator_accepted_at,
         creator_terms_version_id, owner_agent_id, decided_at)
      values (${nextReference()}, ${origin}::matching.introduction_origin, ${pair.brand},
              ${pair.creator}, case when ${applies}::boolean then ${CAMPAIGN_IDS.a}::uuid end,
              'FR', 'FR',
              ${options.approvedFor === undefined ? "pending_review" : "approved"}::matching.introduction_status,
              now() + interval '2 hours',
              case when ${brandAccepted}::boolean then now() end,
              case when ${brandAccepted}::boolean then ${terms.id}::uuid end,
              case when ${creatorAccepted}::boolean then now() end,
              case when ${creatorAccepted}::boolean then ${terms.id}::uuid end,
              ${options.approvedFor ?? null}::uuid,
              case when ${options.approvedFor !== undefined}::boolean then now() end)
      returning id::text`;
    if (row === undefined) throw new Error("no introduction");
    introductions.push(row.id);
    await tx`
      insert into matching.interest_submissions
        (introduction_id, submitted_by_account_id, submitted_by_role, kind, campaign_id, attempt_no,
         pitch, accepts_gift, available_on_period, terms_version_id)
      values (${row.id}, ${applies ? pair.creator : pair.brand},
              ${applies ? "creator" : "advertiser"}, ${origin},
              ${applies ? CAMPAIGN_IDS.a : null}, ${applies ? 1 : null}, ${PITCH},
              ${applies ? true : null}, ${applies ? true : null}, ${terms.id})`;
    if (options.claimedBy !== undefined) {
      await claim(tx, row.id, options.claimedBy);
    }
    return { id: row.id, pair };
  });
}

/** A live claim of `holder` for an hour, written by the superuser. */
async function claim(tx: Db, id: string, holder: string): Promise<void> {
  await tx`
    update matching.introductions
       set status = 'in_review', claimed_by_agent_id = ${holder}, claimed_at = now(),
           claim_expires_at = now() + interval '1 hour'
     where id = ${id}`;
}

async function stateOf(id: string): Promise<EntryState> {
  const [row] = await localSuperuser()<EntryState[]>`
    select i.status::text as status, i.owner_agent_id::text as owner,
           i.identity_revealed_at is not null as revealed, i.rejection_reason_code as reason,
           i.rejection_comment as comment,
           (select count(*)::int from backoffice.ownership_assignments o
             where o.introduction_id = i.id) as owners,
           (select count(*)::int from messaging.conversations c
             where c.introduction_id = i.id) as conversations
      from matching.introductions i
     where i.id = ${id}`;
  if (row === undefined) throw new Error("no introduction");
  return row;
}

/**
 * The second factor of an internal's session aged by `seconds`, or proved again now when `renewed` (its guard
 * suspended in this transaction only).
 */
async function ageSecondFactor(
  internal: Internal,
  seconds: number,
  renewed = false,
): Promise<void> {
  await localSuperuser().begin(async (tx) => {
    await tx`alter table identity.sessions disable trigger sessions_guard_update`;
    await tx`
      update identity.sessions
         set created_at          = created_at          - make_interval(secs => ${seconds}),
             last_activity_at    = last_activity_at    - make_interval(secs => ${seconds}),
             idle_expires_at     = idle_expires_at     - make_interval(secs => ${seconds}),
             absolute_expires_at = absolute_expires_at - make_interval(secs => ${seconds}),
             mfa_verified_at     = case when ${renewed}::boolean then now()
                                        else mfa_verified_at - make_interval(secs => ${seconds}) end
       where account_id = ${internal.accountId}`;
    await tx`alter table identity.sessions enable trigger sessions_guard_update`;
  });
}

type OwnRead =
  | { outcome: "rows"; rows: Record<string, unknown>[] }
  | { outcome: "error"; code: string };

/** read_own_introductions() as the member of `side`, the way apps/api takes the role (0408, 0420). */
function ownRead(side: Side, accountId: string, id: string): Promise<OwnRead> {
  return localSuperuser().begin((tx) =>
    actAsMember(
      tx,
      side === "advertiser" ? "influx_advertiser" : "influx_creator",
      { accountId, role: side, aal: "aal1" },
      async (): Promise<OwnRead> => {
        try {
          const rows = await tx.savepoint((savepoint) =>
            savepoint.unsafe(
              "select r.* from matching.read_own_introductions($1::uuid) r",
              [id],
            ),
          );
          return {
            outcome: "rows",
            rows: [...rows] as Record<string, unknown>[],
          };
        } catch (error) {
          const code = (error as { code?: string }).code;
          if (code === undefined) throw error;
          return { outcome: "error", code };
        }
      },
    ),
  );
}

beforeAll(async () => {
  await testDataSet();
  kit = await openReviewKit();
  agent = await kit.newInternal("agent", "Alix");
  colleague = await kit.newInternal("agent", "Aabel");
  ownerAgent = await kit.newInternal("agent", "Capucine");
  revealer = await kit.newInternal("agent", "Eloi");
});

afterAll(async () => {
  await localSuperuser().begin(async (tx) => {
    await tx`set local session_replication_role = replica`;
    const ids = introductions;
    await tx`
      update identity.accounts set owner_agent_id = null where id = any(${accounts}::uuid[])`;
    const conversations = await tx<{ id: string }[]>`
      select id::text from messaging.conversations where introduction_id = any(${ids}::uuid[])`;
    const conversationIds = conversations.map((row) => row.id);
    await tx`delete from messaging.messages where conversation_id = any(${conversationIds}::uuid[])`;
    await tx`
      delete from messaging.conversation_channel_activity
       where conversation_id = any(${conversationIds}::uuid[])`;
    await tx`
      delete from messaging.conversation_reads where conversation_id = any(${conversationIds}::uuid[])`;
    await tx`
      delete from messaging.conversation_participants
       where conversation_id = any(${conversationIds}::uuid[])`;
    await tx`delete from messaging.conversations where id = any(${conversationIds}::uuid[])`;
    await tx`
      delete from backoffice.ownership_assignments
       where introduction_id = any(${ids}::uuid[])
          or deal_id in (select id from billing.deals where introduction_id = any(${ids}::uuid[]))`;
    await tx`delete from billing.deals where introduction_id = any(${ids}::uuid[])`;
    const outbox = await tx<{ id: string }[]>`
      select outbox_event_id::text as id from matching.introduction_emails
       where introduction_id = any(${ids}::uuid[]) and outbox_event_id is not null`;
    await tx`delete from matching.introduction_emails where introduction_id = any(${ids}::uuid[])`;
    await tx`delete from leads.outbox_events where id = any(${outbox.map((row) => row.id)}::bigint[])`;
    await tx`delete from identity.terms_acceptances where introduction_id = any(${ids}::uuid[])`;
    await tx`
      delete from matching.interest_submission_formats
       where submission_id in (select id from matching.interest_submissions
                                where introduction_id = any(${ids}::uuid[]))`;
    await tx`delete from matching.interest_submissions where introduction_id = any(${ids}::uuid[])`;
    await tx`delete from matching.introductions where id = any(${ids}::uuid[])`;
  });
  await kit?.close();
});

describe("L4C-03 L4C-R1 the reveal: an explicit gesture and a fresh second factor (13 RG43; fiche invariant 6)", () => {
  it("refuses an approval without the gesture (409 reveal) and a stale factor (403), writing nothing; a fresh one reveals", async () => {
    const entry = await newEntry({
      brandAccepted: true,
      creatorAccepted: true,
      claimedBy: revealer.accountId,
    });
    const untouched = await stateOf(entry.id);
    expect(untouched).toMatchObject({
      status: "in_review",
      owner: null,
      revealed: false,
      owners: 0,
      conversations: 0,
    });

    // no gesture: the base refuses before any write, the screen reads why
    for (const body of [undefined, {}, { confirmReveal: false }]) {
      const refused = await call(
        "POST",
        `${PATH}/${entry.id}/approve`,
        revealer.session,
        body,
      );
      expect(refused.statusCode, refused.body).toBe(409);
      expect(refused.headers["cache-control"]).toBe("no-store");
      expect(codeOf(refused)).toBe("conflict");
      expect(issuesOf(refused)).toEqual([
        { path: "reveal", issue: "reveal_confirmation_required" },
      ]);
      expect(refused.body).not.toMatch(/approve_introduction|SQL|matching\./);
    }
    expect(await stateOf(entry.id)).toEqual(untouched);

    // the gesture with a second factor of more than five minutes: 403, nothing written
    await ageSecondFactor(revealer, 301);
    const stale = await call(
      "POST",
      `${PATH}/${entry.id}/approve`,
      revealer.session,
      { confirmReveal: true },
    );
    expect(stale.statusCode, stale.body).toBe(403);
    expect(stale.headers["cache-control"]).toBe("no-store");
    expect(codeOf(stale)).toBe("reauthentication_required");
    expect(await stateOf(entry.id)).toEqual(untouched);

    // the same session proves its second factor again (a re-authentication): approved and revealed
    await ageSecondFactor(revealer, 0, true);
    const revealed = await call(
      "POST",
      `${PATH}/${entry.id}/approve`,
      revealer.session,
      { confirmReveal: true },
    );
    expect(revealed.statusCode, revealed.body).toBe(200);
    const answer = revealed.json<{
      outcome: string;
      conversationId: string | null;
    }>();
    expect(answer.outcome).toBe("revealed");
    expect(answer.conversationId).toMatch(/^[0-9a-f-]{36}$/);
    expect(await stateOf(entry.id)).toMatchObject({
      status: "approved",
      owner: revealer.accountId,
      revealed: true,
      conversations: 1,
    });
  });

  it("approves with one acceptance: the caller its owner, one line of its history, nothing revealed", async () => {
    const entry = await newEntry({
      brandAccepted: true,
      claimedBy: agent.accountId,
    });
    const approved = await call(
      "POST",
      `${PATH}/${entry.id}/approve`,
      agent.session,
    );
    expect(approved.statusCode, approved.body).toBe(200);
    expect(approved.headers["cache-control"]).toBe("no-store");
    expect(approved.json()).toEqual({
      outcome: "approved",
      conversationId: null,
    });
    expect(await stateOf(entry.id)).toMatchObject({
      status: "approved",
      owner: agent.accountId,
      revealed: false,
      owners: 1,
      conversations: 0,
    });
    // decided: a second approval reads the closed entry
    const again = await call(
      "POST",
      `${PATH}/${entry.id}/approve`,
      agent.session,
    );
    expect(again.statusCode, again.body).toBe(409);
    expect(issuesOf(again)).toEqual([{ path: "entry", issue: "entry_closed" }]);
  });
});

describe("L4C-03 RG109.4 approve and reject belong to the holder of the live claim (fiche invariant 1)", () => {
  it("answers a colleague 409 with the holder's name, an entry nobody holds 409 claim_not_held, writing nothing", async () => {
    const held = await newEntry({ claimedBy: agent.accountId });
    const before = await stateOf(held.id);
    for (const [route, body] of [
      ["approve", undefined],
      ["reject", { reasonCode: "off_brief" }],
    ] as const) {
      const refused = await call(
        "POST",
        `${PATH}/${held.id}/${route}`,
        colleague.session,
        body,
      );
      expect(refused.statusCode, `${route} ${refused.body}`).toBe(409);
      const issues = issuesOf(refused);
      expect(issues[0]).toEqual({ path: "claim", issue: "held_by_other" });
      expect(issues).toContainEqual({ path: "claim.holder", issue: "Alix" });
    }
    expect(await stateOf(held.id)).toEqual(before);

    const free = await newEntry();
    for (const [route, body] of [
      ["approve", undefined],
      ["reject", { reasonCode: "off_brief" }],
    ] as const) {
      const refused = await call(
        "POST",
        `${PATH}/${free.id}/${route}`,
        agent.session,
        body,
      );
      expect(refused.statusCode, `${route} ${refused.body}`).toBe(409);
      expect(issuesOf(refused)).toEqual([
        { path: "claim", issue: "claim_not_held" },
      ]);
    }
    expect((await stateOf(free.id)).status).toBe("pending_review");
  });
});

describe("L4C-03 TM3.6 a refusal by a reason of its list: the initiator reads it, the target nothing (fiche invariant 7)", () => {
  it("refuses a contact request by off_brief: the brand reads the reason, never the comment; the creator nothing", async () => {
    const entry = await newEntry({ claimedBy: agent.accountId });
    for (const [body, path, issue] of [
      [
        { reasonCode: "application_off_brief" },
        "reasonCode",
        "rejection_reason_invalid",
      ],
      [
        { reasonCode: "declined_by_party" },
        "reasonCode",
        "rejection_reason_invalid",
      ],
      [
        { reasonCode: "budget_mismatch" },
        "reasonCode",
        "rejection_reason_invalid",
      ],
      [{ reasonCode: "other" }, "comment", "rejection_comment_required"],
      [
        { reasonCode: "other", comment: "   " },
        "comment",
        "rejection_comment_required",
      ],
    ] as const) {
      const refused = await call(
        "POST",
        `${PATH}/${entry.id}/reject`,
        agent.session,
        body,
      );
      expect(refused.statusCode, refused.body).toBe(400);
      expect(issuesOf(refused)).toEqual([{ path, issue }]);
      expect(refused.body).not.toMatch(/reject_introduction|SQL|matching\./);
    }
    const missing = await call(
      "POST",
      `${PATH}/${entry.id}/reject`,
      agent.session,
      {},
    );
    expect(missing.statusCode, missing.body).toBe(400);
    expect(issuesOf(missing).map((item) => item.path)).toEqual(["reasonCode"]);
    expect((await stateOf(entry.id)).status).toBe("in_review");

    const rejected = await call(
      "POST",
      `${PATH}/${entry.id}/reject`,
      agent.session,
      { reasonCode: "off_brief", comment: COMMENT },
    );
    expect(rejected.statusCode, rejected.body).toBe(200);
    expect(rejected.headers["cache-control"]).toBe("no-store");
    expect(rejected.json()).toEqual({
      outcome: "rejected",
      reasonCode: "off_brief",
    });
    expect(await stateOf(entry.id)).toMatchObject({
      status: "rejected",
      reason: "off_brief",
      comment: COMMENT,
      owners: 0,
    });

    // the initiator reads the reason of its refusal, never the agent's comment
    const brand = await ownRead("advertiser", entry.pair.brand, entry.id);
    if (brand.outcome !== "rows") throw new Error(`brand: ${brand.code}`);
    expect(brand.rows).toHaveLength(1);
    expect(brand.rows[0]).toMatchObject({
      state: "rejected",
      reason_code: "off_brief",
    });
    expect(JSON.stringify(brand.rows)).not.toContain(COMMENT);
    // whose sentence is the one the agent read before refusing
    const reasons = await call(
      "GET",
      `${PATH}/reasons?origin=brand_contact_request`,
      agent.session,
    );
    expect(
      reasons
        .json<{
          reasons: { code: string; message: { fr: string; en: string } }[];
        }>()
        .reasons.find((reason) => reason.code === "off_brief")?.message,
    ).toEqual({
      fr: "INFLUXX n'a pas transmis cette demande. Ce créateur ne correspond pas à ce que vous décrivez.",
      en: "INFLUXX did not forward this request. This creator does not match what you describe.",
    });
    // the target party reads nothing: the answer of an introduction that does not exist
    expect(await ownRead("creator", entry.pair.creator, entry.id)).toEqual({
      outcome: "error",
      code: "42501",
    });
  });

  it("refuses an application by application_other with its comment: the creator reads the reason, the brand nothing", async () => {
    const entry = await newEntry({
      origin: "creator_application",
      claimedBy: agent.accountId,
    });
    for (const [body, path, issue] of [
      [{ reasonCode: "off_brief" }, "reasonCode", "rejection_reason_invalid"],
      [
        { reasonCode: "application_other" },
        "comment",
        "rejection_comment_required",
      ],
      [
        { reasonCode: "application_other", comment: "c".repeat(1001) },
        "comment",
        null,
      ],
    ] as const) {
      const refused = await call(
        "POST",
        `${PATH}/${entry.id}/reject`,
        agent.session,
        body,
      );
      expect(refused.statusCode, refused.body).toBe(400);
      const issues = issuesOf(refused);
      expect(issues.map((item) => item.path)).toEqual([path]);
      if (issue !== null) expect(issues[0]?.issue).toBe(issue);
    }
    const rejected = await call(
      "POST",
      `${PATH}/${entry.id}/reject`,
      agent.session,
      { reasonCode: "application_other", comment: COMMENT },
    );
    expect(rejected.statusCode, rejected.body).toBe(200);
    const creator = await ownRead("creator", entry.pair.creator, entry.id);
    if (creator.outcome !== "rows") throw new Error(`creator: ${creator.code}`);
    expect(creator.rows[0]).toMatchObject({
      state: "rejected",
      reason_code: "application_other",
    });
    expect(JSON.stringify(creator.rows)).not.toContain(COMMENT);
    expect(await ownRead("advertiser", entry.pair.brand, entry.id)).toEqual({
      outcome: "error",
      code: "42501",
    });
  });
});

describe("L4C-03 L4C-R2 a reassignment by a typed reason, the history kept (13 RG47; fiche invariant 8)", () => {
  it("refuses an untyped reason, `other` without a comment and the same owner; hands it over with two lines of history", async () => {
    const pending = await newEntry();
    const closed = await call(
      "POST",
      `${PATH}/${pending.id}/reassign`,
      agent.session,
      { newOwnerId: colleague.accountId, reasonCode: "workload" },
    );
    expect(closed.statusCode, closed.body).toBe(409);
    expect(issuesOf(closed)).toEqual([
      { path: "entry", issue: "entry_closed" },
    ]);

    const entry = await newEntry({
      brandAccepted: true,
      claimedBy: agent.accountId,
    });
    const approved = await call(
      "POST",
      `${PATH}/${entry.id}/approve`,
      agent.session,
    );
    expect(approved.statusCode, approved.body).toBe(200);

    for (const body of [
      { newOwnerId: colleague.accountId },
      { newOwnerId: colleague.accountId, reasonCode: "holiday" },
    ]) {
      const untyped = await call(
        "POST",
        `${PATH}/${entry.id}/reassign`,
        agent.session,
        body,
      );
      expect(untyped.statusCode, untyped.body).toBe(400);
      expect(issuesOf(untyped).map((item) => item.path)).toEqual([
        "reasonCode",
      ]);
    }
    for (const [body, path, issue] of [
      [
        { newOwnerId: colleague.accountId, reasonCode: "other" },
        "comment",
        "reassignment_comment_required",
      ],
      [
        { newOwnerId: agent.accountId, reasonCode: "workload" },
        "newOwnerId",
        "new_owner_unchanged",
      ],
      [
        { newOwnerId: entry.pair.brand, reasonCode: "workload" },
        "newOwnerId",
        "new_owner_conflict",
      ],
    ] as const) {
      const refused = await call(
        "POST",
        `${PATH}/${entry.id}/reassign`,
        agent.session,
        body,
      );
      expect(refused.statusCode, refused.body).toBe(400);
      expect(issuesOf(refused)).toEqual([{ path, issue }]);
    }
    expect(await stateOf(entry.id)).toMatchObject({
      owner: agent.accountId,
      owners: 1,
    });

    const handed = await call(
      "POST",
      `${PATH}/${entry.id}/reassign`,
      agent.session,
      {
        newOwnerId: colleague.accountId,
        reasonCode: "other",
        comment: "Reprise du portefeuille",
      },
    );
    expect(handed.statusCode, handed.body).toBe(200);
    expect(handed.headers["cache-control"]).toBe("no-store");
    expect(handed.json()).toEqual({
      owner: { accountId: colleague.accountId, displayName: "Aabel" },
      dealId: null,
      conversationId: null,
    });
    const history = await localSuperuser()<
      {
        agent: string;
        reason: string;
        comment: string | null;
        open: boolean;
        by: string | null;
      }[]
    >`
      select agent_account_id::text as agent, reason_code as reason, reason_comment as comment,
             unassigned_at is null as open, assigned_by_account_id::text as by
        from backoffice.ownership_assignments
       where introduction_id = ${entry.id}
       order by assigned_at, id`;
    expect(history).toEqual([
      {
        agent: agent.accountId,
        reason: "introduction_approved",
        comment: null,
        open: false,
        by: agent.accountId,
      },
      {
        agent: colleague.accountId,
        reason: "other",
        comment: "Reprise du portefeuille",
        open: true,
        by: agent.accountId,
      },
    ]);
    expect((await stateOf(entry.id)).owner).toBe(colleague.accountId);
  });

  it("L4C-fix-7 (L4CS-1; D50, 14 RG39) an agent neither owner nor masked gets the 404 of an unknown entry on the reassignment, to himself or to a third, and on its candidates; nothing written", async () => {
    const entry = await newEntry({ approvedFor: agent.accountId });
    const before = await stateOf(entry.id);
    for (const id of [entry.id, NIL]) {
      for (const [method, route, body] of [
        [
          "POST",
          "reassign",
          { newOwnerId: colleague.accountId, reasonCode: "workload" },
        ],
        [
          "POST",
          "reassign",
          { newOwnerId: revealer.accountId, reasonCode: "workload" },
        ],
        ["GET", "reassign-candidates", undefined],
      ] as const) {
        const refused = await call(
          method,
          `${PATH}/${id}/${route}`,
          colleague.session,
          body,
        );
        expect(refused.statusCode, `${route} ${id} ${refused.body}`).toBe(404);
        expect(codeOf(refused)).toBe("not_found");
      }
    }
    expect(before).toMatchObject({ owner: agent.accountId, owners: 0 });
    expect(await stateOf(entry.id)).toEqual(before);
  });

  it("lists the agents it may be handed to for its owner, never its owner nor a party's owner; a colleague gets the 404 (L4C-fix-7); a pending entry is closed to it", async () => {
    const entry = await newEntry({ approvedFor: agent.accountId });
    await localSuperuser()`
      update identity.accounts set owner_agent_id = ${revealer.accountId}
       where id = ${entry.pair.creator}`;
    // 0424 (L4CS-1; D50): the colleague, neither owner nor masked, was served the list, himself in it
    const colleagueList = await call(
      "GET",
      `${PATH}/${entry.id}/reassign-candidates`,
      colleague.session,
    );
    expect(colleagueList.statusCode, colleagueList.body).toBe(404);
    expect(codeOf(colleagueList)).toBe("not_found");
    const listed = await call(
      "GET",
      `${PATH}/${entry.id}/reassign-candidates`,
      agent.session,
    );
    expect(listed.statusCode, listed.body).toBe(200);
    expect(listed.headers["cache-control"]).toBe("no-store");
    const candidates = listed.json<{
      candidates: { accountId: string; firstName: string | null }[];
    }>().candidates;
    const ids = candidates.map((candidate) => candidate.accountId);
    expect(ids).not.toContain(agent.accountId);
    expect(ids).not.toContain(revealer.accountId);
    expect(ids).not.toContain(entry.pair.brand);
    expect(ids).not.toContain(entry.pair.creator);
    if (candidates.length < 200) {
      expect(candidates).toContainEqual({
        accountId: colleague.accountId,
        firstName: "Aabel",
      });
    }

    const pending = await newEntry();
    const closed = await call(
      "GET",
      `${PATH}/${pending.id}/reassign-candidates`,
      agent.session,
    );
    expect(closed.statusCode, closed.body).toBe(409);
    expect(issuesOf(closed)).toEqual([
      { path: "entry", issue: "entry_closed" },
    ]);
  });
});

describe("L4C-03 the reasons of a refusal by origin (13 RG83; 11 RG92)", () => {
  it("serves the active reasons of an origin in order, correctable or not, with the sentence the initiator reads", async () => {
    type Reason = {
      origin: string;
      code: string;
      position: number;
      correctable: boolean;
      requiresComment: boolean;
      message: { fr: string; en: string };
    };
    const read = async (query: string): Promise<Reason[]> => {
      const response = await call(
        "GET",
        `${PATH}/reasons${query}`,
        agent.session,
      );
      expect(response.statusCode, response.body).toBe(200);
      expect(response.headers["cache-control"]).toBe("no-store");
      return response.json<{ reasons: Reason[] }>().reasons;
    };
    const brand = await read("?origin=brand_contact_request");
    const codes = brand.map((reason) => reason.code);
    expect(
      brand.every((reason) => reason.origin === "brand_contact_request"),
    ).toBe(true);
    expect(codes).toEqual(
      expect.arrayContaining(["off_brief", "motive_insufficient", "other"]),
    );
    expect(codes).not.toContain("budget_mismatch");
    expect(codes).not.toContain("declined_by_party");
    expect(brand.map((reason) => reason.position)).toEqual(
      [...brand.map((reason) => reason.position)].sort((a, b) => a - b),
    );
    expect(brand.find((reason) => reason.code === "off_brief")).toMatchObject({
      correctable: true,
      requiresComment: false,
    });
    expect(brand.find((reason) => reason.code === "other")).toMatchObject({
      correctable: false,
      requiresComment: true,
      message: {
        fr: "INFLUXX n'a pas transmis cette demande. Elle ne peut pas être transmise en l'état.",
        en: "INFLUXX did not forward this request. It cannot be forwarded as it stands.",
      },
    });

    const application = await read("?origin=creator_application");
    expect(application.map((reason) => reason.code)).toContain(
      "application_off_brief",
    );
    expect(application.map((reason) => reason.code)).not.toContain(
      "application_rate_mismatch",
    );
    expect((await read("")).length).toBe(brand.length + application.length);
    expect(await read("?origin=influx_proposal")).toEqual([]);
    expectNoAmountKey(brand);

    const invalid = await call(
      "GET",
      `${PATH}/reasons?origin=budget`,
      agent.session,
    );
    expect(invalid.statusCode, invalid.body).toBe(400);
  });
});

describe("L4C-03 13 RG35: the agent who holds a party's account gets the 404 of an unknown entry (fiche invariant 3)", () => {
  it("answers 404 on every decision route, as for an unknown entry, and writes nothing", async () => {
    const entry = await newEntry({ approvedFor: agent.accountId });
    await localSuperuser()`
      update identity.accounts set owner_agent_id = ${ownerAgent.accountId}
       where id = ${entry.pair.brand}`;
    const before = await stateOf(entry.id);
    for (const id of [entry.id, NIL]) {
      for (const [method, route, body] of [
        ["POST", "approve", { confirmReveal: true }],
        ["POST", "reject", { reasonCode: "off_brief" }],
        [
          "POST",
          "reassign",
          { newOwnerId: ownerAgent.accountId, reasonCode: "workload" },
        ],
        ["GET", "reassign-candidates", undefined],
      ] as const) {
        const refused = await call(
          method,
          `${PATH}/${id}/${route}`,
          ownerAgent.session,
          body,
        );
        expect(refused.statusCode, `${route} ${id} ${refused.body}`).toBe(404);
        expect(codeOf(refused)).toBe("not_found");
      }
    }
    expect(await stateOf(entry.id)).toEqual(before);
  });
});

describe("L4C-03 T16: no schema of the decisions names an amount, a price, a rate or a budget (D48, D78)", () => {
  it("holds no such key in the JSON Schema of any request or answer", () => {
    for (const schema of [
      approveIntroductionRequestSchema,
      approveIntroductionResponseSchema,
      rejectIntroductionRequestSchema,
      rejectIntroductionResponseSchema,
      reassignIntroductionRequestSchema,
      reassignIntroductionResponseSchema,
      introductionReassignCandidatesResponseSchema,
      introductionReasonsQuerySchema,
      introductionReasonsResponseSchema,
    ]) {
      expectNoAmountKey(
        z.toJSONSchema(schema as z.ZodType, {
          io: "output",
          unrepresentable: "any",
        }),
      );
    }
  });
});
