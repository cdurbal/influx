// L4A line 02 — the submissions, the drafts and the caps of the applications, 0402 (jalons/l4a/02.md;
// jalons/l4a/modele.md §3, §4, §6, §9; 04 §5.6 amended; 11 RG52, RG62 to RG67, RG70; D78).
//   L4A-T2  interest_submissions and their formats read by their author alone, written by no member,
//           append-only but for the erasure; no amount, currency nor rate (D78); the drafts the author
//           creator's alone, no agent right; the shape of a submission, its party, its attempt (RG67);
//           P1, P2 and P3 held by conditional UPDATEs of matching.count_application(), never a
//           count(*): only creator_application counts, a revealed, rejected, withdrawn or expired one
//           gives its place back, a proposal or a contact request never counts; the six settings and
//           their ranges; the counter of a campaign written by influx_intro_owner alone, its date kept;
//           TM11; two committed races at the last rank (P3 of a campaign, P1 of a creator).
// The rolled-back cases run as the local superuser, which writes the fixtures outside any door (0407
// comes later) and acts as apps/api does; a door is played by influx_intro_owner with rights granted
// inside the transaction. The races commit, on connections of their own, and their rows leave the
// stack when the file ends (the accounts stay, as in every file that commits members).
import {
  accountIdOf,
  CAMPAIGN_IDS,
  connectAsLocalSuperuser,
  inRolledBackTransaction,
  SUBMISSION_IDS,
} from "@influx/test-kit/db";
import { randomInt, randomUUID } from "node:crypto";
import type postgres from "postgres";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  campaignsColumns,
  matchingColumns,
} from "../src/db/schema/introspection.ts";
import {
  actAsInternal,
  actAsMember,
  localSuperuser,
  lockWaitersBehind,
  testDataSet,
} from "./support.ts";

type Tx = postgres.TransactionSql;
type Sql = postgres.Sql | postgres.TransactionSql;
type Row = Record<string, unknown>;
type Parameter = postgres.ParameterOrJSON<never> | null | undefined;

const CHECK_VIOLATION = "23514";
const UNIQUE_VIOLATION = "23505";
const INSUFFICIENT_PRIVILEGE = "42501";
const NOT_IN_PREREQUISITE_STATE = "55000";

const agentA = accountIdOf("agent", "a");
const adminA = accountIdOf("admin", "a");
const creatorA = accountIdOf("creator", "a");
const creatorB = accountIdOf("creator", "b");

const TABLES = [
  "matching.application_draft_formats",
  "matching.application_drafts",
  "matching.application_quotas",
  "matching.interest_submission_formats",
  "matching.interest_submissions",
] as const;

const PITCH =
  "An L4A T2 pitch, written for a campaign of the test stack, long enough for the hundred and " +
  "twenty characters every submission requires.";

const CAP_KEYS = {
  creator: "application_max_active_per_creator",
  window: "application_max_new_per_creator_24h",
  attempts: "application_max_per_creator_campaign",
  campaign: "application_max_active_per_campaign",
} as const;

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
  return `MER-2097-${String(sequence % 1000000).padStart(6, "0")}`;
}

async function newAccount(
  sql: Sql,
  role: "creator" | "advertiser",
): Promise<string> {
  const id = randomUUID();
  await sql`
    insert into identity.accounts
      (id, auth_user_id, email, email_verified_at, country_code, preferred_language, display_name,
       is_adult_attested, adult_attested_at, declared_status)
    values (${id}, ${randomUUID()}, ${`l4a-t2-${id}@example.test`}, now(), 'FR', 'fr',
            'L4A T2 Person', true, now(),
            ${role === "creator" ? "individual" : "business"})`;
  await sql`insert into identity.account_roles (account_id, role) values (${id}, ${role})`;
  if (role === "advertiser") {
    // a campaign hangs on the profile of its brand (draft)
    await sql`
      insert into profiles.advertiser_profiles (account_id, legal_name)
      values (${id}, 'L4A T2 Brand')`;
  }
  return id;
}

/** A campaign of `advertiser`, its own cap or none (the setting then holds, P3). */
async function newCampaign(
  sql: Sql,
  advertiser: string,
  maxApplications: number | null = null,
): Promise<string> {
  const [row] = await sql<{ id: string }[]>`
    insert into campaigns.campaigns (advertiser_account_id, title, max_applications)
    values (${advertiser}, 'L4A T2 campaign', ${maxApplications})
    returning id`;
  return String(row?.id);
}

const INSERT_APPLICATION =
  "insert into matching.introductions (reference, origin, advertiser_account_id, creator_account_id, " +
  "campaign_id, advertiser_country_at_intro, creator_country_at_intro, status, sla_due_at) " +
  "values ($1, 'creator_application', $2, $3, $4, 'FR', 'FR', 'pending_review', " +
  "'2099-01-01T00:00:00Z') returning id";

/** An application of `creator` on `campaign` of `advertiser`, in the queue; its outcome. */
function apply(
  tx: Tx,
  advertiser: string,
  creator: string,
  campaign: string,
): Promise<Outcome<{ id: string }>> {
  return run<{ id: string }>(tx, INSERT_APPLICATION, [
    nextReference(),
    advertiser,
    creator,
    campaign,
  ]);
}

async function applied(
  tx: Tx,
  advertiser: string,
  creator: string,
  campaign: string,
): Promise<string> {
  const [row] = rowsOf(await apply(tx, advertiser, creator, campaign));
  return String(row?.id);
}

async function termsVersion(sql: Sql): Promise<string> {
  const [row] = await sql<{ id: string }[]>`
    select v.id from identity.terms_versions v
     where v.document_kind = 'terms_of_service'
     order by v.effective_from desc, v.id limit 1`;
  if (row === undefined) throw new Error("no terms version in the stack");
  return row.id;
}

const INSERT_SUBMISSION =
  "insert into matching.interest_submissions (introduction_id, submitted_by_account_id, " +
  "submitted_by_role, kind, campaign_id, attempt_no, pitch, available_on_period, terms_version_id) " +
  "values ($1, $2, $3, $4, $5, $6, $7, $8, $9) returning id";

type Submission = {
  introduction: string;
  author: string;
  role: "creator" | "advertiser";
  kind: "creator_application" | "brand_contact_request";
  campaign: string | null;
  attempt: number | null;
  pitch?: string;
  available?: boolean | null;
  terms: string;
};

