// L4A line 06 — the e-mails of an introduction, their journal and their queueing, 0406
// (jalons/l4a/06.md; jalons/l4a/modele.md §10, §12; 04 §5.6, §10.4; 13 RG78 to RG81, RG92, RG111;
// 05 RG73, RG74, RG76).
//   L4A-T6  matching.introduction_emails: no member right (42501), agents and admins read it in aal2
//           only, nobody writes it but the helper; matching.queue_introduction_email() is a definer of
//           influx_intro_owner executed by nobody; it writes the journal line and the queue line
//           together, the side, the event type and the language read, never received; the payload
//           carries neither address, name, text nor reason; a replay of the key is refused; both
//           lines or none; the description of a send is append-only, its status moves forward; the
//           indexes of 04 §10.4; the worker renders none of these codes before L4D; TM11.
// Each case runs in a rolled-back transaction of the local superuser, which writes the fixtures
// outside any door (the doors come with 0407 to 0410) and plays the doors as influx_intro_owner.
import {
  accountIdOf,
  CAMPAIGN_IDS,
  inRolledBackTransaction,
  INTRODUCTION_EMAIL_ID,
  OUTBOX_EVENT_ID,
} from "@influx/test-kit/db";
import { randomInt, randomUUID } from "node:crypto";
import type postgres from "postgres";
import { beforeAll, describe, expect, it } from "vitest";
import { WORKER_RENDERED_EMAILS } from "../src/domains/leads/connectors/brevo/index.ts";
import { matchingColumns } from "../src/db/schema/introspection.ts";
import {
  actAsInternal,
  actAsMember,
  localSuperuser,
  testDataSet,
} from "./support.ts";

type Tx = postgres.TransactionSql;
type Row = Record<string, unknown>;
type Parameter = postgres.ParameterOrJSON<never> | null | undefined;

const CHECK_VIOLATION = "23514";
const UNIQUE_VIOLATION = "23505";
const INSUFFICIENT_PRIVILEGE = "42501";
const NOT_IN_PREREQUISITE_STATE = "55000";
const NO_DATA_FOUND = "P0002";
const NULL_NOT_ALLOWED = "22004";

const agentA = accountIdOf("agent", "a");
const adminA = accountIdOf("admin", "a");

const KINDS = [
  "invitation",
  "reminder",
  "reveal_confirmation",
  "decline_neutral",
  "expiry_neutral",
  "rejection_motivated",
  "agent_instruction",
] as const;
type Kind = (typeof KINDS)[number];

const EVENT_TYPE_OF: Record<Kind, string> = {
  invitation: "introduction.approved",
  reminder: "introduction.reminder_sent",
  reveal_confirmation: "introduction.identity_revealed",
  decline_neutral: "introduction.party_declined",
  expiry_neutral: "introduction.expired",
  rejection_motivated: "introduction.rejected",
  agent_instruction: "introduction.identity_revealed",
};

const HELPER =
  "select matching.queue_introduction_email($1, $2::matching.introduction_email_kind, $3, $4, " +
  "$5::smallint) as id";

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

function nextReference(): string {
  sequence += 1;
  return `MER-2097-${String(sequence % 1000000).padStart(6, "0")}`;
}

type Person = { id: string; email: string; name: string };

async function newAccount(
  tx: Tx,
  role: "creator" | "advertiser",
  language: "fr" | "en",
): Promise<Person> {
  const id = randomUUID();
  const email = `l4a-t6-${id}@example.test`;
  const name = `L4A T6 Person ${id.slice(0, 8)}`;
  await tx`
    insert into identity.accounts
      (id, auth_user_id, email, email_verified_at, country_code, preferred_language, display_name,
       is_adult_attested, adult_attested_at, declared_status)
    values (${id}, ${randomUUID()}, ${email}, now(), 'FR', ${language}, ${name}, true, now(),
            ${role === "creator" ? "individual" : "business"})`;
  await tx`insert into identity.account_roles (account_id, role) values (${id}, ${role})`;
  return { id, email, name };
}

type Case = {
  introduction: string;
  advertiser: Person;
  creator: Person;
  reason: string;
};

