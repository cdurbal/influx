// L4D line 04 (archives/jalons/l4d/modele.md §6; 13 RG78, RG88, RG94, RG111; 16 RG101; 0429; founder 2026-12-24):
// what the worker reads to write an introduction e-mail, matching.introduction_email_context().
// - TM2.2 the reveal confirmation of each party: reference, instant of the reveal, the brand's legal
//   name, the creator's public alias, the owner agent's first name, the campaign (its internal
//   reference to the brand alone), the CGU version and acceptance instant OF THE RECIPIENT.
// - An invitation names nobody; a refusal by INFLUXX carries its typed reason alone.
// - The door: a line in processing for the calling worker only (55000), a worker identifier (22023),
//   EXECUTE influx_worker alone (42501 for a member or an agent).
// - The two policies of influx_intro_owner outside a member session (I-4): the brand's profile and the
//   agent's first name of a REVEALED introduction only; nothing of a contact.
// - 0430 (L4DS-1; 13 RG45, RG111; 03 C(18)): a refusal by INFLUXX, sent by reject_introduction, is
//   told as the recipient's own projection tells it: the initiator its origin and typed reason, the
//   party attached in the queue (0412 b) the origin of its own submission and the neutral reason of its
//   list; a recipient the projection does not show as rejected reads both NULL.
// - 0455 (L4KS-1; l4k/modele.md §2; 09 RG7, CA6): the reveal e-mail names the campaign by the title of
//   its CURRENT published snapshot, never by the row, which holds a revision pending or refused; NULL
//   without a snapshot; influx_intro_owner reads, outside a session, the snapshot of a revealed
//   introduction's campaign only.
// Each case runs in a rolled-back transaction of the local superuser, which writes the fixtures
// outside the guards and acts as the worker does.
import {
  accountIdOf,
  CAMPAIGN_IDS,
  inRolledBackTransaction,
  type UserContext,
} from "@influx/test-kit/db";
import { randomInt, randomUUID } from "node:crypto";
import type postgres from "postgres";
import { beforeAll, describe, expect, it } from "vitest";
import { civilDateIn } from "./campaign-dates-kit.ts";
import { publishAsInflux } from "./campaign-publication-kit.ts";
import {
  actAs,
  actAsInternal,
  actAsMember,
  localSuperuser,
  testDataSet,
} from "./support.ts";

type Tx = postgres.TransactionSql;
type Row = Record<string, unknown>;
type Parameter = postgres.ParameterOrJSON<never> | null | undefined;

const agentA = accountIdOf("agent", "a");
const WORKER = "w-l4d-04";
const CONTEXT =
  "select c.* from matching.introduction_email_context($1::bigint, $2::text) c";

type Outcome<T> =
  | { outcome: "rows"; rows: T[] }
  | { outcome: "error"; code: string; detail: string | undefined };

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
  return `MER-2096-${String(sequence % 1000000).padStart(6, "0")}`;
}

async function newAccount(
  tx: Tx,
  role: "advertiser" | "creator",
  language: "fr" | "en",
): Promise<string> {
  const id = randomUUID();
  await tx`
    insert into identity.accounts
      (id, auth_user_id, email, email_verified_at, country_code, preferred_language, display_name,
       is_adult_attested, adult_attested_at, declared_status, timezone)
    values (${id}, ${randomUUID()}, ${`l4d-04-${id}@example.test`}, now(), 'FR', ${language},
            'L4D 04 Person', true, now(), ${role === "creator" ? "individual" : "business"},
            ${role === "creator" ? "America/Toronto" : "Europe/Paris"})`;
  await tx`insert into identity.account_roles (account_id, role) values (${id}, ${role})`;
  return id;
}

type Pair = { brand: string; creator: string; alias: string };

async function newPair(tx: Tx): Promise<Pair> {
  const brand = await newAccount(tx, "advertiser", "fr");
  await tx`
    insert into profiles.advertiser_profiles
      (account_id, legal_name, primary_sector_code, company_size_band)
    values (${brand}, 'L4D-04 Maison', 'beauty_personal_care', '11_50')`;
  const creator = await newAccount(tx, "creator", "en");
  const [row] = await tx<{ alias: string }[]>`
    insert into profiles.creator_public_profiles
      (account_id, alias, residence_country_code, headline)
    values (${creator}, profiles.new_creator_alias(), 'FR', 'L4D-04 creator')
    returning alias`;
  await tx`
    update profiles.creator_public_profiles set status = 'published', published_at = now()
     where account_id = ${creator}`;
  return { brand, creator, alias: String(row?.alias) };
}

