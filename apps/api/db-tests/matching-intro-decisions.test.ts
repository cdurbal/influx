// L4A-10 (L4A-T10; jalons/l4a/10.md; modele §2, §7; 13 RG41 to RG48, RG74; 03 C(18), C(22); 18 T18
// b) c)): the decision of an entry of queue 8 and the reassignment of its owner (0410).
// - Approve: the holder of the live claim, aal2, no conflict of interest, both parties active; one
//   valid acceptance missing: approved, its owner, its instant, its ownership line, the invitation to
//   the party without one, nothing revealed. Both present (RG43): refused before any write without
//   the explicit confirmation; with it and a fresh second factor of the request's own session, the
//   reveal of 0408 in the same transaction; introduction.approved {reveal_confirmed, second_factor_at}.
// - Reject: a reason of list A of the origin, never declined_by_party, the comment other requires;
//   the e-mail to the initiator alone, the target party at zero rows; the comment read by nobody.
// - Reassign: a reason of 13 RG47, the history kept, the deal and the conversation following after
//   the reveal; introduction.reassigned.
// Each case runs in a rolled-back transaction of the local superuser, which writes the fixtures
// outside the guards and acts as apps/api does (influx_app, then the internal or member role). now()
// is the instant of that transaction: a claim written in it with an expiry an hour later is live.
import {
  accountIdOf,
  CAMPAIGN_IDS,
  inRolledBackTransaction,
  type UserContext,
} from "@influx/test-kit/db";
import { randomInt, randomUUID } from "node:crypto";
import type postgres from "postgres";
import { beforeAll, describe, expect, it } from "vitest";
import {
  actAsInternal,
  actAsMember,
  bindRequestSession,
  localSuperuser,
  testDataSet,
} from "./support.ts";

type Tx = postgres.TransactionSql;
type Db = postgres.Sql | postgres.TransactionSql;
type Row = Record<string, unknown>;
type Parameter = postgres.ParameterOrJSON<never> | null | undefined;
type Origin = "brand_contact_request" | "creator_application";
type Side = "advertiser" | "creator";
type Internal = "agent" | "admin";

const agentA = accountIdOf("agent", "a");
const agentB = accountIdOf("agent", "b");
const adminA = accountIdOf("admin", "a");

const INSUFFICIENT_PRIVILEGE = "42501";
const LOCK_NOT_AVAILABLE = "55P03";
const LONG_COMMENT = "c".repeat(1001);

type Outcome<T> =
  | { outcome: "rows"; rows: T[] }
  | { outcome: "error"; code: string; detail: string | undefined };

/** One statement in a savepoint of `tx`: its rows, or its SQLSTATE and detail. */
async function run<T = Row>(
  tx: Tx,
  statement: string,
  parameters: readonly Parameter[] = [],
): Promise<Outcome<T>> {
  try {
    const rows = await tx.savepoint((savepoint) =>
      savepoint.unsafe(
        statement,
        parameters.map(
          (value) => value ?? null,
        ) as postgres.ParameterOrJSON<never>[],
      ),
    );
    return { outcome: "rows", rows: [...rows] as T[] };
  } catch (error) {
    const found = error as { code?: string; detail?: string };
    if (found.code === undefined) throw error;
    return { outcome: "error", code: found.code, detail: found.detail };
  }
}

function detailOf(outcome: Outcome<unknown>): string {
  return outcome.outcome === "error"
    ? `${outcome.code} ${outcome.detail ?? ""}`.trim()
    : "ok";
}

function codeOf(outcome: Outcome<unknown>): string {
  return outcome.outcome === "error" ? outcome.code : "ok";
}

function firstOf<T>(outcome: Outcome<T>): T {
  if (outcome.outcome !== "rows") {
    throw new Error(`expected rows, got ${detailOf(outcome)}`);
  }
  const [row] = outcome.rows;
  if (row === undefined) throw new Error("no row");
  return row;
}

function scenario<T>(fn: (tx: Tx) => Promise<T>): Promise<T> {
  return inRolledBackTransaction(localSuperuser(), fn);
}

beforeAll(async () => {
  await testDataSet();
});

// the fixtures ------------------------------------------------------------------------------------

let sequence = randomInt(0, 900000);

/** A reference no other case of this run holds (the unique key would make two cases wait). */
function nextReference(): string {
  sequence += 1;
  return `MER-2095-${String(sequence % 1000000).padStart(6, "0")}`;
}

async function newAccount(tx: Db, role: Side): Promise<string> {
  const id = randomUUID();
  await tx`
    insert into identity.accounts
      (id, auth_user_id, email, email_verified_at, country_code, preferred_language, display_name,
       is_adult_attested, adult_attested_at, declared_status)
    values (${id}, ${randomUUID()}, ${`l4a-t10-${id}@example.test`}, now(), 'FR', 'fr',
            'L4A T10 Person', true, now(),
            ${role === "creator" ? "individual" : "business"})`;
  await tx`insert into identity.account_roles (account_id, role) values (${id}, ${role})`;
  return id;
}

type Pair = { brand: string; creator: string };

async function newPair(tx: Db): Promise<Pair> {
  return {
    brand: await newAccount(tx, "advertiser"),
    creator: await newAccount(tx, "creator"),
  };
}

/** The French CGU version the base serves today. */
async function termsInForce(tx: Db): Promise<string> {
  const [row] = await tx<{ id: string }[]>`
    select id::text from identity.terms_in_force('terms_of_service', 'fr')`;
  if (row === undefined) throw new Error("no CGU version in force");
  return row.id;
}

/** A new French CGU version in force from now, the previous one closed (motif tm10). */
async function publishNewTerms(tx: Db): Promise<string> {
  await tx`
    update identity.terms_versions
       set effective_to = greatest(effective_from + interval '1 second', now())
     where document_kind = 'terms_of_service' and locale = 'fr' and effective_to is null`;
  const label = `l4a-t10-${randomUUID().slice(0, 18)}`;
  const text = `# ${label}\n\nConditions d’essai de la ligne L4A-10.\n`;
  const [row] = await tx<{ id: string }[]>`
    insert into identity.terms_versions
      (document_kind, locale, version_label, content_uri, content_hash, requires_acceptance,
       published_at, effective_from, effective_to, content)
    values ('terms_of_service', 'fr', ${label}, ${`legal/terms_of_service/fr/${label}.md`},
            sha256(convert_to(${text}, 'UTF8')), true, now(), now(), null, ${text})
    returning id::text`;
  if (row === undefined) throw new Error("no new CGU version");
  return row.id;
}

type IntroFields = {
  origin?: Origin;
  brandAccepted?: boolean;
  creatorAccepted?: boolean;
  slaDueAt?: string;
};

/** One entry of queue 8 written by the superuser: a pending contact request, nobody accepted. */
async function newIntro(
  tx: Db,
  pair: Pair,
  fields: IntroFields = {},
): Promise<string> {
  const origin = fields.origin ?? "brand_contact_request";
  const terms = await termsInForce(tx);
  const brandAccepted = fields.brandAccepted ?? false;
  const creatorAccepted = fields.creatorAccepted ?? false;
  const [row] = await tx<{ id: string }[]>`
    insert into matching.introductions
      (reference, origin, advertiser_account_id, creator_account_id, campaign_id,
       advertiser_country_at_intro, creator_country_at_intro, status, sla_due_at,
       advertiser_accepted_at, advertiser_terms_version_id, creator_accepted_at,
       creator_terms_version_id)
    values (${nextReference()}, ${origin}, ${pair.brand}, ${pair.creator},
            ${origin === "creator_application" ? CAMPAIGN_IDS.a : null}, 'FR', 'FR',
            'pending_review', ${fields.slaDueAt ?? "2099-01-01T00:00:00Z"},
            case when ${brandAccepted}::boolean then now() end,
            case when ${brandAccepted}::boolean then ${terms}::uuid end,
            case when ${creatorAccepted}::boolean then now() end,
            case when ${creatorAccepted}::boolean then ${terms}::uuid end)
    returning id::text`;
  if (row === undefined) throw new Error("no introduction");
  return row.id;
}

