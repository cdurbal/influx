// L4E-05 (docs/mvp/13 RG52 to RG60; 17b §3.2; archives/jalons/l4e/modele.md §6, §7): the pure parts of the proposal screen,
// without a browser. The selection is counted against the cap the base gives (never one of the screen), « Tout » acts on
// the page it is given and leaves the other pages alone, a pair that cannot be ticked is never added, the bar says why it
// is off, the reason is judged on its trimmed length, the request is the closed body of the contract, and the report names
// each creator left out with the words of the API. No amount, no tariff, no rate (D48, D78).
import {
  createProposalRequestSchema,
  createProposalResponseSchema,
  proposalContextResponseSchema,
  PROPOSAL_BATCH_CAP_ISSUE,
} from "@influx/contracts/backoffice-proposals";
import { describe, expect, it } from "vitest";
import {
  barOf,
  barWhileUnread,
  canSend,
  ceilingsWords,
  introductionHref,
  isBatchCap,
  notPublishedWords,
  pageBoxState,
  foldedNames,
  dayCapWarning,
  focusAfterRemoval,
  replayableKept,
  sendOutlook,
  reasonCounterView,
  reasonCounterWords,
  reasonMissingWords,
  reasonProblemOf,
  removedFromSelection,
  reportOf,
  requestOf,
  sendFailureWords,
  toggledSelection,
  withoutPage,
  withPage,
  type Pickable,
  type Picked,
} from "../src/components/proposal-view";
import { messages } from "../src/messages/fr";

const p = messages.identifiedSearch.proposal;
const CAMPAIGN = "7f1c3c1e-2d0b-4a52-9c5e-0d3b8f7a1b22";
const ids = [
  "11111111-1111-4111-8111-111111111111",
  "22222222-2222-4222-8222-222222222222",
  "33333333-3333-4333-8333-333333333333",
];
const GOOD_REASON = "Le profil colle au brief de la campagne.";

function contextOf(
  overrides: {
    disabledReason?:
      "campaign_not_published" | "brand_held" | "daily_cap_reached" | null;
    status?: string;
    perBatch?: number;
    remainingToday?: number;
    title?: string;
  } = {},
) {
  return proposalContextResponseSchema.parse({
    campaign: {
      id: CAMPAIGN,
      title: overrides.title ?? "Lancement été",
      reference: "CMP-0001",
      status: overrides.status ?? "published",
      brand: "Maison Soleil",
    },
    disabledReason: overrides.disabledReason ?? null,
    caps: {
      perBatch: overrides.perBatch ?? 20,
      perDay: 50,
      remainingToday: overrides.remainingToday ?? 30,
    },
  });
}

function pickable(at: number, selectable = true): Pickable {
  return {
    accountId: ids[at] ?? "",
    alias: `Créateur-${at}`,
    selectable,
  };
}

describe("L4E-05: the selection", () => {
  it("ticks and unticks one box, and stops at the cap the base gave", () => {
    const one = toggledSelection([], pickable(0), 2);
    expect(one.map((picked) => picked.accountId)).toEqual([ids[0]]);
    const two = toggledSelection(one, pickable(1), 2);
    expect(two).toHaveLength(2);
    expect(toggledSelection(two, pickable(2), 2)).toHaveLength(2);
    expect(
      toggledSelection(two, pickable(1), 2).map((x) => x.accountId),
    ).toEqual([ids[0]]);
  });

  it("keeps only the alias and the id of a pick (never the real name)", () => {
    const [picked] = toggledSelection([], pickable(0), 5);
    expect(Object.keys(picked ?? {}).sort()).toEqual(["accountId", "alias"]);
  });

  it("selects the page up to the cap, says it cut, and never adds a pair that cannot be ticked", () => {
    const page = [pickable(0), pickable(1, false), pickable(2)];
    const all = withPage([], page, 5);
    expect(all.selection.map((x) => x.accountId)).toEqual([ids[0], ids[2]]);
    expect(all.cut).toBe(false);
    const cut = withPage([], page, 1);
    expect(cut.selection).toHaveLength(1);
    expect(cut.cut).toBe(true);
  });

  it("takes a page away without touching the creators picked on the others", () => {
    const other: Picked = { accountId: "other", alias: "Autre" };
    const kept = withoutPage(
      [other, ...withPage([], [pickable(0)], 5).selection],
      [pickable(0)],
    );
    expect(kept).toEqual([other]);
  });

  it("states the box of the page: nothing to tick, none, some, all", () => {
    const page = [pickable(0), pickable(1), pickable(2, false)];
    expect(pageBoxState([], [pickable(2, false)])).toBe("nothing");
    expect(pageBoxState([], page)).toBe("none");
    expect(
      pageBoxState(toggledSelection([], page[0] as Pickable, 5), page),
    ).toBe("some");
    expect(pageBoxState(withPage([], page, 5).selection, page)).toBe("all");
  });

  it("removes one creator from the selection", () => {
    const selection = withPage([], [pickable(0), pickable(1)], 5).selection;
    expect(removedFromSelection(selection, ids[0] ?? "")).toHaveLength(1);
  });
});

