// L4C-06 (docs/mvp/13 RG41 to RG47, RG83, RG85; 11 RG92; 15 RG114, RG115; 17b §3.1; archives/jalons/l4c/modele.md §6, §7):
// the pure parts of the decisions of an introduction, without a browser. An approval reveals only where the base
// announced both acceptances, and the API's confirmation and R are steps, never a refusal; a refusal needs a reason of
// the origin and a comment where the reason asks one; a reassignment needs an agent of the list, a typed reason and a
// comment for « autre »; the entry offered next is never one a colleague holds. No amount, no rate anywhere (D48).
import type {
  IntroductionCase,
  IntroductionReason,
} from "@influx/contracts/backoffice-introductions";
import { describe, expect, it } from "vitest";
import { claimedRefusalOf } from "../src/components/claimed-entry-view";
import {
  approvedLines,
  approveStepOf,
  candidateOptions,
  initiatorOf,
  nextIntroductionOf,
  reassignCheck,
  reassignOptions,
  reassignRefusalOf,
  rejectCheck,
  rejectedLines,
  rejectionOptions,
  rejectionPreview,
  revealsOnApproval,
} from "../src/components/introduction-decision-view";
import { messages } from "../src/messages/fr";

const t = messages.introductionReview.decision;
const AGENT = "55555555-5555-4555-8555-555555555555";
const OTHER = "66666666-6666-4666-8666-666666666666";

function reason(
  code: string,
  position: number,
  extra: Partial<IntroductionReason> = {},
): IntroductionReason {
  return {
    origin: "brand_contact_request",
    code,
    position,
    correctable: true,
    requiresComment: false,
    message: { fr: `Message ${code}`, en: `Message ${code} (en)` },
    ...extra,
  };
}

const REASONS = [
  reason("creator_unavailable", 2, { correctable: false }),
  reason("off_brief", 1),
  reason("other", 3, { requiresComment: true }),
];

function caseWith(codes: string[]): IntroductionCase {
  return { alerts: codes.map((code) => ({ code })) } as never;
}

describe("the approval of an introduction", () => {
  it("reveals only when the base announced that both parties sought each other", () => {
    expect(revealsOnApproval(caseWith(["both_sought"]))).toBe(true);
    expect(revealsOnApproval(caseWith(["stale_figures"]))).toBe(false);
    expect(revealsOnApproval(null)).toBe(false);
  });

  it("reads the confirmation and the fresh R the API asks as steps, never as refusals", () => {
    expect(
      approveStepOf({
        kind: "failed",
        code: "conflict",
        issues: ["reveal_confirmation_required"],
      }),
    ).toEqual({ kind: "ok", data: { step: "confirm" } });
    expect(
      approveStepOf({ kind: "failed", code: "reauthentication_required" }),
    ).toEqual({ kind: "ok", data: { step: "reauth" } });
    expect(
      approveStepOf({
        kind: "ok",
        data: { outcome: "revealed", conversationId: null },
      }),
    ).toEqual({
      kind: "ok",
      data: {
        step: "done",
        data: { outcome: "revealed", conversationId: null },
      },
    });
  });

  it("leaves every other refusal to the rules of the claimed queues", () => {
    const lost = {
      kind: "failed",
      code: "conflict",
      issues: ["held_by_other"],
    } as const;
    expect(approveStepOf(lost)).toBe(lost);
    const party = claimedRefusalOf(
      { kind: "failed", code: "conflict", issues: ["party_unavailable"] },
      "introduction",
    );
    expect(party).toEqual({
      kind: "text",
      text: t.refusals.partyUnavailable,
      field: null,
    });
  });

  it("says what an approval left, approved or revealed", () => {
    expect(approvedLines("approved")).toEqual([t.done.approved]);
    expect(approvedLines("revealed")).toEqual([t.done.revealed]);
  });
});

