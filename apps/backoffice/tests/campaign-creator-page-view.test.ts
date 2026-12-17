// The campaign as a creator reads it, opened from its record (E17-Q03; jalons/ruk/modele-archi.md §3, modele-secu.md
// S4): what the record hands its tab over the one channel of the previews, what the tab accepts, and the page block
// by block. The words copied from apps/web are held equal to its locales. Pure functions, without a browser.
import { readFileSync } from "node:fs";
import type {
  CampaignBrandView,
  CampaignCreatorView,
} from "@influx/contracts/campaign-creator-view";
import { describe, expect, it } from "vitest";
import {
  campaignViewAnswerFrom,
  creatorCampaignViewOf,
} from "../src/components/campaign-creator-page-view";
import { messages } from "../src/messages/fr";
import {
  campaignViewAnswerOf,
  requestCampaignView,
  serveCampaignView,
  servePublicPage,
} from "../src/lib/preview-channel";

const t = messages.campaignRecord.creatorPage;
const CAMPAIGN = "00000000-0000-4000-8000-000000000001";
const OTHER = "00000000-0000-4000-8000-000000000002";
const PHOTO = "00000000-0000-4000-8000-000000000101";
const PICTURE = new Blob(["x"], { type: "image/webp" });

const VIEW: CampaignCreatorView = {
  title: "Gamme de soins",
  campaignType: "product_review",
  publicSummary: "Nous cherchons des créateurs beauté.",
  brief: "Ligne un du brief.",
  productDescription: "Trois soins du visage.",
  productSector: "beauty_personal_care",
  restrictions: "Pas de comparaison.\n\nPas de promesse de santé.",
  keyMessages: ["Message un"],
  productIsSent: true,
  creatorKeepsProduct: true,
  shippingCostsBorneBy: "brand",
  deliverables: [
    { networkCode: "instagram", formatCode: "instagram_reel", quantity: 2 },
  ],
  networks: ["instagram"],
  usageRights: "media_buy",
  usageRightsDuration: "unlimited",
  usageRightsTerritoryScope: "worldwide",
  usageRightsTerritories: [],
  exclusivity: "le_1m",
  contentReviewDelay: "5bd",
  audienceCountries: ["FR"],
  audienceLanguages: ["fr"],
  audienceTopics: ["beauty"],
  audienceBands: ["micro"],
  audienceAgeBands: ["18_24"],
  audienceGender: "mixed",
  remunerationKind: "cash",
  creatorsWanted: 3,
  applicationsCloseOn: "2026-11-25",
  contentDueOn: "2026-12-05",
  startsOn: "2026-12-12",
  endsOn: "2027-01-09",
  requestedItems: ["availability"],
  photos: [{ id: PHOTO, position: 1 }],
};

const BRAND: CampaignBrandView = {
  companyName: "Maison Aurore",
  tagline: null,
  hasLogo: true,
  primarySector: "beauty_personal_care",
  secondarySectors: [],
  companySize: null,
  country: "FR",
  targetMarkets: [],
  workingLanguages: [],
  presentation: "Une maison de soins.",
  topics: [],
  networks: [],
  formats: [],
  audienceCountries: [],
  usageRights: [],
  exclusivityBand: null,
  collaborationRhythm: null,
  offersNonMonetary: null,
  contactRole: null,
  badge: null,
  firstPublishedYear: null,
};

const ANSWER = {
  kind: "answer" as const,
  campaignId: CAMPAIGN,
  campaign: VIEW,
  brand: BRAND,
  logo: PICTURE,
  photos: [{ id: PHOTO, image: PICTURE }],
};

