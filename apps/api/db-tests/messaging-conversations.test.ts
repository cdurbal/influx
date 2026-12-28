// L4A line 04 — the conversations, their states and their participants, 0404 (jalons/l4a/04.md;
// jalons/l4a/modele.md §8; 04 §5.7, §5.7.2; 12 RG15 to RG24, RG32, RG148 to RG151; D112; 18 T16,
// T2, TM11).
//   L4A-T4  the two lists and the ten transitions; kind without default, anchored by kind; one
//           conversation per introduction; TB4: a second member of a direct exchange and a second
//           direct exchange not closed are refused; one active brand and one active creator, an
//           account active once, an agent participant internal; the pause, the resumption, the
//           closure, the reopening and the archive with their reasons, comments and internal
//           authors, the forbidden transitions, the frozen reasons, the immutables; a member reads
//           its conversation without any reason, comment or internal author and its own participant
//           row, writes nothing; agents and admins read in aal2 only, the subject apart, write
//           nothing, never the transitions; influx_intro_owner exactly the birth; the eight codes;
//           the invoker triggers; no last_message_at; T16 on 0404.
// Each case runs in a rolled-back transaction of the local superuser, which writes the fixtures and
// walks the states outside any writer (the gestures come with L4G and L4J). The doors of the reveal
// (0408) and of the direct exchange (L4J) are played by influx_intro_owner with its own rights.
import {
  accountIdOf,
  CAMPAIGN_IDS,
  CONVERSATION_IDS,
  inRolledBackTransaction,
} from "@influx/test-kit/db";
import { scanSqlForCommission } from "@influx/test-kit/static";
import { randomInt, randomUUID } from "node:crypto";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type postgres from "postgres";
import { beforeAll, describe, expect, it } from "vitest";
import {
  actAsInternal,
  actAsMember,
  localSuperuser,
  testDataSet,
} from "./support.ts";

type Tx = postgres.TransactionSql;
type Row = Record<string, unknown>;
type Parameter = postgres.ParameterOrJSON<never> | null | undefined;

const NOT_NULL_VIOLATION = "23502";
const CHECK_VIOLATION = "23514";
const FOREIGN_KEY_VIOLATION = "23503";
const UNIQUE_VIOLATION = "23505";
const INSUFFICIENT_PRIVILEGE = "42501";
const PREREQUISITE = "55000";

const agentA = accountIdOf("agent", "a");
const adminA = accountIdOf("admin", "a");

const MIGRATION = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../../supabase/migrations/0404_messaging_conversations.sql",
);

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
    throw new Error(
      `expected rows, got ${outcome.code} ${outcome.detail ?? ""}`,
    );
  }
  return outcome.rows;
}

function scenario<T>(fn: (tx: Tx) => Promise<T>): Promise<T> {
  return inRolledBackTransaction(localSuperuser(), fn);
}

beforeAll(async () => {
  await testDataSet();
});

// the fixtures ------------------------------------------------------------------------------------

let sequence = randomInt(0, 900000);

/** A reference no other case of this run holds. */
function nextReference(): string {
  sequence += 1;
  return `MER-2096-${String(sequence % 1000000).padStart(6, "0")}`;
}

async function newAccount(
  tx: Tx,
  role: "creator" | "advertiser",
): Promise<string> {
  const id = randomUUID();
  await tx`
    insert into identity.accounts
      (id, auth_user_id, email, email_verified_at, country_code, preferred_language, display_name,
       is_adult_attested, adult_attested_at, declared_status)
    values (${id}, ${randomUUID()}, ${`l4a-t4-${id}@example.test`}, now(), 'FR', 'fr',
            'L4A T4 Person', true, now(),
            ${role === "creator" ? "individual" : "business"})`;
  await tx`insert into identity.account_roles (account_id, role) values (${id}, ${role})`;
  return id;
}

type Introduction = { id: string; advertiser: string; creator: string };

/** A revealed proposal written by the superuser between two fresh members. */
async function newIntroduction(tx: Tx): Promise<Introduction> {
  const advertiser = await newAccount(tx, "advertiser");
  const creator = await newAccount(tx, "creator");
  const [row] = await tx<{ id: string }[]>`
    insert into matching.introductions
      (reference, origin, origin_reason, advertiser_account_id, creator_account_id, campaign_id,
       owner_agent_id, advertiser_country_at_intro, creator_country_at_intro,
       advertiser_terms_version_id, creator_terms_version_id, advertiser_accepted_at,
       creator_accepted_at, identity_revealed_at, status)
    select ${nextReference()}, 'influx_proposal', 'A written reason of the agent', ${advertiser},
           ${creator}, ${CAMPAIGN_IDS.a}, ${agentA}, 'FR', 'FR', v.id, v.id, now(), now(), now(),
           'approved'
      from (select id from identity.terms_versions
             where effective_to is null and effective_from <= now()
             order by effective_from desc limit 1) v
    returning id`;
  if (row === undefined) throw new Error("no terms version in force");
  return { id: row.id, advertiser, creator };
}

/** One statement as influx_intro_owner, the owner of the doors of 0408 and L4J. */
async function asIntroOwner<T = Row>(
  tx: Tx,
  statement: string,
  parameters: readonly Parameter[] = [],
): Promise<Outcome<T>> {
  await tx.unsafe("set local role influx_intro_owner");
  const outcome = await run<T>(tx, statement, parameters);
  await tx.unsafe("reset role");
  return outcome;
}

/** A participant joined by influx_intro_owner. */
function join(
  tx: Tx,
  conversation: string,
  account: string,
  role: "advertiser" | "creator" | "agent",
  addedBy: string | null = null,
): Promise<Outcome<Row>> {
  return asIntroOwner(
    tx,
    "insert into messaging.conversation_participants " +
      "(conversation_id, account_id, participant_role, added_by_account_id) " +
      "values ($1, $2, $3, $4)",
    [conversation, account, role, addedBy],
  );
}

