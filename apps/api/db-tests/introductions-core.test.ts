// L4A line 01 — the introduction, its reasons and its transitions, 0401 (jalons/l4a/01.md;
// jalons/l4a/modele.md §2, §3, §11, §12; 04 §5.6; 13 RG20 to RG27, RG82 to RG87; 11 RG92;
// 18 TM2.3, TM2.4, TM2.6, TM2.7; 03 T18 h).
//   L4A-T1  the five tables of 0401: no member right (42501, invariant 4), agents and admins read the
//           queue columns in aal2 only, nobody writes (T18 h); the reveal written once, never without
//           approval and both acceptances; the immutables; one active introduction per triplet; the
//           shape, the lock, the refusals A and B; every legal transition, one illegal per state,
//           the revealed state frozen; lists A and B disjoint; the queue, the 18 codes, the two
//           foreign keys, the generated measures; TM11.
// Each case runs in a rolled-back transaction of the local superuser, which writes the fixtures and
// walks the states outside any door (the cycle functions come with 0407 to 0410), and acts as
// apps/api does. A door is played by influx_intro_owner with rights granted inside the transaction.
import {
  accountIdOf,
  CAMPAIGN_IDS,
  inRolledBackTransaction,
  INTRODUCTION_REFERENCE_B,
} from "@influx/test-kit/db";
import { INTRODUCTION_QUEUE_COLUMNS } from "@influx/test-kit/rights";
import { randomInt, randomUUID } from "node:crypto";
import type postgres from "postgres";
import { beforeAll, describe, expect, it } from "vitest";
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
const FOREIGN_KEY_VIOLATION = "23503";
const UNIQUE_VIOLATION = "23505";
const INSUFFICIENT_PRIVILEGE = "42501";
const NOT_IN_PREREQUISITE_STATE = "55000";

const agentA = accountIdOf("agent", "a");
const adminA = accountIdOf("admin", "a");

const TABLES = [
  "matching.decline_reasons",
  "matching.introduction_transitions",
  "matching.introductions",
  "matching.reference_counters",
  "matching.rejection_reasons",
] as const;

/** The columns an agent never reads by RLS: identities and texts come through the claim (0409). */
const HIDDEN_COLUMNS = [
  "advertiser_account_id",
  "creator_account_id",
  "campaign_id",
  "origin_reason",
  "decline_comment",
  "declined_by_account_id",
  "advertiser_terms_version_id",
  "creator_terms_version_id",
  "source_search_query_id",
] as const;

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

