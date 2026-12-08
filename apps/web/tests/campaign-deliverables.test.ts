// The deliverables of step 2 of the wizard of a campaign (docs/mvp/09 RG34 to RG37; jalons/rug, commit 03, E07.2-T01,
// RUG-T3; modele-po.md E07-Q6): the memory of the page, the lines the API takes made of it, the groups to draw, and the
// picker of formats in its `quantity` mode. A format of a network unticked is never sent and comes back with its
// network; a UGC format goes with any network; the bounds are the domain's. Pure functions and server rendering, no
// browser: the e2e of the screen (e2e/brand-campaign.spec.ts) look at the page.
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
  deliverableGroupsOf,
  deliverableLinesOf,
  deliverablesMemoryOf,
  quantityOf,
  UGC_GROUP_ID,
  withQuantity,
  withTicked,
} from "@/components/campaign/campaign-deliverables";
import { CAMPAIGN_DELIVERABLE_QUANTITY_MAX } from "@/components/campaign/campaign-domain";
import { DeliverablesPicker } from "@/components/member/ui/DeliverablesPicker";

const NETWORKS = ["instagram", "tiktok", "youtube"];
const FORMATS = [
  { code: "instagram_reel", networkCode: "instagram" },
  { code: "instagram_story", networkCode: "instagram" },
  { code: "tiktok_video", networkCode: "tiktok" },
  { code: "youtube_short", networkCode: "youtube" },
  { code: "ugc_video", networkCode: null },
  { code: "ugc_photo", networkCode: null },
];

const STORED = [
  { networkCode: "instagram", formatCode: "instagram_reel", quantity: 2 },
  { networkCode: "tiktok", formatCode: "tiktok_video", quantity: 1 },
];

const empty = deliverablesMemoryOf([], FORMATS);

describe("the memory of the deliverables", () => {
  it("starts from what the API stores: the networks of the lines ticked, their quantities, nothing else", () => {
    const memory = deliverablesMemoryOf(STORED, FORMATS);
    expect(memory.ticked).toEqual(["instagram", "tiktok"]);
    expect(quantityOf(memory, "instagram", "instagram_reel")).toBe(2);
    expect(quantityOf(memory, "tiktok", "tiktok_video")).toBe(1);
    expect(quantityOf(memory, "instagram", "instagram_story")).toBe(0);
    expect(empty.ticked).toEqual([]);
  });

  it("gives the lines of a campaign back as they were stored, nothing written without a gesture (E07-Q6)", () => {
    const memory = deliverablesMemoryOf(STORED, FORMATS);
    expect(deliverableLinesOf(memory, NETWORKS, FORMATS)).toEqual(STORED);
  });

  it("ignores a stored line whose format the API no longer serves", () => {
    const memory = deliverablesMemoryOf(
      [
        ...STORED,
        { networkCode: "instagram", formatCode: "gone", quantity: 1 },
      ],
      FORMATS,
    );
    expect(deliverableLinesOf(memory, NETWORKS, FORMATS)).toEqual(STORED);
  });
});