/** The birth of the conversation of a revealed introduction and its three participants (12 RG2). */
async function openIntroductionConversation(
  tx: Tx,
): Promise<{ id: string; introduction: Introduction }> {
  const introduction = await newIntroduction(tx);
  const [row] = rowsOf(
    await asIntroOwner<{ id: string }>(
      tx,
      "insert into messaging.conversations (kind, introduction_id) " +
        "values ('introduction', $1) returning id",
      [introduction.id],
    ),
  );
  const id = String(row?.id);
  rowsOf(await join(tx, id, introduction.advertiser, "advertiser"));
  rowsOf(await join(tx, id, introduction.creator, "creator"));
  rowsOf(await join(tx, id, agentA, "agent"));
  return { id, introduction };
}

/** The birth of a direct exchange of `member` with INFLUXX and its single member (D112). */
function openDirect(
  tx: Tx,
  member: string,
  subject = "A question about my profile",
): Promise<Outcome<{ id: string }>> {
  return asIntroOwner<{ id: string }>(
    tx,
    "insert into messaging.conversations (kind, direct_account_id, subject) " +
      "values ('direct', $1, $2) returning id",
    [member, subject],
  );
}

/** An update of a conversation by the superuser, the triggers acting as for any writer. */
function move(
  tx: Tx,
  conversation: string,
  assignments: string,
  parameters: readonly Parameter[] = [],
): Promise<Outcome<Row>> {
  return run(
    tx,
    `update messaging.conversations set ${assignments} where id = $1 returning *`,
    [conversation, ...parameters],
  );
}

const CLOSE =
  "state = 'closed', closure_reason_code = $2, closed_by_account_id = $3";
const PAUSE =
  "state = 'paused', pause_reason_code = $2, paused_by_account_id = $3";
const REOPEN = "state = 'active', reopened_by_account_id = $2";

// the lists and the graph -------------------------------------------------------------------------

describe("L4A-T4 the lists and the transitions of a conversation (04 §5.7, 12 RG17, RG20, RG151)", () => {
  it("L4A-T4 holds six pause reasons, the twelve closure reasons of RG20 and demande_traitee reserved to a direct exchange, autre requiring a comment, neutral keys for the parties", async () => {
    const outcome = await scenario(async (tx) => ({
      pauses: await tx<Row[]>`
        select code, requires_comment, message_key from messaging.pause_reasons order by sort_order`,
      closures: await tx<Row[]>`
        select code, requires_comment, reserved_kind::text as reserved_kind
          from messaging.closure_reasons order by sort_order`,
    }));
    expect(outcome.pauses.map((row) => row.code)).toEqual([
      "attente_element_marque",
      "attente_element_createur",
      "verification_en_cours",
      "instruction_signalement",
      "mediation",
      "autre",
    ]);
    expect(outcome.closures.map((row) => row.code)).toEqual([
      "affaire_signee",
      "refus_marque",
      "refus_createur",
      "sans_reponse",
      "desaccord_budget",
      "hors_sujet",
      "ouverture_erronee",
      "signalement_fonde",
      "blocage_entre_parties",
      "compte_supprime",
      "compte_suspendu",
      "autre",
      "demande_traitee",
    ]);
    for (const list of [outcome.pauses, outcome.closures]) {
      expect(
        list.filter((row) => row.requires_comment).map((row) => row.code),
      ).toEqual(["autre"]);
    }
    expect(
      outcome.closures
        .filter((row) => row.reserved_kind !== null)
        .map((row) => `${String(row.code)}:${String(row.reserved_kind)}`),
    ).toEqual(["demande_traitee:direct"]);
    expect(outcome.pauses[4]?.message_key).toBe(
      "reason.conversationPause.mediation.party",
    );
  });

  it("L4A-T4 holds the ten transitions: no party as actor, the reopening among them, nothing out of archived", async () => {
    const rows = await scenario(
      (tx) => tx<{ edge: string }[]>`
        select from_state || '>' || to_state || ':' || allowed_actor as edge
          from messaging.conversation_state_transitions where is_active
         order by 1`,
    );
    expect(rows.map((row) => row.edge)).toEqual([
      "active>closed:agent",
      "active>paused:agent",
      "closed>active:agent",
      "closed>archived:agent",
      "closed>archived:system",
      "open>active:system",
      "open>closed:agent",
      "open>paused:agent",
      "paused>active:agent",
      "paused>closed:agent",
    ]);
  });
});

// the birth and the anchor ------------------------------------------------------------------------

