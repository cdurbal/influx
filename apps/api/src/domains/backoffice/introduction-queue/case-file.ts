// The case file of an introduction of queue 8, assembled from what the doors and the agent's reads returned
// (archives/jalons/l4c/modele.md §2; 11 RG32, RG33; l4c-fiche invariants 5, 10, 11). Pure: no read, no write.
// - Block 1: the review context door (0421) and the queue columns; block 2: the brand (brandRecordOf, the
//   contact by first name and role only, never an e-mail, a phone number nor a link, D46); block 3: the creator
//   (creatorRecordOf with its exact figures, badges, availability; neither city nor link, RUD-03); block 4: the
//   submissions, RAW (invariant 10: never trimmed, neutralised nor cut).
// - D78 removals: no tariff, proposed tariff, gap, range nor budget band is read, so none can be served.
// - The alerts of the API inform, they never refuse: a direct contact by type and position, both parties
//   sought, a suspended account, figures older than 90 days, a campaign closed or unpublished.
// - The id of a submitter is turned into a side and never served.
import {
  INTRODUCTION_STALE_FIGURES_DAYS,
  type IntroductionAlert,
  type IntroductionCase,
  type IntroductionProposal,
  type IntroductionSubmission,
} from "@influx/contracts/backoffice-introductions";
import type { BrandRecord } from "../account-brand/repository.ts";
import type { CreatorRecord } from "../account-creator/repository.ts";
import { submissionContactFindings } from "../queues/entry-alerts.ts";
import {
  isoOf,
  type BadgeRow,
  type IntroductionOpening,
} from "./repository.ts";

type Json = Record<string, unknown>;

function objectOf(value: unknown): Json | null {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as Json)
    : null;
}

function stringOf(value: unknown): string | null {
  return typeof value === "string" ? value : null;
}

function countOf(value: unknown): number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0
    ? value
    : 0;
}

function countsOf(value: unknown): { reasonCode: string; count: number }[] {
  const source = objectOf(value) ?? {};
  return Object.entries(source)
    .map(([reasonCode, n]) => ({ reasonCode, count: countOf(n) }))
    .sort((a, b) => a.reasonCode.localeCompare(b.reasonCode));
}

function termsOf(value: unknown): IntroductionCase["advertiser"]["terms"] {
  const terms = objectOf(value);
  const versionId = stringOf(terms?.version_id);
  return terms === null || versionId === null
    ? null
    : {
        versionId,
        versionLabel: stringOf(terms.version_label),
        locale: stringOf(terms.locale),
        effectiveFrom: isoOf(terms.effective_from),
      };
}

function historyOf(value: unknown): IntroductionCase["advertiser"]["history"] {
  const history = objectOf(value) ?? {};
  return {
    total: countOf(history.total),
    open: countOf(history.open),
    revealed: countOf(history.revealed),
    rejected: countOf(history.rejected),
    withdrawn: countOf(history.withdrawn),
    expired: countOf(history.expired),
    invited: countOf(history.invited),
    accepted: countOf(history.accepted),
    declined: countOf(history.declined),
    rejectedByReason: countsOf(history.rejected_by_reason),
    declinedByReason: countsOf(history.declined_by_reason),
  };
}

/** Block 4: the submissions as the door returned them, their texts untouched; the submitter as a side. */
export function submissionsOf(
  opening: IntroductionOpening,
): IntroductionSubmission[] {
  return opening.submissions.map((submission) => ({
    id: submission.id,
    side:
      submission.submitted_by_account_id === opening.advertiserAccountId
        ? "advertiser"
        : "creator",
    kind: submission.kind,
    attemptNo: submission.attempt_no,
    pitch: submission.pitch,
    concept: submission.concept,
    acceptsGift: submission.accepts_gift,
    availableOnPeriod: submission.available_on_period,
    createdAt: isoOf(submission.created_at) ?? submission.created_at,
    formats: (submission.formats ?? []).map((format) => ({
      networkCode: format.network_code,
      formatCode: format.format_code,
    })),
  }));
}

/** The alerts of modele §2, in a fixed order: contacts, both sought, suspended, stale figures, campaign. */
export function caseAlertsOf(input: {
  submissions: readonly IntroductionSubmission[];
  advertiserActive: boolean;
  creatorActive: boolean;
  networks: readonly { id: string; measuredAt: string | null }[];
  campaignStatus: string | null;
  now: string;
}): IntroductionAlert[] {
  const alerts: IntroductionAlert[] = [];
  for (const submission of input.submissions) {
    for (const field of ["pitch", "concept"] as const) {
      const findings = submissionContactFindings(submission[field]);
      if (findings.length > 0) {
        alerts.push({
          code: "direct_contact",
          submissionId: submission.id,
          field,
          findings: findings.map((finding) => ({
            signal: finding.signal,
            start: finding.start,
            end: finding.end,
          })),
        });
      }
    }
  }
  const sides = new Set(input.submissions.map((submission) => submission.side));
  if (sides.size > 1) alerts.push({ code: "both_sought" });
  if (!input.advertiserActive) {
    alerts.push({ code: "party_suspended", side: "advertiser" });
  }
  if (!input.creatorActive) {
    alerts.push({ code: "party_suspended", side: "creator" });
  }
  const limit =
    Date.parse(input.now) - INTRODUCTION_STALE_FIGURES_DAYS * 86_400_000;
  for (const network of input.networks) {
    if (network.measuredAt !== null && Date.parse(network.measuredAt) < limit) {
      alerts.push({
        code: "stale_figures",
        networkId: network.id,
        measuredAt: network.measuredAt,
      });
    }
  }
  if (input.campaignStatus !== null && input.campaignStatus !== "published") {
    alerts.push({ code: "campaign_closed", status: input.campaignStatus });
  }
  return alerts;
}