describe("the lines the API takes", () => {
  it("sends the formats of the networks ticked whose quantity is above zero, in the order of the networks then of the formats", () => {
    let memory = withTicked(empty, ["tiktok", "instagram"]);
    memory = withQuantity(memory, "tiktok", "tiktok_video", 3, NETWORKS);
    memory = withQuantity(memory, "instagram", "instagram_story", 1, NETWORKS);
    memory = withQuantity(memory, "instagram", "instagram_reel", 2, NETWORKS);
    expect(deliverableLinesOf(memory, NETWORKS, FORMATS)).toEqual([
      { networkCode: "instagram", formatCode: "instagram_reel", quantity: 2 },
      { networkCode: "instagram", formatCode: "instagram_story", quantity: 1 },
      { networkCode: "tiktok", formatCode: "tiktok_video", quantity: 3 },
    ]);
  });

  it("sends nothing of a network unticked, keeps its quantity, and sends it again once the network is ticked (RUG-T3)", () => {
    const ticked = deliverablesMemoryOf(STORED, FORMATS);
    const unticked = withTicked(ticked, ["instagram"]);
    expect(deliverableLinesOf(unticked, NETWORKS, FORMATS)).toEqual([
      STORED[0],
    ]);
    expect(quantityOf(unticked, "tiktok", "tiktok_video")).toBe(1);
    const again = withTicked(unticked, ["instagram", "tiktok"]);
    expect(deliverableLinesOf(again, NETWORKS, FORMATS)).toEqual(STORED);
  });

  it("sends no line for a quantity of zero, and bounds a quantity to the domain's 0 to 20", () => {
    let memory = withTicked(empty, ["instagram"]);
    memory = withQuantity(memory, "instagram", "instagram_reel", 0, NETWORKS);
    expect(deliverableLinesOf(memory, NETWORKS, FORMATS)).toEqual([]);
    memory = withQuantity(memory, "instagram", "instagram_reel", 99, NETWORKS);
    expect(quantityOf(memory, "instagram", "instagram_reel")).toBe(
      CAMPAIGN_DELIVERABLE_QUANTITY_MAX,
    );
    memory = withQuantity(memory, "instagram", "instagram_reel", -4, NETWORKS);
    expect(quantityOf(memory, "instagram", "instagram_reel")).toBe(0);
  });

  it("gives a UGC format the network it had while that one stays ticked, else the first one ticked (RG36)", () => {
    let memory = withTicked(empty, ["instagram", "tiktok"]);
    memory = withQuantity(memory, UGC_GROUP_ID, "ugc_video", 1, NETWORKS);
    expect(deliverableLinesOf(memory, NETWORKS, FORMATS)).toEqual([
      { networkCode: "instagram", formatCode: "ugc_video", quantity: 1 },
    ]);
    // the network of the line unticked: the line goes to the first one still ticked
    memory = withTicked(memory, ["tiktok"]);
    expect(deliverableLinesOf(memory, NETWORKS, FORMATS)).toEqual([
      { networkCode: "tiktok", formatCode: "ugc_video", quantity: 1 },
    ]);
    // back on the first network: it takes its line again
    memory = withTicked(memory, ["tiktok", "instagram"]);
    expect(deliverableLinesOf(memory, NETWORKS, FORMATS)[0]?.networkCode).toBe(
      "instagram",
    );
  });

  it("keeps the line of a UGC format stored on a network, whatever is ticked, until a gesture changes it", () => {
    const memory = deliverablesMemoryOf(
      [{ networkCode: "youtube", formatCode: "ugc_photo", quantity: 2 }],
      FORMATS,
    );
    expect(memory.ticked).toEqual(["youtube"]);
    expect(deliverableLinesOf(memory, NETWORKS, FORMATS)).toEqual([
      { networkCode: "youtube", formatCode: "ugc_photo", quantity: 2 },
    ]);
    const none = withTicked(memory, []);
    expect(deliverableLinesOf(none, NETWORKS, FORMATS)).toEqual([
      { networkCode: "youtube", formatCode: "ugc_photo", quantity: 2 },
    ]);
  });
});

describe("the groups to draw (E07-Q6)", () => {
  it("draws no group while no network is ticked and no UGC format has a quantity", () => {
    expect(deliverableGroupsOf(empty, NETWORKS, FORMATS)).toEqual([]);
  });

  it("draws a group per network ticked, in the order of the API, then the UGC group last", () => {
    const memory = withTicked(empty, ["tiktok", "instagram"]);
    expect(deliverableGroupsOf(memory, NETWORKS, FORMATS)).toEqual([
      { id: "instagram", formats: ["instagram_reel", "instagram_story"] },
      { id: "tiktok", formats: ["tiktok_video"] },
      { id: UGC_GROUP_ID, formats: ["ugc_video", "ugc_photo"] },
    ]);
  });

  it("keeps the UGC group once a UGC format is chosen, whatever is ticked, and hides the group of a network unticked", () => {
    let memory = withTicked(empty, ["instagram"]);
    memory = withQuantity(memory, UGC_GROUP_ID, "ugc_photo", 1, NETWORKS);
    memory = withTicked(memory, []);
    expect(deliverableGroupsOf(memory, NETWORKS, FORMATS)).toEqual([
      { id: UGC_GROUP_ID, formats: ["ugc_video", "ugc_photo"] },
    ]);
  });

  it("draws no group for a network that has no format", () => {
    const memory = withTicked(empty, ["youtube"]);
    expect(
      deliverableGroupsOf(memory, NETWORKS, [
        { code: "ugc_video", networkCode: null },
      ]).map((group) => group.id),
    ).toEqual([UGC_GROUP_ID]);
  });
});