describe("L4A-T4 the birth of a conversation (04 §5.7.2, D112)", () => {
  it("L4A-T4 has a kind without default, required, and anchors each kind: an introduction alone, a member and a subject of 3 to 80 characters", async () => {
    const outcome = await scenario(async (tx) => {
      const introduction = await newIntroduction(tx);
      const member = await newAccount(tx, "creator");
      const insert = (
        columns: string,
        values: string,
        parameters: Parameter[],
      ) =>
        asIntroOwner(
          tx,
          `insert into messaging.conversations (${columns}) values (${values})`,
          parameters,
        ).then(codeOf);
      const [kindDefault] = await tx<{ has: boolean }[]>`
        select atthasdef as has from pg_catalog.pg_attribute
         where attrelid = 'messaging.conversations'::regclass and attname = 'kind'`;
      return {
        kindDefault: kindDefault?.has,
        noKind: await insert("introduction_id", "$1", [introduction.id]),
        introductionWithSubject: await insert(
          "kind, introduction_id, subject",
          "'introduction', $1, 'A subject'",
          [introduction.id],
        ),
        introductionWithMember: await insert(
          "kind, introduction_id, direct_account_id",
          "'introduction', $1, $2",
          [introduction.id, member],
        ),
        introductionAlone: await insert("kind", "'introduction'", []),
        directWithoutSubject: await insert(
          "kind, direct_account_id",
          "'direct', $1",
          [member],
        ),
        directShortSubject: await insert(
          "kind, direct_account_id, subject",
          "'direct', $1, '  ab  '",
          [member],
        ),
        directLongSubject: await insert(
          "kind, direct_account_id, subject",
          "'direct', $1, $2",
          [member, "x".repeat(81)],
        ),
        directWithIntroduction: await insert(
          "kind, direct_account_id, subject, introduction_id",
          "'direct', $1, 'A subject', $2",
          [member, introduction.id],
        ),
        introduction: await insert(
          "kind, introduction_id",
          "'introduction', $1",
          [introduction.id],
        ),
        direct: await insert(
          "kind, direct_account_id, subject",
          "'direct', $1, 'abc'",
          [member],
        ),
      };
    });
    expect(outcome).toEqual({
      kindDefault: false,
      noKind: NOT_NULL_VIOLATION,
      introductionWithSubject: CHECK_VIOLATION,
      introductionWithMember: CHECK_VIOLATION,
      introductionAlone: CHECK_VIOLATION,
      directWithoutSubject: CHECK_VIOLATION,
      directShortSubject: CHECK_VIOLATION,
      directLongSubject: CHECK_VIOLATION,
      directWithIntroduction: CHECK_VIOLATION,
      introduction: "ok",
      direct: "ok",
    });
  });

  it("L4A-T4 gives birth to a conversation open and blank, dated by the base, once per introduction; the door writes no state, date nor reason", async () => {
    const outcome = await scenario(async (tx) => {
      const { id, introduction } = await openIntroductionConversation(tx);
      const [born] = await tx<Row[]>`
        select state::text as state, reopen_count, opened_at = now() as dated,
               created_at = now() as created, num_nonnulls(paused_at, closed_at, reopened_at,
               archived_at, pause_reason_code, closure_reason_code) as decisions
          from messaging.conversations where id = ${id}`;
      const result: Record<string, unknown> = {
        born,
        twice: codeOf(
          await asIntroOwner(
            tx,
            "insert into messaging.conversations (kind, introduction_id) values ('introduction', $1)",
            [introduction.id],
          ),
        ),
      };
      // one after the other: the role of the door is taken and given back around each statement
      for (const [column, value] of [
        ["state", "'active'"],
        ["opened_at", "now()"],
        ["closure_reason_code", "'autre'"],
        ["reopen_count", "1"],
      ] as const) {
        result[column] = codeOf(
          await asIntroOwner(
            tx,
            `insert into messaging.conversations (kind, direct_account_id, subject, ${column}) ` +
              `values ('direct', $1, 'A subject', ${value})`,
            [introduction.creator],
          ),
        );
      }
      return result;
    });
    expect(outcome).toEqual({
      born: {
        state: "open",
        reopen_count: 0,
        dated: true,
        created: true,
        decisions: 0,
      },
      twice: UNIQUE_VIOLATION,
      state: INSUFFICIENT_PRIVILEGE,
      opened_at: INSUFFICIENT_PRIVILEGE,
      closure_reason_code: INSUFFICIENT_PRIVILEGE,
      reopen_count: INSUFFICIENT_PRIVILEGE,
    });
  });

  it("L4A-T4 TB4 refuses a second direct exchange not closed for a member, and accepts a new one once the first is closed with demande_traitee", async () => {
    const outcome = await scenario(async (tx) => {
      const member = await newAccount(tx, "advertiser");
      const other = await newAccount(tx, "creator");
      const [first] = rowsOf(await openDirect(tx, member));
      const second = detailOf(await openDirect(tx, member, "Another question"));
      const otherMember = codeOf(await openDirect(tx, other));
      const closed = codeOf(
        await move(tx, String(first?.id), CLOSE, ["demande_traitee", agentA]),
      );
      const afterClosing = codeOf(
        await openDirect(tx, member, "Another question"),
      );
      const third = codeOf(await openDirect(tx, member, "A third question"));
      return { second, otherMember, closed, afterClosing, third };
    });
    expect(outcome.second).toMatch(new RegExp(`^${UNIQUE_VIOLATION}`));
    expect(outcome).toMatchObject({
      otherMember: "ok",
      closed: "ok",
      afterClosing: "ok",
      third: UNIQUE_VIOLATION,
    });
  });

  it("L4A-T4 TB4 refuses a second member in a direct exchange, for every role, and lets an agent join it", async () => {
    const outcome = await scenario(async (tx) => {
      const member = await newAccount(tx, "creator");
      const stranger = await newAccount(tx, "advertiser");
      const [direct] = rowsOf(await openDirect(tx, member));
      const id = String(direct?.id);
      return {
        own: codeOf(await join(tx, id, member, "creator")),
        stranger: detailOf(await join(tx, id, stranger, "advertiser")),
        strangerBySuperuser: detailOf(
          await run(
            tx,
            "insert into messaging.conversation_participants (conversation_id, account_id, participant_role) " +
              "values ($1, $2, 'advertiser')",
            [id, stranger],
          ),
        ),
        agent: codeOf(await join(tx, id, agentA, "agent", agentA)),
      };
    });
    expect(outcome).toEqual({
      own: "ok",
      stranger: `${CHECK_VIOLATION} direct_single_member`,
      strangerBySuperuser: `${CHECK_VIOLATION} direct_single_member`,
      agent: "ok",
    });
  });
});

// the participants -------------------------------------------------------------------------------