async function outsideTheGuards(
  tx: Tx,
  fn: () => Promise<unknown>,
): Promise<void> {
  await tx.unsafe("set local session_replication_role = replica");
  await fn();
  await tx.unsafe("set local session_replication_role = origin");
}

async function termsInForce(tx: Tx): Promise<{ id: string; label: string }> {
  const [row] = await tx<{ id: string; label: string }[]>`
    select id::text, version_label as label
      from identity.terms_versions
     where id = (select id from identity.terms_in_force('terms_of_service', 'fr'))`;
  if (row === undefined) throw new Error("no CGU version in force");
  return row;
}

/** An introduction owned by agent a, both parties accepted at distinct instants, revealed or not. */
async function newIntro(
  tx: Tx,
  pair: Pair,
  fields: { revealed: boolean; reason?: string | null; campaign?: string },
): Promise<{ id: string; reference: string }> {
  const terms = await termsInForce(tx);
  const reference = nextReference();
  const [row] = await tx<{ id: string }[]>`
    insert into matching.introductions
      (reference, origin, advertiser_account_id, creator_account_id, owner_agent_id, campaign_id,
       advertiser_country_at_intro, creator_country_at_intro, status, sla_due_at, decided_at,
       advertiser_accepted_at, advertiser_terms_version_id, creator_accepted_at,
       creator_terms_version_id)
    values (${reference}, 'brand_contact_request', ${pair.brand}, ${pair.creator}, ${agentA},
            ${fields.campaign ?? null}::uuid,
            'FR', 'FR', 'approved', '2099-01-01T00:00:00Z', now(),
            '2026-12-20T15:05:00Z', ${terms.id}::uuid, '2026-12-21T08:00:00Z', ${terms.id}::uuid)
    returning id::text`;
  if (row === undefined) throw new Error("no introduction");
  if (fields.revealed) {
    await outsideTheGuards(
      tx,
      () =>
        tx`update matching.introductions set identity_revealed_at = '2026-12-24T09:30:00Z'
            where id = ${row.id}`,
    );
  }
  return { id: row.id, reference };
}

/** Queues the `kind` e-mail of `intro` to `account` and puts its line in processing for WORKER. */
async function queued(
  tx: Tx,
  intro: string,
  kind: string,
  account: string,
  worker = WORKER,
): Promise<string> {
  await tx.unsafe(
    "select matching.queue_introduction_email($1, $2::matching.introduction_email_kind, $3, gen_random_uuid())",
    [intro, kind, account],
  );
  return inProcessing(tx, intro, kind, account, worker);
}

/** Puts the `kind` e-mail line of `intro` to `account`, already queued, in processing for `worker`. */
async function inProcessing(
  tx: Tx,
  intro: string,
  kind: string,
  account: string,
  worker = WORKER,
): Promise<string> {
  const [row] = await tx<{ id: string }[]>`
    select outbox_event_id::text as id from matching.introduction_emails
     where introduction_id = ${intro} and email_kind = ${kind}::matching.introduction_email_kind
       and recipient_account_id = ${account}`;
  if (row === undefined) throw new Error("no e-mail line");
  await outsideTheGuards(
    tx,
    () => tx`
      update leads.outbox_events
         set status = 'processing', locked_by = ${worker}, locked_at = now(), attempts = 1
       where id = ${row.id}::bigint`,
  );
  return row.id;
}

function asWorker<T = Row>(
  tx: Tx,
  statement: string,
  parameters: readonly Parameter[],
): Promise<Outcome<T>> {
  return actAs(tx, "worker", () => run<T>(tx, statement, parameters));
}

function member(
  accountId: string,
  role: "advertiser" | "creator",
): UserContext {
  return { accountId, role, aal: "aal1" };
}

type Origin = "brand_contact_request" | "creator_application";

/**
 * An entry of queue 8 of `origin` on campaign a, claimed by agent a: the initiator's submission and
 * acceptance and, when `attached`, the other party's submission of the other kind written while it
 * waited (0412 b, its acceptance written by the attachment).
 */