function submit(tx: Tx, s: Submission): Promise<Outcome<{ id: string }>> {
  return run<{ id: string }>(tx, INSERT_SUBMISSION, [
    s.introduction,
    s.author,
    s.role,
    s.kind,
    s.campaign,
    s.attempt,
    s.pitch ?? PITCH,
    s.available !== undefined
      ? s.available
      : s.kind === "creator_application"
        ? true
        : null,
    s.terms,
  ]);
}

const CLAIM =
  "update matching.introductions set status = 'in_review', claimed_by_agent_id = $2, " +
  "claimed_at = now(), claim_expires_at = now() + interval '4 hours' where id = $1";
const REJECT =
  "update matching.introductions set status = 'rejected', rejection_reason_code = $2, " +
  "decided_at = now() where id = $1";
const APPROVE =
  "update matching.introductions set status = 'approved', owner_agent_id = $2, decided_at = now() " +
  "where id = $1";

async function rejectedWith(tx: Tx, id: string, reason: string): Promise<void> {
  rowsOf(await run(tx, CLAIM, [id, agentA]));
  rowsOf(await run(tx, REJECT, [id, reason]));
}

async function counters(
  sql: Sql,
  creator: string,
  campaign: string,
): Promise<{
  creator: number | null;
  recent: number | null;
  campaign: number;
}> {
  const [row] = await sql<
    { creator: number | null; recent: number | null; campaign: number }[]
  >`
    select (select q.active_applications_count from matching.application_quotas q
             where q.creator_account_id = ${creator}) as creator,
           (select cardinality(q.recent_submitted_at) from matching.application_quotas q
             where q.creator_account_id = ${creator}) as recent,
           (select c.active_applications_count from campaigns.campaigns c
             where c.id = ${campaign}) as campaign`;
  return {
    creator: row?.creator ?? null,
    recent: row?.recent ?? null,
    campaign: Number(row?.campaign),
  };
}

async function setSetting(tx: Tx, key: string, value: number): Promise<void> {
  await tx`update backoffice.operational_settings set value = to_jsonb(${value}::int) where key = ${key}`;
}

const creatorContext = (accountId: string) => ({
  accountId,
  role: "creator" as const,
  aal: "aal1" as const,
});
const advertiserContext = (accountId: string) => ({
  accountId,
  role: "advertiser" as const,
  aal: "aal1" as const,
});

// the rights --------------------------------------------------------------------------------------

