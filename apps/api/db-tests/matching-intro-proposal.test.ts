// L4E-01 (L4E-T1 to L4E-T3, TM3.4; archives/jalons/l4e/01.md; l4e/modele.md §1, §2, §3; 13 RG35, RG52 to RG64;
// CA36, CA37; D48, D78, D84): the proposal of INFLUXX after 0431.
// - The withdrawal of a proposal with a reason, before its reveal, by its owner agent or an admin;
//   one answer P0002 for anything foreign, 55000 once revealed or closed; the reason in the case file
//   alone, never in a member's read, the register nor an e-mail; written once.
// - The renewal on the campaign of a refusal by a party: refused to an agent, authorised once with a
//   reason by an admin, journaled, consumed by the introduction it lets through.
// - A creator's own reason, copied in its introduction alone; the common one in the others.
// - The panel of a proposal: the campaign, the brand, whether the caller holds it, the caps; no amount.
// - TM3.4 replayed: five creators, five introductions, nothing revealed before the two acceptances.
// - T4 (the three new definers, the table) and TM11 (matching.ts).
// Each case runs in a rolled-back transaction of the local superuser, which first closes the campaigns
// earlier files left published, writes the fixtures outside the guards and acts as apps/api does.
import {
  accountIdOf,
  closeStalePublishedCampaigns,
  inRolledBackTransaction,
  type UserContext,
} from "@influx/test-kit/db";
import { randomUUID } from "node:crypto";
import type postgres from "postgres";
import { describe, expect, it } from "vitest";
import { matchingColumns } from "../src/db/schema/introspection.ts";
import { civilDateIn } from "./campaign-dates-kit.ts";
import { publishAsInflux } from "./campaign-publication-kit.ts";
import { actAsInternal, actAsMember, localSuperuser } from "./support.ts";

type Tx = postgres.TransactionSql;
type Db = postgres.Sql | postgres.TransactionSql;
type Row = Record<string, unknown>;
type Parameter = postgres.ParameterOrJSON<never> | null | undefined;

const agentA = accountIdOf("agent", "a");
const agentB = accountIdOf("agent", "b");
const adminA = accountIdOf("admin", "a");

const REASON = "L4E-01 INFLUXX proposes these creators for the brief";
const OWN = "L4E-01 this creator's own words for the brand";
const WHY = "L4E-01 the brand asked us to stop this proposal";
const RENEW = "L4E-01 the creator changed its mind, the brand agrees";

type Outcome<T> =
  | { outcome: "rows"; rows: T[] }
  | { outcome: "error"; code: string; detail: string | undefined };

type Answer = {
  state: string;
  introduction_id?: string;
  renewal_id?: string;
  proposal_batch_id?: string;
  created?: {
    creator_account_id: string;
    introduction_id: string;
    reference: string;
  }[];
  failures?: { creator_account_id: string; code: string }[];
};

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

function answerOf<T = Answer>(outcome: Outcome<{ answer: T }>): T {
  if (outcome.outcome === "error") {
    throw new Error(`the door raised ${detailOf(outcome)}`);
  }
  const [row] = outcome.rows;
  if (row === undefined) throw new Error("the door answered no row");
  return row.answer;
}

function scenario<T>(fn: (tx: Tx) => Promise<T>): Promise<T> {
  return inRolledBackTransaction(localSuperuser(), async (tx) => {
    await closeStalePublishedCampaigns(tx);
    return fn(tx);
  });
}

type Internal = {
  accountId?: string;
  role?: "agent" | "admin";
  aal?: "aal1" | "aal2";
};

/** A statement as an agent (agentA in aal2 by default) or an admin. */
function asInternal<T = Row>(
  tx: Tx,
  who: Internal,
  statement: string,
  parameters: readonly Parameter[] = [],
): Promise<Outcome<T>> {
  const role = who.role ?? "agent";
  return actAsInternal(
    tx,
    role === "agent" ? "influx_agent" : "influx_admin",
    {
      accountId: who.accountId ?? (role === "agent" ? agentA : adminA),
      role,
      aal: who.aal ?? "aal2",
    },
    () => run<T>(tx, statement, parameters),
  );
}

type Side = "advertiser" | "creator";

function asMember<T = Row>(
  tx: Tx,
  side: Side,
  accountId: string,
  statement: string,
  parameters: readonly Parameter[] = [],
): Promise<Outcome<T>> {
  const session: UserContext = { accountId, role: side, aal: "aal1" };
  return actAsMember(
    tx,
    side === "advertiser" ? "influx_advertiser" : "influx_creator",
    session,
    () => run<T>(tx, statement, parameters),
  );
}

