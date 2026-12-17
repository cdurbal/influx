// E05b.2 (RUJ-05b): what the decision screen hands to the tab of the submitted version, what the tab accepts of
// it, and the lines of the page: E05b.2-T02 (the website marked internal, no contact) and the channel of
// modele-secu.md §5 (its own entry alone, never a contact nor the review token).
import type { OpenEntryResponse } from "@influx/contracts/backoffice-queues";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  previewAnswerOf,
  submittedDomainOf,
  submittedPageOf,
  submittedVersionHref,
} from "../src/components/brand-submitted-view";
import { messages } from "../src/messages/fr";
import {
  brandPreviewAnswerOf,
  publicPageAnswerOf,
  requestBrandPreview,
  requestPublicPage,
  serveBrandPreview,
  servePublicPage,
  type BrandPreviewAnswer,
  type PublicPageAnswer,
} from "../src/lib/preview-channel";

const t = messages.queueReview.preview;
const ENTRY = "00000000-0000-4000-8000-000000000001";
const OTHER = "00000000-0000-4000-8000-000000000002";

const PREVIEW: OpenEntryResponse["creatorPreview"] = {
  companyName: "Terre & Thé",
  tagline: " ",
  hasLogo: true,
  primarySector: "sports_leisure",
  secondarySectors: [],
  companySize: "11_50",
  country: "BE",
  targetMarkets: ["FR"],
  workingLanguages: ["fr"],
  presentation: "Des infusions de Belgique.",
  topics: ["fashion"],
  networks: ["instagram"],
  formats: ["instagram_reel"],
  audienceCountries: ["FR"],
  usageRights: ["organic_repost", "media_buy"],
  exclusivityBand: "none",
  collaborationRhythm: "one_off",
  offersNonMonetary: false,
  contactRole: "marketing",
  badge: { since: "2026-03-12T00:00:00.000Z" },
  firstPublishedYear: 2025,
};

function viewOf(
  revisions: OpenEntryResponse["revisions"] = [],
): OpenEntryResponse {
  return {
    asOf: "2026-11-22T09:41:00.000Z",
    reviewToken: "a".repeat(64),
    entry: { id: ENTRY },
    profile: {
      websiteDomain: "live.example",
      contact: { firstName: "Inès", email: "ines@brand.example" },
    },
    revisions,
    creatorPreview: PREVIEW,
  } as unknown as OpenEntryResponse;
}

const logo = new Blob(["x"], { type: "image/webp" });