describe("L4A-T2 the rights of the submissions and the drafts (modele §3; D78)", () => {
  it("L4A-T2 holds no member right on a submission nor its formats (read through the projection, 0408), no quota right; agents and admins hold no right on the five tables; count_application() executable by nobody", async () => {
    const outcome = await scenario(async (tx) => {
      const read = async (
        role: "influx_advertiser" | "influx_creator",
        accountId: string,
      ) =>
        actAsMember(
          tx,
          role,
          role === "influx_creator"
            ? creatorContext(accountId)
            : advertiserContext(accountId),
          async () => ({
            submissions: codeOf(
              await run(tx, "select id from matching.interest_submissions"),
            ),
            formats: codeOf(
              await run(
                tx,
                "select format_code from matching.interest_submission_formats",
              ),
            ),
            insert: codeOf(
              await run(
                tx,
                "insert into matching.interest_submission_formats (submission_id, network_code, " +
                  "format_code) values ($1, 'instagram', 'instagram_story')",
                [SUBMISSION_IDS.creatorA],
              ),
            ),
            quotas: codeOf(
              await run(tx, "select 1 from matching.application_quotas"),
            ),
          }),
        );
      const internal: Record<string, string[]> = {};
      for (const role of ["influx_agent", "influx_admin"] as const) {
        internal[role] = await actAsInternal(
          tx,
          role,
          {
            accountId: role === "influx_agent" ? agentA : adminA,
            role: role === "influx_agent" ? "agent" : "admin",
            aal: "aal2",
          },
          async () => {
            const codes: string[] = [];
            for (const table of TABLES) {
              codes.push(codeOf(await run(tx, `select 1 from ${table}`)));
            }
            return codes;
          },
        );
      }
      const [execute] = await tx<{ any: boolean }[]>`
        select bool_or(pg_catalog.has_function_privilege(r, 'matching.count_application()',
                                                         'EXECUTE')) as any
          from unnest(array['influx_advertiser', 'influx_creator', 'influx_agent', 'influx_admin',
                            'influx_app', 'anon', 'authenticated', 'service_role']) as r`;
      return {
        creatorA: await read("influx_creator", creatorA),
        advertiserA: await read(
          "influx_advertiser",
          accountIdOf("advertiser", "a"),
        ),
        advertiserB: await read(
          "influx_advertiser",
          accountIdOf("advertiser", "b"),
        ),
        internal,
        execute: execute?.any,
      };
    });
    expect(outcome).toEqual({
      creatorA: {
        submissions: INSUFFICIENT_PRIVILEGE,
        formats: INSUFFICIENT_PRIVILEGE,
        insert: INSUFFICIENT_PRIVILEGE,
        quotas: INSUFFICIENT_PRIVILEGE,
      },
      advertiserA: {
        submissions: INSUFFICIENT_PRIVILEGE,
        formats: INSUFFICIENT_PRIVILEGE,
        insert: INSUFFICIENT_PRIVILEGE,
        quotas: INSUFFICIENT_PRIVILEGE,
      },
      advertiserB: {
        submissions: INSUFFICIENT_PRIVILEGE,
        formats: INSUFFICIENT_PRIVILEGE,
        insert: INSUFFICIENT_PRIVILEGE,
        quotas: INSUFFICIENT_PRIVILEGE,
      },
      internal: {
        influx_agent: Array(5).fill(INSUFFICIENT_PRIVILEGE),
        influx_admin: Array(5).fill(INSUFFICIENT_PRIVILEGE),
      },
      execute: false,
    });
  });

  it("L4A-T2 carries no amount, currency, rate, budget nor price column on the five tables nor in the counter of a campaign (D78)", async () => {
    const columns = await scenario(
      (tx) => tx<{ name: string }[]>`
        select a.attrelid::regclass::text || '.' || a.attname as name
          from pg_catalog.pg_attribute a
         where a.attrelid = any (${[...TABLES, "campaigns.campaigns"]}::regclass[])
           and a.attnum > 0 and not a.attisdropped
           and (a.attname ~ '(amount|currency|rate|price|budget|fee|commission|minor)'
                and a.attname not like 'budget_band%')
           and (a.attrelid <> 'campaigns.campaigns'::regclass
                or a.attname like '%application%')`,
    );
    expect(columns).toEqual([]);
  });

  it("L4A-T2 keeps a draft and its formats to their author creator: own rows read and deleted, written through save_application_draft only (0418), another's never seen, a format of its network, deleted with the draft; no brand nor agent right", async () => {
    const outcome = await scenario(async (tx) => {
      // l4b/modele.md §3 (0418): the creator writes through save_application_draft(); here the
      // migration role writes the rows the creator then reads and deletes (EC-L4B-01-3)
      await tx`
        insert into matching.application_drafts (creator_account_id, campaign_id, pitch)
        values (${creatorA}, ${CAMPAIGN_IDS.a}, 'short on purpose'),
               (${creatorB}, ${CAMPAIGN_IDS.a}, null)`;
      await tx`
        insert into matching.application_draft_formats
          (creator_account_id, campaign_id, network_code, format_code)
        values (${creatorA}, ${CAMPAIGN_IDS.a}, 'youtube', 'youtube_short'),
               (${creatorA}, ${CAMPAIGN_IDS.a}, 'tiktok', 'ugc_video')`;
      const offNetwork = detailOf(
        await run(
          tx,
          "insert into matching.application_draft_formats (creator_account_id, campaign_id, " +
            "network_code, format_code) values ($1, $2, 'tiktok', 'instagram_reel')",
          [creatorA, CAMPAIGN_IDS.a],
        ),
      );
      const asCreator = await actAsMember(
        tx,
        "influx_creator",
        creatorContext(creatorA),
        async () => {
          const insert = codeOf(
            await run(
              tx,
              "insert into matching.application_drafts (creator_account_id, campaign_id, pitch) " +
                "values ($1, $2, 'short on purpose')",
              [creatorA, CAMPAIGN_IDS.b],
            ),
          );
          const forOther = codeOf(
            await run(
              tx,
              "insert into matching.application_drafts (creator_account_id, campaign_id) " +
                "values ($1, $2)",
              [creatorB, CAMPAIGN_IDS.b],
            ),
          );
          const format = codeOf(
            await run(
              tx,
              "insert into matching.application_draft_formats (creator_account_id, campaign_id, " +
                "network_code, format_code) values ($1, $2, 'instagram', 'instagram_reel')",
              [creatorA, CAMPAIGN_IDS.a],
            ),
          );
          const seen = rowsOf<{ creator_account_id: string }>(
            await run(
              tx,
              "select creator_account_id from matching.application_drafts",
            ),
          ).map((row) => row.creator_account_id);
          const update = codeOf(
            await run(
              tx,
              "update matching.application_drafts set pitch = 'x' where creator_account_id = $1",
              [creatorA],
            ),
          );
          const deleted = rowsOf(
            await run(
              tx,
              "delete from matching.application_drafts where campaign_id = $1 returning 1",
              [CAMPAIGN_IDS.a],
            ),
          ).length;
          const formatsLeft = rowsOf(
            await run(
              tx,
              "select 1 from matching.application_draft_formats where campaign_id = $1",
              [CAMPAIGN_IDS.a],
            ),
          ).length;
          return {
            insert,
            forOther,
            format,
            seen: [...new Set(seen)],
            update,
            deleted,
            formatsLeft,
          };
        },
      );
      const [left] = await tx<{ other: number }[]>`
        select count(*)::int as other from matching.application_drafts
         where creator_account_id = ${creatorB} and campaign_id = ${CAMPAIGN_IDS.a}`;
      const asBrand = await actAsMember(
        tx,
        "influx_advertiser",
        advertiserContext(accountIdOf("advertiser", "b")),
        async () =>
          codeOf(await run(tx, "select 1 from matching.application_drafts")),
      );
      return { offNetwork, ...asCreator, other: left?.other, asBrand };
    });
    expect(outcome).toEqual({
      offNetwork: `${CHECK_VIOLATION} offered_format`,
      insert: INSUFFICIENT_PRIVILEGE,
      forOther: INSUFFICIENT_PRIVILEGE,
      format: INSUFFICIENT_PRIVILEGE,
      seen: [creatorA],
      update: INSUFFICIENT_PRIVILEGE,
      deleted: 1,
      formatsLeft: 0,
      other: 1,
      asBrand: INSUFFICIENT_PRIVILEGE,
    });
  });
});

// the submissions ---------------------------------------------------------------------------------

