// `pnpm --filter @influx/api db:staging-introduction-cycle` (staging, from apps/api/.env.local) or
// `node scripts/replay-introduction-cycle.ts --local` (the local stack): L4A-12, the whole cycle of
// an introduction replayed through the doors alone, up to the identity reveal, on a base that
// carries 0401 to 0411.
//
// ONE transaction, ALWAYS rolled back: there is no option to write. The migration role opens it,
// takes the real roles of apps/api inside it (`set local role influx_app`, then the business role,
// the session context posed by set_config as withUserTransaction does) and calls the doors only:
//   A  a brand asks for a creator (brand_contact_request), the commercial claims and approves, the
//      creator accepts: second acceptance, reveal;
//   B  a creator applies to a campaign (creator_application), the commercial claims and approves,
//      the brand accepts: reveal;
//   C  the commercial proposes (influx_proposal), the creator then the brand accept: reveal.
// One line per step (state, conversations, participants, deals, e-mails); exit 1 at the first
// deviation. Nothing printed names a person, an address or a secret: counts, states and codes.
// The rollback is then PROVEN: no introduction, conversation, deal, e-mail, outbox line, register
// line, campaign or account written by the run is found again, and the role grant taken inside the
// transaction (the SET option of influx_app, which the migration role must give itself since a
// hosted project grants it ADMIN only) is gone.
//
// FILE MODE (L4B-09, `--file`): the one mode that writes. The run of the close of L4B on staging: the
// brand of the fake profiles asks for a creator (A1) and another creator applies to a campaign (B1), both
// through the doors, and the transaction is COMMITTED: two entries of the queue, `pending_review`, nothing else
// made beside them (no conversation, participant, deal nor e-mail), the campaign the application needs, and the
// register lines of the doors. Each author reads its entry through its projection; the other party reads NOTHING of
// it (the list holds no such line, the identifier is refused as one that is nobody's, 42501). The commercial
// does not act: the entries wait in the queue. The SET option the migration role takes on influx_app is given
// back before the commit (the proof reads it again); a deviation, or any failure, writes nothing. Run once per
// close: another run files two more entries on a campaign of its own.
//
// DECISION MODE (L4C-07, `--decide`): the decision of queue 8, replayed through the doors alone, ROLLED BACK like the
// cycle: the brand asks for a creator (D1), a first synthetic agent takes the entry (D2), a second one opens the same
// entry and reads it held by the first (D3, never an error), cannot decide it (D4), the first refuses it with a typed
// reason (D5), the brand reads the refusal, and the creator reads nothing of it (D6). The two agents are written in the
// transaction and never outlive it; staging gains and keeps nothing. Run on the local stack by the test of the script,
// on `staging` at the close of the milestone only.
//
// ACCEPTANCE MODE (L4D-09, `--accept`): the acceptance of the two parties, replayed through the doors alone, ROLLED BACK
// like the cycle: the commercial proposes (born approved), both parties read their invitation (no contact field, no
// amount), the creator is refused without the box and on a stale CGU version, accepts, nothing is revealed to either
// party, the brand accepts: the second acceptance reveals, both read what the reveal opens (the brand the networks, the
// creator a first name). Run on the local stack by the test of the script, on `staging` at the close of the milestone only.
//
// CLOCK MODE (L4D-09, `--clock`, LOCAL STACK ONLY): the seven days of an invitation. The clock of the doors is now() of the
// transaction, so the start of the invitation is written in the past (never on a base that is not the local stack: it
// needs the replica role of the local superuser): J+2 nothing is due, J+3 and J+6 remind the silent party alone, once
// per stage, J+7 closes with the sub-reason and the neutral e-mail of both parties. The delays are read from the table.
// Always rolled back, the worker runs the doors it holds and nothing else.
//
// Guards: refused in production (INFLUX_ENV, NODE_ENV); with --local, the loopback only; otherwise
// the database must carry the staging marker (influx_staging.environment_marker). The people are
// the fake profiles of staging (signup_utm_source = 'seed-fake-profiles', @cadaero.ovh) — written
// on the local stack, where none exists, inside the transaction. Staging is live (D70) but nothing
// leaves the transaction: the e-mails are queued rows rolled back with it (EC-L4A-5).
import { randomUUID } from "node:crypto";
import { parseArgs } from "node:util";
// eslint-disable-next-line no-restricted-imports -- an operator script, as script-guards.ts
import type postgres from "postgres";
import {
  chooseCast,
  publishedCampaign,
  syntheticAgent,
  type Cast,
} from "./introduction-cycle/fixtures.ts";
import {
  assertStagingMarker,
  connectToStagingAsMigrationRole,
  refuseOutsideTheLocalStack,
  refuseProduction,
} from "./script-guards.ts";

type Tx = postgres.TransactionSql;
type Row = Record<string, unknown>;
type Parameter = postgres.ParameterOrJSON<never> | null;

const MEMBER_FORMATS = JSON.stringify([
  { network_code: "instagram", format_code: "instagram_reel" },
]);
const PITCH = `L4A replay pitch, written for the doors of the cycle. ${"x".repeat(100)}`;
const CONCEPT = "L4A replay concept";

const SIX_ROLES = [
  "influx_app",
  "influx_advertiser",
  "influx_creator",
  "influx_agent",
  "influx_admin",
  "influx_worker",
] as const;

/** Constant statements: a role name is never interpolated (03 P7 rule 4). */
const TAKE_ROLE: Readonly<Record<Actor["role"], string>> = {
  advertiser: "set local role influx_advertiser",
  creator: "set local role influx_creator",
  agent: "set local role influx_agent",
  admin: "set local role influx_admin",
};

type Actor = {
  role: "advertiser" | "creator" | "agent" | "admin";
  account: string;
  aal: "aal1" | "aal2";
  session?: string;
};

class Rollback extends Error {
  constructor() {
    super("always rolled back");
  }
}

class Deviation extends Error {
  step: string;
  what: string;
  expected: unknown;
  observed: unknown;
  constructor(
    step: string,
    what: string,
    expected: unknown,
    observed: unknown,
  ) {
    super(`${step}: ${what}`);
    this.step = step;
    this.what = what;
    this.expected = expected;
    this.observed = observed;
  }
}

type Outcome =
  { ok: true; rows: Row[] } | { ok: false; code: string; detail: string };

/** One statement in a savepoint: its rows, or the SQLSTATE and the constant detail of the base. */
async function attempt(
  tx: Tx,
  statement: string,
  parameters: readonly Parameter[] = [],
): Promise<Outcome> {
  try {
    const rows = await tx.savepoint((savepoint) =>
      savepoint.unsafe<Row[]>(
        statement,
        parameters as postgres.ParameterOrJSON<never>[],
      ),
    );
    return { ok: true, rows: [...rows] };
  } catch (error) {
    const found = error as { code?: string; detail?: string };
    if (found.code === undefined) throw error;
    return { ok: false, code: found.code, detail: found.detail ?? "" };
  }
}

/** The door of `who`, the way apps/api takes the role; the transaction is given back to the migration role. */
async function doorOutcome(
  tx: Tx,
  who: Actor,
  statement: string,
  parameters: readonly Parameter[],
): Promise<Outcome> {
  await tx.unsafe("set local role influx_app");
  await tx.unsafe(TAKE_ROLE[who.role]);
  const claims = JSON.stringify({
    sub: who.account,
    role: who.role,
    aal: who.aal,
    ...(who.session === undefined ? {} : { session_id: who.session }),
  });
  await tx`select
    pg_catalog.set_config('request.jwt.claims', ${claims}, true),
    pg_catalog.set_config('influx.account', ${who.account}, true),
    pg_catalog.set_config('influx.role', ${who.role}, true),
    pg_catalog.set_config('influx.aal', ${who.aal}, true)`;
  const outcome = await attempt(
    tx,
    statement,
    parameters.map((value) => (value === null ? null : String(value))),
  );
  await tx.unsafe("reset role");
  await tx`select
    pg_catalog.set_config('request.jwt.claims', '', true),
    pg_catalog.set_config('influx.account', '', true),
    pg_catalog.set_config('influx.role', '', true),
    pg_catalog.set_config('influx.aal', '', true)`;
  return outcome;
}

