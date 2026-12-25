// Queue 8, « mises en relation à valider », the decision screen in words (docs/mvp/11 RG27 to RG37; 13 RG32, RG33;
// 15 C1, C2; 17b §2.5, §3.1; archives/jalons/l4c/modele.md §2, §3; L4C-05). Pure functions, outside the components. No rule is
// decided here (apps/api says who holds the entry, what the file holds and which alerts stand; the database refuses
// what is not allowed): this module adapts the opening to the frame the claimed queues share and words what the five
// blocks say. The texts the members wrote are not passed through here at all: they are served raw and drawn raw
// (invariant 10). No amount, no tariff, no range, no budget band, no contact detail anywhere (D46, D48, D78).
import type {
  IntroductionAlert,
  IntroductionBrand,
  IntroductionCase,
  IntroductionCreator,
  IntroductionProposal,
  IntroductionSubmission,
  OpenIntroductionResponse,
} from "@influx/contracts/backoffice-introductions";
import type { IdentifiedNetwork } from "@influx/contracts/identified-creator-search";
import { messages } from "@/messages/fr";
import { badgeName, networkName } from "./account-badges-view";
import {
  claimedModeOf,
  type ClaimedView,
  type HeadFact,
} from "./claimed-entry-view";
import {
  formatWords,
  networkExactWords,
  sectorWords,
  topicWords,
} from "./identified-search-view";
import {
  INTRODUCTION_LIST,
  originWords,
  reasonWords,
} from "./introduction-queue-view";
import { holdingFacts } from "./queue-review-view";
import { plainText } from "./team-selection-view";
import { formatDate, formatDateTime, formatTime } from "./view-model";

const t = messages.introductionReview;

export { INTRODUCTION_LIST };

/** What the decision screen reads of an opening: the frame's view, plus the file of the two parties (or none). */
export type IntroductionReviewView = ClaimedView & {
  /** Null once the introduction is decided: the accounts are not read any more (modele §3). */
  case: IntroductionCase | null;
  /** A proposal of INFLUXX has no deadline: `slaDueAt` then holds the creation instant, and the line says nothing. */
  hasDeadline: boolean;
  /** L4E-07: what a decided INFLUXX proposal says of itself (revealed, withdrawn), so that it can be withdrawn. */
  proposal: IntroductionProposal | null;
};

/**
 * Which of the two parties starts folded under 1 280 px (17b §3.1, variant 1 024 to 1 280): the one the agent does not
 * examine first. A candidature examines the creator, so the brand folds; a contact request examines the brand, so the
 * creator folds; a proposal of INFLUXX (L4E) folds neither. A pure function of the origin: no width is read.
 */
export function foldedPartiesOf(origin: string): {
  brand: boolean;
  creator: boolean;
} {
  return {
    brand: origin === "creator_application",
    creator: origin === "brand_contact_request",
  };
}

/** The statuses an introduction can still be decided in. */
const OPEN_STATUSES: ReadonlySet<string> = new Set([
  "pending_review",
  "in_review",
]);

/**
 * The opening of queue 8 in the shape the claimed queues share. The answer carries no identifier of the entry
 * when it is closed (no file), so the screen gives the one it opened. `reviewToken` is only the mark of the holder
 * (present when the claim is the caller's, which is what makes the screen decide): the database checks the live
 * claim at every decision (55P03).
 */
export function introductionViewOf(
  data: OpenIntroductionResponse,
  id: string,
): IntroductionReviewView {
  const file = data.case;
  const mine = data.outcome === "claimed" || data.outcome === "held";
  const at = file?.createdAt ?? data.asOf;
  return {
    asOf: data.asOf,
    outcome: data.outcome,
    reviewToken: mine ? id : null,
    entry: {
      id: file?.id ?? id,
      state:
        file !== null && OPEN_STATUSES.has(file.status) ? "open" : "closed",
      slaDueAt: file?.slaDueAt ?? at,
      escalateAt: null,
      overdue: file?.overdue ?? false,
      claim: {
        holder: data.holder,
        claimedAt: data.claimedAt,
        claimExpiresAt: data.claimExpiresAt,
        heldByCaller: mine,
      },
      lastForcedRelease: null,
    },
    case: file,
    hasDeadline: file?.slaDueAt != null,
    proposal: data.proposal ?? null,
  };
}

