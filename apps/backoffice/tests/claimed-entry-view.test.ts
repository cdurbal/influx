// What queues 5 and 6 share on their decision screens (docs/mvp/08 RG77, RG78; 15 RG27 C1 to C8; 17b §2.4;
// jalons/l2f, commit 19): pure functions of src/components/claimed-entry-view.ts and claimed-queue-view.ts,
// without a browser. The database says who holds an entry and who may judge a contest; these only word and
// gather: the mode, the banners, what a refused call means, the lists' filters and sorts.
import type { RelayResult } from "@influx/web-platform/relay-client";
import { readFileSync } from "node:fs";
import { createElement, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
  claimedDeciderNotice,
  claimedExpiryOf,
  claimedModeOf,
  claimedHeadFacts,
  claimedRefusalOf,
  withClaimedExpiry,
  type ClaimedView,
} from "../src/components/claimed-entry-view";
import {
  disputeOwnFilters,
  disputeSortOf,
  identifierOwnFilters,
  identifierSortOf,
  sortedColumnOf,
} from "../src/components/claimed-queue-view";
import { QUEUE_ADDRESS } from "../src/components/queue-view-model";
import {
  DecisionLayout,
  DecisionPanel,
  type DecisionLayoutProps,
} from "../src/components/ui/DecisionLayout";
import { ReviewChecks } from "../src/components/ui/ReviewChecks";
import { messages } from "../src/messages/fr";

const AS_OF = "2026-11-10T10:00:00.000Z";
const t = messages.claimedReview;

function view(changes: {
  outcome?: ClaimedView["outcome"];
  token?: string | null;
  state?: string;
  overdue?: boolean;
  holder?: string | null;
  claimExpiresAt?: string | null;
}): ClaimedView {
  const holder = changes.holder === undefined ? null : changes.holder;
  return {
    asOf: AS_OF,
    outcome: changes.outcome ?? "claimed",
    reviewToken: changes.token === undefined ? "a".repeat(64) : changes.token,
    entry: {
      id: "7f1c3c1e-2d0b-4a52-9c5e-0d3b8f7a1b22",
      state: changes.state ?? "open",
      slaDueAt: "2026-11-10T08:00:00.000Z",
      escalateAt: "2026-11-11T08:00:00.000Z",
      overdue: changes.overdue ?? false,
      claim: {
        holder:
          holder === null ? null : { accountId: "x", displayName: holder },
        claimedAt: holder === null ? null : "2026-11-10T09:00:00.000Z",
        claimExpiresAt: changes.claimExpiresAt ?? null,
        heldByCaller: false,
      },
      lastForcedRelease: null,
    },
  };
}

function failed(
  code: string,
  issues: string[],
): Exclude<RelayResult<unknown>, { kind: "ok" }> {
  return { kind: "failed", code, issues };
}

describe("E05.8-T02, L2F-19 claimed entry: the mode and the line of facts", () => {
  it("decides only with a live claim and a token, reads otherwise, and closes with the state", () => {
    expect(claimedModeOf(view({}))).toBe("deciding");
    expect(claimedModeOf(view({ outcome: "held" }))).toBe("deciding");
    expect(claimedModeOf(view({ outcome: "read_only", token: null }))).toBe(
      "readOnly",
    );
    expect(claimedModeOf(view({ token: null }))).toBe("readOnly");
    expect(claimedModeOf(view({ state: "upheld" }))).toBe("closed");
    expect(claimedModeOf(view({ outcome: "closed" }))).toBe("closed");
  });

  it("E05.7-CA01: says the caller is the decider when nobody holds a read-only contest, and names a colleague who does (I14)", () => {
    const decider = view({
      outcome: "read_only",
      token: null,
      holder: null,
    });
    expect(claimedDeciderNotice(decider)).toBe(t.decider);
    // nobody holds it: the line of facts names no colleague
    expect(
      claimedHeadFacts(decider, "what").map((fact) => fact.text),
    ).toHaveLength(2);
    const colleague = view({
      outcome: "read_only",
      token: null,
      holder: "Noa",
    });
    expect(claimedDeciderNotice(colleague)).toBeNull();
    expect(claimedHeadFacts(colleague, "what").at(-1)?.text).toContain("Noa");
    expect(claimedDeciderNotice(view({ state: "overturned" }))).toBeNull();
    expect(claimedDeciderNotice(view({}))).toBeNull();
  });

  it("marks an entry past its deadline in clear, still decidable, and says nothing of a closed one", () => {
    const late = (changes: Parameters<typeof view>[0]) =>
      claimedHeadFacts(view(changes), "what").filter(
        (fact) => fact.late === true,
      );
    expect(late({ overdue: true })).toHaveLength(1);
    expect(late({ overdue: false })).toHaveLength(0);
    expect(late({ overdue: true, state: "upheld" })).toHaveLength(0);
  });

  it("reminds three minutes before the claim falls, then says it fell, from the instant of the database", () => {
    const base = Date.parse(AS_OF);
    const soon = view({ claimExpiresAt: "2026-11-10T10:02:00.000Z" });
    expect(claimedExpiryOf(soon, base, 0)).toEqual({
      kind: "soon",
      minutes: 2,
    });
    expect(
      claimedExpiryOf(
        view({ claimExpiresAt: "2026-11-10T10:20:00.000Z" }),
        base,
        0,
      ),
    ).toEqual({ kind: "ok" });
    expect(claimedExpiryOf(soon, base + 180_000, 0)).toEqual({
      kind: "expired",
    });
    // a browser clock behind by one minute is corrected by the offset taken at the opening
    expect(claimedExpiryOf(soon, base - 60_000, 60_000)).toEqual({
      kind: "soon",
      minutes: 2,
    });
    expect(claimedExpiryOf(view({ token: null }), base, 0)).toEqual({
      kind: "none",
    });
    expect(
      withClaimedExpiry(soon, "2026-11-10T10:30:00.000Z").entry.claim
        .claimExpiresAt,
    ).toBe("2026-11-10T10:30:00.000Z");
  });
});