/** The door of `who` when it must answer rows: a refusal is a deviation of `step`. */
async function door(
  tx: Tx,
  who: Actor,
  statement: string,
  parameters: readonly Parameter[],
  step: string,
): Promise<Row[]> {
  const outcome = await doorOutcome(tx, who, statement, parameters);
  if (!outcome.ok) {
    throw new Deviation(
      step,
      "the door refused",
      "rows",
      `${outcome.code} ${outcome.detail}`.trim(),
    );
  }
  return outcome.rows;
}

// what the base holds ------------------------------------------------------------------------------

type Observed = {
  status: string;
  accepted: "none" | "brand" | "creator" | "both";
  revealed: boolean;
  owned: boolean;
  conversations: number;
  participants: number;
  messages: number;
  deals: number;
  emails: number;
  revealEmails: number;
  instructionEmails: number;
  outbox: number;
};

async function observe(tx: Tx, intro: string): Promise<Observed> {
  const [row] = await tx<
    (Omit<Observed, "accepted"> & { brand: boolean; creator: boolean })[]
  >`
    select i.status::text, (i.identity_revealed_at is not null) as revealed,
           (i.owner_agent_id is not null) as owned,
           (i.advertiser_accepted_at is not null) as brand,
           (i.creator_accepted_at is not null) as creator,
           (select count(*)::int from messaging.conversations c
             where c.introduction_id = i.id) as conversations,
           (select count(*)::int from messaging.conversation_participants p
              join messaging.conversations c on c.id = p.conversation_id
             where c.introduction_id = i.id) as participants,
           (select count(*)::int from messaging.messages m
              join messaging.conversations c on c.id = m.conversation_id
             where c.introduction_id = i.id) as messages,
           (select count(*)::int from billing.deals d where d.introduction_id = i.id) as deals,
           (select count(*)::int from matching.introduction_emails e
             where e.introduction_id = i.id) as emails,
           (select count(*)::int from matching.introduction_emails e
             where e.introduction_id = i.id and e.email_kind = 'reveal_confirmation')
             as "revealEmails",
           (select count(*)::int from matching.introduction_emails e
             where e.introduction_id = i.id and e.email_kind = 'agent_instruction')
             as "instructionEmails",
           (select count(*)::int from leads.outbox_events o
             where o.idempotency_key like ${`introduction.email:${intro}:%`}) as outbox
      from matching.introductions i
     where i.id = ${intro}`;
  if (row === undefined) {
    throw new Deviation(
      "observe",
      "the introduction is not there",
      "a row",
      "none",
    );
  }
  const { brand, creator, ...rest } = row;
  return {
    ...rest,
    accepted:
      brand && creator
        ? "both"
        : brand
          ? "brand"
          : creator
            ? "creator"
            : "none",
  };
}

// the replay ---------------------------------------------------------------------------------------

type ProofIds = { campaign: string | undefined; accounts: string[] };

function format(step: string, label: string, observed?: Observed): string {
  const head = `${step.padEnd(3)} ${label.padEnd(44)} ok`;
  if (observed === undefined) return head;
  return (
    `${head}  status=${observed.status} accepted=${observed.accepted} ` +
    `revealed=${observed.revealed ? "yes" : "no"} owner=${observed.owned ? "yes" : "no"} ` +
    `conversations=${observed.conversations} participants=${observed.participants} ` +
    `messages=${observed.messages} deals=${observed.deals} emails=${observed.emails} ` +
    `outbox=${observed.outbox}`
  );
}

type Expected = Partial<Observed>;

function judge(step: string, observed: Observed, expected: Expected): void {
  for (const [key, want] of Object.entries(expected)) {
    const got = observed[key as keyof Observed];
    if (got !== want) throw new Deviation(step, key, want, got);
  }
}

/**
 * The CGU version in force of the account's language, else English (05 RG25), read from the table
 * as the migration role: the function the doors use is not executable by it.
 */
async function termsOf(tx: Tx, account: string): Promise<string> {
  const [row] = await tx<{ id: string }[]>`
    select v.id::text
      from identity.accounts a
      join identity.terms_versions v
        on v.document_kind = 'terms_of_service' and v.effective_to is null
       and v.effective_from <= now() and v.content is not null
       and v.locale = case when exists (
             select 1 from identity.terms_versions w
              where w.document_kind = 'terms_of_service' and w.locale = a.preferred_language
                and w.effective_to is null and w.effective_from <= now()
                and w.content is not null) then a.preferred_language else 'en' end
     where a.id = ${account}`;
  if (row === undefined) {
    throw new Deviation(
      "terms",
      "no CGU version in force",
      "a version",
      "none",
    );
  }
  return row.id;
}

async function aliasOf(tx: Tx, creator: string): Promise<string> {
  const [row] = await tx<{ alias: string }[]>`
    select alias from profiles.creator_public_profiles where account_id = ${creator}`;
  if (row === undefined) {
    throw new Deviation("alias", "no storefront", "a storefront", "none");
  }
  return row.alias;
}

async function introductionOf(
  tx: Tx,
  brand: string,
  creator: string,
  campaign: string,
): Promise<string> {
  const [row] = await tx<{ id: string }[]>`
    select id::text from matching.introductions
     where advertiser_account_id = ${brand} and creator_account_id = ${creator}
       and campaign_id = ${campaign}`;
  if (row === undefined) {
    throw new Deviation("lookup", "no introduction", "one", "none");
  }
  return row.id;
}

async function sealedDoor(tx: Tx, line: (text: string) => void): Promise<void> {
  // T18 a): six roles, no EXECUTE; a direct call fails
  for (const role of SIX_ROLES) {
    const [row] = await tx<{ allowed: boolean }[]>`
      select has_function_privilege(${role}, 'matching.reveal_identity(uuid)', 'execute') as allowed`;
    if (row?.allowed !== false) {
      throw new Deviation(
        "0",
        `${role} may execute reveal_identity`,
        false,
        row?.allowed,
      );
    }
  }
  await tx.unsafe("set local role influx_app");
  await tx.unsafe("set local role influx_advertiser");
  const direct = await attempt(
    tx,
    "select matching.reveal_identity($1::text::uuid)",
    [randomUUID()],
  );
  await tx.unsafe("reset role");
  if (direct.ok || direct.code !== "42501") {
    throw new Deviation(
      "0",
      "a direct call to reveal_identity",
      "42501",
      direct.ok ? "ok" : direct.code,
    );
  }
  line(format("0", "reveal_identity sealed for the six roles"));
}

