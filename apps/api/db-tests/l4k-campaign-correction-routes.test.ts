// L4K line 02 (L4K-T2; jalons/l4k/02.md; l4k/modele.md §2, §3, §6; 09 RG7, RG94, CA6, CA7, Q12; 18 T14, T15,
// T16): the routes that correct a published or paused campaign (0452), through apps/api.
// - The brand: PATCH /v1/me/campaigns/:id on a published or paused campaign answers the regime each field was
//   served under (immediate, revalidation, pending); POST .../submit sends the revision; the refusals of the
//   model are conflicts naming the rule (409); the state, the served version and the creator's view stay.
// - The agent: POST /v1/bo/campaigns/:id/corrections on both states, the brand told by e-mail (RG94).
// - Q12: the e-mail introduction.campaign_revised, its words in both languages, nothing of the campaign.
// - T14: one single 404; T15: the bound per address; T16: no amount, no rate, no internal value served.
// Accounts COMMITTED through campaign-review-kit.ts (the routes run in the server's own transactions).
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  CAMPAIGN_BODY_KEY_OF_FIELD_CODE,
  CAMPAIGN_IMMEDIATE_FIELD_CODES,
} from "@influx/contracts/campaign";
import {
  introductionEmailInputOf,
  INTRODUCTION_EMAIL_CODES,
  renderIntroductionEmail,
  type IntroductionEmailFacts,
} from "../src/domains/introductions/introduction-email.ts";
import { WORKER_RENDERED_EMAILS } from "../src/domains/leads/connectors/brevo/index.ts";
import { checkRenderedTransactionalOutput } from "../src/domains/leads/connectors/brevo/mapping.ts";
import { MEMBER_ROUTE_ADDRESS_RATES } from "../src/platform/member-rate.ts";
import { WEB_SECRET } from "../tests/helpers.ts";
import { putCampaignInState } from "./campaign-publication-kit.ts";
import {
  campaignCalendar,
  civilDateIn,
  URL_CAMPAIGNS,
  type Member,
} from "./campaign-routes-kit.ts";
import {
  answer,
  BO_CAMPAIGNS,
  issuesOf,
  openReviewKit,
  type Internal,
  type ReviewKit,
} from "./campaign-review-kit.ts";

let kit: ReviewKit;
let agent: Internal;

beforeAll(async () => {
  kit = await openReviewKit();
  agent = await kit.newInternal("agent", "Camille");
});

afterAll(async () => {
  await kit?.close();
});

const CALENDAR = campaignCalendar();
const TITLE = "L4K T2 campaign title";
const COMMENT = "l4k-t2-internal-comment-marker";
const INTERNAL_REFERENCE = "L4K-T2-INTERNAL-REF";

/** A complete campaign, as the form of a brand sends it (the fixtures of the review kit). */
const FULL_BODY = {
  title: TITLE,
  campaignType: "product_placement",
  publicSummary: `L4K summary ${"s".repeat(120)}`,
  brief: `L4K brief ${"b".repeat(300)}`,
  internalReference: INTERNAL_REFERENCE,
  productDescription: "A light tent for two people",
  productSector: "sports_leisure",
  productIsSent: false,
  deliverables: [
    { networkCode: "instagram", formatCode: "instagram_reel", quantity: 2 },
  ],
  usageRights: "organic_repost",
  usageRightsDuration: "3m",
  usageRightsTerritoryScope: "worldwide",
  exclusivity: "none",
  contentReviewDelay: "5bd",
  audienceCountries: ["FR"],
  audienceLanguages: ["fr"],
  audienceTopics: ["sport_fitness"],
  currency: "EUR",
  remunerationKind: "cash",
  budgetBand: "500_1000",
  creatorsWanted: 3,
  totalBudgetMinor: 3_000_000,
  ...CALENDAR,
};

function patch(brand: Member, campaignId: string, body: object) {
  return kit.fx.call(
    kit.server,
    "PATCH",
    `${URL_CAMPAIGNS}/${campaignId}`,
    brand.session,
    body,
  );
}