/** The name of the entry: its reference, a label of the base; empty, the frame says « Entrée sans nom ». */
export function entryTitle(view: IntroductionReviewView): string {
  return view.case === null ? "" : plainText(view.case.reference);
}

/** What the entry is, at the head of the line of facts: its origin, then when it was created. */
export function entrySubtitle(view: IntroductionReviewView): string {
  return view.case === null
    ? t.heading
    : t.facts.what(
        originWords(view.case.origin),
        formatDate(view.case.createdAt),
      );
}

/**
 * The line of facts of the head (E05.1-S05): what the entry is, the deadline and its lateness while it is open,
 * then who holds it, in the words of the line: « Vous avez pris cette entrée en charge à … », « déjà prise en
 * charge par … depuis … ».
 */
export function introductionFacts(view: IntroductionReviewView): HeadFact[] {
  const facts: HeadFact[] = [{ text: entrySubtitle(view) }];
  const open = view.entry.state === "open";
  if (open && view.hasDeadline) {
    facts.push(...holdingFacts(view.entry, view.asOf, "closed"));
  } else if (open) {
    facts.push({ text: t.facts.noDeadline });
  }
  const mode = claimedModeOf(view);
  const { claim } = view.entry;
  if (mode === "deciding") {
    facts.push({
      text: t.facts.byMe(formatTime(claim.claimedAt ?? view.asOf)),
    });
  } else if (mode === "readOnly" && claim.holder !== null) {
    const name = claim.holder.displayName;
    facts.push({
      text:
        name === null || claim.claimedAt === null
          ? t.facts.byOtherUnknown
          : t.facts.byOther(plainText(name), formatTime(claim.claimedAt)),
    });
  }
  return facts;
}

// --- The five blocks, in words ------------------------------------------------------------------------------

/** A line of a property list as the blocks draw it. */
export type Line = { label: string; value: string; empty?: boolean };

function textOrNone(text: string | null, none: string): Line["value"] {
  return text === null || plainText(text).trim() === ""
    ? none
    : plainText(text);
}

export function statusWords(status: string): string {
  return t.situation.statuses[status] ?? status;
}

function campaignStateWords(status: string): string {
  return t.situation.campaignStates[status] ?? status;
}

/** Block ①: the introduction itself. */
export function situationLines(view: IntroductionReviewView): Line[] {
  const file = view.case;
  if (file === null) {
    return [];
  }
  const s = t.situation;
  const { claim } = view.entry;
  const campaign =
    file.campaign === null
      ? s.noCampaign
      : s.campaignLine(
          textOrNone(file.campaign.title, s.untitledCampaign),
          file.campaign.reference === null
            ? null
            : plainText(file.campaign.reference),
          campaignStateWords(file.campaign.status),
        );
  const holderName =
    claim.holder?.displayName == null
      ? s.holderUnknown
      : plainText(claim.holder.displayName);
  const lock =
    claim.holder === null && !claim.heldByCaller
      ? s.holderFree
      : claim.heldByCaller
        ? s.holderMe(formatTime(claim.claimedAt ?? view.asOf))
        : s.holderOther(
            holderName,
            claim.claimedAt === null ? "—" : formatTime(claim.claimedAt),
          );
  const lines: Line[] = [
    { label: s.reference, value: plainText(file.reference) },
    { label: s.origin, value: originWords(file.origin) },
    { label: s.status, value: statusWords(file.status) },
    { label: s.createdAt, value: formatDateTime(file.createdAt) },
    {
      label: s.deadline,
      value:
        file.slaDueAt === null
          ? s.noDeadline
          : `${formatDateTime(file.slaDueAt)}${file.overdue ? ` — ${s.overdue}` : ""}`,
    },
    { label: s.campaign, value: campaign },
    { label: s.holder, value: lock },
  ];
  if (file.owner !== null) {
    lines.push({
      label: s.owner,
      value: textOrNone(file.owner.displayName, s.holderUnknown),
    });
  }
  return lines;
}

export type HistoryLine = { label: string; value: string };

type History = IntroductionBrand["history"];