describe("L4A-T2 the shape of a submission (04 §5.6 amended, modele §4, 11 RG67)", () => {
  it("L4A-T2 refuses a short pitch, an application without its availability, a request carrying an attempt, a role of another kind, an author or a campaign other than the introduction's, a second one of a kind (23514, 23505), and a format of another network", async () => {
    const outcome = await scenario(async (tx) => {
      const terms = await termsVersion(tx);
      const advertiser = await newAccount(tx, "advertiser");
      const creator = await newAccount(tx, "creator");
      const campaign = await newCampaign(tx, advertiser);
      const other = await newCampaign(tx, advertiser);
      const id = await applied(tx, advertiser, creator, campaign);
      const application: Submission = {
        introduction: id,
        author: creator,
        role: "creator",
        kind: "creator_application",
        campaign,
        attempt: 1,
        terms,
      };
      const request: Submission = {
        introduction: id,
        author: advertiser,
        role: "advertiser",
        kind: "brand_contact_request",
        campaign: null,
        attempt: null,
        terms,
      };
      const codes = {
        shortPitch: codeOf(
          await submit(tx, { ...application, pitch: "Too short." }),
        ),
        unavailable: codeOf(
          await submit(tx, { ...application, available: false }),
        ),
        requestAttempt: codeOf(await submit(tx, { ...request, attempt: 1 })),
        wrongRole: codeOf(
          await submit(tx, { ...application, role: "advertiser" }),
        ),
        wrongAuthor: detailOf(
          await submit(tx, { ...application, author: creatorB }),
        ),
        wrongCampaign: detailOf(
          await submit(tx, { ...application, campaign: other }),
        ),
        wrongAdvertiser: detailOf(
          await submit(tx, {
            ...request,
            author: accountIdOf("advertiser", "a"),
          }),
        ),
        application: codeOf(await submit(tx, application)),
        request: codeOf(await submit(tx, request)),
        second: codeOf(await submit(tx, request)),
      };
      const [row] = await tx<{ id: string }[]>`
        select id from matching.interest_submissions
         where introduction_id = ${id} and kind = 'creator_application'`;
      const format = (network: string, code: string) =>
        run(
          tx,
          "insert into matching.interest_submission_formats (submission_id, network_code, " +
            "format_code) values ($1, $2, $3)",
          [row?.id, network, code],
        );
      return {
        ...codes,
        ugc: codeOf(await format("youtube", "ugc_video")),
        ownNetwork: codeOf(await format("instagram", "instagram_reel")),
        offNetwork: detailOf(await format("tiktok", "instagram_post")),
      };
    });
    expect(outcome).toEqual({
      shortPitch: CHECK_VIOLATION,
      unavailable: CHECK_VIOLATION,
      requestAttempt: CHECK_VIOLATION,
      wrongRole: CHECK_VIOLATION,
      wrongAuthor: `${CHECK_VIOLATION} submission_party`,
      wrongCampaign: `${CHECK_VIOLATION} submission_party`,
      wrongAdvertiser: `${CHECK_VIOLATION} submission_party`,
      application: "ok",
      request: "ok",
      second: UNIQUE_VIOLATION,
      ugc: "ok",
      ownNetwork: "ok",
      offNetwork: `${CHECK_VIOLATION} offered_format`,
    });
  });

  it("L4A-T2 opens a second and last attempt after a refusal with a correctable reason only; a non-correctable refusal or a withdrawal opens none, a third is refused, and the setting at 1 refuses the second", async () => {
    const outcome = await scenario(async (tx) => {
      const terms = await termsVersion(tx);
      const advertiser = await newAccount(tx, "advertiser");
      const attempt = async (
        creator: string,
        campaign: string,
        no: number,
      ): Promise<string> => {
        const id = await applied(tx, advertiser, creator, campaign);
        const answer = detailOf(
          await submit(tx, {
            introduction: id,
            author: creator,
            role: "creator",
            kind: "creator_application",
            campaign,
            attempt: no,
            terms,
          }),
        );
        if (answer !== "ok") {
          // the door writes both or neither: the introduction of a refused attempt leaves the triplet
          rowsOf(
            await run(
              tx,
              "update matching.introductions set status = 'withdrawn', withdrawn_by_side = 'creator' where id = $1",
              [id],
            ),
          );
        }
        return answer;
      };
      const firstOf = async (creator: string, campaign: string) => {
        const id = await applied(tx, advertiser, creator, campaign);
        rowsOf(
          await submit(tx, {
            introduction: id,
            author: creator,
            role: "creator",
            kind: "creator_application",
            campaign,
            attempt: 1,
            terms,
          }),
        );
        return id;
      };
      const codes: Record<string, string> = {};
      // no first attempt at all
      const lone = await newAccount(tx, "creator");
      codes.withoutFirst = await attempt(
        lone,
        await newCampaign(tx, advertiser),
        2,
      );
      // a refusal with a reason that cannot be corrected
      const final = await newAccount(tx, "creator");
      const finalCampaign = await newCampaign(tx, advertiser);
      await rejectedWith(
        tx,
        await firstOf(final, finalCampaign),
        "application_audience_mismatch",
      );
      codes.notCorrectable = await attempt(final, finalCampaign, 2);
      // a withdrawal
      const gone = await newAccount(tx, "creator");
      const goneCampaign = await newCampaign(tx, advertiser);
      rowsOf(
        await run(
          tx,
          "update matching.introductions set status = 'withdrawn', withdrawn_by_side = 'creator' where id = $1",
          [await firstOf(gone, goneCampaign)],
        ),
      );
      codes.withdrawn = await attempt(gone, goneCampaign, 2);
      // a correctable refusal: the second, then no third
      const fixer = await newAccount(tx, "creator");
      const fixerCampaign = await newCampaign(tx, advertiser);
      await rejectedWith(
        tx,
        await firstOf(fixer, fixerCampaign),
        "application_profile_outdated",
      );
      codes.third = await attempt(fixer, fixerCampaign, 3);
      codes.second = await attempt(fixer, fixerCampaign, 2);
      // the setting at 1: the correctable refusal opens nothing more
      const capped = await newAccount(tx, "creator");
      const cappedCampaign = await newCampaign(tx, advertiser);
      await rejectedWith(
        tx,
        await firstOf(capped, cappedCampaign),
        "application_profile_outdated",
      );
      await setSetting(tx, CAP_KEYS.attempts, 1);
      codes.settingAtOne = await attempt(capped, cappedCampaign, 2);
      return codes;
    });
    expect(outcome).toEqual({
      withoutFirst: `${CHECK_VIOLATION} application_second_attempt`,
      notCorrectable: `${CHECK_VIOLATION} application_second_attempt`,
      withdrawn: `${CHECK_VIOLATION} application_second_attempt`,
      third: `${CHECK_VIOLATION} application_max_per_creator_campaign`,
      second: "ok",
      settingAtOne: `${CHECK_VIOLATION} application_max_per_creator_campaign`,
    });
  });

  it("L4A-T2 keeps a submission and its formats append-only (55000): the erasure alone empties the texts and stamps erased_at, nothing else; a door's instant is the base's", async () => {
    const outcome = await scenario(async (tx) => {
      const terms = await termsVersion(tx);
      const advertiser = await newAccount(tx, "advertiser");
      const creator = await newAccount(tx, "creator");
      const campaign = await newCampaign(tx, advertiser);
      const id = await applied(tx, advertiser, creator, campaign);
      await tx.unsafe(
        "grant select, insert, update, delete on matching.interest_submissions, " +
          "matching.interest_submission_formats to influx_intro_owner, influx_privacy_definer",
      );
      await tx.unsafe(
        "grant usage on schema matching to influx_privacy_definer",
      );
      await tx.unsafe(
        "grant select on matching.introductions, matching.rejection_reasons to influx_intro_owner",
      );
      // check_offered_format() is SECURITY INVOKER: the door reads the formats
      await tx.unsafe(
        "grant usage on schema reference to influx_intro_owner, influx_privacy_definer",
      );
      await tx.unsafe(
        "grant select on reference.formats to influx_intro_owner, influx_privacy_definer",
      );
      for (const table of [
        "introductions",
        "interest_submissions",
        "interest_submission_formats",
      ]) {
        await tx.unsafe(
          `create policy l4a_t2_door on matching.${table} for all ` +
            "to influx_intro_owner, influx_privacy_definer using (true) with check (true)",
        );
      }
      // the door (0407) writes the application: its instant and its erasure are the base's
      await tx.unsafe("set local role influx_intro_owner");
      const [born] = rowsOf<{ id: string; fresh: boolean; erased: boolean }>(
        await run(
          tx,
          "insert into matching.interest_submissions (introduction_id, submitted_by_account_id, " +
            "submitted_by_role, kind, campaign_id, attempt_no, pitch, available_on_period, " +
            "terms_version_id, created_at) values ($1, $2, 'creator', 'creator_application', $3, 1, " +
            "$4, true, $5, '2000-01-01T00:00:00Z') " +
            "returning id, created_at > now() - interval '1 minute' as fresh, erased_at is null as erased",
          [id, creator, campaign, PITCH, terms],
        ),
      );
      rowsOf(
        await run(
          tx,
          "insert into matching.interest_submission_formats (submission_id, network_code, " +
            "format_code) values ($1, 'instagram', 'instagram_reel')",
          [born?.id],
        ),
      );
      const submission = String(born?.id);
      const doorWrites = {
        pitch: detailOf(
          await run(
            tx,
            "update matching.interest_submissions set pitch = $2 where id = $1",
            [submission, `${PITCH} Again.`],
          ),
        ),
        erasure: detailOf(
          await run(
            tx,
            "update matching.interest_submissions set pitch = null, concept = null, " +
              "erased_at = now() where id = $1",
            [submission],
          ),
        ),
        delete: detailOf(
          await run(
            tx,
            "delete from matching.interest_submissions where id = $1",
            [submission],
          ),
        ),
        formatDelete: detailOf(
          await run(
            tx,
            "delete from matching.interest_submission_formats where submission_id = $1",
            [submission],
          ),
        ),
      };
      await tx.unsafe("reset role");
      await tx.unsafe("set local role influx_privacy_definer");
      const privacy = {
        erasureAndMore: detailOf(
          await run(
            tx,
            "update matching.interest_submissions set pitch = null, concept = null, " +
              "erased_at = now(), accepts_gift = true where id = $1",
            [submission],
          ),
        ),
        erasure: detailOf(
          await run(
            tx,
            "update matching.interest_submissions set pitch = null, concept = null, " +
              "erased_at = now() where id = $1",
            [submission],
          ),
        ),
        again: detailOf(
          await run(
            tx,
            "update matching.interest_submissions set erased_at = now() where id = $1",
            [submission],
          ),
        ),
        formatUpdate: detailOf(
          await run(
            tx,
            "update matching.interest_submission_formats set format_code = 'instagram_post' " +
              "where submission_id = $1",
            [submission],
          ),
        ),
      };
      await tx.unsafe("reset role");
      return {
        fresh: born?.fresh,
        erasedAtBirth: born?.erased,
        doorWrites,
        privacy,
      };
    });
    const APPEND_ONLY = `${NOT_IN_PREREQUISITE_STATE} submission_append_only`;
    expect(outcome).toEqual({
      fresh: true,
      erasedAtBirth: true,
      doorWrites: {
        pitch: APPEND_ONLY,
        erasure: APPEND_ONLY,
        delete: APPEND_ONLY,
        formatDelete: APPEND_ONLY,
      },
      privacy: {
        erasureAndMore: APPEND_ONLY,
        erasure: "ok",
        again: APPEND_ONLY,
        formatUpdate: APPEND_ONLY,
      },
    });
  });
});