describe("L2F-19 claimed entry: what a refused call means", () => {
  it("reads the dossier again on a lost claim, a stale version or a closed entry", () => {
    for (const [issue, why] of [
      ["stale_token", "stale"],
      ["claim_lifted", "lifted"],
      ["claim_not_held", "notHeld"],
      ["entry_closed", "closed"],
      ["held_by_other", "heldByOther"],
    ] as const) {
      expect(claimedRefusalOf(failed("conflict", [issue]), "dispute")).toEqual({
        kind: "reopen",
        why,
      });
    }
  });

  it("words the refusals of 0232 and 0233 as a sentence, never as an error screen", () => {
    const expected: Record<string, string> = {
      reviewer_is_decider: t.refusals.reviewerIsDecider,
      reflection_delay: t.refusals.reflectionDelay,
      restore_expired: t.refusals.restoreExpired,
      line_deleted: t.refusals.lineDeleted,
      handle_already_verified: t.refusals.handleAlreadyVerified,
      badge_not_holding: t.refusals.badgeNotHolding,
      ownership_prerequisite: t.refusals.ownershipPrerequisite,
      missing_evidence: t.refusals.missingEvidence,
    };
    for (const [issue, text] of Object.entries(expected)) {
      expect(claimedRefusalOf(failed("conflict", [issue]), "dispute")).toEqual({
        kind: "text",
        text,
        field: null,
      });
    }
  });

  it("tells a handle that does not match the declared one on its own field, whichever issue the API names", () => {
    expect(
      claimedRefusalOf(
        failed("validation_failed", ["invalid_observed_handle_mismatch"]),
        "identifier",
      ),
    ).toEqual({
      kind: "text",
      text: t.refusals.handleMismatch,
      field: "handle",
    });
    const plain = claimedRefusalOf(
      failed("validation_failed", ["invalid_observed_handle"]),
      "identifier",
    );
    expect(plain.kind === "text" && plain.field).toBe("handle");
    expect(claimedRefusalOf({ kind: "unauthenticated" }, "identifier")).toEqual(
      {
        kind: "signedOut",
      },
    );
  });

  it("sends the agent only to gestures his queue offers: queue 6 demands a proof, queue 5 confirms with the option, quoted as it reads (L2FU-5)", () => {
    const mismatch = failed("validation_failed", [
      "invalid_observed_handle_mismatch",
    ]);
    const identifier = claimedRefusalOf(mismatch, "identifier");
    const dispute = claimedRefusalOf(mismatch, "dispute");
    expect(identifier.kind === "text" && identifier.text).toContain(
      "exigez une nouvelle preuve",
    );
    expect(dispute).toEqual({
      kind: "text",
      text: t.refusals.handleMismatchDispute,
      field: "handle",
    });
    const option =
      messages.disputeReview.decision.outcomeLabels.new_request_needed;
    expect(option).toBe("Sans suite en l’état : nouvelle demande à déposer");
    expect(t.refusals.handleMismatchDispute).not.toContain("preuve");
    for (const text of [
      t.refusals.handleMismatchDispute,
      t.refusals.restoreExpired,
      t.refusals.ownershipPrerequisite,
      t.refusals.missingEvidence,
    ]) {
      expect(text).toContain(`« ${option} »`);
    }
  });
});