describe("L4E-05: the bar", () => {
  it("names the campaign and the count, off until one creator is ticked", () => {
    const empty = barOf(contextOf(), []);
    expect(empty.countWords).toBe(p.bar.none);
    expect(empty.offReason).toBe(p.bar.selectOne);
    expect(empty.launchLabel).toBe(
      "Proposer à la campagne « Lancement été » (0)",
    );
    const some = barOf(
      contextOf(),
      withPage([], [pickable(0), pickable(1)], 5).selection,
    );
    expect(some.offReason).toBeNull();
    expect(some.launchLabel).toBe(
      "Proposer à la campagne « Lancement été » (2)",
    );
    expect(some.countWords).toBe("2 créateurs sélectionnés");
  });

  it("writes the reason of a closed gesture, in the words of its cause", () => {
    const selection = withPage([], [pickable(0)], 5).selection;
    expect(
      barOf(
        contextOf({
          disabledReason: "campaign_not_published",
          status: "draft",
        }),
        selection,
      ).offReason,
    ).toBe(p.bar.notPublished("en brouillon"));
    expect(
      barOf(contextOf({ disabledReason: "brand_held" }), selection).offReason,
    ).toBe(p.bar.brandHeld);
    expect(
      barOf(contextOf({ disabledReason: "daily_cap_reached" }), selection)
        .offReason,
    ).toBe(p.bar.dailyCap(50));
  });

  it("says the cap once it is reached, and names an untitled campaign", () => {
    const selection = withPage([], [pickable(0), pickable(1)], 5).selection;
    expect(barOf(contextOf({ perBatch: 2 }), selection).capWords).toBe(
      p.bar.capReached(2),
    );
    expect(barOf(contextOf({ perBatch: 3 }), selection).capWords).toBeNull();
    expect(barOf(contextOf({ title: " " }), []).launchLabel).toContain(
      p.bar.untitled,
    );
  });

  it("is off, with a written reason, while the context is read or when it could not be", () => {
    expect(barWhileUnread("Été", 2, "reading").offReason).toBe(p.bar.reading);
    expect(barWhileUnread("Été", 2, "failed").offReason).toBe(p.bar.readFailed);
    expect(barWhileUnread("Été", 2, "reading").launchLabel).toBe(
      "Proposer à la campagne « Été » (2)",
    );
  });

  it("words the ceilings from the base's numbers", () => {
    expect(
      ceilingsWords(contextOf({ perBatch: 20, remainingToday: 1 }), 3),
    ).toBe(p.panel.ceilings(20, 3, 1));
  });
});

