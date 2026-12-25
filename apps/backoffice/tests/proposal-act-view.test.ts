// L4E-07 (docs/mvp/13 RG63, RG64, CA36, CA37; archives/jalons/l4e/modele.md §1, §2, §7): the pure parts of the two acts on an
// INFLUXX proposal, without a browser. « Retirer » is drawn for a validated proposal whose identities are not revealed,
// the staff reads when and why once it is withdrawn, a revealed proposal says it is too late and the others draw
// nothing; a 404 and a 409 are different sentences, a refused reason and a service that does not answer say their own
// words, a signed-out session is the screen's. No amount, no rate (D48, D78).
import type { IntroductionProposal } from "@influx/contracts/backoffice-introductions";
import { describe, expect, it } from "vitest";
import {
  actFailureOf,
  proposalActViewOf,
} from "../src/components/proposal-act-view";
import { messages } from "../src/messages/fr";

const T = messages.proposalAct;

function proposalOf(
  patch: Partial<IntroductionProposal> = {},
): IntroductionProposal {
  return { status: "approved", revealed: false, withdrawal: null, ...patch };
}

describe("when « Retirer la proposition » is drawn", () => {
  it("is drawn for a validated proposal whose identities are not revealed", () => {
    expect(proposalActViewOf(proposalOf())).toEqual({ kind: "withdrawable" });
  });

  it("says it is too late once the identities are revealed", () => {
    expect(proposalActViewOf(proposalOf({ revealed: true }))).toEqual({
      kind: "revealed",
    });
  });

  it("draws nothing for what is not a proposal, or not a validated one", () => {
    expect(proposalActViewOf(null)).toEqual({ kind: "none" });
    expect(proposalActViewOf(undefined)).toEqual({ kind: "none" });
    for (const status of ["rejected", "expired", "pending_review"] as const) {
      expect(proposalActViewOf(proposalOf({ status }))).toEqual({
        kind: "none",
      });
    }
  });

  it("tells the staff when and why a proposal was withdrawn, the reason as typed", () => {
    const view = proposalActViewOf(
      proposalOf({
        status: "withdrawn",
        withdrawal: {
          at: "2026-03-07T10:00:00.000Z",
          reason: "Le calendrier de la marque a changé.",
        },
      }),
    );
    expect(view.kind).toBe("withdrawn");
    if (view.kind === "withdrawn") {
      expect(view.text).toContain("07/03/2026");
      expect(view.text).toContain("Le calendrier de la marque a changé.");
    }
  });

  it("does not stop on a withdrawal the base dated no day", () => {
    const view = proposalActViewOf(
      proposalOf({
        status: "withdrawn",
        withdrawal: { at: null, reason: "Motif écrit." },
      }),
    );
    expect(view).toEqual({
      kind: "withdrawn",
      text: T.withdraw.withdrawnAt(null, "Motif écrit."),
    });
  });
});

describe("the sentence of a refused act", () => {
  const failed = (code?: string) =>
    ({ kind: "failed", ...(code === undefined ? {} : { code }) }) as const;

  it("words a 404 and a 409 apart, for each act", () => {
    for (const kind of ["withdraw", "renewal"] as const) {
      const notFound = actFailureOf(kind, failed("not_found"));
      const conflict = actFailureOf(kind, failed("conflict"));
      expect(notFound).toBe(T[kind].notFound);
      expect(conflict).toBe(T[kind].conflict);
      expect(notFound).not.toBe(conflict);
    }
  });

  it("reads a forbidden act as the address that does not exist for the caller", () => {
    expect(actFailureOf("renewal", failed("forbidden"))).toBe(
      T.renewal.notFound,
    );
  });

  it("says a reason refused by the service, and a service that does not answer", () => {
    expect(actFailureOf("withdraw", failed("validation_failed"))).toBe(
      messages.failure.validation,
    );
    expect(actFailureOf("withdraw", failed())).toBe(
      messages.failure.unavailable,
    );
    expect(actFailureOf("withdraw", failed("service_unavailable"))).toBe(
      messages.failure.unavailable,
    );
  });

  it("leaves a signed-out session to the screen", () => {
    expect(actFailureOf("withdraw", { kind: "unauthenticated" })).toBe(
      "signedOut",
    );
  });

  it("names no amount and no rate in any of its sentences", () => {
    const money = /€|\$|\b(?:EUR|USD)\b|[Tt]arif|[Cc]ommission|%|[Bb]udget/;
    for (const kind of ["withdraw", "renewal"] as const) {
      expect(T[kind].lead).not.toMatch(money);
      expect(T[kind].notFound).not.toMatch(money);
      expect(T[kind].conflict).not.toMatch(money);
    }
    expect(T.withdraw.done).not.toMatch(money);
  });
});