function submit(brand: Member, campaignId: string) {
  return kit.fx.call(
    kit.server,
    "POST",
    `${URL_CAMPAIGNS}/${campaignId}/submit`,
    brand.session,
    {},
  );
}

/** A campaign created through the route and put in `state` as INFLUX would (the entry of the fixtures). */
async function campaignIn(
  brand: Member,
  state: "draft" | "published" | "paused" | "closed" = "published",
): Promise<string> {
  const created = await kit.fx.call(
    kit.server,
    "POST",
    URL_CAMPAIGNS,
    brand.session,
    FULL_BODY,
  );
  if (created.statusCode !== 200) {
    throw new Error(`campaign not created: ${created.body}`);
  }
  const { id } = created.json() as { id: string };
  await putCampaignInState(kit.fx.migration, id, state);
  return id;
}

function correction(
  campaignId: string,
  session: string,
  body: Record<string, unknown>,
) {
  return kit.bo("POST", `${BO_CAMPAIGNS}/${campaignId}/corrections`, session, {
    reasonCode: "brand_request",
    internalComment: COMMENT,
    ...body,
  });
}

type Saved = {
  status: string;
  title: string | null;
  regime?: {
    immediate: string[];
    revalidation: string[];
    pendingRevision: string[];
  };
};

describe("L4K-T2 RG7 the brand corrects a published campaign under the two regimes", () => {
  it("L4K-T2 CA6 a revalidation field: written, pending, the state and the served version kept, the regime told", async () => {
    const brand = await kit.newBrand();
    const campaign = await campaignIn(brand);
    const before = await kit.campaignRow(campaign);
    const response = await patch(brand, campaign, { title: "A new title" });
    expect(response.statusCode).toBe(200);
    const saved = response.json<Saved>();
    expect(saved.title).toBe("A new title");
    expect(saved.status).toBe("published");
    expect(saved.regime).toEqual({
      immediate: [],
      revalidation: ["title"],
      pendingRevision: ["title"],
    });
    expect(await kit.campaignRow(campaign)).toEqual(before);
    // a second field joins the pending ones; the same value again changes nothing and says what waits
    const second = await patch(brand, campaign, {
      brief: `L4K ${"c".repeat(310)}`,
    });
    expect(second.json<Saved>().regime?.pendingRevision).toEqual([
      "brief",
      "title",
    ]);
    const again = await patch(brand, campaign, { title: "A new title" });
    expect(again.statusCode).toBe(200);
    expect(again.json<Saved>().regime).toEqual({
      immediate: [],
      revalidation: [],
      pendingRevision: ["brief", "title"],
    });
    // a draft is written whole: no regime in its answer
    const draft = await campaignIn(brand, "draft");
    const written = await patch(brand, draft, { title: "Still a draft" });
    expect(written.statusCode).toBe(200);
    expect(written.json<Saved>().regime).toBeUndefined();
  });

  it("L4K-T2 CA7 the immediate fields apply at once: the deadline postponed, the cap raised, the creators, the total, the reference", async () => {
    const brand = await kit.newBrand();
    const campaign = await campaignIn(brand, "paused");
    const before = await kit.campaignRow(campaign);
    const response = await patch(brand, campaign, {
      applicationsCloseOn: civilDateIn(12),
      creatorsWanted: 5,
      internalReference: "L4K-T2-REF-2",
      maxApplications: 150,
      totalBudgetMinor: 4_000_000,
    });
    expect(response.statusCode).toBe(200);
    const saved = response.json<Saved>();
    expect(saved.status).toBe("paused");
    expect(saved.regime).toEqual({
      immediate: [
        "applicationsCloseOn",
        "creatorsWanted",
        "internalReference",
        "maxApplications",
        "totalBudgetMinor",
      ],
      revalidation: [],
      pendingRevision: [],
    });
    expect(await kit.campaignRow(campaign)).toEqual(before);
    const [entries] = await kit.fx.migration<{ count: string }[]>`
      select count(*)::text as count from campaigns.campaign_review_entries
       where campaign_id = ${campaign} and state = 'open'`;
    expect(entries?.count).toBe("0");
    const lines = await kit.register(campaign, "campaign.updated");
    expect(lines.at(-1)?.payload).toEqual(
      expect.objectContaining({ regime: "immediate", actor: "brand" }),
    );
  });

  it("L4K-T2 CA7 the refusals of the model are conflicts naming the rule: the deadline brought forward or past the schedule, the cap lowered", async () => {
    const brand = await kit.newBrand();
    const campaign = await campaignIn(brand);
    const refused = async (body: object) => {
      const response = await patch(brand, campaign, body);
      return { status: response.statusCode, issues: issuesOf(response) };
    };
    expect(await refused({ applicationsCloseOn: civilDateIn(5) })).toEqual({
      status: 409,
      issues: [
        { path: "applicationsCloseOn", issue: "deadline_brought_forward" },
      ],
    });
    expect(await refused({ applicationsCloseOn: civilDateIn(40) })).toEqual({
      status: 409,
      issues: [
        { path: "applicationsCloseOn", issue: "deadline_after_schedule" },
      ],
    });
    expect(await refused({ maxApplications: 1 })).toEqual({
      status: 409,
      issues: [{ path: "maxApplications", issue: "cap_lowered" }],
    });
    // nothing was written by the three refusals
    const read = await kit.fx.call(
      kit.server,
      "GET",
      `${URL_CAMPAIGNS}/${campaign}`,
      brand.session,
    );
    expect(
      read.json<{ applicationsCloseOn: string }>().applicationsCloseOn,
    ).toBe(CALENDAR.applicationsCloseOn);
  });

  it("L4K-T2 RG14 the checks that name the field still hold on a published campaign, and a state that is not the brand's to write is a conflict", async () => {
    const brand = await kit.newBrand();
    const campaign = await campaignIn(brand);
    const unknown = await patch(brand, campaign, { productSector: "no_such" });
    expect(unknown.statusCode).toBe(400);
    expect(issuesOf(unknown)).toEqual([
      { path: "productSector", issue: "unknown" },
    ]);
    const long = await patch(brand, campaign, { title: "t".repeat(400) });
    expect(long.statusCode).toBe(400);
    expect(issuesOf(long)).toEqual([{ path: "title", issue: "too_long" }]);
    // a dependent field made inapplicable is refused with the field named, as for a draft
    const inapplicable = await patch(brand, campaign, {
      productValueBand: "500_1000",
    });
    expect(inapplicable.statusCode).toBe(400);
    // a closed campaign is not corrected
    const closed = await campaignIn(brand, "closed");
    const refusal = await patch(brand, closed, { title: "Too late" });
    expect(refusal.statusCode).toBe(409);
    expect(issuesOf(refusal)).toEqual([
      { path: "status", issue: "campaign_not_editable" },
    ]);
  });

  it("L4K-T2 CA6 the submission sends the revision: an entry of kind revision, the state kept; with nothing to send it is refused", async () => {
    const brand = await kit.newBrand();
    const campaign = await campaignIn(brand);
    const nothing = await submit(brand, campaign);
    expect(nothing.statusCode).toBe(409);
    expect(issuesOf(nothing)).toEqual([
      { path: "status", issue: "nothing_to_submit" },
    ]);
    await patch(brand, campaign, { title: "A revised title" });
    const before = await kit.campaignRow(campaign);
    const sent = await submit(brand, campaign);
    expect(sent.statusCode).toBe(200);
    expect(sent.json<{ status: string }>().status).toBe("published");
    expect(await kit.campaignRow(campaign)).toEqual(before);
    const entries = await kit.fx.migration<
      { kind: string; revised_fields: string[] }[]
    >`
      select kind::text as kind, revised_fields from campaigns.campaign_review_entries
       where campaign_id = ${campaign} and state = 'open'`;
    expect(entries).toEqual([{ kind: "revision", revised_fields: ["title"] }]);
    // while it is under review, a revalidation field is refused, an immediate one accepted (cas limite 977)
    const refused = await patch(brand, campaign, {
      brief: `L4K ${"d".repeat(310)}`,
    });
    expect(refused.statusCode).toBe(409);
    expect(issuesOf(refused)).toEqual([
      { path: "status", issue: "revision_pending" },
    ]);
    const accepted = await patch(brand, campaign, { creatorsWanted: 4 });
    expect(accepted.statusCode).toBe(200);
  });
});