describe("L4A-T4 the participants (04 §5.7, 12 RG2, RG8)", () => {
  it("L4A-T4 holds one active brand and one active creator per conversation and an account active once; an agent who left can join again", async () => {
    const outcome = await scenario(async (tx) => {
      const { id } = await openIntroductionConversation(tx);
      const creator = await newAccount(tx, "creator");
      const advertiser = await newAccount(tx, "advertiser");
      const secondCreator = codeOf(await join(tx, id, creator, "creator"));
      const secondBrand = codeOf(await join(tx, id, advertiser, "advertiser"));
      const agentTwice = codeOf(await join(tx, id, agentA, "agent", agentA));
      await tx`
        update messaging.conversation_participants set left_at = now()
         where conversation_id = ${id} and account_id = ${agentA}`;
      const agentBack = codeOf(await join(tx, id, agentA, "agent", agentA));
      const adminJoins = codeOf(await join(tx, id, adminA, "agent", agentA));
      const [count] = await tx<{ active: number; all: number }[]>`
        select count(*) filter (where left_at is null)::int as active, count(*)::int as all
          from messaging.conversation_participants where conversation_id = ${id}`;
      return {
        secondCreator,
        secondBrand,
        agentTwice,
        agentBack,
        adminJoins,
        count,
      };
    });
    expect(outcome).toEqual({
      secondCreator: UNIQUE_VIOLATION,
      secondBrand: UNIQUE_VIOLATION,
      agentTwice: UNIQUE_VIOLATION,
      agentBack: "ok",
      adminJoins: "ok",
      count: { active: 4, all: 5 },
    });
  });

  it("L4A-T4 takes an agent participant and the one who adds a participant among internal accounts only; a participant is born active, dated by the base", async () => {
    const outcome = await scenario(async (tx) => {
      const { id, introduction } = await openIntroductionConversation(tx);
      const stranger = await newAccount(tx, "advertiser");
      const [agentRow] = await tx<{ dated: boolean; left: unknown }[]>`
        select joined_at = now() as dated, left_at as left from messaging.conversation_participants
         where conversation_id = ${id} and account_id = ${agentA}`;
      await tx`
        update messaging.conversation_participants set left_at = now()
         where conversation_id = ${id} and participant_role = 'creator'`;
      return {
        agentRow,
        memberAsAgent: codeOf(await join(tx, id, stranger, "agent", agentA)),
        addedByMember: codeOf(
          await join(
            tx,
            id,
            introduction.creator,
            "creator",
            introduction.advertiser,
          ),
        ),
        bornLeft: codeOf(
          await asIntroOwner(
            tx,
            "insert into messaging.conversation_participants " +
              "(conversation_id, account_id, participant_role, left_at) values ($1, $2, 'creator', now())",
            [id, introduction.creator],
          ),
        ),
      };
    });
    expect(outcome).toEqual({
      agentRow: { dated: true, left: null },
      memberAsAgent: FOREIGN_KEY_VIOLATION,
      addedByMember: FOREIGN_KEY_VIOLATION,
      bornLeft: INSUFFICIENT_PRIVILEGE,
    });
  });

  it("L4A-T4 keeps a participant: who, where, in which role and since when never change, one leaves once", async () => {
    const outcome = await scenario(async (tx) => {
      const { id } = await openIntroductionConversation(tx);
      const other = await newAccount(tx, "creator");
      const update = (assignments: string, parameters: Parameter[] = []) =>
        run(
          tx,
          `update messaging.conversation_participants set ${assignments} ` +
            `where conversation_id = $1 and participant_role = 'creator'`,
          [id, ...parameters],
        ).then(detailOf);
      return {
        account: await update("account_id = $2", [other]),
        role: await update("participant_role = 'advertiser'"),
        joined: await update("joined_at = joined_at - interval '1 day'"),
        leaves: await update("left_at = now()"),
        leavesAgain: await update("left_at = now() + interval '1 day'"),
        comesBack: await update("left_at = null"),
      };
    });
    expect(outcome).toEqual({
      account: `${PREREQUISITE} participant_immutable`,
      role: `${PREREQUISITE} participant_immutable`,
      joined: `${PREREQUISITE} participant_immutable`,
      leaves: "ok",
      leavesAgain: `${PREREQUISITE} participant_immutable`,
      comesBack: `${PREREQUISITE} participant_immutable`,
    });
  });
});

// the states --------------------------------------------------------------------------------------

