// L4A-08 (L4A-T8; jalons/l4a/08.md; modele §3, §5, §7, §8, §12; 03 C(18); 13 RG68, RG74, RG82, RG88,
// RG100, RG101; 18 T18, TM2): acceptance, refusal B and the identity reveal (0408).
// - The first acceptance writes the caller's side alone; the second valid one reveals: one
//   conversation and its three participants, one deal born empty, three e-mails, conversation.opened
//   in common, one identity_revealed event; a re-acceptance under new CGU (RG68).
// - TM2.1: a failure on any of the reveal's writes leaves no trace at all.
// - T18 a) nobody executes reveal_identity(); its marker cannot be planted by a member (avis S 3);
//   T18 e) a third party, an agent, an admin or an unknown id: 42501.
// - The refusal B: its five columns, the neutral e-mail only to a party that had accepted, the
//   comment never journaled; its reasons and comment judged.
// - The projection read_own_introductions(): C(18), RG100, RG101, one answer for what it does not
//   serve; its own submission; no created_at nor sla_due_at.
// - Two acceptances at once under committed connections: one reveal; T4 of the four functions.
// Each case but the race runs in a rolled-back transaction of the local superuser, which writes the
// fixtures outside the guards and acts as apps/api does (influx_app, then the member role).
import {
  accountIdOf,
  CAMPAIGN_IDS,
  connectAsLocalSuperuser,
  inRolledBackTransaction,
  type UserContext,
} from "@influx/test-kit/db";
import { randomInt, randomUUID } from "node:crypto";
import type postgres from "postgres";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  actAsInternal,
  actAsMember,
  localSuperuser,
  lockWaitersBehind,
  testDataSet,
} from "./support.ts";

type Tx = postgres.TransactionSql;
type Db = postgres.Sql | postgres.TransactionSql;
type Row = Record<string, unknown>;
type Parameter = postgres.ParameterOrJSON<never> | null | undefined;
type Side = "advertiser" | "creator";
type Origin =
  "brand_contact_request" | "creator_application" | "influx_proposal";

const agentA = accountIdOf("agent", "a");
const adminA = accountIdOf("admin", "a");

const PITCH = `L4A-T8 pitch ${"p".repeat(130)}`;
const REASON = "L4A-T8 INFLUXX proposes this creator for the brief";
const REFERENCE = /^MER-\d{4}-\d{6}$/;

/** The thirteen columns of read_own_introductions(): never created_at, sla_due_at nor the other party. */
const VIEW_KEYS = [
  "accepted_at",
  "acceptance_current",
  "campaign_id",
  "declined_at",
  "introduction_id",
  "opened_at",
  "origin",
  "own_submission",
  "reason_code",
  "reference",
  "side",
  "state",
  "submitted_at",
].sort();

type View = {
  introduction_id: string;
  reference: string | null;
  origin: string | null;
  campaign_id: string | null;
  side: string;
  state: string;
  reason_code: string | null;
  submitted_at: unknown;
  accepted_at: unknown;
  acceptance_current: boolean;
  declined_at: unknown;
  opened_at: unknown;
  own_submission: Row | null;
};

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

function codeOf(outcome: Outcome<unknown>): string {
  return outcome.outcome === "error" ? outcome.code : "ok";
}

function detailOf(outcome: Outcome<unknown>): string {
  return outcome.outcome === "error"
    ? `${outcome.code} ${outcome.detail ?? ""}`.trim()
    : "ok";
}

function rowsOf<T>(outcome: Outcome<T>): T[] {
  if (outcome.outcome !== "rows") {
    throw new Error(`expected rows, got ${detailOf(outcome)}`);
  }
  return outcome.rows;
}

/** The answer of an act: the caller's own row, as a JSON object. */
function answerOf(outcome: Outcome<{ answer: View }>): View {
  const [row] = rowsOf(outcome);
  if (row === undefined) throw new Error("the act answered no row");
  return row.answer;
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
  return `MER-2097-${String(sequence % 1000000).padStart(6, "0")}`;
}

async function newAccount(tx: Db, role: Side): Promise<string> {
  const id = randomUUID();
  await tx`
    insert into identity.accounts
      (id, auth_user_id, email, email_verified_at, country_code, preferred_language, display_name,
       is_adult_attested, adult_attested_at, declared_status)
    values (${id}, ${randomUUID()}, ${`l4a-t8-${id}@example.test`}, now(), 'FR', 'fr',
            'L4A T8 Person', true, now(),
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

/**
 * A new CGU version of `locale` in force from now, the previous one closed (motif tm10). The data
 * set loads French only, so a test that needs English publishes it in its own transaction.
 */
async function publishNewTerms(
  tx: Db,
  locale: "fr" | "en" = "fr",
): Promise<string> {
  await tx`
    update identity.terms_versions
       set effective_to = greatest(effective_from + interval '1 second', now())
     where document_kind = 'terms_of_service' and locale = ${locale} and effective_to is null`;
  // terms_versions_label_format: 40 characters at most
  const label = `l4a-t8-${randomUUID().slice(0, 18)}`;
  const text = `# ${label}\n\nConditions d’essai de la ligne L4A-08.\n`;
  const [row] = await tx<{ id: string }[]>`
    insert into identity.terms_versions
      (document_kind, locale, version_label, content_uri, content_hash, requires_acceptance,
       published_at, effective_from, effective_to, content)
    values ('terms_of_service', ${locale}, ${label}, ${`legal/terms_of_service/${locale}/${label}.md`},
            sha256(convert_to(${text}, 'UTF8')), true, now(), now(), null, ${text})
    returning id::text`;
  if (row === undefined) throw new Error("no new CGU version");
  return row.id;
}

type IntroFields = {
  origin?: Origin;
  status?: "pending_review" | "approved" | "rejected" | "withdrawn" | "expired";
  brandAccepted?: boolean;
  creatorAccepted?: boolean;
  terms?: string;
  rejection?: string;
  expiry?: string;
  decided?: boolean;
  /** Its campaign: none for a contact request, campaign a otherwise, unless given. */
  campaign?: string | null;
};

/** One introduction written by the superuser: an approved contact request by default, nobody accepted. */
async function newIntro(
  tx: Tx,
  pair: Pair,
  fields: IntroFields = {},
): Promise<string> {
  const origin = fields.origin ?? "brand_contact_request";
  const status = fields.status ?? "approved";
  const proposal = origin === "influx_proposal";
  const terms = fields.terms ?? (await termsInForce(tx));
  const decided =
    fields.decided ??
    (proposal || status === "approved" || status === "rejected");
  const brandAccepted = fields.brandAccepted ?? false;
  const creatorAccepted = fields.creatorAccepted ?? false;
  const campaign =
    fields.campaign !== undefined
      ? fields.campaign
      : origin === "brand_contact_request"
        ? null
        : CAMPAIGN_IDS.a;
  // 0420: a member's withdrawal is its initiator's
  const withdrawnBy =
    status === "withdrawn" && !proposal
      ? origin === "creator_application"
        ? "creator"
        : "advertiser"
      : null;
  const [row] = await tx<{ id: string }[]>`
    insert into matching.introductions
      (reference, origin, origin_reason, advertiser_account_id, creator_account_id, campaign_id,
       owner_agent_id, advertiser_country_at_intro, creator_country_at_intro, status, sla_due_at,
       decided_at, advertiser_accepted_at, advertiser_terms_version_id, creator_accepted_at,
       creator_terms_version_id, rejection_reason_code, expiry_reason, withdrawn_by_side)
    values (${nextReference()}, ${origin}, ${proposal ? REASON : null}, ${pair.brand},
            ${pair.creator}, ${campaign},
            ${decided ? agentA : null}, 'FR', 'FR', ${status},
            ${proposal ? null : "2099-01-01T00:00:00Z"},
            case when ${decided}::boolean then now() end,
            case when ${brandAccepted}::boolean then now() end,
            case when ${brandAccepted}::boolean then ${terms}::uuid end,
            case when ${creatorAccepted}::boolean then now() end,
            case when ${creatorAccepted}::boolean then ${terms}::uuid end,
            ${fields.rejection ?? null}, ${fields.expiry ?? null}::matching.expiry_reason,
            ${withdrawnBy}::matching.party_side)
    returning id::text`;
  if (row === undefined) throw new Error("no introduction");
  return row.id;
}