const OPEN =
  "select matching.open_introduction(p_origin => 'influx_proposal', p_campaign_id => $1::uuid, " +
  "p_creator_account_ids => $2::text::uuid[], p_origin_reason => $3::text, " +
  "p_creator_reasons => $4::text::jsonb) as answer";
const WITHDRAW =
  "select matching.withdraw_proposal($1::uuid, $2::text) as answer";
const AUTHORISE =
  "select matching.authorise_proposal_renewal($1::uuid, $2::text) as answer";
const CONTEXT = "select matching.proposal_context($1::uuid) as answer";
const REVIEW =
  "select matching.introduction_review_context($1::uuid) as answer";
const ACCEPT =
  "select matching.accept_introduction($1::uuid, true, $2::uuid) as answer";
const DECLINE =
  "select matching.record_introduction_decline($1::uuid, $2::text, $3::text) as answer";

function propose(
  tx: Tx,
  campaign: string,
  creators: readonly string[],
  options: { reasons?: unknown; reason?: string; who?: Internal } = {},
): Promise<Outcome<{ answer: Answer }>> {
  return asInternal<{ answer: Answer }>(tx, options.who ?? {}, OPEN, [
    campaign,
    `{${creators.join(",")}}`,
    options.reason ?? REASON,
    options.reasons === undefined ? null : JSON.stringify(options.reasons),
  ]);
}

function idsOf(answer: Answer): string[] {
  return (answer.created ?? []).map((line) => line.introduction_id);
}

// the fixtures ------------------------------------------------------------------------------------

async function newAccount(tx: Db, role: Side): Promise<string> {
  const id = randomUUID();
  await tx`
    insert into identity.accounts
      (id, auth_user_id, email, email_verified_at, country_code, preferred_language, display_name,
       is_adult_attested, adult_attested_at, declared_status)
    values (${id}, ${randomUUID()}, ${`l4e-01-${id}@example.test`}, now(), 'FR', 'fr',
            'L4E 01 Person', true, now(),
            ${role === "creator" ? "individual" : "business"})`;
  await tx`insert into identity.account_roles (account_id, role) values (${id}, ${role})`;
  return id;
}

async function newCreator(tx: Db): Promise<string> {
  const id = await newAccount(tx, "creator");
  await tx`
    insert into profiles.creator_public_profiles (account_id, alias, residence_country_code)
    values (${id}, profiles.new_creator_alias(), 'FR')`;
  await tx`
    update profiles.creator_public_profiles set status = 'published', published_at = now()
     where account_id = ${id}`;
  return id;
}

async function newCreators(tx: Db, count: number): Promise<string[]> {
  const ids: string[] = [];
  for (let index = 0; index < count; index += 1) ids.push(await newCreator(tx));
  return ids;
}

async function newBrand(tx: Db): Promise<string> {
  const id = await newAccount(tx, "advertiser");
  await tx`
    insert into profiles.advertiser_profiles
      (account_id, legal_name, primary_sector_code, company_size_band, website_domain, presentation,
       exclusivity_band, collaboration_rhythm, offers_non_monetary, contact_role)
    values (${id}, 'L4E 01 Brand', 'beauty_personal_care', '11_50', 'l4e-01-brand.example',
            'A brand of the L4E tests, which writes its own words.', 'le_3m', 'recurring', true,
            'partnerships_influence')`;
  await tx`insert into profiles.advertiser_target_markets (account_id, slot, country_code)
           values (${id}, 1, 'FR')`;
  await tx`insert into profiles.advertiser_working_languages (account_id, language_code)
           values (${id}, 'fr')`;
  await tx`insert into profiles.advertiser_topics (account_id, slot, topic_code)
           values (${id}, 1, 'beauty')`;
  await tx`insert into profiles.advertiser_networks (account_id, network_code)
           values (${id}, 'instagram')`;
  await tx`insert into profiles.advertiser_formats (account_id, format_code)
           values (${id}, 'instagram_reel')`;
  await tx`insert into profiles.advertiser_audience_countries (account_id, slot, country_code)
           values (${id}, 1, 'FR')`;
  await tx`update profiles.advertiser_profiles set status = 'published' where account_id = ${id}`;
  await tx`
    insert into profiles.brand_logo_objects
      (account_id, state, received_bytes, byte_size, width, height, activated_at)
    values (${id}, 'active', 2048, 1024, 256, 128, now())`;
  return id;
}