async function cycle(
  tx: Tx,
  allowSynthetic: boolean,
  line: (text: string) => void,
  introductionIds: string[],
  ids: ProofIds,
): Promise<void> {
  await sealedDoor(tx, line);

  const cast: Cast = await chooseCast(tx, allowSynthetic);
  if (cast.source === "synthetic") {
    ids.accounts.push(cast.brand, ...cast.creators);
  }
  const campaign = await publishedCampaign(tx, cast.brand, cast.agent);
  ids.campaign = campaign;
  line(format("0", `cast and published campaign (${cast.source} accounts)`));

  const [session] = await tx<{ id: string }[]>`
    insert into identity.sessions (token_hash, account_id, surface, mfa_method, user_agent_summary)
    values (sha256(gen_random_uuid()::text::bytea), ${cast.agent}, 'backoffice', 'totp',
            'firefox.linux')
    returning id::text`;
  if (session === undefined)
    throw new Deviation("0", "no session", "one", "none");

  const brand: Actor = { role: "advertiser", account: cast.brand, aal: "aal1" };
  const creatorOf = (index: 0 | 1 | 2): Actor => ({
    role: "creator",
    account: cast.creators[index],
    aal: "aal1",
  });
  const agent: Actor = {
    role: await roleOf(tx, cast.agent),
    account: cast.agent,
    aal: "aal2",
    session: session.id,
  };

  const OPEN =
    "select matching.open_introduction($1::text::matching.introduction_origin, $2::text::uuid, $3::text::uuid, $4::text, $5::text::uuid[], $6::text, $7::text, $8::text, $9::text::boolean, $10::text::boolean, $11::text::jsonb) as r";
  const REVIEW =
    "select r.outcome from matching.open_introduction_review($1::text::uuid) r";
  const APPROVE =
    "select r.outcome, r.conversation_id::text from matching.approve_introduction($1::text::uuid, $2::text::uuid, $3::text::boolean) r";
  // 0430 (L4DS-2): the members' one door of an acceptance, the box ticked, the CGU version shown
  const ACCEPT =
    "select matching.accept_introduction($1::text::uuid, $2::text::boolean, $3::text::uuid) as r";
  const READ =
    "select r.reference, r.state from matching.read_own_introductions($1::text::uuid) r";

  const reveal = async (
    step: string,
    intro: string,
    invitations: number,
  ): Promise<void> => {
    const observed = await observe(tx, intro);
    judge(step, observed, {
      status: "approved",
      accepted: "both",
      revealed: true,
      owned: true,
      conversations: 1,
      participants: 3,
      messages: 1,
      deals: 1,
      revealEmails: 2,
      instructionEmails: 1,
      emails: invitations + 3,
    });
    if (observed.outbox !== observed.emails) {
      throw new Deviation(
        step,
        "outbox lines",
        observed.emails,
        observed.outbox,
      );
    }
    line(format(step, "identities revealed, conversation and deal", observed));
  };

  /** Both parties read the reference of the revealed introduction, through their projection. */
  const seeReference = async (
    step: string,
    intro: string,
    creator: Actor,
  ): Promise<void> => {
    for (const who of [brand, creator]) {
      const [row] = await door(tx, who, READ, [intro], step);
      if (typeof row?.reference !== "string" || row.reference === "") {
        throw new Deviation(
          step,
          `${who.role} reads the reference`,
          "a reference",
          "none",
        );
      }
    }
  };

  // A. a brand asks for a creator -----------------------------------------------------------------
  const creatorA = creatorOf(0);
  const aliasA = await aliasOf(tx, creatorA.account);
  await door(
    tx,
    brand,
    OPEN,
    [
      "brand_contact_request",
      await termsOf(tx, brand.account),
      campaign,
      aliasA,
      null,
      null,
      PITCH,
      null,
      null,
      null,
      MEMBER_FORMATS,
    ],
    "A1",
  );
  const introA = await introductionOf(
    tx,
    brand.account,
    creatorA.account,
    campaign,
  );
  introductionIds.push(introA);
  let observed = await observe(tx, introA);
  judge("A1", observed, {
    emails: 0,
    status: "pending_review",
    accepted: "brand",
    revealed: false,
    owned: false,
    conversations: 0,
    deals: 0,
  });
  line(format("A1", "the brand asks for a creator", observed));

  await door(tx, agent, REVIEW, [introA], "A2");
  observed = await observe(tx, introA);
  judge("A2", observed, {
    emails: 0,
    status: "in_review",
    revealed: false,
    conversations: 0,
  });
  line(format("A2", "the commercial takes the entry", observed));

  const [approvedA] = await door(
    tx,
    agent,
    APPROVE,
    [introA, session.id, false],
    "A3",
  );
  if (approvedA?.outcome !== "approved") {
    throw new Deviation("A3", "outcome", "approved", approvedA?.outcome);
  }
  observed = await observe(tx, introA);
  judge("A3", observed, {
    emails: 1,
    status: "approved",
    accepted: "brand",
    revealed: false,
    owned: true,
    conversations: 0,
    deals: 0,
  });
  line(format("A3", "the commercial approves, nothing revealed", observed));

  await door(
    tx,
    creatorA,
    ACCEPT,
    [introA, true, await termsOf(tx, creatorA.account)],
    "A4",
  );
  await reveal("A4", introA, 1);
  await seeReference("A4", introA, creatorA);

  // B. a creator applies ----------------------------------------------------------------------------
  const creatorB = creatorOf(1);
  await door(
    tx,
    creatorB,
    OPEN,
    [
      "creator_application",
      await termsOf(tx, creatorB.account),
      campaign,
      null,
      null,
      null,
      PITCH,
      CONCEPT,
      false,
      true,
      MEMBER_FORMATS,
    ],
    "B1",
  );
  const introB = await introductionOf(
    tx,
    brand.account,
    creatorB.account,
    campaign,
  );
  introductionIds.push(introB);
  observed = await observe(tx, introB);
  judge("B1", observed, {
    emails: 0,
    status: "pending_review",
    accepted: "creator",
    revealed: false,
    owned: false,
    conversations: 0,
    deals: 0,
  });
  line(format("B1", "the creator applies to the campaign", observed));

  await door(tx, agent, REVIEW, [introB], "B2");
  observed = await observe(tx, introB);
  judge("B2", observed, {
    emails: 0,
    status: "in_review",
    revealed: false,
    conversations: 0,
  });
  line(format("B2", "the commercial takes the entry", observed));

  const [approvedB] = await door(
    tx,
    agent,
    APPROVE,
    [introB, session.id, false],
    "B3",
  );
  if (approvedB?.outcome !== "approved") {
    throw new Deviation("B3", "outcome", "approved", approvedB?.outcome);
  }
  observed = await observe(tx, introB);
  judge("B3", observed, {
    emails: 1,
    status: "approved",
    accepted: "creator",
    revealed: false,
    owned: true,
    conversations: 0,
    deals: 0,
  });
  line(format("B3", "the commercial approves, nothing revealed", observed));

  await door(
    tx,
    brand,
    ACCEPT,
    [introB, true, await termsOf(tx, brand.account)],
    "B4",
  );
  await reveal("B4", introB, 1);
  await seeReference("B4", introB, creatorB);

  // C. INFLUXX proposes -----------------------------------------------------------------------------
  const creatorC = creatorOf(2);
  await door(
    tx,
    agent,
    OPEN,
    [
      "influx_proposal",
      null,
      campaign,
      null,
      `{${creatorC.account}}`,
      "L4A replay: a proposal of the commercial",
      null,
      null,
      null,
      null,
      null,
    ],
    "C1",
  );
  const introC = await introductionOf(
    tx,
    brand.account,
    creatorC.account,
    campaign,
  );
  introductionIds.push(introC);
  observed = await observe(tx, introC);
  judge("C1", observed, {
    emails: 2,
    status: "approved",
    accepted: "none",
    revealed: false,
    owned: true,
    conversations: 0,
    deals: 0,
  });
  line(format("C1", "the commercial proposes, born approved", observed));

  await door(
    tx,
    creatorC,
    ACCEPT,
    [introC, true, await termsOf(tx, creatorC.account)],
    "C2",
  );
  observed = await observe(tx, introC);
  judge("C2", observed, {
    emails: 2,
    status: "approved",
    accepted: "creator",
    revealed: false,
    conversations: 0,
    deals: 0,
  });
  line(format("C2", "the creator accepts, nothing revealed", observed));

  await door(
    tx,
    brand,
    ACCEPT,
    [introC, true, await termsOf(tx, brand.account)],
    "C3",
  );
  await reveal("C3", introC, 2);
  await seeReference("C3", introC, creatorC);
}

