// L4D-02 (archives/jalons/l4d/02.md; archives/jalons/l4d/modele.md §3; 13 RG76, RG77; 10 RG79; 18 T1.3, T1.6; D46): what
// each party of a REVEALED introduction reads of the other, through matching.read_revealed_party()
// (0427), and of that introduction alone.
// - Before the reveal (approved, one side accepted, pending, refused, withdrawn, expired): one 42501
//   introduction_forbidden on both sides, nothing of the other party (T1.3 before).
// - After it: the brand reads the creator's network lines (pseudonym, handle, link, figures with their
//   source and date), primary first (T1.3 after); the creator reads the brand's contact first name
//   alone (T1.6 after). Never an e-mail, a phone, a contact page, a legal name nor an account id.
// - A reveal with another account opens nothing, through the door nor through the policies of its
//   owner, which judge the reveal of the session's account and never a received parameter.
// - The other party erased (EC-L4D-02-2); T4 of the door and of its two policies.
// Each case runs in a rolled-back transaction of the local superuser, which writes the fixtures
// outside the guards and acts as apps/api does (influx_app, then the member role).
import {
  accountIdOf,
  inRolledBackTransaction,
  type UserContext,
} from "@influx/test-kit/db";
import { randomInt, randomUUID } from "node:crypto";
import type postgres from "postgres";
import { beforeAll, describe, expect, it } from "vitest";
import {
  actAsInternal,
  actAsMember,
  localSuperuser,
  testDataSet,
} from "./support.ts";

type Tx = postgres.TransactionSql;
type Db = postgres.Sql | postgres.TransactionSql;
type Row = Record<string, unknown>;
type Parameter = postgres.ParameterOrJSON<never> | null | undefined;
type Side = "advertiser" | "creator";

const agentA = accountIdOf("agent", "a");
const adminA = accountIdOf("admin", "a");

/** The columns of read_revealed_party(), the same for both readers (modele §3, EC-L4D-02-4). */
const REVEALED_KEYS = [
  "avg_comments_per_post",
  "avg_reach_per_post",
  "engagement_rate_bp",
  "figures_measured_at",
  "figures_source",
  "followers_count",
  "handle",
  "interlocutor_first_name",
  "introduction_id",
  "is_primary",
  "network_code",
  "posts_last_30_days",
  "profile_url",
  "pseudonym",
  "side",
].sort();

const READ =
  "select to_jsonb(r) as party from matching.read_revealed_party($1::uuid) r";
// 0430 (L4DS-2): the members' one door of an acceptance, the box ticked, the CGU version shown
const ACCEPT =
  "select matching.accept_introduction($1::uuid, true, $2::uuid) as answer";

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

function tag(): string {
  return randomUUID().replaceAll("-", "").slice(0, 10);
}

async function newAccount(tx: Db, role: Side): Promise<string> {
  const id = randomUUID();
  await tx`
    insert into identity.accounts
      (id, auth_user_id, email, email_verified_at, country_code, preferred_language, display_name,
       is_adult_attested, adult_attested_at, declared_status)
    values (${id}, ${randomUUID()}, ${`l4d-02-${id}@example.test`}, now(), 'FR', 'fr',
            'L4D 02 Person', true, now(), ${role === "creator" ? "individual" : "business"})`;
  await tx`insert into identity.account_roles (account_id, role) values (${id}, ${role})`;
  return id;
}

/** A brand, its contact person filled (06 RG35): what the reveal opens to a creator, and what never. */
type Brand = {
  id: string;
  firstName: string;
  secrets: string[];
};

async function newBrand(tx: Db): Promise<Brand> {
  const id = await newAccount(tx, "advertiser");
  const t = tag();
  const legalName = `L4D02 Maison ${t}`;
  const firstName = `Prenom${t}`;
  const email = `l4d-02-contact-${t}@example.test`;
  const phone = `+3362${String(randomInt(1_000_000, 9_999_999))}`;
  const page = `https://www.example.test/contact-${t}`;
  await tx`
    insert into profiles.advertiser_profiles (account_id, legal_name)
    values (${id}, ${legalName})`;
  await tx`
    insert into profiles.advertiser_contact_details
      (account_id, contact_first_name, contact_email, contact_phone, contact_url)
    values (${id}, ${firstName}, ${email}, ${phone}, ${page})`;
  return {
    id,
    firstName,
    secrets: [id, legalName, email, phone, page, `l4d-02-${id}@example.test`],
  };
}

/** A creator, its storefront published, two network lines and its identity (layer N) filled. */
type Creator = {
  id: string;
  lines: Row[];
  secrets: string[];
};