describe("the submitted version of a brand page (E05b.2, E05b.2-T02)", () => {
  it("E05b.2-CA05: answers with the preview, the submitted domain and the logo, never a contact nor the token", () => {
    const answer = previewAnswerOf(viewOf(), logo);
    expect(Object.keys(answer).sort()).toEqual([
      "asOf",
      "entryId",
      "kind",
      "logo",
      "preview",
      "websiteDomain",
    ]);
    expect(JSON.stringify(answer)).not.toMatch(/ines@|Inès|aaaaaaaa/);
    expect(answer.websiteDomain).toBe("live.example");
    expect(answer.logo).toBe(logo);
    const revised = viewOf([
      {
        id: OTHER,
        fieldCode: "advertiser.website_domain",
        submittedAt: "2026-11-22T00:00:00.000Z",
        validated: { kind: "text", text: "live.example" },
        proposed: { kind: "text", text: "proposed.example" },
      },
    ]);
    expect(submittedDomainOf(revised)).toBe("proposed.example");
    expect(submittedVersionHref(ENTRY)).toBe(
      `/files/profils-marque/${ENTRY}?version=soumise`,
    );
  });

  it("accepts an answer for its own entry only, with these keys only", () => {
    const answer = previewAnswerOf(viewOf(), null);
    expect(brandPreviewAnswerOf(answer, ENTRY)).toEqual(answer);
    expect(brandPreviewAnswerOf(answer, OTHER)).toBeNull();
    for (const refused of [
      { ...answer, contact: { email: "ines@brand.example" } },
      { ...answer, reviewToken: "a".repeat(64) },
      { ...answer, preview: { ...PREVIEW, website: "live.example" } },
      { ...answer, logo: new Blob(["x"], { type: "text/html" }) },
      { ...answer, kind: "request" },
      null,
    ]) {
      expect(brandPreviewAnswerOf(refused, ENTRY)).toBeNull();
    }
  });

  it("is heard by the tab of the same entry, not by the tab of another", async () => {
    const stop = serveBrandPreview(ENTRY, () =>
      previewAnswerOf(viewOf(), null),
    );
    const heard: BrandPreviewAnswer[] = [];
    const closeOther = requestBrandPreview(OTHER, (a) => heard.push(a));
    await new Promise<void>((resolve) => {
      requestBrandPreview(ENTRY, (a) => {
        heard.push(a);
        resolve();
      });
    });
    expect(heard.map((a) => a.entryId)).toEqual([ENTRY]);
    closeOther();
    stop();
  });

  it("E05b.2-CA02: writes the page of a creator, the website marked internal and alone to be", () => {
    const page = submittedPageOf(PREVIEW, "live.example");
    expect(page.meta).toBe("Sport et loisirs · Belgique");
    expect(
      submittedPageOf({ ...PREVIEW, topics: ["wellness"] }, null).looking[0]
        ?.items,
    ).toEqual(["Bien-être et santé"]);
    expect(page.tagline).toBeNull();
    expect(page.glance.map((cell) => cell.value)).toEqual([
      "12/03/2026",
      "11–50",
      "2025",
    ]);
    expect(page.looking.map((group) => group.items)).toEqual([
      ["Mode"],
      ["Instagram", "Reel Instagram"],
      ["France"],
      ["Français"],
    ]);
    expect(page.work.map((line) => [line.key, line.value])).toEqual([
      ["collaborationRhythm", "Collaboration ponctuelle"],
      ["usageRights", "Repost organique et Achat média"],
      ["exclusivity", "Aucune exclusivité"],
      ["nonMonetary", t.no],
      ["website", "live.example"],
    ]);
    expect(page.work.filter((line) => line.internal).map((l) => l.key)).toEqual(
      ["website"],
    );
    expect(JSON.stringify(page)).not.toMatch(/marketing|Marketing|@/);
    expect(submittedPageOf(PREVIEW, null).work.map((l) => l.key)).not.toContain(
      "website",
    );
  });

  it("uses the words a creator reads, those of the brand page", () => {
    const web = JSON.parse(
      readFileSync(
        new URL("../../web/src/locales/fr/brand-profile.json", import.meta.url),
        "utf8",
      ),
    ) as {
      reference: Record<string, Record<string, string>>;
      rhythm: Record<string, string>;
      exclusivity: Record<string, string>;
    };
    const straight = (table: Readonly<Record<string, string>>) =>
      Object.fromEntries(
        Object.entries(table).map(([key, value]) => [
          key,
          value.replaceAll("’", "'"),
        ]),
      );
    const own = messages.identifiedSearch;
    for (const [group, table] of [
      ["sector", { ...own.sectors, ...t.sectors }],
      ["topic", { ...own.topics, ...t.topics }],
      ["format", { ...own.formats, ...t.formats }],
      ["network", messages.verificationQueue.networks],
      ["usage_right", t.usageRights],
    ] as const) {
      expect(straight(table), group).toMatchObject(
        web.reference[group] as Record<string, string>,
      );
    }
    expect(straight(t.rhythms)).toEqual(web.rhythm);
    expect(straight(t.exclusivities)).toEqual(web.exclusivity);
  });
});

describe("the public page of a brand, from its record (RUK-01; jalons/ruk/modele-secu.md S4)", () => {
  const ANSWER: PublicPageAnswer = {
    kind: "answer",
    accountId: ENTRY,
    preview: PREVIEW,
    logo: null,
  };

  it("accepts an answer for its own account only, with these keys only, its view checked", () => {
    expect(publicPageAnswerOf(ANSWER, ENTRY)).toEqual(ANSWER);
    expect(publicPageAnswerOf(ANSWER, OTHER)).toBeNull();
    for (const refused of [
      { ...ANSWER, contact: { email: "ines@brand.example" } },
      { ...ANSWER, websiteDomain: "live.example" },
      { ...ANSWER, preview: { ...PREVIEW, website: "live.example" } },
      { ...ANSWER, logo: new Blob(["x"], { type: "text/html" }) },
      previewAnswerOf(viewOf(), null),
      null,
    ]) {
      expect(publicPageAnswerOf(refused, ENTRY)).toBeNull();
    }
  });

  it("is a sort of its own: the submitted version is never heard by its tab", async () => {
    const stopSubmitted = serveBrandPreview(ENTRY, () =>
      previewAnswerOf(viewOf(), null),
    );
    const stopPublic = servePublicPage(ENTRY, () => ANSWER);
    const heard: string[] = [];
    await new Promise<void>((resolve) => {
      requestPublicPage(ENTRY, (a) => {
        heard.push(Object.keys(a).sort().join());
        resolve();
      });
    });
    expect(heard).toEqual(["accountId,kind,logo,preview"]);
    stopPublic();
    stopSubmitted();
  });
});