/** A claim of `holder` written by the superuser: live for an hour, or ended an hour ago. */
async function claim(
  tx: Db,
  intro: string,
  holder: string,
  expired = false,
): Promise<void> {
  await tx`
    update matching.introductions
       set status = 'in_review', claimed_by_agent_id = ${holder},
           claimed_at = now() - interval '2 hours',
           claim_expires_at = now() + case when ${expired}::boolean then interval '-1 hour'
                                           else interval '1 hour' end
     where id = ${intro}`;
}

/** An introduction approved by the superuser, owner agentA, without any ownership line. */
async function approvedIntro(tx: Db, pair: Pair): Promise<string> {
  const [row] = await tx<{ id: string }[]>`
    insert into matching.introductions
      (reference, origin, advertiser_account_id, creator_account_id, owner_agent_id,
       advertiser_country_at_intro, creator_country_at_intro, status, sla_due_at, decided_at)
    values (${nextReference()}, 'brand_contact_request', ${pair.brand}, ${pair.creator}, ${agentA},
            'FR', 'FR', 'approved', '2099-01-01T00:00:00Z', now())
    returning id::text`;
  if (row === undefined) throw new Error("no introduction");
  return row.id;
}

/** A backoffice session of `account`, its TOTP proof at the instant of the transaction. */
async function freshSession(tx: Db, account: string): Promise<string> {
  const [row] = await tx<{ id: string }[]>`
    insert into identity.sessions (token_hash, account_id, surface, mfa_method, user_agent_summary)
    values (sha256(gen_random_uuid()::text::bytea), ${account}, 'backoffice', 'totp', 'firefox.linux')
    returning id::text`;
  if (row === undefined) throw new Error("no session");
  return row.id;
}

async function ageSession(
  tx: Db,
  session: string,
  seconds: number,
): Promise<void> {
  await tx`alter table identity.sessions disable trigger sessions_guard_update`;
  await tx`
    update identity.sessions
       set created_at          = created_at          - make_interval(secs => ${seconds}),
           last_activity_at    = last_activity_at    - make_interval(secs => ${seconds}),
           idle_expires_at     = idle_expires_at     - make_interval(secs => ${seconds}),
           absolute_expires_at = absolute_expires_at - make_interval(secs => ${seconds}),
           mfa_verified_at     = mfa_verified_at     - make_interval(secs => ${seconds})
     where id = ${session}`;
  await tx`alter table identity.sessions enable trigger sessions_guard_update`;
}

async function suspend(tx: Db, account: string): Promise<void> {
  await tx`
    update identity.accounts set status = 'suspended', suspended_at = now() where id = ${account}`;
}

// what the base holds -----------------------------------------------------------------------------

type State = {
  status: string;
  owner_agent_id: string | null;
  decided: boolean;
  sla_breached: boolean;
  rejection_reason_code: string | null;
  rejection_comment: string | null;
  revealed: boolean;
};

async function stateOf(tx: Db, intro: string): Promise<State> {
  const [row] = await tx<State[]>`
    select status::text, owner_agent_id::text, decided_at is not null as decided, sla_breached,
           rejection_reason_code, rejection_comment, identity_revealed_at is not null as revealed
      from matching.introductions where id = ${intro}`;
  if (row === undefined) throw new Error("no introduction");
  return row;
}

/** The register lines of `intro`, in their order. */
function eventsOf(tx: Db, intro: string) {
  return tx<
    {
      event_type: string;
      actor_account_id: string | null;
      payload: Record<string, unknown>;
    }[]
  >`
    select event_type, actor_account_id::text, payload
      from audit.audit_events
     where subject_id = ${intro}
     order by recorded_at, seq`;
}

async function eventTypesOf(tx: Db, intro: string): Promise<string[]> {
  return (await eventsOf(tx, intro)).map((event) => event.event_type);
}

/** The e-mails queued for `intro`: kind and recipient, sorted. */
function emailsOf(tx: Db, intro: string) {
  return tx<{ email_kind: string; recipient_account_id: string }[]>`
    select email_kind::text, recipient_account_id::text
      from matching.introduction_emails
     where introduction_id = ${intro}
     order by email_kind::text, recipient_account_id`;
}

type Ownership = {
  agent_account_id: string;
  assigned_by_account_id: string | null;
  reason_code: string;
  reason_comment: string | null;
  open: boolean;
};

/** The ownership history of an introduction or a deal, sorted by reason code. */
function ownershipOf(
  tx: Db,
  column: "introduction_id" | "deal_id",
  id: string,
) {
  return tx<Ownership[]>`
    select agent_account_id::text, assigned_by_account_id::text, reason_code, reason_comment,
           unassigned_at is null as open
      from backoffice.ownership_assignments
     where ${tx(column)} = ${id}
     order by reason_code`;
}

type Traces = {
  revealed: boolean;
  conversations: number;
  participants: number;
  messages: number;
  deals: number;
  emails: number;
  outbox: number;
  ownership: number;
};

/** Every trace a decision leaves, counted. */
async function tracesOf(tx: Db, intro: string): Promise<Traces> {
  const [row] = await tx<Traces[]>`
    select (select identity_revealed_at is not null from matching.introductions
             where id = ${intro}) as revealed,
           (select count(*)::int from messaging.conversations
             where introduction_id = ${intro}) as conversations,
           (select count(*)::int from messaging.conversation_participants p
              join messaging.conversations c on c.id = p.conversation_id
             where c.introduction_id = ${intro}) as participants,
           (select count(*)::int from messaging.messages m
              join messaging.conversations c on c.id = m.conversation_id
             where c.introduction_id = ${intro}) as messages,
           (select count(*)::int from billing.deals where introduction_id = ${intro}) as deals,
           (select count(*)::int from matching.introduction_emails
             where introduction_id = ${intro}) as emails,
           (select count(*)::int from leads.outbox_events
             where idempotency_key like ${`introduction.email:${intro}:%`}) as outbox,
           (select count(*)::int from backoffice.ownership_assignments
             where introduction_id = ${intro}) as ownership`;
  if (row === undefined) throw new Error("no traces");
  return row;
}

const NO_TRACE: Traces = {
  revealed: false,
  conversations: 0,
  participants: 0,
  messages: 0,
  deals: 0,
  emails: 0,
  outbox: 0,
  ownership: 0,
};

async function markerOf(tx: Db): Promise<string> {
  const [row] = await tx<{ marker: string }[]>`
    select coalesce(current_setting('influx.reveal_ctx', true), '') as marker`;
  return row?.marker ?? "";
}

// the acts, as apps/api calls them ----------------------------------------------------------------

const APPROVE =
  "select r.* from matching.approve_introduction($1::uuid, $2::uuid, $3::boolean) r";
const REJECT =
  "select true as done from matching.reject_introduction($1::uuid, $2::text, $3::text)";
const REASSIGN =
  "select r.* from matching.reassign_introduction($1::uuid, $2::uuid, $3::text, $4::text) r";
const READ = "select r.* from matching.read_own_introductions($1::uuid) r";
const CANDIDATES =
  "select c.* from matching.introduction_reassign_candidates($1::uuid) c";

type Approved = { outcome: string; conversation_id: string | null };
type Reassigned = {
  owner_agent_id: string;
  deal_id: string | null;
  conversation_id: string | null;
};

const ACCOUNTS: Record<string, Internal> = {
  [agentA]: "agent",
  [agentB]: "agent",
  [adminA]: "admin",
};

function context(
  accountId: string,
  aal: "aal1" | "aal2" = "aal2",
): UserContext {
  return { accountId, role: ACCOUNTS[accountId] ?? "agent", aal };
}

