// L4K fix-1 (jalons/l4k/fix-1.md; l4k/modele.md §3, which prevails; 09 RG7, Q12; 17 C8; D45, D48, D78): the day of
// the line « Campagne modifiée le {date} » of a creator's application, served by GET /v1/me/introductions and
// GET /v1/me/introductions/:id through fastify.inject(), straight to apps/api, from the door of 0454.
// - the candidate of a live application whose campaign was revised is served the UTC day of the LAST e-mail
//   campaign_revised it was sent, a date alone;
// - a candidate without such an e-mail is served null; the brand of the very same application is served null;
//   another creator never sees the application;
// - the door: executed by influx_creator alone (a brand is refused), its rows the session's own applications;
//   no member role reads the journal of the e-mails (I-4 signalled in 0454).
// Accounts and introductions COMMITTED (the server reads through its own connections), removed with their e-mail
// lines and queue lines when the file ends.
import { inRolledBackTransaction, type UserContext } from "@influx/test-kit/db";
import type { LightMyRequestResponse } from "fastify";
import { randomInt, randomUUID } from "node:crypto";
import type postgres from "postgres";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Member } from "./campaign-routes-kit.ts";
import { putCampaignInState } from "./campaign-publication-kit.ts";
import { openReviewKit, type ReviewKit } from "./campaign-review-kit.ts";
import { sendAsMember } from "./creator-search-kit.ts";
import { actAsMember, localSuperuser, testDataSet } from "./support.ts";

const INTRODUCTIONS = "/v1/me/introductions";
const URL_CAMPAIGNS = "/v1/me/campaigns";
const PITCH =
  "Bonjour, je souhaite participer à votre campagne avec une série de contenus sincères autour de vos produits, " +
  "sur deux réseaux (L4K fix-1).";

type Card = {
  introductionId: string;
  side: string;
  origin: string | null;
  campaignTitle: string | null;
  campaignRevisedOn?: string | null;
} & Record<string, unknown>;

let kit: ReviewKit;
let terms: string;
let agent: string;
const introductions: string[] = [];

let calls = randomInt(0, 50_000);
function freshAddress(): string {
  calls += 1;
  return `10.85.${Math.floor(calls / 250) % 250}.${(calls % 250) + 1}`;
}

const send = (member: Member, url: string): Promise<LightMyRequestResponse> =>
  sendAsMember(kit.server, member, "GET", url, undefined, freshAddress());

/** The cards of a member, the raw body kept for the checks that read it whole. */
async function cardsOf(member: Member): Promise<Card[]> {
  const response = await send(member, INTRODUCTIONS);
  expect(response.statusCode, response.body).toBe(200);
  return (response.json() as { introductions: Card[] }).introductions;
}

async function oneOf(member: Member, id: string): Promise<Card> {
  const response = await send(member, `${INTRODUCTIONS}/${id}`);
  expect(response.statusCode, response.body).toBe(200);
  return (response.json() as { introduction: Card }).introduction;
}

/** A published campaign of the brand, created through the route (the fixtures of the review kit). */
async function publishedCampaign(brand: Member): Promise<string> {
  const created = await kit.fx.call(
    kit.server,
    "POST",
    URL_CAMPAIGNS,
    brand.session,
    {},
  );
  if (created.statusCode !== 200) {
    throw new Error(`campaign not created: ${created.body}`);
  }
  const { id } = created.json() as { id: string };
  await putCampaignInState(kit.fx.migration, id, "published");
  return id;
}

/**
 * A live application of `creator` on `campaign`, written as the doors would: pending_review, or approved by
 * INFLUXX with the creator's acceptance given (the brand then reads it, its own acceptance awaited).
 */
