// The view of « Invitations » (docs/mvp/13 RG66, RG73, RG100, RG101; 17 §5.8, §7.2; 03 C(18); D45, D46, D48, D78;
// archives/jalons/l4d line 08): pure functions, outside the components (CLAUDE.md §5). The invitations of a member are its own
// introductions at state 3 of RG100 (`approved`, identities not revealed) whose acceptance is not current: the other
// party's invitation to answer, or the initiator's own request asked again after a change of the CGU (RG68). Nothing is
// decided here: the state and the acceptance are the base's. The card names the other party only as the API serves it
// (the alias a brand reads, the name a creator reads); it holds no date, e-mail, phone, amount nor sign of what the
// other party did (RG73).
import type { IntroductionCard } from "@influx/contracts/introductions";
import type { BannerKey } from "./acceptance-view";

/** One card of the page: an introduction the member is invited to answer. */
export type InvitationRow = {
  id: string;
  side: IntroductionCard["side"];
  /** The other party as the base serves it to this side; null once erased or when it names nobody. */
  other: string | null;
  campaignId: string | null;
  campaignTitle: string | null;
  banner: BannerKey;
};

/** Whether the member initiated the introduction: it accepted when it filed, and answers again only after new CGU (RG68). */
function isInitiator(card: IntroductionCard): boolean {
  return (
    (card.origin === "brand_contact_request" && card.side === "advertiser") ||
    (card.origin === "creator_application" && card.side === "creator")
  );
}

/** The banner of RG66 for a card; the same sentences the acceptance screen heads itself with. */
export function bannerOf(card: IntroductionCard): BannerKey {
  if (isInitiator(card)) {
    return "renewal";
  }
  const withCampaign = card.campaignId !== null;
  if (card.side === "advertiser") {
    if (card.origin === "creator_application") {
      return "brandApplication";
    }
    return withCampaign ? "brandProposal" : "brandProposalNoCampaign";
  }
  if (card.origin === "brand_contact_request") {
    return withCampaign ? "creatorContact" : "creatorContactNoCampaign";
  }
  return withCampaign ? "creatorProposal" : "creatorProposalNoCampaign";
}

/** Whether a card is an invitation to answer: validated, not revealed, the member's own acceptance not current. */
export function isInvitation(card: IntroductionCard): boolean {
  return (
    card.state === "approved" && card.origin !== null && !card.acceptanceCurrent
  );
}

export function rowOf(card: IntroductionCard): InvitationRow | null {
  if (!isInvitation(card)) {
    return null;
  }
  return {
    id: card.introductionId,
    side: card.side,
    other: card.side === "advertiser" ? card.creatorAlias : card.brandName,
    campaignId: card.campaignId,
    campaignTitle: card.campaignTitle,
    banner: bannerOf(card),
  };
}

/** The invitations among the cards served, in the order the base gave them (newest reference first). */
export function rowsOf(cards: readonly IntroductionCard[]): InvitationRow[] {
  return cards.flatMap((card) => {
    const row = rowOf(card);
    return row === null ? [] : [row];
  });
}

/** The number a counter of the rubric shows: the member's own invitations, nothing of the other party (RG73). */
export function invitationsCounterOf(
  cards: readonly IntroductionCard[],
): number {
  return rowsOf(cards).length;
}