/** A statement of an internal account; `session` binds the request's own session id first. */
function asInternal<T = Row>(
  tx: Tx,
  accountId: string,
  statement: string,
  parameters: readonly Parameter[] = [],
  options: { aal?: "aal1" | "aal2"; session?: string } = {},
): Promise<Outcome<T>> {
  const role = ACCOUNTS[accountId] ?? "agent";
  return actAsInternal(
    tx,
    role === "admin" ? "influx_admin" : "influx_agent",
    context(accountId, options.aal ?? "aal2"),
    async () => {
      if (options.session !== undefined) {
        await bindRequestSession(tx, options.session);
      }
      return run<T>(tx, statement, parameters);
    },
  );
}

function asParty<T = Row>(
  tx: Tx,
  side: Side,
  account: string,
  statement: string,
  parameters: readonly Parameter[] = [],
): Promise<Outcome<T>> {
  return actAsMember(
    tx,
    side === "advertiser" ? "influx_advertiser" : "influx_creator",
    { accountId: account, role: side, aal: "aal1" },
    () => run<T>(tx, statement, parameters),
  );
}

function approve(
  tx: Tx,
  accountId: string,
  intro: string,
  confirm: boolean | null = false,
  session: string | null = null,
  bound: string | undefined = session ?? undefined,
): Promise<Outcome<Approved>> {
  return asInternal<Approved>(
    tx,
    accountId,
    APPROVE,
    [intro, session, confirm],
    {
      session: bound,
    },
  );
}

function reject(
  tx: Tx,
  accountId: string,
  intro: string,
  reason: string | null,
  comment: string | null = null,
): Promise<Outcome<Row>> {
  return asInternal(tx, accountId, REJECT, [intro, reason, comment]);
}

function reassign(
  tx: Tx,
  accountId: string,
  intro: string,
  newOwner: string | null,
  reason: string | null,
  comment: string | null = null,
): Promise<Outcome<Reassigned>> {
  return asInternal<Reassigned>(tx, accountId, REASSIGN, [
    intro,
    newOwner,
    reason,
    comment,
  ]);
}

/** The rows the member's own projection serves for `intro` (by id, or its whole list filtered). */
async function rowsSeen(
  tx: Tx,
  side: Side,
  account: string,
  intro: string,
  byId: boolean,
): Promise<number | string> {
  const outcome = await asParty(tx, side, account, READ, [byId ? intro : null]);
  if (outcome.outcome === "error") return detailOf(outcome);
  return outcome.rows.filter((row) => row.introduction_id === intro).length;
}

/** A pair whose introduction is claimed live by agentA, both parties having accepted. */
async function readyToReveal(
  tx: Tx,
): Promise<{ pair: Pair; intro: string; session: string }> {
  const pair = await newPair(tx);
  const intro = await newIntro(tx, pair, {
    brandAccepted: true,
    creatorAccepted: true,
  });
  await claim(tx, intro, agentA);
  return { pair, intro, session: await freshSession(tx, agentA) };
}

// approve -----------------------------------------------------------------------------------------