// file mode (L4B-09) -------------------------------------------------------------------------------

/** The words the people and the campaign a local run writes carry: not those of the replay (L4A-12). */
const FILE_TAG = "L4B 09";

const OPEN_STATEMENT =
  "select matching.open_introduction($1::text::matching.introduction_origin, $2::text::uuid, $3::text::uuid, $4::text, $5::text::uuid[], $6::text, $7::text, $8::text, $9::text::boolean, $10::text::boolean, $11::text::jsonb) as r";
const CARDS_STATEMENT =
  "select r.introduction_id::text as id, r.state, r.side::text as side from matching.read_own_introduction_cards($1::text::uuid) r";

/**
 * What a member reads of one introduction through its projection: its own entry is one line in
 * `pending`; the other party's list holds no line of it and its identifier is refused as one that is
 * nobody's (42501 introduction_forbidden, 03 C(18), T14).
 */
async function readBothWays(
  tx: Tx,
  step: string,
  intro: string,
  author: Actor,
  other: Actor,
  line: (text: string) => void,
  state: "pending" | "rejected" = "pending",
): Promise<void> {
  const own = await doorOutcome(tx, author, CARDS_STATEMENT, [intro]);
  if (!own.ok || own.rows.length !== 1 || own.rows[0]?.state !== state) {
    throw new Deviation(
      step,
      "the author reads its entry",
      `one line, ${state}`,
      own.ok ? `${own.rows.length} lines` : own.code,
    );
  }
  const list = await doorOutcome(tx, other, CARDS_STATEMENT, [null]);
  if (!list.ok) {
    throw new Deviation(
      step,
      "the other party reads its list",
      "rows",
      list.code,
    );
  }
  const leaked = list.rows.filter((row) => row.id === intro).length;
  if (leaked !== 0) {
    throw new Deviation(
      step,
      "lines of the entry in the other party's list",
      0,
      leaked,
    );
  }
  const byId = await doorOutcome(tx, other, CARDS_STATEMENT, [intro]);
  if (byId.ok || byId.code !== "42501") {
    throw new Deviation(
      step,
      "the other party reads the entry by its identifier",
      "42501",
      byId.ok ? `${byId.rows.length} lines` : byId.code,
    );
  }
  line(
    `${step.padEnd(3)} ${"read by its author, nothing at the other party".padEnd(44)} ok  author=1 line (${state}) other=0 lines (list), refused 42501 (by identifier)`,
  );
}

async function depositCycle(
  tx: Tx,
  allowSynthetic: boolean,
  line: (text: string) => void,
  introductionIds: string[],
  ids: ProofIds,
): Promise<void> {
  const cast: Cast = await chooseCast(tx, allowSynthetic, FILE_TAG);
  if (cast.source === "synthetic") {
    ids.accounts.push(cast.brand, ...cast.creators);
  }
  const campaign = await publishedCampaign(
    tx,
    cast.brand,
    cast.agent,
    FILE_TAG,
  );
  ids.campaign = campaign;
  line(format("0", `cast and published campaign (${cast.source} accounts)`));

  const brand: Actor = { role: "advertiser", account: cast.brand, aal: "aal1" };
  const creatorA: Actor = {
    role: "creator",
    account: cast.creators[0],
    aal: "aal1",
  };
  const creatorB: Actor = {
    role: "creator",
    account: cast.creators[1],
    aal: "aal1",
  };
  const filed = {
    emails: 0,
    status: "pending_review",
    revealed: false,
    owned: false,
    conversations: 0,
    participants: 0,
    messages: 0,
    deals: 0,
    outbox: 0,
  };

  // A1. the brand asks for a creator
  await door(
    tx,
    brand,
    OPEN_STATEMENT,
    [
      "brand_contact_request",
      await termsOf(tx, brand.account),
      campaign,
      await aliasOf(tx, creatorA.account),
      null,
      null,
      PITCH,
      null,
      null,
      null,
      MEMBER_FORMATS,
    ],
    "A1",
  );
  const introA = await introductionOf(
    tx,
    brand.account,
    creatorA.account,
    campaign,
  );
  introductionIds.push(introA);
  let observed = await observe(tx, introA);
  judge("A1", observed, { ...filed, accepted: "brand" });
  line(format("A1", "the brand asks for a creator", observed));
  await readBothWays(tx, "A1", introA, brand, creatorA, line);

  // B1. a creator applies to the campaign
  await door(
    tx,
    creatorB,
    OPEN_STATEMENT,
    [
      "creator_application",
      await termsOf(tx, creatorB.account),
      campaign,
      null,
      null,
      null,
      PITCH,
      CONCEPT,
      false,
      true,
      MEMBER_FORMATS,
    ],
    "B1",
  );
  const introB = await introductionOf(
    tx,
    brand.account,
    creatorB.account,
    campaign,
  );
  introductionIds.push(introB);
  observed = await observe(tx, introB);
  judge("B1", observed, { ...filed, accepted: "creator" });
  line(format("B1", "the creator applies to the campaign", observed));
  await readBothWays(tx, "B1", introB, creatorB, brand, line);
}

// decision mode (L4C-07) -------------------------------------------------------------------------------

/** The words the people and the campaign of a decision run carry. */
const DECIDE_TAG = "L4C 07";
const DECISION_REASON = "contact_details_in_text";
const REVIEW_STATEMENT =
  "select r.outcome, r.holder_account_id::text as holder from matching.open_introduction_review($1::text::uuid) r";
const REJECT_STATEMENT =
  "select matching.reject_introduction($1::text::uuid, $2::text, $3::text) as r";

async function decideCycle(
  tx: Tx,
  allowSynthetic: boolean,
  line: (text: string) => void,
  introductionIds: string[],
  ids: ProofIds,
): Promise<void> {
  const cast: Cast = await chooseCast(tx, allowSynthetic, DECIDE_TAG);
  if (cast.source === "synthetic") {
    ids.accounts.push(cast.brand, ...cast.creators);
  }
  const campaign = await publishedCampaign(
    tx,
    cast.brand,
    cast.agent,
    DECIDE_TAG,
  );
  ids.campaign = campaign;
  const firstAgent = await syntheticAgent(tx, DECIDE_TAG);
  const secondAgent = await syntheticAgent(tx, DECIDE_TAG);
  ids.accounts.push(firstAgent.account, secondAgent.account);
  line(format("0", `cast, campaign and two agents (${cast.source} accounts)`));

  const brand: Actor = { role: "advertiser", account: cast.brand, aal: "aal1" };
  const creator: Actor = {
    role: "creator",
    account: cast.creators[0],
    aal: "aal1",
  };
  const agentOf = (who: { account: string; session: string }): Actor => ({
    role: "agent",
    account: who.account,
    aal: "aal2",
    session: who.session,
  });
  const first = agentOf(firstAgent);
  const second = agentOf(secondAgent);

  // D1. the brand asks for a creator
  await door(
    tx,
    brand,
    OPEN_STATEMENT,
    [
      "brand_contact_request",
      await termsOf(tx, brand.account),
      campaign,
      await aliasOf(tx, creator.account),
      null,
      null,
      PITCH,
      null,
      null,
      null,
      MEMBER_FORMATS,
    ],
    "D1",
  );
  const intro = await introductionOf(
    tx,
    brand.account,
    creator.account,
    campaign,
  );
  introductionIds.push(intro);
  let observed = await observe(tx, intro);
  judge("D1", observed, {
    status: "pending_review",
    accepted: "brand",
    emails: 0,
    conversations: 0,
    deals: 0,
  });
  line(format("D1", "the brand asks for a creator", observed));

  // D2. the first agent takes the entry: the transition that wins
  const [taken] = await door(tx, first, REVIEW_STATEMENT, [intro], "D2");
  if (taken?.outcome !== "claimed" || taken.holder !== first.account) {
    throw new Deviation(
      "D2",
      "outcome",
      "claimed by the first",
      taken?.outcome,
    );
  }
  observed = await observe(tx, intro);
  judge("D2", observed, { status: "in_review", emails: 0 });
  line(format("D2", "the first agent takes the entry", observed));

  // D3. the second agent opens it: read only, the first one is the holder, never an error (13 RG29)
  const [read] = await door(tx, second, REVIEW_STATEMENT, [intro], "D3");
  if (read?.outcome !== "read_only" || read.holder !== first.account) {
    throw new Deviation(
      "D3",
      "outcome",
      "read_only, held by the first",
      read?.outcome,
    );
  }
  observed = await observe(tx, intro);
  judge("D3", observed, { status: "in_review", emails: 0 });
  line(format("D3", "the second agent reads it, held by the first", observed));

  // D4. the second agent cannot decide: no live claim of its own (55P03), nothing written
  const refused = await doorOutcome(tx, second, REJECT_STATEMENT, [
    intro,
    DECISION_REASON,
    null,
  ]);
  if (refused.ok || refused.code !== "55P03") {
    throw new Deviation(
      "D4",
      "the second agent decides",
      "55P03",
      refused.ok ? "ok" : refused.code,
    );
  }
  observed = await observe(tx, intro);
  judge("D4", observed, { status: "in_review", emails: 0 });
  line(format("D4", "the second agent cannot decide", observed));

  // D5. the first agent refuses with a typed reason: the author is told, in the same transaction
  await door(tx, first, REJECT_STATEMENT, [intro, DECISION_REASON, null], "D5");
  observed = await observe(tx, intro);
  judge("D5", observed, {
    status: "rejected",
    emails: 1,
    revealed: false,
    conversations: 0,
    participants: 0,
    messages: 0,
    deals: 0,
  });
  line(format("D5", "the first agent refuses with a typed reason", observed));

  // D6. the brand reads the refusal; the creator reads nothing of it
  await readBothWays(tx, "D6", intro, brand, creator, line, "rejected");
}