describe("the picker of formats in quantity mode (C46, E07.2-CA02)", () => {
  const picker = (quantities: number[], max?: number) =>
    renderToStaticMarkup(
      createElement(DeliverablesPicker, {
        id: "campaign-deliverables-formats",
        label: "Format",
        mode: "quantity",
        networks: [
          {
            id: "instagram",
            name: "Instagram",
            formats: [
              {
                code: "instagram_reel",
                label: "Reel",
                quantity: quantities[0],
              },
              {
                code: "instagram_story",
                label: "Story",
                quantity: quantities[1],
              },
            ],
          },
        ],
        max,
        maxQuantity: CAMPAIGN_DELIVERABLE_QUANTITY_MAX,
        limitReachedText: "Maximum reached",
        emptyText: "Tick a network first.",
        lessLabel: (format: string) => `Fewer ${format}`,
        moreLabel: (format: string) => `More ${format}`,
        onChange: () => undefined,
      }),
    );

  it("draws a row per format with its two named buttons and the quantity as a live output, zero first", () => {
    const markup = picker([2, 0]);
    expect(markup).toContain(">Instagram</legend>");
    expect(markup).toContain('aria-label="Fewer Reel"');
    expect(markup).toContain('aria-label="More Reel"');
    expect(markup).toContain('aria-label="More Story"');
    expect(markup.match(/<output/g)).toHaveLength(2);
    expect(markup).toMatch(/<output[^>]*id="campaign-deliverables-formats"/);
    expect(markup).toMatch(/text-text-tertiary[^>]*>0<\/output>/);
    expect(markup).not.toContain('type="checkbox"');
  });

  it("marks a button unavailable at its bounds without disabling it: nothing under 0, nothing over 20", () => {
    const atZero = picker([0, 1]);
    expect(atZero).toMatch(/aria-disabled="true"[^>]*aria-label="Fewer Reel"/);
    expect(atZero).not.toMatch(/aria-disabled="true"[^>]*aria-label="More/);
    const atMax = picker([CAMPAIGN_DELIVERABLE_QUANTITY_MAX, 1]);
    expect(atMax).toMatch(/aria-disabled="true"[^>]*aria-label="More Reel"/);
    expect(atMax).not.toContain('disabled=""');
  });

  it("stops a format at zero from going over the cap of lines, says so, and leaves the others alone", () => {
    const capped = picker([1, 0], 1);
    expect(capped).toContain("Maximum reached");
    expect(capped).toMatch(/aria-disabled="true"[^>]*aria-label="More Story"/);
    expect(capped).not.toMatch(
      /aria-disabled="true"[^>]*aria-label="More Reel"/,
    );
  });

  it("writes one sentence without any group, which takes the id so that a missing field can be focused", () => {
    const markup = renderToStaticMarkup(
      createElement(DeliverablesPicker, {
        id: "campaign-deliverables-formats",
        label: "Format",
        mode: "quantity",
        networks: [],
        maxQuantity: CAMPAIGN_DELIVERABLE_QUANTITY_MAX,
        emptyText: "Tick a network first.",
        lessLabel: (format: string) => format,
        moreLabel: (format: string) => format,
        onChange: () => undefined,
      }),
    );
    expect(markup).toMatch(
      /<p id="campaign-deliverables-formats" tabindex="-1"[^>]*>Tick a network first\.<\/p>/,
    );
  });
});