describe("L4A-T10 approving an entry (13 RG41 to RG44; 18 T18 b) c); modele §7)", () => {
  it("L4A-T10 T18 b) the holder approves with a valid acceptance missing: approved, owner and instant, its ownership line, the invitation to the party without one alone, nothing revealed; introduction.approved {reveal_confirmed false, second_factor_at null}", async () => {
    const result = await scenario(async (tx) => {
      const pair = await newPair(tx);
      const application = await newIntro(tx, pair, {
        origin: "creator_application",
        creatorAccepted: true,
      });
      await claim(tx, application, agentA);
      const other = await newPair(tx);
      const request = await newIntro(tx, other);
      await claim(tx, request, agentA);
      return {
        pair,
        other,
        answers: [
          firstOf(await approve(tx, agentA, application)),
          firstOf(await approve(tx, agentA, request, null)),
        ],
        state: await stateOf(tx, application),
        emails: await emailsOf(tx, application),
        bothInvited: await emailsOf(tx, request),
        ownership: await ownershipOf(tx, "introduction_id", application),
        traces: await tracesOf(tx, application),
        events: await eventsOf(tx, application),
        marker: await markerOf(tx),
      };
    });
    expect(result.answers).toEqual([
      { outcome: "approved", conversation_id: null },
      { outcome: "approved", conversation_id: null },
    ]);
    expect(result.state).toEqual({
      status: "approved",
      owner_agent_id: agentA,
      decided: true,
      sla_breached: false,
      rejection_reason_code: null,
      rejection_comment: null,
      revealed: false,
    });
    expect(result.emails).toEqual([
      { email_kind: "invitation", recipient_account_id: result.pair.brand },
    ]);
    expect(result.bothInvited).toEqual(
      [
        { email_kind: "invitation", recipient_account_id: result.other.brand },
        {
          email_kind: "invitation",
          recipient_account_id: result.other.creator,
        },
      ].sort((a, b) =>
        a.recipient_account_id.localeCompare(b.recipient_account_id),
      ),
    );
    expect(result.ownership).toEqual([
      {
        agent_account_id: agentA,
        assigned_by_account_id: agentA,
        reason_code: "introduction_approved",
        reason_comment: null,
        open: true,
      },
    ]);
    expect(result.traces).toEqual({
      ...NO_TRACE,
      emails: 1,
      outbox: 1,
      ownership: 1,
    });
    expect(result.events).toEqual([
      {
        event_type: "introduction.approved",
        actor_account_id: agentA,
        payload: { reveal_confirmed: false, second_factor_at: null },
      },
    ]);
    expect(result.marker).toBe("");
  });

  it("L4A-T10 T18 c) no decision without the caller's live claim: another agent or the admin 55P03 with the holder, an expired claim 55P03 none, aal1 and a member 42501, an unknown entry 42501; nothing written", async () => {
    const result = await scenario(async (tx) => {
      const pair = await newPair(tx);
      const intro = await newIntro(tx, pair);
      await claim(tx, intro, agentA);
      const expired = await newIntro(tx, await newPair(tx));
      await claim(tx, expired, agentA, true);
      const unclaimed = await newIntro(tx, await newPair(tx));
      const member = await asParty(tx, "advertiser", pair.brand, APPROVE, [
        intro,
        null,
        false,
      ]);
      return {
        refusals: {
          otherAgent: detailOf(await approve(tx, agentB, intro)),
          admin: detailOf(await approve(tx, adminA, intro)),
          expired: detailOf(await approve(tx, agentA, expired)),
          unclaimed: detailOf(await approve(tx, agentA, unclaimed)),
          aal1: codeOf(
            await asInternal(tx, agentA, APPROVE, [intro, null, false], {
              aal: "aal1",
            }),
          ),
          member: codeOf(member),
          unknown: codeOf(await approve(tx, agentA, randomUUID())),
          rejectByOther: detailOf(await reject(tx, agentB, intro, "off_brief")),
        },
        state: await stateOf(tx, intro),
        traces: await tracesOf(tx, intro),
        events: await eventTypesOf(tx, intro),
      };
    });
    expect(result.refusals).toEqual({
      otherAgent: `${LOCK_NOT_AVAILABLE} ${agentA}`,
      admin: `${LOCK_NOT_AVAILABLE} ${agentA}`,
      expired: `${LOCK_NOT_AVAILABLE} none`,
      unclaimed: `${LOCK_NOT_AVAILABLE} none`,
      aal1: INSUFFICIENT_PRIVILEGE,
      member: INSUFFICIENT_PRIVILEGE,
      unknown: INSUFFICIENT_PRIVILEGE,
      rejectByOther: `${LOCK_NOT_AVAILABLE} ${agentA}`,
    });
    expect(result.state.status).toBe("in_review");
    expect(result.state.decided).toBe(false);
    expect(result.traces).toEqual(NO_TRACE);
    expect(result.events).toEqual([]);
  });

  it("L4A-T10 the owner agent of a party's account is refused (42501), a decided entry is closed (55000 entry_closed), a suspended party stops the approval before any write (55000 party_unavailable)", async () => {
    const result = await scenario(async (tx) => {
      const owned = await newPair(tx);
      await tx`update identity.accounts set owner_agent_id = ${agentA} where id = ${owned.brand}`;
      const conflict = await newIntro(tx, owned);
      await claim(tx, conflict, agentA);
      const decided = await approvedIntro(tx, await newPair(tx));
      const suspended = await newPair(tx);
      const intro = await newIntro(tx, suspended);
      await claim(tx, intro, agentA);
      await suspend(tx, suspended.creator);
      return {
        conflict: detailOf(await approve(tx, agentA, conflict)),
        closed: detailOf(await approve(tx, agentA, decided)),
        closedReject: detailOf(await reject(tx, agentA, decided, "off_brief")),
        partyUnavailable: detailOf(await approve(tx, agentA, intro)),
        traces: await tracesOf(tx, intro),
        state: await stateOf(tx, intro),
        events: await eventTypesOf(tx, intro),
      };
    });
    expect(result.conflict).toBe(INSUFFICIENT_PRIVILEGE);
    expect(result.closed).toBe("55000 entry_closed");
    expect(result.closedReject).toBe("55000 entry_closed");
    expect(result.partyUnavailable).toBe("55000 party_unavailable");
    expect(result.traces).toEqual(NO_TRACE);
    expect(result.state.status).toBe("in_review");
    expect(result.events).toEqual([]);
  });

  it("L4A-T10 RG43 without the explicit confirmation (false or null), two valid acceptances are refused with the reason for the agent (55000 reveal_confirmation_required) and nothing is written", async () => {
    const result = await scenario(async (tx) => {
      const { intro, session } = await readyToReveal(tx);
      return {
        unconfirmed: detailOf(await approve(tx, agentA, intro, false, session)),
        unanswered: detailOf(await approve(tx, agentA, intro, null, session)),
        traces: await tracesOf(tx, intro),
        state: await stateOf(tx, intro),
        events: await eventTypesOf(tx, intro),
        marker: await markerOf(tx),
      };
    });
    expect(result.unconfirmed).toBe("55000 reveal_confirmation_required");
    expect(result.unanswered).toBe("55000 reveal_confirmation_required");
    expect(result.traces).toEqual(NO_TRACE);
    expect(result.state.status).toBe("in_review");
    expect(result.state.owner_agent_id).toBeNull();
    expect(result.events).toEqual([]);
    expect(result.marker).toBe("");
  });

  it("L4A-T10 RG43 with the confirmation and a fresh second factor of the request's own session: approved and revealed in the same transaction, the conversation, the deal and the e-mails of 0408; identity_revealed then approved {reveal_confirmed true, second_factor_at of the session}", async () => {
    const result = await scenario(async (tx) => {
      const { pair, intro, session } = await readyToReveal(tx);
      const answer = firstOf(await approve(tx, agentA, intro, true, session));
      const [factor] = await tx<{ same: boolean }[]>`
        select (e.payload ->> 'second_factor_at')::timestamptz = s.mfa_verified_at as same
          from audit.audit_events e, identity.sessions s
         where e.subject_id = ${intro} and e.event_type = 'introduction.approved'
           and s.id = ${session}`;
      return {
        pair,
        answer,
        conversation: (
          await tx<{ id: string }[]>`
            select id::text from messaging.conversations where introduction_id = ${intro}`
        )[0]?.id,
        state: await stateOf(tx, intro),
        traces: await tracesOf(tx, intro),
        emails: await emailsOf(tx, intro),
        events: await eventsOf(tx, intro),
        sameFactor: factor?.same,
        marker: await markerOf(tx),
      };
    });
    expect(result.answer.outcome).toBe("revealed");
    expect(result.answer.conversation_id).toBe(result.conversation);
    expect(result.state).toMatchObject({
      status: "approved",
      owner_agent_id: agentA,
      decided: true,
      revealed: true,
    });
    expect(result.traces).toEqual({
      revealed: true,
      conversations: 1,
      participants: 3,
      messages: 1,
      deals: 1,
      emails: 3,
      outbox: 3,
      ownership: 1,
    });
    expect(result.emails.map((email) => email.email_kind).sort()).toEqual([
      "agent_instruction",
      "reveal_confirmation",
      "reveal_confirmation",
    ]);
    expect(result.events.map((event) => event.event_type)).toEqual([
      "introduction.identity_revealed",
      "introduction.approved",
    ]);
    expect(result.events[1]?.payload.reveal_confirmed).toBe(true);
    expect(result.sameFactor).toBe(true);
    expect(result.marker).toBe("");
  });

  it("L4A-T10 RG43 the second factor of the request's own fresh session is required: a proof older than 300 s, a session not bound to the request, the session of another agent: 42501 and nothing written", async () => {
    const result = await scenario(async (tx) => {
      const aged = await readyToReveal(tx);
      await ageSession(tx, aged.session, 301);
      const unbound = await readyToReveal(tx);
      const foreign = await readyToReveal(tx);
      const otherSession = await freshSession(tx, agentB);
      return {
        aged: codeOf(await approve(tx, agentA, aged.intro, true, aged.session)),
        unbound: codeOf(
          await asInternal(tx, agentA, APPROVE, [
            unbound.intro,
            unbound.session,
            true,
          ]),
        ),
        missing: codeOf(await approve(tx, agentA, unbound.intro, true, null)),
        foreign: codeOf(
          await approve(tx, agentA, foreign.intro, true, otherSession),
        ),
        traces: [
          await tracesOf(tx, aged.intro),
          await tracesOf(tx, unbound.intro),
          await tracesOf(tx, foreign.intro),
        ],
        states: [
          (await stateOf(tx, aged.intro)).status,
          (await stateOf(tx, unbound.intro)).status,
          (await stateOf(tx, foreign.intro)).status,
        ],
        events: [
          ...(await eventTypesOf(tx, aged.intro)),
          ...(await eventTypesOf(tx, unbound.intro)),
          ...(await eventTypesOf(tx, foreign.intro)),
        ],
      };
    });
    expect(result.aged).toBe(INSUFFICIENT_PRIVILEGE);
    expect(result.unbound).toBe(INSUFFICIENT_PRIVILEGE);
    expect(result.missing).toBe(INSUFFICIENT_PRIVILEGE);
    expect(result.foreign).toBe(INSUFFICIENT_PRIVILEGE);
    expect(result.traces).toEqual([NO_TRACE, NO_TRACE, NO_TRACE]);
    expect(result.states).toEqual(["in_review", "in_review", "in_review"]);
    expect(result.events).toEqual([]);
  });

  it("L4A-T10 an acceptance under a CGU version no longer in force does not count: approved without confirmation, the party invited again, nothing revealed", async () => {
    const result = await scenario(async (tx) => {
      const pair = await newPair(tx);
      const intro = await newIntro(tx, pair, { brandAccepted: true });
      const terms = await publishNewTerms(tx);
      await tx`
        update matching.introductions
           set creator_accepted_at = now(), creator_terms_version_id = ${terms}
         where id = ${intro}`;
      await claim(tx, intro, agentA);
      return {
        pair,
        answer: firstOf(await approve(tx, agentA, intro, false)),
        emails: await emailsOf(tx, intro),
        state: await stateOf(tx, intro),
      };
    });
    expect(result.answer).toEqual({
      outcome: "approved",
      conversation_id: null,
    });
    expect(result.emails).toEqual([
      { email_kind: "invitation", recipient_account_id: result.pair.brand },
    ]);
    expect(result.state.revealed).toBe(false);
  });

  it("L4A-T10 a decision after its due date is marked overdue (sla_breached, D49), one in time is not", async () => {
    const result = await scenario(async (tx) => {
      const late = await newIntro(tx, await newPair(tx), {
        slaDueAt: "2000-01-01T00:00:00Z",
      });
      await claim(tx, late, agentA);
      const lateRejected = await newIntro(tx, await newPair(tx), {
        slaDueAt: "2000-01-01T00:00:00Z",
      });
      await claim(tx, lateRejected, agentA);
      const timely = await newIntro(tx, await newPair(tx));
      await claim(tx, timely, agentA);
      firstOf(await approve(tx, agentA, late));
      firstOf(await reject(tx, agentA, lateRejected, "off_brief"));
      firstOf(await approve(tx, agentA, timely));
      return {
        late: (await stateOf(tx, late)).sla_breached,
        lateRejected: (await stateOf(tx, lateRejected)).sla_breached,
        timely: (await stateOf(tx, timely)).sla_breached,
      };
    });
    expect(result).toEqual({ late: true, lateRejected: true, timely: false });
  });
});