async function newCreator(tx: Db): Promise<Creator> {
  const id = await newAccount(tx, "creator");
  await tx`
    insert into profiles.creator_public_profiles (account_id, alias, residence_country_code)
    values (${id}, profiles.new_creator_alias(), 'FR')`;
  await tx`
    update profiles.creator_public_profiles set status = 'published', published_at = now()
     where account_id = ${id}`;
  const t = tag();
  const legalFirst = `Marie${t}`;
  const legalLast = `Dupont${t}`;
  const email = `l4d-02-identity-${t}@example.test`;
  const phone = `+3361${String(randomInt(1_000_000, 9_999_999))}`;
  await tx`
    insert into profiles.creator_identities
      (account_id, legal_first_name, legal_last_name, contact_email, contact_phone, city,
       country_code)
    values (${id}, ${legalFirst}, ${legalLast}, ${email}, ${phone}, 'Lyon', 'FR')
    on conflict (account_id) do update
       set legal_first_name = excluded.legal_first_name,
           legal_last_name = excluded.legal_last_name,
           contact_email = excluded.contact_email,
           contact_phone = excluded.contact_phone,
           city = excluded.city,
           country_code = excluded.country_code`;
  const measuredAt = "2096-03-01T10:00:00+00:00";
  const lines = await tx<{ id: string }[]>`
    insert into profiles.creator_social_accounts
      (account_id, network_code, is_primary, handle, pseudonym, profile_url, followers_count,
       posts_last_30_days, avg_comments_per_post, avg_reach_per_post, engagement_rate_bp,
       figures_measured_at)
    values (${id}, 'tiktok', false, ${`l4d02_tt_${t}`}, null,
            ${`https://www.tiktok.com/@l4d02_tt_${t}`}, 18250, 9, 44, 6100, 312, ${measuredAt}),
           (${id}, 'instagram', true, ${`l4d02_ig_${t}`}, ${`PseudoL4D${t}`},
            ${`https://www.instagram.com/l4d02_ig_${t}`}, 47312, 12, 31, null, null, ${measuredAt})
    returning id::text`;
  return {
    id,
    lines: [
      {
        network_code: "instagram",
        is_primary: true,
        handle: `l4d02_ig_${t}`,
        pseudonym: `PseudoL4D${t}`,
        profile_url: `https://www.instagram.com/l4d02_ig_${t}`,
        followers_count: 47312,
        posts_last_30_days: 12,
        avg_comments_per_post: 31,
        avg_reach_per_post: null,
        engagement_rate_bp: null,
        figures_source: "declared",
      },
      {
        network_code: "tiktok",
        is_primary: false,
        handle: `l4d02_tt_${t}`,
        pseudonym: null,
        profile_url: `https://www.tiktok.com/@l4d02_tt_${t}`,
        followers_count: 18250,
        posts_last_30_days: 9,
        avg_comments_per_post: 44,
        avg_reach_per_post: 6100,
        engagement_rate_bp: 312,
        figures_source: "declared",
      },
    ],
    secrets: [
      id,
      legalFirst,
      legalLast,
      email,
      phone,
      "Lyon",
      `l4d-02-${id}@example.test`,
      ...lines.map((line) => line.id),
    ],
  };
}

/** The French CGU version the base serves today. */
async function termsInForce(tx: Db): Promise<string> {
  const [row] = await tx<{ id: string }[]>`
    select id::text from identity.terms_in_force('terms_of_service', 'fr')`;
  if (row === undefined) throw new Error("no CGU version in force");
  return row.id;
}

type IntroFields = {
  status?: "pending_review" | "approved" | "rejected" | "withdrawn" | "expired";
  brandAccepted?: boolean;
  creatorAccepted?: boolean;
};

/** One contact request of `brand` to `creator`, written by the superuser: approved by default. */
async function newIntro(
  tx: Tx,
  brand: string,
  creator: string,
  fields: IntroFields = {},
): Promise<string> {
  const status = fields.status ?? "approved";
  const terms = await termsInForce(tx);
  const decided =
    status === "approved" || status === "rejected" || status === "withdrawn";
  const brandAccepted = fields.brandAccepted ?? false;
  const creatorAccepted = fields.creatorAccepted ?? false;
  const [reason] =
    status === "rejected"
      ? await tx<{ code: string }[]>`
          select code from matching.rejection_reasons
           where applies_to = 'brand_contact_request' and is_active order by position limit 1`
      : [];
  const [row] = await tx<{ id: string }[]>`
    insert into matching.introductions
      (reference, origin, advertiser_account_id, creator_account_id, owner_agent_id,
       advertiser_country_at_intro, creator_country_at_intro, status, sla_due_at, decided_at,
       advertiser_accepted_at, advertiser_terms_version_id, creator_accepted_at,
       creator_terms_version_id, rejection_reason_code, expiry_reason, withdrawn_by_side)
    values (${nextReference()}, 'brand_contact_request', ${brand}, ${creator},
            ${decided ? agentA : null}, 'FR', 'FR', ${status}, '2099-01-01T00:00:00Z',
            case when ${decided}::boolean then now() end,
            case when ${brandAccepted}::boolean then now() end,
            case when ${brandAccepted}::boolean then ${terms}::uuid end,
            case when ${creatorAccepted}::boolean then now() end,
            case when ${creatorAccepted}::boolean then ${terms}::uuid end,
            ${reason?.code ?? null},
            ${status === "expired" ? "no_answer_both_parties" : null}::matching.expiry_reason,
            ${status === "withdrawn" ? "advertiser" : null}::matching.party_side)
    returning id::text`;
  if (row === undefined) throw new Error("no introduction");
  return row.id;
}