/** An INFLUXX proposal of agent A, born approved; revealed when asked, as reveal_identity() will. */
async function newIntroduction(tx: Tx, reveal: boolean): Promise<Case> {
  const advertiser = await newAccount(tx, "advertiser", "en");
  const creator = await newAccount(tx, "creator", "fr");
  const reason = `A written reason of the agent ${randomUUID()}`;
  const [row] = await tx<{ id: string }[]>`
    insert into matching.introductions
      (reference, origin, origin_reason, advertiser_account_id, creator_account_id, campaign_id,
       owner_agent_id, advertiser_country_at_intro, creator_country_at_intro, status, sla_due_at)
    values (${nextReference()}, 'influx_proposal', ${reason}, ${advertiser.id}, ${creator.id},
            ${CAMPAIGN_IDS.a}, ${agentA}, 'FR', 'FR', 'approved', null)
    returning id`;
  const introduction = String(row?.id);
  if (reveal) {
    await tx`
      update matching.introductions
         set advertiser_accepted_at = now(), advertiser_terms_version_id = v.id,
             creator_accepted_at = now(), creator_terms_version_id = v.id,
             identity_revealed_at = now()
        from (select id from identity.terms_versions
               where effective_to is null and effective_from <= now()
               order by effective_from desc limit 1) v
       where matching.introductions.id = ${introduction}`;
  }
  return { introduction, advertiser, creator, reason };
}

/** The helper, played by a door of influx_intro_owner. */
async function queue(
  tx: Tx,
  introduction: string,
  kind: string,
  recipient: string,
  stage: number | null = null,
  event: string | null = randomUUID(),
): Promise<Outcome<{ id: string }>> {
  await tx.unsafe("set local role influx_intro_owner");
  const outcome = await run<{ id: string }>(tx, HELPER, [
    introduction,
    kind,
    recipient,
    event,
    stage,
  ]);
  await tx.unsafe("reset role");
  return outcome;
}

async function linesOf(
  tx: Tx,
  introduction: string,
): Promise<{ journal: number; queue: number }> {
  const [row] = await tx<{ journal: number; queue: number }[]>`
    select (select count(*)::int from matching.introduction_emails
             where introduction_id = ${introduction}) as journal,
           (select count(*)::int from leads.outbox_events
             where idempotency_key like ${`introduction.email:${introduction}:%`}) as queue`;
  return { journal: Number(row?.journal), queue: Number(row?.queue) };
}

function memberContext(role: "influx_advertiser" | "influx_creator") {
  return role === "influx_advertiser"
    ? {
        accountId: accountIdOf("advertiser", "a"),
        role: "advertiser" as const,
        aal: "aal1" as const,
      }
    : {
        accountId: accountIdOf("creator", "b"),
        role: "creator" as const,
        aal: "aal1" as const,
      };
}

function internalContext(
  role: "influx_agent" | "influx_admin",
  aal: "aal1" | "aal2",
) {
  return {
    accountId: role === "influx_agent" ? agentA : adminA,
    role: role === "influx_agent" ? ("agent" as const) : ("admin" as const),
    aal,
  };
}

const JOURNAL_STATEMENTS = [
  "select id from matching.introduction_emails",
  "insert into matching.introduction_emails (introduction_id) values (gen_random_uuid())",
  "update matching.introduction_emails set status = status",
  "delete from matching.introduction_emails",
];

// the cases ---------------------------------------------------------------------------------------