// reject ------------------------------------------------------------------------------------------

describe("L4A-T10 rejecting an entry (13 RG45, RG86; 03 C(18); TM3.6)", () => {
  it("L4A-T10 a reason outside list A of the origin, declined_by_party, an unknown or inactive reason, other without a comment or with a blank one, a comment over 1 000 characters: 22023, nothing written", async () => {
    const result = await scenario(async (tx) => {
      const intro = await newIntro(tx, await newPair(tx));
      await claim(tx, intro, agentA);
      return {
        refusals: {
          otherOrigin: detailOf(
            await reject(tx, agentA, intro, "application_off_brief"),
          ),
          party: detailOf(await reject(tx, agentA, intro, "declined_by_party")),
          unknown: detailOf(await reject(tx, agentA, intro, "nope")),
          none: detailOf(await reject(tx, agentA, intro, null)),
          inactive: detailOf(
            await reject(tx, agentA, intro, "budget_mismatch"),
          ),
          otherNoComment: detailOf(await reject(tx, agentA, intro, "other")),
          otherBlank: detailOf(await reject(tx, agentA, intro, "other", "   ")),
          tooLong: detailOf(
            await reject(tx, agentA, intro, "off_brief", LONG_COMMENT),
          ),
        },
        state: await stateOf(tx, intro),
        traces: await tracesOf(tx, intro),
        events: await eventTypesOf(tx, intro),
      };
    });
    expect(result.refusals).toEqual({
      otherOrigin: "22023 rejection_reason_invalid",
      party: "22023 rejection_reason_invalid",
      unknown: "22023 rejection_reason_invalid",
      none: "22023 rejection_reason_invalid",
      inactive: "22023 rejection_reason_invalid",
      otherNoComment: "22023 rejection_comment_required",
      otherBlank: "22023 rejection_comment_required",
      tooLong: "22023 rejection_comment_too_long",
    });
    expect(result.state.status).toBe("in_review");
    expect(result.traces).toEqual(NO_TRACE);
    expect(result.events).toEqual([]);
  });

  it("L4A-T10 a contact request rejected with other and its comment: rejected, the reason, the instant, the trimmed comment; the motivated e-mail to the brand alone; the target creator at zero rows in its list, answered by id as for an unknown introduction; the register holds the code, never the comment", async () => {
    const comment = "  L4A-T10 internal note on the brief  ";
    const result = await scenario(async (tx) => {
      const pair = await newPair(tx);
      const intro = await newIntro(tx, pair);
      await claim(tx, intro, agentA);
      const done = firstOf(await reject(tx, agentA, intro, "other", comment));
      return {
        pair,
        intro,
        done,
        state: await stateOf(tx, intro),
        emails: await emailsOf(tx, intro),
        traces: await tracesOf(tx, intro),
        targetById: await rowsSeen(tx, "creator", pair.creator, intro, true),
        unknownById: await rowsSeen(
          tx,
          "creator",
          pair.creator,
          randomUUID(),
          true,
        ),
        targetList: await rowsSeen(tx, "creator", pair.creator, intro, false),
        initiator: await rowsSeen(tx, "advertiser", pair.brand, intro, true),
        events: await eventsOf(tx, intro),
      };
    });
    expect(result.done).toEqual({ done: true });
    expect(result.state).toEqual({
      status: "rejected",
      owner_agent_id: null,
      decided: true,
      sla_breached: false,
      rejection_reason_code: "other",
      rejection_comment: comment.trim(),
      revealed: false,
    });
    expect(result.emails).toEqual([
      {
        email_kind: "rejection_motivated",
        recipient_account_id: result.pair.brand,
      },
    ]);
    expect(result.traces).toEqual({ ...NO_TRACE, emails: 1, outbox: 1 });
    // by id, the answer of an unknown introduction (TM3.6); in its list, zero rows
    expect(result.targetById).toBe("42501 introduction_forbidden");
    expect(result.targetById).toBe(result.unknownById);
    expect(result.targetList).toBe(0);
    expect(result.initiator).toBe(1);
    expect(result.events).toEqual([
      {
        event_type: "introduction.rejected",
        actor_account_id: agentA,
        payload: { reason_code: "other", has_comment: true },
      },
    ]);
    expect(JSON.stringify(result.events)).not.toContain("internal note");
  });

  it("L4A-T10 an application rejected by the admin holding the claim: the motivated e-mail to the creator alone, the target brand at zero rows (by id, the unknown answer), no comment", async () => {
    const result = await scenario(async (tx) => {
      const pair = await newPair(tx);
      const intro = await newIntro(tx, pair, { origin: "creator_application" });
      await claim(tx, intro, adminA);
      firstOf(await reject(tx, adminA, intro, "application_off_brief"));
      return {
        pair,
        state: await stateOf(tx, intro),
        emails: await emailsOf(tx, intro),
        targetById: await rowsSeen(tx, "advertiser", pair.brand, intro, true),
        unknownById: await rowsSeen(
          tx,
          "advertiser",
          pair.brand,
          randomUUID(),
          true,
        ),
        targetList: await rowsSeen(tx, "advertiser", pair.brand, intro, false),
        initiator: await rowsSeen(tx, "creator", pair.creator, intro, true),
        events: await eventsOf(tx, intro),
      };
    });
    expect(result.state).toMatchObject({
      status: "rejected",
      rejection_reason_code: "application_off_brief",
      rejection_comment: null,
    });
    expect(result.emails).toEqual([
      {
        email_kind: "rejection_motivated",
        recipient_account_id: result.pair.creator,
      },
    ]);
    expect(result.targetById).toBe("42501 introduction_forbidden");
    expect(result.targetById).toBe(result.unknownById);
    expect(result.targetList).toBe(0);
    expect(result.initiator).toBe(1);
    expect(result.events).toEqual([
      {
        event_type: "introduction.rejected",
        actor_account_id: adminA,
        payload: { reason_code: "application_off_brief", has_comment: false },
      },
    ]);
  });

  it("L4A-T10 0412 (L4AS-1, b): an application the brand joined in the queue, rejected: the motivated e-mail to the creator and to the brand, each reading rejected, the creator its reason, the brand the neutral not_retained of its own list; the register unchanged", async () => {
    const result = await scenario(async (tx) => {
      const pair = await newPair(tx);
      const intro = await newIntro(tx, pair, {
        origin: "creator_application",
        brandAccepted: true,
        creatorAccepted: true,
      });
      const terms = await termsInForce(tx);
      // the creator's application, then the brand's request attached to it while it was queued
      await tx`
        insert into matching.interest_submissions
          (introduction_id, submitted_by_account_id, submitted_by_role, kind, campaign_id,
           attempt_no, pitch, concept, accepts_gift, available_on_period, terms_version_id)
        values (${intro}, ${pair.creator}, 'creator', 'creator_application', ${CAMPAIGN_IDS.a}, 1,
                ${`L4A-T10 application ${"a".repeat(130)}`}, 'L4A-T10 concept', true, true,
                ${terms}),
               (${intro}, ${pair.brand}, 'advertiser', 'brand_contact_request', null, null,
                ${`L4A-T10 request ${"r".repeat(130)}`}, null, null, null, ${terms})`;
      await claim(tx, intro, agentA);
      firstOf(await reject(tx, agentA, intro, "application_off_brief"));
      const view = async (side: Side, account: string) => {
        const row = firstOf(await asParty(tx, side, account, READ, [intro]));
        return {
          state: row.state,
          origin: row.origin,
          reason_code: row.reason_code,
        };
      };
      return {
        pair,
        emails: await emailsOf(tx, intro),
        traces: await tracesOf(tx, intro),
        creator: await view("creator", pair.creator),
        brand: await view("advertiser", pair.brand),
        events: await eventTypesOf(tx, intro),
      };
    });
    expect(result.emails).toEqual(
      [result.pair.brand, result.pair.creator].sort().map((recipient) => ({
        email_kind: "rejection_motivated",
        recipient_account_id: recipient,
      })),
    );
    expect(result.traces).toEqual({ ...NO_TRACE, emails: 2, outbox: 2 });
    expect(result.creator).toEqual({
      state: "rejected",
      origin: "creator_application",
      reason_code: "application_off_brief",
    });
    expect(result.brand).toEqual({
      state: "rejected",
      origin: "brand_contact_request",
      reason_code: "not_retained",
    });
    expect(result.events).toEqual(["introduction.rejected"]);
  });

  it("L4A-T10 0412 (a1): the neutral reasons are list A of their own origin, offered for an initiator: application_not_retained on a contact request 22023, not_retained accepted and read by the brand", async () => {
    const result = await scenario(async (tx) => {
      const pair = await newPair(tx);
      const intro = await newIntro(tx, pair);
      await claim(tx, intro, agentA);
      const otherList = detailOf(
        await reject(tx, agentA, intro, "application_not_retained"),
      );
      const before = await stateOf(tx, intro);
      firstOf(await reject(tx, agentA, intro, "not_retained"));
      const row = firstOf(
        await asParty(tx, "advertiser", pair.brand, READ, [intro]),
      );
      return {
        pair,
        otherList,
        before: before.status,
        after: await stateOf(tx, intro),
        emails: await emailsOf(tx, intro),
        seen: { state: row.state, reason_code: row.reason_code },
      };
    });
    expect(result.otherList).toBe("22023 rejection_reason_invalid");
    expect(result.before).toBe("in_review");
    expect(result.after).toMatchObject({
      status: "rejected",
      rejection_reason_code: "not_retained",
      rejection_comment: null,
    });
    expect(result.emails).toEqual([
      {
        email_kind: "rejection_motivated",
        recipient_account_id: result.pair.brand,
      },
    ]);
    expect(result.seen).toEqual({
      state: "rejected",
      reason_code: "not_retained",
    });
  });

  it("L4A-T10 the comment of a refusal: no member nor agent role reads it (42501); written once, emptied only (55000 rejection_comment_write_once); never on an entry not rejected nor beyond 1 000 characters (23514)", async () => {
    const result = await scenario(async (tx) => {
      const pair = await newPair(tx);
      const intro = await newIntro(tx, pair);
      await claim(tx, intro, agentA);
      firstOf(await reject(tx, agentA, intro, "other", "first note"));
      const probe =
        "select rejection_comment from matching.introductions limit 1";
      const reads = {
        agent: codeOf(await asInternal(tx, agentA, probe)),
        admin: codeOf(await asInternal(tx, adminA, probe)),
        advertiser: codeOf(await asParty(tx, "advertiser", pair.brand, probe)),
        creator: codeOf(await asParty(tx, "creator", pair.creator, probe)),
      };
      const rewrite = detailOf(
        await run(
          tx,
          "update matching.introductions set rejection_comment = 'second note' where id = $1",
          [intro],
        ),
      );
      const pending = await newIntro(tx, await newPair(tx));
      const added = detailOf(
        await run(
          tx,
          "update matching.introductions set rejection_comment = 'late note' where id = $1",
          [pending],
        ),
      );
      const erased = detailOf(
        await run(
          tx,
          "update matching.introductions set rejection_comment = null where id = $1",
          [intro],
        ),
      );
      const other = await newPair(tx);
      const bornWithComment = codeOf(
        await run(
          tx,
          `insert into matching.introductions
             (reference, origin, advertiser_account_id, creator_account_id,
              advertiser_country_at_intro, creator_country_at_intro, status, sla_due_at,
              rejection_comment)
           values ($1, 'brand_contact_request', $2, $3, 'FR', 'FR', 'pending_review',
                   '2099-01-01T00:00:00Z', 'a note')`,
          [nextReference(), other.brand, other.creator],
        ),
      );
      const tooLong = codeOf(
        await run(
          tx,
          `insert into matching.introductions
             (reference, origin, advertiser_account_id, creator_account_id,
              advertiser_country_at_intro, creator_country_at_intro, status, sla_due_at,
              decided_at, rejection_reason_code, rejection_comment)
           values ($1, 'brand_contact_request', $2, $3, 'FR', 'FR', 'rejected',
                   '2099-01-01T00:00:00Z', now(), 'other', $4)`,
          [nextReference(), other.brand, other.creator, LONG_COMMENT],
        ),
      );
      return {
        reads,
        rewrite,
        added,
        erased,
        bornWithComment,
        tooLong,
        after: (await stateOf(tx, intro)).rejection_comment,
      };
    });
    expect(result.reads).toEqual({
      agent: INSUFFICIENT_PRIVILEGE,
      admin: INSUFFICIENT_PRIVILEGE,
      advertiser: INSUFFICIENT_PRIVILEGE,
      creator: INSUFFICIENT_PRIVILEGE,
    });
    expect(result.rewrite).toBe("55000 rejection_comment_write_once");
    expect(result.added).toBe("55000 rejection_comment_write_once");
    expect(result.erased).toBe("ok");
    expect(result.bornWithComment).toBe("23514");
    expect(result.tooLong).toBe("23514");
    expect(result.after).toBeNull();
  });
});