describe("L4E-05: the reason and the request", () => {
  it("judges the trimmed length, 10 to 1 000 characters", () => {
    expect(reasonProblemOf("   court   ")).toBe("short");
    expect(reasonProblemOf(GOOD_REASON)).toBeNull();
    expect(reasonProblemOf("x".repeat(1001))).toBe("long");
    expect(reasonProblemOf("x".repeat(1000))).toBeNull();
    expect(reasonCounterWords("x".repeat(1001))).toBe(
      p.panel.reasonTooLong(1000, 1001),
    );
  });

  it("L4E-U1 writes what lacks to the minimum: six missing, one missing, none", () => {
    expect(reasonMissingWords("abcd")).toBe(p.panel.reasonMissing(10, 6));
    expect(reasonMissingWords("   123456789   ")).toBe(
      p.panel.reasonMissing(10, 1),
    );
    expect(reasonMissingWords(GOOD_REASON)).toBeNull();
    // in error only once a send was tried, or when too long; else the plain count
    expect(reasonCounterView("abcd", false).tone).toBe("muted");
    expect(reasonCounterView("abcd", true)).toEqual({
      tone: "error",
      words: p.panel.reasonMissing(10, 6),
    });
    expect(reasonCounterView("x".repeat(1001), false).tone).toBe("error");
  });

  it("L4E-U1 folds the names beyond the fifth, keeping the order", () => {
    const names = ["a", "b", "c", "d", "e", "f", "g"];
    expect(foldedNames(names)).toEqual({
      shown: ["a", "b", "c", "d", "e"],
      folded: ["f", "g"],
    });
    expect(foldedNames(names.slice(0, 5)).folded).toEqual([]);
    expect(foldedNames(names.slice(0, 3)).shown).toEqual(["a", "b", "c"]);
  });

  it("L4E-U1 words the label of the fold with the count of the others", () => {
    expect(p.panel.seeOthers(15)).toBe("Voir les 15 autres");
    expect(p.panel.seeOthers(1)).toBe("Voir l’autre");
  });

  it("can send with a reason in bounds, an own reason empty or in bounds, and one creator", () => {
    const selection = withPage([], [pickable(0)], 5).selection;
    expect(canSend(selection, GOOD_REASON, {})).toBe(true);
    expect(canSend([], GOOD_REASON, {})).toBe(false);
    expect(canSend(selection, "court", {})).toBe(false);
    expect(canSend(selection, GOOD_REASON, { [ids[0] ?? ""]: "court" })).toBe(
      false,
    );
    expect(canSend(selection, GOOD_REASON, { [ids[0] ?? ""]: "  " })).toBe(
      true,
    );
  });

  it("builds the closed body of the contract, with the own reasons of the creators still picked and written", () => {
    const selection = withPage([], [pickable(0), pickable(1)], 5).selection;
    const body = requestOf(CAMPAIGN, selection, `  ${GOOD_REASON}  `, {
      [ids[0] ?? ""]: "  Un motif propre au créateur.  ",
      [ids[1] ?? ""]: "   ",
      [ids[2] ?? ""]: "Un motif d'un créateur retiré.",
    });
    expect(createProposalRequestSchema.parse(body)).toEqual(body);
    expect(body.reason).toBe(GOOD_REASON);
    expect(body.creatorIds).toEqual([ids[0], ids[1]]);
    expect(body.personalReasons).toEqual({
      [ids[0] ?? ""]: "Un motif propre au créateur.",
    });
    expect(
      "personalReasons" in requestOf(CAMPAIGN, selection, GOOD_REASON, {}),
    ).toBe(false);
  });
});

describe("L4E-05: the report and the refusals", () => {
  const response = createProposalResponseSchema.parse({
    proposalBatchId: "44444444-4444-4444-8444-444444444444",
    created: [
      {
        introductionId: ids[0],
        reference: "MER-0001",
        alias: "Créateur-0",
      },
    ],
    failures: [
      {
        alias: "Créateur-1",
        cause: "profile_not_published",
        replayable: true,
        message: { fr: "Profil non publié.", en: "Profile not published." },
      },
    ],
  });

  it("names who left and who did not, with the API's words and its replay", () => {
    const report = reportOf(response);
    expect(report.title).toBe("1 proposition envoyée, 1 écartée");
    expect(report.sent).toEqual([
      { introductionId: ids[0], reference: "MER-0001", alias: "Créateur-0" },
    ]);
    expect(report.skipped).toEqual([
      { alias: "Créateur-1", words: "Profil non publié.", replayable: true },
    ]);
    expect(report.kept).toBe(p.report.kept(1));
  });

  it("says nothing was kept when everything left, and the record's address of a reference", () => {
    const report = reportOf({ ...response, failures: [] });
    expect(report.kept).toBeNull();
    expect(introductionHref(ids[0] ?? "")).toBe(
      `/files/mises-en-relation/${ids[0]}`,
    );
  });

  it("words a send that did not leave, and recognises the cap said after the commit", () => {
    expect(isBatchCap("validation_failed", [PROPOSAL_BATCH_CAP_ISSUE])).toBe(
      true,
    );
    expect(isBatchCap("validation_failed", ["reason"])).toBe(false);
    expect(
      sendFailureWords("validation_failed", [PROPOSAL_BATCH_CAP_ISSUE], 20),
    ).toBe(p.panel.failed.batchCap(20));
    expect(sendFailureWords("validation_failed", [], 20)).toBe(
      p.panel.failed.validation,
    );
    expect(sendFailureWords("conflict", ["brand_held"], 20)).toBe(
      p.panel.failed.campaign,
    );
    expect(sendFailureWords("not_found", undefined, 20)).toBe(
      p.panel.failed.notFound,
    );
    expect(sendFailureWords("rate_limited", undefined, 20)).toBe(
      p.panel.failed.rateLimited,
    );
    expect(sendFailureWords("service_unavailable", undefined, 20)).toBe(
      p.panel.failed.unavailable,
    );
    expect(sendFailureWords(undefined, undefined, 20)).toBe(
      p.panel.failed.unavailable,
    );
    expect(sendFailureWords("boom", undefined, 20)).toBe(
      p.panel.failed.generic,
    );
  });

  it("L4E-06: a campaign that is not published says its state in words, beside the gesture it closes (RG52)", () => {
    expect(notPublishedWords("paused")).toBe(
      "Campagne en pause : la publication est requise avant toute proposition.",
    );
    expect(notPublishedWords("pending_review")).toContain(
      "en attente de validation",
    );
    // a state the table does not know is said as the base wrote it, never dropped
    expect(notPublishedWords("archived")).toContain("archived");
  });

  describe("L4E-U2 L4ES-1: every reason warns it is read as written", () => {
    it("names the brand, says tel quel and the four forbidden things", () => {
      for (const words of [p.panel.reasonHint, p.panel.personalWarning("x")]) {
        expect(words).toContain("la marque");
        expect(words).toContain("tel quel");
        expect(words).toContain("nom réel");
        expect(words).toContain("pseudo");
        expect(words).toContain("coordonnée");
        expect(words).toContain("montant");
      }
      expect(p.panel.personalWarning("x")).toContain("par x");
    });
  });

  it("shows no amount, rate or tariff in any word of the screen", () => {
    const all = JSON.stringify({
      ...p,
      statuses: undefined,
    });
    expect(all).not.toMatch(/€|EUR|[Tt]arif|commission|net créateur|⚑/);
  });
});