describe("L4A-T6 the rights of the journal and of the helper (T2; modele §3, §10, §12 avis 8)", () => {
  it("L4A-T6 forces RLS with the restrictive member policy; a member neither reads nor writes the journal (42501), an agent and an admin read it in aal2 only and write nothing", async () => {
    const outcome = await scenario(async (tx) => {
      const [table] = await tx<{ ok: boolean }[]>`
        select c.relrowsecurity and c.relforcerowsecurity
               and exists (select 1 from pg_catalog.pg_policy p
                            where p.polrelid = c.oid and not p.polpermissive
                              and p.polname = 'introduction_emails_no_member_access'
                              and pg_catalog.pg_get_expr(p.polqual, p.polrelid) = 'false') as ok
          from pg_catalog.pg_class c
         where c.oid = 'matching.introduction_emails'::regclass`;
      const codes: Record<string, string> = {};
      for (const role of ["influx_advertiser", "influx_creator"] as const) {
        for (const [index, statement] of JOURNAL_STATEMENTS.entries()) {
          codes[`${role} ${index}`] = await actAsMember(
            tx,
            role,
            memberContext(role),
            async () => codeOf(await run(tx, statement)),
          );
        }
      }
      const reads: Record<string, number> = {};
      for (const role of ["influx_agent", "influx_admin"] as const) {
        for (const aal of ["aal1", "aal2"] as const) {
          reads[`${role} ${aal}`] = await actAsInternal(
            tx,
            role,
            internalContext(role, aal),
            async () =>
              rowsOf(
                await run(
                  tx,
                  "select id from matching.introduction_emails where id = $1",
                  [INTRODUCTION_EMAIL_ID],
                ),
              ).length,
          );
        }
        for (const [index, statement] of JOURNAL_STATEMENTS.slice(
          1,
        ).entries()) {
          codes[`${role} ${index + 1}`] = await actAsInternal(
            tx,
            role,
            internalContext(role, "aal2"),
            async () => codeOf(await run(tx, statement)),
          );
        }
      }
      return { table: table?.ok, codes, reads };
    });
    expect(outcome.table).toBe(true);
    expect(Object.keys(outcome.codes)).toHaveLength(14);
    expect(
      Object.entries(outcome.codes).filter(
        ([, code]) => code !== INSUFFICIENT_PRIVILEGE,
      ),
    ).toEqual([]);
    expect(outcome.reads).toEqual({
      "influx_agent aal1": 0,
      "influx_agent aal2": 1,
      "influx_admin aal1": 0,
      "influx_admin aal2": 1,
    });
  });

  it("L4A-T6 makes the helper a SECURITY DEFINER of influx_intro_owner with an empty search_path, executed by nobody: a member, an agent, an admin, influx_app and the worker are refused (42501)", async () => {
    const outcome = await scenario(async (tx) => {
      const [helper] = await tx<Row[]>`
        select pg_catalog.pg_get_userbyid(p.proowner) as owner, p.prosecdef as definer,
               p.proconfig as config,
               exists (select 1 from pg_catalog.aclexplode(
                         coalesce(p.proacl, pg_catalog.acldefault('f', p.proowner))) a
                        where a.privilege_type = 'EXECUTE' and a.grantee <> p.proowner
                          -- 0411 (L4A-11): the erasure of E-5 queues the neutral expiry, nominatively
                          and a.grantee <> 'influx_privacy_definer'::regrole) as executable
          from pg_catalog.pg_proc p
         where p.oid = 'matching.queue_introduction_email(uuid, matching.introduction_email_kind, uuid, uuid, smallint)'::regprocedure`;
      const { introduction, advertiser } = await newIntroduction(tx, true);
      const parameters = [
        introduction,
        "reveal_confirmation",
        advertiser.id,
        randomUUID(),
        null,
      ];
      const codes: Record<string, string> = {};
      for (const role of ["influx_advertiser", "influx_creator"] as const) {
        codes[role] = await actAsMember(
          tx,
          role,
          memberContext(role),
          async () => codeOf(await run(tx, HELPER, parameters)),
        );
      }
      for (const role of ["influx_agent", "influx_admin"] as const) {
        codes[role] = await actAsInternal(
          tx,
          role,
          internalContext(role, "aal2"),
          async () => codeOf(await run(tx, HELPER, parameters)),
        );
      }
      for (const role of [
        "influx_app",
        "influx_worker",
        "influx_leads_definer",
      ]) {
        await tx.unsafe(`set local role ${role}`);
        codes[role] = codeOf(await run(tx, HELPER, parameters));
        await tx.unsafe("reset role");
      }
      return { helper, codes, lines: await linesOf(tx, introduction) };
    });
    expect(outcome.helper).toEqual({
      owner: "influx_intro_owner",
      definer: true,
      config: ['search_path=""'],
      executable: false,
    });
    expect(outcome.codes).toEqual({
      influx_advertiser: INSUFFICIENT_PRIVILEGE,
      influx_creator: INSUFFICIENT_PRIVILEGE,
      influx_agent: INSUFFICIENT_PRIVILEGE,
      influx_admin: INSUFFICIENT_PRIVILEGE,
      influx_app: INSUFFICIENT_PRIVILEGE,
      influx_worker: INSUFFICIENT_PRIVILEGE,
      influx_leads_definer: INSUFFICIENT_PRIVILEGE,
    });
    expect(outcome.lines).toEqual({ journal: 0, queue: 0 });
  });

  it("L4A-T6 keeps influx_intro_owner to its own queue lines: another destination or event type, or a key of another shape, is refused (42501); it reads no other line of the queue", async () => {
    const outcome = await scenario(async (tx) => {
      const insert =
        "insert into leads.outbox_events (event_id, event_type, destination, subject_key, " +
        "priority, payload, idempotency_key) values (gen_random_uuid(), $1, $2, $3, 100, " +
        "'{}'::jsonb, $4)";
      const subject = `account:${accountIdOf("advertiser", "a")}`;
      const [other] = await tx<{ id: string }[]>`
        select id::text from leads.outbox_events where event_id = ${OUTBOX_EVENT_ID}`;
      await tx.unsafe("set local role influx_intro_owner");
      const result = {
        contact: codeOf(
          await run(tx, insert, [
            "introduction.approved",
            "brevo_contact",
            subject,
            `introduction.email:${randomUUID()}:invitation:x`,
          ]),
        ),
        foreignType: codeOf(
          await run(tx, insert, [
            "campaign.decision",
            "brevo_transactional",
            subject,
            `introduction.email:${randomUUID()}:invitation:x`,
          ]),
        ),
        foreignKey: codeOf(
          await run(tx, insert, [
            "introduction.approved",
            "brevo_transactional",
            subject,
            `campaign.decision:${randomUUID()}`,
          ]),
        ),
        otherLines: rowsOf(
          await run(
            tx,
            "select id from leads.outbox_events where id = $1::bigint",
            [String(other?.id)],
          ),
        ).length,
        journalRead: codeOf(
          await run(tx, "select id from matching.introduction_emails"),
        ),
      };
      await tx.unsafe("reset role");
      return result;
    });
    expect(outcome).toEqual({
      contact: INSUFFICIENT_PRIVILEGE,
      foreignType: INSUFFICIENT_PRIVILEGE,
      foreignKey: INSUFFICIENT_PRIVILEGE,
      otherLines: 0,
      journalRead: INSUFFICIENT_PRIVILEGE,
    });
  });
});