// the acts, as apps/api calls them ----------------------------------------------------------------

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

function readParty(
  tx: Tx,
  side: Side,
  account: string,
  intro: string,
): Promise<Outcome<{ party: Row }>> {
  return asParty(tx, side, account, READ, [intro]);
}

/** A revealed contact request: the brand accepted (fixture), then the creator through its door. */
async function revealed(
  tx: Tx,
  brand: string,
  creator: string,
): Promise<string> {
  const intro = await newIntro(tx, brand, creator, { brandAccepted: true });
  const answer = await asParty(tx, "creator", creator, ACCEPT, [
    intro,
    await termsInForce(tx),
  ]);
  if (answer.outcome !== "rows") {
    throw new Error(`no reveal: ${detailOf(answer)}`);
  }
  const [row] = await tx<{ revealed: boolean }[]>`
    select identity_revealed_at is not null as revealed
      from matching.introductions where id = ${intro}`;
  if (row?.revealed !== true)
    throw new Error("the introduction is not revealed");
  return intro;
}

/** What the owner of the door reads, its policies alone judging, for the session given. */
async function ownerReads(
  tx: Tx,
  side: Side,
  account: string,
): Promise<{ lines: string[]; firstNames: string[] }> {
  await tx`select
    pg_catalog.set_config('influx.account', ${account}, true),
    pg_catalog.set_config('influx.role', ${side}, true),
    pg_catalog.set_config('influx.aal', 'aal1', true)`;
  await tx.unsafe("set local role influx_intro_owner");
  const lines = await tx<{ owner: string }[]>`
    select distinct account_id::text as owner from profiles.creator_social_accounts order by 1`;
  const firstNames = await tx<{ owner: string }[]>`
    select account_id::text as owner from profiles.advertiser_contact_details order by 1`;
  await tx.unsafe("reset role");
  await tx`select
    pg_catalog.set_config('influx.account', '', true),
    pg_catalog.set_config('influx.role', '', true),
    pg_catalog.set_config('influx.aal', '', true)`;
  return {
    lines: lines.map((row) => row.owner),
    firstNames: firstNames.map((row) => row.owner),
  };
}

function secretsIn(value: unknown, secrets: readonly string[]): string[] {
  const text = JSON.stringify(value);
  return secrets.filter((secret) => text.includes(secret));
}

// the cases ---------------------------------------------------------------------------------------

