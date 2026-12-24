// Calls of the acceptance screen (docs/mvp/13 RG66 to RG73, RG88, RG89; 17 §7.2; archives/jalons/l4d lines 06 and 07). Each one
// goes through the same-origin relay (@influx/web-platform/relay-client) and reads the answer with the schema of
// packages/contracts. No rule lives here: apps/api and the base say whether the member is a party, whether it may still
// answer, which CGU version is in force and what the reveal shows. The account is always the session's.
import {
  introductionResponseSchema,
  invitationResponseSchema,
  type DeclineReasonCode,
  type IntroductionResponse,
  type InvitationResponse,
} from "@influx/contracts/introductions";
import {
  revealedPartyResponseSchema,
  type RevealedPartyResponse,
} from "@influx/contracts/introduction-reveal";
import { callRelay, type RelayResult } from "@influx/web-platform/relay-client";

function pathOf(introductionId: string, tail = ""): string {
  return `/v1/me/introductions/${encodeURIComponent(introductionId)}${tail}`;
}

/** The member's own card of the introduction: a 404 for anything it is not a party to. */
export function readIntroduction(
  introductionId: string,
): Promise<RelayResult<IntroductionResponse>> {
  return callRelay("GET", pathOf(introductionId), introductionResponseSchema);
}

/** The invitation (RG69): served while the member's own acceptance is not current, a 404 otherwise (RG73). */
export function readInvitation(
  introductionId: string,
): Promise<RelayResult<InvitationResponse>> {
  return callRelay(
    "GET",
    pathOf(introductionId, "/invitation"),
    invitationResponseSchema,
  );
}

/** The acceptance: the box ticked and the CGU version the screen showed (RG68, RG70). */
export function acceptIntroduction(
  introductionId: string,
  termsVersionId: string,
): Promise<RelayResult<IntroductionResponse>> {
  return callRelay(
    "POST",
    pathOf(introductionId, "/acceptance"),
    introductionResponseSchema,
    { confirmed: true, termsVersionId },
  );
}

/** The decline, with a reason of list B (RG89); the other party never learns it. */
export function declineIntroduction(
  introductionId: string,
  reasonCode: DeclineReasonCode,
): Promise<RelayResult<IntroductionResponse>> {
  return callRelay(
    "POST",
    pathOf(introductionId, "/decline"),
    introductionResponseSchema,
    { reasonCode },
  );
}

/** The other party once revealed (13 RG76, RG77): never an e-mail nor a phone (D46). */
export function readRevealed(
  introductionId: string,
): Promise<RelayResult<RevealedPartyResponse>> {
  return callRelay(
    "GET",
    pathOf(introductionId, "/revealed"),
    revealedPartyResponseSchema,
  );
}