// the counters ------------------------------------------------------------------------------------

describe("L4A-T2 the caps of the applications (modele §9, 11 RG62 to RG65, RG70)", () => {
  it("L4A-T2 P1: an application counts once for its creator and its campaign; at the setting, the next one is refused (23514 application_cap_reached) and writes nothing", async () => {
    const outcome = await scenario(async (tx) => {
      const advertiser = await newAccount(tx, "advertiser");
      const creator = await newAccount(tx, "creator");
      const campaigns = [
        await newCampaign(tx, advertiser),
        await newCampaign(tx, advertiser),
        await newCampaign(tx, advertiser),
      ] as const;
      const before = await counters(tx, creator, campaigns[0]);
      await applied(tx, advertiser, creator, campaigns[0]);
      const first = await counters(tx, creator, campaigns[0]);
      await setSetting(tx, CAP_KEYS.creator, 2);
      await applied(tx, advertiser, creator, campaigns[1]);
      const refused = await apply(tx, advertiser, creator, campaigns[2]);
      return {
        before,
        first,
        refused: detailOf(refused),
        after: await counters(tx, creator, campaigns[2]),
        rows: (
          await tx`select 1 from matching.introductions where creator_account_id = ${creator}`
        ).length,
      };
    });
    expect(outcome).toEqual({
      before: { creator: null, recent: null, campaign: 0 },
      first: { creator: 1, recent: 1, campaign: 1 },
      refused: `${CHECK_VIOLATION} ${CAP_KEYS.creator}`,
      after: { creator: 2, recent: 2, campaign: 0 },
      rows: 2,
    });
  });

  it("L4A-T2 P2: the window counts the applications of the last 24 hours, the older ones pruned when one is added; a withdrawal gives no new one back", async () => {
    const outcome = await scenario(async (tx) => {
      const advertiser = await newAccount(tx, "advertiser");
      const creator = await newAccount(tx, "creator");
      await tx`
        insert into matching.application_quotas (creator_account_id, recent_submitted_at)
        values (${creator}, array[now() - interval '23 hours', now() - interval '2 hours',
                                  now() - interval '1 hour', now() - interval '1 minute',
                                  now() - interval '25 hours', now() - interval '3 days']::timestamptz[])`;
      const campaign = async () => newCampaign(tx, advertiser);
      const fifth = await applied(tx, advertiser, creator, await campaign());
      const afterFifth = await counters(tx, creator, await campaign());
      rowsOf(
        await run(
          tx,
          "update matching.introductions set status = 'withdrawn', withdrawn_by_side = 'creator' where id = $1",
          [fifth],
        ),
      );
      const sixth = detailOf(
        await apply(tx, advertiser, creator, await campaign()),
      );
      return {
        afterFifth,
        sixth,
        after: await counters(tx, creator, await campaign()),
      };
    });
    expect(outcome).toEqual({
      afterFifth: { creator: 1, recent: 5, campaign: 0 },
      sixth: `${CHECK_VIOLATION} ${CAP_KEYS.window}`,
      after: { creator: 0, recent: 5, campaign: 0 },
    });
  });

  it("L4A-T2 P3: a campaign without a cap of its own holds the setting, one with its own cap holds that one; a refusal leaves the creator's quota as it was", async () => {
    const outcome = await scenario(async (tx) => {
      const advertiser = await newAccount(tx, "advertiser");
      const creators = [
        await newAccount(tx, "creator"),
        await newAccount(tx, "creator"),
        await newAccount(tx, "creator"),
      ] as const;
      await setSetting(tx, CAP_KEYS.campaign, 1);
      const open = await newCampaign(tx, advertiser);
      await applied(tx, advertiser, creators[0], open);
      const bySetting = detailOf(
        await apply(tx, advertiser, creators[1], open),
      );
      const quotaAfterRefusal = await counters(tx, creators[1], open);
      const own = await newCampaign(tx, advertiser, 2);
      await applied(tx, advertiser, creators[0], own);
      await applied(tx, advertiser, creators[1], own);
      const byOwn = detailOf(await apply(tx, advertiser, creators[2], own));
      return {
        bySetting,
        quotaAfterRefusal,
        byOwn,
        own: await counters(tx, creators[1], own),
      };
    });
    expect(outcome).toEqual({
      bySetting: `${CHECK_VIOLATION} ${CAP_KEYS.campaign}`,
      quotaAfterRefusal: { creator: null, recent: null, campaign: 1 },
      byOwn: `${CHECK_VIOLATION} ${CAP_KEYS.campaign}`,
      own: { creator: 1, recent: 1, campaign: 2 },
    });
  });

  it("L4A-T2 gives the place back on a withdrawal, a rejection, an expiry and a reveal (RG62), once, never below zero", async () => {
    const outcome = await scenario(async (tx) => {
      const advertiser = await newAccount(tx, "advertiser");
      const creator = await newAccount(tx, "creator");
      const campaign = await newCampaign(tx, advertiser);
      const ids: string[] = [];
      for (let i = 0; i < 4; i += 1) {
        // one creator per introduction of the campaign (one active per triplet, TM2.7)
        const one = i === 0 ? creator : await newAccount(tx, "creator");
        ids.push(await applied(tx, advertiser, one, campaign));
      }
      const [withdrawn, rejected, expired, shown] = ids as [
        string,
        string,
        string,
        string,
      ];
      const seen: number[] = [(await counters(tx, creator, campaign)).campaign];
      rowsOf(
        await run(
          tx,
          "update matching.introductions set status = 'withdrawn', withdrawn_by_side = 'creator' where id = $1",
          [withdrawn],
        ),
      );
      seen.push((await counters(tx, creator, campaign)).campaign);
      await rejectedWith(tx, rejected, "application_profile_outdated");
      seen.push((await counters(tx, creator, campaign)).campaign);
      rowsOf(
        await run(
          tx,
          "update matching.introductions set status = 'expired', expiry_reason = 'campaign_closed' " +
            "where id = $1",
          [expired],
        ),
      );
      seen.push((await counters(tx, creator, campaign)).campaign);
      rowsOf(await run(tx, CLAIM, [shown, agentA]));
      rowsOf(await run(tx, APPROVE, [shown, agentA]));
      seen.push((await counters(tx, creator, campaign)).campaign);
      const terms = await termsVersion(tx);
      rowsOf(
        await run(
          tx,
          "update matching.introductions set advertiser_accepted_at = now(), " +
            "advertiser_terms_version_id = $2, creator_accepted_at = now(), " +
            "creator_terms_version_id = $2, identity_revealed_at = now() where id = $1",
          [shown, terms],
        ),
      );
      seen.push((await counters(tx, creator, campaign)).campaign);
      // a closed one written again in its state: no second place given back, never below zero
      rowsOf(
        await run(
          tx,
          "update matching.introductions set status = 'withdrawn' where id = $1",
          [withdrawn],
        ),
      );
      seen.push((await counters(tx, creator, campaign)).campaign);
      return {
        seen,
        creator: await counters(tx, creator, campaign),
      };
    });
    expect(outcome.seen).toEqual([4, 3, 2, 1, 1, 0, 0]);
    expect(outcome.creator).toEqual({ creator: 0, recent: 1, campaign: 0 });
  });

  it("L4A-T2 never counts a proposal (RG70) nor a contact request: no quota row, the campaign's counter unmoved", async () => {
    const outcome = await scenario(async (tx) => {
      const advertiser = await newAccount(tx, "advertiser");
      const creator = await newAccount(tx, "creator");
      const campaign = await newCampaign(tx, advertiser);
      rowsOf(
        await run(
          tx,
          "insert into matching.introductions (reference, origin, origin_reason, " +
            "advertiser_account_id, creator_account_id, campaign_id, owner_agent_id, " +
            "advertiser_country_at_intro, creator_country_at_intro, status) values ($1, " +
            "'influx_proposal', 'A written reason of the agent', $2, $3, $4, $5, 'FR', 'FR', 'approved')",
          [nextReference(), advertiser, creator, campaign, agentA],
        ),
      );
      const other = await newAccount(tx, "creator");
      rowsOf(
        await run(
          tx,
          "insert into matching.introductions (reference, origin, advertiser_account_id, " +
            "creator_account_id, advertiser_country_at_intro, creator_country_at_intro, sla_due_at) " +
            "values ($1, 'brand_contact_request', $2, $3, 'FR', 'FR', '2099-01-01T00:00:00Z')",
          [nextReference(), advertiser, other],
        ),
      );
      return {
        proposal: await counters(tx, creator, campaign),
        contact: await counters(tx, other, campaign),
      };
    });
    expect(outcome).toEqual({
      proposal: { creator: null, recent: null, campaign: 0 },
      contact: { creator: null, recent: null, campaign: 0 },
    });
  });

  it("L4A-T2 lets influx_intro_owner write the counter of a campaign and nothing else (55000), keeps the campaign's date when the counter moves, and no member writes it (42501)", async () => {
    const outcome = await scenario(async (tx) => {
      const advertiser = await newAccount(tx, "advertiser");
      const creator = await newAccount(tx, "creator");
      const campaign = await newCampaign(tx, advertiser);
      // an old date, written with the triggers off (the touch trigger would write now())
      await tx.unsafe("set local session_replication_role = replica");
      await tx`update campaigns.campaigns set updated_at = '2001-01-01T00:00:00Z' where id = ${campaign}`;
      await tx.unsafe("set local session_replication_role = origin");
      await applied(tx, advertiser, creator, campaign);
      const [kept] = await tx<{ kept: boolean }[]>`
        select updated_at = '2001-01-01T00:00:00Z' as kept from campaigns.campaigns
         where id = ${campaign}`;
      await tx.unsafe(
        "grant update (title) on campaigns.campaigns to influx_intro_owner",
      );
      await tx.unsafe("set local role influx_intro_owner");
      const title = detailOf(
        await run(
          tx,
          "update campaigns.campaigns set title = 'Renamed' where id = $1",
          [campaign],
        ),
      );
      const both = detailOf(
        await run(
          tx,
          "update campaigns.campaigns set title = 'Renamed', active_applications_count = 0 " +
            "where id = $1",
          [campaign],
        ),
      );
      const counter = detailOf(
        await run(
          tx,
          "update campaigns.campaigns set active_applications_count = 1 where id = $1",
          [campaign],
        ),
      );
      await tx.unsafe("reset role");
      const brand = await actAsMember(
        tx,
        "influx_advertiser",
        advertiserContext(advertiser),
        async () =>
          codeOf(
            await run(
              tx,
              "update campaigns.campaigns set active_applications_count = 0 where id = $1",
              [campaign],
            ),
          ),
      );
      return { kept: kept?.kept, title, both, counter, brand };
    });
    expect(outcome).toEqual({
      kept: true,
      title: `${NOT_IN_PREREQUISITE_STATE} campaign_not_editable`,
      both: `${NOT_IN_PREREQUISITE_STATE} campaign_not_editable`,
      counter: "ok",
      brand: INSUFFICIENT_PRIVILEGE,
    });
  });

  it("L4A-T2 holds the six settings in table with their ranges (23514), and an application without its setting is refused (55000 application_cap_settings)", async () => {
    const outcome = await scenario(async (tx) => {
      const values = await tx<{ key: string; value: number }[]>`
        select key, (value #>> '{}')::int as value from backoffice.operational_settings
         where key like 'application\_max\_%' or key like 'proposal\_max\_%' order by key`;
      const out = async (key: string, value: number) =>
        codeOf(
          await run(
            tx,
            "update backoffice.operational_settings set value = to_jsonb($2::int) where key = $1",
            [key, value],
          ),
        );
      const ranges = {
        attemptsThree: await out(CAP_KEYS.attempts, 3),
        attemptsZero: await out(CAP_KEYS.attempts, 0),
        campaignOver: await out(CAP_KEYS.campaign, 201),
        creatorOver: await out(CAP_KEYS.creator, 101),
        windowZero: await out(CAP_KEYS.window, 0),
        batchOver: await out("proposal_max_creators_per_batch", 101),
        dayOver: await out("proposal_max_per_agent_day", 1001),
        campaignTop: await out(CAP_KEYS.campaign, 200),
      };
      const advertiser = await newAccount(tx, "advertiser");
      const creator = await newAccount(tx, "creator");
      const campaign = await newCampaign(tx, advertiser);
      await tx`delete from backoffice.operational_settings where key = ${CAP_KEYS.window}`;
      const missing = detailOf(await apply(tx, advertiser, creator, campaign));
      return { values, ranges, missing };
    });
    expect(outcome).toEqual({
      values: [
        { key: CAP_KEYS.campaign, value: 30 },
        { key: CAP_KEYS.creator, value: 10 },
        { key: CAP_KEYS.window, value: 5 },
        { key: CAP_KEYS.attempts, value: 2 },
        { key: "proposal_max_creators_per_batch", value: 20 },
        { key: "proposal_max_per_agent_day", value: 60 },
      ],
      ranges: {
        attemptsThree: CHECK_VIOLATION,
        attemptsZero: CHECK_VIOLATION,
        campaignOver: CHECK_VIOLATION,
        creatorOver: CHECK_VIOLATION,
        windowZero: CHECK_VIOLATION,
        batchOver: CHECK_VIOLATION,
        dayOver: CHECK_VIOLATION,
        campaignTop: "ok",
      },
      missing: `${NOT_IN_PREREQUISITE_STATE} application_cap_settings`,
    });
  });

  it("L4A-T2 declares the five tables of 0402 and the counter of a campaign with exactly their columns (TM11)", async () => {
    const catalogue = await scenario(
      (tx) => tx<{ name: string; columns: string[] }[]>`
        select c.relname as name, array_agg(a.attname::text order by a.attname) as columns
          from pg_catalog.pg_class c
          join pg_catalog.pg_attribute a on a.attrelid = c.oid and a.attnum > 0 and not a.attisdropped
         where c.oid = any (${[...TABLES, "campaigns.campaigns"]}::regclass[])
         group by c.relname order by c.relname`,
    );
    const declared = { ...matchingColumns(), ...campaignsColumns() };
    expect(catalogue).toHaveLength(6);
    for (const row of catalogue) {
      expect([...(declared[row.name] ?? [])].sort()).toEqual(
        [...row.columns].sort(),
      );
    }
    expect(declared.campaigns).toContain("active_applications_count");
  });
});