/** The history of a party in counts, then by typed reason (never a sector, RG84). */
export function historyLines(history: History): {
  counts: HistoryLine[];
  rejected: HistoryLine[];
  declined: HistoryLine[];
} {
  const h = t.history;
  const count = (label: string, value: number): HistoryLine => ({
    label,
    value: String(value),
  });
  return {
    counts: [
      count(h.open, history.open),
      count(h.revealed, history.revealed),
      count(h.rejected, history.rejected),
      count(h.withdrawn, history.withdrawn),
      count(h.expired, history.expired),
      count(h.invited, history.invited),
      count(h.accepted, history.accepted),
      count(h.declined, history.declined),
    ],
    rejected: history.rejectedByReason.map((row) => ({
      label: reasonWords(row.reasonCode),
      value: String(row.count),
    })),
    declined: history.declinedByReason.map((row) => ({
      label: reasonWords(row.reasonCode),
      value: String(row.count),
    })),
  };
}

function termsWords(
  terms: IntroductionBrand["terms"],
  none: string,
  yes: string,
): string {
  if (terms === null) {
    return none;
  }
  return terms.versionLabel === null
    ? yes
    : `${yes} — ${plainText(terms.versionLabel)}`;
}

type PartyBadge = IntroductionBrand["badges"][number];

/** A badge in words: its name, since when, and that it is to be examined again (the state is written). */
export function badgeLines(
  badges: readonly PartyBadge[],
  networks: IntroductionCreator["networks"],
): string[] {
  return badges.map((badge) => {
    const network =
      badge.networkId === null
        ? null
        : (networks.find((row) => row.id === badge.networkId) ?? null);
    return t.creator.badgeLine(
      badgeName({
        level: badge.level,
        networkCode: network?.networkCode ?? null,
      }),
      formatDate(badge.grantedAt),
      badge.state === "to_refresh",
    );
  });
}

/** Block ②: the brand, as the base serves it (a contact by first name and role, never an address). */
export function brandLines(brand: IntroductionBrand): Line[] {
  const b = t.brand;
  const contact = b.contactLine(
    brand.contact.firstName === null
      ? null
      : plainText(brand.contact.firstName),
    brand.contact.role === null ? null : plainText(brand.contact.role),
  );
  const lines: Line[] = [
    {
      label: b.name,
      value: textOrNone(brand.tradingName, b.unknownName),
    },
    {
      label: b.sector,
      value:
        brand.profile?.primarySector == null
          ? t.notProvided
          : sectorWords(brand.profile.primarySector),
      empty: brand.profile?.primarySector == null,
    },
    {
      label: b.contact,
      value: contact === "" ? t.notProvided : contact,
      empty: contact === "",
    },
    { label: b.account, value: brand.active ? b.active : b.suspended },
    {
      label: b.terms,
      value: termsWords(brand.terms, b.noTerms, b.terms),
    },
  ];
  if (brand.profile !== null) {
    lines.push({
      label: b.profile,
      value: b.profileLine(
        brand.profile.status,
        brand.profile.completenessPercent,
      ),
    });
  }
  return lines;
}

/** The badges of a brand, in words (a brand's badge carries no network). */
export function brandBadges(brand: IntroductionBrand): string[] {
  return badgeLines(brand.badges, []);
}

/** The exact line of a network of the creator: figures with their date and source, nothing estimated. */
export function creatorNetworkLine(
  network: IntroductionCreator["networks"][number],
): string {
  const exact: IdentifiedNetwork = {
    network: network.networkCode,
    isPrimary: network.isPrimary,
    pseudonym: network.pseudonym,
    handle: network.handle,
    profileUrl: null,
    followers: network.followers,
    postsLast30Days: network.postsLast30Days,
    avgComments: network.avgComments,
    engagementBp: network.engagementRateBp,
    measuredAt: network.measuredAt,
    source: network.source,
    badge: null,
  };
  return networkExactWords(exact);
}

/** The handle of a network, as the creator wrote it: a real name of the identified view, plain text. */
export function creatorHandleWords(
  network: IntroductionCreator["networks"][number],
): string | null {
  const handle = network.handle ?? network.pseudonym;
  return handle === null || plainText(handle).trim() === ""
    ? null
    : plainText(handle);
}