async function claimedEntry(
  tx: Tx,
  pair: Pair,
  origin: Origin,
  attached: boolean,
): Promise<string> {
  const terms = await termsInForce(tx);
  const brandAccepted = attached || origin === "brand_contact_request";
  const creatorAccepted = attached || origin === "creator_application";
  const [row] = await tx<{ id: string }[]>`
    insert into matching.introductions
      (reference, origin, advertiser_account_id, creator_account_id, campaign_id,
       advertiser_country_at_intro, creator_country_at_intro, status, sla_due_at,
       advertiser_accepted_at, advertiser_terms_version_id, creator_accepted_at,
       creator_terms_version_id)
    values (${nextReference()}, ${origin}, ${pair.brand}, ${pair.creator}, ${CAMPAIGN_IDS.a},
            'FR', 'FR', 'pending_review', '2099-01-01T00:00:00Z',
            case when ${brandAccepted}::boolean then now() end,
            case when ${brandAccepted}::boolean then ${terms.id}::uuid end,
            case when ${creatorAccepted}::boolean then now() end,
            case when ${creatorAccepted}::boolean then ${terms.id}::uuid end)
    returning id::text`;
  if (row === undefined) throw new Error("no introduction");
  const kinds: Origin[] = attached
    ? ["brand_contact_request", "creator_application"]
    : [origin];
  for (const kind of kinds) {
    const application = kind === "creator_application";
    await tx`
      insert into matching.interest_submissions
        (introduction_id, submitted_by_account_id, submitted_by_role, kind, campaign_id,
         attempt_no, pitch, concept, accepts_gift, available_on_period, terms_version_id)
      values (${row.id}, ${application ? pair.creator : pair.brand},
              ${application ? "creator" : "advertiser"}, ${kind},
              ${application ? CAMPAIGN_IDS.a : null}, ${application ? 1 : null},
              ${`L4D fix-5 ${kind} ${"p".repeat(130)}`},
              ${application ? "L4D fix-5 concept" : null}, ${application ? true : null},
              ${application ? true : null}, ${terms.id}::uuid)`;
  }
  await tx`
    update matching.introductions
       set status = 'in_review', claimed_by_agent_id = ${agentA},
           claimed_at = now() - interval '2 hours', claim_expires_at = now() + interval '1 hour'
     where id = ${row.id}`;
  return row.id;
}

/** Agent a refuses `intro` with `reason` through matching.reject_introduction (13 RG45). */
async function rejectAsAgent(
  tx: Tx,
  intro: string,
  reason: string,
): Promise<void> {
  rowsOf(
    await actAsInternal(
      tx,
      "influx_agent",
      { accountId: agentA, role: "agent", aal: "aal2" },
      () =>
        run(
          tx,
          "select true as done from matching.reject_introduction($1::uuid, $2::text, null::text)",
          [intro, reason],
        ),
    ),
  );
}

/** What the worker reads of the rejection_motivated e-mail of `intro` to `account`. */
async function refusalRead(
  tx: Tx,
  intro: string,
  account: string,
): Promise<Row> {
  const line = await inProcessing(tx, intro, "rejection_motivated", account);
  const [row] = rowsOf(await asWorker(tx, CONTEXT, [line, WORKER]));
  if (row === undefined) throw new Error("no context row");
  return {
    recipient_side: row.recipient_side,
    origin: row.origin,
    rejection_reason_code: row.rejection_reason_code,
  };
}

// the cases ---------------------------------------------------------------------------------------