// the races ---------------------------------------------------------------------------------------

/** The connections of the races: the holder of the row lock and two callers, each committing. */
const holder = connectAsLocalSuperuser({ max: 1 });
const callers = [
  connectAsLocalSuperuser({ max: 1 }),
  connectAsLocalSuperuser({ max: 1 }),
] as const;
/** The campaigns and creators the races commit, removed when the file ends. */
const committed = {
  campaigns: [] as string[],
  creators: [] as string[],
  accounts: [] as string[],
};

afterAll(async () => {
  await Promise.all([holder, ...callers].map((sql) => sql.end({ timeout: 1 })));
  if (committed.campaigns.length === 0) return;
  // the migration role removes what the races committed (introductions are kept from every influx_%
  // role; the transitions of a birth are none)
  await localSuperuser().begin(async (tx) => {
    await tx`
      delete from matching.introductions where campaign_id = any(${committed.campaigns}::uuid[])`;
    await tx`
      delete from matching.application_quotas
       where creator_account_id = any(${committed.creators}::uuid[])`;
    await tx`delete from campaigns.campaigns where id = any(${committed.campaigns}::uuid[])`;
    await tx`
      delete from leads.outbox_events
       where subject_key = any(${committed.accounts.map((id) => `account:${id}`)}::text[])`;
  });
});