// reassign ----------------------------------------------------------------------------------------

describe("L4A-T10 reassigning the owner of an introduction (13 RG47, RG48; 03 C(22); modele §2)", () => {
  it("L4A-T10 before the reveal, the admin then another agent reassign with a reason of RG47: the owner moves, the history keeps every line, other carries its trimmed comment; introduction.reassigned without any text", async () => {
    const result = await scenario(async (tx) => {
      const pair = await newPair(tx);
      const intro = await newIntro(tx, pair);
      await claim(tx, intro, agentA);
      firstOf(await approve(tx, agentA, intro));
      const first = firstOf(
        await reassign(tx, adminA, intro, agentB, "workload"),
      );
      const second = firstOf(
        await reassign(
          tx,
          agentB,
          intro,
          agentA,
          "other",
          "  back from leave  ",
        ),
      );
      return {
        first,
        second,
        state: await stateOf(tx, intro),
        ownership: await ownershipOf(tx, "introduction_id", intro),
        events: await eventsOf(tx, intro),
        traces: await tracesOf(tx, intro),
      };
    });
    expect(result.first).toEqual({
      owner_agent_id: agentB,
      deal_id: null,
      conversation_id: null,
    });
    expect(result.second).toEqual({
      owner_agent_id: agentA,
      deal_id: null,
      conversation_id: null,
    });
    expect(result.state.owner_agent_id).toBe(agentA);
    expect(result.ownership).toEqual([
      {
        agent_account_id: agentA,
        assigned_by_account_id: agentA,
        reason_code: "introduction_approved",
        reason_comment: null,
        open: false,
      },
      {
        agent_account_id: agentA,
        assigned_by_account_id: agentB,
        reason_code: "other",
        reason_comment: "back from leave",
        open: true,
      },
      {
        agent_account_id: agentB,
        assigned_by_account_id: adminA,
        reason_code: "workload",
        reason_comment: null,
        open: false,
      },
    ]);
    expect(
      result.events.map((event) => [event.event_type, event.actor_account_id]),
    ).toEqual([
      ["introduction.approved", agentA],
      ["introduction.reassigned", adminA],
      ["introduction.reassigned", agentB],
    ]);
    expect(result.events[1]?.payload).toEqual({
      from_agent_id: agentA,
      to_agent_id: agentB,
      reason_code: "workload",
      deal_id: null,
      conversation_id: null,
    });
    expect(JSON.stringify(result.events)).not.toContain("back from leave");
    expect(result.traces.conversations).toBe(0);
  });

  it("L4A-T10 an approved introduction without an ownership line (decided before 0410) gets the line of its current owner first, then closed: the history starts with the owner, never empty", async () => {
    const result = await scenario(async (tx) => {
      const intro = await approvedIntro(tx, await newPair(tx));
      firstOf(await reassign(tx, agentA, intro, agentB, "absence"));
      return {
        ownership: await ownershipOf(tx, "introduction_id", intro),
        owner: (await stateOf(tx, intro)).owner_agent_id,
      };
    });
    expect(result.owner).toBe(agentB);
    expect(result.ownership).toEqual([
      {
        agent_account_id: agentB,
        assigned_by_account_id: agentA,
        reason_code: "absence",
        reason_comment: null,
        open: true,
      },
      {
        agent_account_id: agentA,
        assigned_by_account_id: null,
        reason_code: "introduction_approved",
        reason_comment: null,
        open: false,
      },
    ]);
  });

  it("L4A-T10 after the reveal, the owner hands it over: the deal and its line move in the same transaction, the new owner joins the conversation, the old one stays, agent.owner_changed in the three channels", async () => {
    const result = await scenario(async (tx) => {
      const { intro, session } = await readyToReveal(tx);
      const revealed = firstOf(await approve(tx, agentA, intro, true, session));
      // 0422 (L4CS-1; D50): the owner or an admin alone; agentB took it for himself before
      const answer = firstOf(
        await reassign(tx, agentA, intro, agentB, "expertise"),
      );
      const [deal] = await tx<{ id: string; owner: string }[]>`
        select id::text, owner_agent_id::text as owner from billing.deals
         where introduction_id = ${intro}`;
      const participants = await tx<
        {
          account_id: string;
          participant_role: string;
          added_by: string | null;
        }[]
      >`
        select p.account_id::text, p.participant_role::text, p.added_by_account_id::text as added_by
          from messaging.conversation_participants p
         where p.conversation_id = ${revealed.conversation_id} and p.left_at is null
         order by p.participant_role::text, p.account_id`;
      const changes = await tx<
        { channel: string; params: Record<string, unknown> }[]
      >`
        select channel::text, system_params as params from messaging.messages
         where conversation_id = ${revealed.conversation_id}
           and system_event_code = 'agent.owner_changed'
         order by channel::text`;
      return {
        revealed,
        answer,
        deal,
        dealOwnership: deal ? await ownershipOf(tx, "deal_id", deal.id) : [],
        introOwnership: await ownershipOf(tx, "introduction_id", intro),
        participants,
        changes,
        events: await eventsOf(tx, intro),
      };
    });
    expect(result.answer).toEqual({
      owner_agent_id: agentB,
      deal_id: result.deal?.id,
      conversation_id: result.revealed.conversation_id,
    });
    expect(result.deal?.owner).toBe(agentB);
    expect(result.dealOwnership).toEqual([
      {
        agent_account_id: agentA,
        assigned_by_account_id: null,
        reason_code: "deal_created",
        reason_comment: null,
        open: false,
      },
      {
        agent_account_id: agentB,
        assigned_by_account_id: agentA,
        reason_code: "expertise",
        reason_comment: null,
        open: true,
      },
    ]);
    expect(
      result.introOwnership.map((line) => [line.agent_account_id, line.open]),
    ).toEqual([
      [agentB, true],
      [agentA, false],
    ]);
    expect(
      result.participants.filter((p) => p.participant_role === "agent"),
    ).toEqual(
      [
        { account_id: agentA, participant_role: "agent", added_by: null },
        { account_id: agentB, participant_role: "agent", added_by: agentA },
      ].sort((a, b) => a.account_id.localeCompare(b.account_id)),
    );
    expect(result.changes).toEqual(
      ["advertiser_private", "common", "creator_private"].map((channel) => ({
        channel,
        params: { from_agent_id: agentA, to_agent_id: agentB },
      })),
    );
    expect(result.events.map((event) => event.event_type)).toEqual([
      "introduction.identity_revealed",
      "introduction.approved",
      "introduction.reassigned",
    ]);
    expect(result.events[2]?.payload).toEqual({
      from_agent_id: agentA,
      to_agent_id: agentB,
      reason_code: "expertise",
      deal_id: result.deal?.id,
      conversation_id: result.revealed.conversation_id,
    });
  });

  it("L4A-T10 a reassignment is refused without a reason of RG47, its comment, a new owner who is an active agent or admin outside the parties and their owner agents, an approved entry, aal2, an internal role (22023, 55000, 42501); nothing written", async () => {
    const result = await scenario(async (tx) => {
      const pair = await newPair(tx);
      const intro = await approvedIntro(tx, pair);
      const owned = await newPair(tx);
      await tx`update identity.accounts set owner_agent_id = ${agentB} where id = ${owned.creator}`;
      const ownedIntro = await approvedIntro(tx, owned);
      const pending = await newIntro(tx, await newPair(tx));
      const stranger = await newAccount(tx, "creator");
      const refusals: Record<string, string> = {
        badReason: detailOf(await reassign(tx, agentA, intro, agentB, "nope")),
        noReason: detailOf(await reassign(tx, agentA, intro, agentB, null)),
        otherNoComment: detailOf(
          await reassign(tx, agentA, intro, agentB, "other"),
        ),
        otherBlank: detailOf(
          await reassign(tx, agentA, intro, agentB, "other", "  "),
        ),
        tooLong: detailOf(
          await reassign(tx, agentA, intro, agentB, "workload", LONG_COMMENT),
        ),
        sameOwner: detailOf(
          await reassign(tx, agentA, intro, agentA, "workload"),
        ),
        noOwner: detailOf(await reassign(tx, agentA, intro, null, "workload")),
        party: detailOf(
          await reassign(tx, agentA, intro, pair.brand, "workload"),
        ),
        partyOwnerAgent: detailOf(
          await reassign(tx, agentA, ownedIntro, agentB, "workload"),
        ),
        member: detailOf(
          await reassign(tx, agentA, intro, stranger, "workload"),
        ),
        notApproved: detailOf(
          await reassign(tx, agentA, pending, agentB, "workload"),
        ),
        aal1: codeOf(
          await asInternal(
            tx,
            agentA,
            REASSIGN,
            [intro, agentB, "workload", null],
            {
              aal: "aal1",
            },
          ),
        ),
        asMember: codeOf(
          await asParty(tx, "advertiser", pair.brand, REASSIGN, [
            intro,
            agentB,
            "workload",
            null,
          ]),
        ),
        unknown: codeOf(
          await reassign(tx, agentA, randomUUID(), agentB, "workload"),
        ),
      };
      await suspend(tx, agentB);
      refusals.suspended = detailOf(
        await reassign(tx, agentA, intro, agentB, "workload"),
      );
      return {
        refusals,
        owners: [
          (await stateOf(tx, intro)).owner_agent_id,
          (await stateOf(tx, ownedIntro)).owner_agent_id,
        ],
        ownership: [
          ...(await ownershipOf(tx, "introduction_id", intro)),
          ...(await ownershipOf(tx, "introduction_id", ownedIntro)),
        ],
        events: [
          ...(await eventTypesOf(tx, intro)),
          ...(await eventTypesOf(tx, ownedIntro)),
        ],
      };
    });
    expect(result.refusals).toEqual({
      badReason: "22023 reassignment_reason_invalid",
      noReason: "22023 reassignment_reason_invalid",
      otherNoComment: "22023 reassignment_comment_required",
      otherBlank: "22023 reassignment_comment_required",
      tooLong: "22023 reassignment_comment_too_long",
      sameOwner: "22023 new_owner_unchanged",
      noOwner: "22023 new_owner_unchanged",
      party: "22023 new_owner_conflict",
      partyOwnerAgent: "22023 new_owner_conflict",
      member: "22023 new_owner_unavailable",
      notApproved: "55000 entry_closed",
      aal1: INSUFFICIENT_PRIVILEGE,
      asMember: INSUFFICIENT_PRIVILEGE,
      unknown: INSUFFICIENT_PRIVILEGE,
      suspended: "22023 new_owner_unavailable",
    });
    expect(result.owners).toEqual([agentA, agentA]);
    expect(result.ownership).toEqual([]);
    expect(result.events).toEqual([]);
  });

  it("L4A-T10 0422 (L4CS-1; D50, 14 RG39): an agent neither owner nor masked reassigns nothing, to himself or to a third, before and after the reveal, nor lists its candidates (42501 before any check of the reason or the new owner); the owner and the admin still list them; nothing written", async () => {
    const result = await scenario(async (tx) => {
      const { intro: revealed, session } = await readyToReveal(tx);
      firstOf(await approve(tx, agentA, revealed, true, session));
      const unrevealed = await approvedIntro(tx, await newPair(tx));
      const snapshot = async () => ({
        traces: [await tracesOf(tx, revealed), await tracesOf(tx, unrevealed)],
        events: [
          ...(await eventTypesOf(tx, revealed)),
          ...(await eventTypesOf(tx, unrevealed)),
        ],
        owners: [
          (await stateOf(tx, revealed)).owner_agent_id,
          (await stateOf(tx, unrevealed)).owner_agent_id,
        ],
        deals: await tx<{ owner: string }[]>`
          select owner_agent_id::text as owner from billing.deals
           where introduction_id = ${revealed}`,
      });
      const before = await snapshot();
      const refusals: Record<string, string> = {};
      for (const [name, intro] of [
        ["revealed", revealed],
        ["unrevealed", unrevealed],
      ] as const) {
        refusals[`${name} to himself`] = detailOf(
          await reassign(tx, agentB, intro, agentB, "workload"),
        );
        refusals[`${name} to a third`] = detailOf(
          await reassign(tx, agentB, intro, adminA, "workload"),
        );
        refusals[`${name} without a reason`] = detailOf(
          await reassign(tx, agentB, intro, agentB, "nope"),
        );
        refusals[`${name} candidates`] = detailOf(
          await asInternal(tx, agentB, CANDIDATES, [intro]),
        );
      }
      const listedBy = async (account: string) => {
        const outcome = await asInternal<{ account_id: string }>(
          tx,
          account,
          CANDIDATES,
          [revealed],
        );
        return outcome.outcome === "rows"
          ? outcome.rows.map((row) => row.account_id)
          : [detailOf(outcome)];
      };
      return {
        before,
        after: await snapshot(),
        refusals,
        byOwner: await listedBy(agentA),
        byAdmin: await listedBy(adminA),
      };
    });
    expect(result.refusals).toEqual({
      "revealed to himself": INSUFFICIENT_PRIVILEGE,
      "revealed to a third": INSUFFICIENT_PRIVILEGE,
      "revealed without a reason": INSUFFICIENT_PRIVILEGE,
      "revealed candidates": INSUFFICIENT_PRIVILEGE,
      "unrevealed to himself": INSUFFICIENT_PRIVILEGE,
      "unrevealed to a third": INSUFFICIENT_PRIVILEGE,
      "unrevealed without a reason": INSUFFICIENT_PRIVILEGE,
      "unrevealed candidates": INSUFFICIENT_PRIVILEGE,
    });
    expect(result.after).toEqual(result.before);
    expect(result.before.owners).toEqual([agentA, agentA]);
    expect(result.before.deals).toEqual([{ owner: agentA }]);
    expect(result.before.traces[0]).toMatchObject({
      revealed: true,
      conversations: 1,
    });
    for (const listed of [result.byOwner, result.byAdmin]) {
      expect(listed).not.toContain(agentA);
      expect(listed).toEqual(expect.arrayContaining([agentB, adminA]));
    }
  });
});