describe("L4K-T2 RG94 an agent corrects a published or paused campaign", () => {
  it("L4K-T2 RG94 a revalidation by an agent on a published campaign: 200 with the token of the revision entry, the brand told, nothing of the value or the comment in the e-mail line", async () => {
    const brand = await kit.newBrand();
    const campaign = await campaignIn(brand);
    const before = await kit.campaignRow(campaign);
    const response = await correction(campaign, agent.session, {
      fieldCode: "title",
      value: "Corrected by INFLUX",
    });
    expect(response.statusCode).toBe(200);
    // a revalidation lands in the revision entry of queue 7: the version of that entry is returned
    expect(response.json<{ reviewToken: string | null }>().reviewToken).toMatch(
      /^[0-9a-f]{64}$/,
    );
    expect(await kit.campaignRow(campaign)).toEqual(before);
    const lines = (await kit.outbox(brand.accountId)).filter(
      (line) => line.eventType === "campaign.decision",
    );
    expect(lines).toHaveLength(1);
    expect(lines[0]?.payload).toEqual(
      expect.objectContaining({ email_code: "corrected" }),
    );
    const serialized = JSON.stringify(lines);
    for (const marker of [COMMENT, "Corrected by INFLUX", TITLE]) {
      expect(serialized).not.toContain(marker);
    }
    const saved = await kit.register(campaign, "campaign.updated");
    expect(saved.at(-1)?.payload).toEqual(
      expect.objectContaining({ actor: "agent" }),
    );
  });

  it("L4K-T2 RG94 an immediate correction on a paused campaign applies at once; the deadline brought forward is a conflict of the record", async () => {
    const brand = await kit.newBrand();
    const campaign = await campaignIn(brand, "paused");
    const done = await correction(campaign, agent.session, {
      fieldCode: "creators_wanted",
      value: 6,
    });
    expect(done.statusCode).toBe(200);
    expect(done.json<{ reviewToken: string | null }>().reviewToken).toBeNull();
    const [row] = await kit.fx.migration<
      { creators_wanted: number; status: string }[]
    >`select creators_wanted::int as creators_wanted, status::text
        from campaigns.campaigns where id = ${campaign}`;
    expect(row).toEqual({ creators_wanted: 6, status: "paused" });
    const refused = await correction(campaign, agent.session, {
      fieldCode: "applications_close_on",
      value: civilDateIn(3),
    });
    expect(refused.statusCode).toBe(409);
    expect(issuesOf(refused)).toEqual([
      { path: "campaign", issue: "deadline_brought_forward" },
    ]);
    const lowered = await correction(campaign, agent.session, {
      fieldCode: "max_applications",
      value: 1,
    });
    expect(lowered.statusCode).toBe(409);
    expect(issuesOf(lowered)).toEqual([
      { path: "campaign", issue: "cap_lowered" },
    ]);
  });
});