// acceptance mode (L4D-09) -------------------------------------------------------------------------------

/** The words the people and the campaign of an acceptance run carry. */
const ACCEPT_TAG = "L4D 09";
const INVITATION_STATEMENT =
  "select to_jsonb(r) as r from matching.read_invitation($1::text::uuid) r";
const ACCEPTANCE_STATEMENT =
  "select matching.accept_introduction($1::text::uuid, $2::text::boolean, $3::text::uuid) as r";
const REVEALED_STATEMENT =
  "select to_jsonb(r) as r from matching.read_revealed_party($1::text::uuid) r";
/** A key of an answer that could carry a way to reach the other party or a price (D46, D48, D78). */
const FORBIDDEN_KEY =
  /mail|phone|contact|amount|price|budget|tarif|(^|_)fees?($|_)/i;
const PROPOSAL_REASON = "L4D replay: a proposal of the commercial";

function stepLine(step: string, label: string, detail: string): string {
  return `${step.padEnd(3)} ${label.padEnd(44)} ok  ${detail}`;
}

/** The commercial of the cast, with a backoffice session (the doors of an agent ask for one). */
async function commercialOf(tx: Tx, account: string): Promise<Actor> {
  const [session] = await tx<{ id: string }[]>`
    insert into identity.sessions (token_hash, account_id, surface, mfa_method, user_agent_summary)
    values (sha256(gen_random_uuid()::text::bytea), ${account}, 'backoffice', 'totp', 'firefox.linux')
    returning id::text`;
  if (session === undefined) {
    throw new Deviation("0", "no session", "one", "none");
  }
  return {
    role: await roleOf(tx, account),
    account,
    aal: "aal2",
    session: session.id,
  };
}

/** What one party reads of its invitation: one line, its own side, no field that names a way to reach or a price. */
async function readInvitation(
  tx: Tx,
  step: string,
  who: Actor,
  intro: string,
): Promise<{ terms: string; fields: number }> {
  const rows = await door(tx, who, INVITATION_STATEMENT, [intro], step);
  const read = rows[0]?.r as Row | undefined;
  if (rows.length !== 1 || read === undefined) {
    throw new Deviation(
      step,
      `${who.role} reads its invitation`,
      "one line",
      `${rows.length} lines`,
    );
  }
  if (read.side !== who.role) {
    throw new Deviation(step, "side of the invitation", who.role, read.side);
  }
  const forbidden = Object.keys(read).filter((key) => FORBIDDEN_KEY.test(key));
  if (forbidden.length !== 0) {
    throw new Deviation(step, "fields of the invitation", 0, forbidden.length);
  }
  if (typeof read.terms_version_id !== "string") {
    throw new Deviation(step, "the CGU version", "an identifier", "none");
  }
  return { terms: read.terms_version_id, fields: Object.keys(read).length };
}

/** The refusal of a door, by its SQLSTATE: anything else, or an answer, is a deviation. */
async function refused(
  tx: Tx,
  step: string,
  who: Actor,
  statement: string,
  parameters: readonly Parameter[],
  code: string,
): Promise<void> {
  const outcome = await doorOutcome(tx, who, statement, parameters);
  if (outcome.ok || outcome.code !== code) {
    throw new Deviation(
      step,
      `the door of ${who.role}`,
      code,
      outcome.ok ? "ok" : outcome.code,
    );
  }
}