// T4 ----------------------------------------------------------------------------------------------

describe("L4A-T10 T4 of 0410 (03 I-4; avis S 2, S 8)", () => {
  it("L4A-T10 T4 the three acts are definers of influx_intro_owner executed by agents and admins, the two identity helpers definers of influx_identity_definer executed by influx_intro_owner alone, all with an empty search_path; the guard of the comment is an invoker executed by nobody", async () => {
    const rows = await scenario(
      (tx) => tx<
        {
          signature: string;
          owner: string;
          definer: boolean;
          config: string[] | null;
          grantees: string | null;
        }[]
      >`
        select p.oid::regprocedure::text as signature,
               pg_catalog.pg_get_userbyid(p.proowner) as owner,
               p.prosecdef as definer,
               p.proconfig as config,
               (select string_agg(pg_catalog.pg_get_userbyid(a.grantee), ','
                                  order by pg_catalog.pg_get_userbyid(a.grantee))
                  from pg_catalog.aclexplode(
                         coalesce(p.proacl, pg_catalog.acldefault('f', p.proowner))) a
                 where a.privilege_type = 'EXECUTE' and a.grantee <> p.proowner) as grantees
          from pg_catalog.pg_proc p
         where p.oid in ('matching.approve_introduction(uuid, uuid, boolean)'::regprocedure,
                         'matching.reject_introduction(uuid, text, text)'::regprocedure,
                         'matching.reassign_introduction(uuid, uuid, text, text)'::regprocedure,
                         'identity.fresh_second_factor_at(uuid)'::regprocedure,
                         'identity.lock_introduction_agent(uuid)'::regprocedure,
                         'matching.assert_rejection_comment_write_once()'::regprocedure)
         order by 1`,
    );
    expect(rows).toEqual([
      {
        signature: "identity.fresh_second_factor_at(uuid)",
        owner: "influx_identity_definer",
        definer: true,
        config: ['search_path=""'],
        grantees: "influx_intro_owner",
      },
      {
        signature: "identity.lock_introduction_agent(uuid)",
        owner: "influx_identity_definer",
        definer: true,
        config: ['search_path=""'],
        grantees: "influx_intro_owner",
      },
      {
        signature: "matching.approve_introduction(uuid,uuid,boolean)",
        owner: "influx_intro_owner",
        definer: true,
        config: ['search_path=""'],
        grantees: "influx_admin,influx_agent",
      },
      {
        signature: "matching.assert_rejection_comment_write_once()",
        owner: "postgres",
        definer: false,
        config: ['search_path=""'],
        grantees: null,
      },
      {
        signature: "matching.reassign_introduction(uuid,uuid,text,text)",
        owner: "influx_intro_owner",
        definer: true,
        config: ['search_path=""'],
        grantees: "influx_admin,influx_agent",
      },
      {
        signature: "matching.reject_introduction(uuid,text,text)",
        owner: "influx_intro_owner",
        definer: true,
        config: ['search_path=""'],
        grantees: "influx_admin,influx_agent",
      },
    ]);
  });
});