describe("L4A-T6 the helper writes the journal line and the queue line together (modele §10; 05 RG73, RG74, RG76)", () => {
  it("L4A-T6 writes a queued journal line and its pending queue line to brevo_transactional: the side, the event type and the recipient's language read, the key of modele §10, the payload of five identifiers and codes", async () => {
    const outcome = await scenario(async (tx) => {
      const { introduction, advertiser, creator } = await newIntroduction(
        tx,
        true,
      );
      const event = randomUUID();
      const results: Row[] = [];
      for (const recipient of [advertiser, creator]) {
        const [line] = rowsOf(
          await queue(
            tx,
            introduction,
            "reveal_confirmation",
            recipient.id,
            null,
            event,
          ),
        );
        const [row] = await tx<Row[]>`
          select e.recipient_account_id = ${recipient.id} as recipient, e.recipient_side as side,
                 e.email_kind::text as kind, e.reminder_stage as stage, e.locale, e.status::text,
                 e.provider, e.provider_message_id as message, e.sent_at, e.failed_at,
                 o.event_id = ${event} as event, o.event_type, o.destination::text,
                 o.subject_key = ${`account:${recipient.id}`} as subject, o.priority,
                 o.status::text as queue_status, o.attempts, o.dry_run,
                 o.idempotency_key = ${`introduction.email:${introduction}:reveal_confirmation:${recipient.id}`} as key,
                 o.payload = jsonb_build_object('event_id', ${event}::uuid,
                                                'introduction_id', ${introduction}::uuid,
                                                'account_id', ${recipient.id}::uuid,
                                                'email_code', 'introduction.reveal_confirmation',
                                                'locale', e.locale) as payload
            from matching.introduction_emails e
            join leads.outbox_events o on o.id = e.outbox_event_id
           where e.id = ${String(line?.id)}`;
        results.push(row ?? {});
      }
      return { results, lines: await linesOf(tx, introduction) };
    });
    const common = {
      recipient: true,
      kind: "reveal_confirmation",
      stage: null,
      status: "queued",
      provider: "brevo",
      message: null,
      sent_at: null,
      failed_at: null,
      event: true,
      event_type: "introduction.identity_revealed",
      destination: "brevo_transactional",
      subject: true,
      priority: 100,
      queue_status: "pending",
      attempts: 0,
      dry_run: false,
      key: true,
      payload: true,
    };
    expect(outcome.results).toEqual([
      { ...common, side: "advertiser", locale: "en" },
      { ...common, side: "creator", locale: "fr" },
    ]);
    expect(outcome.lines).toEqual({ journal: 2, queue: 2 });
  });

  it("L4A-T6 puts neither address, nor name, nor text, nor reason in a payload or a journal line, whatever the kind (05 RG74, 13 RG112)", async () => {
    const outcome = await scenario(async (tx) => {
      const c = await newIntroduction(tx, true);
      const sends: [string, Person | string, number | null][] = [
        ["invitation", c.creator, null],
        ["reminder", c.advertiser, 3],
        ["reveal_confirmation", c.creator, null],
        ["decline_neutral", c.advertiser, null],
        ["expiry_neutral", c.creator, null],
        ["rejection_motivated", c.advertiser, null],
        ["agent_instruction", agentA, null],
      ];
      for (const [kind, recipient, stage] of sends) {
        rowsOf(
          await queue(
            tx,
            c.introduction,
            kind,
            typeof recipient === "string" ? recipient : recipient.id,
            stage,
          ),
        );
      }
      const rows = await tx<{ payload: Row; text: string; journal: string }[]>`
        select o.payload, o.payload::text as text, row_to_json(e)::text as journal
          from matching.introduction_emails e
          join leads.outbox_events o on o.id = e.outbox_event_id
         where e.introduction_id = ${c.introduction}`;
      const forbidden = [
        "@",
        c.advertiser.email,
        c.creator.email,
        c.advertiser.name,
        c.creator.name,
        c.reason,
        "example.test",
      ];
      return {
        count: rows.length,
        keys: [
          ...new Set(
            rows.map((row) => Object.keys(row.payload).sort().join(",")),
          ),
        ],
        leaks: rows.flatMap((row) =>
          forbidden.filter(
            (value) => row.text.includes(value) || row.journal.includes(value),
          ),
        ),
      };
    });
    expect(outcome.count).toBe(7);
    expect(outcome.keys).toEqual([
      "account_id,email_code,event_id,introduction_id,locale",
    ]);
    expect(outcome.leaks).toEqual([]);
  });

  it("L4A-T6 derives the event type and the e-mail code from the kind; the instruction goes to the owner agent as side agent; a reminder carries its stage in the key", async () => {
    const outcome = await scenario(async (tx) => {
      const c = await newIntroduction(tx, true);
      const result: Record<string, Row> = {};
      for (const kind of KINDS) {
        const recipient = kind === "agent_instruction" ? agentA : c.creator.id;
        const [line] = rowsOf(
          await queue(
            tx,
            c.introduction,
            kind,
            recipient,
            kind === "reminder" ? 6 : null,
          ),
        );
        const [row] = await tx<Row[]>`
          select o.event_type, o.payload ->> 'email_code' as code, e.recipient_side as side,
                 e.reminder_stage as stage,
                 o.idempotency_key = ${`introduction.email:${c.introduction}:${kind}:${recipient}`}
                   || case when ${kind} = 'reminder' then ':6' else '' end as key
            from matching.introduction_emails e
            join leads.outbox_events o on o.id = e.outbox_event_id
           where e.id = ${String(line?.id)}`;
        result[kind] = row ?? {};
      }
      return result;
    });
    expect(outcome).toEqual(
      Object.fromEntries(
        KINDS.map((kind) => [
          kind,
          {
            event_type: EVENT_TYPE_OF[kind],
            code: `introduction.${kind}`,
            side: kind === "agent_instruction" ? "agent" : "creator",
            stage: kind === "reminder" ? 6 : null,
            key: true,
          },
        ]),
      ),
    );
  });

  it("L4A-T6 refuses a replay of the same key (23505) and writes no second line in either table; another stage of a reminder is another key", async () => {
    const outcome = await scenario(async (tx) => {
      const c = await newIntroduction(tx, false);
      const first = codeOf(
        await queue(tx, c.introduction, "invitation", c.creator.id),
      );
      const replay = detailOf(
        await queue(tx, c.introduction, "invitation", c.creator.id),
      );
      const afterReplay = await linesOf(tx, c.introduction);
      const stage3 = codeOf(
        await queue(tx, c.introduction, "reminder", c.creator.id, 3),
      );
      const stage6 = codeOf(
        await queue(tx, c.introduction, "reminder", c.creator.id, 6),
      );
      const stage3Again = codeOf(
        await queue(tx, c.introduction, "reminder", c.creator.id, 3),
      );
      return {
        first,
        replay: replay.split(" ")[0],
        afterReplay,
        stage3,
        stage6,
        stage3Again,
        end: await linesOf(tx, c.introduction),
      };
    });
    expect(outcome).toEqual({
      first: "ok",
      replay: UNIQUE_VIOLATION,
      afterReplay: { journal: 1, queue: 1 },
      stage3: "ok",
      stage6: "ok",
      stage3Again: UNIQUE_VIOLATION,
      end: { journal: 3, queue: 3 },
    });
  });

  it("L4A-T6 writes both lines or none: a journal line refused after its queue line leaves no queue line, a caller that fails after the helper leaves neither, and a second reveal confirmation is refused by its index", async () => {
    const outcome = await scenario(async (tx) => {
      const c = await newIntroduction(tx, true);
      // the queue line is written first; the journal refuses the stage (23514): nothing stays
      const badStage = codeOf(
        await queue(tx, c.introduction, "reminder", c.creator.id, 4),
      );
      const noStage = codeOf(
        await queue(tx, c.introduction, "reminder", c.creator.id, null),
      );
      const stageOnInvitation = codeOf(
        await queue(tx, c.introduction, "invitation", c.creator.id, 3),
      );
      const afterRefusals = await linesOf(tx, c.introduction);
      // the caller fails after the helper, in the same transaction: both lines go
      await tx.unsafe("set local role influx_intro_owner");
      const callerFails = codeOf(
        await run(
          tx,
          "do $$ begin perform matching.queue_introduction_email(" +
            `'${c.introduction}', 'invitation', '${c.advertiser.id}', gen_random_uuid()); ` +
            "raise exception 'the door fails' using errcode = 'P0001'; end $$",
        ),
      );
      await tx.unsafe("reset role");
      const afterCaller = await linesOf(tx, c.introduction);
      // a second reveal confirmation to the same recipient, outside the helper: the index refuses it
      rowsOf(
        await queue(tx, c.introduction, "reveal_confirmation", c.creator.id),
      );
      const secondReveal = codeOf(
        await run(
          tx,
          "insert into matching.introduction_emails (introduction_id, recipient_account_id, " +
            "recipient_side, email_kind, locale, outbox_event_id) select introduction_id, " +
            "recipient_account_id, recipient_side, email_kind, locale, outbox_event_id " +
            "from matching.introduction_emails where introduction_id = $1",
          [c.introduction],
        ),
      );
      return {
        badStage,
        noStage,
        stageOnInvitation,
        afterRefusals,
        callerFails,
        afterCaller,
        secondReveal,
      };
    });
    expect(outcome).toEqual({
      badStage: CHECK_VIOLATION,
      noStage: CHECK_VIOLATION,
      stageOnInvitation: CHECK_VIOLATION,
      afterRefusals: { journal: 0, queue: 0 },
      callerFails: "P0001",
      afterCaller: { journal: 0, queue: 0 },
      secondReveal: UNIQUE_VIOLATION,
    });
  });

  it("L4A-T6 refuses a recipient who is not of the introduction, an instruction to a party or an invitation to the agent (23514), a reveal confirmation or an instruction before the reveal (55000), an unknown introduction (P0002) and a missing event (22004); nothing is written", async () => {
    const outcome = await scenario(async (tx) => {
      const approved = await newIntroduction(tx, false);
      const revealed = await newIntroduction(tx, true);
      const stranger = await newAccount(tx, "creator", "fr");
      const result = {
        stranger: detailOf(
          await queue(tx, revealed.introduction, "invitation", stranger.id),
        ),
        instructionToParty: detailOf(
          await queue(
            tx,
            revealed.introduction,
            "agent_instruction",
            revealed.advertiser.id,
          ),
        ),
        invitationToAgent: detailOf(
          await queue(tx, revealed.introduction, "invitation", agentA),
        ),
        otherAgent: detailOf(
          await queue(tx, revealed.introduction, "agent_instruction", adminA),
        ),
        revealBefore: detailOf(
          await queue(
            tx,
            approved.introduction,
            "reveal_confirmation",
            approved.creator.id,
          ),
        ),
        instructionBefore: detailOf(
          await queue(tx, approved.introduction, "agent_instruction", agentA),
        ),
        unknown: detailOf(
          await queue(tx, randomUUID(), "invitation", approved.creator.id),
        ),
        noEvent: detailOf(
          await queue(
            tx,
            approved.introduction,
            "invitation",
            approved.creator.id,
            null,
            null,
          ),
        ),
      };
      return {
        result,
        lines: [
          await linesOf(tx, approved.introduction),
          await linesOf(tx, revealed.introduction),
        ],
      };
    });
    expect(outcome.result).toEqual({
      stranger: `${CHECK_VIOLATION} introduction_email_recipient`,
      instructionToParty: `${CHECK_VIOLATION} introduction_email_recipient`,
      invitationToAgent: `${CHECK_VIOLATION} introduction_email_recipient`,
      otherAgent: `${CHECK_VIOLATION} introduction_email_recipient`,
      revealBefore: `${NOT_IN_PREREQUISITE_STATE} introduction_not_revealed`,
      instructionBefore: `${NOT_IN_PREREQUISITE_STATE} introduction_not_revealed`,
      unknown: `${NO_DATA_FOUND} introduction_not_found`,
      noEvent: `${NULL_NOT_ALLOWED} introduction_email_arguments`,
    });
    expect(outcome.lines).toEqual([
      { journal: 0, queue: 0 },
      { journal: 0, queue: 0 },
    ]);
  });
});