async function acceptCycle(
  tx: Tx,
  allowSynthetic: boolean,
  line: (text: string) => void,
  introductionIds: string[],
  ids: ProofIds,
): Promise<void> {
  const cast: Cast = await chooseCast(tx, allowSynthetic, ACCEPT_TAG);
  if (cast.source === "synthetic") {
    ids.accounts.push(cast.brand, ...cast.creators);
  }
  const campaign = await publishedCampaign(
    tx,
    cast.brand,
    cast.agent,
    ACCEPT_TAG,
  );
  ids.campaign = campaign;
  line(format("0", `cast and published campaign (${cast.source} accounts)`));

  const agent = await commercialOf(tx, cast.agent);
  const brand: Actor = { role: "advertiser", account: cast.brand, aal: "aal1" };
  const creator: Actor = {
    role: "creator",
    account: cast.creators[0],
    aal: "aal1",
  };

  // E1. the commercial proposes: born approved, one invitation to each party
  await door(
    tx,
    agent,
    OPEN_STATEMENT,
    [
      "influx_proposal",
      null,
      campaign,
      null,
      `{${creator.account}}`,
      PROPOSAL_REASON,
      null,
      null,
      null,
      null,
      null,
    ],
    "E1",
  );
  const intro = await introductionOf(
    tx,
    brand.account,
    creator.account,
    campaign,
  );
  introductionIds.push(intro);
  let observed = await observe(tx, intro);
  judge("E1", observed, {
    status: "approved",
    accepted: "none",
    revealed: false,
    owned: true,
    emails: 2,
    conversations: 0,
    deals: 0,
  });
  line(format("E1", "the commercial proposes, born approved", observed));

  // E2. both read their invitation
  const brandRead = await readInvitation(tx, "E2", brand, intro);
  const creatorRead = await readInvitation(tx, "E2", creator, intro);
  line(
    stepLine(
      "E2",
      "both parties read their invitation",
      `1 line each, ${creatorRead.fields} fields, no contact field, no amount`,
    ),
  );

  // E3. no box, or a stale version: refused, nothing written
  await refused(
    tx,
    "E3",
    creator,
    ACCEPTANCE_STATEMENT,
    [intro, false, creatorRead.terms],
    "22023",
  );
  await refused(
    tx,
    "E3",
    creator,
    ACCEPTANCE_STATEMENT,
    [intro, true, randomUUID()],
    "55000",
  );
  observed = await observe(tx, intro);
  judge("E3", observed, { status: "approved", accepted: "none", emails: 2 });
  line(format("E3", "no box and stale CGU refused (22023, 55000)", observed));

  // E4. the creator accepts: one acceptance, nothing revealed
  await door(
    tx,
    creator,
    ACCEPTANCE_STATEMENT,
    [intro, true, creatorRead.terms],
    "E4",
  );
  observed = await observe(tx, intro);
  judge("E4", observed, {
    status: "approved",
    accepted: "creator",
    revealed: false,
    emails: 2,
    conversations: 0,
    participants: 0,
    messages: 0,
    deals: 0,
  });
  line(format("E4", "the creator accepts, nothing revealed", observed));

  // E5. the one who accepted reads nothing of the other, and the other reads nothing either (T18 d)
  await refused(tx, "E5", creator, REVEALED_STATEMENT, [intro], "42501");
  await refused(tx, "E5", brand, REVEALED_STATEMENT, [intro], "42501");
  line(
    stepLine(
      "E5",
      "nothing to read of the other party",
      "refused 42501 for both parties",
    ),
  );

  // E6. the brand accepts: the second acceptance reveals, in one transaction
  await door(
    tx,
    brand,
    ACCEPTANCE_STATEMENT,
    [intro, true, brandRead.terms],
    "E6",
  );
  observed = await observe(tx, intro);
  judge("E6", observed, {
    status: "approved",
    accepted: "both",
    revealed: true,
    owned: true,
    conversations: 1,
    participants: 3,
    messages: 1,
    deals: 1,
    revealEmails: 2,
    instructionEmails: 1,
    emails: 5,
  });
  if (observed.outbox !== observed.emails) {
    throw new Deviation("E6", "outbox lines", observed.emails, observed.outbox);
  }
  line(format("E6", "the brand accepts, identities revealed", observed));

  // E7. what the reveal opens: the brand the networks of the creator, the creator a first name, nothing to reach
  const seen = await door(tx, brand, REVEALED_STATEMENT, [intro], "E7");
  const own = await door(tx, creator, REVEALED_STATEMENT, [intro], "E7");
  const creatorLine = own[0]?.r as Row | undefined;
  if (own.length !== 1 || creatorLine === undefined) {
    throw new Deviation(
      "E7",
      "the creator reads the interlocutor",
      "one line",
      `${own.length} lines`,
    );
  }
  for (const row of [...seen, ...own]) {
    const keys = Object.keys(row.r as Row).filter((key) =>
      FORBIDDEN_KEY.test(key),
    );
    if (keys.length !== 0) {
      throw new Deviation("E7", "fields of the reveal", 0, keys.length);
    }
  }
  if (creatorLine.profile_url !== null || creatorLine.handle !== null) {
    throw new Deviation(
      "E7",
      "the creator reads a network line",
      "first name only",
      "a network line",
    );
  }
  line(
    stepLine(
      "E7",
      "both read what the reveal opens",
      `brand=${seen.length} network lines, creator=1 line (first name only), no e-mail, no phone, no contact page`,
    ),
  );
}

// clock mode (L4D-09) --------------------------------------------------------------------------------------

const DAY_SECONDS = 86_400;
const RUN_TASK = "introduction_acceptance_deadlines";
const REMIND_STATEMENT =
  "select matching.send_acceptance_reminders($1::text::uuid, $2::text::smallint) as n";
const EXPIRE_STATEMENT =
  "select matching.expire_unanswered_introductions($1::text::uuid, $2::text::smallint) as n";

/** A door of the worker: it holds the doors of the periodic task and no claim of a member. */
async function workerDoor(
  tx: Tx,
  step: string,
  statement: string,
  parameters: readonly Parameter[],
): Promise<number> {
  await tx.unsafe("set local role influx_app");
  await tx.unsafe("set local role influx_worker");
  const outcome = await attempt(
    tx,
    statement,
    parameters.map((value) => (value === null ? null : String(value))),
  );
  await tx.unsafe("reset role");
  if (!outcome.ok) {
    throw new Deviation(
      step,
      "the door of the worker refused",
      "rows",
      `${outcome.code} ${outcome.detail}`.trim(),
    );
  }
  return Number(outcome.rows[0]?.n);
}

/** The start of the invitation written `days` days (and a minute) in the past: the clock of the doors is now(). */
async function startedDaysAgo(
  tx: Tx,
  intro: string,
  days: number,
): Promise<void> {
  const seconds = days * DAY_SECONDS + 60;
  await tx.unsafe("set local session_replication_role = replica");
  await tx`
    update matching.introductions
       set created_at = now() - make_interval(secs => ${seconds}),
           decided_at = now() - make_interval(secs => ${seconds})
     where id = ${intro}`;
  await tx`
    update matching.introduction_emails
       set created_at = now() - make_interval(secs => ${seconds})
     where introduction_id = ${intro} and email_kind = 'invitation'`;
  await tx.unsafe("set local session_replication_role = origin");
}

/** An open run of the task for today, as ops.claim_periodic_run() leaves it (the local base only). */
async function openRun(tx: Tx): Promise<string> {
  await tx.unsafe("set local session_replication_role = replica");
  await tx`
    delete from ops.periodic_runs
     where task_code::text = ${RUN_TASK}
       and period_key = to_char(now() at time zone 'UTC', 'YYYY-MM-DD')`;
  await tx.unsafe("set local session_replication_role = origin");
  const [opened] = await tx<{ id: string }[]>`
    insert into ops.periodic_runs (task_code, period_key)
    values (${RUN_TASK}, to_char(now() at time zone 'UTC', 'YYYY-MM-DD'))
    returning id::text`;
  if (opened === undefined) {
    throw new Deviation("0", "no run", "one", "none");
  }
  return opened.id;
}

type MailCount = {
  reminderBrand: number;
  reminderCreator: number;
  neutral: number;
  stages: string;
  reason: string;
};

async function mailOf(
  tx: Tx,
  intro: string,
  brand: string,
  creator: string,
): Promise<MailCount> {
  const [row] = await tx<MailCount[]>`
    select (select count(*)::int from matching.introduction_emails e
             where e.introduction_id = ${intro} and e.email_kind::text = 'reminder'
               and e.recipient_account_id = ${brand}) as "reminderBrand",
           (select count(*)::int from matching.introduction_emails e
             where e.introduction_id = ${intro} and e.email_kind::text = 'reminder'
               and e.recipient_account_id = ${creator}) as "reminderCreator",
           (select count(*)::int from matching.introduction_emails e
             where e.introduction_id = ${intro} and e.email_kind::text = 'expiry_neutral') as neutral,
           coalesce((select string_agg(e.reminder_stage::text, '+' order by e.reminder_stage)
                       from matching.introduction_emails e
                      where e.introduction_id = ${intro} and e.email_kind::text = 'reminder'),
                    '-') as stages,
           coalesce((select i.expiry_reason::text from matching.introductions i
                      where i.id = ${intro}), '-') as reason`;
  if (row === undefined) {
    throw new Deviation("mail", "no introduction", "a row", "none");
  }
  return row;
}

