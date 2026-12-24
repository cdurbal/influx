// The acceptance screen of an introduction, in pure functions (docs/mvp/13 RG66 to RG73, RG88, RG89; 17 §7.2; D45, D46,
// D48, D78, D128; archives/jalons/l4d line 07): which stage the member's own card puts the screen in, which banner of RG66 heads
// the invitation, the facts of RG69 in their order, the three outcomes, the reveal, and how a refusal of the door is told.
// Nothing is decided here: the base says whether the member may still answer, and what the other party is shown.
// No amount, rate nor net estimate (D48, D78: « précisée par {commercial}, commission incluse »), no contact detail of
// the other party (D46); the reason is the initiator's own text, quoted and attributed (line F, option b).
import {
  DECLINE_REASON_CODES,
  INTRODUCTION_UNAVAILABLE_ISSUE,
  STALE_TERMS_ISSUE,
  type DeclineReasonCode,
  type IntroductionCard,
  type Invitation,
} from "@influx/contracts/introductions";
import type {
  RevealedNetwork,
  RevealedParty,
} from "@influx/contracts/introduction-reveal";
import type { Translate } from "./applications-view";
import { dayTextOf } from "./introductions-view";

/**
 * The stage of the screen, from the member's own card: the invitation to answer, its own acceptance waiting for the
 * other party (RG73), the reveal, its own refusal, or an introduction that no longer awaits it.
 */
export type AcceptanceStage =
  | "invitation"
  | "waiting"
  | "revealed"
  | "declined"
  | "closed"
  | "withdrawn"
  | "pending";

export function stageOf(card: IntroductionCard): AcceptanceStage {
  if (card.declinedAt !== null) {
    return "declined";
  }
  switch (card.state) {
    case "approved":
      // an acceptance made under a version no longer in force is not current: the invitation returns (RG68)
      return card.acceptanceCurrent ? "waiting" : "invitation";
    case "open":
      return "revealed";
    case "withdrawn":
    case "withdrawn_by_influx":
      return "withdrawn";
    // a refusal of a party, a silence and an expiry read the one sentence of RG88 (archives/jalons/l4d line fix-3, L4DU-3)
    case "not_opened":
    case "rejected":
    case "closed":
      return "closed";
    case "pending":
      return "pending";
  }
}

/**
 * Where the back link of the screen leads (archives/jalons/l4d line fix-2, L4DU-2): the member's own request or application
 * goes back to the list that holds it, any other case (invitation, INFLUXX's proposal, no origin), the card still
 * missing or failed included, to "Invitations", the parent page of the screen, labelled by the member's role.
 */
export type AcceptanceBack = {
  page:
    "advertiserRequests" | "creatorApplications" | "introductionInvitations";
  labelKey:
    "advertiser" | "creator" | "invitationsAdvertiser" | "invitationsCreator";
};

export function backOf(
  card: IntroductionCard | null,
  role: "advertiser" | "creator",
): AcceptanceBack {
  if (card?.origin === "brand_contact_request" && card.side === "advertiser") {
    return { page: "advertiserRequests", labelKey: "advertiser" };
  }
  if (card?.origin === "creator_application" && card.side === "creator") {
    return { page: "creatorApplications", labelKey: "creator" };
  }
  return {
    page: "introductionInvitations",
    labelKey:
      (card?.side ?? role) === "advertiser"
        ? "invitationsAdvertiser"
        : "invitationsCreator",
  };
}

/**
 * The points of RG69, in their order on the screen: the reference (the title), who proposes, the campaign (with the
 * remuneration line of D128), the other party, the written reason, the three outcomes, the box, the CGU and their
 * plain summary, the refusal beside the acceptance.
 */
export const INVITATION_POINTS = [
  "reference",
  "proposer",
  "campaign",
  "otherParty",
  "reason",
  "ifAccept",
  "ifDecline",
  "ifSilent",
  "consent",
  "terms",
  "refuse",
] as const;
export type InvitationPoint = (typeof INVITATION_POINTS)[number];

/** Whether the member is the initiator of the introduction: then it accepts again only after a change of the CGU (RG68). */
export function isInitiatorSide(
  invitation: Pick<Invitation, "origin" | "side">,
): boolean {
  return (
    (invitation.origin === "brand_contact_request" &&
      invitation.side === "advertiser") ||
    (invitation.origin === "creator_application" &&
      invitation.side === "creator")
  );
}

