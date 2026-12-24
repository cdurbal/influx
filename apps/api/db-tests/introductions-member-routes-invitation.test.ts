// L4D line 06 — the invitation of an introduction, its acceptance, its decline and the revealed reads,
// through fastify.inject(), straight to apps/api, the doors of 0408, 0426 and 0427 behind it (docs/mvp/13
// RG61, RG68 to RG70, RG73, RG76, RG77, RG88, RG89; 18 T16, T18 d to g; D46, D48, D78, D128;
// archives/jalons/l4d/modele.md §1 to §3, §7):
//   - T18 d: the first acceptance waits (nothing revealed, the invitation now hidden from it, RG73); the
//     second reveals: one conversation, the reference, both parties' revealed reads;
//   - T18 e: a third party, the owner agent, an administrator and an unknown id get the 404 of an address
//     that does not exist, on each of the four routes;
//   - T18 f: a fault in the reveal (a trigger of this file, on its introduction alone) answers 500 and
//     writes nothing, not even the acceptance; once lifted, the same act reveals;
//   - T18 g: two acceptances at once reveal once (one conversation);
//   - L4D-C1: the box not ticked, a body short of a field: 400 with its path; a CGU version no longer
//     in force: 409 on `termsVersionId`; nothing written;
//   - L4D-D1: a decline by a reason of list B, `other` without a comment; a reason off the list: 400 on
//     `reasonCode`; the neutral notice to the other party only if it had accepted (RG88);
//   - 409 on an act its state no longer permits (pending, declined, revealed);
//   - T16: no key names an amount, a price, a rate or a budget; every answer `no-store`; the rate per
//     client address of the two acts.
// Accounts COMMITTED through campaign-review-kit.ts, introductions by the local superuser, removed when
// the file ends with what the doors wrote.
import type { LightMyRequestResponse } from "fastify";
import { randomInt, randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Member } from "./campaign-routes-kit.ts";
import {
  openReviewKit,
  type Internal,
  type ReviewKit,
} from "./campaign-review-kit.ts";
import { sendAsMember } from "./creator-search-kit.ts";
import { localSuperuser, testDataSet } from "./support.ts";

const BASE = "/v1/me/introductions";
const PITCH =
  "Bonjour, notre marque aimerait construire avec vous une série de contenus autour de nos produits, " +
  "pour une campagne de printemps sur deux réseaux (L4D-06).";
const CONTACT_FIRST_NAME = "Solange";

type Side = "advertiser" | "creator";
type Party = Member & { side: Side };
type Pair = {
  brand: Party;
  creator: Party;
  /** What neither party may read of the other: e-mails, phone, contact page, legal identity. */
  secrets: string[];
};
type Card = Record<string, unknown> & {
  introductionId: string;
  state: string;
  side: string;
  acceptedAt: string | null;
  acceptanceCurrent: boolean;
  declinedAt: string | null;
  openedAt: string | null;
  reference: string | null;
};
type Invitation = Record<string, unknown> & {
  introductionId: string;
  side: string;
  terms: { versionId: string } | null;
};
type Revealed = {
  introductionId: string;
  side: string;
  interlocutorFirstName: string | null;
  networks: Record<string, unknown>[];
};
type Stored = {
  status: string;
  revealed: boolean;
  brand_accepted: boolean;
  creator_accepted: boolean;
  decline_reason: string | null;
  declining_side: string | null;
  conversations: number;
  acceptances: number;
};

let kit: ReviewKit;
let agent: Internal;
let admin: Internal;
let terms: string;
let outsiderBrand: Party;
let outsiderCreator: Party;
/** The answer of an address that does not exist, member surface and backoffice surface. */
let unknownAddress: { status: number; code: string; message: string };
let unknownBackofficeAddress: { status: number; code: string; message: string };
const introductions: string[] = [];

let calls = randomInt(0, 50_000);
function freshAddress(): string {
  calls += 1;
  return `10.79.${Math.floor(calls / 250) % 250}.${(calls % 250) + 1}`;
}

const send = (
  member: Member,
  method: "GET" | "POST",
  url: string,
  body?: unknown,
  address = freshAddress(),
) => sendAsMember(kit.server, member, method, url, body, address);