describe("L4E-U1 L4E-fix-2: the day's cap, the removal and the creators that stay ticked", () => {
  const trio = [pickable(0), pickable(1), pickable(2)].map(
    ({ accountId, alias }) => ({ accountId, alias }),
  );
  const failure = (alias: string | null, replayable: boolean) => ({
    alias,
    cause: "profile_not_published" as const,
    replayable,
    message: { fr: "x", en: "x" },
  });

  it("promises what was ticked while the day's cap leaves room", () => {
    expect(sendOutlook(3, 3)).toEqual({ willCreate: 3, atLeastSkipped: 0 });
    expect(dayCapWarning(3, 30)).toBeNull();
  });

  it("promises at most what the day's cap lets go, and says how many are left out at least", () => {
    expect(sendOutlook(5, 3)).toEqual({ willCreate: 3, atLeastSkipped: 2 });
    expect(dayCapWarning(5, 3)).toBe(p.panel.dayCapWarning(3, 2));
    expect(dayCapWarning(5, 3)).toContain(
      "au moins 2 créateurs seront écartés",
    );
    expect(dayCapWarning(2, 1)).toContain("Seule 1 proposition peut");
  });

  it("puts the focus on the next creator after a removal", () => {
    expect(focusAfterRemoval(trio, trio[0]?.accountId ?? "")).toBe(
      trio[1]?.accountId,
    );
  });

  it("puts the focus on the previous creator when the last one is removed", () => {
    expect(focusAfterRemoval(trio, trio[2]?.accountId ?? "")).toBe(
      trio[1]?.accountId,
    );
  });

  it("puts the focus on the title of the list when no one else is left (or the creator is unknown)", () => {
    const alone = trio.slice(0, 1);
    expect(focusAfterRemoval(alone, alone[0]?.accountId ?? "")).toBeNull();
    expect(focusAfterRemoval(trio, "not-in-the-list")).toBeNull();
  });

  it("keeps ticked the creators left out for a replayable cause, matched by alias, in the order of the selection", () => {
    const kept = replayableKept(trio, [
      failure(trio[2]?.alias ?? null, true),
      failure(trio[0]?.alias ?? null, true),
      failure(trio[1]?.alias ?? null, false),
    ]);
    expect(kept).toEqual([trio[0], trio[2]]);
    const response = createProposalResponseSchema.parse({
      proposalBatchId: CAMPAIGN,
      created: [],
      failures: [failure(trio[2]?.alias ?? null, true)],
    });
    expect(reportOf(response, trio).stays).toEqual([trio[2]]);
  });

  it("keeps no one whose alias is missing, not exactly once in the selection sent, or whose cause is not replayable", () => {
    const twins = [
      { accountId: ids[0] ?? "", alias: "Double" },
      { accountId: ids[1] ?? "", alias: "Double" },
    ];
    expect(replayableKept(twins, [failure("Double", true)])).toEqual([]);
    expect(replayableKept(trio, [failure(null, true)])).toEqual([]);
    expect(replayableKept(trio, [failure("Absent", true)])).toEqual([]);
    expect(
      replayableKept(trio, [failure(trio[0]?.alias ?? null, false)]),
    ).toEqual([]);
  });
});