export type BannerKey =
  | "brandApplication"
  | "brandProposal"
  | "brandProposalNoCampaign"
  | "creatorContact"
  | "creatorContactNoCampaign"
  | "creatorProposal"
  | "creatorProposalNoCampaign"
  | "renewal";

/**
 * The banner of RG66 by origin and side; without a campaign, the sentence drops it (the maquette's variant); the
 * initiator asked again after a change of the CGU reads why (EC-L4D-07-1: RG66 names no banner for it).
 */
export function bannerKeyOf(
  invitation: Pick<Invitation, "origin" | "side" | "campaignTitle"> & {
    campaignDeliverables: readonly unknown[];
    campaignStartsOn: string | null;
  },
): BannerKey {
  if (isInitiatorSide(invitation)) {
    return "renewal";
  }
  const withCampaign = hasCampaign(invitation);
  if (invitation.side === "advertiser") {
    if (invitation.origin === "creator_application") {
      return "brandApplication";
    }
    return withCampaign ? "brandProposal" : "brandProposalNoCampaign";
  }
  if (invitation.origin === "brand_contact_request") {
    return withCampaign ? "creatorContact" : "creatorContactNoCampaign";
  }
  return withCampaign ? "creatorProposal" : "creatorProposalNoCampaign";
}

/** Whether the invitation names a campaign (its title, its deliverables or its period, any of them). */
function hasCampaign(
  invitation: Pick<Invitation, "campaignTitle"> & {
    campaignDeliverables: readonly unknown[];
    campaignStartsOn: string | null;
  },
): boolean {
  return (
    invitation.campaignTitle !== null ||
    invitation.campaignDeliverables.length > 0 ||
    invitation.campaignStartsOn !== null
  );
}

/** The words the facts are written with, in the language of the screen (04 R8: never the base's labels). */
export type AcceptanceWords = {
  network: (code: string) => string;
  format: (code: string) => string;
  civilDate: (date: string) => string;
  day: (iso: string) => string;
  list: (items: readonly string[]) => string;
  /** The label of a sector or a size band, null for a code the files do not know. */
  sector: (code: string) => string | null;
  size: (code: string) => string | null;
};

/** The owner agent as the sentences name it: its first name, or « votre commercial INFLUXX » once erased. */
export function agentOf(firstName: string | null, t: Translate): string {
  return firstName ?? t("facts.agentFallback");
}

export type InvitationFact = {
  point: "proposer" | "campaign" | "remuneration" | "otherParty";
  label: string;
  value: string;
  note: string | null;
};

/** The campaign of RG69 point 3: its title, its deliverables and its period; never an amount (D78). */
export function campaignTextOf(
  invitation: Invitation,
  t: Translate,
  words: AcceptanceWords,
): string {
  if (!hasCampaign(invitation)) {
    return t("facts.noCampaign");
  }
  const parts = [invitation.campaignTitle ?? t("facts.untitled")];
  if (invitation.campaignDeliverables.length > 0) {
    parts.push(
      words.list(
        invitation.campaignDeliverables.map(
          (item) =>
            `${item.quantity} × ${words.network(item.networkCode)} · ${words.format(item.formatCode)}`,
        ),
      ),
    );
  }
  if (
    invitation.campaignStartsOn !== null &&
    invitation.campaignEndsOn !== null
  ) {
    parts.push(
      t("facts.period", {
        start: words.civilDate(invitation.campaignStartsOn),
        end: words.civilDate(invitation.campaignEndsOn),
      }),
    );
  }
  return parts.join(" · ");
}

/** The other party in its state of visibility (RG61): the creator's alias and line, or the brand's name, sector and size. */
function otherPartyOf(
  invitation: Invitation,
  t: Translate,
  words: AcceptanceWords,
): Pick<InvitationFact, "label" | "value" | "note"> {
  if (invitation.side === "advertiser") {
    const name =
      invitation.creatorAlias === null
        ? t("facts.creatorErased")
        : t("facts.creatorAlias", { alias: invitation.creatorAlias });
    return {
      label: t("facts.creator"),
      value: [name, invitation.creatorHeadline]
        .filter((part): part is string => part !== null && part !== "")
        .join(" · "),
      note: t("facts.creatorNote"),
    };
  }
  const sector =
    invitation.brandSectorCode === null
      ? null
      : words.sector(invitation.brandSectorCode);
  const size =
    invitation.brandSizeBand === null
      ? null
      : words.size(invitation.brandSizeBand);
  return {
    label: t("facts.brand"),
    value: [invitation.brandName ?? t("facts.brandErased"), sector, size]
      .filter((part): part is string => part !== null)
      .join(" · "),
    note: t("facts.brandNote"),
  };
}