describe("L4A-T4 the states of a conversation (12 RG15 to RG23)", () => {
  it("L4A-T4 pauses with a typed reason and an internal author, dated by the base; autre requires a comment; an inactive reason is refused; a direct exchange has no pause", async () => {
    const outcome = await scenario(async (tx) => {
      const { id, introduction } = await openIntroductionConversation(tx);
      const member = await newAccount(tx, "creator");
      const [direct] = rowsOf(await openDirect(tx, member));
      await tx`update messaging.pause_reasons set is_active = false where code = 'mediation'`;
      const withoutReason = detailOf(
        await move(tx, id, "state = 'paused', paused_by_account_id = $2", [
          agentA,
        ]),
      );
      const byMember = codeOf(
        await move(tx, id, PAUSE, [
          "verification_en_cours",
          introduction.advertiser,
        ]),
      );
      const otherWithoutComment = detailOf(
        await move(tx, id, PAUSE, ["autre", agentA]),
      );
      const inactive = detailOf(
        await move(tx, id, PAUSE, ["mediation", agentA]),
      );
      const directPause = codeOf(
        await move(tx, String(direct?.id), PAUSE, [
          "verification_en_cours",
          agentA,
        ]),
      );
      const [paused] = rowsOf(
        await move(
          tx,
          id,
          `${PAUSE}, pause_comment = $4, paused_at = now() - interval '1 day'`,
          ["autre", agentA, "Waiting for the brief"],
        ),
      );
      const [dated] = await tx<{ dated: boolean }[]>`
        select paused_at = now() as dated from messaging.conversations where id = ${id}`;
      return {
        withoutReason,
        byMember,
        otherWithoutComment,
        inactive,
        directPause,
        paused: { state: paused?.state, reason: paused?.pause_reason_code },
        dated: dated?.dated,
      };
    });
    expect(outcome.withoutReason).toMatch(new RegExp(`^${CHECK_VIOLATION}`));
    expect(outcome).toMatchObject({
      byMember: FOREIGN_KEY_VIOLATION,
      otherWithoutComment: `${CHECK_VIOLATION} conversation_comment_required`,
      inactive: `${CHECK_VIOLATION} conversation_reason_inactive`,
      directPause: CHECK_VIOLATION,
      paused: { state: "paused", reason: "autre" },
      dated: true,
    });
  });

  it("L4A-T4 resumes a paused conversation and clears its pause; closing a paused one clears it too", async () => {
    const outcome = await scenario(async (tx) => {
      const first = await openIntroductionConversation(tx);
      const second = await openIntroductionConversation(tx);
      const pick = (row: Row | undefined) => ({
        state: row?.state,
        pause: [
          row?.paused_at,
          row?.pause_reason_code,
          row?.paused_by_account_id,
          row?.pause_comment,
        ],
      });
      rowsOf(await move(tx, first.id, PAUSE, ["mediation", agentA]));
      const [resumed] = rowsOf(await move(tx, first.id, "state = 'active'"));
      rowsOf(
        await move(tx, second.id, `${PAUSE}, pause_comment = 'A comment'`, [
          "autre",
          agentA,
        ]),
      );
      const [closed] = rowsOf(
        await move(tx, second.id, CLOSE, ["sans_reponse", adminA]),
      );
      return { resumed: pick(resumed), closed: pick(closed) };
    });
    expect(outcome).toEqual({
      resumed: { state: "active", pause: [null, null, null, null] },
      closed: { state: "closed", pause: [null, null, null, null] },
    });
  });

  it("L4A-T4 closes with a typed reason and an internal author; demande_traitee is refused on an introduction; autre requires a comment", async () => {
    const outcome = await scenario(async (tx) => {
      const { id, introduction } = await openIntroductionConversation(tx);
      const withoutAuthor = codeOf(
        await move(
          tx,
          id,
          "state = 'closed', closure_reason_code = 'hors_sujet'",
        ),
      );
      const byMember = codeOf(
        await move(tx, id, CLOSE, ["hors_sujet", introduction.creator]),
      );
      const reserved = detailOf(
        await move(tx, id, CLOSE, ["demande_traitee", agentA]),
      );
      const otherWithoutComment = detailOf(
        await move(tx, id, CLOSE, ["autre", agentA]),
      );
      const [closed] = rowsOf(
        await move(tx, id, `${CLOSE}, closure_comment = $4`, [
          "autre",
          agentA,
          "The brand left the market",
        ]),
      );
      return {
        withoutAuthor,
        byMember,
        reserved,
        otherWithoutComment,
        closed: {
          state: closed?.state,
          reason: closed?.closure_reason_code,
          author: closed?.closed_by_account_id,
        },
      };
    });
    expect(outcome).toEqual({
      withoutAuthor: CHECK_VIOLATION,
      byMember: FOREIGN_KEY_VIOLATION,
      reserved: `${CHECK_VIOLATION} conversation_reason_not_applicable`,
      otherWithoutComment: `${CHECK_VIOLATION} conversation_comment_required`,
      closed: { state: "closed", reason: "autre", author: agentA },
    });
  });

  it("L4A-T4 reopens a closed conversation: the closure cleared, the reopening dated and authored, the counter incremented each time", async () => {
    const outcome = await scenario(async (tx) => {
      const { id } = await openIntroductionConversation(tx);
      rowsOf(await move(tx, id, CLOSE, ["sans_reponse", agentA]));
      const withoutAuthor = codeOf(await move(tx, id, "state = 'active'"));
      const [reopened] = rowsOf(await move(tx, id, REOPEN, [agentA]));
      rowsOf(await move(tx, id, CLOSE, ["refus_marque", agentA]));
      const [again] = rowsOf(await move(tx, id, REOPEN, [adminA]));
      const [dated] = await tx<{ dated: boolean }[]>`
        select reopened_at = now() as dated from messaging.conversations where id = ${id}`;
      return {
        withoutAuthor,
        reopened: {
          state: reopened?.state,
          closure: [
            reopened?.closed_at,
            reopened?.closure_reason_code,
            reopened?.closed_by_account_id,
          ],
          count: reopened?.reopen_count,
        },
        again: {
          count: again?.reopen_count,
          author: again?.reopened_by_account_id,
        },
        dated: dated?.dated,
      };
    });
    expect(outcome).toEqual({
      withoutAuthor: CHECK_VIOLATION,
      reopened: { state: "active", closure: [null, null, null], count: 1 },
      again: { count: 2, author: adminA },
      dated: true,
    });
  });

  it("L4A-T4 archives a closed conversation and keeps its closure; archived has no way out", async () => {
    const outcome = await scenario(async (tx) => {
      const { id } = await openIntroductionConversation(tx);
      rowsOf(await move(tx, id, CLOSE, ["affaire_signee", agentA]));
      const [archived] = rowsOf(await move(tx, id, "state = 'archived'"));
      return {
        archived: {
          state: archived?.state,
          reason: archived?.closure_reason_code,
          closed: archived?.closed_at !== null,
          dated: archived?.archived_at !== null,
        },
        reopened: detailOf(await move(tx, id, REOPEN, [agentA])),
        closed: detailOf(await move(tx, id, "state = 'closed'")),
        reasonCleared: detailOf(
          await move(tx, id, "closure_reason_code = 'autre'"),
        ),
      };
    });
    expect(outcome).toEqual({
      archived: {
        state: "archived",
        reason: "affaire_signee",
        closed: true,
        dated: true,
      },
      reopened: `${PREREQUISITE} conversation_transition_forbidden`,
      closed: `${PREREQUISITE} conversation_transition_forbidden`,
      reasonCleared: `${PREREQUISITE} conversation_reason_frozen`,
    });
  });

  it("L4A-T4 refuses the transitions outside the graph, a second closure over the first, and a reason changed without its transition", async () => {
    const outcome = await scenario(async (tx) => {
      const { id } = await openIntroductionConversation(tx);
      const openToArchived = detailOf(await move(tx, id, "state = 'archived'"));
      rowsOf(await move(tx, id, "state = 'active'"));
      const activeToOpen = detailOf(await move(tx, id, "state = 'open'"));
      rowsOf(await move(tx, id, CLOSE, ["hors_sujet", agentA]));
      const closedTwice = detailOf(
        await move(tx, id, CLOSE, ["refus_createur", adminA]),
      );
      const closedToPaused = detailOf(
        await move(tx, id, PAUSE, ["mediation", agentA]),
      );
      const reasonRewritten = detailOf(
        await move(tx, id, "closure_reason_code = 'refus_createur'"),
      );
      const commentAdded = detailOf(
        await move(tx, id, "closure_comment = 'Later'"),
      );
      const counterForged = detailOf(await move(tx, id, "reopen_count = 5"));
      const [kept] = await tx<{ reason: string }[]>`
        select closure_reason_code as reason from messaging.conversations where id = ${id}`;
      return {
        openToArchived,
        activeToOpen,
        closedTwice,
        closedToPaused,
        reasonRewritten,
        commentAdded,
        counterForged,
        kept: kept?.reason,
      };
    });
    expect(outcome).toEqual({
      openToArchived: `${PREREQUISITE} conversation_transition_forbidden`,
      activeToOpen: `${PREREQUISITE} conversation_transition_forbidden`,
      closedTwice: `${PREREQUISITE} conversation_reason_frozen`,
      closedToPaused: `${PREREQUISITE} conversation_transition_forbidden`,
      reasonRewritten: `${PREREQUISITE} conversation_reason_frozen`,
      commentAdded: `${PREREQUISITE} conversation_reason_frozen`,
      counterForged: `${PREREQUISITE} conversation_reason_frozen`,
      kept: "hors_sujet",
    });
  });

  it("L4A-T4 keeps the kind, the anchor, the subject and the opening of a conversation", async () => {
    const outcome = await scenario(async (tx) => {
      const { id } = await openIntroductionConversation(tx);
      const other = await newIntroduction(tx);
      const member = await newAccount(tx, "creator");
      const [direct] = rowsOf(await openDirect(tx, member));
      const directId = String(direct?.id);
      return {
        kind: detailOf(
          await move(
            tx,
            id,
            "kind = 'direct', introduction_id = null, direct_account_id = $2, subject = 'abc'",
            [member],
          ),
        ),
        introduction: detailOf(
          await move(tx, id, "introduction_id = $2", [other.id]),
        ),
        opened: detailOf(
          await move(tx, id, "opened_at = now() - interval '1 day'"),
        ),
        subject: detailOf(
          await move(tx, directId, "subject = 'Another subject'"),
        ),
        member: detailOf(
          await move(tx, directId, "direct_account_id = $2", [other.creator]),
        ),
      };
    });
    expect(outcome).toEqual({
      kind: `${PREREQUISITE} conversation_immutable`,
      introduction: `${PREREQUISITE} conversation_immutable`,
      opened: `${PREREQUISITE} conversation_immutable`,
      subject: `${PREREQUISITE} conversation_immutable`,
      member: `${PREREQUISITE} conversation_immutable`,
    });
  });
});