export type CaseFileParts = {
  context: Json;
  opening: IntroductionOpening;
  owner: { accountId: string; displayName: string | null } | null;
  brand: BrandRecord | null;
  brandBadges: readonly BadgeRow[];
  creator: CreatorRecord;
  creatorBadges: readonly BadgeRow[];
  availability: {
    band: "lt_2w" | "lt_1m" | "full" | null;
    declaredAt: string | null;
  };
  now: string;
};

/** The four blocks and the context, as the contract serves them. */
/**
 * L4E-07 (modele §1; 13 RG63): what a decided INFLUXX proposal says of itself to an agent or an administrator, read in
 * the review context: its state, whether it was revealed and, once withdrawn, when and why. Null for any other origin.
 * The reason is the staff's: a member never reads it (CA37).
 */
export function proposalStateOf(context: Json): IntroductionProposal | null {
  if (context.origin !== "influx_proposal") {
    return null;
  }
  const withdrawal = objectOf(context.withdrawal);
  const reason = withdrawal === null ? null : stringOf(withdrawal.reason);
  return {
    status: context.status as IntroductionProposal["status"],
    revealed: context.revealed === true,
    withdrawal:
      withdrawal === null || reason === null
        ? null
        : { at: isoOf(withdrawal.at), reason },
  };
}

export function caseFileOf(parts: CaseFileParts): IntroductionCase {
  const { context } = parts;
  const advertiser = objectOf(context.advertiser) ?? {};
  const creator = objectOf(context.creator) ?? {};
  const campaign = objectOf(context.campaign);
  const submissions = submissionsOf(parts.opening);
  const advertiserActive = advertiser.active === true;
  const creatorActive = creator.active === true;
  const networks = parts.creator.networks.map((network) => ({
    id: network.id,
    networkCode: network.networkCode,
    isPrimary: network.isPrimary,
    handle: network.handle,
    pseudonym: network.pseudonym,
    followers: network.followers,
    postsLast30Days: network.postsLast30Days,
    avgComments: network.avgComments,
    engagementRateBp: network.engagementRateBp,
    measuredAt: network.measuredAt,
    source: network.source,
  }));
  const campaignStatus = campaign === null ? null : stringOf(campaign.status);
  return {
    id: String(context.id),
    reference: String(context.reference),
    origin: context.origin as IntroductionCase["origin"],
    status: context.status as IntroductionCase["status"],
    createdAt: isoOf(context.created_at) ?? parts.now,
    slaDueAt: isoOf(context.sla_due_at),
    overdue: context.overdue === true,
    decidedAt: isoOf(context.decided_at),
    rejectionReasonCode: stringOf(context.rejection_reason_code),
    owner: parts.owner,
    campaign:
      campaign === null || stringOf(campaign.id) === null
        ? null
        : {
            id: String(campaign.id),
            title: stringOf(campaign.title),
            reference: stringOf(campaign.reference),
            status: campaignStatus ?? "",
          },
    advertiser: {
      tradingName: stringOf(advertiser.trading_name),
      active: advertiserActive,
      terms: termsOf(advertiser.terms),
      history: historyOf(advertiser.history),
      contact: {
        firstName: parts.brand?.contact.firstName ?? null,
        role: parts.brand?.contact.role ?? null,
      },
      profile:
        parts.brand === null
          ? null
          : {
              status: parts.brand.profile.status,
              completenessPercent: parts.brand.profile.completenessPercent,
              primarySector: parts.brand.profile.primarySector,
            },
      badges: [...parts.brandBadges],
    },
    creator: {
      alias: stringOf(creator.alias) ?? parts.creator.identity.alias,
      active: creatorActive,
      terms: termsOf(creator.terms),
      history: historyOf(creator.history),
      legalFirstName: parts.creator.identity.legalFirstName,
      legalLastName: parts.creator.identity.legalLastName,
      networks,
      topics: {
        primary: parts.creator.topics.primary,
        secondary: [...parts.creator.topics.secondary],
      },
      availability: parts.availability,
      badges: [...parts.creatorBadges],
    },
    submissions,
    alerts: caseAlertsOf({
      submissions,
      advertiserActive,
      creatorActive,
      networks,
      campaignStatus,
      now: parts.now,
    }),
  };
}
