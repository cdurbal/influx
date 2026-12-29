// L4K-T3 (docs/mvp/09 RG7, CA6, CA7, Q12; jalons/l4k modele §2, §6; L4K-03): the two regimes of a campaign already
// published, told before the sending and after it. Pure functions of campaign-regime.ts, no browser: which states are
// corrected this way, which fields take effect at once (read from the contracts), what a save was served as, what a
// refused save means and that every sentence exists in French and in English, none with an amount.
import {
  CAMPAIGN_BODY_KEY_OF_FIELD_CODE,
  CAMPAIGN_IMMEDIATE_FIELD_CODES,
  CAMPAIGN_STATUSES,
} from "@influx/contracts/campaign";
import { describe, expect, it } from "vitest";
import {
  afterSavedRegime,
  IMMEDIATE_BODY_KEYS,
  isLiveStatus,
  LIVE_REFUSAL_KEYS,
  LIVE_REFUSALS,
  liveRefusalOf,
  regimeOfKey,
  servedKeyOf,
  servedRegimeOf,
} from "@/components/campaign/campaign-regime";
import { isEditable, isWritable } from "@/components/campaign/campaign-view";
import en from "@/locales/en/campaign.json";
import fr from "@/locales/fr/campaign.json";

describe("L4K-T3: the regime announced before the sending (09 RG7)", () => {
  it("writes a published or paused campaign under the two regimes, and no other state", () => {
    for (const status of CAMPAIGN_STATUSES) {
      expect(isLiveStatus(status), status).toBe(
        status === "published" || status === "paused",
      );
    }
    expect(isWritable("published")).toBe(true);
    expect(isWritable("paused")).toBe(true);
    expect(isWritable("closed")).toBe(false);
    // the photos stay a draft's: a live campaign is not editable the way a draft is
    expect(isEditable("published")).toBe(false);
  });

  it("takes the immediate fields from the contracts, never from a copy, and any other key for a revalidation", () => {
    expect(IMMEDIATE_BODY_KEYS.size).toBe(
      CAMPAIGN_IMMEDIATE_FIELD_CODES.length,
    );
    for (const code of CAMPAIGN_IMMEDIATE_FIELD_CODES) {
      expect(regimeOfKey(CAMPAIGN_BODY_KEY_OF_FIELD_CODE[code])).toBe(
        "immediate",
      );
    }
    expect(regimeOfKey("title")).toBe("revalidation");
    expect(regimeOfKey("brief")).toBe("revalidation");
  });
});

describe("L4K-T3: the served state after the sending, the published version staying (09 CA6)", () => {
  const waiting = {
    immediate: [] as string[],
    revalidation: ["title"],
    pendingRevision: ["title"],
  };

  it("reads what a save was served as from the answer of the API", () => {
    expect(servedRegimeOf(null)).toEqual({ kind: "none", pending: 0 });
    expect(servedRegimeOf(waiting)).toEqual({
      kind: "revalidation",
      pending: 1,
    });
    expect(
      servedRegimeOf({
        immediate: ["maxApplications"],
        revalidation: [],
        pendingRevision: [],
      }),
    ).toEqual({ kind: "immediate", pending: 0 });
    expect(
      servedRegimeOf({
        immediate: ["maxApplications"],
        revalidation: ["title"],
        pendingRevision: ["title"],
      }).kind,
    ).toBe("both");
  });

  it("keeps the fields waiting across the saves of a visit, as a set", () => {
    const next = afterSavedRegime(waiting, {
      immediate: ["maxApplications"],
      revalidation: ["brief"],
      pendingRevision: ["brief", "title"],
    });
    expect([...next.pendingRevision].sort()).toEqual(["brief", "title"]);
    expect(next.immediate).toEqual(["maxApplications"]);
    expect(afterSavedRegime(null, waiting).pendingRevision).toEqual(["title"]);
  });

  it("picks the sentence of the served state, and none before any save", () => {
    expect(servedKeyOf({ kind: "none", pending: 0 })).toBeNull();
    expect(servedKeyOf({ kind: "none", pending: 2 })).toBe("revalidation");
    expect(servedKeyOf({ kind: "immediate", pending: 0 })).toBe("immediate");
    expect(servedKeyOf({ kind: "immediate", pending: 1 })).toBe("both");
    expect(servedKeyOf({ kind: "revalidation", pending: 1 })).toBe(
      "revalidation",
    );
  });
});

describe("L4K-T3: what a refused save of a live campaign says", () => {
  it("names the four refusals of the routes, and only on a conflict", () => {
    for (const issue of LIVE_REFUSALS) {
      expect(liveRefusalOf({ code: "conflict", issues: [issue] }), issue).toBe(
        issue,
      );
      expect(
        liveRefusalOf({ code: "validation_failed", issues: [issue] }),
      ).toBe(null);
    }
    expect(liveRefusalOf({ code: "conflict", issues: ["something_new"] })).toBe(
      null,
    );
    expect(liveRefusalOf({ code: "conflict" })).toBeNull();
  });

  it.each([
    ["fr", fr],
    ["en", en],
  ] as const)(
    "has every sentence of the live regime in %s, none with an amount and none saying the campaign disappears",
    (_locale, messages) => {
      const live = messages.live as Record<string, unknown>;
      for (const key of Object.values(LIVE_REFUSAL_KEYS)) {
        expect((live.refused as Record<string, string>)[key], key).toBeTruthy();
      }
      for (const key of ["immediate", "revalidation", "both"]) {
        expect((live.served as Record<string, string>)[key], key).toBeTruthy();
      }
      const all = JSON.stringify([live, messages.sent, messages.brandRecord]);
      expect(all).not.toMatch(/[€$]|\d\s?%/);
      // the only mention of a disappearance is the denial of it
      const affirmed = all
        .replace(/ne disparaît pas/gi, "")
        .replace(/does not disappear/gi, "");
      expect(affirmed).not.toMatch(
        /invisible|disappear|not visible|disparaît|masquée|retirée/i,
      );
    },
  );
});