describe("TM2.2 the facts of a reveal confirmation (0429; 13 RG78)", () => {
  it("TM2.2 each party reads the two names, the agent, the campaign and ITS OWN CGU and date, in its language and zone; the creator never the brand's internal reference", async () => {
    const outcome = await scenario(async (tx) => {
      const pair = await newPair(tx);
      const intro = await newIntro(tx, pair, { revealed: true });
      const brandLine = await queued(
        tx,
        intro.id,
        "reveal_confirmation",
        pair.brand,
      );
      const creatorLine = await queued(
        tx,
        intro.id,
        "reveal_confirmation",
        pair.creator,
      );
      const brand = rowsOf(await asWorker(tx, CONTEXT, [brandLine, WORKER]));
      const creator = rowsOf(
        await asWorker(tx, CONTEXT, [creatorLine, WORKER]),
      );
      const [agent] = await tx<{ first_name: string }[]>`
        select first_name from identity.agent_profiles where account_id = ${agentA}`;
      const terms = await termsInForce(tx);
      return { pair, intro, brand, creator, agent: agent?.first_name, terms };
    });
    const [brand] = outcome.brand;
    const [creator] = outcome.creator;
    expect(brand).toEqual(
      expect.objectContaining({
        introduction_id: outcome.intro.id,
        email_kind: "reveal_confirmation",
        recipient_side: "advertiser",
        locale: "fr",
        time_zone: "Europe/Paris",
        reference: outcome.intro.reference,
        origin: "brand_contact_request",
        brand_name: "L4D-04 Maison",
        creator_alias: outcome.pair.alias,
        agent_first_name: outcome.agent,
        terms_version_label: outcome.terms.label,
      }),
    );
    expect(new Date(brand?.revealed_at as string).toISOString()).toBe(
      "2026-12-24T09:30:00.000Z",
    );
    expect(new Date(brand?.terms_accepted_at as string).toISOString()).toBe(
      "2026-12-20T15:05:00.000Z",
    );
    expect(creator).toEqual(
      expect.objectContaining({
        recipient_side: "creator",
        locale: "en",
        time_zone: "America/Toronto",
        brand_name: "L4D-04 Maison",
        creator_alias: outcome.pair.alias,
        campaign_reference: null,
      }),
    );
    expect(new Date(creator?.terms_accepted_at as string).toISOString()).toBe(
      "2026-12-21T08:00:00.000Z",
    );
    // never an address, a phone, a page nor an amount in what the worker reads
    for (const row of [brand, creator]) {
      expect(JSON.stringify(row)).not.toContain("@");
      expect(Object.keys(row ?? {})).not.toEqual(
        expect.arrayContaining(["email", "phone", "contact_email", "amount"]),
      );
    }
  });

  it("an invitation names nobody; a refusal by INFLUXX carries its typed reason alone; a line without a journal line gives no row", async () => {
    const outcome = await scenario(async (tx) => {
      const pair = await newPair(tx);
      const intro = await newIntro(tx, pair, { revealed: false });
      const invitation = await queued(tx, intro.id, "invitation", pair.creator);
      const read = rowsOf(await asWorker(tx, CONTEXT, [invitation, WORKER]));
      const otherPair = await newPair(tx);
      const declined = await newIntro(tx, otherPair, { revealed: false });
      await outsideTheGuards(
        tx,
        () => tx`
          update matching.introductions
             set status = 'rejected', rejection_reason_code = 'off_brief'
           where id = ${declined.id}`,
      );
      const rejection = await queued(
        tx,
        declined.id,
        "rejection_motivated",
        otherPair.brand,
      );
      const motivated = rowsOf(
        await asWorker(tx, CONTEXT, [rejection, WORKER]),
      );
      // a line of brevo_transactional in processing whose journal line is gone
      await outsideTheGuards(
        tx,
        () =>
          tx`delete from matching.introduction_emails where outbox_event_id = ${invitation}::bigint`,
      );
      const orphan = rowsOf(await asWorker(tx, CONTEXT, [invitation, WORKER]));
      return { read, motivated, orphan };
    });
    expect(outcome.read).toEqual([
      expect.objectContaining({
        email_kind: "invitation",
        brand_name: null,
        creator_alias: null,
        agent_first_name: null,
        campaign_title: null,
        revealed_at: null,
        terms_version_label: null,
        rejection_reason_code: null,
      }),
    ]);
    expect(outcome.motivated).toEqual([
      expect.objectContaining({
        email_kind: "rejection_motivated",
        rejection_reason_code: "off_brief",
        brand_name: null,
      }),
    ]);
    expect(outcome.orphan).toEqual([]);
  });
});