describe("L4D-02 the revealed party (0427; 13 RG76, RG77; 18 T1.3, T1.6)", () => {
  it("L4D-02 T1.3 before: approved, one side accepted, pending, refused, withdrawn or expired, an unknown id: one 42501 introduction_forbidden on both sides; an agent and an admin execute the door not (42501)", async () => {
    const outcome = await scenario(async (tx) => {
      const brand = await newBrand(tx);
      // one creator per introduction: a pair holds one active introduction at a time
      const states: IntroFields[] = [
        {},
        { brandAccepted: true },
        { creatorAccepted: true },
        { status: "pending_review" },
        { status: "rejected" },
        { status: "withdrawn" },
        { status: "expired" },
      ];
      const pairs: [string, string][] = [];
      for (const fields of states) {
        const creator = await newCreator(tx);
        pairs.push([
          creator.id,
          await newIntro(tx, brand.id, creator.id, fields),
        ]);
      }
      const creator = { id: pairs[0]?.[0] ?? "" };
      pairs.push([creator.id, randomUUID()]);
      const answers: string[] = [];
      for (const [creatorId, intro] of pairs) {
        answers.push(
          detailOf(await readParty(tx, "advertiser", brand.id, intro)),
          detailOf(await readParty(tx, "creator", creatorId, intro)),
        );
      }
      const intros = pairs.map(([, intro]) => intro);
      const internal: string[] = [];
      for (const [role, accountId] of [
        ["agent", agentA],
        ["admin", adminA],
      ] as const) {
        internal.push(
          await actAsInternal(
            tx,
            role === "agent" ? "influx_agent" : "influx_admin",
            { accountId, role, aal: "aal2" },
            async () => codeOf(await run(tx, READ, [intros[0] ?? ""])),
          ),
        );
      }
      return {
        answers,
        internal,
        owner: [
          await ownerReads(tx, "advertiser", brand.id),
          await ownerReads(tx, "creator", creator.id),
        ],
        creator: creator.id,
        brand: brand.id,
      };
    });
    expect(outcome.answers).toEqual(
      Array.from({ length: 16 }, () => "42501 introduction_forbidden"),
    );
    expect(outcome.internal).toEqual(["42501", "42501"]);
    // the policies of the owner open nothing before the reveal either
    expect(outcome.owner).toEqual([
      { lines: [], firstNames: [] },
      { lines: [], firstNames: [] },
    ]);
  });

  it("L4D-02 T1.3 after: the brand of a revealed introduction reads the creator's network lines, primary first, with pseudonym, handle, link, figures, source and date; the closed list of columns, never layer N, an account id nor a line id", async () => {
    const outcome = await scenario(async (tx) => {
      const brand = await newBrand(tx);
      const creator = await newCreator(tx);
      const intro = await revealed(tx, brand.id, creator.id);
      const rows = rowsOf(
        await readParty(tx, "advertiser", brand.id, intro),
      ).map((row) => row.party);
      return { intro, rows, creator };
    });
    expect(outcome.rows).toHaveLength(2);
    for (const row of outcome.rows) {
      expect(Object.keys(row).sort()).toEqual(REVEALED_KEYS);
    }
    expect(outcome.rows).toEqual(
      outcome.creator.lines.map((line) => ({
        ...line,
        introduction_id: outcome.intro,
        side: "advertiser",
        interlocutor_first_name: null,
        figures_measured_at: expect.stringMatching(/^2096-03-01T10:00:00/),
      })),
    );
    expect(secretsIn(outcome.rows, outcome.creator.secrets)).toEqual([]);
  });

  it("L4D-02 T1.6 after: the creator reads one row, the brand's contact first name alone, its line columns NULL; never the contact e-mail, phone or page, the legal name nor the account id", async () => {
    const outcome = await scenario(async (tx) => {
      const brand = await newBrand(tx);
      const creator = await newCreator(tx);
      const intro = await revealed(tx, brand.id, creator.id);
      const rows = rowsOf(
        await readParty(tx, "creator", creator.id, intro),
      ).map((row) => row.party);
      return { intro, rows, brand, creator };
    });
    expect(outcome.rows).toEqual([
      {
        introduction_id: outcome.intro,
        side: "creator",
        interlocutor_first_name: outcome.brand.firstName,
        network_code: null,
        is_primary: null,
        handle: null,
        pseudonym: null,
        profile_url: null,
        followers_count: null,
        posts_last_30_days: null,
        avg_comments_per_post: null,
        avg_reach_per_post: null,
        engagement_rate_bp: null,
        figures_source: null,
        figures_measured_at: null,
      },
    ]);
    expect(
      secretsIn(outcome.rows, [
        ...outcome.brand.secrets,
        ...outcome.creator.secrets,
      ]),
    ).toEqual([]);
  });

  it("L4D-02 a reveal with another account opens nothing: through the door, a party reads the other party of its own revealed introduction alone; under the policies of the owner, a session reads the accounts revealed with it alone; a brand posing as a creator is refused", async () => {
    const outcome = await scenario(async (tx) => {
      const brandM = await newBrand(tx);
      const brandN = await newBrand(tx);
      const creatorA = await newCreator(tx);
      const creatorX = await newCreator(tx);
      // M revealed with X; N revealed with A; M and A approved, M accepted, not revealed
      const mx = await revealed(tx, brandM.id, creatorX.id);
      const na = await revealed(tx, brandN.id, creatorA.id);
      const ma = await newIntro(tx, brandM.id, creatorA.id, {
        brandAccepted: true,
      });
      const mReadsMx = rowsOf(
        await readParty(tx, "advertiser", brandM.id, mx),
      ).map((row) => row.party);
      const aReadsNa = rowsOf(
        await readParty(tx, "creator", creatorA.id, na),
      ).map((row) => row.party);
      const refused = [
        // M through its unrevealed introduction with A, and through the reveal of N with A
        detailOf(await readParty(tx, "advertiser", brandM.id, ma)),
        detailOf(await readParty(tx, "advertiser", brandM.id, na)),
        // A through the reveal of M with X, and its unrevealed one with M
        detailOf(await readParty(tx, "creator", creatorA.id, mx)),
        detailOf(await readParty(tx, "creator", creatorA.id, ma)),
        // N through the reveal of M; X through the reveal of A
        detailOf(await readParty(tx, "advertiser", brandN.id, mx)),
        detailOf(await readParty(tx, "creator", creatorX.id, na)),
        // M posing as a creator of its own revealed introduction (its role is not held)
        detailOf(
          await actAsMember(
            tx,
            "influx_creator",
            session("creator", brandM.id),
            () => run(tx, READ, [mx]),
          ),
        ),
      ];
      return {
        mReadsMx,
        aReadsNa,
        refused,
        owner: {
          m: await ownerReads(tx, "advertiser", brandM.id),
          a: await ownerReads(tx, "creator", creatorA.id),
          // the role checked by the policy: M's account under the creator's role opens nothing
          mAsCreator: await ownerReads(tx, "creator", brandM.id),
          aAsBrand: await ownerReads(tx, "advertiser", creatorA.id),
        },
        brandM,
        brandN,
        creatorA,
        creatorX,
      };
    });
    expect(outcome.mReadsMx.map((row) => row.handle)).toEqual(
      outcome.creatorX.lines.map((line) => line.handle),
    );
    expect(
      secretsIn(outcome.mReadsMx, [
        ...outcome.creatorA.lines.map((line) => String(line.handle)),
        ...outcome.creatorA.secrets,
      ]),
    ).toEqual([]);
    expect(outcome.aReadsNa.map((row) => row.interlocutor_first_name)).toEqual([
      outcome.brandN.firstName,
    ]);
    expect(outcome.refused).toEqual(
      Array.from({ length: 7 }, () => "42501 introduction_forbidden"),
    );
    expect(outcome.owner).toEqual({
      m: { lines: [outcome.creatorX.id], firstNames: [] },
      a: { lines: [], firstNames: [outcome.brandN.id] },
      mAsCreator: { lines: [], firstNames: [] },
      aAsBrand: { lines: [], firstNames: [] },
    });
  });

  it("L4D-02 EC-L4D-02-2 the other party erased: the brand reads zero lines, the creator a NULL first name; the reveal is not denied", async () => {
    const outcome = await scenario(async (tx) => {
      const brand = await newBrand(tx);
      const creator = await newCreator(tx);
      const intro = await revealed(tx, brand.id, creator.id);
      await tx.unsafe("set local session_replication_role = replica");
      await tx`
        update identity.accounts set status = 'deleted', deleted_at = now()
         where id in (${brand.id}, ${creator.id})`;
      await tx.unsafe("set local session_replication_role = origin");
      return {
        brand: rowsOf(await readParty(tx, "advertiser", brand.id, intro)),
        creator: rowsOf(await readParty(tx, "creator", creator.id, intro)).map(
          (row) => row.party,
        ),
      };
    });
    expect(outcome.brand).toEqual([]);
    expect(outcome.creator).toHaveLength(1);
    expect(outcome.creator[0]).toMatchObject({
      side: "creator",
      interlocutor_first_name: null,
    });
  });
});