describe("L4A-T6 the journal itself (04 §5.6, §10.4; 13 RG79, RG80)", () => {
  it("L4A-T6 keeps the description of a send append-only and moves its status forward only, the instants set by the base; a sent line needs its message id, a failed one its cause, and a message id is unique", async () => {
    const outcome = await scenario(async (tx) => {
      const c = await newIntroduction(tx, true);
      const [first] = rowsOf(
        await queue(tx, c.introduction, "reveal_confirmation", c.creator.id),
      );
      const [second] = rowsOf(
        await queue(tx, c.introduction, "reveal_confirmation", c.advertiser.id),
      );
      const id = String(first?.id);
      const update = (set: string) =>
        run(
          tx,
          `update matching.introduction_emails set ${set} where id = $1`,
          [id],
        );
      const result = {
        recipient: detailOf(
          await update(`recipient_account_id = '${c.advertiser.id}'`),
        ),
        locale: detailOf(await update("locale = 'en'")),
        skipToDelivered: detailOf(
          await update("status = 'delivered', provider_message_id = 't6-a'"),
        ),
        datesAlone: detailOf(await update("sent_at = now()")),
        sentWithoutId: codeOf(await update("status = 'sent'")),
        sent: codeOf(
          await update("status = 'sent', provider_message_id = 't6-a'"),
        ),
        rewriteId: detailOf(await update("provider_message_id = 't6-b'")),
        delivered: codeOf(await update("status = 'delivered'")),
        back: detailOf(await update("status = 'sent'")),
        sameId: codeOf(
          await run(
            tx,
            "update matching.introduction_emails set status = 'sent', provider_message_id = 't6-a' " +
              "where id = $1",
            [String(second?.id)],
          ),
        ),
        failedWithoutCause: codeOf(
          await run(
            tx,
            "update matching.introduction_emails set status = 'failed' where id = $1",
            [String(second?.id)],
          ),
        ),
        failed: codeOf(
          await run(
            tx,
            "update matching.introduction_emails set status = 'failed', " +
              "failure_code = 'provider_unavailable' where id = $1",
            [String(second?.id)],
          ),
        ),
      };
      const [dates] = await tx<Row[]>`
        select status::text, sent_at = now() as sent_now, delivered_at = now() as delivered_now
          from matching.introduction_emails where id = ${id}`;
      const [failed] = await tx<Row[]>`
        select status::text, failed_at = now() as failed_now
          from matching.introduction_emails where id = ${String(second?.id)}`;
      return { result, dates, failed };
    });
    const appendOnly = `${NOT_IN_PREREQUISITE_STATE} introduction_email_append_only`;
    const status = `${NOT_IN_PREREQUISITE_STATE} introduction_email_status`;
    expect(outcome.result).toEqual({
      recipient: appendOnly,
      locale: appendOnly,
      skipToDelivered: status,
      datesAlone: status,
      sentWithoutId: CHECK_VIOLATION,
      sent: "ok",
      rewriteId: appendOnly,
      delivered: "ok",
      back: status,
      sameId: UNIQUE_VIOLATION,
      failedWithoutCause: CHECK_VIOLATION,
      failed: "ok",
    });
    expect(outcome.dates).toEqual({
      status: "delivered",
      sent_now: true,
      delivered_now: true,
    });
    expect(outcome.failed).toEqual({ status: "failed", failed_now: true });
  });

  it("L4A-T6 carries the three indexes of 04 §10.4 and the one of the foreign key to the queue, and no column of an address, a name, a text or a reason", async () => {
    const outcome = await scenario(async (tx) => {
      const indexes = await tx<{ name: string; definition: string }[]>`
        select c.relname as name, pg_catalog.pg_get_indexdef(x.indexrelid) as definition
          from pg_catalog.pg_index x
          join pg_catalog.pg_class c on c.oid = x.indexrelid
         where x.indrelid = 'matching.introduction_emails'::regclass and not x.indisprimary
         order by 1`;
      const [foreignKey] = await tx<{ action: string }[]>`
        select confdeltype::text as action from pg_catalog.pg_constraint
         where conrelid = 'matching.introduction_emails'::regclass and contype = 'f'
           and confrelid = 'leads.outbox_events'::regclass`;
      return { indexes, foreignKey };
    });
    expect(
      outcome.indexes.map(({ name, definition }) => [
        name,
        definition.replace(/^.* USING btree /, ""),
      ]),
    ).toEqual([
      [
        "introduction_emails_failed_idx",
        "(introduction_id) WHERE (status = 'failed'::leads.email_send_status)",
      ],
      ["introduction_emails_outbox_event_idx", "(outbox_event_id)"],
      ["introduction_emails_provider_message_id_key", "(provider_message_id)"],
      [
        "introduction_emails_reveal_idx",
        "(introduction_id, recipient_account_id) WHERE (email_kind = 'reveal_confirmation'::matching.introduction_email_kind)",
      ],
    ]);
    expect(outcome.foreignKey).toEqual({ action: "a" });
  });

  it("L4A-T6 the seven codes are rendered by the worker since L4D line 04 (they were template_not_supported before) and the journal declares exactly its columns (TM11)", async () => {
    const catalogue = await scenario(
      (tx) => tx<{ columns: string[] }[]>`
        select array_agg(a.attname::text order by a.attname) as columns
          from pg_catalog.pg_attribute a
         where a.attrelid = 'matching.introduction_emails'::regclass and a.attnum > 0
           and not a.attisdropped`,
    );
    const rendered = KINDS.map((kind) => `introduction.${kind}`).filter(
      (code) => (WORKER_RENDERED_EMAILS as readonly string[]).includes(code),
    );
    // L4D line 04: every code of the catalogue is written by the worker (it was none before L4D)
    expect([...rendered].sort()).toEqual(
      KINDS.map((kind) => `introduction.${kind}`).sort(),
    );
    const columns = catalogue[0]?.columns ?? [];
    expect([...(matchingColumns().introduction_emails ?? [])].sort()).toEqual(
      [...columns].sort(),
    );
    expect(
      columns.filter((column) =>
        /(^email$|address|subject|body|name|reason|comment|pitch)/.test(column),
      ),
    ).toEqual([]);
  });
});