/** What a party wrote into an introduction, with one format. */
async function submit(
  tx: Tx,
  intro: string,
  author: string,
  kind: "creator_application" | "brand_contact_request",
): Promise<void> {
  const application = kind === "creator_application";
  const [row] = await tx<{ id: string }[]>`
    insert into matching.interest_submissions
      (introduction_id, submitted_by_account_id, submitted_by_role, kind, campaign_id, attempt_no,
       pitch, concept, accepts_gift, available_on_period, terms_version_id)
    values (${intro}, ${author}, ${application ? "creator" : "advertiser"}, ${kind},
            ${application ? CAMPAIGN_IDS.a : null}, ${application ? 1 : null}, ${PITCH},
            ${application ? "L4A T8 concept" : null}, ${application ? true : null},
            ${application ? true : null}, ${await termsInForce(tx)})
    returning id::text`;
  if (row === undefined) throw new Error("no submission");
  await tx`
    insert into matching.interest_submission_formats (submission_id, network_code, format_code)
    values (${row.id}, 'instagram', 'instagram_reel')`;
}

/** A reason of list A of `origin`, active (the refusal A of a fixture). */
async function reasonA(tx: Db, origin: Origin): Promise<string> {
  const [row] = await tx<{ code: string }[]>`
    select code from matching.rejection_reasons
     where applies_to = ${origin} and is_active order by position limit 1`;
  if (row === undefined) throw new Error(`no reason A for ${origin}`);
  return row.code;
}

async function suspend(tx: Db, account: string): Promise<void> {
  await tx`
    update identity.accounts set status = 'suspended', suspended_at = now() where id = ${account}`;
}

// the acts, as apps/api calls them ----------------------------------------------------------------

// 0430 (L4DS-2): the members accept through accept_introduction alone, the box ticked and the CGU
// version in force shown; record_introduction_acceptance (0408) is reached through it, or by its owner
const ACCEPT =
  "select matching.accept_introduction($1::uuid, true, $2::uuid) as answer";
const RECORD =
  "select matching.record_introduction_acceptance($1::uuid) as answer";
const DECLINE =
  "select matching.record_introduction_decline($1::uuid, $2::text, $3::text) as answer";
const READ = "select r.* from matching.read_own_introductions($1::uuid) r";

function session(side: Side, accountId: string): UserContext {
  return { accountId, role: side, aal: "aal1" };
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
    session(side, account),
    () => run<T>(tx, statement, parameters),
  );
}

/** The acceptance as apps/api calls it: every account of this file is French. */
async function accept(
  tx: Tx,
  side: Side,
  account: string,
  intro: string,
): Promise<Outcome<{ answer: View }>> {
  return asParty(tx, side, account, ACCEPT, [intro, await termsInForce(tx)]);
}

/**
 * 0430 (L4DS-2): the body of 0408, executed by no member any more, called by its owner under the
 * member's session, for an expectation proper to it (accept_introduction refuses a revealed
 * introduction before reaching it).
 */
async function recordAsOwner(
  tx: Tx,
  side: Side,
  account: string,
  intro: string,
): Promise<Outcome<{ answer: View }>> {
  await tx`select
    pg_catalog.set_config('influx.account', ${account}, true),
    pg_catalog.set_config('influx.role', ${side}, true),
    pg_catalog.set_config('influx.aal', 'aal1', true)`;
  await tx.unsafe("set local role influx_intro_owner");
  const outcome = await run<{ answer: View }>(tx, RECORD, [intro]);
  await tx.unsafe("reset role");
  await tx`select
    pg_catalog.set_config('influx.account', '', true),
    pg_catalog.set_config('influx.role', '', true),
    pg_catalog.set_config('influx.aal', '', true)`;
  return outcome;
}

function decline(
  tx: Tx,
  side: Side,
  account: string,
  intro: string,
  reason: string | null,
  comment: string | null = null,
): Promise<Outcome<{ answer: View }>> {
  return asParty(tx, side, account, DECLINE, [intro, reason, comment]);
}

function readOwn(
  tx: Tx,
  side: Side,
  account: string,
  intro: string | null,
): Promise<Outcome<View>> {
  return asParty<View>(tx, side, account, READ, [intro]);
}

/** One row of the projection, or the SQLSTATE and detail it raised. */
async function seen(
  tx: Tx,
  side: Side,
  account: string,
  intro: string,
): Promise<Row | string> {
  const outcome = await readOwn(tx, side, account, intro);
  if (outcome.outcome === "error") return detailOf(outcome);
  const [row] = outcome.rows;
  if (row === undefined) return "no row";
  return {
    state: row.state,
    origin: row.origin,
    reason_code: row.reason_code,
    reference: row.reference,
  };
}

// what the base holds -----------------------------------------------------------------------------

/** The register lines of `subjects`, in their order. */
function eventsOf(tx: Db, subjects: readonly string[]) {
  return tx<
    {
      event_type: string;
      subject_id: string;
      actor_account_id: string | null;
      payload: Record<string, unknown>;
    }[]
  >`
    select event_type, subject_id::text, actor_account_id::text, payload
      from audit.audit_events
     where subject_id = any(${[...subjects]}::uuid[])
     order by recorded_at, seq`;
}

type Traces = {
  revealed: boolean;
  conversations: number;
  participants: number;
  messages: number;
  deals: number;
  emails: number;
  outbox: number;
  revealed_events: number;
};