// SAD-04: the revealed audience (Couche I) ----------------------------------------------------------

/** The columns of read_revealed_audience() (0458, EC-SAD-04-2). */
const AUDIENCE_KEYS = [
  "code",
  "dimension",
  "handle",
  "introduction_id",
  "measured_at",
  "network_code",
  "share_bp",
  "share_percent",
  "source",
].sort();

const READ_AUDIENCE =
  "select to_jsonb(r) as row from matching.read_revealed_audience($1::uuid) r";
// 0456: the creator's own door of its sharing consents (null leaves a dimension as it is)
const SHARE =
  "select dimension from social.set_own_audience_sharing_consents($1::uuid, $2::boolean, " +
  "$3::boolean, $4::boolean, null::boolean, 'sad-2026-12', $5::uuid)";

type Sharing = { country?: boolean; age?: boolean; gender?: boolean };

function readAudience(
  tx: Tx,
  side: Side,
  account: string,
  intro: string,
): Promise<Outcome<{ row: Row }>> {
  return asParty(tx, side, account, READ_AUDIENCE, [intro]);
}

/** The creator shares (or withdraws) dimensions of one of its lines, through its own door. */
async function share(
  tx: Tx,
  creator: string,
  line: string,
  sharing: Sharing,
): Promise<void> {
  const answer = await asParty(tx, "creator", creator, SHARE, [
    line,
    sharing.country,
    sharing.age,
    sharing.gender,
    randomUUID(),
  ]);
  if (answer.outcome !== "rows")
    throw new Error(`no consent: ${detailOf(answer)}`);
}

/**
 * The audience of `creator`'s two lines: Instagram declared (no connection), TikTok declared and
 * measured by the API (a live connection, its latest snapshots official); the creator shares the
 * country and the gender of Instagram, the country and the age of TikTok.
 */