describe("L4D fix-5 a refusal by INFLUXX told as the recipient's projection tells it (0430; L4DS-1; 13 RG45, RG111; 03 C(18))", () => {
  it("L4D fix-5 a creator attached to a brand's request: the brand reads its origin and off_brief; the creator the origin of its application and application_not_retained, never the brand's request nor the agent's judgement", async () => {
    const outcome = await scenario(async (tx) => {
      const pair = await newPair(tx);
      const intro = await claimedEntry(tx, pair, "brand_contact_request", true);
      await rejectAsAgent(tx, intro, "off_brief");
      return {
        brand: await refusalRead(tx, intro, pair.brand),
        creator: await refusalRead(tx, intro, pair.creator),
      };
    });
    expect(outcome).toEqual({
      brand: {
        recipient_side: "advertiser",
        origin: "brand_contact_request",
        rejection_reason_code: "off_brief",
      },
      creator: {
        recipient_side: "creator",
        origin: "creator_application",
        rejection_reason_code: "application_not_retained",
      },
    });
  });

  it("L4D fix-5 a brand attached to a creator's application: the creator reads its origin and application_off_brief; the brand the origin of its request and not_retained, never the creator's application nor the agent's judgement", async () => {
    const outcome = await scenario(async (tx) => {
      const pair = await newPair(tx);
      const intro = await claimedEntry(tx, pair, "creator_application", true);
      await rejectAsAgent(tx, intro, "application_off_brief");
      return {
        creator: await refusalRead(tx, intro, pair.creator),
        brand: await refusalRead(tx, intro, pair.brand),
      };
    });
    expect(outcome).toEqual({
      creator: {
        recipient_side: "creator",
        origin: "creator_application",
        rejection_reason_code: "application_off_brief",
      },
      brand: {
        recipient_side: "advertiser",
        origin: "brand_contact_request",
        rejection_reason_code: "not_retained",
      },
    });
  });

  it("L4D fix-5 EC-L4D-fix-5-1: a line to a party its projection does not show as rejected (the target, which never acted, C(18)) reads origin and reason NULL, the worker failing it visibly", async () => {
    const outcome = await scenario(async (tx) => {
      const pair = await newPair(tx);
      const intro = await claimedEntry(
        tx,
        pair,
        "brand_contact_request",
        false,
      );
      await rejectAsAgent(tx, intro, "off_brief");
      const [sent] = await tx<{ n: number }[]>`
        select count(*)::int as n from matching.introduction_emails
         where introduction_id = ${intro} and email_kind = 'rejection_motivated'`;
      // a line queued by hand to the target: reject_introduction never writes it
      const line = await queued(tx, intro, "rejection_motivated", pair.creator);
      const [row] = rowsOf(await asWorker(tx, CONTEXT, [line, WORKER]));
      return {
        sent: sent?.n,
        brand: await refusalRead(tx, intro, pair.brand),
        target: {
          email_kind: row?.email_kind,
          origin: row?.origin,
          rejection_reason_code: row?.rejection_reason_code,
        },
      };
    });
    expect(outcome).toEqual({
      sent: 1,
      brand: {
        recipient_side: "advertiser",
        origin: "brand_contact_request",
        rejection_reason_code: "off_brief",
      },
      target: {
        email_kind: "rejection_motivated",
        origin: null,
        rejection_reason_code: null,
      },
    });
  });
});

describe("L4D-04 the door of the worker (0429)", () => {
  it("L4D-04 another worker or a line not in processing: 55000; a malformed worker: 22023; a member or an agent: 42501", async () => {
    const outcome = await scenario(async (tx) => {
      const pair = await newPair(tx);
      const intro = await newIntro(tx, pair, { revealed: true });
      const line = await queued(
        tx,
        intro.id,
        "reveal_confirmation",
        pair.brand,
      );
      const other = codeOf(await asWorker(tx, CONTEXT, [line, "w-other"]));
      const malformed = codeOf(
        await asWorker(tx, CONTEXT, [line, "bad worker!"]),
      );
      const asBrand = codeOf(
        await actAsMember(
          tx,
          "influx_advertiser",
          member(pair.brand, "advertiser"),
          () => run(tx, CONTEXT, [line, WORKER]),
        ),
      );
      const asAgent = codeOf(
        await actAsInternal(
          tx,
          "influx_agent",
          { accountId: agentA, role: "agent", aal: "aal2" },
          () => run(tx, CONTEXT, [line, WORKER]),
        ),
      );
      await outsideTheGuards(
        tx,
        () => tx`update leads.outbox_events set status = 'pending', locked_by = null, locked_at = null
                  where id = ${line}::bigint`,
      );
      const pending = codeOf(await asWorker(tx, CONTEXT, [line, WORKER]));
      return { other, malformed, asBrand, asAgent, pending };
    });
    expect(outcome).toEqual({
      other: "55000",
      malformed: "22023",
      asBrand: "42501",
      asAgent: "42501",
      pending: "55000",
    });
  });
});