// the rights --------------------------------------------------------------------------------------

const REASON_COLUMNS = [
  "pause_reason_code",
  "paused_by_account_id",
  "pause_comment",
  "closure_reason_code",
  "closed_by_account_id",
  "closure_comment",
  "reopened_by_account_id",
  "reopen_count",
] as const;

describe("L4A-T4 the rights on the conversations (03 I-4, modele §8, 12 RG32)", () => {
  it("L4A-T4 lets a participant read its conversation and its own participant row, never a reason, a comment, an internal author nor who added a participant (42501)", async () => {
    const outcome = await scenario(async (tx) => {
      rowsOf(
        await move(tx, CONVERSATION_IDS.revealed, CLOSE, [
          "signalement_fonde",
          agentA,
        ]),
      );
      const read = async (
        role: "influx_advertiser" | "influx_creator",
        side: "advertiser" | "creator",
        letter: "a" | "b",
      ) =>
        actAsMember(
          tx,
          role,
          { accountId: accountIdOf(side, letter), role: side, aal: "aal1" },
          async () => {
            const conversations = rowsOf(
              await run<{ id: string; state: string; subject: string | null }>(
                tx,
                "select id, state::text as state, subject from messaging.conversations order by id",
              ),
            );
            const participants = rowsOf(
              await run<{ account_id: string; role: string }>(
                tx,
                "select account_id, participant_role::text as role from messaging.conversation_participants",
              ),
            );
            const hidden: Record<string, string> = {};
            for (const column of REASON_COLUMNS) {
              hidden[column] = codeOf(
                await run(tx, `select ${column} from messaging.conversations`),
              );
            }
            hidden.added_by_account_id = codeOf(
              await run(
                tx,
                "select added_by_account_id from messaging.conversation_participants",
              ),
            );
            for (const table of [
              "pause_reasons",
              "closure_reasons",
              "conversation_state_transitions",
            ]) {
              hidden[table] = codeOf(
                await run(tx, `select count(*) from messaging.${table}`),
              );
            }
            return { conversations, participants, hidden };
          },
        );
      return {
        advertiserA: await read("influx_advertiser", "advertiser", "a"),
        creatorB: await read("influx_creator", "creator", "b"),
        creatorA: await read("influx_creator", "creator", "a"),
        advertiserB: await read("influx_advertiser", "advertiser", "b"),
      };
    });
    const hidden = Object.fromEntries(
      [
        ...REASON_COLUMNS,
        "added_by_account_id",
        "pause_reasons",
        "closure_reasons",
        "conversation_state_transitions",
      ].map((key) => [key, INSUFFICIENT_PRIVILEGE]),
    );
    expect(outcome.advertiserA).toEqual({
      conversations: [
        { id: CONVERSATION_IDS.revealed, state: "closed", subject: null },
      ],
      participants: [
        { account_id: accountIdOf("advertiser", "a"), role: "advertiser" },
      ],
      hidden,
    });
    expect(outcome.creatorB.conversations.map((row) => row.id)).toEqual([
      CONVERSATION_IDS.revealed,
    ]);
    expect(outcome.creatorB.participants).toEqual([
      { account_id: accountIdOf("creator", "b"), role: "creator" },
    ]);
    expect(outcome.creatorA.conversations).toEqual([
      {
        id: CONVERSATION_IDS.directCreatorA,
        state: "open",
        subject: "A T2 direct exchange of the data set",
      },
    ]);
    expect(outcome.advertiserB.conversations).toEqual([]);
    expect(outcome.advertiserB.participants).toEqual([]);
    expect(outcome.creatorB.hidden).toEqual(hidden);
  });

  it("L4A-T4 refuses every write of a member on the conversations and the participants (42501)", async () => {
    const outcome = await scenario(async (tx) => {
      const codes: Record<string, string> = {};
      const statements = [
        "insert into messaging.conversations (kind, direct_account_id, subject) values ('direct', $1, 'A subject')",
        "update messaging.conversations set state = 'closed'",
        "delete from messaging.conversations",
        "insert into messaging.conversation_participants (conversation_id, account_id, participant_role) " +
          `values ('${CONVERSATION_IDS.revealed}', $1, 'creator')`,
        "update messaging.conversation_participants set left_at = now()",
        "delete from messaging.conversation_participants",
      ];
      for (const [role, side] of [
        ["influx_advertiser", "advertiser"],
        ["influx_creator", "creator"],
      ] as const) {
        const account = accountIdOf(side, "a");
        for (const [index, statement] of statements.entries()) {
          codes[`${role} ${index}`] = await actAsMember(
            tx,
            role,
            { accountId: account, role: side, aal: "aal1" },
            async () =>
              codeOf(
                await run(
                  tx,
                  statement,
                  statement.includes("$1") ? [account] : [],
                ),
              ),
          );
        }
      }
      return codes;
    });
    expect(Object.keys(outcome)).toHaveLength(12);
    expect(new Set(Object.values(outcome))).toEqual(
      new Set([INSUFFICIENT_PRIVILEGE]),
    );
  });

  // L4G line 01 (0435, X1): the reads of 0404 §7.2 on the conversations and the participants are
  // revoked; the pause and closure lists stay, the list and the frame come with the doors of line 02
  it("L4A-T4 lets an agent and an admin read the pause and closure lists in aal2 only, never a conversation, its participants, its subject nor the transitions (X1 of 0435), and write nothing", async () => {
    const outcome = await scenario(async (tx) => {
      const result: Record<string, unknown> = {};
      for (const [role, side, account] of [
        ["influx_agent", "agent", agentA],
        ["influx_admin", "admin", adminA],
      ] as const) {
        for (const aal of ["aal1", "aal2"] as const) {
          result[`${role} ${aal}`] = await actAsInternal(
            tx,
            role,
            { accountId: account, role: side, aal },
            async () => {
              const seen: Record<string, string | number> = {};
              for (const table of [
                "conversations",
                "conversation_participants",
                "pause_reasons",
                "closure_reasons",
              ]) {
                const read = await run<{ count: number }>(
                  tx,
                  `select count(*)::int as count from messaging.${table}`,
                );
                seen[table] =
                  read.outcome === "rows"
                    ? (read.rows[0]?.count ?? 0) > 0
                      ? 1
                      : 0
                    : read.code;
              }
              seen.reasons = codeOf(
                await run(
                  tx,
                  `select ${REASON_COLUMNS.join(", ")} from messaging.conversations`,
                ),
              );
              seen.subject = codeOf(
                await run(tx, "select subject from messaging.conversations"),
              );
              seen.transitions = codeOf(
                await run(
                  tx,
                  "select count(*) from messaging.conversation_state_transitions",
                ),
              );
              seen.update = codeOf(
                await run(
                  tx,
                  "update messaging.conversations set state = 'closed'",
                ),
              );
              seen.insert = codeOf(
                await run(
                  tx,
                  "insert into messaging.conversation_participants (conversation_id, account_id, participant_role) " +
                    `values ('${CONVERSATION_IDS.revealed}', $1, 'agent')`,
                  [account],
                ),
              );
              seen.delete = codeOf(
                await run(
                  tx,
                  "delete from messaging.conversation_participants",
                ),
              );
              return seen;
            },
          );
        }
      }
      return result;
    });
    const denied = {
      subject: INSUFFICIENT_PRIVILEGE,
      transitions: INSUFFICIENT_PRIVILEGE,
      update: INSUFFICIENT_PRIVILEGE,
      insert: INSUFFICIENT_PRIVILEGE,
      delete: INSUFFICIENT_PRIVILEGE,
    };
    for (const role of ["influx_agent", "influx_admin"]) {
      expect(outcome[`${role} aal1`]).toEqual({
        conversations: INSUFFICIENT_PRIVILEGE,
        conversation_participants: INSUFFICIENT_PRIVILEGE,
        pause_reasons: 0,
        closure_reasons: 0,
        reasons: INSUFFICIENT_PRIVILEGE,
        ...denied,
      });
      expect(outcome[`${role} aal2`]).toEqual({
        conversations: INSUFFICIENT_PRIVILEGE,
        conversation_participants: INSUFFICIENT_PRIVILEGE,
        pause_reasons: 1,
        closure_reasons: 1,
        reasons: INSUFFICIENT_PRIVILEGE,
        ...denied,
      });
    }
  });

  // EC-L4A-05-7: since 0405, influx_intro_owner also reads what its message triggers read (the state,
  // the participants, the transitions) and moves open -> active; never a subject, a reason, a list, a
  // departure nor a deletion
  it("L4A-T4 gives influx_intro_owner the birth, and since 0405 the reads of its message triggers and open -> active: no subject, reason, departure nor delete", async () => {
    const outcome = await scenario(async (tx) => {
      const { id } = await openIntroductionConversation(tx);
      const statements: Record<string, string> = {
        readState: "select state from messaging.conversations",
        readSubject: "select subject from messaging.conversations",
        readParticipants:
          "select account_id from messaging.conversation_participants",
        update: `update messaging.conversations set state = 'active' where id = '${id}'`,
        delete: `delete from messaging.conversations where id = '${id}'`,
        leave: "update messaging.conversation_participants set left_at = now()",
        removeParticipant: "delete from messaging.conversation_participants",
        // since 0437 (EC-L4G-03-5) the owner reads the codes and flags of a list in an internal
        // session, for the trigger of the transitions; never its wordings
        lists: "select label_key from messaging.closure_reasons",
        transitions:
          "select count(*) from messaging.conversation_state_transitions",
      };
      const codes: Record<string, string> = {};
      for (const [name, statement] of Object.entries(statements)) {
        codes[name] = codeOf(await asIntroOwner(tx, statement));
      }
      codes.readKind = codeOf(
        await asIntroOwner(
          tx,
          "select id, kind, direct_account_id from messaging.conversations",
        ),
      );
      return codes;
    });
    expect(outcome).toEqual({
      readState: "ok",
      readSubject: INSUFFICIENT_PRIVILEGE,
      readParticipants: "ok",
      update: "ok",
      delete: INSUFFICIENT_PRIVILEGE,
      leave: INSUFFICIENT_PRIVILEGE,
      removeParticipant: INSUFFICIENT_PRIVILEGE,
      lists: INSUFFICIENT_PRIVILEGE,
      transitions: "ok",
      readKind: "ok",
    });
  });
});