describe("L2F-19 queues 5 and 6 lists: filters, sorts and addresses", () => {
  it("offers the sorts each list can honour, the level for the contests only, no alert filter key", () => {
    const sortKeys = (own: ReturnType<typeof disputeOwnFilters>) =>
      own
        .find((filter) => filter.key === "sort")
        ?.options.map((option) => option.value);
    expect(sortKeys(disputeOwnFilters())).toEqual(["sla", "level", "network"]);
    expect(sortKeys(identifierOwnFilters())).toEqual(["sla", "network"]);
    expect(disputeOwnFilters().map((filter) => filter.key)).toEqual([
      "sort",
      "level",
      "network",
      "kind",
    ]);
    expect(identifierOwnFilters().map((filter) => filter.key)).toEqual([
      "sort",
      "network",
    ]);
  });

  it("falls back to the oldest first when the sort asked is not the list's, and marks the column the sort follows", () => {
    expect(disputeSortOf({ sort: "level" })).toBe("level");
    expect(identifierSortOf({ sort: "level" })).toBe("age");
    expect(sortedColumnOf("age", "submitted")).toBe("submitted");
    expect(sortedColumnOf("age", "opened")).toBe("opened");
    expect(sortedColumnOf("sla", "opened")).toBe("due");
  });

  it("gives each queue its own address in the rail and on the dashboard", () => {
    expect(QUEUE_ADDRESS.verification_disputes).toBe("/files/contestations");
    expect(QUEUE_ADDRESS.identity_change_review).toBe(
      "/files/identifiants-modifies",
    );
  });
});