describe("L4D-04 I-4: what influx_intro_owner reads outside a member session (0429)", () => {
  it("L4D-04 the brand's profile and the agent's first name of a revealed introduction only; nothing before the reveal; never a contact of the brand", async () => {
    const outcome = await scenario(async (tx) => {
      const revealedPair = await newPair(tx);
      await newIntro(tx, revealedPair, { revealed: true });
      const hiddenPair = await newPair(tx);
      await newIntro(tx, hiddenPair, { revealed: false });
      await tx.unsafe("set local role influx_intro_owner");
      const brands = await tx<{ account_id: string }[]>`
        select account_id::text from profiles.advertiser_profiles
         where account_id in (${revealedPair.brand}, ${hiddenPair.brand})`;
      const agents = await tx<{ n: number }[]>`
        select count(*)::int as n from identity.agent_profiles where account_id = ${agentA}`;
      const contact = await run(
        tx,
        "select contact_email from profiles.advertiser_contact_details limit 1",
      );
      await tx.unsafe("reset role");
      return {
        brands: brands.map((row) => row.account_id),
        agents: agents[0]?.n,
        contact: codeOf(contact),
        revealed: revealedPair.brand,
      };
    });
    expect(outcome.brands).toEqual([outcome.revealed]);
    expect(outcome.agents).toBe(1);
    expect(outcome.contact).toBe("42501");
  });
});

// 0455 (L4KS-1): the campaign named by its published version --------------------------------------
// The fixtures and gestures of l4k-campaign-correction.test.ts (L4K-T1), as apps/api calls them.

const PUBLISHED_TITLE = "L4K fix-3 published title";
const PENDING_TITLE = "L4K fix-3 title never validated";

/** The calendar of the fixture: RG70 deadline <= delivery <= start <= end, distinct days. */
const DATES = {
  close: civilDateIn(10),
  due: civilDateIn(20),
  start: civilDateIn(25),
  end: civilDateIn(60),
};

/** A brand whose profile is complete and published, with an active logo, and a creator. */
async function completePair(tx: Tx): Promise<Pair> {
  const brand = await newAccount(tx, "advertiser", "fr");
  await tx`
    insert into profiles.advertiser_profiles
      (account_id, legal_name, primary_sector_code, company_size_band, website_domain, presentation,
       exclusivity_band, collaboration_rhythm, offers_non_monetary, contact_role)
    values (${brand}, 'L4K fix-3 Maison', 'beauty_personal_care', '11_50', 'l4k-fix-3.example',
            'A brand of the L4K tests, which writes its own words.', 'le_3m', 'recurring', true,
            'partnerships_influence')`;
  await tx`insert into profiles.advertiser_target_markets (account_id, slot, country_code)
           values (${brand}, 1, 'FR')`;
  await tx`insert into profiles.advertiser_working_languages (account_id, language_code)
           values (${brand}, 'fr')`;
  await tx`insert into profiles.advertiser_topics (account_id, slot, topic_code)
           values (${brand}, 1, 'wellness')`;
  await tx`insert into profiles.advertiser_networks (account_id, network_code)
           values (${brand}, 'tiktok')`;
  await tx`insert into profiles.advertiser_formats (account_id, format_code)
           values (${brand}, 'tiktok_video')`;
  await tx`insert into profiles.advertiser_audience_countries (account_id, slot, country_code)
           values (${brand}, 1, 'FR')`;
  await tx`insert into profiles.advertiser_usage_rights (account_id, usage_right_code)
           values (${brand}, 'organic_repost')`;
  await tx`update profiles.advertiser_profiles set status = 'published' where account_id = ${brand}`;
  await tx`
    insert into profiles.brand_logo_objects
      (account_id, state, received_bytes, byte_size, width, height, activated_at)
    values (${brand}, 'active', 2048, 1024, 256, 128, now())`;
  const creator = await newAccount(tx, "creator", "en");
  const [row] = await tx<{ alias: string }[]>`
    insert into profiles.creator_public_profiles
      (account_id, alias, residence_country_code, headline)
    values (${creator}, profiles.new_creator_alias(), 'FR', 'L4K fix-3 creator')
    returning alias`;
  await tx`
    update profiles.creator_public_profiles set status = 'published', published_at = now()
     where account_id = ${creator}`;
  return { brand, creator, alias: String(row?.alias) };
}