type Answer = { kind: "ok" } | { kind: "error"; code: string; detail: string };

/** One application on the connection `sql`, in its own transaction, COMMITTED when it passes. */
async function applyCommitted(
  sql: postgres.Sql,
  advertiser: string,
  creator: string,
  campaign: string,
): Promise<Answer> {
  try {
    await sql.begin((tx) =>
      tx.unsafe(INSERT_APPLICATION, [
        nextReference(),
        advertiser,
        creator,
        campaign,
      ]),
    );
    return { kind: "ok" };
  } catch (error) {
    const found = error as { code?: string; detail?: string };
    if (found.code === undefined) throw error;
    return { kind: "error", code: found.code, detail: found.detail ?? "" };
  }
}

/**
 * Two applications in parallel, once the row `lock` (a statement taking FOR NO KEY UPDATE, the lock
 * the counter's UPDATE needs, which a foreign key check never waits for) is held by a third
 * connection and both callers are seen waiting behind it.
 */
async function race(
  lock: string,
  lockParameter: string,
  runs: readonly [
    (sql: postgres.Sql) => Promise<Answer>,
    (sql: postgres.Sql) => Promise<Answer>,
  ],
): Promise<{ answers: string[]; waiting: number }> {
  let pending: Promise<Answer>[] = [];
  let waiting = 0;
  await holder.begin(async (held) => {
    const locked = await held.unsafe(lock, [lockParameter]);
    expect(locked).toHaveLength(1);
    const [self] = await held<
      { pid: number }[]
    >`select pg_backend_pid() as pid`;
    pending = runs.map((go, index) => go(callers[index] as postgres.Sql));
    waiting = await lockWaitersBehind(localSuperuser(), self?.pid ?? 0, 2);
  });
  const answers = await Promise.all(pending);
  return {
    answers: answers
      .map((answer) =>
        answer.kind === "ok"
          ? "ok"
          : `error ${answer.code} ${answer.detail}`.trim(),
      )
      .sort(),
    waiting,
  };
}