// the catalogue -----------------------------------------------------------------------------------

describe("L4A-T4 the catalogue of 0404 (modele §2, §8; 18 T16)", () => {
  it("L4A-T4 registers the eight conversation.* codes of the cycle and the two of the log (0438) with their severities", async () => {
    const rows = await scenario(
      (tx) => tx<{ entry: string }[]>`
        select code || ':' || domain || ':' || subject_type || ':' || severity || ':' || export_class
                 as entry
          from audit.event_types where code like 'conversation.%' order by code`,
    );
    expect(rows.map((row) => row.entry)).toEqual([
      "conversation.agent_joined:messaging:conversation:sensitive:exported",
      "conversation.agent_left:messaging:conversation:sensitive:exported",
      "conversation.archived:messaging:conversation:info:exported",
      "conversation.closed:messaging:conversation:sensitive:exported",
      // 0447 (L4J line 02, l4j/modele.md §3): the opening and the take of a direct exchange
      "conversation.direct_opened:messaging:conversation:info:exported",
      "conversation.direct_taken:messaging:conversation:sensitive:exported",
      "conversation.opened:messaging:conversation:info:exported",
      "conversation.paused:messaging:conversation:info:exported",
      // 0438 (L4G line 04, T5.7, 15 RG23): reading the log and the X4 ranking, on the reader
      "conversation.read_log_read:messaging:account:sensitive:exported",
      "conversation.read_ranking_read:messaging:account:sensitive:exported",
      "conversation.reopened:messaging:conversation:sensitive:exported",
      "conversation.resumed:messaging:conversation:info:exported",
      // 0440 (L4H line 03, 12 RG87): the common writing of a thread closed by a block, without who nor why
      "conversation.write_closed_by_block:messaging:conversation:sensitive:exported",
    ]);
  });

  it("L4A-T4 has no last_message_at, three invoker triggers executed by nobody, RLS forced on the five tables, and keeps T16 on 0404", async () => {
    const outcome = await scenario(async (tx) => {
      const columns = await tx<{ name: string }[]>`
        select attname as name from pg_catalog.pg_attribute
         where attrelid = 'messaging.conversations'::regclass and attnum > 0 and not attisdropped
           and attname like '%message%'`;
      const functions = await tx<
        { name: string; definer: boolean; executors: number }[]
      >`
        select p.oid::regprocedure::text as name, p.prosecdef as definer,
               (select count(*)::int from pg_catalog.aclexplode(
                  coalesce(p.proacl, pg_catalog.acldefault('f', p.proowner))) a
                 where a.privilege_type = 'EXECUTE' and a.grantee <> p.proowner) as executors
          from pg_catalog.pg_proc p
         where p.pronamespace = 'messaging'::regnamespace
           -- the functions of 0404 (0405 adds its own, held by t19-private-channels)
           and p.proname in ('assert_conversation_transition', 'guard_conversation_write',
                             'guard_participant_write')
         order by 1`;
      const tables = await tx<{ name: string; forced: boolean }[]>`
        select relname as name, relrowsecurity and relforcerowsecurity as forced
          from pg_catalog.pg_class
         where relnamespace = 'messaging'::regnamespace and relkind = 'r'
           and relname in ('closure_reasons', 'conversation_participants',
                           'conversation_state_transitions', 'conversations', 'pause_reasons')
         order by 1`;
      return { columns, functions, tables };
    });
    expect(outcome.columns).toEqual([]);
    expect(outcome.functions).toEqual(
      [
        "messaging.assert_conversation_transition()",
        "messaging.guard_conversation_write()",
        "messaging.guard_participant_write()",
      ].map((name) => ({ name, definer: false, executors: 0 })),
    );
    expect(outcome.tables).toEqual(
      [
        "closure_reasons",
        "conversation_participants",
        "conversation_state_transitions",
        "conversations",
        "pause_reasons",
      ].map((name) => ({ name, forced: true })),
    );
    expect(scanSqlForCommission(MIGRATION)).toEqual([]);
  });
});