/** A complete campaign of `brand`, submitted; published by INFLUX (its snapshot) when `published`. */
async function campaignOf(
  tx: Tx,
  brand: string,
  published: boolean,
): Promise<string> {
  const [row] = await tx<{ id: string }[]>`
    insert into campaigns.campaigns
      (advertiser_account_id, status, title, campaign_type_code, public_summary, brief,
       internal_reference, product_description, sector_code, restrictions, product_is_sent,
       product_value_band_code, creator_keeps_product, shipping_costs_borne_by, usage_rights_code,
       usage_rights_duration_band, usage_rights_territory_scope, exclusivity_band,
       content_review_delay, audience_gender_code, currency, remuneration_kind,
       per_creator_budget_band_code, creators_wanted, total_budget_minor, applications_close_on,
       content_due_on, starts_on, ends_on, max_applications, submitted_at)
    values (${brand}, 'pending_review', ${PUBLISHED_TITLE}, 'product_placement',
            ${`L4K fix-3 summary ${"s".repeat(120)}`}, ${`L4K fix-3 brief ${"b".repeat(300)}`},
            'L4K-FIX-3-REF', ${`L4K fix-3 product ${"p".repeat(20)}`}, 'sports_leisure',
            'L4K fix-3 restrictions', true, 'under_100', true, 'brand', 'organic_repost', '3m',
            'worldwide', 'none', '5bd', 'mixed', 'EUR', 'cash', '500_1000', 3, 3000000,
            ${DATES.close}, ${DATES.due}, ${DATES.start}, ${DATES.end}, null, now())
    returning id::text`;
  if (row === undefined) throw new Error("no campaign");
  await tx`
    insert into campaigns.campaign_key_messages (campaign_id, position, body)
    values (${row.id}, 1, 'L4K fix-3 key message')`;
  await tx`
    insert into campaigns.campaign_deliverables
      (campaign_id, slot, network_code, format_code, quantity)
    values (${row.id}, 1, 'tiktok', 'tiktok_video', 1)`;
  await tx`
    insert into campaigns.campaign_audience_countries (campaign_id, slot, country_code)
    values (${row.id}, 1, 'FR')`;
  await tx`
    insert into campaigns.campaign_topics (campaign_id, slot, topic_code)
    values (${row.id}, 1, 'beauty')`;
  await tx`
    insert into campaigns.campaign_audience_languages (campaign_id, language_code)
    values (${row.id}, 'fr')`;
  if (published) await publishAsInflux(tx, row.id);
  return row.id;
}

function asBrand<T>(tx: Tx, brand: string, fn: () => Promise<T>): Promise<T> {
  return actAsMember(tx, "influx_advertiser", member(brand, "advertiser"), fn);
}

function asAgentA<T>(tx: Tx, fn: () => Promise<T>): Promise<T> {
  return actAsInternal(
    tx,
    "influx_agent",
    { accountId: agentA, role: "agent", aal: "aal2" },
    fn,
  );
}

/** The brand changes the title of its published campaign, sends the revision, agent a refuses it. */
async function titleRevision(
  tx: Tx,
  brand: string,
  campaign: string,
): Promise<{ refuse: () => Promise<void> }> {
  rowsOf(
    await asBrand(tx, brand, () =>
      run(
        tx,
        "select * from campaigns.save_published_campaign($1::uuid, $2::text::jsonb)",
        [campaign, JSON.stringify({ title: PENDING_TITLE })],
      ),
    ),
  );
  rowsOf(
    await asBrand(tx, brand, () =>
      run(
        tx,
        "select * from campaigns.submit_own_campaign($1::uuid, $2::text)",
        [campaign, null],
      ),
    ),
  );
  return {
    refuse: async () => {
      const [entry] = await tx<{ id: string }[]>`
        select id::text from campaigns.campaign_review_entries
         where campaign_id = ${campaign} and kind = 'revision' and state = 'open'`;
      if (entry === undefined) throw new Error("no open revision");
      const [opened] = rowsOf(
        await asAgentA(tx, () =>
          run<{ review_token: string | null }>(
            tx,
            "select * from campaigns.open_campaign_review_entry($1::uuid)",
            [entry.id],
          ),
        ),
      );
      if (opened?.review_token == null) throw new Error("no claim");
      rowsOf(
        await asAgentA(tx, () =>
          run(
            tx,
            "select * from campaigns.reject_campaign_review_entry($1::uuid, $2::text, $3::text, $4::text, $5::text)",
            [entry.id, opened.review_token, "brief_insufficient", null, null],
          ),
        ),
      );
    },
  };
}