async function clockCycle(
  tx: Tx,
  allowSynthetic: boolean,
  line: (text: string) => void,
  introductionIds: string[],
  ids: ProofIds,
): Promise<void> {
  const cast: Cast = await chooseCast(tx, allowSynthetic, ACCEPT_TAG);
  if (cast.source === "synthetic") {
    ids.accounts.push(cast.brand, ...cast.creators);
  }
  const campaign = await publishedCampaign(
    tx,
    cast.brand,
    cast.agent,
    ACCEPT_TAG,
  );
  ids.campaign = campaign;
  line(format("0", `cast and published campaign (${cast.source} accounts)`));

  // the delays are data: the replay reads them and judges them (RG91, RG95)
  const [delays] = await tx<{ days: string; reminders: string }[]>`
    select (select value #>> '{}' from backoffice.operational_settings
             where key = 'introduction_acceptance_days') as days,
           (select value::text from backoffice.operational_settings
             where key = 'introduction_reminder_days') as reminders`;
  if (delays?.days !== "7" || delays.reminders.replace(/\s/g, "") !== "[3,6]") {
    throw new Deviation(
      "0",
      "the delays of the table",
      "reminders [3,6], closure 7",
      `${delays?.reminders ?? "none"}, ${delays?.days ?? "none"}`,
    );
  }
  line(stepLine("0", "delays read from the table", "J+3, J+6, closure J+7"));
  // the worker is not a role of the business doors: its SET option is taken inside the transaction, as influx_app's
  await tx.unsafe(
    `do $$ begin execute format('grant %I to %I with set true', 'influx_worker', current_user); end $$`,
  );
  const run = await openRun(tx);

  const agent = await commercialOf(tx, cast.agent);
  const brand: Actor = { role: "advertiser", account: cast.brand, aal: "aal1" };
  const creator: Actor = {
    role: "creator",
    account: cast.creators[0],
    aal: "aal1",
  };

  await door(
    tx,
    agent,
    OPEN_STATEMENT,
    [
      "influx_proposal",
      null,
      campaign,
      null,
      `{${creator.account}}`,
      PROPOSAL_REASON,
      null,
      null,
      null,
      null,
      null,
    ],
    "K1",
  );
  const intro = await introductionOf(
    tx,
    brand.account,
    creator.account,
    campaign,
  );
  introductionIds.push(intro);
  let observed = await observe(tx, intro);
  judge("K1", observed, {
    status: "approved",
    accepted: "none",
    emails: 2,
  });
  line(format("K1", "the commercial proposes, born approved", observed));

  const creatorRead = await readInvitation(tx, "K2", creator, intro);
  await door(
    tx,
    creator,
    ACCEPTANCE_STATEMENT,
    [intro, true, creatorRead.terms],
    "K2",
  );
  observed = await observe(tx, intro);
  judge("K2", observed, {
    status: "approved",
    accepted: "creator",
    revealed: false,
    emails: 2,
  });
  line(format("K2", "the creator accepts, the brand stays silent", observed));

  /** One pass of the periodic task at the day `days` of the invitation: the two doors, in the order of the task. */
  const pass = async (
    step: string,
    label: string,
    days: number,
    expected: {
      reminders: number;
      closures: number;
      reminderBrand: number;
      stages: string;
      status: string;
      emails: number;
    },
  ): Promise<void> => {
    await startedDaysAgo(tx, intro, days);
    const reminders = await workerDoor(tx, step, REMIND_STATEMENT, [run, 1]);
    const closures = await workerDoor(tx, step, EXPIRE_STATEMENT, [run, 1]);
    const seen = await observe(tx, intro);
    const mail = await mailOf(tx, intro, brand.account, creator.account);
    judge(step, seen, {
      status: expected.status,
      emails: expected.emails,
      revealed: false,
      conversations: 0,
    });
    const deviations: [string, unknown, unknown][] = [
      ["reminders sent", expected.reminders, reminders],
      ["closures", expected.closures, closures],
      [
        "reminders to the silent brand",
        expected.reminderBrand,
        mail.reminderBrand,
      ],
      ["reminders to the creator who accepted", 0, mail.reminderCreator],
      ["reminder stages", expected.stages, mail.stages],
    ];
    for (const [what, want, got] of deviations) {
      if (want !== got) throw new Deviation(step, what, want, got);
    }
    line(
      `${step.padEnd(3)} ${label.padEnd(44)} ok  status=${seen.status} reminders=${reminders} closures=${closures} ` +
        `silent=${mail.reminderBrand} accepted=${mail.reminderCreator} stages=${mail.stages} ` +
        `neutral=${mail.neutral} reason=${mail.reason} emails=${seen.emails}`,
    );
  };

  await pass("K3", "J+2: nothing is due", 2, {
    reminders: 0,
    closures: 0,
    reminderBrand: 0,
    stages: "-",
    status: "approved",
    emails: 2,
  });
  await pass("K4", "J+3: the silent party is reminded", 3, {
    reminders: 1,
    closures: 0,
    reminderBrand: 1,
    stages: "3",
    status: "approved",
    emails: 3,
  });
  await pass("K5", "J+3 again: once per stage", 3, {
    reminders: 0,
    closures: 0,
    reminderBrand: 1,
    stages: "3",
    status: "approved",
    emails: 3,
  });
  await pass("K6", "J+6: the second reminder", 6, {
    reminders: 1,
    closures: 0,
    reminderBrand: 2,
    stages: "3+6",
    status: "approved",
    emails: 4,
  });
  await pass("K7", "J+7: closed, the neutral e-mail to both", 7, {
    reminders: 0,
    closures: 1,
    reminderBrand: 2,
    stages: "3+6",
    status: "expired",
    emails: 6,
  });
  const closed = await mailOf(tx, intro, brand.account, creator.account);
  if (closed.neutral !== 2 || closed.reason !== "no_advertiser_answer") {
    throw new Deviation(
      "K7",
      "the closure",
      "2 neutral e-mails, no_advertiser_answer",
      `${closed.neutral}, ${closed.reason}`,
    );
  }
  await pass("K8", "J+8: a closed invitation is left alone", 8, {
    reminders: 0,
    closures: 0,
    reminderBrand: 2,
    stages: "3+6",
    status: "expired",
    emails: 6,
  });
}

/** The SET option the migration role took on influx_app, given back (REVOKE SET OPTION, PostgreSQL 16). */
async function giveBackTheRoles(tx: Tx): Promise<void> {
  await tx.unsafe(
    `do $$ begin execute format('revoke set option for %I from %I', 'influx_app', current_user); end $$`,
  );
}

/**
 * The deposit: A1 and B1 through the doors, COMMITTED. A deviation or a failure rolls the whole
 * transaction back (nothing is written); a success is read again after the commit, by a second
 * transaction, and the role grant is checked to be as it was.
 */
async function deposit(sql: postgres.Sql, local: boolean): Promise<number> {
  const before = await canSet(sql);
  const lines: string[] = [];
  const introductionIds: string[] = [];
  const ids: ProofIds = { campaign: undefined, accounts: [] };
  const say = (text: string): void => {
    lines.push(text);
    process.stdout.write(`${text}\n`);
  };
  try {
    await sql.begin(async (tx) => {
      await takeTheRoles(tx);
      await depositCycle(tx, local, say, introductionIds, ids);
      if (!before) await giveBackTheRoles(tx);
    });
  } catch (error) {
    if (!(error instanceof Deviation)) throw error;
    const found = await proofOfRollback(sql, introductionIds, ids);
    const remaining = Object.entries(found).filter(([, count]) => count !== 0);
    process.stdout.write(
      `DEVIATION at ${error.step}: ${error.what}: expected ${JSON.stringify(error.expected)}, observed ${JSON.stringify(error.observed)}\n`,
    );
    process.stdout.write(
      remaining.length === 0
        ? "nothing was written: the transaction is rolled back\n"
        : `ROLLBACK NOT PROVEN: rows remain (${remaining.map(([table, count]) => `${table}=${count}`).join(" ")})\n`,
    );
    return 1;
  }
  if ((await canSet(sql)) !== before) {
    process.stdout.write("FAILED: the role grant is not as it was\n");
    return 1;
  }
  // after the commit: the two entries as the base holds them now
  const [introA, introB] = introductionIds;
  if (introA === undefined || introB === undefined) {
    process.stdout.write("FAILED: no entry filed\n");
    return 1;
  }
  const settled = await sql.begin(async (tx) => [
    await observe(tx, introA),
    await observe(tx, introB),
  ]);
  for (const [index, one] of settled.entries()) {
    if (
      one === undefined ||
      one.status !== "pending_review" ||
      one.conversations +
        one.participants +
        one.messages +
        one.deals +
        one.emails !==
        0
    ) {
      process.stdout.write(
        `FAILED: entry ${index === 0 ? "A1" : "B1"} is not as filed\n`,
      );
      return 1;
    }
  }
  process.stdout.write(
    `after the commit: A1 and B1 are in the queue (pending_review), no conversation, participant, deal nor e-mail; the role grant is as it was\n`,
  );
  process.stdout.write(`deposit filed: 2 entries, ${lines.length} steps\n`);
  return 0;
}