/** Every trace a reveal leaves, counted. */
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
           (select count(*)::int from audit.audit_events
             where subject_id = ${intro}
               and event_type = 'introduction.identity_revealed') as revealed_events`;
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
  revealed_events: 0,
};

async function markerOf(tx: Db): Promise<string> {
  const [row] = await tx<{ marker: string }[]>`
    select coalesce(current_setting('influx.reveal_ctx', true), '') as marker`;
  return row?.marker ?? "";
}

// acceptance and reveal ---------------------------------------------------------------------------

describe("L4A-T8 a party accepts, the second valid acceptance reveals (13 RG68, RG74; 18 T18, TM2.2)", () => {
  it("L4A-T8 T18 d) the first acceptance writes the caller's side alone under the CGU version in force of its language: no reveal, party_accepted, the acceptance at the screen; accepted again, nothing more; the answer is its own row and says nothing of the other party", async () => {
    const outcome = await scenario(async (tx) => {
      const pair = await newPair(tx);
      const terms = await termsInForce(tx);
      const intro = await newIntro(tx, pair);
      const answer = answerOf(await accept(tx, "creator", pair.creator, intro));
      const again = answerOf(await accept(tx, "creator", pair.creator, intro));
      const [row] = await tx<Row[]>`
        select advertiser_accepted_at, advertiser_terms_version_id::text as advertiser_terms,
               creator_accepted_at is not null as creator_accepted,
               creator_terms_version_id::text as creator_terms, identity_revealed_at
          from matching.introductions where id = ${intro}`;
      const screen = await tx<Row[]>`
        select account_id::text, terms_version_id::text, channel::text, nature::text
          from identity.terms_acceptances where introduction_id = ${intro}`;
      return {
        pair,
        terms,
        intro,
        answer,
        again,
        row,
        screen,
        events: await eventsOf(tx, [intro]),
        traces: await tracesOf(tx, intro),
      };
    });
    expect(Object.keys(outcome.answer).sort()).toEqual(VIEW_KEYS);
    expect(outcome.answer).toMatchObject({
      introduction_id: outcome.intro,
      reference: null,
      origin: "brand_contact_request",
      campaign_id: null,
      side: "creator",
      state: "approved",
      reason_code: null,
      submitted_at: null,
      acceptance_current: true,
      declined_at: null,
      opened_at: null,
      own_submission: null,
    });
    expect(outcome.answer.accepted_at).not.toBeNull();
    expect(JSON.stringify(outcome.answer)).not.toContain(outcome.pair.brand);
    expect(outcome.again).toEqual(outcome.answer);
    expect(outcome.row).toEqual({
      advertiser_accepted_at: null,
      advertiser_terms: null,
      creator_accepted: true,
      creator_terms: outcome.terms,
      identity_revealed_at: null,
    });
    expect(outcome.screen).toEqual([
      {
        account_id: outcome.pair.creator,
        terms_version_id: outcome.terms,
        channel: "introduction_screen",
        nature: "acceptance",
      },
    ]);
    expect(
      outcome.events.map((event) => [
        event.event_type,
        event.actor_account_id,
        event.payload,
      ]),
    ).toEqual([
      [
        "introduction.party_accepted",
        outcome.pair.creator,
        { side: "creator", terms_version_id: outcome.terms },
      ],
    ]);
    expect(outcome.traces).toEqual(NO_TRACE);
  });

  it("L4A-T8 T18 f) TM2.2: the second acceptance reveals once: identity_revealed_at, one conversation and its three participants, one deal open and empty, two reveal_confirmation and one agent_instruction e-mails, conversation.opened in common alone, identity_revealed then party_accepted; accepted again, nothing written", async () => {
    const outcome = await scenario(async (tx) => {
      const pair = await newPair(tx);
      const terms = await termsInForce(tx);
      const intro = await newIntro(tx, pair, { brandAccepted: true });
      const answer = answerOf(await accept(tx, "creator", pair.creator, intro));
      const marker = await markerOf(tx);
      const again = answerOf(
        await recordAsOwner(tx, "creator", pair.creator, intro),
      );
      const brand = rowsOf(await readOwn(tx, "advertiser", pair.brand, intro));
      const conversations = await tx<{ id: string; kind: string }[]>`
        select id::text, kind::text from messaging.conversations where introduction_id = ${intro}`;
      const participants = await tx<Row[]>`
        select p.account_id::text, p.participant_role::text, p.added_by_account_id
          from messaging.conversation_participants p
          join messaging.conversations c on c.id = p.conversation_id
         where c.introduction_id = ${intro} order by p.participant_role::text`;
      const messages = await tx<Row[]>`
        select m.channel::text, m.kind::text, m.system_event_code, m.system_params
          from messaging.messages m
          join messaging.conversations c on c.id = m.conversation_id
         where c.introduction_id = ${intro}`;
      const deals = await tx<Row[]>`
        select owner_agent_id::text, state::text, revealed_at is not null as revealed, currency,
               negotiated_amount_minor, agreed_commission_amount_minor,
               advertiser_share_amount_minor, creator_share_amount_minor
          from billing.deals where introduction_id = ${intro}`;
      const emails = await tx<Row[]>`
        select email_kind::text, recipient_account_id::text
          from matching.introduction_emails where introduction_id = ${intro}
         order by email_kind, recipient_account_id`;
      return {
        pair,
        terms,
        intro,
        answer,
        again,
        marker,
        brand,
        conversations,
        participants,
        messages,
        deals,
        emails,
        events: await eventsOf(tx, [intro]),
        traces: await tracesOf(tx, intro),
      };
    });
    expect(outcome.answer).toMatchObject({
      introduction_id: outcome.intro,
      side: "creator",
      state: "open",
      acceptance_current: true,
    });
    expect(outcome.answer.reference).toMatch(REFERENCE);
    expect(outcome.answer.opened_at).not.toBeNull();
    expect(JSON.stringify(outcome.answer)).not.toContain(outcome.pair.brand);
    expect(outcome.again).toEqual(outcome.answer);
    expect(outcome.marker).toBe("");
    expect(outcome.brand.map((row) => [row.side, row.state])).toEqual([
      ["advertiser", "open"],
    ]);
    const [conversation] = outcome.conversations;
    expect(outcome.conversations).toHaveLength(1);
    expect(conversation?.kind).toBe("introduction");
    expect(outcome.participants).toEqual(
      [
        {
          account_id: outcome.pair.brand,
          participant_role: "advertiser",
          added_by_account_id: null,
        },
        {
          account_id: outcome.pair.creator,
          participant_role: "creator",
          added_by_account_id: null,
        },
        {
          account_id: agentA,
          participant_role: "agent",
          added_by_account_id: null,
        },
      ].sort((a, b) => a.participant_role.localeCompare(b.participant_role)),
    );
    expect(outcome.messages).toEqual([
      {
        channel: "common",
        kind: "system",
        system_event_code: "conversation.opened",
        system_params: { introduction_id: outcome.intro },
      },
    ]);
    expect(outcome.deals).toEqual([
      {
        owner_agent_id: agentA,
        state: "open",
        revealed: true,
        currency: null,
        negotiated_amount_minor: null,
        agreed_commission_amount_minor: null,
        advertiser_share_amount_minor: null,
        creator_share_amount_minor: null,
      },
    ]);
    expect(outcome.emails).toEqual(
      [
        { email_kind: "agent_instruction", recipient_account_id: agentA },
        {
          email_kind: "reveal_confirmation",
          recipient_account_id: outcome.pair.brand,
        },
        {
          email_kind: "reveal_confirmation",
          recipient_account_id: outcome.pair.creator,
        },
      ].sort((a, b) =>
        `${a.email_kind} ${a.recipient_account_id}`.localeCompare(
          `${b.email_kind} ${b.recipient_account_id}`,
        ),
      ),
    );
    expect(
      outcome.events.map((event) => [event.event_type, event.payload]),
    ).toEqual([
      ["introduction.identity_revealed", { conversation_id: conversation?.id }],
      [
        "introduction.party_accepted",
        { side: "creator", terms_version_id: outcome.terms },
      ],
    ]);
    expect(outcome.traces).toEqual({
      revealed: true,
      conversations: 1,
      participants: 3,
      messages: 1,
      deals: 1,
      emails: 3,
      outbox: 3,
      revealed_events: 1,
    });
  });

  it("L4A-T8 RG68: an acceptance under a superseded CGU version does not open; its party reads it stale, re-accepts under the version in force (party_reaccepted) and the introduction opens", async () => {
    const outcome = await scenario(async (tx) => {
      const pair = await newPair(tx);
      const intro = await newIntro(tx, pair, { brandAccepted: true });
      const fresh = await publishNewTerms(tx);
      const creator = answerOf(
        await accept(tx, "creator", pair.creator, intro),
      );
      const afterCreator = await tracesOf(tx, intro);
      const [stale] = rowsOf(
        await readOwn(tx, "advertiser", pair.brand, intro),
      );
      const brand = answerOf(await accept(tx, "advertiser", pair.brand, intro));
      const [row] = await tx<Row[]>`
        select advertiser_terms_version_id::text as advertiser_terms,
               creator_terms_version_id::text as creator_terms
          from matching.introductions where id = ${intro}`;
      return {
        pair,
        intro,
        fresh,
        creator,
        afterCreator,
        stale,
        brand,
        row,
        events: await eventsOf(tx, [intro]),
        traces: await tracesOf(tx, intro),
      };
    });
    expect(outcome.creator.state).toBe("approved");
    expect(outcome.afterCreator).toEqual(NO_TRACE);
    expect(outcome.stale).toMatchObject({
      state: "approved",
      acceptance_current: false,
    });
    expect(outcome.brand).toMatchObject({
      state: "open",
      side: "advertiser",
      acceptance_current: true,
    });
    expect(outcome.row).toEqual({
      advertiser_terms: outcome.fresh,
      creator_terms: outcome.fresh,
    });
    expect(
      outcome.events.map((event) => [
        event.event_type,
        event.actor_account_id,
        event.payload.side ?? null,
      ]),
    ).toEqual([
      ["introduction.party_accepted", outcome.pair.creator, "creator"],
      ["introduction.identity_revealed", outcome.pair.brand, null],
      ["introduction.party_reaccepted", outcome.pair.brand, "advertiser"],
    ]);
    expect(outcome.traces.revealed_events).toBe(1);
    expect(outcome.traces.conversations).toBe(1);
  });

  it("L4A-T8 modele §5: the other party suspended answers 55000 introduction_unavailable, the caller suspended 42501 account_suspended; nothing written", async () => {
    const outcome = await scenario(async (tx) => {
      const first = await newPair(tx);
      const firstIntro = await newIntro(tx, first, { brandAccepted: true });
      await suspend(tx, first.brand);
      const other = await accept(tx, "creator", first.creator, firstIntro);
      const second = await newPair(tx);
      const secondIntro = await newIntro(tx, second, { brandAccepted: true });
      await suspend(tx, second.creator);
      const caller = await accept(tx, "creator", second.creator, secondIntro);
      const declined = await decline(
        tx,
        "creator",
        second.creator,
        secondIntro,
        "not_relevant",
      );
      const [row] = await tx<{ accepted: number; screens: number }[]>`
        select (select count(*)::int from matching.introductions
                 where id in (${firstIntro}, ${secondIntro})
                   and (creator_accepted_at is not null or status <> 'approved')) as accepted,
               (select count(*)::int from identity.terms_acceptances
                 where introduction_id in (${firstIntro}, ${secondIntro})) as screens`;
      return {
        other: detailOf(other),
        caller: detailOf(caller),
        declined: detailOf(declined),
        row,
        events: await eventsOf(tx, [firstIntro, secondIntro]),
        traces: [
          await tracesOf(tx, firstIntro),
          await tracesOf(tx, secondIntro),
        ],
      };
    });
    expect(outcome.other).toBe("55000 introduction_unavailable");
    expect(outcome.caller).toBe("42501 account_suspended");
    expect(outcome.declined).toBe("42501 account_suspended");
    expect(outcome.row).toEqual({ accepted: 0, screens: 0 });
    expect(outcome.events).toEqual([]);
    expect(outcome.traces).toEqual([NO_TRACE, NO_TRACE]);
  });

  it("L4A-T8 the write-once trigger lets a party re-accept only before the reveal, by a distinct version, never dated earlier (13 RG68; TM2.3)", async () => {
    const outcome = await scenario(async (tx) => {
      const pair = await newPair(tx);
      const intro = await newIntro(tx, pair, { brandAccepted: true });
      const fresh = await publishNewTerms(tx);
      const sameVersion = await run(
        tx,
        "update matching.introductions set advertiser_accepted_at = now() + interval '1 minute' " +
          "where id = $1",
        [intro],
      );
      const earlier = await run(
        tx,
        "update matching.introductions set advertiser_accepted_at = now() - interval '1 day', " +
          "advertiser_terms_version_id = $2 where id = $1",
        [intro, fresh],
      );
      const renewed = await run(
        tx,
        "update matching.introductions set advertiser_accepted_at = now() + interval '1 minute', " +
          "advertiser_terms_version_id = $2 where id = $1",
        [intro, fresh],
      );
      // revealed through the acts, then no acceptance moves any more
      rowsOf(await accept(tx, "creator", pair.creator, intro));
      const english = await publishNewTerms(tx, "en");
      const afterReveal = await run(
        tx,
        "update matching.introductions set creator_accepted_at = now() + interval '2 minutes', " +
          "creator_terms_version_id = $2 where id = $1",
        [intro, english],
      );
      const revealed = await tracesOf(tx, intro);
      return {
        sameVersion: detailOf(sameVersion),
        earlier: detailOf(earlier),
        renewed: detailOf(renewed),
        afterReveal: detailOf(afterReveal),
        revealed: revealed.revealed,
      };
    });
    expect(outcome).toEqual({
      sameVersion: "55000 introduction_write_once",
      earlier: "55000 introduction_write_once",
      renewed: "ok",
      afterReveal: "55000 introduction_write_once",
      revealed: true,
    });
  });
});

// TM2.1: all or nothing ---------------------------------------------------------------------------

const FAILING_TABLES = [
  "messaging.conversations",
  "messaging.conversation_participants",
  "billing.deals",
  "matching.introduction_emails",
  "leads.outbox_events",
  "messaging.messages",
  "audit.audit_events",
] as const;

describe("L4A-T8 TM2.1 the reveal is all or nothing (13 RG74)", () => {
  it.each(FAILING_TABLES)(
    "L4A-T8 TM2.1 a failure on %s leaves no trace: not revealed, no acceptance, conversation, participant, deal, e-mail, message nor event",
    async (table) => {
      const outcome = await scenario(async (tx) => {
        const pair = await newPair(tx);
        const intro = await newIntro(tx, pair, { brandAccepted: true });
        await tx.unsafe(
          "create function matching.l4a_t8_fail() returns trigger language plpgsql " +
            "set search_path = '' as $$ begin " +
            "raise exception 'l4a_t8_fail' using errcode = 'P0001', detail = 'l4a_t8_fail'; " +
            "end $$",
        );
        await tx.unsafe(
          "grant execute on function matching.l4a_t8_fail() to public",
        );
        await tx.unsafe(
          `create trigger l4a_t8_fail before insert on ${table} ` +
            "for each row execute function matching.l4a_t8_fail()",
        );
        const failed = await accept(tx, "creator", pair.creator, intro);
        await tx.unsafe(`drop trigger l4a_t8_fail on ${table}`);
        const [row] = await tx<{ accepted: boolean; screens: number }[]>`
          select creator_accepted_at is not null as accepted,
                 (select count(*)::int from identity.terms_acceptances
                   where introduction_id = ${intro}) as screens
            from matching.introductions where id = ${intro}`;
        return {
          failed: detailOf(failed),
          row,
          events: await eventsOf(tx, [intro]),
          traces: await tracesOf(tx, intro),
        };
      });
      expect(outcome.failed).toBe("P0001 l4a_t8_fail");
      expect(outcome.row).toEqual({ accepted: false, screens: 0 });
      expect(outcome.events).toEqual([]);
      expect(outcome.traces).toEqual(NO_TRACE);
    },
  );
});

// the reveal's door -------------------------------------------------------------------------------

const EXECUTION_ROLES = [
  "influx_admin",
  "influx_advertiser",
  "influx_agent",
  "influx_app",
  "influx_creator",
  "influx_worker",
];

describe("L4A-T8 nobody reaches reveal_identity() but its two callers (T18 a, e; avis S 3)", () => {
  it("L4A-T8 T18 a) no execution role executes reveal_identity(); called directly it answers 42501, without its marker 42501 reveal_context_missing, the marker of another introduction too, and an introduction not ready 55000 reveal_not_ready", async () => {
    const outcome = await scenario(async (tx) => {
      const privileges = await tx<{ role: string; can: boolean }[]>`
        select r as role,
               has_function_privilege(r, 'matching.reveal_identity(uuid)', 'EXECUTE') as can
          from unnest(${EXECUTION_ROLES}::text[]) r order by r`;
      const pair = await newPair(tx);
      const intro = await newIntro(tx, pair, { brandAccepted: true });
      const REVEAL =
        "select matching.reveal_identity($1::uuid) as conversation";
      const member = await asParty(tx, "creator", pair.creator, REVEAL, [
        intro,
      ]);
      const agent = await actAsInternal(
        tx,
        "influx_agent",
        { accountId: agentA, role: "agent", aal: "aal2" },
        () => run(tx, REVEAL, [intro]),
      );
      const bare = await run(tx, REVEAL, [intro]);
      await tx`select set_config('influx.reveal_ctx', ${randomUUID()}, true)`;
      const foreign = await run(tx, REVEAL, [intro]);
      await tx`select set_config('influx.reveal_ctx', ${intro}, true)`;
      const notReady = await run(tx, REVEAL, [intro]);
      await tx`select set_config('influx.reveal_ctx', '', true)`;
      return {
        privileges,
        member: codeOf(member),
        agent: codeOf(agent),
        bare: detailOf(bare),
        foreign: detailOf(foreign),
        notReady: detailOf(notReady),
        traces: await tracesOf(tx, intro),
      };
    });
    expect(outcome.privileges).toEqual(
      EXECUTION_ROLES.map((role) => ({ role, can: false })),
    );
    expect(outcome.member).toBe("42501");
    expect(outcome.agent).toBe("42501");
    expect(outcome.bare).toBe("42501 reveal_context_missing");
    expect(outcome.foreign).toBe("42501 reveal_context_missing");
    expect(outcome.notReady).toBe("55000 reveal_not_ready");
    expect(outcome.traces).toEqual(NO_TRACE);
  });

  it("L4A-T8 avis S 3: a marker planted by the member is overwritten by the act: the first acceptance does not open, the marker is empty after it, and reveal_identity() called next answers reveal_context_missing", async () => {
    const outcome = await scenario(async (tx) => {
      const pair = await newPair(tx);
      const intro = await newIntro(tx, pair);
      const terms = await termsInForce(tx);
      const planted = await actAsMember(
        tx,
        "influx_creator",
        session("creator", pair.creator),
        async () => {
          rowsOf(
            await run(tx, "select set_config('influx.reveal_ctx', $1, true)", [
              intro,
            ]),
          );
          const answer = answerOf(await run(tx, ACCEPT, [intro, terms]));
          return { answer, marker: await markerOf(tx) };
        },
      );
      const next = await run(tx, "select matching.reveal_identity($1::uuid)", [
        intro,
      ]);
      return {
        planted,
        next: detailOf(next),
        traces: await tracesOf(tx, intro),
      };
    });
    expect(outcome.planted.answer.state).toBe("approved");
    expect(outcome.planted.marker).toBe("");
    expect(outcome.next).toBe("42501 reveal_context_missing");
    expect(outcome.traces).toEqual(NO_TRACE);
  });

  it("L4A-T8 T18 e) a third party, an agent, an admin, an unknown id, a pending or refused introduction: 42501 for the acceptance, the refusal and the read", async () => {
    const outcome = await scenario(async (tx) => {
      const pair = await newPair(tx);
      const terms = await termsInForce(tx);
      const intro = await newIntro(tx, pair, { brandAccepted: true });
      const pending = await newIntro(tx, await newPair(tx), {
        status: "pending_review",
        brandAccepted: true,
      });
      const pendingPair = await tx<{ creator: string }[]>`
        select creator_account_id::text as creator from matching.introductions
         where id = ${pending}`;
      const thirdCreator = await newAccount(tx, "creator");
      const thirdBrand = await newAccount(tx, "advertiser");
      const unknown = randomUUID();
      const members: [Side, string, string][] = [
        ["creator", thirdCreator, intro],
        ["advertiser", thirdBrand, intro],
        ["creator", pair.creator, unknown],
        ["creator", pendingPair[0]?.creator ?? "", pending],
      ];
      const memberAnswers: string[] = [];
      for (const [side, account, target] of members) {
        memberAnswers.push(
          detailOf(await accept(tx, side, account, target)),
          detailOf(await decline(tx, side, account, target, "not_relevant")),
          detailOf(await readOwn(tx, side, account, target)),
        );
      }
      const internalAnswers: string[] = [];
      for (const [role, accountId] of [
        ["agent", agentA],
        ["admin", adminA],
      ] as const) {
        const answers = await actAsInternal(
          tx,
          role === "agent" ? "influx_agent" : "influx_admin",
          { accountId, role, aal: "aal2" },
          async () => [
            codeOf(await run(tx, ACCEPT, [intro, terms])),
            codeOf(await run(tx, DECLINE, [intro, "not_relevant", null])),
            codeOf(await run(tx, READ, [intro])),
          ],
        );
        internalAnswers.push(...answers);
      }
      return {
        memberAnswers,
        internalAnswers,
        events: await eventsOf(tx, [intro, pending]),
        traces: await tracesOf(tx, intro),
      };
    });
    expect(outcome.memberAnswers).toEqual(
      Array.from({ length: 12 }, () => "42501 introduction_forbidden"),
    );
    expect(outcome.internalAnswers).toEqual(
      Array.from({ length: 6 }, () => "42501"),
    );
    expect(outcome.events).toEqual([]);
    expect(outcome.traces).toEqual(NO_TRACE);
  });
});

// the refusal B -----------------------------------------------------------------------------------

describe("L4A-T8 a party declines before the reveal (13 RG82, RG88)", () => {
  it("L4A-T8 the refusal B writes its five columns and the trimmed comment, sends decline_neutral to the party that had accepted, journals side and reason without the comment; both read not_opened, the decliner alone its instant; then nothing more is accepted nor declined", async () => {
    const outcome = await scenario(async (tx) => {
      const pair = await newPair(tx);
      const intro = await newIntro(tx, pair, { brandAccepted: true });
      const answer = answerOf(
        await decline(
          tx,
          "creator",
          pair.creator,
          intro,
          "not_relevant",
          "  L4A T8 private words of the creator  ",
        ),
      );
      const [row] = await tx<Row[]>`
        select status::text, rejection_reason_code, declining_side::text, decline_reason_code,
               declined_at is not null as dated, declined_by_account_id::text as declined_by,
               decline_comment
          from matching.introductions where id = ${intro}`;
      const emails = await tx<Row[]>`
        select email_kind::text, recipient_account_id::text
          from matching.introduction_emails where introduction_id = ${intro}`;
      const [brand] = rowsOf(
        await readOwn(tx, "advertiser", pair.brand, intro),
      );
      const acceptAfter = await accept(tx, "creator", pair.creator, intro);
      const declineAfter = await decline(
        tx,
        "advertiser",
        pair.brand,
        intro,
        "other",
      );
      return {
        pair,
        intro,
        answer,
        row,
        emails,
        brand,
        acceptAfter: detailOf(acceptAfter),
        declineAfter: detailOf(declineAfter),
        events: await eventsOf(tx, [intro]),
      };
    });
    expect(outcome.answer).toMatchObject({
      state: "not_opened",
      side: "creator",
      reason_code: null,
      reference: null,
      opened_at: null,
    });
    expect(outcome.answer.declined_at).not.toBeNull();
    expect(outcome.row).toEqual({
      status: "rejected",
      rejection_reason_code: "declined_by_party",
      declining_side: "creator",
      decline_reason_code: "not_relevant",
      dated: true,
      declined_by: outcome.pair.creator,
      decline_comment: "L4A T8 private words of the creator",
    });
    expect(outcome.emails).toEqual([
      {
        email_kind: "decline_neutral",
        recipient_account_id: outcome.pair.brand,
      },
    ]);
    expect(outcome.brand).toMatchObject({
      state: "not_opened",
      side: "advertiser",
      declined_at: null,
      reason_code: null,
    });
    expect(JSON.stringify(outcome.brand)).not.toContain("not_relevant");
    expect(outcome.acceptAfter).toBe("42501 introduction_forbidden");
    expect(outcome.declineAfter).toBe("42501 introduction_forbidden");
    expect(
      outcome.events.map((event) => [
        event.event_type,
        event.actor_account_id,
        event.payload,
      ]),
    ).toEqual([
      [
        "introduction.party_declined",
        outcome.pair.creator,
        { side: "creator", reason_code: "not_relevant" },
      ],
    ]);
    expect(JSON.stringify(outcome.events)).not.toContain("private words");
  });

  it("L4A-T8 RG88: a refusal B where the other party had not accepted sends no e-mail; a party may decline after its own acceptance", async () => {
    const outcome = await scenario(async (tx) => {
      const pair = await newPair(tx);
      const proposal = await newIntro(tx, pair, { origin: "influx_proposal" });
      const quiet = answerOf(
        await decline(
          tx,
          "advertiser",
          pair.brand,
          proposal,
          "terms_not_suitable",
        ),
      );
      const other = await newPair(tx);
      const intro = await newIntro(tx, other);
      rowsOf(await accept(tx, "creator", other.creator, intro));
      const afterOwn = answerOf(
        await decline(
          tx,
          "creator",
          other.creator,
          intro,
          "no_longer_interested",
        ),
      );
      const [counts] = await tx<{ emails: number; outbox: number }[]>`
        select (select count(*)::int from matching.introduction_emails
                 where introduction_id in (${proposal}, ${intro})) as emails,
               (select count(*)::int from leads.outbox_events
                 where idempotency_key like ${`introduction.email:${proposal}:%`}
                    or idempotency_key like ${`introduction.email:${intro}:%`}) as outbox`;
      const [creatorView] = rowsOf(
        await readOwn(tx, "creator", pair.creator, proposal),
      );
      return { quiet, afterOwn, counts, creatorView };
    });
    expect(outcome.quiet.state).toBe("not_opened");
    expect(outcome.afterOwn.state).toBe("not_opened");
    expect(outcome.afterOwn.accepted_at).not.toBeNull();
    expect(outcome.counts).toEqual({ emails: 0, outbox: 0 });
    expect(outcome.creatorView).toMatchObject({
      state: "not_opened",
      origin: "influx_proposal",
      declined_at: null,
    });
  });

  it("L4A-T8 RG82: an unknown, retired or other-side reason, a required comment missing or blank, a comment over 1 000 characters answer 22023; nothing written until a valid refusal", async () => {
    const outcome = await scenario(async (tx) => {
      await tx`
        insert into matching.decline_reasons
          (code, label_key, available_to_side, requires_comment, sort_order, is_active)
        values ('l_four_a_eight_side', 'reason.introductionDecline.l_four_a_eight_side', 'creator',
                true, 91, true),
               ('l_four_a_eight_retired', 'reason.introductionDecline.l_four_a_eight_retired',
                'any', false, 92, false)`;
      const pair = await newPair(tx);
      const intro = await newIntro(tx, pair, { brandAccepted: true });
      const answers = [
        await decline(tx, "creator", pair.creator, intro, null),
        await decline(tx, "creator", pair.creator, intro, "l_four_a_unknown"),
        await decline(
          tx,
          "creator",
          pair.creator,
          intro,
          "l_four_a_eight_retired",
        ),
        await decline(
          tx,
          "advertiser",
          pair.brand,
          intro,
          "l_four_a_eight_side",
          "words",
        ),
        await decline(
          tx,
          "creator",
          pair.creator,
          intro,
          "l_four_a_eight_side",
        ),
        await decline(
          tx,
          "creator",
          pair.creator,
          intro,
          "l_four_a_eight_side",
          "   ",
        ),
        await decline(
          tx,
          "creator",
          pair.creator,
          intro,
          "l_four_a_eight_side",
          "w".repeat(1001),
        ),
      ].map(detailOf);
      const [before] = await tx<{ status: string; emails: number }[]>`
        select status::text,
               (select count(*)::int from matching.introduction_emails
                 where introduction_id = ${intro}) as emails
          from matching.introductions where id = ${intro}`;
      const valid = answerOf(
        await decline(
          tx,
          "creator",
          pair.creator,
          intro,
          "l_four_a_eight_side",
          "w".repeat(1000),
        ),
      );
      return { answers, before, valid };
    });
    expect(outcome.answers).toEqual([
      "22023 decline_reason_invalid",
      "22023 decline_reason_invalid",
      "22023 decline_reason_invalid",
      "22023 decline_reason_invalid",
      "22023 decline_comment_required",
      "22023 decline_comment_required",
      "22023 decline_comment_too_long",
    ]);
    expect(outcome.before).toEqual({ status: "approved", emails: 0 });
    expect(outcome.valid.state).toBe("not_opened");
  });
});

// the projection ----------------------------------------------------------------------------------

describe("L4A-T8 what a member reads of its introductions (modele §3; 03 C(18); 13 RG100, RG101)", () => {
  it("L4A-T8 C(18): the target sees nothing before approval, no refusal A nor withdrawal of a member; the initiator its state and reason; a party attached in the queue as an initiator, with the neutral reason of its list (0412, L4AS-1); a proposal withdrawn by INFLUXX; an expiry with its public sub-reason only; one answer for what is not served", async () => {
    const outcome = await scenario(async (tx) => {
      const cases: Record<string, { pair: Pair; intro: string }> = {};
      const add = async (name: string, fields: IntroFields) => {
        const pair = await newPair(tx);
        cases[name] = { pair, intro: await newIntro(tx, pair, fields) };
        return cases[name];
      };
      await add("request_pending", {
        status: "pending_review",
        brandAccepted: true,
      });
      await add("application_pending", {
        origin: "creator_application",
        status: "pending_review",
        creatorAccepted: true,
      });
      await add("request_refused", {
        status: "rejected",
        brandAccepted: true,
        rejection: await reasonA(tx, "brand_contact_request"),
      });
      const attached = await add("application_refused_attached", {
        origin: "creator_application",
        status: "rejected",
        creatorAccepted: true,
        rejection: await reasonA(tx, "creator_application"),
      });
      await submit(
        tx,
        attached.intro,
        attached.pair.brand,
        "brand_contact_request",
      );
      await add("request_withdrawn_after_approval", {
        status: "withdrawn",
        brandAccepted: true,
        decided: true,
      });
      await add("proposal_withdrawn", {
        origin: "influx_proposal",
        status: "withdrawn",
      });
      await add("proposal_expired_deadline", {
        origin: "influx_proposal",
        status: "expired",
        expiry: "application_deadline_passed",
      });
      await add("proposal_expired_suspended", {
        origin: "influx_proposal",
        status: "expired",
        expiry: "advertiser_suspended",
      });
      await add("request_expired_unclaimed", {
        status: "expired",
        brandAccepted: true,
        expiry: "creator_unavailable",
        decided: false,
      });
      const views: Record<
        string,
        { brand: Row | string; creator: Row | string }
      > = {};
      for (const [name, { pair, intro }] of Object.entries(cases)) {
        views[name] = {
          brand: await seen(tx, "advertiser", pair.brand, intro),
          creator: await seen(tx, "creator", pair.creator, intro),
        };
      }
      return {
        views,
        reasons: {
          request: await reasonA(tx, "brand_contact_request"),
          application: await reasonA(tx, "creator_application"),
        },
      };
    });
    const forbidden = "42501 introduction_forbidden";
    const view = (
      state: string,
      origin: string | null,
      reason: string | null = null,
    ) => ({
      state,
      origin,
      reason_code: reason,
      reference: null,
    });
    expect(outcome.views).toEqual({
      request_pending: {
        brand: view("pending", "brand_contact_request"),
        creator: forbidden,
      },
      application_pending: {
        brand: forbidden,
        creator: view("pending", "creator_application"),
      },
      request_refused: {
        brand: view(
          "rejected",
          "brand_contact_request",
          outcome.reasons.request,
        ),
        creator: forbidden,
      },
      application_refused_attached: {
        brand: view("rejected", "brand_contact_request", "not_retained"),
        creator: view(
          "rejected",
          "creator_application",
          outcome.reasons.application,
        ),
      },
      request_withdrawn_after_approval: {
        brand: view("withdrawn", "brand_contact_request"),
        creator: forbidden,
      },
      proposal_withdrawn: {
        brand: view("withdrawn_by_influx", "influx_proposal"),
        creator: view("withdrawn_by_influx", "influx_proposal"),
      },
      proposal_expired_deadline: {
        brand: view("closed", "influx_proposal", "application_deadline_passed"),
        creator: view(
          "closed",
          "influx_proposal",
          "application_deadline_passed",
        ),
      },
      proposal_expired_suspended: {
        brand: view("closed", "influx_proposal"),
        creator: view("closed", "influx_proposal"),
      },
      request_expired_unclaimed: {
        brand: view("closed", "brand_contact_request"),
        creator: forbidden,
      },
    });
  });

  it("L4A-T8 0412 (L4AS-1, modele §4 P4): a party attached in the queue reads its introduction as its initiator would, column for column but the id: pending, then refused with the neutral reason of its own list, never the other party's origin nor the real reason", async () => {
    const outcome = await scenario(async (tx) => {
      const real = {
        brand_contact_request: await reasonA(tx, "brand_contact_request"),
        creator_application: await reasonA(tx, "creator_application"),
      };
      const pairs: Record<string, { attached: Row; initiator: Row }> = {};
      const shown: Record<string, Row> = {};
      for (const status of ["pending_review", "rejected"] as const) {
        for (const side of ["advertiser", "creator"] as const) {
          const own =
            side === "advertiser"
              ? "brand_contact_request"
              : "creator_application";
          const other =
            side === "advertiser"
              ? "creator_application"
              : "brand_contact_request";
          const neutral =
            side === "advertiser" ? "not_retained" : "application_not_retained";
          const refused = status === "rejected";
          const accountOf = (pair: Pair, who: Side) =>
            who === "advertiser" ? pair.brand : pair.creator;
          // attached: the other party started it, this one submitted while it waited in the queue
          const attachedPair = await newPair(tx);
          const attached = await newIntro(tx, attachedPair, {
            origin: other,
            campaign: CAMPAIGN_IDS.a,
            status,
            brandAccepted: true,
            creatorAccepted: true,
            ...(refused ? { rejection: real[other] } : {}),
          });
          const otherSide = side === "advertiser" ? "creator" : "advertiser";
          await submit(tx, attached, accountOf(attachedPair, otherSide), other);
          await submit(tx, attached, accountOf(attachedPair, side), own);
          // initiator: this one started it, refused with the neutral reason of its own list
          const initiatorPair = await newPair(tx);
          const initiator = await newIntro(tx, initiatorPair, {
            origin: own,
            campaign: CAMPAIGN_IDS.a,
            status,
            brandAccepted: side === "advertiser",
            creatorAccepted: side === "creator",
            ...(refused ? { rejection: neutral } : {}),
          });
          await submit(tx, initiator, accountOf(initiatorPair, side), own);
          const rowOf = async (pair: Pair, intro: string) => {
            const [row] = rowsOf(
              await readOwn(tx, side, accountOf(pair, side), intro),
            );
            if (row === undefined) throw new Error("no row");
            // every column but the id, which differs by construction
            const rest: Row = { ...row };
            delete rest.introduction_id;
            return rest;
          };
          const name = `${status} ${side}`;
          pairs[name] = {
            attached: await rowOf(attachedPair, attached),
            initiator: await rowOf(initiatorPair, initiator),
          };
          shown[name] = {
            state: pairs[name].attached.state,
            origin: pairs[name].attached.origin,
            reason_code: pairs[name].attached.reason_code,
          };
        }
      }
      return { pairs, shown, real };
    });
    for (const [name, { attached, initiator }] of Object.entries(
      outcome.pairs,
    )) {
      expect(attached, name).toEqual(initiator);
      expect(JSON.stringify(attached), name).not.toContain(
        outcome.real.brand_contact_request,
      );
      expect(JSON.stringify(attached), name).not.toContain(
        outcome.real.creator_application,
      );
    }
    expect(outcome.shown).toEqual({
      "pending_review advertiser": {
        state: "pending",
        origin: "brand_contact_request",
        reason_code: null,
      },
      "pending_review creator": {
        state: "pending",
        origin: "creator_application",
        reason_code: null,
      },
      "rejected advertiser": {
        state: "rejected",
        origin: "brand_contact_request",
        reason_code: "not_retained",
      },
      "rejected creator": {
        state: "rejected",
        origin: "creator_application",
        reason_code: "application_not_retained",
      },
    });
  });

  it("L4A-T8 the list: the caller's introductions on its side alone, the invisible ones left out, its own submission and formats, the reference once open; never created_at, sla_due_at nor the other party", async () => {
    const outcome = await scenario(async (tx) => {
      const creator = await newAccount(tx, "creator");
      const brands = [
        await newAccount(tx, "advertiser"),
        await newAccount(tx, "advertiser"),
        await newAccount(tx, "advertiser"),
      ] as const;
      const applied = await newIntro(
        tx,
        { brand: brands[0], creator },
        { origin: "creator_application", creatorAccepted: true },
      );
      await submit(tx, applied, creator, "creator_application");
      const hidden = await newIntro(
        tx,
        { brand: brands[1], creator },
        { status: "pending_review", brandAccepted: true },
      );
      const opened = await newIntro(
        tx,
        { brand: brands[2], creator },
        { brandAccepted: true },
      );
      rowsOf(await accept(tx, "creator", creator, opened));
      const list = rowsOf(await readOwn(tx, "creator", creator, null));
      const brandList = rowsOf(
        await readOwn(tx, "advertiser", brands[0], null),
      );
      return { creator, brands, applied, hidden, opened, list, brandList };
    });
    expect(outcome.list.map((row) => row.introduction_id).sort()).toEqual(
      [outcome.applied, outcome.opened].sort(),
    );
    const references = outcome.list.map((row) => row.reference);
    for (const row of outcome.list) {
      expect(Object.keys(row).sort()).toEqual(VIEW_KEYS);
      expect(row.side).toBe("creator");
    }
    const applied = outcome.list.find(
      (row) => row.introduction_id === outcome.applied,
    );
    const opened = outcome.list.find(
      (row) => row.introduction_id === outcome.opened,
    );
    expect(applied).toMatchObject({
      state: "approved",
      origin: "creator_application",
      campaign_id: CAMPAIGN_IDS.a,
      reference: null,
      acceptance_current: true,
      own_submission: {
        kind: "creator_application",
        pitch: PITCH,
        concept: "L4A T8 concept",
        accepts_gift: true,
        available_on_period: true,
        formats: [{ network_code: "instagram", format_code: "instagram_reel" }],
      },
    });
    expect(applied?.submitted_at).not.toBeNull();
    expect(opened?.state).toBe("open");
    expect(opened?.reference).toMatch(REFERENCE);
    expect(references.filter((reference) => reference !== null)).toHaveLength(
      1,
    );
    const text = JSON.stringify(outcome.list);
    for (const brand of outcome.brands) expect(text).not.toContain(brand);
    expect(
      outcome.brandList.map((row) => [
        row.introduction_id,
        row.side,
        row.own_submission,
      ]),
    ).toEqual([[outcome.applied, "advertiser", null]]);
  });
});

// the race ----------------------------------------------------------------------------------------

/** The connections of the race: the holder of the introduction's lock and two callers. */
const holder = connectAsLocalSuperuser({ max: 1 });
const callers = [
  connectAsLocalSuperuser({ max: 1 }),
  connectAsLocalSuperuser({ max: 1 }),
] as const;
/** What the race commits, removed when the file ends (the register and the accounts stay). */
const committed = { introductions: [] as string[] };

afterAll(async () => {
  await Promise.all([holder, ...callers].map((sql) => sql.end({ timeout: 1 })));
  if (committed.introductions.length === 0) return;
  const ids = committed.introductions;
  // the migration role removes what the race committed, the append-only guards off
  await localSuperuser().begin(async (tx) => {
    await tx.unsafe("set local session_replication_role = replica");
    const conversations = await tx<{ id: string }[]>`
      select id::text from messaging.conversations where introduction_id = any(${ids}::uuid[])`;
    const conversationIds = conversations.map((row) => row.id);
    await tx`delete from messaging.messages where conversation_id = any(${conversationIds}::uuid[])`;
    await tx`
      delete from messaging.conversation_channel_activity
       where conversation_id = any(${conversationIds}::uuid[])`;
    await tx`
      delete from messaging.conversation_reads
       where conversation_id = any(${conversationIds}::uuid[])`;
    await tx`
      delete from messaging.conversation_participants
       where conversation_id = any(${conversationIds}::uuid[])`;
    await tx`delete from messaging.conversations where id = any(${conversationIds}::uuid[])`;
    await tx`delete from billing.deals where introduction_id = any(${ids}::uuid[])`;
    const outbox = await tx<{ id: string }[]>`
      select outbox_event_id::text as id from matching.introduction_emails
       where introduction_id = any(${ids}::uuid[])`;
    await tx`delete from matching.introduction_emails where introduction_id = any(${ids}::uuid[])`;
    await tx`delete from leads.outbox_events where id = any(${outbox.map((row) => row.id)}::bigint[])`;
    await tx`delete from identity.terms_acceptances where introduction_id = any(${ids}::uuid[])`;
    await tx`delete from matching.introductions where id = any(${ids}::uuid[])`;
  });
});

describe("L4A-T8 two acceptances at once under committed connections (modele §5; TM2.2)", () => {
  it("L4A-T8 the brand and the creator accept at the same instant: one reveal, one identity_revealed, one conversation, one deal; both read open", async () => {
    const fixtures = await localSuperuser().begin(async (tx) => {
      const pair = await newPair(tx);
      const intro = await newIntro(tx, pair);
      return { pair, intro };
    });
    committed.introductions.push(fixtures.intro);
    let pending: Promise<string>[] = [];
    let waiting = 0;
    await holder.begin(async (held) => {
      const locked = await held`
        select 1 from matching.introductions where id = ${fixtures.intro} for update`;
      expect(locked).toHaveLength(1);
      const [self] = await held<
        { pid: number }[]
      >`select pg_backend_pid() as pid`;
      const sides: [Side, string][] = [
        ["advertiser", fixtures.pair.brand],
        ["creator", fixtures.pair.creator],
      ];
      pending = callers.map((sql, index) =>
        sql.begin(async (tx) => {
          const [side, account] = sides[index] ?? ["creator", ""];
          const outcome = await accept(tx, side, account, fixtures.intro);
          return outcome.outcome === "rows"
            ? answerOf(outcome).state
            : `error ${detailOf(outcome)}`;
        }),
      );
      waiting = await lockWaitersBehind(localSuperuser(), self?.pid ?? 0, 2);
    });
    const answers = (await Promise.all(pending)).sort();
    expect(waiting).toBe(2);
    expect(answers).toEqual(["approved", "open"]);
    const traces = await tracesOf(localSuperuser(), fixtures.intro);
    expect(traces).toEqual({
      revealed: true,
      conversations: 1,
      participants: 3,
      messages: 1,
      deals: 1,
      emails: 3,
      outbox: 3,
      revealed_events: 1,
    });
    const events = await eventsOf(localSuperuser(), [fixtures.intro]);
    expect(events.map((event) => event.event_type).sort()).toEqual([
      "introduction.identity_revealed",
      "introduction.party_accepted",
      "introduction.party_accepted",
    ]);
  });
});

// T4 ----------------------------------------------------------------------------------------------

describe("L4A-T8 the four functions (T4)", () => {
  it("L4A-T8 T4: reveal_identity, read_own_introductions and the two acts are SECURITY DEFINER of influx_intro_owner, empty search_path, executed by the two members alone (nobody for the reveal, nor since 0430 for the acceptance, reached through accept_introduction, L4DS-2)", async () => {
    const functions = await scenario(
      (tx) => tx<Row[]>`
        select p.oid::regprocedure::text as signature, pg_get_userbyid(p.proowner) as owner,
               p.prosecdef as definer, p.proconfig as config,
               coalesce((select array_agg(pg_get_userbyid(a.grantee)::text
                                          order by pg_get_userbyid(a.grantee))
                           from aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a
                          where a.privilege_type = 'EXECUTE' and a.grantee <> p.proowner),
                        '{}') as grantees
          from pg_proc p
         where p.pronamespace = 'matching'::regnamespace
           and p.proname in ('reveal_identity', 'read_own_introductions',
                             'record_introduction_acceptance', 'record_introduction_decline')
         order by 1`,
    );
    const members = ["influx_advertiser", "influx_creator"];
    const config = ['search_path=""'];
    const owner = "influx_intro_owner";
    expect(functions).toEqual([
      {
        signature: "matching.read_own_introductions(uuid)",
        owner,
        definer: true,
        config,
        grantees: members,
      },
      {
        signature: "matching.record_introduction_acceptance(uuid)",
        owner,
        definer: true,
        config,
        grantees: [],
      },
      {
        signature: "matching.record_introduction_decline(uuid,text,text)",
        owner,
        definer: true,
        config,
        grantees: members,
      },
      {
        signature: "matching.reveal_identity(uuid)",
        owner,
        definer: true,
        config,
        grantees: [],
      },
    ]);
  });
});