async function application(
  brand: Member,
  creator: Member,
  campaign: string,
  status: "pending_review" | "approved",
): Promise<string> {
  const approved = status === "approved";
  return localSuperuser().begin(async (tx) => {
    const [row] = await tx<{ id: string }[]>`
      insert into matching.introductions
        (reference, origin, advertiser_account_id, creator_account_id, advertiser_country_at_intro,
         creator_country_at_intro, campaign_id, status, sla_due_at, creator_accepted_at,
         creator_terms_version_id, owner_agent_id, decided_at)
      values (${`MER-2096-${String(randomInt(0, 999_999)).padStart(6, "0")}`}, 'creator_application',
              ${brand.accountId}, ${creator.accountId}, 'FR', 'FR', ${campaign}::uuid, ${status},
              now() + interval '1 day', ${approved ? new Date() : null},
              ${approved ? terms : null}::uuid, ${approved ? agent : null}::uuid,
              ${approved ? new Date() : null})
      returning id::text`;
    if (row === undefined) throw new Error("no introduction");
    introductions.push(row.id);
    await tx`
      insert into matching.interest_submissions
        (introduction_id, submitted_by_account_id, submitted_by_role, kind, campaign_id, pitch,
         terms_version_id, attempt_no, accepts_gift, available_on_period)
      values (${row.id}, ${creator.accountId}, 'creator', 'creator_application', ${campaign}::uuid,
              ${PITCH}, ${terms}, 1, true, true)`;
    return row.id;
  });
}

/**
 * The e-mail campaign_revised of Q12, queued by the helper of 0452 as the publication of a revision does. Its
 * queue line is then closed as skipped under a fixture code, in the same transaction: committed for the server,
 * it must reach neither a worker nor the reads of other files that count the queued campaign_revised e-mails.
 */
async function revisionTold(introduction: string, creator: Member) {
  await localSuperuser().begin(async (tx) => {
    const [line] = await tx<{ id: string }[]>`
      select matching.queue_introduction_email(${introduction}::uuid, 'campaign_revised',
                                               ${creator.accountId}::uuid, gen_random_uuid())::text as id`;
    if (line === undefined) throw new Error("no e-mail line");
    await tx`set local session_replication_role = replica`;
    await tx`
      update leads.outbox_events
         set status = 'skipped', skip_reason = 'l4k_fix_1_fixture', completed_at = now(),
             payload = payload || '{"email_code": "introduction.l4k_fix_1_fixture"}'::jsonb
       where id = (select outbox_event_id from matching.introduction_emails where id = ${line.id}::uuid)`;
  });
}

/** Ages every e-mail line of an introduction by `days` (outside the guard, as a fixture). */
async function ageLines(introduction: string, days: number): Promise<void> {
  await localSuperuser().begin(async (tx) => {
    await tx`set local session_replication_role = replica`;
    await tx`
      update matching.introduction_emails
         set created_at = created_at - make_interval(days => ${days})
       where introduction_id = ${introduction}::uuid`;
  });
}

const todayUtc = (): string => new Date().toISOString().slice(0, 10);

function creatorContext(member: Member): UserContext {
  return { accountId: member.accountId, role: "creator", aal: "aal1" };
}

type Outcome =
  | { outcome: "rows"; rows: Record<string, unknown>[] }
  | { outcome: "error"; code: string };

async function run(
  tx: postgres.TransactionSql,
  statement: string,
): Promise<Outcome> {
  try {
    const rows = await tx.savepoint((savepoint) => savepoint.unsafe(statement));
    return { outcome: "rows", rows: [...rows] };
  } catch (error) {
    const found = error as { code?: string };
    if (found.code === undefined) throw error;
    return { outcome: "error", code: found.code };
  }
}

let brand: Member;
let candidate: Member;
let other: Member;
let campaign: string;
let revised: string;
let unrevised: string;

beforeAll(async () => {
  await testDataSet();
  kit = await openReviewKit();
  const [row] = await localSuperuser()<{ id: string }[]>`
    select id::text from identity.terms_in_force('terms_of_service', 'fr')`;
  if (row === undefined) throw new Error("no CGU version in force");
  terms = row.id;
  agent = (await kit.newInternal("agent", "Capucine")).accountId;
  brand = await kit.newBrand();
  candidate = await kit.fx.newMember("creator");
  other = await kit.fx.newMember("creator");
  campaign = await publishedCampaign(brand);
  revised = await application(brand, candidate, campaign, "approved");
  unrevised = await application(brand, other, campaign, "approved");
  // two revisions told: the older one three days back, the last one today (the day served is the last)
  await revisionTold(revised, candidate);
  await ageLines(revised, 3);
  await revisionTold(revised, candidate);
});