/** Block ③: the creator, identified (real name, exact figures); the logged read is the frame's. */
export function creatorLines(creator: IntroductionCreator): Line[] {
  const c = t.creator;
  const first =
    creator.legalFirstName === null ? "" : plainText(creator.legalFirstName);
  const last =
    creator.legalLastName === null ? "" : plainText(creator.legalLastName);
  const name = `${first} ${last}`.trim();
  const topics = [
    ...(creator.topics.primary === null ? [] : [creator.topics.primary]),
    ...creator.topics.secondary,
  ].map(topicWords);
  const band = creator.availability.band;
  const availability = messages.anonymousProfile.availability;
  return [
    { label: c.realName, value: name === "" ? c.noName : name },
    { label: c.alias, value: textOrNone(creator.alias, c.noAlias) },
    {
      label: c.topics,
      value: topics.length === 0 ? c.noTopic : topics.join(", "),
    },
    {
      label: c.availability,
      value:
        band === null
          ? c.notDeclared
          : c.availabilityLine(
              availability[band] ?? band,
              creator.availability.declaredAt === null
                ? null
                : formatDate(creator.availability.declaredAt),
            ),
    },
    { label: c.account, value: creator.active ? c.active : c.suspended },
    {
      label: messages.introductionReview.brand.terms,
      value: termsWords(
        creator.terms,
        messages.introductionReview.brand.noTerms,
        messages.introductionReview.brand.terms,
      ),
    },
  ];
}

// --- The texts, as written (block ④) ------------------------------------------------------------------------

export type WrittenView = {
  id: string;
  heading: string;
  attempt: string | null;
  /** The text as the member wrote it: never modified, never cut (invariant 10). */
  pitch: string;
  concept: string | null;
  facts: Line[];
  formats: string[];
};

/** A submission for the block: its words around the raw texts, which are handed over as they are. */
export function writtenOf(submission: IntroductionSubmission): WrittenView {
  const w = t.written;
  const yesNo = (value: boolean | null): string | null =>
    value === null ? null : value ? w.yes : w.no;
  const facts: Line[] = [];
  const gift = yesNo(submission.acceptsGift);
  if (gift !== null) {
    facts.push({ label: w.gift, value: gift });
  }
  const period = yesNo(submission.availableOnPeriod);
  if (period !== null) {
    facts.push({ label: w.period, value: period });
  }
  const date = formatDateTime(submission.createdAt);
  return {
    id: submission.id,
    heading:
      submission.side === "advertiser" ? w.advertiser(date) : w.creator(date),
    attempt:
      submission.attemptNo === null ? null : w.attempt(submission.attemptNo),
    pitch: submission.pitch,
    concept: submission.concept,
    facts,
    formats: submission.formats.map(
      (format) =>
        `${networkName(format.networkCode)} · ${formatWords(format.formatCode)}`,
    ),
  };
}

// --- The alerts (block ⑤) ------------------------------------------------------------------------------------

export type AlertLine = {
  key: string;
  code: IntroductionAlert["code"];
  text: string;
};

const DAY_MS = 86_400_000;

/** The alerts of the API in words: they inform, none refuses (modele §2); a contact by type and position only. */
export function alertLines(file: IntroductionCase, asOf: string): AlertLine[] {
  const a = t.alerts;
  return file.alerts.map((alert, index): AlertLine => {
    const key = `${alert.code}:${index}`;
    switch (alert.code) {
      case "direct_contact": {
        const submission = file.submissions.find(
          (row) => row.id === alert.submissionId,
        );
        const signals = [...new Set(alert.findings.map((f) => f.signal))]
          .map((signal) => messages.queueReview.alerts.signals[signal])
          .join(", ");
        const where = `${
          submission === undefined
            ? ""
            : `${t.written.sides[submission.side] ?? submission.side} · `
        }${a.fields[alert.field] ?? alert.field}`;
        const places = alert.findings
          .map((finding) => `${finding.start + 1}–${finding.end}`)
          .join(", ");
        return {
          key,
          code: alert.code,
          text: a.contact(signals, a.location(where, places)),
        };
      }
      case "both_sought":
        return { key, code: alert.code, text: a.bothSought };
      case "party_suspended":
        return { key, code: alert.code, text: a.suspended(alert.side) };
      case "stale_figures": {
        const network = file.creator.networks.find(
          (row) => row.id === alert.networkId,
        );
        const days =
          alert.measuredAt === null
            ? null
            : Math.max(
                0,
                Math.floor(
                  (Date.parse(asOf) - Date.parse(alert.measuredAt)) / DAY_MS,
                ),
              );
        return {
          key,
          code: alert.code,
          text: a.stale(
            network === undefined ? "—" : networkName(network.networkCode),
            alert.measuredAt === null ? null : formatDate(alert.measuredAt),
            days,
          ),
        };
      }
      case "campaign_closed":
        return {
          key,
          code: alert.code,
          text: a.campaign(campaignStateWords(alert.status)),
        };
    }
  });
}