describe("the refusal of an introduction", () => {
  it("lists the reasons of the origin in the order of the base, by their label", () => {
    expect(rejectionOptions(REASONS)).toEqual([
      { code: "off_brief", label: "Hors brief" },
      { code: "creator_unavailable", label: "Créateur indisponible" },
      { code: "other", label: "Autre" },
    ]);
  });

  it("shows the message the initiator alone reads and whether it is correctable", () => {
    expect(initiatorOf("brand_contact_request")).toBe("brand");
    expect(initiatorOf("creator_application")).toBe("creator");
    expect(initiatorOf("influx_proposal")).toBe("none");
    expect(rejectionPreview(REASONS[1]!, "brand_contact_request")).toEqual({
      paragraphs: ["Message off_brief"],
      next: t.correctable.brand,
    });
    expect(rejectionPreview(REASONS[0]!, "creator_application").next).toBe(
      t.correctable.no,
    );
  });

  it("asks a reason before anything is sent", () => {
    expect(rejectCheck(null, "", REASONS)).toEqual({
      ok: false,
      problem: { field: "reason", text: t.reasonRequired },
    });
    expect(rejectCheck("budget_mismatch", "", REASONS).ok).toBe(false);
  });

  it("asks a comment for « autre » and bounds it at 1 000 characters", () => {
    expect(rejectCheck("other", "   ", REASONS)).toEqual({
      ok: false,
      problem: { field: "note", text: t.commentRequired },
    });
    expect(rejectCheck("off_brief", "x".repeat(1001), REASONS)).toEqual({
      ok: false,
      problem: { field: "note", text: t.commentTooLong },
    });
    expect(rejectCheck("other", "  vu avec la marque ", REASONS)).toEqual({
      ok: true,
      body: { reasonCode: "other", comment: "vu avec la marque" },
    });
    expect(rejectCheck("off_brief", "", REASONS)).toEqual({
      ok: true,
      body: { reasonCode: "off_brief" },
    });
  });

  it("tells a reason or a comment the base refused on its field", () => {
    expect(
      claimedRefusalOf(
        {
          kind: "failed",
          code: "validation_failed",
          issues: ["rejection_reason_invalid"],
        },
        "introduction",
      ),
    ).toMatchObject({ kind: "text", field: "reason" });
    expect(
      claimedRefusalOf(
        {
          kind: "failed",
          code: "validation_failed",
          issues: ["rejection_comment_required"],
        },
        "introduction",
      ),
    ).toMatchObject({ kind: "text", field: "note" });
  });

  it("says the reason of a refusal and attributes it to no party", () => {
    const [line] = rejectedLines("creator_unavailable");
    expect(line).toContain("Créateur indisponible");
    expect(line).not.toMatch(/a refusé|a décliné/);
  });
});

describe("the reassignment of an introduction", () => {
  const candidates = [
    { accountId: AGENT, firstName: "Bruno" },
    { accountId: OTHER, firstName: null },
  ];

  it("offers the seven typed reasons and the agents by first name", () => {
    expect(reassignOptions().map((option) => option.code)).toEqual([
      "absence",
      "workload",
      "conflict_of_interest",
      "expertise",
      "portfolio_transfer",
      "departure",
      "other",
    ]);
    expect(candidateOptions(candidates)).toEqual([
      { value: AGENT, label: "Bruno" },
      { value: OTHER, label: t.reassign.unnamed },
    ]);
  });

  it("asks an agent of the list, a reason, and a comment for « autre »", () => {
    expect(reassignCheck(null, "absence", "", candidates)).toMatchObject({
      ok: false,
      problem: { field: "owner" },
    });
    expect(reassignCheck(AGENT, null, "", candidates)).toMatchObject({
      ok: false,
      problem: { field: "reason" },
    });
    expect(reassignCheck(AGENT, "other", "", candidates)).toEqual({
      ok: false,
      problem: { field: "note", text: t.reassign.commentRequired },
    });
    expect(reassignCheck(AGENT, "workload", "", candidates)).toEqual({
      ok: true,
      body: { newOwnerId: AGENT, reasonCode: "workload" },
    });
  });

  it("tells the refusals of the base on their field", () => {
    expect(
      reassignRefusalOf("validation_failed", ["new_owner_conflict"]),
    ).toEqual({ field: "owner", text: t.reassign.refusals.conflict });
    expect(reassignRefusalOf("conflict", ["entry_closed"])).toEqual({
      field: null,
      text: t.reassign.refusals.closed,
    });
    expect(reassignRefusalOf("unavailable", [])).toBeNull();
  });
});

describe("the entry offered next", () => {
  const free = { holder: null, claimExpiresAt: null, heldByCaller: false };
  const held = {
    holder: { accountId: OTHER, displayName: "Chloé" },
    claimExpiresAt: "2026-12-23T11:00:00.000Z",
    heldByCaller: false,
  };

  it("is the first of the list that is not this one and no colleague holds", () => {
    expect(
      nextIntroductionOf(
        [
          { id: "a", reference: "MER-1", claim: free },
          { id: "b", reference: "MER-2", claim: held },
          { id: "c", reference: "MER-3", claim: free },
        ],
        "a",
      ),
    ).toEqual({ entryId: "c", label: "MER-3" });
    expect(
      nextIntroductionOf([{ id: "b", reference: "MER-2", claim: held }], "a"),
    ).toBeNull();
  });
});