afterAll(async () => {
  await localSuperuser().begin(async (tx) => {
    await tx`set local session_replication_role = replica`;
    const ids = introductions;
    const outbox = await tx<{ id: string }[]>`
      select outbox_event_id::text as id from matching.introduction_emails
       where introduction_id = any(${ids}::uuid[]) and outbox_event_id is not null`;
    await tx`delete from matching.introduction_emails where introduction_id = any(${ids}::uuid[])`;
    await tx`delete from leads.outbox_events where id = any(${outbox.map((r) => r.id)}::bigint[])`;
    await tx`delete from identity.terms_acceptances where introduction_id = any(${ids}::uuid[])`;
    await tx`delete from matching.interest_submissions where introduction_id = any(${ids}::uuid[])`;
    await tx`delete from matching.introductions where id = any(${ids}::uuid[])`;
  });
  await kit?.close();
});

describe("L4K fix-1 C8 the day the campaign of an application was revised (Q12, modele §3)", () => {
  it("L4K fix-1 the candidate of a live application is served the UTC day of the last e-mail campaign_revised, a date alone, in the list and the card", async () => {
    const card = (await cardsOf(candidate)).find(
      (found) => found.introductionId === revised,
    );
    expect(card?.side).toBe("creator");
    expect(card?.origin).toBe("creator_application");
    expect(card?.campaignRevisedOn).toBe(todayUtc());
    expect(card?.campaignRevisedOn).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(await oneOf(candidate, revised)).toEqual(card);
  });

  it("L4K fix-1 without a revision told the candidate is served null; another creator never sees the revised application", async () => {
    const cards = await cardsOf(other);
    expect(cards.map((card) => card.introductionId)).not.toContain(revised);
    const own = cards.find((card) => card.introductionId === unrevised);
    expect(own?.campaignRevisedOn).toBeNull();
    expect((await oneOf(other, unrevised)).campaignRevisedOn).toBeNull();
    const foreign = await send(other, `${INTRODUCTIONS}/${revised}`);
    expect(foreign.statusCode).toBe(404);
    expect(foreign.body).not.toContain(todayUtc());
  });

  it("L4K fix-1 the brand of the very same application is never served the day, in the list nor the card", async () => {
    const cards = (await cardsOf(brand)).filter(
      (card) =>
        card.introductionId === revised || card.introductionId === unrevised,
    );
    expect(cards).toHaveLength(2);
    for (const card of cards) {
      expect(card.side).toBe("advertiser");
      expect(card.campaignRevisedOn).toBeNull();
    }
    const one = await send(brand, `${INTRODUCTIONS}/${revised}`);
    expect(one.statusCode, one.body).toBe(200);
    expect(
      (one.json() as { introduction: Card }).introduction.campaignRevisedOn,
    ).toBeNull();
  });

  it("L4K fix-1 the door of 0454: refused to a brand, the session's own rows alone for a creator, no member reads the journal", async () => {
    const outcome = await inRolledBackTransaction(
      localSuperuser(),
      async (tx) => {
        const door =
          "select introduction_id::text, revised_on::text from matching.read_own_campaign_revised_on()";
        const journal = "select count(*) from matching.introduction_emails";
        const asBrand = await actAsMember(
          tx,
          "influx_advertiser",
          { accountId: brand.accountId, role: "advertiser", aal: "aal1" },
          () => run(tx, door),
        );
        const asCandidate = await actAsMember(
          tx,
          "influx_creator",
          creatorContext(candidate),
          () => run(tx, door),
        );
        const asOther = await actAsMember(
          tx,
          "influx_creator",
          creatorContext(other),
          () => run(tx, door),
        );
        const readsJournal = await actAsMember(
          tx,
          "influx_creator",
          creatorContext(candidate),
          () => run(tx, journal),
        );
        return { asBrand, asCandidate, asOther, readsJournal };
      },
    );
    expect(outcome.asBrand).toEqual({ outcome: "error", code: "42501" });
    expect(outcome.asCandidate).toEqual({
      outcome: "rows",
      rows: [{ introduction_id: revised, revised_on: todayUtc() }],
    });
    expect(outcome.asOther).toEqual({ outcome: "rows", rows: [] });
    expect(outcome.readsJournal).toEqual({ outcome: "error", code: "42501" });
  });
});

describe("L4K fix-1 no unknown address, no session", () => {
  it("L4K fix-1 a card of an unknown id is a 404 for the candidate and carries no day", async () => {
    const response = await send(candidate, `${INTRODUCTIONS}/${randomUUID()}`);
    expect(response.statusCode).toBe(404);
    expect(response.body).not.toContain("campaignRevisedOn");
  });
});