describe("L4K-T2 Q12 the e-mail told to the candidates", () => {
  const facts = (overrides: Partial<IntroductionEmailFacts> = {}) =>
    ({
      introductionId: randomUUID(),
      emailKind: "campaign_revised",
      recipientSide: "creator",
      reminderStage: null,
      locale: "fr",
      timeZone: "Europe/Paris",
      reference: "INT-2026-0042",
      origin: "creator_application",
      campaignTitle: "Routine hiver",
      campaignReference: "HIV-26",
      rejectionReasonCode: null,
      revealedAt: null,
      brandName: null,
      creatorAlias: null,
      agentFirstName: null,
      termsVersionLabel: null,
      termsAcceptedAt: null,
      ...overrides,
    }) satisfies IntroductionEmailFacts;

  it("L4K-T2 Q12 the words in the recipient's language: the reference and the day, no campaign text, no field, no amount, no link, accepted by the output check", () => {
    const now = new Date("2026-12-12T10:00:00Z");
    const written = (["fr", "en"] as const).map((locale) => {
      const prepared = introductionEmailInputOf(
        facts({ locale }),
        "https://example.test",
        now,
      );
      if ("errorCode" in prepared) {
        throw new Error(prepared.errorCode);
      }
      const email = renderIntroductionEmail(prepared.input);
      return { locale, email, input: prepared.input };
    });
    const [french, english] = written;
    expect(french?.email.text).toContain("INT-2026-0042");
    expect(french?.email.text).toContain("12 décembre 2026");
    expect(french?.email.text).toContain("elle reste en cours");
    expect(english?.email.text).toContain("INT-2026-0042");
    expect(english?.email.text).toContain("December 12, 2026");
    expect(english?.email.text).toContain("withdraw");
    for (const { email, input } of written) {
      const everything = `${email.subject}${email.html}${email.text}`;
      for (const marker of ["Routine hiver", "HIV-26", "http", "@", "€", "%"]) {
        expect(everything).not.toContain(marker);
      }
      expect("link" in input).toBe(false);
      expect(
        checkRenderedTransactionalOutput({
          subject: email.subject,
          htmlContent: email.html,
          textContent: email.text,
        }),
      ).toEqual([]);
    }
  });

  it("L4K-T2 Q12 the code is one the worker writes, and a creator's side of an unnamed party leaves the kind unknown nowhere", () => {
    expect(INTRODUCTION_EMAIL_CODES).toContain("introduction.campaign_revised");
    expect(WORKER_RENDERED_EMAILS).toContain("introduction.campaign_revised");
    const unknown = introductionEmailInputOf(
      facts({ emailKind: "campaign_unknown" }),
      null,
    );
    expect(unknown).toEqual({ errorCode: "introduction_email_kind_unknown" });
  });
});