/** The facts of RG69 points 2 to 4, in order: who proposes, the campaign, its remuneration (D128), the other party. */
export function invitationFactsOf(
  invitation: Invitation,
  t: Translate,
  words: AcceptanceWords,
): InvitationFact[] {
  const agent = agentOf(invitation.ownerFirstName, t);
  return [
    {
      point: "proposer",
      label: t("facts.proposer"),
      value:
        invitation.ownerFirstName === null
          ? t("facts.proposerUnnamed")
          : t("facts.proposerNamed", { agent: invitation.ownerFirstName }),
      note: null,
    },
    {
      point: "campaign",
      label: t("facts.campaign"),
      value: campaignTextOf(invitation, t, words),
      note: null,
    },
    {
      point: "remuneration",
      label: t("facts.remuneration"),
      value: t("facts.remunerationValue", { agent }),
      note: null,
    },
    { point: "otherParty", ...otherPartyOf(invitation, t, words) },
  ];
}

/** The written reason of RG69 point 5: the initiator's own text, quoted, and who wrote it (line F, option b). */
export function reasonOf(
  invitation: Pick<Invitation, "reasonText" | "reasonAuthor">,
  t: Translate,
): { text: string | null; attribution: string | null } {
  if (invitation.reasonText === null || invitation.reasonText.trim() === "") {
    return { text: null, attribution: null };
  }
  return {
    text: invitation.reasonText,
    attribution:
      invitation.reasonAuthor === null
        ? null
        : t(`facts.reasonBy.${invitation.reasonAuthor}`),
  };
}

export type Outcome = {
  point: "ifAccept" | "ifDecline" | "ifSilent";
  key: "accept" | "decline" | "silent";
  title: string;
  text: string;
};

/** The three outcomes of RG69 points 6 to 8: never an e-mail nor a phone, the agent named, the deadline of the base. */
export function outcomesOf(
  invitation: Invitation,
  t: Translate,
  words: Pick<AcceptanceWords, "day">,
): Outcome[] {
  const agent = agentOf(invitation.ownerFirstName, t);
  return [
    {
      point: "ifAccept",
      key: "accept",
      title: t("outcomes.accept.title"),
      text: t("outcomes.accept.text", { agent }),
    },
    {
      point: "ifDecline",
      key: "decline",
      title: t("outcomes.decline.title"),
      text: t("outcomes.decline.text", { side: invitation.side }),
    },
    {
      point: "ifSilent",
      key: "silent",
      title: t("outcomes.silent.title"),
      text:
        invitation.expiresAt === null
          ? t("outcomes.silent.textNoDate")
          : t("outcomes.silent.text", {
              date: words.day(invitation.expiresAt),
            }),
    },
  ];
}

/** The version and day of the CGU in force, as the imposed label of the box names them (RG70). */
export function invitationTermsLabelOf(
  terms: NonNullable<Invitation["terms"]>,
  locale: string,
  timeZone?: string,
): { version: string; date: string } {
  return {
    version: terms.label,
    date: dayTextOf(terms.effectiveFrom, locale, timeZone),
  };
}

/** The title of the invitation: its reference when the base gives one (RG69 point 1). */
export function invitationTitleOf(
  reference: string | null,
  t: Translate,
): string {
  return reference === null ? t("titleNoReference") : t("title", { reference });
}

/**
 * How a refusal of the acceptance is told: the CGU changed (the screen reads the new version, box unticked), the
 * introduction moved on (the card is read again), or anything else (the box stays ticked, « Réessayer »).
 */
export type AcceptanceFailure = "stale_terms" | "unavailable" | "failed";