async function withAudience(
  tx: Tx,
  creator: string,
): Promise<{ instagram: string; tiktok: string }> {
  const lines = await tx<{ id: string; network_code: string }[]>`
    select id::text, network_code from profiles.creator_social_accounts
     where account_id = ${creator}`;
  const instagram = lines.find((l) => l.network_code === "instagram")?.id;
  const tiktok = lines.find((l) => l.network_code === "tiktok")?.id;
  if (instagram === undefined || tiktok === undefined)
    throw new Error("no line");
  await tx`
    insert into profiles.creator_audience_countries
      (social_account_id, account_id, slot, country_code, share_percent)
    values (${instagram}, ${creator}, 0, 'FR', 62), (${instagram}, ${creator}, 1, 'BE', 21),
           (${tiktok}, ${creator}, 0, 'JP', 80)`;
  await tx`
    insert into profiles.creator_audience_ages
      (social_account_id, account_id, age_band_code, share_percent)
    values (${instagram}, ${creator}, '18_24', 40)`;
  await tx`
    insert into profiles.creator_audience_genders
      (social_account_id, account_id, gender_code, share_percent)
    values (${instagram}, ${creator}, 'female', 70), (${instagram}, ${creator}, 'male', 30),
           (${tiktok}, ${creator}, 'male', 55)`;
  const [connection] = await tx<{ id: string }[]>`
    insert into social.connections
      (account_id, social_account_id, network_code, external_account_id, external_account_type,
       status)
    values (${creator}, ${tiktok}, 'tiktok', ${`sad04-tt-${tag()}`}, 'standard', 'connected')
    returning id::text`;
  if (connection === undefined) throw new Error("no connection");
  for (const [dimension, distribution] of [
    [
      "country",
      [
        { code: "US", shareBp: 6123 },
        { code: "CA", shareBp: 2177 },
      ],
    ],
    ["age", [{ code: "18_24", shareBp: 5512 }]],
    ["gender", [{ code: "female", shareBp: 4100 }]],
  ] as const) {
    await tx`
      insert into social.audience_demographics_snapshots
        (connection_id, account_id, social_account_id, network_code, provenance, collected_at,
         window_start_date, window_end_date, dimension, availability, distribution,
         retention_expires_at)
      values (${connection.id}, ${creator}, ${tiktok}, 'tiktok', 'official_api_data',
              now() - interval '1 day', current_date - 28, current_date, ${dimension},
              'available', ${tx.json(distribution)}, now() + interval '30 days')`;
  }
  await share(tx, creator, instagram, {
    country: true,
    age: false,
    gender: true,
  });
  await share(tx, creator, tiktok, { country: true, age: true, gender: false });
  return { instagram, tiktok };
}