async function committedAccount(role: "creator" | "advertiser") {
  const id = await newAccount(localSuperuser(), role);
  committed.accounts.push(id);
  if (role === "creator") committed.creators.push(id);
  return id;
}

async function committedCampaign(advertiser: string, max: number | null) {
  const id = await newCampaign(localSuperuser(), advertiser, max);
  committed.campaigns.push(id);
  return id;
}

describe("L4A-T2 the caps under two committed connections at the last rank (modele §9; model search-caps-concurrency)", () => {
  it("L4A-T2 P3 race: two creators apply in parallel for the last place of a campaign; one passes, the other is refused 23514 application_max_active_per_campaign, the counter exact", async () => {
    const advertiser = await committedAccount("advertiser");
    const creators = [
      await committedAccount("creator"),
      await committedAccount("creator"),
    ] as const;
    const campaign = await committedCampaign(advertiser, 2);
    // one place taken already: the counter at the cap less one
    await localSuperuser()`
      update campaigns.campaigns set active_applications_count = 1 where id = ${campaign}`;
    const { answers, waiting } = await race(
      "select 1 from campaigns.campaigns where id = $1 for no key update",
      campaign,
      [
        (sql) => applyCommitted(sql, advertiser, creators[0], campaign),
        (sql) => applyCommitted(sql, advertiser, creators[1], campaign),
      ],
    );
    expect(waiting).toBe(2);
    expect(answers).toEqual([
      "error 23514 application_max_active_per_campaign",
      "ok",
    ]);
    const [row] = await localSuperuser()<{ count: number; rows: number }[]>`
      select (select active_applications_count from campaigns.campaigns where id = ${campaign})
               as count,
             (select count(*)::int from matching.introductions where campaign_id = ${campaign})
               as rows`;
    expect(row).toEqual({ count: 2, rows: 1 });
    const quotas = await localSuperuser()<{ count: number }[]>`
      select active_applications_count as count from matching.application_quotas
       where creator_account_id = any(${[...creators]}::uuid[])`;
    // the refused creator's quota went back with its statement
    expect(quotas).toEqual([{ count: 1 }]);
  });

  it("L4A-T2 P1 race: one creator applies in parallel to two campaigns for its last active place; one passes, the other is refused 23514 application_max_active_per_creator, the quota exact", async () => {
    const [setting] = await localSuperuser()<{ max: number }[]>`
      select (value #>> '{}')::int as max from backoffice.operational_settings
       where key = ${CAP_KEYS.creator}`;
    const max = Number(setting?.max);
    const advertiser = await committedAccount("advertiser");
    const creator = await committedAccount("creator");
    const campaigns = [
      await committedCampaign(advertiser, null),
      await committedCampaign(advertiser, null),
    ] as const;
    await localSuperuser()`
      insert into matching.application_quotas (creator_account_id, active_applications_count)
      values (${creator}, ${max - 1})`;
    const { answers, waiting } = await race(
      "select 1 from matching.application_quotas where creator_account_id = $1 for no key update",
      creator,
      [
        (sql) => applyCommitted(sql, advertiser, creator, campaigns[0]),
        (sql) => applyCommitted(sql, advertiser, creator, campaigns[1]),
      ],
    );
    expect(waiting).toBe(2);
    expect(answers).toEqual([
      "error 23514 application_max_active_per_creator",
      "ok",
    ]);
    const [row] = await localSuperuser()<
      { count: number; recent: number; rows: number; campaigns: number }[]
    >`
      select q.active_applications_count as count, cardinality(q.recent_submitted_at) as recent,
             (select count(*)::int from matching.introductions
               where creator_account_id = ${creator}) as rows,
             (select sum(active_applications_count)::int from campaigns.campaigns
               where id = any(${[...campaigns]}::uuid[])) as campaigns
        from matching.application_quotas q where q.creator_account_id = ${creator}`;
    expect(row).toEqual({ count: max, recent: 1, rows: 1, campaigns: 1 });
  });
});