/** The campaign title the worker reads for each of `lines`. */
async function titlesRead(tx: Tx, lines: string[]): Promise<unknown[]> {
  const titles: unknown[] = [];
  for (const line of lines) {
    const [row] = rowsOf(await asWorker(tx, CONTEXT, [line, WORKER]));
    titles.push(row?.campaign_title);
  }
  return titles;
}

describe("L4K fix-3 L4KS-1 the reveal e-mail names the campaign by its published title (0455; 09 RG7, CA6)", () => {
  it("L4K fix-3 L4KS-1 a revision of the title pending then refused: the creator and the brand read the published title, never the row's", async () => {
    const outcome = await scenario(async (tx) => {
      const pair = await completePair(tx);
      const campaign = await campaignOf(tx, pair.brand, true);
      const intro = await newIntro(tx, pair, { revealed: true, campaign });
      const revision = await titleRevision(tx, pair.brand, campaign);
      const lines = [
        await queued(tx, intro.id, "reveal_confirmation", pair.creator),
        await queued(tx, intro.id, "reveal_confirmation", pair.brand),
      ];
      const pending = await titlesRead(tx, lines);
      await revision.refuse();
      const refused = await titlesRead(tx, lines);
      const [row] = await tx<{ title: string; status: string }[]>`
        select title, status::text from campaigns.campaigns where id = ${campaign}`;
      return { pending, refused, row };
    });
    expect(outcome.row).toEqual({ title: PENDING_TITLE, status: "published" });
    expect(outcome.pending).toEqual([PUBLISHED_TITLE, PUBLISHED_TITLE]);
    expect(outcome.refused).toEqual([PUBLISHED_TITLE, PUBLISHED_TITLE]);
  });

  it("L4K fix-3 L4KS-1 a campaign without a snapshot: the title NULL (noCampaign), the brand still reads its internal reference", async () => {
    const outcome = await scenario(async (tx) => {
      const pair = await completePair(tx);
      const campaign = await campaignOf(tx, pair.brand, false);
      const intro = await newIntro(tx, pair, { revealed: true, campaign });
      const creatorLine = await queued(
        tx,
        intro.id,
        "reveal_confirmation",
        pair.creator,
      );
      const brandLine = await queued(
        tx,
        intro.id,
        "reveal_confirmation",
        pair.brand,
      );
      const [creator] = rowsOf(
        await asWorker(tx, CONTEXT, [creatorLine, WORKER]),
      );
      const [brand] = rowsOf(await asWorker(tx, CONTEXT, [brandLine, WORKER]));
      return {
        creator: {
          title: creator?.campaign_title,
          reference: creator?.campaign_reference,
        },
        brand: {
          title: brand?.campaign_title,
          reference: brand?.campaign_reference,
        },
      };
    });
    expect(outcome).toEqual({
      creator: { title: null, reference: null },
      brand: { title: null, reference: "L4K-FIX-3-REF" },
    });
  });

  it("L4K fix-3 I-4 influx_intro_owner reads, outside a member session, the snapshot of a revealed introduction's campaign only", async () => {
    const outcome = await scenario(async (tx) => {
      const revealedPair = await completePair(tx);
      const revealed = await campaignOf(tx, revealedPair.brand, true);
      await newIntro(tx, revealedPair, { revealed: true, campaign: revealed });
      const hiddenPair = await completePair(tx);
      const hidden = await campaignOf(tx, hiddenPair.brand, true);
      await newIntro(tx, hiddenPair, { revealed: false, campaign: hidden });
      await tx.unsafe("set local role influx_intro_owner");
      const rows = await tx<{ campaign_id: string }[]>`
        select campaign_id::text from campaigns.campaign_published_snapshots
         where campaign_id in (${revealed}, ${hidden})`;
      await tx.unsafe("reset role");
      return { read: rows.map((row) => row.campaign_id), revealed };
    });
    expect(outcome.read).toEqual([outcome.revealed]);
  });
});