describe("SAD-04 the revealed audience, Couche I (0458; modele §4; 13 RG76; 04 RG-CONF13; D46)", () => {
  it("SAD-04 Couche I before: approved, the brand alone accepted, an unknown id, another brand's reveal, an account not holding the brand role: one 42501 introduction_forbidden; the creator, an agent and an admin execute the door not (42501)", async () => {
    const outcome = await scenario(async (tx) => {
      const brandM = await newBrand(tx);
      const brandN = await newBrand(tx);
      const creatorA = await newCreator(tx);
      const creatorB = await newCreator(tx);
      const creatorC = await newCreator(tx);
      await withAudience(tx, creatorA.id);
      await withAudience(tx, creatorC.id);
      const approved = await newIntro(tx, brandM.id, creatorA.id);
      const brandOnly = await newIntro(tx, brandM.id, creatorB.id, {
        brandAccepted: true,
      });
      const nc = await revealed(tx, brandN.id, creatorC.id);
      const forbidden = [
        detailOf(await readAudience(tx, "advertiser", brandM.id, approved)),
        detailOf(await readAudience(tx, "advertiser", brandM.id, brandOnly)),
        detailOf(await readAudience(tx, "advertiser", brandM.id, randomUUID())),
        detailOf(await readAudience(tx, "advertiser", brandM.id, nc)),
        // the creator's account under the brand role it does not hold
        detailOf(await readAudience(tx, "advertiser", creatorC.id, nc)),
      ];
      const denied = [
        codeOf(await readAudience(tx, "creator", creatorC.id, nc)),
        codeOf(
          await actAsMember(
            tx,
            "influx_creator",
            session("creator", brandN.id),
            () => run(tx, READ_AUDIENCE, [nc]),
          ),
        ),
      ];
      for (const [role, accountId] of [
        ["agent", agentA],
        ["admin", adminA],
      ] as const) {
        denied.push(
          await actAsInternal(
            tx,
            role === "agent" ? "influx_agent" : "influx_admin",
            { accountId, role, aal: "aal2" },
            async () => codeOf(await run(tx, READ_AUDIENCE, [nc])),
          ),
        );
      }
      return { forbidden, denied };
    });
    expect(outcome.forbidden).toEqual(
      Array.from({ length: 5 }, () => "42501 introduction_forbidden"),
    );
    expect(outcome.denied).toEqual(["42501", "42501", "42501", "42501"]);
  });

  it("SAD-04 Couche I after: the brand of a revealed introduction reads the exact shares of the shared dimensions alone, line by line, primary first, one source per dimension (the API when included, else declared); the closed list of columns, never an e-mail, a phone, layer N, an account id nor a line id", async () => {
    const outcome = await scenario(async (tx) => {
      const brand = await newBrand(tx);
      const creator = await newCreator(tx);
      await withAudience(tx, creator.id);
      const intro = await revealed(tx, brand.id, creator.id);
      const rows = rowsOf(
        await readAudience(tx, "advertiser", brand.id, intro),
      ).map((row) => row.row);
      return { intro, rows, creator };
    });
    for (const row of outcome.rows) {
      expect(Object.keys(row).sort()).toEqual(AUDIENCE_KEYS);
      expect(row.measured_at).toEqual(expect.any(String));
    }
    const [instagram, tiktok] = outcome.creator.lines.map((line) =>
      String(line.handle),
    );
    const of = (
      network: string,
      handle: string | undefined,
      dimension: string,
      code: string,
      bp: number | null,
      percent: number,
    ) => ({
      introduction_id: outcome.intro,
      network_code: network,
      handle,
      dimension,
      code,
      share_bp: bp,
      share_percent: percent,
      source: bp === null ? "declared" : "official_api",
      measured_at: expect.any(String),
    });
    // Instagram: country and gender declared, its age withheld; TikTok: country and age of the
    // API (its declared country superseded), its gender withheld (declared and measured alike)
    expect(outcome.rows).toEqual([
      of("instagram", instagram, "country", "FR", null, 62),
      of("instagram", instagram, "country", "BE", null, 21),
      of("instagram", instagram, "gender", "female", null, 70),
      of("instagram", instagram, "gender", "male", null, 30),
      of("tiktok", tiktok, "age", "18_24", 5512, 55),
      of("tiktok", tiktok, "country", "US", 6123, 61),
      of("tiktok", tiktok, "country", "CA", 2177, 21),
    ]);
    expect(secretsIn(outcome.rows, outcome.creator.secrets)).toEqual([]);
  });

  it("SAD-04 RG-CONF13: a dimension withdrawn by the creator is gone at the brand's next read, in the same transaction; the creator erased, the brand reads zero rows and the reveal is not denied", async () => {
    const outcome = await scenario(async (tx) => {
      const brand = await newBrand(tx);
      const creator = await newCreator(tx);
      const lines = await withAudience(tx, creator.id);
      const intro = await revealed(tx, brand.id, creator.id);
      const dimensionsOf = async () =>
        rowsOf(await readAudience(tx, "advertiser", brand.id, intro)).map(
          (row) =>
            `${String(row.row.network_code)}:${String(row.row.dimension)}`,
        );
      const before = await dimensionsOf();
      await share(tx, creator.id, lines.instagram, { gender: false });
      await share(tx, creator.id, lines.tiktok, { country: false });
      const after = await dimensionsOf();
      await tx.unsafe("set local session_replication_role = replica");
      await tx`
        update identity.accounts set status = 'deleted', deleted_at = now()
         where id = ${creator.id}`;
      await tx.unsafe("set local session_replication_role = origin");
      const erased = await readAudience(tx, "advertiser", brand.id, intro);
      return { before, after, erased };
    });
    expect([...new Set(outcome.before)]).toEqual([
      "instagram:country",
      "instagram:gender",
      "tiktok:age",
      "tiktok:country",
    ]);
    expect([...new Set(outcome.after)]).toEqual([
      "instagram:country",
      "tiktok:age",
    ]);
    expect(outcome.erased).toEqual({ outcome: "rows", rows: [] });
  });

  it("SAD-04 T4: read_revealed_audience is a STABLE SECURITY DEFINER of influx_intro_owner, empty search_path, executed by influx_advertiser alone; its owner holds USAGE on social and no table there, the line columns of 0427 and the key of a line; the brand reaches neither social, nor the declared audience, nor the rule", async () => {
    const found = await scenario(async (tx) => ({
      functions: await tx<Row[]>`
        select p.oid::regprocedure::text as signature, pg_get_userbyid(p.proowner) as owner,
               p.prosecdef as definer, p.proconfig as config, p.provolatile as volatility,
               coalesce((select array_agg(pg_get_userbyid(a.grantee)::text
                                          order by pg_get_userbyid(a.grantee))
                           from aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a
                          where a.privilege_type = 'EXECUTE' and a.grantee <> p.proowner),
                        '{}') as grantees
          from pg_proc p
         where p.oid in ('matching.read_revealed_audience(uuid)'::regprocedure,
                         'social.shareable_line_audience(uuid)'::regprocedure)
         order by 1`,
      owner: await tx<Row[]>`
        select has_schema_privilege('influx_intro_owner', 'social', 'USAGE') as social_usage,
               (select coalesce(array_agg(c.relname::text order by c.relname), '{}')
                  from pg_class c
                 where c.relnamespace = 'social'::regnamespace
                   and c.relkind in ('r', 'p', 'v', 'm')
                   and (has_any_column_privilege('influx_intro_owner', c.oid,
                                                 'SELECT, INSERT, UPDATE, REFERENCES')
                        or has_table_privilege('influx_intro_owner', c.oid,
                                               'DELETE, TRUNCATE, TRIGGER'))) as social_tables,
               (select coalesce(array_agg(a.attname::text order by a.attname), '{}')
                  from pg_attribute a
                 where a.attrelid = 'profiles.creator_social_accounts'::regclass
                   and a.attnum > 0 and not a.attisdropped
                   and has_column_privilege('influx_intro_owner', a.attrelid, a.attnum,
                                            'SELECT')) as line_columns`,
      brand: await tx<Row[]>`
        select has_schema_privilege('influx_advertiser', 'social', 'USAGE') as social_usage,
               (select coalesce(array_agg(t.relation order by t.relation), '{}')
                  from (values ('profiles.creator_audience_countries'),
                               ('profiles.creator_audience_ages'),
                               ('profiles.creator_audience_genders'),
                               ('profiles.creator_social_accounts')) t (relation)
                 where has_any_column_privilege('influx_advertiser', t.relation, 'SELECT'))
                 as audience_tables,
               has_function_privilege('influx_advertiser',
                                      'social.shareable_line_audience(uuid)', 'EXECUTE')
                 as rule`,
    }));
    expect(found.functions).toEqual([
      {
        signature: "matching.read_revealed_audience(uuid)",
        owner: "influx_intro_owner",
        definer: true,
        config: ['search_path=""'],
        volatility: "s",
        grantees: ["influx_advertiser"],
      },
      {
        signature: "social.shareable_line_audience(uuid)",
        owner: "influx_audience_definer",
        definer: true,
        config: ['search_path=""'],
        volatility: "s",
        grantees: ["influx_identity_definer", "influx_intro_owner"],
      },
    ]);
    // the columns its reveal policy of 0427 serves, and the key of a line the rule takes (0458)
    expect(found.owner).toEqual([
      {
        social_usage: true,
        social_tables: [],
        line_columns: [
          "account_id",
          "avg_comments_per_post",
          "avg_reach_per_post",
          "created_at",
          "engagement_rate_bp",
          "figures_measured_at",
          "figures_source",
          "followers_count",
          "handle",
          "id",
          "is_primary",
          "network_code",
          "posts_last_30_days",
          "profile_url",
          "pseudonym",
        ],
      },
    ]);
    expect(found.brand).toEqual([
      { social_usage: false, audience_tables: [], rule: false },
    ]);
  });
});