async function roleOf(tx: Tx, account: string): Promise<"agent" | "admin"> {
  const [row] = await tx<{ role: "agent" | "admin" }[]>`
    select r.role::text as role from identity.account_roles r
     where r.account_id = ${account} and r.role in ('agent', 'admin') and r.is_internal
     order by (r.role = 'agent') desc limit 1`;
  if (row === undefined) {
    throw new Deviation("agent", "no internal role", "agent or admin", "none");
  }
  return row.role;
}

/** The migration role takes SET on influx_app inside the transaction; the rollback gives it back. */
async function takeTheRoles(tx: Tx): Promise<void> {
  const granted = await attempt(
    tx,
    `do $$ begin execute format('grant %I to %I with set true', 'influx_app', current_user); end $$`,
  );
  const taken = granted.ok
    ? await attempt(tx, "set local role influx_app")
    : granted;
  if (!taken.ok) {
    throw new Error(
      `the migration role cannot take the business roles (${taken.code}): stop, nothing was written`,
    );
  }
  await tx.unsafe("reset role");
}

async function canSet(sql: postgres.Sql): Promise<boolean> {
  const [row] = await sql<{ allowed: boolean }[]>`
    select pg_has_role(current_user, 'influx_app', 'SET') as allowed`;
  return row?.allowed === true;
}

/** Nothing the run wrote is found again: one count per table, all zero. */
async function proofOfRollback(
  sql: postgres.Sql,
  introductionIds: string[],
  ids: ProofIds,
): Promise<Record<string, number>> {
  const introductions = introductionIds;
  const [row] = await sql<Record<string, number>[]>`
    select (select count(*)::int from matching.introductions
             where id = any(${introductions}::uuid[])) as introductions,
           (select count(*)::int from matching.interest_submissions
             where introduction_id = any(${introductions}::uuid[])) as submissions,
           (select count(*)::int from messaging.conversations
             where introduction_id = any(${introductions}::uuid[])) as conversations,
           (select count(*)::int from billing.deals
             where introduction_id = any(${introductions}::uuid[])) as deals,
           (select count(*)::int from matching.introduction_emails
             where introduction_id = any(${introductions}::uuid[])) as emails,
           (select count(*)::int from leads.outbox_events o, unnest(${introductions}::uuid[]) x
             where o.idempotency_key like 'introduction.email:' || x::text || ':%') as outbox,
           (select count(*)::int from audit.audit_events
             where subject_id = any(${introductions}::uuid[])) as events,
           (select count(*)::int from campaigns.campaigns
             where id = ${ids.campaign ?? randomUUID()}::uuid) as campaigns,
           (select count(*)::int from identity.accounts
             where id = any(${ids.accounts}::uuid[])) as accounts`;
  return row ?? {};
}

const CYCLE_OF = {
  cycle,
  decide: decideCycle,
  accept: acceptCycle,
  clock: clockCycle,
} as const;

async function replay(
  sql: postgres.Sql,
  local: boolean,
  mode: "cycle" | "decide" | "accept" | "clock" = "cycle",
): Promise<number> {
  const before = await canSet(sql);
  const lines: string[] = [];
  const introductionIds: string[] = [];
  const ids: ProofIds = { campaign: undefined, accounts: [] };
  let deviation: Deviation | undefined;
  const say = (text: string): void => {
    lines.push(text);
    process.stdout.write(`${text}\n`);
  };
  try {
    await sql.begin(async (tx) => {
      await takeTheRoles(tx);
      try {
        await CYCLE_OF[mode](tx, local, say, introductionIds, ids);
      } catch (error) {
        if (!(error instanceof Deviation)) throw error;
        deviation = error;
      }
      throw new Rollback();
    });
  } catch (error) {
    if (!(error instanceof Rollback)) throw error;
  }

  const found = await proofOfRollback(sql, introductionIds, ids);
  const remaining = Object.entries(found).filter(([, count]) => count !== 0);
  const grantKept = (await canSet(sql)) !== before;
  if (remaining.length > 0 || grantKept) {
    process.stdout.write(
      `PROOF FAILED: rows remain (${remaining.map(([table, count]) => `${table}=${count}`).join(" ")}) grant=${grantKept ? "changed" : "unchanged"}\n`,
    );
    return 1;
  }
  process.stdout.write(
    `proof: transaction rolled back, nothing remains (${Object.keys(found).join(", ")} at 0; the role grant is gone)\n`,
  );
  if (deviation !== undefined) {
    const found: Deviation = deviation;
    process.stdout.write(
      `DEVIATION at ${found.step}: ${found.what}: expected ${JSON.stringify(found.expected)}, observed ${JSON.stringify(found.observed)}\n`,
    );
    return 1;
  }
  const done = {
    cycle: `cycle replayed: ${lines.length} steps, 3 journeys revealed`,
    decide: `decision replayed: ${lines.length} steps, 1 refusal read by its author alone`,
    accept: `acceptance replayed: ${lines.length} steps, 2 acceptances by the doors, identities revealed`,
    clock: `clock replayed: ${lines.length} steps, 2 reminders to the silent party, 1 closure at J+7`,
  } as const;
  process.stdout.write(`${done[mode]}\n`);
  return 0;
}

// entry ----------------------------------------------------------------------------------------------

refuseProduction("introduction cycle replay (L4A-12)");
const { values } = parseArgs({
  // `pnpm run x -- --a=1` may hand the `--` over: it is not an argument of this script.
  args: process.argv.slice(2).filter((argument) => argument !== "--"),
  options: {
    local: { type: "boolean", default: false },
    file: { type: "boolean", default: false },
    decide: { type: "boolean", default: false },
    accept: { type: "boolean", default: false },
    clock: { type: "boolean", default: false },
  },
});
if (
  [values.file, values.decide, values.accept, values.clock].filter(Boolean)
    .length > 1
) {
  process.stdout.write(
    "FAILED: --file, --decide, --accept and --clock are four modes\n",
  );
  process.exit(1);
}
if (values.clock && !values.local) {
  // the clock is moved by writing the start of the invitation in the past: never on staging
  process.stdout.write("FAILED: --clock is a mode of the local stack only\n");
  process.exit(1);
}

let sql: postgres.Sql;
if (values.local) {
  refuseOutsideTheLocalStack("introduction cycle replay (L4A-12)");
  const { connectAsMigrationRole } = await import("@influx/test-kit/db");
  sql = connectAsMigrationRole({ max: 1 });
} else {
  sql = connectToStagingAsMigrationRole();
}
try {
  if (!values.local) await assertStagingMarker(sql);
  process.exitCode = values.file
    ? await deposit(sql, values.local)
    : await replay(
        sql,
        values.local,
        values.decide
          ? "decide"
          : values.accept
            ? "accept"
            : values.clock
              ? "clock"
              : "cycle",
      );
} catch (error) {
  process.stdout.write(
    `FAILED: ${error instanceof Error ? error.message : "unknown error"}\n`,
  );
  process.exitCode = 1;
} finally {
  await sql.end({ timeout: 1 });
}