// RUC-T5 (archives/jalons/ruc/05.md; 02b C59, C60; 17b §2.5): the single decision frame and its checks, rendered without a
// browser. The frame only draws: the claim, the deadline, the journal and the two decisions stay the screens'.
describe("RUC-T5 the single decision frame and the checks", () => {
  const render = (element: ReactElement) => renderToStaticMarkup(element);
  const frame = (changes: Partial<DecisionLayoutProps> = {}) =>
    render(
      createElement(DecisionLayout, {
        title: "Maison A",
        mark: "▮",
        markLabel: "(consultation enregistrée)",
        subtitle: "Première soumission",
        due: {
          text: "HORS DÉLAI depuis 3 h",
          at: "échéance le 19/09",
          overdue: true,
        },
        separator: " · ",
        logged: "Consultation enregistrée : Lou, 19/09 09 h 42.",
        actions: createElement("a", { href: "/files" }, "BACK"),
        panel: createElement("p", null, "COLUMN"),
        dossier: createElement("p", null, "DOSSIER"),
        ...changes,
      }),
    );

  it("E05.1-CA23: draws the head first: the h1 with its mark hidden and said and its actions on the same row, the late deadline by a flag and words, the logged line; then the column before the dossier and no link; and the three screens draw it", () => {
    const html = frame();
    const order = [
      // RUJ-05 (E05.1-S01): the actions share the row of the h1, before the facts
      "<h1",
      "BACK",
      "Première soumission",
      "Consultation enregistrée",
      "COLUMN",
      "DOSSIER",
    ];
    const positions = order.map((needle) => html.indexOf(needle));
    expect(positions.every((position) => position >= 0)).toBe(true);
    expect([...positions].sort((a, b) => a - b)).toEqual(positions);
    expect(html).toContain(
      '<span aria-hidden="true"> ▮</span><span class="sr-only"> (consultation enregistrée)</span></h1>',
    );
    expect(html).toMatch(
      /class="[^"]*text-bo-sla-overdue-text[^"]*"><svg[^>]*aria-hidden="true"[^>]*>.*?<\/svg>HORS DÉLAI depuis 3 h<\/span>/,
    );
    expect(html).not.toContain('href="#decision-panel"');
    expect(html).toContain('id="decision-panel"');
    expect(html).not.toMatch(/id="decision-panel"[^>]*tabindex/);
    const onTime = frame({
      due: { text: "dans 6 h", at: "échéance le 19/09", overdue: false },
    });
    expect(onTime).not.toContain("text-bo-sla-overdue-text");
    expect(onTime).not.toContain("<svg");
    expect(frame({ due: null })).not.toContain("échéance");
    // RUJ-X1: one frame for the nine queues; it hands its values to DecisionLayout and draws no head of its own
    const source = (screen: string) =>
      readFileSync(
        new URL(`../src/components/${screen}.tsx`, import.meta.url),
        "utf8",
      );
    const frameSource = source("ClaimedEntryFrame");
    expect(frameSource.match(/<DecisionLayout\b/g)).toHaveLength(1);
    expect(frameSource).not.toContain("LEAD_CLASSES");
    // the early states (loading, failed) keep their title; the frame draws the entry's, decided or not (RUJ-05)
    expect(frameSource.match(/<h1\b/g)).toHaveLength(2);
    // queues 1 and 4 no longer draw a frame of their own: they go through the one frame
    for (const screen of [
      "BrandReviewEntryScreen",
      "VerificationEntryScreen",
    ]) {
      expect(source(screen), screen).not.toMatch(/<DecisionLayout\b|<h1\b/);
      expect(source(screen), screen).toContain("<ClaimedEntryFrame");
    }
  });

  it("E05.1-CA05: gives « Aller à la décision » if and only if the column carries the issues: the link leads to the column, which takes the focus and follows the dossier", () => {
    const html = frame({ skipLabel: "Aller à la décision" });
    expect(html).toMatch(
      /<a href="#decision-panel" class="[^"]*lg:hidden[^"]*">Aller à la décision<\/a>/,
    );
    expect(html).toMatch(/id="decision-panel"[^>]*tabindex="-1"/);
    expect(html.indexOf("DOSSIER")).toBeLessThan(html.indexOf("COLUMN"));
    const other = frame({
      skipLabel: "Aller à la décision",
      panelId: "decision-panel-b",
    });
    expect(other).toContain('href="#decision-panel-b"');
    expect(other).toContain('id="decision-panel-b"');
  });

  it("keeps the parts of the column in a fixed order, draws nothing for a part not given, and always holds the shortcuts", () => {
    const part = (name: string) => createElement("p", null, name);
    const full = render(
      createElement(DecisionPanel, {
        shortcuts: part("KEYS"),
        problem: part("PROBLEM"),
        readOnly: part("READONLY"),
        exit: part("EXIT"),
        state: part("STATE"),
      }),
    );
    expect(full).toBe(
      "<p>STATE</p><p>EXIT</p><p>READONLY</p><p>PROBLEM</p><p>KEYS</p>",
    );
    // RUC: the issues, the reason, the comment and the recap stay in the dossier, the column holds none
    expect(
      render(
        createElement(DecisionPanel, { shortcuts: part("KEYS"), state: null }),
      ),
    ).toBe("<p>KEYS</p>");
    const migrated = render(
      createElement(DecisionPanel, {
        shortcuts: part("KEYS"),
        confirm: part("CONFIRM"),
        comment: part("COMMENT"),
        reasons: part("REASONS"),
        actions: part("ISSUES"),
      }),
    );
    expect(migrated).toBe(
      "<p>ISSUES</p><p>REASONS</p><p>COMMENT</p><p>CONFIRM</p><p>KEYS</p>",
    );
  });

  it("E05.1-CA10: writes each check as label, value and questions; a changed value carries its badge and its former value struck through after its word; without an item it draws nothing", () => {
    const labels = {
      changed: "Modifié",
      before: "Avant :",
      reasons: "Motifs possibles",
    };
    const html = render(
      createElement(ReviewChecks, {
        labels,
        items: [
          {
            label: "Nom commercial",
            value: "Maison B",
            changed: { before: "Maison A" },
            reasons: ["Imite-t-il une marque ?"],
          },
          {
            label: "Présentation",
            value: "Des sacs.",
            meta: "9 caractères",
            reasons: [],
            near: "À rapprocher : thèmes.",
          },
        ],
      }),
    );
    const first = html.slice(0, html.indexOf("Présentation"));
    expect(first).toMatch(
      /Nom commercial<\/span><span class="[^"]*">Modifié<\/span>/,
    );
    expect(first).toContain("Avant : <s>Maison A</s>");
    expect(first).toContain('<ul aria-label="Motifs possibles"');
    expect(first.indexOf("Maison B")).toBeLessThan(
      first.indexOf("Imite-t-il une marque ?"),
    );
    const second = html.slice(html.indexOf("Présentation"));
    expect(second).not.toContain("Modifié");
    expect(second).not.toContain("<s>");
    expect(second).not.toContain("aria-label");
    expect(second).toContain("9 caractères");
    expect(second).toContain("À rapprocher : thèmes.");
    expect(render(createElement(ReviewChecks, { labels, items: [] }))).toBe("");
  });
});