// T4 ----------------------------------------------------------------------------------------------

describe("L4D-02 the door and its two policies (T4)", () => {
  it("L4D-02 T4: read_revealed_party is a STABLE SECURITY DEFINER of influx_intro_owner, empty search_path, executed by the two members alone; each policy reads for influx_intro_owner alone, under the reveal of the session's account and its role", async () => {
    const found = await scenario(async (tx) => ({
      functions: await tx<Row[]>`
        select p.oid::regprocedure::text as signature, pg_get_userbyid(p.proowner) as owner,
               p.prosecdef as definer, p.proconfig as config, p.provolatile as volatility,
               coalesce((select array_agg(pg_get_userbyid(a.grantee)::text
                                          order by pg_get_userbyid(a.grantee))
                           from aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a
                          where a.privilege_type = 'EXECUTE' and a.grantee <> p.proowner),
                        '{}') as grantees
          from pg_proc p
         where p.pronamespace = 'matching'::regnamespace and p.proname = 'read_revealed_party'`,
      policies: await tx<
        {
          table: string;
          name: string;
          roles: string[];
          cmd: string;
          qual: string;
        }[]
      >`
        select tablename::text as table, policyname::text as name, roles::text[] as roles, cmd,
               qual
          from pg_policies
         where schemaname = 'profiles'
           and tablename in ('creator_social_accounts', 'advertiser_contact_details')
           and 'influx_intro_owner' = any (roles)
         order by 1`,
      direct: await tx<{ role: string; relation: string }[]>`
        select t.role, t.relation
          from (values ('influx_advertiser', 'profiles.creator_social_accounts'),
                       ('influx_advertiser', 'profiles.creator_identities'),
                       ('influx_creator', 'profiles.advertiser_contact_details')) t (role, relation)
         where has_any_column_privilege(t.role, t.relation, 'SELECT')
         order by 1, 2`,
    }));
    expect(found.functions).toEqual([
      {
        signature: "matching.read_revealed_party(uuid)",
        owner: "influx_intro_owner",
        definer: true,
        config: ['search_path=""'],
        volatility: "s",
        grantees: ["influx_advertiser", "influx_creator"],
      },
    ]);
    expect(
      found.policies.map(({ table, name, roles, cmd }) => ({
        table,
        name,
        roles,
        cmd,
      })),
    ).toEqual([
      {
        table: "advertiser_contact_details",
        name: "advertiser_contact_details_intro_owner_revealed_select",
        roles: ["influx_intro_owner"],
        cmd: "SELECT",
      },
      {
        table: "creator_social_accounts",
        name: "creator_social_accounts_intro_owner_revealed_select",
        roles: ["influx_intro_owner"],
        cmd: "SELECT",
      },
    ]);
    for (const policy of found.policies) {
      expect(policy.qual).toMatch(/identity_revealed_at IS NOT NULL/);
      expect(policy.qual).toMatch(/current_account_id\(\)/);
      expect(policy.qual).toMatch(/current_account_role\(\)/);
    }
    // the brand reads no line, the creator no contact detail, nobody layer N, directly
    expect(found.direct).toEqual([]);
  });
});