describe("L4K-T2 the immediate fields of the contract are the database's", () => {
  it("L4K-T2 RG7 the codes of the contract are the 36 of the closed list, the immediate five name the keys the route served, no key twice", () => {
    // the regime of each code in the database is proven by L4K-T1 (campaign_field_regime); the route's answer
    // for the five immediate ones, by the case of CA7 above
    const codes = Object.keys(CAMPAIGN_BODY_KEY_OF_FIELD_CODE);
    expect(codes).toHaveLength(36);
    const keys = Object.values(CAMPAIGN_BODY_KEY_OF_FIELD_CODE);
    expect(new Set(keys).size).toBe(keys.length);
    expect(
      CAMPAIGN_IMMEDIATE_FIELD_CODES.map(
        (code) => CAMPAIGN_BODY_KEY_OF_FIELD_CODE[code],
      ).sort(),
    ).toEqual([
      "applicationsCloseOn",
      "creatorsWanted",
      "internalReference",
      "maxApplications",
      "totalBudgetMinor",
    ]);
  });
});

describe("L4K-T2 T14, T15, T16 on the routes of the correction", () => {
  it("L4K-T2 T14 another brand's campaign, an unknown one and a creator's session answer exactly alike (404), on the brand's routes and the agent's", async () => {
    const owner = await kit.newBrand();
    const other = await kit.newBrand();
    const campaign = await campaignIn(owner);
    const unknown = randomUUID();
    const answers = [
      answer(await patch(other, campaign, { title: "Not yours" })),
      answer(await patch(other, unknown, { title: "Not yours" })),
      answer(await patch(owner, unknown, { title: "Not yours" })),
    ];
    expect(answers[0]?.status).toBe(404);
    expect(answers[1]).toEqual(answers[0]);
    expect(answers[2]).toEqual(answers[0]);
    const submitted = [
      answer(await submit(other, campaign)),
      answer(await submit(owner, unknown)),
    ];
    expect(submitted[0]?.status).toBe(404);
    expect(submitted[1]).toEqual(submitted[0]);
    const creator = await kit.memberSession();
    const asCreator = await kit.fx.call(
      kit.server,
      "PATCH",
      `${URL_CAMPAIGNS}/${campaign}`,
      creator,
      { title: "Not yours" },
    );
    expect(answer(asCreator)).toEqual(answers[0]);
    const agentUnknown = await correction(unknown, agent.session, {
      fieldCode: "title",
      value: "x",
    });
    expect(agentUnknown.statusCode).toBe(404);
    // the owner's campaign was written by none of them
    const [row] = await kit.fx.migration<{ title: string }[]>`
      select title from campaigns.campaigns where id = ${campaign}`;
    expect(row?.title).toBe(TITLE);
  });

  it("L4K-T2 T15 past its bound per address the route answers 429 with Retry-After, before any session is read", async () => {
    const bound = MEMBER_ROUTE_ADDRESS_RATES["PATCH /v1/me/campaigns/:id"];
    expect(bound).toBeGreaterThan(0);
    expect(
      MEMBER_ROUTE_ADDRESS_RATES["POST /v1/me/campaigns/:id/submit"],
    ).toBeGreaterThan(0);
    expect(
      MEMBER_ROUTE_ADDRESS_RATES["POST /v1/bo/campaigns/:id/corrections"],
    ).toBeGreaterThan(0);
    const server = kit.fx.server();
    const call = () =>
      server.inject({
        method: "PATCH",
        url: `${URL_CAMPAIGNS}/${randomUUID()}`,
        headers: {
          "x-influx-internal": WEB_SECRET,
          "x-request-id": randomUUID(),
          "sec-fetch-site": "same-origin",
          "content-type": "application/json",
          "x-real-ip": "203.0.113.77",
        },
        payload: JSON.stringify({ title: "x" }),
      });
    let last = await call();
    for (let sent = 1; sent < (bound as number); sent += 1) {
      last = await call();
      expect(last.statusCode).not.toBe(429);
    }
    const refused = await call();
    expect(refused.statusCode).toBe(429);
    expect(Number(refused.headers["retry-after"])).toBeGreaterThan(0);
    expect(refused.json<{ error: { code: string } }>().error.code).toBe(
      "rate_limited",
    );
    expect(last.statusCode).not.toBe(429);
    await server.close();
  });

  it("L4K-T2 T16 D78 what the routes answer carries no rate, no commission, no net and no value of an agent's correction", async () => {
    const brand = await kit.newBrand();
    const campaign = await campaignIn(brand);
    const saved = await patch(brand, campaign, {
      title: "A T16 title",
      totalBudgetMinor: 3_500_000,
    });
    const corrected = await correction(campaign, agent.session, {
      fieldCode: "total_budget",
      value: 3_600_000,
    });
    expect(saved.statusCode).toBe(200);
    expect(corrected.statusCode).toBe(200);
    const forbidden =
      /commission|rate|percent|margin|net_?(amount|creator|pay)|fee/i;
    const keysOf = (value: unknown): string[] =>
      value === null || typeof value !== "object"
        ? []
        : Array.isArray(value)
          ? value.flatMap(keysOf)
          : Object.entries(value).flatMap(([key, inner]) => [
              key,
              ...keysOf(inner),
            ]);
    for (const response of [saved, corrected]) {
      expect(
        keysOf(response.json()).filter((key) => forbidden.test(key)),
      ).toEqual([]);
    }
    // the regime names the field, never its value; the agent's answer holds ids only
    expect(saved.json<Saved>().regime?.immediate).toEqual(["totalBudgetMinor"]);
    expect(Object.keys(corrected.json()).sort()).toEqual([
      "interventionId",
      "reviewToken",
    ]);
    const lines = JSON.stringify(await kit.outbox(brand.accountId));
    for (const value of ["3600000", "3500000"]) {
      expect(lines).not.toContain(value);
    }
    expect(kit.fx.logStreams.map((read) => read()).join("")).not.toContain(
      "3600000",
    );
  });
});