async function newCampaign(tx: Db, brand: string): Promise<string> {
  const closeOn = civilDateIn(10);
  const endsOn = civilDateIn(60);
  const [row] = await tx<{ id: string }[]>`
    insert into campaigns.campaigns
      (advertiser_account_id, status, title, campaign_type_code, public_summary, brief,
       internal_reference, product_description, sector_code, restrictions, product_is_sent,
       product_value_band_code, creator_keeps_product, shipping_costs_borne_by, usage_rights_code,
       usage_rights_duration_band, usage_rights_territory_scope, exclusivity_band,
       content_review_delay, audience_gender_code, currency, remuneration_kind,
       per_creator_budget_band_code, creators_wanted, total_budget_minor, applications_close_on,
       content_due_on, starts_on, ends_on, max_applications, submitted_at)
    values (${brand}, 'pending_review', 'L4E 01 campaign title', 'product_placement',
            ${`L4E 01 summary ${"s".repeat(120)}`}, ${`L4E 01 brief ${"b".repeat(300)}`},
            'L4E-01-REF', ${`L4E 01 product ${"p".repeat(20)}`}, 'sports_leisure',
            'L4E 01 restrictions', true, 'under_100', true, 'brand', 'organic_repost', '3m',
            'worldwide', 'none', '5bd', 'mixed', 'EUR', 'cash', '500_1000', 3, 3000000, ${closeOn},
            ${closeOn}, ${closeOn}, ${endsOn}, 50, now())
    returning id::text`;
  if (row === undefined) throw new Error("no campaign");
  await tx`
    insert into campaigns.campaign_key_messages (campaign_id, position, body)
    values (${row.id}, 1, 'L4E 01 key message')`;
  await tx`
    insert into campaigns.campaign_deliverables
      (campaign_id, slot, network_code, format_code, quantity)
    values (${row.id}, 1, 'instagram', 'instagram_reel', 2)`;
  await tx`
    insert into campaigns.campaign_audience_countries (campaign_id, slot, country_code)
    values (${row.id}, 1, 'FR')`;
  await tx`
    insert into campaigns.campaign_topics (campaign_id, slot, topic_code)
    values (${row.id}, 1, 'beauty')`;
  await publishAsInflux(tx, row.id);
  return row.id;
}