export function acceptanceFailureOf(refusal: {
  code?: string;
  issues?: readonly string[];
}): AcceptanceFailure {
  const issues = refusal.issues ?? [];
  switch (refusal.code) {
    case "conflict":
      if (issues.includes(STALE_TERMS_ISSUE)) {
        return "stale_terms";
      }
      return issues.includes(INTRODUCTION_UNAVAILABLE_ISSUE)
        ? "unavailable"
        : "failed";
    case "terms_acceptance_required":
      return "stale_terms";
    case "not_found":
      return "unavailable";
    default:
      // `validation_failed` (the box reached the door unticked, ACCEPTANCE_NOT_CONFIRMED_ISSUE) included
      return "failed";
  }
}

/** How a refusal of the decline is told: the introduction moved on, or anything else (the choice is kept). */
export type DeclineFailure = "unavailable" | "failed";

export function declineFailureOf(refusal: {
  code?: string;
  issues?: readonly string[];
}): DeclineFailure {
  const issues = refusal.issues ?? [];
  return refusal.code === "not_found" ||
    (refusal.code === "conflict" &&
      issues.includes(INTRODUCTION_UNAVAILABLE_ISSUE))
    ? "unavailable"
    : "failed";
}

export function isDeclineReason(code: string): code is DeclineReasonCode {
  return (DECLINE_REASON_CODES as readonly string[]).includes(code);
}

/** List B in its order (RG89): `other` is « je préfère ne pas dire », never a comment. */
export function declineOptionsOf(
  t: Translate,
): { code: DeclineReasonCode; label: string }[] {
  return DECLINE_REASON_CODES.map((code) => ({
    code,
    label: t(`declineForm.reasons.${code}`),
  }));
}

/** The text of a stage that no longer awaits an answer, and the date of the member's own acceptance when waiting. */
export function stageTextOf(
  stage: Exclude<AcceptanceStage, "invitation" | "revealed">,
  card: Pick<IntroductionCard, "acceptedAt">,
  t: Translate,
  words: Pick<AcceptanceWords, "day">,
): { title: string; text: string; note: string | null } {
  if (stage === "waiting") {
    return {
      title: t("waiting.title"),
      text:
        card.acceptedAt === null
          ? t("waiting.textNoDate")
          : t("waiting.text", { date: words.day(card.acceptedAt) }),
      note: t("waiting.note"),
    };
  }
  return { title: t(`${stage}.title`), text: t(`${stage}.text`), note: null };
}

export type RevealedLine = { network: string; followers: string | null };

export type RevealedView = {
  partyLabel: string;
  name: string;
  /** The brand's contact as the creator reads it (03 C(9)): its first name, nothing else. */
  interlocutor: string | null;
  /** The creator's networks as the brand reads them (layer I, after the reveal only); no link is drawn (D46). */
  lines: RevealedLine[];
};

function nameOfNetworks(networks: readonly RevealedNetwork[]): string | null {
  const primary = networks.find((line) => line.isPrimary) ?? networks[0];
  return primary === undefined ? null : (primary.pseudonym ?? primary.handle);
}

/** What the reveal shows of the other party: the creator's name and networks, or the brand and its contact's first name. */
export function revealedViewOf(
  revealed: RevealedParty,
  card: Pick<IntroductionCard, "brandName" | "creatorAlias">,
  t: Translate,
  words: Pick<AcceptanceWords, "network">,
): RevealedView {
  if (revealed.side === "advertiser") {
    return {
      partyLabel: t("revealed.creator"),
      name:
        nameOfNetworks(revealed.networks) ??
        card.creatorAlias ??
        t("revealed.creatorErased"),
      interlocutor: null,
      lines: revealed.networks.flatMap((line) => {
        const handle = line.handle ?? line.pseudonym;
        return handle === null
          ? []
          : [
              {
                network: t("revealed.handle", {
                  network: words.network(line.networkCode),
                  handle,
                }),
                followers:
                  line.followersCount === null
                    ? null
                    : t("revealed.followers", { count: line.followersCount }),
              },
            ];
      }),
    };
  }
  return {
    partyLabel: t("revealed.brand"),
    name: card.brandName ?? t("revealed.brandErased"),
    interlocutor:
      revealed.interlocutorFirstName === null
        ? null
        : t("revealed.interlocutor", { name: revealed.interlocutorFirstName }),
    lines: [],
  };
}