const urls = (id: string) => ({
  invitation: `${BASE}/${id}/invitation`,
  acceptance: `${BASE}/${id}/acceptance`,
  decline: `${BASE}/${id}/decline`,
  revealed: `${BASE}/${id}/revealed`,
});

function errorBody(response: LightMyRequestResponse) {
  return kit.fx.errorBody(response);
}

/** T16: no key names an amount, a price, a rate or a net (D48, D78). */
function expectNoAmountKey(value: unknown, path = "$"): void {
  if (Array.isArray(value)) {
    value.forEach((item, i) => expectNoAmountKey(item, `${path}[${i}]`));
  } else if (value !== null && typeof value === "object") {
    for (const [key, inner] of Object.entries(value)) {
      expect(
        /price|amount|budget|commission|currency|tariff|tarif|^fee/i.test(
          key,
        ) ||
          /percent/i.test(key) ||
          /^(net|rate)([A-Z_]|$)/.test(key),
        `${path}.${key}`,
      ).toBe(false);
      expectNoAmountKey(inner, `${path}.${key}`);
    }
  }
}

/** D46: no key names a contact detail, and no secret of either party is in the body. */
function expectNoContact(response: LightMyRequestResponse, pair: Pair): void {
  for (const secret of pair.secrets) {
    expect(response.body, secret).not.toContain(secret);
  }
  expect(response.body).not.toMatch(/"[a-zA-Z]*(email|phone|Email|Phone)"/);
  expect(response.body).not.toMatch(/"contact[A-Z][a-zA-Z]*"/);
}