/** A reference no other case of this run holds (the unique key would make two cases wait). */
function nextReference(): string {
  sequence += 1;
  return `MER-2098-${String(sequence % 1000000).padStart(6, "0")}`;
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
    values (${id}, ${randomUUID()}, ${`l4a-t1-${id}@example.test`}, now(), 'FR', 'fr',
            'L4A T1 Person', true, now(),
            ${role === "creator" ? "individual" : "business"})`;
  await tx`insert into identity.account_roles (account_id, role) values (${id}, ${role})`;
  return id;
}

type Pair = { advertiser: string; creator: string };

async function newPair(tx: Tx): Promise<Pair> {
  return {
    advertiser: await newAccount(tx, "advertiser"),
    creator: await newAccount(tx, "creator"),
  };
}

type IntroductionFields = {
  origin?: "brand_contact_request" | "creator_application" | "influx_proposal";
  campaignId?: string | null;
  status?: string;
  ownerAgentId?: string | null;
  originReason?: string | null;
  slaDueAt?: string | null;
};

/** One introduction written by the superuser (no door yet): a contact request in the queue by default. */
async function newIntroduction(
  tx: Tx,
  pair: Pair,
  fields: IntroductionFields = {},
): Promise<string> {
  const origin = fields.origin ?? "brand_contact_request";
  const proposal = origin === "influx_proposal";
  const [row] = await tx<{ id: string }[]>`
    insert into matching.introductions
      (reference, origin, origin_reason, advertiser_account_id, creator_account_id, campaign_id,
       owner_agent_id, advertiser_country_at_intro, creator_country_at_intro, status, sla_due_at)
    values (${nextReference()}, ${origin},
            ${fields.originReason !== undefined ? fields.originReason : proposal ? "A written reason of the agent" : null},
            ${pair.advertiser}, ${pair.creator},
            ${fields.campaignId !== undefined ? fields.campaignId : origin === "brand_contact_request" ? null : CAMPAIGN_IDS.a},
            ${fields.ownerAgentId !== undefined ? fields.ownerAgentId : proposal ? agentA : null},
            'FR', 'FR', ${fields.status ?? (proposal ? "approved" : "pending_review")},
            ${fields.slaDueAt !== undefined ? fields.slaDueAt : proposal ? null : "2099-01-01T00:00:00Z"})
    returning id`;
  return String(row?.id);
}

async function termsVersion(tx: Tx): Promise<{ id: string; locale: string }> {
  const [row] = await tx<{ id: string; locale: string }[]>`
    select id, locale from identity.terms_versions
     where effective_to is null and effective_from <= now()
     order by effective_from desc limit 1`;
  if (row === undefined)
    throw new Error("no terms version in force in the stack");
  return row;
}

const CLAIM =
  "update matching.introductions set status = 'in_review', claimed_by_agent_id = $2, " +
  "claimed_at = now(), claim_expires_at = now() + interval '4 hours' where id = $1";
const APPROVE =
  "update matching.introductions set status = 'approved', owner_agent_id = $2, decided_at = now() " +
  "where id = $1";

async function claimed(tx: Tx, pair: Pair): Promise<string> {
  const id = await newIntroduction(tx, pair);
  rowsOf(await run(tx, CLAIM, [id, agentA]));
  return id;
}

async function approved(tx: Tx, pair: Pair): Promise<string> {
  const id = await claimed(tx, pair);
  rowsOf(await run(tx, APPROVE, [id, agentA]));
  return id;
}

/** Both acceptances, then the reveal, as reveal_identity() will (0408). */
async function revealed(tx: Tx, pair: Pair): Promise<string> {
  const id = await approved(tx, pair);
  const version = await termsVersion(tx);
  rowsOf(
    await run(
      tx,
      "update matching.introductions set advertiser_accepted_at = now(), " +
        "advertiser_terms_version_id = $2, creator_accepted_at = now(), " +
        "creator_terms_version_id = $2, identity_revealed_at = now() where id = $1",
      [id, version.id],
    ),
  );
  return id;
}

/** The rights of a door, inside the rolled-back transaction only: influx_intro_owner writes. */
async function asDoor<T>(tx: Tx, fn: () => Promise<T>): Promise<T> {
  await tx.unsafe(
    "grant usage on schema matching, identity to influx_intro_owner",
  );
  await tx.unsafe(
    "grant select, insert, update, delete on matching.introductions to influx_intro_owner",
  );
  await tx.unsafe(
    "grant select on identity.account_roles to influx_intro_owner",
  );
  await tx.unsafe(
    "create policy l4a_t1_door on identity.account_roles for select to influx_intro_owner " +
      "using (true)",
  );
  await tx.unsafe(
    "grant select on matching.introduction_transitions, matching.rejection_reasons, " +
      "matching.decline_reasons to influx_intro_owner",
  );
  await tx.unsafe(
    "create policy l4a_t1_door on matching.introductions for all to influx_intro_owner " +
      "using (true) with check (true)",
  );
  await tx.unsafe("set local role influx_intro_owner");
  const result = await fn();
  await tx.unsafe("reset role");
  return result;
}

function memberContext(role: "influx_advertiser" | "influx_creator") {
  return role === "influx_advertiser"
    ? {
        accountId: accountIdOf("advertiser", "a"),
        role: "advertiser" as const,
        aal: "aal1" as const,
      }
    : {
        accountId: accountIdOf("creator", "a"),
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

// the cases ---------------------------------------------------------------------------------------

describe("L4A-T1 the rights of the five tables (T2, T18 h; modele §3, §12 avis 2)", () => {
  it("L4A-T1 forces RLS and a restrictive member policy on the five tables; no member, Data API nor other role holds a right; agents and admins read the 26 queue columns and the two lists, write nothing", async () => {
    const outcome = await scenario(async (tx) => {
      const tables = await tx<{ name: string; ok: boolean }[]>`
        select c.oid::regclass::text as name,
               c.relrowsecurity and c.relforcerowsecurity
               and exists (select 1 from pg_catalog.pg_policy p
                            where p.polrelid = c.oid and not p.polpermissive
                              and p.polname = c.relname || '_no_member_access'
                              and p.polroles @> array['influx_advertiser'::regrole::oid,
                                                      'influx_creator'::regrole::oid]
                              and pg_catalog.pg_get_expr(p.polqual, p.polrelid) = 'false') as ok
          from pg_catalog.pg_class c
         where c.oid = any (${[...TABLES]}::regclass[])
         order by 1`;
      const others = await tx<{ line: string }[]>`
        select r.rolname || ' ' || c.oid::regclass::text as line
          from pg_catalog.pg_class c, pg_catalog.pg_roles r
         where c.oid = any (${[...TABLES]}::regclass[])
           and (r.rolname like 'influx\\_%' or r.rolname in ('anon', 'authenticated', 'service_role'))
           and r.rolname not in ('influx_agent', 'influx_admin')
           and (has_table_privilege(r.oid, c.oid,
                                    'SELECT, INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER')
                or has_any_column_privilege(r.oid, c.oid, 'SELECT, INSERT, UPDATE, REFERENCES'))`;
      const internal = await tx<
        { role: string; object: string; privilege: string }[]
      >`
        select r.rolname as role, c.relname || coalesce('.' || a.attname, '') as object,
               p.privilege
          from pg_catalog.pg_class c
          cross join (values ('influx_agent'), ('influx_admin')) as r (rolname)
          cross join (values ('SELECT'), ('INSERT'), ('UPDATE'), ('DELETE'), ('TRUNCATE'),
                             ('REFERENCES'), ('TRIGGER')) as p (privilege)
          left join pg_catalog.pg_attribute a
            on a.attrelid = c.oid and a.attnum > 0 and not a.attisdropped
           and p.privilege in ('SELECT', 'INSERT', 'UPDATE', 'REFERENCES')
           and has_column_privilege(r.rolname, c.oid, a.attnum, p.privilege)
           and not has_table_privilege(r.rolname, c.oid, p.privilege)
         where c.oid = any (${[...TABLES]}::regclass[])
           and (has_table_privilege(r.rolname, c.oid, p.privilege) or a.attname is not null)
         order by 1, 2, 3`;
      return { tables, others, internal };
    });
    expect(outcome.tables).toEqual(
      [...TABLES].sort().map((name) => ({ name, ok: true })),
    );
    // 0405 (L4A-05, EC-L4A-05-7): the wall of a message reads the pair of an introduction (id and the
    // two accounts, pinned by T2.7); 0407 (L4A-07): the owner of the door also writes the counter of
    // the references and reads the transitions and the rejection reasons (by column, T2.7); 0408
    // (L4A-08): it reads the reasons of list B for the refusal of a party (by column, T2.7); 0411
    // (L4A-11): the owner of the export and the erasure reads the introductions and their transitions
    // and expires one by column, never an acceptance nor a reason B (T2.7); no other role holds a right
    expect(outcome.others.map((row) => row.line).sort()).toEqual([
      "influx_intro_owner matching.decline_reasons",
      "influx_intro_owner matching.introduction_transitions",
      "influx_intro_owner matching.introductions",
      "influx_intro_owner matching.reference_counters",
      "influx_intro_owner matching.rejection_reasons",
      "influx_privacy_definer matching.introduction_transitions",
      "influx_privacy_definer matching.introductions",
    ]);
    for (const role of ["influx_admin", "influx_agent"]) {
      const lines = outcome.internal.filter((line) => line.role === role);
      expect(
        lines.map((line) => `${line.object} ${line.privilege}`).sort(),
      ).toEqual(
        [
          "decline_reasons SELECT",
          "rejection_reasons SELECT",
          ...INTRODUCTION_QUEUE_COLUMNS.map(
            (column) => `introductions.${column} SELECT`,
          ),
        ].sort(),
      );
    }
  });

  it("L4A-T1 refuses (42501) the five tables to a brand and a creator in their own context: no read, no write (invariant 4)", async () => {
    const outcome = await scenario(async (tx) => {
      const codes: Record<string, string> = {};
      for (const table of TABLES) {
        const statements = [
          `select count(*) from ${table}`,
          `insert into ${table} default values`,
          `update ${table} set ${table === "matching.reference_counters" ? "year = year" : table === "matching.introduction_transitions" ? "is_active = is_active" : table === "matching.introductions" ? "status = status" : "is_active = is_active"}`,
          `delete from ${table}`,
        ];
        for (const role of ["influx_advertiser", "influx_creator"] as const) {
          for (const [index, statement] of statements.entries()) {
            codes[`${role} ${index} ${table}`] = await actAsMember(
              tx,
              role,
              memberContext(role),
              async () => codeOf(await run(tx, statement)),
            );
          }
        }
      }
      return codes;
    });
    expect(Object.keys(outcome)).toHaveLength(40);
    expect(
      Object.entries(outcome).filter(
        ([, code]) => code !== INSUFFICIENT_PRIVILEGE,
      ),
    ).toEqual([]);
  });

  it("L4A-T1 lets an agent and an admin read the queue columns in aal2 only (none in aal1), never an identity, a text, the terms nor the search (42501), nor the transitions and the counters", async () => {
    const outcome = await scenario(async (tx) => {
      const result: Record<string, unknown> = {};
      for (const role of ["influx_agent", "influx_admin"] as const) {
        result[`${role} aal2`] = await actAsInternal(
          tx,
          role,
          internalContext(role, "aal2"),
          async () => {
            const references = rowsOf(
              await run<{ reference: string }>(
                tx,
                `select ${INTRODUCTION_QUEUE_COLUMNS.join(", ")} from matching.introductions ` +
                  "where reference = $1",
                [INTRODUCTION_REFERENCE_B],
              ),
            ).map((row) => row.reference);
            const reasons = rowsOf(
              await run<{ count: string }>(
                tx,
                "select (select count(*) from matching.rejection_reasons) + " +
                  "(select count(*) from matching.decline_reasons) as count",
              ),
            )[0]?.count;
            const hidden: string[] = [];
            for (const column of HIDDEN_COLUMNS) {
              hidden.push(
                codeOf(
                  await run(tx, `select ${column} from matching.introductions`),
                ),
              );
            }
            hidden.push(
              codeOf(
                await run(
                  tx,
                  "select count(*) from matching.introduction_transitions",
                ),
              ),
              codeOf(
                await run(
                  tx,
                  "select count(*) from matching.reference_counters",
                ),
              ),
            );
            return { references, reasons: Number(reasons), hidden };
          },
        );
        result[`${role} aal1`] = await actAsInternal(
          tx,
          role,
          internalContext(role, "aal1"),
          async () =>
            rowsOf(
              await run<{ count: string }>(
                tx,
                "select (select count(reference) from matching.introductions) + " +
                  "(select count(*) from matching.rejection_reasons) + " +
                  "(select count(*) from matching.decline_reasons) as count",
              ),
            )[0]?.count,
        );
      }
      return result;
    });
    for (const role of ["influx_agent", "influx_admin"]) {
      expect(outcome[`${role} aal2`]).toEqual({
        references: [INTRODUCTION_REFERENCE_B],
        reasons: 29,
        hidden: Array(HIDDEN_COLUMNS.length + 2).fill(INSUFFICIENT_PRIVILEGE),
      });
      expect(String(outcome[`${role} aal1`])).toBe("0");
    }
  });

  it("L4A-T1 refuses (42501) to each of the four roles a direct UPDATE of the reveal, of both acceptances and of the state (03 T18 h)", async () => {
    const outcome = await scenario(async (tx) => {
      const codes: Record<string, string> = {};
      const updates = [
        "update matching.introductions set identity_revealed_at = now()",
        "update matching.introductions set advertiser_accepted_at = now()",
        "update matching.introductions set creator_accepted_at = now()",
        "update matching.introductions set status = 'approved'",
      ];
      for (const role of ["influx_advertiser", "influx_creator"] as const) {
        for (const [index, statement] of updates.entries()) {
          codes[`${role} ${index}`] = await actAsMember(
            tx,
            role,
            memberContext(role),
            async () => codeOf(await run(tx, statement)),
          );
        }
      }
      for (const role of ["influx_agent", "influx_admin"] as const) {
        for (const [index, statement] of updates.entries()) {
          codes[`${role} ${index}`] = await actAsInternal(
            tx,
            role,
            internalContext(role, "aal2"),
            async () => codeOf(await run(tx, statement)),
          );
        }
      }
      return codes;
    });
    expect(Object.keys(outcome)).toHaveLength(16);
    expect(
      Object.entries(outcome).filter(
        ([, code]) => code !== INSUFFICIENT_PRIVILEGE,
      ),
    ).toEqual([]);
  });

  it("L4A-T1 creates influx_intro_owner NOLOGIN NOINHERIT without usable member nor right, and keeps the three triggers invoker, of the migration role, executed by nobody", async () => {
    const outcome = await scenario(async (tx) => {
      const [role] = await tx<Row[]>`
        select rolcanlogin as login, rolinherit as inherit, rolsuper as super,
               rolbypassrls as bypass, rolcreaterole as createrole, rolcreatedb as createdb,
               (select count(*)::int from pg_catalog.pg_auth_members m
                 where m.roleid = r.oid and (m.inherit_option or m.set_option)) as members,
               (select count(*)::int from pg_catalog.pg_auth_members m
                 where m.member = r.oid) as member_of
          from pg_catalog.pg_roles r where rolname = 'influx_intro_owner'`;
      const triggers = await tx<Row[]>`
        select p.proname as name, p.prosecdef as definer,
               pg_catalog.pg_get_userbyid(p.proowner) like 'influx\\_%' as owned_by_ours,
               p.proconfig as config,
               exists (select 1 from pg_catalog.aclexplode(
                         coalesce(p.proacl, pg_catalog.acldefault('f', p.proowner))) a
                        where a.privilege_type = 'EXECUTE' and a.grantee <> p.proowner) as executable
          from pg_catalog.pg_proc p
         where p.oid in ('matching.check_introduction_write()'::regprocedure,
                         'matching.assert_reveal_is_write_once()'::regprocedure,
                         'matching.assert_status_transition()'::regprocedure)
         order by 1`;
      return { role, triggers };
    });
    expect(outcome.role).toEqual({
      login: false,
      inherit: false,
      super: false,
      bypass: false,
      createrole: false,
      createdb: false,
      members: 0,
      member_of: 0,
    });
    expect(outcome.triggers).toEqual(
      [
        "assert_reveal_is_write_once",
        "assert_status_transition",
        "check_introduction_write",
      ].map((name) => ({
        name,
        definer: false,
        owned_by_ours: false,
        config: ['search_path=""'],
        executable: false,
      })),
    );
  });
});

describe("L4A-T1 the reveal and the immutables (18 TM2.3, TM2.4, TM2.6, TM2.7)", () => {
  it("L4A-T1 TM2.3 writes identity_revealed_at once: a direct UPDATE by the superuser is refused (55000), by an admin refused (42501), the instant unchanged", async () => {
    const outcome = await scenario(async (tx) => {
      const id = await revealed(tx, await newPair(tx));
      const [before] = await tx<{ at: Date }[]>`
        select identity_revealed_at as at from matching.introductions where id = ${id}`;
      const superuser = detailOf(
        await run(
          tx,
          "update matching.introductions set identity_revealed_at = now() + interval '1 day' " +
            "where id = $1",
          [id],
        ),
      );
      const erased = detailOf(
        await run(
          tx,
          "update matching.introductions set identity_revealed_at = null where id = $1",
          [id],
        ),
      );
      const admin = await actAsInternal(
        tx,
        "influx_admin",
        internalContext("influx_admin", "aal2"),
        async () =>
          codeOf(
            await run(
              tx,
              "update matching.introductions set identity_revealed_at = now() where id = $1",
              [id],
            ),
          ),
      );
      const [after] = await tx<{ at: Date }[]>`
        select identity_revealed_at as at from matching.introductions where id = ${id}`;
      return {
        superuser,
        erased,
        admin,
        same: before?.at.getTime() === after?.at.getTime(),
      };
    });
    expect(outcome).toEqual({
      superuser: `${NOT_IN_PREREQUISITE_STATE} introduction_reveal_write_once`,
      erased: `${NOT_IN_PREREQUISITE_STATE} introduction_reveal_write_once`,
      admin: INSUFFICIENT_PRIVILEGE,
      same: true,
    });
  });

  it("L4A-T1 TM2.4 never reveals without the approval, nor without both acceptances; an acceptance names its terms version (23514)", async () => {
    const outcome = await scenario(async (tx) => {
      const version = await termsVersion(tx);
      const reveal =
        "update matching.introductions set advertiser_accepted_at = now(), " +
        "advertiser_terms_version_id = $2, creator_accepted_at = now(), " +
        "creator_terms_version_id = $2, identity_revealed_at = now() where id = $1";
      const inReview = await claimed(tx, await newPair(tx));
      const oneSide = await approved(tx, await newPair(tx));
      return {
        notApproved: codeOf(await run(tx, reveal, [inReview, version.id])),
        oneAcceptance: codeOf(
          await run(
            tx,
            "update matching.introductions set advertiser_accepted_at = now(), " +
              "advertiser_terms_version_id = $2, identity_revealed_at = now() where id = $1",
            [oneSide, version.id],
          ),
        ),
        noTerms: codeOf(
          await run(
            tx,
            "update matching.introductions set creator_accepted_at = now() where id = $1",
            [oneSide],
          ),
        ),
        termsWithoutAcceptance: codeOf(
          await run(
            tx,
            "update matching.introductions set creator_terms_version_id = $2 where id = $1",
            [oneSide, version.id],
          ),
        ),
        both: codeOf(await run(tx, reveal, [oneSide, version.id])),
      };
    });
    expect(outcome).toEqual({
      notApproved: CHECK_VIOLATION,
      oneAcceptance: CHECK_VIOLATION,
      noTerms: CHECK_VIOLATION,
      termsWithoutAcceptance: CHECK_VIOLATION,
      both: "ok",
    });
  });

  it("L4A-T1 TM2.6 keeps origin, reference, both countries, both accounts, the campaign and the deadline immutable (55000), the search link only lost", async () => {
    const outcome = await scenario(async (tx) => {
      const pair = await newPair(tx);
      const id = await newIntroduction(tx, pair, {
        origin: "creator_application",
      });
      const other = await newAccount(tx, "creator");
      const changes = [
        "origin = 'brand_contact_request'",
        `reference = '${nextReference()}'`,
        "advertiser_country_at_intro = 'DE'",
        "creator_country_at_intro = 'DE'",
        `creator_account_id = '${other}'`,
        `campaign_id = '${CAMPAIGN_IDS.b}'`,
        "sla_due_at = '2099-02-01T00:00:00Z'",
        "created_at = now() - interval '1 day'",
      ];
      const codes: string[] = [];
      for (const change of changes) {
        codes.push(
          detailOf(
            await run(
              tx,
              `update matching.introductions set ${change} where id = $1`,
              [id],
            ),
          ),
        );
      }
      return codes;
    });
    expect(outcome).toEqual(
      Array(8).fill(`${NOT_IN_PREREQUISITE_STATE} introduction_immutable`),
    );
  });

  it("L4A-T1 TM2.7 refuses a second active introduction of the same triplet (23505), with or without campaign; a closed one or another campaign does not block", async () => {
    const outcome = await scenario(async (tx) => {
      const pair = await newPair(tx);
      await newIntroduction(tx, pair);
      const contact = codeOf(
        await run(
          tx,
          "insert into matching.introductions (reference, origin, advertiser_account_id, " +
            "creator_account_id, advertiser_country_at_intro, creator_country_at_intro, sla_due_at) " +
            "values ($1, 'brand_contact_request', $2, $3, 'FR', 'FR', now())",
          [nextReference(), pair.advertiser, pair.creator],
        ),
      );
      await newIntroduction(tx, pair, { origin: "creator_application" });
      const application = codeOf(
        await run(
          tx,
          "insert into matching.introductions (reference, origin, origin_reason, advertiser_account_id, " +
            "creator_account_id, campaign_id, owner_agent_id, advertiser_country_at_intro, " +
            "creator_country_at_intro, status) values ($1, 'influx_proposal', " +
            "'A written reason of the agent', $2, $3, $4, $5, 'FR', 'FR', 'approved')",
          [
            nextReference(),
            pair.advertiser,
            pair.creator,
            CAMPAIGN_IDS.a,
            agentA,
          ],
        ),
      );
      const otherCampaign = codeOf(
        await run(
          tx,
          "insert into matching.introductions (reference, origin, advertiser_account_id, " +
            "creator_account_id, campaign_id, advertiser_country_at_intro, " +
            "creator_country_at_intro, sla_due_at) values ($1, 'creator_application', $2, $3, $4, " +
            "'FR', 'FR', now())",
          [nextReference(), pair.advertiser, pair.creator, CAMPAIGN_IDS.b],
        ),
      );
      const second = await newPair(tx);
      const closed = await newIntroduction(tx, second);
      rowsOf(
        await run(
          tx,
          "update matching.introductions set status = 'withdrawn', withdrawn_by_side = 'advertiser' where id = $1",
          [closed],
        ),
      );
      const afterClosed = codeOf(
        await run(
          tx,
          "insert into matching.introductions (reference, origin, advertiser_account_id, " +
            "creator_account_id, advertiser_country_at_intro, creator_country_at_intro, sla_due_at) " +
            "values ($1, 'brand_contact_request', $2, $3, 'FR', 'FR', now())",
          [nextReference(), second.advertiser, second.creator],
        ),
      );
      return { contact, application, otherCampaign, afterClosed };
    });
    expect(outcome).toEqual({
      contact: UNIQUE_VIOLATION,
      application: UNIQUE_VIOLATION,
      otherCampaign: "ok",
      afterClosed: "ok",
    });
  });
});

describe("L4A-T1 the shape, the lock and the birth (04 §5.6, modele §2)", () => {
  it("L4A-T1 refuses a malformed introduction (23514): the same account twice, an application without campaign, a reason outside a proposal or too short, a batch outside a proposal, a deadline on a proposal or none in the queue, a queued proposal, a bad reference", async () => {
    const outcome = await scenario(async (tx) => {
      const pair = await newPair(tx);
      const insert = async (columns: Record<string, Parameter>) => {
        const base: Record<string, Parameter> = {
          reference: nextReference(),
          origin: "brand_contact_request",
          advertiser_account_id: pair.advertiser,
          creator_account_id: pair.creator,
          advertiser_country_at_intro: "FR",
          creator_country_at_intro: "FR",
          sla_due_at: "2099-01-01T00:00:00Z",
          ...columns,
        };
        const names = Object.keys(base);
        return detailOf(
          await run(
            tx,
            `insert into matching.introductions (${names.join(", ")}) values (` +
              names
                .map(
                  (name, index) =>
                    `$${index + 1}::${name === "origin" ? "matching.introduction_origin" : name === "status" ? "matching.introduction_status" : name.endsWith("_at") ? "timestamptz" : name.endsWith("_id") ? "uuid" : "text"}`,
                )
                .join(", ") +
              ")",
            names.map((name) => base[name]),
          ),
        );
      };
      const proposal = {
        origin: "influx_proposal",
        origin_reason: "A written reason of the agent",
        campaign_id: CAMPAIGN_IDS.a,
        owner_agent_id: agentA,
        status: "approved",
        sla_due_at: null,
      };
      return [
        await insert({ creator_account_id: pair.advertiser }),
        await insert({ origin: "creator_application" }),
        await insert({ origin_reason: "A written reason of the agent" }),
        await insert({ ...proposal, origin_reason: "too short" }),
        await insert({ proposal_batch_id: randomUUID() }),
        await insert({ ...proposal, sla_due_at: "2099-01-01T00:00:00Z" }),
        await insert({ sla_due_at: null }),
        await insert({ ...proposal, status: "pending_review" }),
        await insert({ reference: "MER-26-1" }),
      ].map((detail) => detail.split(" ")[0]);
    });
    expect(outcome).toEqual(Array(9).fill(CHECK_VIOLATION));
  });

  it("L4A-T1 holds the lock of motif 0215: in review only claimed, the three lock columns together, the expiry after the claim, the first claim written once, the holder reassignable and the release kept in review", async () => {
    const outcome = await scenario(async (tx) => {
      const pair = await newPair(tx);
      const fresh = await newIntroduction(tx, pair);
      const noLock = codeOf(
        await run(
          tx,
          "update matching.introductions set status = 'in_review' where id = $1",
          [fresh],
        ),
      );
      const partial = codeOf(
        await run(
          tx,
          "update matching.introductions set claimed_by_agent_id = $2 where id = $1",
          [fresh, agentA],
        ),
      );
      const backwards = codeOf(
        await run(
          tx,
          "update matching.introductions set status = 'in_review', claimed_by_agent_id = $2, " +
            "claimed_at = now(), claim_expires_at = now() - interval '1 minute' where id = $1",
          [fresh, agentA],
        ),
      );
      const id = await claimed(tx, await newPair(tx));
      const reclaim = detailOf(
        await run(
          tx,
          "update matching.introductions set claimed_at = now() + interval '1 hour' where id = $1",
          [id],
        ),
      );
      const release = codeOf(
        await run(
          tx,
          "update matching.introductions set claim_expires_at = claimed_at where id = $1",
          [id],
        ),
      );
      const takeover = codeOf(
        await run(
          tx,
          "update matching.introductions set claimed_by_agent_id = $2, " +
            "claim_expires_at = now() + interval '4 hours' where id = $1",
          [id, adminA],
        ),
      );
      const [row] = await tx<Row[]>`
        select status, claimed_by_agent_id as holder from matching.introductions where id = ${id}`;
      return { noLock, partial, backwards, reclaim, release, takeover, row };
    });
    expect(outcome).toEqual({
      noLock: CHECK_VIOLATION,
      partial: CHECK_VIOLATION,
      backwards: CHECK_VIOLATION,
      reclaim: `${NOT_IN_PREREQUISITE_STATE} introduction_write_once`,
      release: "ok",
      takeover: "ok",
      row: { status: "in_review", holder: adminA },
    });
  });

  it("L4A-T1 names an advertiser in the advertiser column, a creator in the creator column, an agent or an admin as owner and lock holder, at birth and at a reassignment (23514 introduction_roles)", async () => {
    const outcome = await scenario(async (tx) => {
      const pair = await newPair(tx);
      const insert =
        "insert into matching.introductions (reference, origin, advertiser_account_id, " +
        "creator_account_id, owner_agent_id, advertiser_country_at_intro, " +
        "creator_country_at_intro, sla_due_at) values ($1, 'brand_contact_request', $2, $3, $4, " +
        "'FR', 'FR', now())";
      const inverted = detailOf(
        await run(tx, insert, [
          nextReference(),
          pair.creator,
          pair.advertiser,
          null,
        ]),
      );
      const memberOwner = detailOf(
        await run(tx, insert, [
          nextReference(),
          pair.advertiser,
          pair.creator,
          pair.creator,
        ]),
      );
      const id = await approved(tx, pair);
      const reassignToMember = detailOf(
        await run(
          tx,
          "update matching.introductions set owner_agent_id = $2 where id = $1",
          [id, pair.advertiser],
        ),
      );
      const reassign = detailOf(
        await run(
          tx,
          "update matching.introductions set owner_agent_id = $2 where id = $1",
          [id, adminA],
        ),
      );
      return { inverted, memberOwner, reassignToMember, reassign };
    });
    expect(outcome).toEqual({
      inverted: `${CHECK_VIOLATION} introduction_roles`,
      memberOwner: `${CHECK_VIOLATION} introduction_roles`,
      reassignToMember: `${CHECK_VIOLATION} introduction_roles`,
      reassign: "ok",
    });
  });

  it("L4A-T1 makes a door give birth to an open introduction dated by the base (a proposal approved with its owner), never revealed, claimed, decided nor closed (23514), and never delete one (55000)", async () => {
    const outcome = await scenario(async (tx) => {
      const pair = await newPair(tx);
      const version = await termsVersion(tx);
      const insert = (extra: string, values: string) =>
        "insert into matching.introductions (reference, origin, advertiser_account_id, " +
        `creator_account_id, advertiser_country_at_intro, creator_country_at_intro, sla_due_at${extra}) ` +
        `values ($1, 'brand_contact_request', $2, $3, 'FR', 'FR', now()${values}) returning id, created_at`;
      return asDoor(tx, async () => {
        const born = rowsOf(
          await run<{ id: string; created_at: Date }>(
            tx,
            insert(
              ", created_at, advertiser_accepted_at, advertiser_terms_version_id",
              ", '2020-01-01T00:00:00Z', now(), $4",
            ),
            [nextReference(), pair.advertiser, pair.creator, version.id],
          ),
        )[0];
        const other = await newPairAsSuperuser(tx);
        const refused = [
          detailOf(
            await run(tx, insert(", status", ", 'withdrawn'"), [
              nextReference(),
              other.advertiser,
              other.creator,
            ]),
          ),
          detailOf(
            await run(
              tx,
              insert(
                ", claimed_by_agent_id, claimed_at, claim_expires_at",
                ", $4, now(), now()",
              ),
              [nextReference(), other.advertiser, other.creator, agentA],
            ),
          ),
          detailOf(
            await run(tx, insert(", decided_at", ", now()"), [
              nextReference(),
              other.advertiser,
              other.creator,
            ]),
          ),
        ];
        const proposal = codeOf(
          await run(
            tx,
            "insert into matching.introductions (reference, origin, origin_reason, " +
              "advertiser_account_id, creator_account_id, campaign_id, owner_agent_id, " +
              "advertiser_country_at_intro, creator_country_at_intro, status) values ($1, " +
              "'influx_proposal', 'A written reason of the agent', $2, $3, $4, $5, 'FR', 'FR', " +
              "'approved')",
            [
              nextReference(),
              other.advertiser,
              other.creator,
              CAMPAIGN_IDS.a,
              agentA,
            ],
          ),
        );
        const removed = detailOf(
          await run(tx, "delete from matching.introductions where id = $1", [
            String(born?.id),
          ]),
        );
        return {
          datedByBase: (born?.created_at.getFullYear() ?? 0) > 2020,
          refused,
          proposal,
          removed,
        };
      });
    });
    expect(outcome).toEqual({
      datedByBase: true,
      refused: Array(3).fill(`${CHECK_VIOLATION} introduction_born_open`),
      proposal: "ok",
      removed: `${NOT_IN_PREREQUISITE_STATE} introduction_kept`,
    });
  });

  it("L4A-T1 computes the measures of the queue (seconds to claim and to decision, the breach only past a deadline, never on a proposal)", async () => {
    const outcome = await scenario(async (tx) => {
      const pair = await newPair(tx);
      const [late] = await tx<{ id: string }[]>`
        insert into matching.introductions
          (reference, origin, advertiser_account_id, creator_account_id,
           advertiser_country_at_intro, creator_country_at_intro, sla_due_at, created_at)
        values (${nextReference()}, 'brand_contact_request', ${pair.advertiser}, ${pair.creator},
                'FR', 'FR', now() - interval '1 hour', now() - interval '2 hours')
        returning id`;
      const id = String(late?.id);
      rowsOf(await run(tx, CLAIM, [id, agentA]));
      rowsOf(await run(tx, APPROVE, [id, agentA]));
      const proposal = await newIntroduction(tx, await newPair(tx), {
        origin: "influx_proposal",
      });
      return tx<Row[]>`
        select seconds_to_claim between 7190 and 7300 as claim,
               seconds_to_decision between 7190 and 7300 as decision,
               sla_breached as breached
          from matching.introductions where id in (${id}, ${proposal})
         order by origin`;
    });
    expect(outcome).toEqual([
      { claim: true, decision: true, breached: true },
      { claim: null, decision: null, breached: false },
    ]);
  });
});

/** A pair written by the superuser while a door's role is taken. */
async function newPairAsSuperuser(tx: Tx): Promise<Pair> {
  await tx.unsafe("reset role");
  const pair = await newPair(tx);
  await tx.unsafe("set local role influx_intro_owner");
  return pair;
}

describe("L4A-T1 the transitions (04 §5.6, 13 RG103)", () => {
  it("L4A-T1 loads exactly the eleven transitions of 04 §5.6", async () => {
    const rows = await scenario(
      (tx) => tx<Row[]>`
        select from_status::text || '>' || to_status::text || ' ' || allowed_actor ||
               case when requires_reason then ' reason' else '' end as line
          from matching.introduction_transitions where is_active order by 1`,
    );
    expect(rows.map((row) => row.line)).toEqual(
      [
        "pending_review>in_review agent",
        "pending_review>withdrawn initiator",
        "in_review>withdrawn initiator",
        "pending_review>expired system reason",
        "in_review>expired system reason",
        "in_review>approved agent",
        "in_review>rejected agent reason",
        "approved>rejected party reason",
        "approved>withdrawn initiator",
        // 0431 (l4e/modele.md §1): an agent withdraws a proposal with a reason
        "approved>withdrawn agent reason",
        "approved>expired system reason",
      ].sort(),
    );
  });

  it("L4A-T1 lets every legal transition through", async () => {
    const outcome = await scenario(async (tx) => {
      const codes: Record<string, string> = {};
      const fresh = async () => newIntroduction(tx, await newPair(tx));
      const inReview = async () => claimed(tx, await newPair(tx));
      const open = async () => approved(tx, await newPair(tx));
      const set = (clause: string) =>
        `update matching.introductions set ${clause} where id = $1`;
      const withdraw = set(
        "status = 'withdrawn', withdrawn_by_side = 'advertiser'",
      );
      const expire = set(
        "status = 'expired', expiry_reason = 'no_advertiser_answer'",
      );
      codes["pending_review>in_review"] = codeOf(
        await run(tx, CLAIM, [await fresh(), agentA]),
      );
      codes["pending_review>withdrawn"] = codeOf(
        await run(tx, withdraw, [await fresh()]),
      );
      codes["pending_review>expired"] = codeOf(
        await run(tx, expire, [await fresh()]),
      );
      codes["in_review>withdrawn"] = codeOf(
        await run(tx, withdraw, [await inReview()]),
      );
      codes["in_review>expired"] = codeOf(
        await run(tx, expire, [await inReview()]),
      );
      codes["in_review>approved"] = codeOf(
        await run(tx, APPROVE, [await inReview(), agentA]),
      );
      codes["in_review>rejected"] = codeOf(
        await run(
          tx,
          set(
            "status = 'rejected', rejection_reason_code = 'off_brief', decided_at = now()",
          ),
          [await inReview()],
        ),
      );
      const pair = await newPair(tx);
      const declined = await approved(tx, pair);
      codes["approved>rejected"] = codeOf(
        await run(
          tx,
          set(
            "status = 'rejected', rejection_reason_code = 'declined_by_party', " +
              "declining_side = 'creator', decline_reason_code = 'not_available', " +
              "declined_at = now(), declined_by_account_id = $2, decline_comment = 'Not now'",
          ),
          [declined, pair.creator],
        ),
      );
      codes["approved>withdrawn"] = codeOf(
        await run(tx, withdraw, [await open()]),
      );
      codes["approved>expired"] = codeOf(await run(tx, expire, [await open()]));
      return codes;
    });
    expect(outcome).toEqual({
      "pending_review>in_review": "ok",
      "pending_review>withdrawn": "ok",
      "pending_review>expired": "ok",
      "in_review>withdrawn": "ok",
      "in_review>expired": "ok",
      "in_review>approved": "ok",
      "in_review>rejected": "ok",
      "approved>rejected": "ok",
      "approved>withdrawn": "ok",
      "approved>expired": "ok",
    });
  });

  it("L4A-T1 refuses one illegal transition from each of the six states (55000), and freezes a revealed introduction while its owner stays reassignable", async () => {
    const outcome = await scenario(async (tx) => {
      const set = (clause: string) =>
        `update matching.introductions set ${clause} where id = $1`;
      const codes: Record<string, string> = {};
      const fresh = await newIntroduction(tx, await newPair(tx));
      codes["pending_review>approved"] = detailOf(
        await run(
          tx,
          set("status = 'approved', owner_agent_id = $2, decided_at = now()"),
          [fresh, agentA],
        ),
      );
      const inReview = await claimed(tx, await newPair(tx));
      codes["in_review>pending_review"] = detailOf(
        await run(tx, set("status = 'pending_review'"), [inReview]),
      );
      const open = await approved(tx, await newPair(tx));
      codes["approved>in_review"] = detailOf(
        await run(tx, set("status = 'in_review'"), [open]),
      );
      const rejected = await claimed(tx, await newPair(tx));
      rowsOf(
        await run(
          tx,
          set(
            "status = 'rejected', rejection_reason_code = 'duplicate', decided_at = now()",
          ),
          [rejected],
        ),
      );
      codes["rejected>approved"] = detailOf(
        await run(
          tx,
          set("status = 'approved', rejection_reason_code = null"),
          [rejected],
        ),
      );
      const withdrawn = await newIntroduction(tx, await newPair(tx));
      rowsOf(
        await run(
          tx,
          set("status = 'withdrawn', withdrawn_by_side = 'advertiser'"),
          [withdrawn],
        ),
      );
      codes["withdrawn>pending_review"] = detailOf(
        await run(tx, set("status = 'pending_review'"), [withdrawn]),
      );
      const expired = await newIntroduction(tx, await newPair(tx));
      rowsOf(
        await run(
          tx,
          set("status = 'expired', expiry_reason = 'campaign_closed'"),
          [expired],
        ),
      );
      codes["expired>in_review"] = detailOf(
        await run(tx, set("status = 'in_review', expiry_reason = null"), [
          expired,
        ]),
      );
      const shown = await revealed(tx, await newPair(tx));
      codes["revealed>withdrawn"] = detailOf(
        await run(tx, set("status = 'withdrawn'"), [shown]),
      );
      codes["revealed>expired"] = detailOf(
        await run(
          tx,
          set("status = 'expired', expiry_reason = 'creator_unavailable'"),
          [shown],
        ),
      );
      codes["revealed reassigned"] = detailOf(
        await run(tx, set("owner_agent_id = $2"), [shown, adminA]),
      );
      return codes;
    });
    const forbidden = `${NOT_IN_PREREQUISITE_STATE} introduction_transition_forbidden`;
    expect(outcome).toEqual({
      "pending_review>approved": forbidden,
      "in_review>pending_review": forbidden,
      "approved>in_review": forbidden,
      "rejected>approved": forbidden,
      "withdrawn>pending_review": forbidden,
      "expired>in_review": forbidden,
      "revealed>withdrawn": `${NOT_IN_PREREQUISITE_STATE} introduction_revealed_frozen`,
      "revealed>expired": `${NOT_IN_PREREQUISITE_STATE} introduction_revealed_frozen`,
      "revealed reassigned": "ok",
    });
  });

  it("L4A-T1 refuses an illegal transition from the closed states even with their reason kept (55000 introduction_transition_forbidden)", async () => {
    const outcome = await scenario(async (tx) => {
      const set = (clause: string) =>
        `update matching.introductions set ${clause} where id = $1`;
      const rejected = await claimed(tx, await newPair(tx));
      rowsOf(
        await run(
          tx,
          set(
            "status = 'rejected', rejection_reason_code = 'duplicate', decided_at = now()",
          ),
          [rejected],
        ),
      );
      const expired = await newIntroduction(tx, await newPair(tx));
      rowsOf(
        await run(
          tx,
          set("status = 'expired', expiry_reason = 'campaign_closed'"),
          [expired],
        ),
      );
      return {
        rejected: detailOf(
          await run(tx, set("status = 'withdrawn'"), [rejected]),
        ),
        expired: detailOf(
          await run(tx, set("status = 'withdrawn'"), [expired]),
        ),
      };
    });
    // a closed introduction stays closed, its reason kept
    expect(outcome).toEqual({
      rejected: `${NOT_IN_PREREQUISITE_STATE} introduction_transition_forbidden`,
      expired: `${NOT_IN_PREREQUISITE_STATE} introduction_transition_forbidden`,
    });
  });

  it("L4A-T1 makes a refusal A carry an active reason of the origin and a decision instant (23514); the reason and the instant written once", async () => {
    const outcome = await scenario(async (tx) => {
      const reject = (reason: string, dated = true) =>
        "update matching.introductions set status = 'rejected', " +
        `rejection_reason_code = '${reason}'${dated ? ", decided_at = now()" : ""} where id = $1`;
      const contact = async () => claimed(tx, await newPair(tx));
      const result = {
        applicationReason: detailOf(
          await run(tx, reject("application_off_brief"), [await contact()]),
        ),
        inactive: detailOf(
          await run(tx, reject("budget_mismatch"), [await contact()]),
        ),
        partyMarker: detailOf(
          await run(tx, reject("declined_by_party"), [await contact()]),
        ),
        undated: detailOf(
          await run(tx, reject("off_brief", false), [await contact()]),
        ),
        unknown: detailOf(
          await run(tx, reject("not_available"), [await contact()]),
        ),
        noReason: detailOf(
          await run(
            tx,
            "update matching.introductions set status = 'rejected', decided_at = now() where id = $1",
            [await contact()],
          ),
        ),
      };
      const application = await newIntroduction(tx, await newPair(tx), {
        origin: "creator_application",
      });
      rowsOf(await run(tx, CLAIM, [application, agentA]));
      const ok = detailOf(
        await run(tx, reject("application_profile_outdated"), [application]),
      );
      const redate = detailOf(
        await run(
          tx,
          "update matching.introductions set decided_at = now() + interval '1 hour' where id = $1",
          [application],
        ),
      );
      return { ...result, ok, redate };
    });
    expect(outcome).toEqual({
      applicationReason: `${CHECK_VIOLATION} introduction_reason_not_available`,
      inactive: `${CHECK_VIOLATION} introduction_reason_not_available`,
      partyMarker: `${CHECK_VIOLATION} introduction_reason_not_available`,
      undated: `${CHECK_VIOLATION} introduction_decision_undated`,
      unknown: `${CHECK_VIOLATION} introduction_reason_not_available`,
      noReason: `${CHECK_VIOLATION} introduction_reason_not_available`,
      ok: "ok",
      redate: `${NOT_IN_PREREQUISITE_STATE} introduction_write_once`,
    });
  });

  it("L4A-T1 makes a refusal B carry its marker, side, reason of list B, instant and author together (23514); its comment written with it, then only emptied", async () => {
    const outcome = await scenario(async (tx) => {
      const pair = await newPair(tx);
      const decline = (extra: string) =>
        "update matching.introductions set status = 'rejected', " +
        "rejection_reason_code = 'declined_by_party', declining_side = 'advertiser', " +
        `declined_at = now(), declined_by_account_id = $2${extra} where id = $1`;
      const noReason = detailOf(
        await run(tx, decline(""), [await approved(tx, pair), pair.advertiser]),
      );
      const second = await newPair(tx);
      const agentDecline = detailOf(
        await run(
          tx,
          "update matching.introductions set status = 'rejected', " +
            "rejection_reason_code = 'off_brief', decided_at = now() where id = $1",
          [await approved(tx, second)],
        ),
      );
      const third = await newPair(tx);
      const reasonless = codeOf(
        await run(
          tx,
          "update matching.introductions set declining_side = 'creator' where id = $1",
          [await approved(tx, third)],
        ),
      );
      const fourth = await newPair(tx);
      const commentAlone = codeOf(
        await run(
          tx,
          "update matching.introductions set decline_comment = 'Why not' where id = $1",
          [await approved(tx, fourth)],
        ),
      );
      const fifth = await newPair(tx);
      const id = await approved(tx, fifth);
      const ok = detailOf(
        await run(
          tx,
          decline(
            ", decline_reason_code = 'pre_existing_relationship', decline_comment = 'We know them'",
          ),
          [id, fifth.advertiser],
        ),
      );
      const rewrite = detailOf(
        await run(
          tx,
          "update matching.introductions set decline_comment = 'Another reason' where id = $1",
          [id],
        ),
      );
      const otherSide = detailOf(
        await run(
          tx,
          "update matching.introductions set declining_side = 'creator' where id = $1",
          [id],
        ),
      );
      const emptied = detailOf(
        await run(
          tx,
          "update matching.introductions set decline_comment = null where id = $1",
          [id],
        ),
      );
      return {
        noReason,
        agentDecline,
        reasonless,
        commentAlone,
        ok,
        rewrite,
        otherSide,
        emptied,
      };
    });
    expect(outcome).toEqual({
      noReason: `${CHECK_VIOLATION} introduction_party_decline_incomplete`,
      agentDecline: `${CHECK_VIOLATION} introduction_party_decline_incomplete`,
      reasonless: CHECK_VIOLATION,
      commentAlone: CHECK_VIOLATION,
      ok: "ok",
      rewrite: `${NOT_IN_PREREQUISITE_STATE} introduction_write_once`,
      otherSide: `${NOT_IN_PREREQUISITE_STATE} introduction_write_once`,
      emptied: "ok",
    });
  });
});

describe("L4A-T1 the two lists (04 §5.6; 13 RG82, RG83; 11 RG92; D78)", () => {
  it("L4A-T1 keeps lists A and B disjoint: separate tables, a code of one refused as a reason of the other (23503), declined_by_party in A alone", async () => {
    const outcome = await scenario(async (tx) => {
      // written directly (no transition): only the foreign keys of the two lists answer
      const pair = await newPair(tx);
      const insert =
        "insert into matching.introductions (reference, origin, advertiser_account_id, " +
        "creator_account_id, advertiser_country_at_intro, creator_country_at_intro, sla_due_at, " +
        "status, rejection_reason_code, declining_side, decline_reason_code, declined_at, " +
        "declined_by_account_id) values ($1, 'brand_contact_request', $2, $3, 'FR', 'FR', now(), " +
        "'rejected', $4, $5::matching.party_side, $6, $7::timestamptz, $8::uuid)";
      const listB = codeOf(
        await run(tx, insert, [
          nextReference(),
          pair.advertiser,
          pair.creator,
          "not_relevant",
          null,
          null,
          null,
          null,
        ]),
      );
      const listA = codeOf(
        await run(tx, insert, [
          nextReference(),
          pair.advertiser,
          pair.creator,
          "declined_by_party",
          "creator",
          "off_brief",
          "2099-01-01T00:00:00Z",
          pair.creator,
        ]),
      );
      const control = codeOf(
        await run(tx, insert, [
          nextReference(),
          pair.advertiser,
          pair.creator,
          "declined_by_party",
          "creator",
          "not_relevant",
          "2099-01-01T00:00:00Z",
          pair.creator,
        ]),
      );
      const [codes] = await tx<{ shared: string[]; marker: string[] }[]>`
        select array(select code from matching.rejection_reasons
                      intersect select code from matching.decline_reasons order by 1) as shared,
               array(select code from matching.rejection_reasons where applies_to = 'party'
                      union all
                     select code from matching.decline_reasons where code = 'declined_by_party')
                 as marker`;
      return { listB, listA, control, codes };
    });
    expect(outcome).toEqual({
      listB: FOREIGN_KEY_VIOLATION,
      listA: FOREIGN_KEY_VIOLATION,
      control: "ok",
      // the spelling `other` exists in both lists by the specifications (13 RG83, RG82): two
      // distinct rows of two tables, never interchangeable (the foreign keys above)
      codes: { shared: ["other"], marker: ["declined_by_party"] },
    });
  });

  it("L4A-T1 loads list A as 13 RG83 and 11 RG92 (correctable or not, the rate reasons inactive under D78, the neutral reasons of 0412) and list B as 13 RG82", async () => {
    const outcome = await scenario(async (tx) => ({
      a: await tx<Row[]>`
        select code, applies_to, is_correctable, requires_comment, is_active
          from matching.rejection_reasons order by position`,
      b: await tx<Row[]>`
        select code, available_to_side, triggers_internal_task, requires_comment, is_active
          from matching.decline_reasons order by sort_order`,
    }));
    const a = (
      code: string,
      appliesTo: string,
      correctable: boolean,
      comment = false,
      active = true,
    ) => ({
      code,
      applies_to: appliesTo,
      is_correctable: correctable,
      requires_comment: comment,
      is_active: active,
    });
    const contact = "brand_contact_request";
    const application = "creator_application";
    expect(outcome.a).toEqual([
      a("off_brief", contact, true),
      a("budget_mismatch", contact, true, false, false),
      a("motive_insufficient", contact, true),
      a("contact_details_in_text", contact, true),
      a("campaign_closed", contact, true),
      a("creator_unavailable", contact, false),
      a("duplicate", contact, false),
      a("account_unavailable", contact, false),
      a("suspected_circumvention", contact, false),
      a("other", contact, false, true),
      // 0412 (L4AS-1, a1): the neutral reason of each list, read by a party attached in the queue
      a("not_retained", contact, false),
      a("application_off_brief", application, true),
      a("application_contact_details", application, true),
      a("application_motive_insufficient", application, true),
      a("application_formats_mismatch", application, true),
      a("application_rate_mismatch", application, true, false, false),
      a("application_profile_outdated", application, true),
      a("application_audience_mismatch", application, false),
      a("application_already_in_progress", application, false),
      a("application_unlawful_content", application, false),
      a("application_other", application, false, true),
      a("application_not_retained", application, false),
      a("declined_by_party", "party", false),
    ]);
    expect(outcome.b).toEqual(
      [
        "not_available",
        "not_relevant",
        "terms_not_suitable",
        "pre_existing_relationship",
        "no_longer_interested",
        "other",
      ].map((code) => ({
        code,
        available_to_side: "any",
        triggers_internal_task: code === "pre_existing_relationship",
        requires_comment: false,
        is_active: true,
      })),
    );
  });
});

describe("L4A-T1 the counter, the queue, the codes and the foreign keys (modele §2, §5, §11)", () => {
  it("L4A-T1 increments the yearly counter of the references under its row lock, within its bounds", async () => {
    const outcome = await scenario(async (tx) => {
      await tx`insert into matching.reference_counters (year, last_value) values (2097, 0)`;
      const first = await tx<{ last_value: string }[]>`
        update matching.reference_counters set last_value = last_value + 1
         where year = 2097 returning last_value`;
      const second = await tx<{ last_value: string }[]>`
        update matching.reference_counters set last_value = last_value + 1
         where year = 2097 returning last_value`;
      return {
        values: [first[0]?.last_value, second[0]?.last_value].map(Number),
        badYear: codeOf(
          await run(
            tx,
            "insert into matching.reference_counters values (1999, 0)",
          ),
        ),
        overflow: codeOf(
          await run(
            tx,
            "insert into matching.reference_counters values (2096, 1000000)",
          ),
        ),
      };
    });
    expect(outcome).toEqual({
      values: [1, 2],
      badYear: CHECK_VIOLATION,
      overflow: CHECK_VIOLATION,
    });
  });

  it("L4A-T1 registers the queue introductions with its lock and its delay (240 / 480 min, escalation 480, final)", async () => {
    const rows = await scenario(
      (tx) => tx<Row[]>`
        select q.label_key, q.handled_by_roles::text[] as roles, q.allows_bulk_action as bulk,
               q.has_lock as lock, p.target_claim_minutes as claim,
               p.target_decision_minutes as decision, p.escalate_after_minutes as escalate,
               p.is_provisional as provisional
          from backoffice.queues q
          join backoffice.sla_policies p on p.queue_code = q.code
         where q.code = 'introductions'`,
    );
    expect(rows).toEqual([
      {
        label_key: "queue.introductions",
        roles: ["agent", "admin"],
        bulk: false,
        lock: true,
        claim: 240,
        decision: 480,
        escalate: 480,
        provisional: false,
      },
    ]);
  });

  // 0407 (L4A line 07) adds the 19th: the refusals of the door, on the caller's account, never exported;
  // 0408 (L4A line 08) adds the 20th: the re-acceptance of a party under new CGU (13 RG68)
  it("L4A-T1 loads the 21 introduction.* codes (0431: renewal_authorised); the lock, the first examination and the authorisation of a renewal never exported (modele §11)", async () => {
    const rows = await scenario(
      (tx) => tx<{ line: string }[]>`
        select code || ' ' || domain || '/' || subject_type || '/' || severity || '/' ||
               export_class as line
          from audit.event_types where code like 'introduction.%' order by code`,
    );
    const line = (
      code: string,
      severity: string,
      exportClass = "exported",
      subject = "introduction",
    ) => `introduction.${code} matching/${subject}/${severity}/${exportClass}`;
    const third = "excluded_third_party";
    expect(rows.map((row) => row.line).sort()).toEqual(
      [
        line("created", "info"),
        line("claimed", "info", third),
        line("claim_released", "info", third),
        line("claim_expired", "info", third),
        line("reviewed", "sensitive", third),
        line("approved", "sensitive"),
        line("rejected", "sensitive"),
        line("party_accepted", "sensitive"),
        line("party_reaccepted", "sensitive"),
        line("party_declined", "sensitive"),
        line("identity_revealed", "critical"),
        line("withdrawn", "info"),
        line("expired", "info"),
        line("reassigned", "sensitive"),
        line("reminder_sent", "info"),
        line("email_delivered", "info"),
        line("email_failed", "sensitive"),
        line("batch_created", "info", "exported", "introduction_batch"),
        line("cap_reached", "info", "exported", "account"),
        line("open_refused", "sensitive", third, "account"),
        // 0431 (l4e/modele.md §2): an administrator's authorisation of a renewal
        line("renewal_authorised", "sensitive", third),
      ].sort(),
    );
  });

  it("L4A-T1 binds introduction_id of an ownership assignment and of an acceptance at the screen to an introduction (23503 for an unknown one)", async () => {
    const outcome = await scenario(async (tx) => {
      const pair = await newPair(tx);
      const id = await approved(tx, pair);
      const version = await termsVersion(tx);
      const assign =
        "insert into backoffice.ownership_assignments (introduction_id, agent_account_id, " +
        "reason_code) values ($1, $2, 'introduction_approved')";
      const accept =
        "insert into identity.terms_acceptances (account_id, terms_version_id, content_hash, " +
        "channel, introduction_id, locale) values ($1, $2, decode(repeat('00', 32), 'hex'), " +
        "'introduction_screen', $3, $4)";
      return {
        unknownAssignment: codeOf(
          await run(tx, assign, [randomUUID(), agentA]),
        ),
        assignment: codeOf(await run(tx, assign, [id, agentA])),
        unknownAcceptance: codeOf(
          await run(tx, accept, [
            pair.creator,
            version.id,
            randomUUID(),
            version.locale,
          ]),
        ),
        acceptance: codeOf(
          await run(tx, accept, [pair.creator, version.id, id, version.locale]),
        ),
      };
    });
    expect(outcome).toEqual({
      unknownAssignment: FOREIGN_KEY_VIOLATION,
      assignment: "ok",
      unknownAcceptance: FOREIGN_KEY_VIOLATION,
      acceptance: "ok",
    });
  });

  it("L4A-T1 declares the five tables of 0401 with exactly their columns (TM11)", async () => {
    const catalogue = await scenario(
      (tx) => tx<{ name: string; columns: string[] }[]>`
        select c.relname as name, array_agg(a.attname::text order by a.attname) as columns
          from pg_catalog.pg_class c
          join pg_catalog.pg_attribute a on a.attrelid = c.oid and a.attnum > 0 and not a.attisdropped
         where c.oid = any (${[...TABLES]}::regclass[])
         group by c.relname order by c.relname`,
    );
    const declared = matchingColumns();
    expect(catalogue).toHaveLength(5);
    for (const row of catalogue) {
      expect([...(declared[row.name] ?? [])].sort()).toEqual(
        [...row.columns].sort(),
      );
    }
  });
});