async function termsInForce(tx: Db): Promise<string> {
  const [row] = await tx<{ id: string }[]>`
    select id::text from identity.terms_versions
     where document_kind = 'terms_of_service' and locale = 'fr'
       and effective_from <= now() and (effective_to is null or effective_to > now())
     order by effective_from desc limit 1`;
  if (row === undefined) throw new Error("no CGU version in force");
  return row.id;
}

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
     order by id`;
}

async function emailsOf(tx: Db, intro: string): Promise<number> {
  const [row] = await tx<{ n: number }[]>`
    select count(*)::integer as n from matching.introduction_emails where introduction_id = ${intro}`;
  return row?.n ?? 0;
}

/** A brand, its campaign and a proposal of `count` creators by agentA. */
async function proposed(tx: Tx, count = 1) {
  const brand = await newBrand(tx);
  const campaign = await newCampaign(tx, brand);
  const creators = await newCreators(tx, count);
  const batch = answerOf(await propose(tx, campaign, creators));
  return { brand, campaign, creators, ids: idsOf(batch), batch };
}

// L4E-T1 the withdrawal of a proposal ----------------------------------------------------------------

describe("L4E-T1 the withdrawal of a proposal with a reason (modele §1; 13 RG63; CA37)", () => {
  it("L4E-T1 the owner agent or an admin withdraws before the reveal with a reason, journaled without it, no e-mail; anything foreign is P0002, a closed or revealed one 55000, a member or aal1 42501", async () => {
    const outcome = await scenario(async (tx) => {
      const { brand, campaign, creators, ids } = await proposed(tx, 4);
      const [one = "", two = "", three = "", four = ""] = ids;
      const [first = ""] = creators;
      const emailsBefore = await emailsOf(tx, one);
      const refused = [
        await asInternal(tx, {}, WITHDRAW, [one, "too short"]),
        await asInternal(tx, {}, WITHDRAW, [one, null]),
        await asInternal(tx, {}, WITHDRAW, [one, "x".repeat(1001)]),
        await asInternal(tx, {}, WITHDRAW, [randomUUID(), WHY]),
        await asInternal(tx, { accountId: agentB }, WITHDRAW, [one, WHY]),
      ].map(detailOf);
      await tx`update identity.accounts set owner_agent_id = ${agentA} where id = ${first}`;
      const whileHeld = detailOf(
        await asInternal(tx, {}, WITHDRAW, [one, WHY]),
      );
      await tx`update identity.accounts set owner_agent_id = null where id = ${first}`;
      const forbidden = [
        await asInternal(tx, { aal: "aal1" }, WITHDRAW, [one, WHY]),
        await asMember(tx, "advertiser", brand, WITHDRAW, [one, WHY]),
        await asMember(tx, "creator", first, WITHDRAW, [one, WHY]),
      ].map((result) => (result.outcome === "error" ? result.code : "ok"));
      const byOwner = answerOf(
        await asInternal<{ answer: Answer }>(tx, {}, WITHDRAW, [
          one,
          `  ${WHY}  `,
        ]),
      );
      const byAdmin = answerOf(
        await asInternal<{ answer: Answer }>(tx, { role: "admin" }, WITHDRAW, [
          two,
          WHY,
        ]),
      );
      const again = detailOf(await asInternal(tx, {}, WITHDRAW, [one, WHY]));
      const terms = await termsInForce(tx);
      await tx`
        update matching.introductions
           set advertiser_accepted_at = now(), advertiser_terms_version_id = ${terms},
               creator_accepted_at = now(), creator_terms_version_id = ${terms},
               identity_revealed_at = now()
         where id = ${three}`;
      const revealed = detailOf(
        await asInternal(tx, {}, WITHDRAW, [three, WHY]),
      );
      const [row] = await tx<Row[]>`
        select status::text, withdrawn_by_side::text as side, withdrawn_by_account_id::text as by,
               withdrawal_reason as reason, withdrawn_at is not null as dated
          from matching.introductions where id = ${one}`;
      const events = await eventsOf(tx, [one, two]);
      const emailsAfter = await emailsOf(tx, one);
      const review = answerOf(
        await asInternal<{ answer: Row }>(tx, {}, REVIEW, [one]),
      );
      const untouched = answerOf(
        await asInternal<{ answer: Row }>(tx, {}, REVIEW, [four]),
      );
      const memberReads = [
        await asMember(
          tx,
          "creator",
          first,
          "select r.* from matching.read_own_introductions($1::uuid) r",
          [one],
        ),
        await asMember(
          tx,
          "advertiser",
          brand,
          "select r.* from matching.read_own_introductions($1::uuid) r",
          [one],
        ),
        await asMember(
          tx,
          "creator",
          first,
          "select r.* from matching.read_invitation($1::uuid) r",
          [one],
        ),
      ];
      const writeOnce = detailOf(
        await run(
          tx,
          "update matching.introductions set withdrawal_reason = 'L4E-01 another reason' where id = $1::uuid",
          [one],
        ),
      );
      const notWithdrawn = await run(
        tx,
        "update matching.introductions set withdrawn_at = now(), withdrawn_by_account_id = $2::uuid, " +
          "withdrawal_reason = 'L4E-01 a reason of ten' where id = $1::uuid",
        [four, agentA],
      );
      return {
        campaign,
        refused,
        whileHeld,
        forbidden,
        byOwner,
        byAdmin,
        again,
        revealed,
        row,
        events,
        emailsBefore,
        emailsAfter,
        review,
        untouched,
        memberReads: JSON.stringify(memberReads),
        writeOnce,
        notWithdrawn:
          notWithdrawn.outcome === "error" ? notWithdrawn.code : "ok",
        one,
        two,
      };
    });
    expect(outcome.refused).toEqual([
      "22023 reason",
      "22023 reason",
      "22023 reason",
      "P0002 introduction_not_found",
      "P0002 introduction_not_found",
    ]);
    expect(outcome.whileHeld).toBe("P0002 introduction_not_found");
    expect(outcome.forbidden).toEqual(["42501", "42501", "42501"]);
    expect(outcome.byOwner).toEqual({
      state: "withdrawn",
      introduction_id: outcome.one,
    });
    expect(outcome.byAdmin).toEqual({
      state: "withdrawn",
      introduction_id: outcome.two,
    });
    expect(outcome.again).toBe("55000 introduction_state");
    expect(outcome.revealed).toBe("55000 introduction_state");
    expect(outcome.row).toEqual({
      status: "withdrawn",
      side: null,
      by: agentA,
      reason: WHY,
      dated: true,
    });
    const withdrawn = outcome.events.filter(
      (event) => event.event_type === "introduction.withdrawn",
    );
    const bySubject = (a: unknown[], b: unknown[]) =>
      String(a[0]).localeCompare(String(b[0]));
    expect(
      withdrawn
        .map((event) => [
          event.subject_id,
          event.actor_account_id,
          event.payload,
        ])
        .sort(bySubject),
    ).toEqual(
      [
        [outcome.one, agentA, { from_status: "approved" }],
        [outcome.two, adminA, { from_status: "approved" }],
      ].sort(bySubject),
    );
    expect(JSON.stringify(outcome.events)).not.toContain(WHY);
    expect(outcome.emailsAfter).toBe(outcome.emailsBefore);
    expect(outcome.review).toMatchObject({
      status: "withdrawn",
      revealed: false,
      withdrawal: { by_agent_id: agentA, reason: WHY },
      renewal: null,
    });
    expect(outcome.untouched).toMatchObject({
      status: "approved",
      withdrawal: null,
    });
    expect(outcome.memberReads).not.toContain(WHY);
    expect(outcome.writeOnce).toBe("55000 introduction_write_once");
    expect(outcome.notWithdrawn).toBe("23514");
  });
});

// L4E-T2 the renewal ----------------------------------------------------------------------------------

describe("L4E-T2 the renewal on the campaign of a refusal (modele §2; 13 RG64; CA36; D84)", () => {
  it("L4E-T2 refused to an agent, authorised once with a reason by an admin, journaled, consumed by the next proposal; a withdrawal never gives it back", async () => {
    const outcome = await scenario(async (tx) => {
      const { campaign, creators, ids } = await proposed(tx, 2);
      const [declined = "", other = ""] = ids;
      const [creator = ""] = creators;
      answerOf(
        await asMember<{ answer: Row }>(tx, "creator", creator, DECLINE, [
          declined,
          "not_available",
          null,
        ]),
      );
      const blocked = answerOf(await propose(tx, campaign, [creator]));
      const reviewBefore = answerOf(
        await asInternal<{ answer: Row }>(tx, {}, REVIEW, [declined]),
      );
      const refused = [
        await asInternal(tx, {}, AUTHORISE, [declined, RENEW]),
        await asInternal(tx, { role: "admin", aal: "aal1" }, AUTHORISE, [
          declined,
          RENEW,
        ]),
        await asMember(tx, "creator", creator, AUTHORISE, [declined, RENEW]),
      ].map((result) => (result.outcome === "error" ? result.code : "ok"));
      const invalid = [
        await asInternal(tx, { role: "admin" }, AUTHORISE, [declined, "short"]),
        await asInternal(tx, { role: "admin" }, AUTHORISE, [other, RENEW]),
        await asInternal(tx, { role: "admin" }, AUTHORISE, [
          randomUUID(),
          RENEW,
        ]),
      ].map(detailOf);
      const authorised = answerOf(
        await asInternal<{ answer: Answer }>(tx, { role: "admin" }, AUTHORISE, [
          declined,
          RENEW,
        ]),
      );
      const twice = detailOf(
        await asInternal(tx, { role: "admin" }, AUTHORISE, [declined, RENEW]),
      );
      const reviewLiving = answerOf(
        await asInternal<{ answer: Row }>(tx, {}, REVIEW, [declined]),
      );
      const renewed = answerOf(await propose(tx, campaign, [creator]));
      const [renewedId = ""] = idsOf(renewed);
      const [renewal] = await tx<Row[]>`
        select consumed_by_introduction_id::text as consumed_by, consumed_at is not null as consumed,
               reason, authorised_by_account_id::text as by
          from matching.proposal_renewals where id = ${authorised.renewal_id ?? ""}`;
      const whileActive = detailOf(
        await asInternal(tx, { role: "admin" }, AUTHORISE, [declined, RENEW]),
      );
      answerOf(await asInternal(tx, {}, WITHDRAW, [renewedId, WHY]));
      const afterWithdrawal = answerOf(await propose(tx, campaign, [creator]));
      const reviewConsumed = answerOf(
        await asInternal<{ answer: Row }>(tx, {}, REVIEW, [declined]),
      );
      const events = await eventsOf(tx, [declined, renewedId]);
      const reads = [
        await asInternal(tx, {}, "select 1 from matching.proposal_renewals"),
        await asInternal(
          tx,
          { role: "admin" },
          "select 1 from matching.proposal_renewals",
        ),
        await asMember(
          tx,
          "creator",
          creator,
          "select 1 from matching.proposal_renewals",
        ),
      ].map((result) => (result.outcome === "error" ? result.code : "ok"));
      return {
        creator,
        declined,
        blocked,
        reviewBefore,
        refused,
        invalid,
        authorised,
        twice,
        reviewLiving,
        renewed,
        renewedId,
        renewal,
        whileActive,
        afterWithdrawal,
        reviewConsumed,
        events,
        reads,
      };
    });
    expect(outcome.blocked.failures).toEqual([
      { creator_account_id: outcome.creator, code: "declined_on_campaign" },
    ]);
    expect(outcome.reviewBefore).toMatchObject({
      rejection_reason_code: "declined_by_party",
      renewal: { authorisable: true, authorisations: [] },
    });
    expect(outcome.refused).toEqual(["42501", "42501", "42501"]);
    expect(outcome.invalid).toEqual([
      "22023 reason",
      "P0002 introduction_not_found",
      "P0002 introduction_not_found",
    ]);
    expect(outcome.authorised).toMatchObject({
      state: "authorised",
      introduction_id: outcome.declined,
    });
    expect(outcome.twice).toBe("55000 introduction_state");
    expect(outcome.reviewLiving).toMatchObject({
      renewal: {
        authorisable: false,
        authorisations: [
          {
            id: outcome.authorised.renewal_id,
            reason: RENEW,
            authorised_by_agent_id: adminA,
            consumed_at: null,
            consumed_by_reference: null,
          },
        ],
      },
    });
    expect(outcome.renewed.failures).toEqual([]);
    expect(outcome.renewal).toEqual({
      consumed_by: outcome.renewedId,
      consumed: true,
      reason: RENEW,
      by: adminA,
    });
    expect(outcome.whileActive).toBe("55000 introduction_state");
    expect(outcome.afterWithdrawal.failures).toEqual([
      { creator_account_id: outcome.creator, code: "declined_on_campaign" },
    ]);
    expect(outcome.reviewConsumed).toMatchObject({
      renewal: {
        authorisable: true,
        authorisations: [
          {
            id: outcome.authorised.renewal_id,
            consumed_by_reference: outcome.renewed.created?.[0]?.reference,
          },
        ],
      },
    });
    const authorisedEvents = outcome.events.filter(
      (event) => event.event_type === "introduction.renewal_authorised",
    );
    expect(
      authorisedEvents.map((event) => [
        event.subject_id,
        event.actor_account_id,
        event.payload,
      ]),
    ).toEqual([
      [outcome.declined, adminA, { renewal_id: outcome.authorised.renewal_id }],
    ]);
    const created = outcome.events.find(
      (event) =>
        event.event_type === "introduction.created" &&
        event.subject_id === outcome.renewedId,
    );
    expect(created?.payload).toMatchObject({
      origin: "influx_proposal",
      renewal_id: outcome.authorised.renewal_id,
    });
    expect(JSON.stringify(outcome.events)).not.toContain(RENEW);
    expect(outcome.reads).toEqual(["42501", "42501", "42501"]);
  });
});

// L4E-T3 a creator's own reason and the panel ----------------------------------------------------------

describe("L4E-T3 a creator's own reason, the panel of a proposal (modele §3; 13 RG53, RG54, RG56; D48, D78)", () => {
  it("L4E-T3 a creator's own reason is copied in its introduction alone, the common one in the others, never in the register; 10 to 1 000 characters, keys among the creators", async () => {
    const outcome = await scenario(async (tx) => {
      const brand = await newBrand(tx);
      const campaign = await newCampaign(tx, brand);
      const [mine = "", plain = "", stranger = ""] = await newCreators(tx, 3);
      const invalid = [
        await propose(tx, campaign, [mine], { reasons: { [stranger]: OWN } }),
        await propose(tx, campaign, [mine], { reasons: { [mine]: "short" } }),
        await propose(tx, campaign, [mine], {
          reasons: { [mine]: "x".repeat(1001) },
        }),
        await propose(tx, campaign, [mine], { reasons: [OWN] }),
        await propose(tx, campaign, [mine], { reasons: { [mine]: 12 } }),
        await propose(tx, campaign, [mine], {
          reasons: { [mine.toUpperCase()]: OWN },
        }),
        await propose(tx, campaign, [mine], {
          reasons: { [mine]: OWN },
          reason: "short",
        }),
      ].map(detailOf);
      const member = detailOf(
        await asMember(
          tx,
          "advertiser",
          brand,
          "select matching.open_introduction(p_origin => 'brand_contact_request', " +
            "p_creator_reasons => $1::text::jsonb) as answer",
          [JSON.stringify({ [mine]: OWN })],
        ),
      );
      const batch = answerOf(
        await propose(tx, campaign, [mine, plain], {
          reasons: { [mine]: `  ${OWN}  ` },
        }),
      );
      const ids = idsOf(batch);
      const rows = await tx<{ creator: string; reason: string }[]>`
        select creator_account_id::text as creator, origin_reason as reason
          from matching.introductions where id = any(${ids}::uuid[]) order by origin_reason`;
      const events = await eventsOf(tx, [
        ...ids,
        batch.proposal_batch_id ?? "",
      ]);
      return { mine, plain, invalid, member, batch, rows, events };
    });
    expect(outcome.invalid).toEqual(
      Array.from({ length: 7 }, () => "22023 introduction_arguments"),
    );
    expect(outcome.member).toBe("22023 introduction_arguments");
    expect(outcome.batch.failures).toEqual([]);
    expect(outcome.rows).toEqual(
      [
        { creator: outcome.mine, reason: OWN },
        { creator: outcome.plain, reason: REASON },
      ].sort((a, b) => a.reason.localeCompare(b.reason)),
    );
    expect(outcome.events.map((event) => event.event_type).sort()).toEqual([
      "introduction.batch_created",
      "introduction.created",
      "introduction.created",
    ]);
    const register = JSON.stringify(outcome.events);
    expect(register).not.toContain(OWN);
    expect(register).not.toContain(REASON);
  });

  it("L4E-T3 the panel gives the campaign, the brand, whether the caller holds it and the caps of the day; never an amount; 42501 to a member or aal1, P0002 for an unknown campaign", async () => {
    const outcome = await scenario(async (tx) => {
      const brand = await newBrand(tx);
      const campaign = await newCampaign(tx, brand);
      const before = answerOf(
        await asInternal<{ answer: Row }>(tx, {}, CONTEXT, [campaign]),
      );
      answerOf(await propose(tx, campaign, await newCreators(tx, 2)));
      const after = answerOf(
        await asInternal<{ answer: Row }>(tx, {}, CONTEXT, [campaign]),
      );
      await tx`update identity.accounts set owner_agent_id = ${agentA} where id = ${brand}`;
      const held = answerOf(
        await asInternal<{ answer: Row }>(tx, {}, CONTEXT, [campaign]),
      );
      const byAdmin = answerOf(
        await asInternal<{ answer: Row }>(tx, { role: "admin" }, CONTEXT, [
          campaign,
        ]),
      );
      const refused = [
        await asInternal(tx, { aal: "aal1" }, CONTEXT, [campaign]),
        await asMember(tx, "advertiser", brand, CONTEXT, [campaign]),
      ].map((result) => (result.outcome === "error" ? result.code : "ok"));
      const unknown = detailOf(
        await asInternal(tx, {}, CONTEXT, [randomUUID()]),
      );
      return { campaign, before, after, held, byAdmin, refused, unknown };
    });
    expect(Object.keys(outcome.before).sort()).toEqual([
      "brand",
      "brand_held",
      "campaign_id",
      "per_batch",
      "per_day",
      "reference",
      "remaining_today",
      "status",
      "title",
    ]);
    expect(outcome.before).toMatchObject({
      campaign_id: outcome.campaign,
      title: "L4E 01 campaign title",
      reference: "L4E-01-REF",
      status: "published",
      brand: "L4E 01 Brand",
      brand_held: false,
      per_batch: 20,
      per_day: 60,
    });
    expect(Number(outcome.after.remaining_today)).toBe(
      Number(outcome.before.remaining_today) - 2,
    );
    expect(outcome.held.brand_held).toBe(true);
    expect(outcome.byAdmin.brand_held).toBe(false);
    expect(JSON.stringify(outcome.before)).not.toMatch(
      /budget|amount|band|3000000|500_1000/,
    );
    expect(outcome.refused).toEqual(["42501", "42501"]);
    expect(outcome.unknown).toBe("P0002 campaign_not_found");
  });
});

// TM3.4 replayed -------------------------------------------------------------------------------------

describe("L4E-01 TM3.4 replayed (18 TM3.4; 13 RG57, RG58)", () => {
  it("L4E-01 TM3.4: five creators make five introductions, ten invitations, nothing revealed before the two acceptances", async () => {
    const outcome = await scenario(async (tx) => {
      const { brand, creators, ids } = await proposed(tx, 5);
      const terms = await termsInForce(tx);
      const [one = ""] = ids;
      const [first = ""] = creators;
      const revealedOf = async () =>
        tx<{ id: string; revealed: boolean }[]>`
          select id::text, identity_revealed_at is not null as revealed
            from matching.introductions where id = any(${ids}::uuid[]) order by id`;
      const atFirst = await revealedOf();
      answerOf(await asMember(tx, "advertiser", brand, ACCEPT, [one, terms]));
      const afterOne = await revealedOf();
      answerOf(await asMember(tx, "creator", first, ACCEPT, [one, terms]));
      const afterTwo = await revealedOf();
      const [invitations] = await tx<{ n: number }[]>`
        select count(*)::integer as n from matching.introduction_emails
         where introduction_id = any(${ids}::uuid[]) and email_kind = 'invitation'`;
      const [references] = await tx<{ n: number }[]>`
        select count(distinct reference)::integer as n from matching.introductions
         where id = any(${ids}::uuid[])`;
      return { ids, one, atFirst, afterOne, afterTwo, invitations, references };
    });
    expect(outcome.ids).toHaveLength(5);
    expect(outcome.references?.n).toBe(5);
    expect(outcome.invitations?.n).toBe(10);
    expect(outcome.atFirst.every((row) => !row.revealed)).toBe(true);
    expect(outcome.afterOne.every((row) => !row.revealed)).toBe(true);
    expect(
      outcome.afterTwo.filter((row) => row.revealed).map((row) => row.id),
    ).toEqual([outcome.one]);
  });
});

// T4 and TM11 ----------------------------------------------------------------------------------------

describe("L4E-01 the definers and the table (T4; 18 TM11)", () => {
  it("L4E-01 T4: the three doors are SECURITY DEFINER of influx_intro_owner, empty search_path, executed by their callers alone; proposal_renewals under forced RLS", async () => {
    const outcome = await scenario(async (tx) => {
      const functions = await tx<Row[]>`
        select p.oid::regprocedure::text as signature, pg_get_userbyid(p.proowner) as owner,
               p.prosecdef as definer, p.proconfig as config,
               coalesce((select array_agg(pg_get_userbyid(a.grantee)::text
                                          order by pg_get_userbyid(a.grantee))
                           from aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a
                          where a.privilege_type = 'EXECUTE' and a.grantee <> p.proowner),
                        '{}') as grantees
          from pg_proc p
         where p.oid in ('matching.withdraw_proposal(uuid,text)'::regprocedure,
                         'matching.authorise_proposal_renewal(uuid,text)'::regprocedure,
                         'matching.proposal_context(uuid)'::regprocedure)
         order by 1`;
      const [table] = await tx<Row[]>`
        select c.relrowsecurity as rls, c.relforcerowsecurity as forced
          from pg_class c where c.oid = 'matching.proposal_renewals'::regclass`;
      const [transition] = await tx<Row[]>`
        select requires_reason from matching.introduction_transitions
         where from_status = 'approved' and to_status = 'withdrawn' and allowed_actor = 'agent'`;
      return { functions, table, transition };
    });
    const config = ['search_path=""'];
    const internal = ["influx_admin", "influx_agent"];
    expect(outcome.functions).toEqual([
      {
        signature: "matching.authorise_proposal_renewal(uuid,text)",
        owner: "influx_intro_owner",
        definer: true,
        config,
        grantees: ["influx_admin"],
      },
      {
        signature: "matching.proposal_context(uuid)",
        owner: "influx_intro_owner",
        definer: true,
        config,
        grantees: internal,
      },
      {
        signature: "matching.withdraw_proposal(uuid,text)",
        owner: "influx_intro_owner",
        definer: true,
        config,
        grantees: internal,
      },
    ]);
    expect(outcome.table).toEqual({ rls: true, forced: true });
    expect(outcome.transition).toEqual({ requires_reason: true });
  });

  it("L4E-01 TM11: matching.ts declares proposal_renewals and the withdrawal columns with exactly their columns", async () => {
    const catalogue = await scenario(
      (tx) => tx<{ name: string; columns: string[] }[]>`
        select c.relname as name, array_agg(a.attname::text order by a.attname) as columns
          from pg_catalog.pg_class c
          join pg_catalog.pg_attribute a on a.attrelid = c.oid and a.attnum > 0 and not a.attisdropped
         where c.oid in ('matching.proposal_renewals'::regclass, 'matching.introductions'::regclass)
         group by c.relname order by c.relname`,
    );
    const declared = matchingColumns();
    expect(catalogue).toHaveLength(2);
    for (const row of catalogue) {
      expect([...(declared[row.name] ?? [])].sort()).toEqual(
        [...row.columns].sort(),
      );
    }
  });
});