/** A brand with a contact person, a creator with two network lines; both hold the CGU in force. */
async function newPair(): Promise<Pair> {
  const brand = await kit.newBrand();
  const creator = await kit.fx.newMember("creator");
  const tag = randomUUID().slice(0, 8);
  const contactEmail = `l4d-06-contact-${tag}@example.test`;
  const contactPhone = `+3362${String(randomInt(1_000_000, 9_999_999))}`;
  const contactPage = `https://www.example.test/l4d-06-${tag}`;
  const legalFirst = `Mireille${tag}`;
  const legalLast = `Legrand${tag}`;
  const identityEmail = `l4d-06-identity-${tag}@example.test`;
  await localSuperuser().begin(async (tx) => {
    await tx`
      insert into profiles.advertiser_contact_details
        (account_id, contact_first_name, contact_email, contact_phone, contact_url)
      values (${brand.accountId}, ${CONTACT_FIRST_NAME}, ${contactEmail}, ${contactPhone},
              ${contactPage})
      on conflict (account_id) do update
         set contact_first_name = excluded.contact_first_name,
             contact_email = excluded.contact_email,
             contact_phone = excluded.contact_phone,
             contact_url = excluded.contact_url`;
    await tx`
      insert into profiles.creator_identities
        (account_id, legal_first_name, legal_last_name, contact_email, contact_phone, city,
         country_code)
      values (${creator.accountId}, ${legalFirst}, ${legalLast}, ${identityEmail}, ${contactPhone},
              'Lyon', 'FR')
      on conflict (account_id) do update
         set legal_first_name = excluded.legal_first_name,
             legal_last_name = excluded.legal_last_name,
             contact_email = excluded.contact_email`;
    await tx`
      insert into profiles.creator_social_accounts
        (account_id, network_code, is_primary, handle, pseudonym, profile_url, followers_count,
         posts_last_30_days, avg_comments_per_post, avg_reach_per_post, engagement_rate_bp,
         figures_measured_at)
      values (${creator.accountId}, 'tiktok', false, ${`l4d06_tt_${tag}`}, null,
              ${`https://www.tiktok.com/@l4d06_tt_${tag}`}, 18250, 9, 44, 6100, 312,
              '2096-03-01T10:00:00Z'),
             (${creator.accountId}, 'instagram', true, ${`l4d06_ig_${tag}`}, ${`Pseudo${tag}`},
              ${`https://www.instagram.com/l4d06_ig_${tag}`}, 47312, 12, 31, null, null,
              '2096-03-01T10:00:00Z')`;
  });
  return {
    brand: { ...brand, side: "advertiser" },
    creator: { ...creator, side: "creator" },
    secrets: [
      contactEmail,
      contactPhone,
      contactPage,
      legalFirst,
      legalLast,
      identityEmail,
      brand.email,
      creator.email,
    ],
  };
}

type EntryOptions = {
  status?: "approved" | "pending_review";
  brandAccepted?: boolean;
};

/** A brand's contact request, approved (owner: the agent) or pending, written by the superuser. */
async function newIntroduction(
  pair: Pair,
  options: EntryOptions = {},
): Promise<string> {
  const status = options.status ?? "approved";
  const approved = status === "approved";
  const brandAccepted = options.brandAccepted ?? false;
  return localSuperuser().begin(async (tx) => {
    const [row] = await tx<{ id: string }[]>`
      insert into matching.introductions
        (reference, origin, advertiser_account_id, creator_account_id, advertiser_country_at_intro,
         creator_country_at_intro, status, sla_due_at, advertiser_accepted_at,
         advertiser_terms_version_id, owner_agent_id, decided_at)
      values (${`MER-2093-${String(randomInt(0, 999_999)).padStart(6, "0")}`},
              'brand_contact_request', ${pair.brand.accountId}, ${pair.creator.accountId}, 'FR', 'FR',
              ${status}::matching.introduction_status, now() + interval '2 hours',
              case when ${brandAccepted}::boolean then now() end,
              case when ${brandAccepted}::boolean then ${terms}::uuid end,
              case when ${approved}::boolean then ${agent.accountId}::uuid end,
              case when ${approved}::boolean then now() end)
      returning id::text`;
    if (row === undefined) throw new Error("no introduction");
    introductions.push(row.id);
    await tx`
      insert into matching.interest_submissions
        (introduction_id, submitted_by_account_id, submitted_by_role, kind, pitch, terms_version_id)
      values (${row.id}, ${pair.brand.accountId}, 'advertiser', 'brand_contact_request', ${PITCH},
              ${terms})`;
    return row.id;
  });
}

async function storedOf(id: string): Promise<Stored> {
  const [row] = await localSuperuser()<Stored[]>`
    select i.status::text as status, i.identity_revealed_at is not null as revealed,
           i.advertiser_accepted_at is not null as brand_accepted,
           i.creator_accepted_at is not null as creator_accepted,
           i.decline_reason_code as decline_reason, i.declining_side::text as declining_side,
           (select count(*)::int from messaging.conversations c
             where c.introduction_id = i.id) as conversations,
           (select count(*)::int from identity.terms_acceptances t
             where t.introduction_id = i.id) as acceptances
      from matching.introductions i
     where i.id = ${id}`;
  if (row === undefined) throw new Error("no introduction");
  return row;
}

async function emailsOf(
  id: string,
): Promise<{ kind: string; recipient: string }[]> {
  return localSuperuser()<{ kind: string; recipient: string }[]>`
    select email_kind::text as kind, recipient_account_id::text as recipient
      from matching.introduction_emails
     where introduction_id = ${id}
     order by created_at, email_kind`;
}

async function accepted(party: Party, id: string): Promise<Card> {
  const response = await send(party, "POST", urls(id).acceptance, {
    confirmed: true,
    termsVersionId: terms,
  });
  expect(response.statusCode, response.body).toBe(200);
  expect(response.headers["cache-control"]).toBe("no-store");
  return (response.json() as { introduction: Card }).introduction;
}

beforeAll(async () => {
  await testDataSet();
  kit = await openReviewKit();
  agent = await kit.newInternal("agent", "Capucine");
  admin = await kit.newInternal("admin", "Adele");
  const [row] = await localSuperuser()<{ id: string }[]>`
    select id::text from identity.terms_in_force('terms_of_service', 'fr')`;
  if (row === undefined) throw new Error("no CGU version in force");
  terms = row.id;
  outsiderBrand = { ...(await kit.newBrand()), side: "advertiser" };
  outsiderCreator = {
    ...(await kit.fx.newMember("creator")),
    side: "creator",
  };
  unknownAddress = errorBody(
    await send(outsiderBrand, "GET", "/v1/me/introductions-nothing"),
  );
  expect(unknownAddress).toEqual({
    status: 404,
    code: "not_found",
    message: "Not found",
  });
  unknownBackofficeAddress = errorBody(
    await kit.bo("GET", "/v1/me/introductions-nothing", agent.session),
  );
  expect(unknownBackofficeAddress.status).toBe(404);
});

afterAll(async () => {
  await localSuperuser().begin(async (tx) => {
    await tx`set local session_replication_role = replica`;
    const ids = introductions;
    const conversations = await tx<{ id: string }[]>`
      select id::text from messaging.conversations where introduction_id = any(${ids}::uuid[])`;
    const conversationIds = conversations.map((row) => row.id);
    await tx`delete from messaging.messages where conversation_id = any(${conversationIds}::uuid[])`;
    await tx`
      delete from messaging.conversation_channel_activity
       where conversation_id = any(${conversationIds}::uuid[])`;
    await tx`
      delete from messaging.conversation_reads where conversation_id = any(${conversationIds}::uuid[])`;
    await tx`
      delete from messaging.conversation_participants
       where conversation_id = any(${conversationIds}::uuid[])`;
    await tx`delete from messaging.conversations where id = any(${conversationIds}::uuid[])`;
    await tx`
      delete from backoffice.ownership_assignments
       where introduction_id = any(${ids}::uuid[])
          or deal_id in (select id from billing.deals where introduction_id = any(${ids}::uuid[]))`;
    await tx`delete from billing.deals where introduction_id = any(${ids}::uuid[])`;
    const outbox = await tx<{ id: string }[]>`
      select outbox_event_id::text as id from matching.introduction_emails
       where introduction_id = any(${ids}::uuid[]) and outbox_event_id is not null`;
    await tx`delete from matching.introduction_emails where introduction_id = any(${ids}::uuid[])`;
    await tx`delete from leads.outbox_events where id = any(${outbox.map((row) => row.id)}::bigint[])`;
    await tx`delete from identity.terms_acceptances where introduction_id = any(${ids}::uuid[])`;
    await tx`
      delete from matching.interest_submission_formats
       where submission_id in (select id from matching.interest_submissions
                                where introduction_id = any(${ids}::uuid[]))`;
    await tx`delete from matching.interest_submissions where introduction_id = any(${ids}::uuid[])`;
    await tx`delete from matching.introductions where id = any(${ids}::uuid[])`;
  });
  await kit?.close();
});

describe("L4D-06 the invitation through the API (13 RG61, RG69, RG73; 17 §7.2; line F, option b)", () => {
  it("serves each party its invitation: the owner's first name, the other party in its state of visibility, the initiator's text quoted and attributed, the CGU in force; no contact, no amount; no-store", async () => {
    const pair = await newPair();
    const id = await newIntroduction(pair);
    const brandSide = await send(pair.brand, "GET", urls(id).invitation);
    expect(brandSide.statusCode, brandSide.body).toBe(200);
    expect(brandSide.headers["cache-control"]).toBe("no-store");
    const forBrand = (brandSide.json() as { invitation: Invitation })
      .invitation;
    const [alias] = await localSuperuser()<{ alias: string }[]>`
      select alias from profiles.creator_public_profiles where account_id = ${pair.creator.accountId}`;
    expect(forBrand).toMatchObject({
      introductionId: id,
      origin: "brand_contact_request",
      side: "advertiser",
      ownerFirstName: "Capucine",
      creatorAlias: alias?.alias,
      brandName: null,
      brandSectorCode: null,
      reasonText: PITCH,
      reasonAuthor: "advertiser",
      campaignTitle: null,
      campaignDeliverables: [],
      terms: { versionId: terms },
    });
    expect(forBrand.reference).toMatch(/^MER-/);
    expect(Date.parse(String(forBrand.expiresAt))).toBeGreaterThan(Date.now());
    expectNoAmountKey(forBrand);
    expectNoContact(brandSide, pair);

    const creatorSide = await send(pair.creator, "GET", urls(id).invitation);
    expect(creatorSide.statusCode, creatorSide.body).toBe(200);
    const forCreator = (creatorSide.json() as { invitation: Invitation })
      .invitation;
    expect(forCreator).toMatchObject({
      introductionId: id,
      side: "creator",
      creatorAlias: null,
      creatorHeadline: null,
      brandName: pair.brand.name,
      reasonText: PITCH,
      reasonAuthor: "advertiser",
      terms: { versionId: terms },
    });
    expect(creatorSide.body).not.toContain(CONTACT_FIRST_NAME);
    expectNoAmountKey(forCreator);
    expectNoContact(creatorSide, pair);
    // nothing is written by a read
    expect(await storedOf(id)).toMatchObject({
      status: "approved",
      brand_accepted: false,
      creator_accepted: false,
      acceptances: 0,
    });
  });
});

describe("L4D-06 L4D-C1 the acceptance: the box and the CGU version in force, checked again (13 RG68, RG70)", () => {
  it("400 on `confirmed` for a box not ticked or missing, 400 on `termsVersionId` when missing; 409 stale_terms for a version no longer in force; nothing written", async () => {
    const pair = await newPair();
    const id = await newIntroduction(pair);
    const url = urls(id).acceptance;
    for (const body of [
      { confirmed: false, termsVersionId: terms },
      { termsVersionId: terms },
      { confirmed: "true", termsVersionId: terms },
    ]) {
      const response = await send(pair.creator, "POST", url, body);
      expect(response.statusCode, response.body).toBe(400);
      expect(kit.fx.issuesOf(response).map((issue) => issue.path)).toContain(
        "confirmed",
      );
    }
    const missing = await send(pair.creator, "POST", url, { confirmed: true });
    expect(missing.statusCode).toBe(400);
    expect(kit.fx.issuesOf(missing).map((issue) => issue.path)).toContain(
      "termsVersionId",
    );
    const extra = await send(pair.creator, "POST", url, {
      confirmed: true,
      termsVersionId: terms,
      comment: "hello",
    });
    expect(extra.statusCode).toBe(400);
    const stale = await send(pair.creator, "POST", url, {
      confirmed: true,
      termsVersionId: randomUUID(),
    });
    expect(stale.statusCode, stale.body).toBe(409);
    expect(stale.headers["cache-control"]).toBe("no-store");
    expect(kit.fx.issuesOf(stale)).toEqual([
      { path: "termsVersionId", issue: "stale_terms" },
    ]);
    expect(await storedOf(id)).toMatchObject({
      status: "approved",
      creator_accepted: false,
      revealed: false,
      acceptances: 0,
      conversations: 0,
    });
  });
});

describe("L4D-06 T18 d the two acceptances: the first waits, the second reveals (13 RG70, RG73, RG76)", () => {
  it("the brand's acceptance waits (nothing revealed, its invitation hidden, its revealed read 404); the creator's reveals: one conversation, the reference, both revealed reads; a third act is 409", async () => {
    const pair = await newPair();
    const id = await newIntroduction(pair);
    const first = await accepted(pair.brand, id);
    expect(first).toMatchObject({
      introductionId: id,
      state: "approved",
      acceptanceCurrent: true,
      openedAt: null,
    });
    expect(first.acceptedAt).not.toBeNull();
    expectNoAmountKey(first);
    expect(await storedOf(id)).toMatchObject({
      brand_accepted: true,
      creator_accepted: false,
      revealed: false,
      conversations: 0,
      acceptances: 1,
    });
    // RG73: a party whose acceptance is valid waits; its invitation is no longer served
    const hidden = await send(pair.brand, "GET", urls(id).invitation);
    expect(errorBody(hidden)).toEqual(unknownAddress);
    // T1.6 before: no revealed read before the reveal, for either party
    for (const party of [pair.brand, pair.creator]) {
      const before = await send(party, "GET", urls(id).revealed);
      expect(errorBody(before)).toEqual(unknownAddress);
      expect(before.headers["cache-control"]).toBe("no-store");
      expectNoContact(before, pair);
    }
    // the same acceptance again writes nothing more (0408, EC-L4A-08-5)
    await accepted(pair.brand, id);
    expect((await storedOf(id)).acceptances).toBe(1);

    const second = await accepted(pair.creator, id);
    expect(second).toMatchObject({ introductionId: id, state: "open" });
    expect(second.openedAt).not.toBeNull();
    expect(second.reference).toMatch(/^MER-/);
    expect(await storedOf(id)).toMatchObject({
      status: "approved",
      revealed: true,
      conversations: 1,
      acceptances: 2,
    });

    const brandRead = await send(pair.brand, "GET", urls(id).revealed);
    expect(brandRead.statusCode, brandRead.body).toBe(200);
    expect(brandRead.headers["cache-control"]).toBe("no-store");
    const forBrand = (brandRead.json() as { revealed: Revealed }).revealed;
    expect(forBrand).toMatchObject({
      introductionId: id,
      side: "advertiser",
      interlocutorFirstName: null,
    });
    expect(forBrand.networks.map((line) => line.networkCode)).toEqual([
      "instagram",
      "tiktok",
    ]);
    expect(forBrand.networks[0]).toMatchObject({
      isPrimary: true,
      followersCount: 47312,
      postsLast30Days: 12,
      avgCommentsPerPost: 31,
      avgReachPerPost: null,
      figuresSource: "declared",
      figuresMeasuredAt: "2096-03-01T10:00:00.000Z",
    });
    expect(String(forBrand.networks[0]?.handle)).toMatch(/^l4d06_ig_/);
    expectNoAmountKey(forBrand);
    expectNoContact(brandRead, pair);
    expect(brandRead.body).not.toContain(CONTACT_FIRST_NAME);

    const creatorRead = await send(pair.creator, "GET", urls(id).revealed);
    expect(creatorRead.statusCode, creatorRead.body).toBe(200);
    expect((creatorRead.json() as { revealed: Revealed }).revealed).toEqual({
      introductionId: id,
      side: "creator",
      interlocutorFirstName: CONTACT_FIRST_NAME,
      networks: [],
    });
    expectNoContact(creatorRead, pair);

    // a revealed introduction no longer permits an act: 409 to its parties; the invitation is gone
    for (const party of [pair.brand, pair.creator]) {
      const again = await send(party, "POST", urls(id).acceptance, {
        confirmed: true,
        termsVersionId: terms,
      });
      expect(again.statusCode, again.body).toBe(409);
      expect(kit.fx.issuesOf(again)).toEqual([
        { path: "id", issue: "introduction_unavailable" },
      ]);
      const declined = await send(party, "POST", urls(id).decline, {
        reasonCode: "other",
      });
      expect(declined.statusCode, declined.body).toBe(409);
      const invitation = await send(party, "GET", urls(id).invitation);
      expect(errorBody(invitation)).toEqual(unknownAddress);
    }
    expect((await storedOf(id)).conversations).toBe(1);
  });
});

describe("L4D-06 T18 e one 404 for a third party, an agent, an administrator and an unknown id", () => {
  it("answers each of the four routes as an address that does not exist, writing nothing", async () => {
    const pair = await newPair();
    const id = await newIntroduction(pair, { brandAccepted: true });
    const revealedPair = await newPair();
    const revealed = await newIntroduction(revealedPair, {
      brandAccepted: true,
    });
    await accepted(revealedPair.creator, revealed);
    const bodies = {
      invitation: undefined,
      acceptance: { confirmed: true, termsVersionId: terms },
      decline: { reasonCode: "other" },
      revealed: undefined,
    } as const;
    const routes = (target: string) =>
      (Object.keys(bodies) as (keyof typeof bodies)[]).map((name) => ({
        name,
        method:
          bodies[name] === undefined ? ("GET" as const) : ("POST" as const),
        url: urls(target)[name],
        body: bodies[name],
      }));
    for (const target of [id, revealed, randomUUID()]) {
      for (const route of routes(target)) {
        for (const outsider of [outsiderBrand, outsiderCreator]) {
          const response = await send(
            outsider,
            route.method,
            route.url,
            route.body,
          );
          expect(errorBody(response), `${route.name} ${outsider.side}`).toEqual(
            unknownAddress,
          );
          expect(response.headers["cache-control"]).toBe("no-store");
        }
        for (const internal of [agent, admin]) {
          const response = await kit.bo(
            route.method,
            route.url,
            internal.session,
            route.body,
          );
          expect(errorBody(response), `${route.name} ${internal.name}`).toEqual(
            unknownBackofficeAddress,
          );
        }
      }
    }
    // an unknown id, to a party of other introductions: the same 404
    for (const route of routes(randomUUID())) {
      const response = await send(
        pair.brand,
        route.method,
        route.url,
        route.body,
      );
      expect(errorBody(response)).toEqual(unknownAddress);
    }
    expect(await storedOf(id)).toMatchObject({
      status: "approved",
      creator_accepted: false,
      revealed: false,
      acceptances: 0,
    });
  });
});

describe("L4D-06 409 on an act its state no longer permits; the initiator's pending entry", () => {
  it("the initiator of a pending entry gets 409 on both acts, its target the 404 (C(18)); after a decline, the other party's acceptance is 409", async () => {
    const pair = await newPair();
    const pending = await newIntroduction(pair, { status: "pending_review" });
    const accept = { confirmed: true, termsVersionId: terms };
    const byInitiator = await send(
      pair.brand,
      "POST",
      urls(pending).acceptance,
      accept,
    );
    expect(byInitiator.statusCode, byInitiator.body).toBe(409);
    expect(kit.fx.issuesOf(byInitiator)).toEqual([
      { path: "id", issue: "introduction_unavailable" },
    ]);
    const declineByInitiator = await send(
      pair.brand,
      "POST",
      urls(pending).decline,
      {
        reasonCode: "not_relevant",
      },
    );
    expect(declineByInitiator.statusCode).toBe(409);
    for (const name of ["acceptance", "decline"] as const) {
      const byTarget = await send(
        pair.creator,
        "POST",
        urls(pending)[name],
        name === "acceptance" ? accept : { reasonCode: "other" },
      );
      expect(errorBody(byTarget)).toEqual(unknownAddress);
    }
    expect(await storedOf(pending)).toMatchObject({
      status: "pending_review",
      brand_accepted: false,
    });

    const other = await newPair();
    const id = await newIntroduction(other);
    const declined = await send(other.creator, "POST", urls(id).decline, {
      reasonCode: "not_available",
    });
    expect(declined.statusCode, declined.body).toBe(200);
    const late = await send(other.brand, "POST", urls(id).acceptance, accept);
    expect(late.statusCode, late.body).toBe(409);
    expect(kit.fx.issuesOf(late)).toEqual([
      { path: "id", issue: "introduction_unavailable" },
    ]);
    expect(await storedOf(id)).toMatchObject({
      status: "rejected",
      brand_accepted: false,
      revealed: false,
    });
  });
});

describe("L4D-06 L4D-D1 the decline: list B, `other` without a comment, the neutral notice (13 RG88, RG89; D128.3)", () => {
  it("`other` without a comment declines; the other party, which had accepted, alone gets the neutral notice; the caller reads its card declined", async () => {
    const pair = await newPair();
    const id = await newIntroduction(pair, { brandAccepted: true });
    const response = await send(pair.creator, "POST", urls(id).decline, {
      reasonCode: "other",
    });
    expect(response.statusCode, response.body).toBe(200);
    expect(response.headers["cache-control"]).toBe("no-store");
    const card = (response.json() as { introduction: Card }).introduction;
    expect(card).toMatchObject({ introductionId: id, side: "creator" });
    expect(card.declinedAt).not.toBeNull();
    expectNoAmountKey(card);
    expectNoContact(response, pair);
    expect(await storedOf(id)).toMatchObject({
      status: "rejected",
      decline_reason: "other",
      declining_side: "creator",
      revealed: false,
      conversations: 0,
    });
    const neutral = (await emailsOf(id)).filter(
      (email) => email.kind === "decline_neutral",
    );
    expect(neutral).toEqual([
      { kind: "decline_neutral", recipient: pair.brand.accountId },
    ]);
  });

  it("a reason of list B by the brand, the creator silent: no neutral notice; a reason off the list or a comment: 400 on the body, nothing written", async () => {
    const pair = await newPair();
    const id = await newIntroduction(pair);
    for (const body of [
      { reasonCode: "nope" },
      {},
      { reasonCode: "other", comment: "I'd rather not say" },
    ]) {
      const refused = await send(pair.brand, "POST", urls(id).decline, body);
      expect(refused.statusCode, refused.body).toBe(400);
    }
    const invalid = await send(pair.brand, "POST", urls(id).decline, {
      reasonCode: "nope",
    });
    expect(kit.fx.issuesOf(invalid).map((issue) => issue.path)).toContain(
      "reasonCode",
    );
    expect((await storedOf(id)).status).toBe("approved");
    const response = await send(pair.brand, "POST", urls(id).decline, {
      reasonCode: "pre_existing_relationship",
    });
    expect(response.statusCode, response.body).toBe(200);
    expect(await storedOf(id)).toMatchObject({
      status: "rejected",
      decline_reason: "pre_existing_relationship",
      declining_side: "advertiser",
    });
    expect(
      (await emailsOf(id)).filter((email) => email.kind === "decline_neutral"),
    ).toEqual([]);
  });
});

describe("L4D-06 T18 f, T18 g the reveal is atomic and unique at the route", () => {
  it("T18 f: a fault in the reveal answers 500 and writes nothing, not even the acceptance; once lifted, the same act reveals", async () => {
    const pair = await newPair();
    const id = await newIntroduction(pair, { brandAccepted: true });
    const db = localSuperuser();
    await db.unsafe(`
      create or replace function matching.l4d_06_fail() returns trigger
      language plpgsql as $$ begin raise exception 'l4d_06_injected_fault'; end $$`);
    await db.unsafe(`
      create trigger l4d_06_fail before insert on messaging.conversations
        for each row when (new.introduction_id = '${id}'::uuid)
        execute function matching.l4d_06_fail()`);
    try {
      const response = await send(pair.creator, "POST", urls(id).acceptance, {
        confirmed: true,
        termsVersionId: terms,
      });
      expect(response.statusCode, response.body).toBe(500);
      expect(response.body).not.toContain("l4d_06_injected_fault");
      expect(await storedOf(id)).toMatchObject({
        status: "approved",
        brand_accepted: true,
        creator_accepted: false,
        revealed: false,
        conversations: 0,
        acceptances: 0,
      });
    } finally {
      await db.unsafe(
        "drop trigger if exists l4d_06_fail on messaging.conversations",
      );
      await db.unsafe("drop function if exists matching.l4d_06_fail()");
    }
    const retried = await accepted(pair.creator, id);
    expect(retried.state).toBe("open");
    expect(await storedOf(id)).toMatchObject({
      revealed: true,
      conversations: 1,
    });
  });

  it("T18 g: both parties accepting at once reveal once (one conversation); the same party twice at once too", async () => {
    const pair = await newPair();
    const id = await newIntroduction(pair);
    const body = { confirmed: true, termsVersionId: terms };
    const both = await Promise.all([
      send(pair.brand, "POST", urls(id).acceptance, body),
      send(pair.creator, "POST", urls(id).acceptance, body),
    ]);
    expect(both.map((response) => response.statusCode)).toEqual([200, 200]);
    expect(await storedOf(id)).toMatchObject({
      revealed: true,
      conversations: 1,
      acceptances: 2,
    });

    const twice = await newPair();
    const other = await newIntroduction(twice, { brandAccepted: true });
    const racing = await Promise.all([
      send(twice.creator, "POST", urls(other).acceptance, body),
      send(twice.creator, "POST", urls(other).acceptance, body),
    ]);
    const statuses = racing.map((response) => response.statusCode).sort();
    expect([
      [200, 200],
      [200, 409],
    ]).toContainEqual(statuses);
    expect(await storedOf(other)).toMatchObject({
      revealed: true,
      conversations: 1,
    });
  });
});

describe("L4D-06 the rate per client address of the acts (platform/member-rate.ts)", () => {
  it("refuses the eleventh acceptance in a minute from one address with 429 and Retry-After", async () => {
    const address = freshAddress();
    const statuses: number[] = [];
    let last: LightMyRequestResponse | undefined;
    for (let index = 0; index < 11; index += 1) {
      last = await send(
        outsiderCreator,
        "POST",
        urls(randomUUID()).acceptance,
        { confirmed: true, termsVersionId: terms },
        address,
      );
      statuses.push(last.statusCode);
    }
    expect(statuses.slice(0, 10)).toEqual(Array(10).fill(404));
    expect(statuses[10]).toBe(429);
    expect(last?.headers["retry-after"]).toBeDefined();
  });
});
