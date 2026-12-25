// The pure parts of the two acts on an INFLUXX proposal (docs/mvp/13 RG63, RG64, CA36, CA37; archives/jalons/l4e/modele.md §1,
// §2, §7; L4E-07): when « Retirer la proposition » is drawn, how a withdrawn proposal is told to the staff, and the
// sentence of a refusal (404 and 409 are different, never a bare error). No rule is decided here: the base says who
// may withdraw and who may authorise, and the API answers 404 or 409; the screen only words what it is told.
// The reason of a withdrawal is the staff's: it is drawn raw by the screen, never to a member. No amount (D48, D78).
import type { IntroductionProposal } from "@influx/contracts/backoffice-introductions";
import type { RelayResult } from "@influx/web-platform/relay-client";
import { messages } from "@/messages/fr";
import { plainText } from "./team-selection-view";
import { formatDate } from "./view-model";

const t = messages.proposalAct;

/** What the column of a decided proposal draws. */
export type ProposalActView =
  | { kind: "withdrawable" }
  | { kind: "revealed" }
  | { kind: "withdrawn"; text: string }
  | { kind: "none" };

/**
 * An INFLUXX proposal can be withdrawn while it stands approved and its identities are not revealed (RG63): the
 * gesture is then drawn. Once withdrawn, the staff reads when and why; revealed, that it is too late.
 */
export function proposalActViewOf(
  proposal: IntroductionProposal | null | undefined,
): ProposalActView {
  if (proposal === null || proposal === undefined) {
    return { kind: "none" };
  }
  if (proposal.status === "withdrawn") {
    return {
      kind: "withdrawn",
      text: t.withdraw.withdrawnAt(
        proposal.withdrawal?.at == null
          ? null
          : formatDate(proposal.withdrawal.at),
        proposal.withdrawal === null
          ? ""
          : plainText(proposal.withdrawal.reason),
      ),
    };
  }
  if (proposal.status !== "approved") {
    return { kind: "none" };
  }
  return proposal.revealed ? { kind: "revealed" } : { kind: "withdrawable" };
}

export type ActKind = "withdraw" | "renewal";

/**
 * The sentence of a refused act: 404 and 409 each have their own words (the proposal is not the caller's, or it is
 * too late); a signed-out session is the screen's to handle (`signedOut`), a re-authentication is a failure here.
 */
export function actFailureOf(
  kind: ActKind,
  result: Exclude<RelayResult<unknown>, { kind: "ok" }>,
): string | "signedOut" {
  if (result.kind === "unauthenticated") {
    return "signedOut";
  }
  switch (result.code) {
    case "not_found":
    case "forbidden":
      return t[kind].notFound;
    case "conflict":
      return t[kind].conflict;
    case "validation_failed":
      return messages.failure.validation;
    default:
      return messages.failure.unavailable;
  }
}