describe("the creator view of a campaign, from its record (E17-Q03; modele-secu.md S4)", () => {
  it("E17.1-CA04: the record answers with the view it was served, the logo and the photos it holds, nothing else", () => {
    const view = { campaign: VIEW, brand: BRAND };
    expect(
      campaignViewAnswerFrom(CAMPAIGN, view, PICTURE, () => PICTURE),
    ).toEqual(ANSWER);
    expect(
      campaignViewAnswerFrom(CAMPAIGN, view, PICTURE, () => null)?.photos,
    ).toEqual([]);
    expect(
      campaignViewAnswerFrom(
        CAMPAIGN,
        { campaign: VIEW, brand: null },
        PICTURE,
        () => null,
      )?.logo,
    ).toBeNull();
    expect(
      campaignViewAnswerFrom(CAMPAIGN, null, PICTURE, () => PICTURE),
    ).toBeNull();
  });

  it("accepts an answer for its own campaign only, with these keys only, its view and its pictures checked", () => {
    expect(campaignViewAnswerOf(ANSWER, CAMPAIGN)).toEqual(ANSWER);
    expect(campaignViewAnswerOf(ANSWER, OTHER)).toBeNull();
    for (const refused of [
      { ...ANSWER, internalReference: "REF-12" },
      { ...ANSWER, reasonCode: "other" },
      { ...ANSWER, campaign: { ...VIEW, internalReference: "REF-12" } },
      { ...ANSWER, campaign: { ...VIEW, budgetBandLabelKey: "price_band.x" } },
      { ...ANSWER, brand: { ...BRAND, contactEmail: "a@b.test" } },
      { ...ANSWER, photos: [{ id: OTHER, image: PICTURE }] },
      { ...ANSWER, photos: [{ id: PHOTO, image: "data:image/png" }] },
      { ...ANSWER, logo: new Blob(["x"], { type: "text/html" }) },
      { ...ANSWER, kind: "request" },
      null,
    ]) {
      expect(campaignViewAnswerOf(refused, CAMPAIGN)).toBeNull();
    }
  });

  it("is a sort of its own: the tab of a campaign hears its record alone", async () => {
    const stopPublic = servePublicPage(CAMPAIGN, () => ({
      kind: "answer",
      accountId: CAMPAIGN,
      preview: BRAND,
      logo: null,
    }));
    const stop = serveCampaignView(CAMPAIGN, () => ({
      ...ANSWER,
      photos: [],
    }));
    const heard: string[] = [];
    await new Promise<void>((resolve) => {
      requestCampaignView(CAMPAIGN, (answer) => {
        heard.push(Object.keys(answer).sort().join());
        resolve();
      });
    });
    expect(heard).toEqual(["brand,campaign,campaignId,kind,logo,photos"]);
    stop();
    stopPublic();
  });

  it("draws the campaign in the order of the reading of apps/web, without any figure of money", () => {
    const page = creatorCampaignViewOf(VIEW, BRAND, "2026-11-20");
    expect(page.title).toBe("Gamme de soins");
    expect(page.notices).toEqual(["usageRights", "disclosure"]);
    expect(page.essentials.map((cell) => cell.id)).toEqual([
      "applications",
      "publication",
      "work",
      "counterpart",
    ]);
    expect(page.essentials[0]).toMatchObject({
      value: "Jusqu’au 25/11/2026",
      sub: "5 jours",
    });
    expect(page.essentials[2]?.value).toBe("Instagram : 2 Reel Instagram");
    expect(page.essentials[3]).toMatchObject({
      value: "Rémunération en numéraire",
      sub: "À négocier avec votre commercial.",
    });
    expect(page.about.map((row) => row.key)).toEqual([
      "campaignType",
      "publicSummary",
      "productDescription",
      "productSector",
    ]);
    expect(page.expected.map((group) => group.key)).toEqual([
      "keyMessages",
      "restrictions",
      "requestedItems",
    ]);
    expect(page.expected[1]?.items).toEqual([
      "Pas de comparaison.",
      "Pas de promesse de santé.",
    ]);
    expect(page.conditions.map((row) => row.key)).toEqual([
      "usageRights",
      "exclusivity",
      "productIsSent",
      "audienceLanguages",
    ]);
    expect(page.who.map((row) => row.key)).toEqual([
      "audienceCountries",
      "audienceTopics",
      "audienceBands",
      "audienceAgeBands",
      "audienceGender",
      "creatorsWanted",
    ]);
    expect(page.brand?.name).toBe("Maison Aurore");
    expect(JSON.stringify(page)).not.toMatch(/€|EUR|commission|%\)? net/);
    expect(
      creatorCampaignViewOf(VIEW, null, "2026-11-30").essentials[0]?.value,
    ).toBe("Candidatures closes depuis le 25/11/2026");
  });

  it("uses the words a creator reads in apps/web", () => {
    const web = JSON.parse(
      readFileSync(
        new URL("../../web/src/locales/fr/campaign.json", import.meta.url),
        "utf8",
      ),
    ) as {
      usageRights: { warning: string };
      disclosure: { notice: string };
      budget: { negotiate: string };
      remuneration: Record<string, string>;
      usage_right: Record<string, string>;
      usage_duration: Record<string, string>;
      usage_territory: Record<string, string>;
      requested_item: Record<string, string>;
      audience_gender: Record<string, string>;
      campaign_type: Record<string, string>;
      review_delay: Record<string, string>;
      preview: { rows: Record<string, string>; brandTitle: string };
      record: Record<string, string> & {
        work: { title: string };
        brief: { title: string };
        expected: { title: string };
        conditions: { title: string };
      };
      form: { steps: Record<string, { title: string }> };
    };
    // the backoffice writes the typographic apostrophe
    const straight = (value: unknown) =>
      JSON.parse(JSON.stringify(value).replaceAll("’", "'")) as unknown;
    const held = <T extends Record<string, string>>(
      mine: T,
      theirs: Record<string, string>,
    ) =>
      expect(straight(mine)).toEqual(
        straight(
          Object.fromEntries(
            Object.keys(mine).map((key) => [key, theirs[key]]),
          ),
        ),
      );
    held(t.rows, web.preview.rows);
    held(t.natures, web.remuneration);
    held(t.usageRights, web.usage_right);
    held(t.usageDurations, web.usage_duration);
    held(t.territories, web.usage_territory);
    held(messages.campaignRecord.words.requestedItems, web.requested_item);
    held(messages.campaignRecord.words.genders, web.audience_gender);
    held(messages.campaignRecord.campaignTypes, web.campaign_type);
    held(messages.campaignReview.reviewDelays, web.review_delay);
    held(t.notices, {
      usageRights: web.usageRights.warning,
      disclosure: web.disclosure.notice,
    });
    held(
      {
        negotiate: t.negotiate,
        essentials: t.essentials,
        applications: t.applications,
        publication: t.publication,
        workTitle: t.workTitle,
        counterpart: t.counterpart,
        about: t.about,
        brief: t.brief,
        expected: t.expected,
        conditions: t.conditions,
        who: t.who,
        brandSection: t.brandSection,
      },
      {
        negotiate: web.budget.negotiate,
        essentials: web.record.essentials ?? "",
        applications: web.record.applications ?? "",
        publication: web.record.publication ?? "",
        workTitle: web.record.work.title,
        counterpart: web.record.counterpart ?? "",
        about: web.record.campaign ?? "",
        brief: web.record.brief.title,
        expected: web.record.expected.title,
        conditions: web.record.conditions.title,
        who: web.form.steps["3"]?.title ?? "",
        brandSection: web.preview.brandTitle,
      },
    );
  });
});
