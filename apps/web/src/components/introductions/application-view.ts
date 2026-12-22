// The view of the creator's application (docs/mvp/11 RG45 to RG53, RG63, RG86; 09 RG8, RG80; 13 RG67, RG70; 17 §5.6,
// C6 and C7; D45, D48, D78; jalons/l4b line 06; maquette mise-en-relation.js, validated in F): pure functions, outside
// the components (CLAUDE.md §5). They read what the API answered and say what the block of the record draws (open,
// blocked with one message per condition not met, paused, closed), what the form asks before it leaves, what a draft
// and an application carry, and how a refusal is told. Nothing is decided here: the five conditions, the formats in
// common, the caps and the contact signals are the base's; the length bounds are the contract's. No price, no amount,
// no rate, no net estimate (D48, D78).
import type { REMUNERATION_KINDS } from "@influx/contracts/campaign";
import type { CreatorPreviewResponse } from "@influx/contracts/creator-projection";
import {
  CONCEPT_MAX_CHARACTERS,
  FORMAT_NOT_OFFERED_ISSUE,
  INTRODUCTION_TEXT_ISSUE,
  PITCH_MAX_CHARACTERS,
  PITCH_MIN_CHARACTERS,
  STALE_TERMS_ISSUE,
  type ApplicationBody,
  type ApplicationDraft,
  type ApplicationDraftBody,
  type ApplicationEligibilityResponse,
  type ApplicationResponse,
  type ContactSignalFinding,
  type Counter,
  type SubmissionFormat,
} from "@influx/contracts/introductions";
import { countCharacters } from "@/components/member/ui/text-limits";
import { provisionalReferenceOf, type Load } from "./introductions-view";

type RemunerationKind = (typeof REMUNERATION_KINDS)[number];

/** The cap of the creator's active applications (P1), the counter of RG63. */
const ACTIVE_CAP = "application_max_active_per_creator";

/** One condition of RG46 not met, with the one value its message names. */
export type ApplyBlocker =
  | { kind: "profileDraft" }
  | { kind: "accountInactive" }
  | { kind: "noFormat" }
  | { kind: "verifiedOnly"; networks: readonly string[] }
  | { kind: "alreadyApplied"; appliedAt: string | null }
  | { kind: "activeCap"; cap: number }
  | { kind: "dailyCap"; cap: number | null; releasesAt: string | null }
  | { kind: "campaignAttempts" }
  | { kind: "closed" };

/** The active applications as the base counts them (RG63); null when it was not served. */
export function activeCounterOf(
  counters: readonly Counter[],
): { used: number; cap: number } | null {
  const counter = counters.find((item) => item.capKey === ACTIVE_CAP);
  return counter === undefined
    ? null
    : { used: counter.used, cap: counter.cap };
}

/**
 * Every condition not met, in the order of RG46, each with its own message (« un bouton désactivé sans explication est
 * un défaut »). A cap names the one the base says is reached, and its figure read from the counters.
 */
export function blockersOf(
  eligibility: ApplicationEligibilityResponse,
): ApplyBlocker[] {
  const capOf = (key: string): number | null =>
    eligibility.counters.find((counter) => counter.capKey === key)?.cap ?? null;
  const blockers: ApplyBlocker[] = [];
  for (const condition of eligibility.conditions) {
    if (condition.met) {
      continue;
    }
    switch (condition.reason) {
      case "profile_not_published":
        blockers.push({ kind: "profileDraft" });
        break;
      case "account_not_active":
        blockers.push({ kind: "accountInactive" });
        break;
      case "no_common_format":
        blockers.push({ kind: "noFormat" });
        break;
      case "verified_audience_required":
        blockers.push({ kind: "verifiedOnly", networks: condition.networks });
        break;
      case "already_applied":
        blockers.push({
          kind: "alreadyApplied",
          appliedAt: condition.appliedAt,
        });
        break;
      case "campaign_closed":
        blockers.push({ kind: "closed" });
        break;
      case "cap_reached":
        if (condition.capKey === ACTIVE_CAP) {
          const cap = capOf(ACTIVE_CAP);
          blockers.push(
            cap === null
              ? { kind: "campaignAttempts" }
              : { kind: "activeCap", cap },
          );
        } else if (condition.capKey === "application_max_new_per_creator_24h") {
          blockers.push({
            kind: "dailyCap",
            cap: capOf(condition.capKey),
            releasesAt: condition.releasesAt,
          });
        } else {
          blockers.push({ kind: "campaignAttempts" });
        }
        break;
      default:
        // a condition not met without a reason the screen knows: the base refuses at the sending, the block says closed
        blockers.push({ kind: "closed" });
    }
  }
  return blockers;
}

/** What the block « Pour candidater » of the record draws (09 RG8, RG80; 11 RG46, RG63, RG65). */
export type ApplyAccess =
  | { kind: "loading" }
  | { kind: "failed" }
  | { kind: "paused" }
  | { kind: "closed" }
  | {
      kind: "open";
      counter: { used: number; cap: number } | null;
    }
  | {
      kind: "blocked";
      blockers: ApplyBlocker[];
      counter: { used: number; cap: number } | null;
    };

/**
 * The record served to its sole applicant outside the open door says « en pause » (RG8) or closed (RG65), and no button;
 * otherwise the eligibility the API read: open, or every condition not met.
 */
export function applyAccessOf(
  record: { applicationsClosed?: true; paused?: boolean },
  eligibility: Load<ApplicationEligibilityResponse>,
): ApplyAccess {
  if (record.applicationsClosed === true) {
    return { kind: record.paused === true ? "paused" : "closed" };
  }
  if (eligibility.phase !== "ready") {
    return { kind: eligibility.phase };
  }
  const counter = activeCounterOf(eligibility.value.counters);
  const blockers = blockersOf(eligibility.value);
  return blockers.length === 0
    ? { kind: "open", counter }
    : { kind: "blocked", blockers, counter };
}

/** The key of a (network, format) couple in the form: one string per box. */
export function formatKeyOf(format: SubmissionFormat): string {
  return `${format.networkCode}/${format.formatCode}`;
}

/** The (network, format) couples the campaign asks for, each once, in the order of its deliverables. */
export function campaignFormatsOf(
  deliverables: readonly { networkCode: string; formatCode: string }[],
): SubmissionFormat[] {
  const seen = new Set<string>();
  const formats: SubmissionFormat[] = [];
  for (const { networkCode, formatCode } of deliverables) {
    const format = { networkCode, formatCode };
    if (!seen.has(formatKeyOf(format))) {
      seen.add(formatKeyOf(format));
      formats.push(format);
    }
  }
  return formats;
}

/** The couples of `keys` among the formats in common, in the order the API served them (RG47: never another). */
export function formatsOfKeys(
  keys: readonly string[],
  common: readonly SubmissionFormat[],
): SubmissionFormat[] {
  return common.filter((format) => keys.includes(formatKeyOf(format)));
}

/** The campaign asks the creator to accept a consideration in kind (RG47: « contrepartie seule » or « monétaire et contrepartie »). */
export function giftRequiredOf(kind: RemunerationKind | null): boolean {
  return kind === "gift_only" || kind === "cash_and_gift";
}

/** What the creator typed and ticked; the boxes are never ticked beforehand (RG47, RG70). */
export type ApplicationForm = {
  pitch: string;
  concept: string;
  formats: string[];
  acceptsGift: boolean;
  available: boolean;
  accepted: boolean;
};

export const EMPTY_APPLICATION_FORM: ApplicationForm = {
  pitch: "",
  concept: "",
  formats: [],
  acceptsGift: false,
  available: false,
  accepted: false,
};

/**
 * The form a draft gives back: its texts and its formats still in common; its boxes are not ticked again (EC-L4B-06-1,
 * the maquette: a box is ticked by a gesture of this visit, never by a former one).
 */
export function formOfDraft(
  draft: ApplicationDraft | null,
  common: readonly SubmissionFormat[],
): ApplicationForm {
  if (draft === null) {
    return EMPTY_APPLICATION_FORM;
  }
  return {
    ...EMPTY_APPLICATION_FORM,
    pitch: draft.pitch ?? "",
    concept: draft.concept ?? "",
    formats: formatsOfKeys(draft.formats.map(formatKeyOf), common).map(
      formatKeyOf,
    ),
  };
}

/** A field of the form that stops the sending, in the order of the page. */
export type FormProblem =
  | { field: "pitch"; kind: "empty" | "too_short" | "too_long"; count: number }
  | { field: "concept"; kind: "too_long" }
  | { field: "formats"; kind: "none" }
  | { field: "gift"; kind: "unticked" }
  | { field: "available"; kind: "unticked" }
  | { field: "consent"; kind: "unticked" };

export function formProblemsOf(
  form: ApplicationForm,
  options: { common: readonly SubmissionFormat[]; giftRequired: boolean },
): FormProblem[] {
  const problems: FormProblem[] = [];
  const count = countCharacters(form.pitch.trim());
  if (count === 0) {
    problems.push({ field: "pitch", kind: "empty", count });
  } else if (count < PITCH_MIN_CHARACTERS) {
    problems.push({ field: "pitch", kind: "too_short", count });
  } else if (count > PITCH_MAX_CHARACTERS) {
    problems.push({ field: "pitch", kind: "too_long", count });
  }
  if (countCharacters(form.concept.trim()) > CONCEPT_MAX_CHARACTERS) {
    problems.push({ field: "concept", kind: "too_long" });
  }
  if (formatsOfKeys(form.formats, options.common).length === 0) {
    problems.push({ field: "formats", kind: "none" });
  }
  if (options.giftRequired && !form.acceptsGift) {
    problems.push({ field: "gift", kind: "unticked" });
  }
  if (!form.available) {
    problems.push({ field: "available", kind: "unticked" });
  }
  if (!form.accepted) {
    problems.push({ field: "consent", kind: "unticked" });
  }
  return problems;
}

/** A text as the API keeps it: trimmed, none when nothing is typed. */
function textOrNull(text: string): string | null {
  const trimmed = text.trim();
  return trimmed === "" ? null : trimmed;
}

/** The body of a draft (RG52): the texts as typed so far and the formats in common; no box, no CGU version. */
export function draftBodyOf(
  form: ApplicationForm,
  common: readonly SubmissionFormat[],
): ApplicationDraftBody {
  return {
    pitch: textOrNull(form.pitch),
    concept: textOrNull(form.concept),
    acceptsGift: null,
    availableOnPeriod: null,
    formats: formatsOfKeys(form.formats, common),
  };
}

/** The draft as the base holds it, written once, so that an unchanged form is not sent again. */
export function draftSignatureOf(body: ApplicationDraftBody): string {
  return JSON.stringify([
    body.pitch ?? null,
    body.concept ?? null,
    (body.formats ?? []).map(formatKeyOf),
  ]);
}

/** Nothing typed and nothing ticked: no draft to write. */
export function isBlankDraft(body: ApplicationDraftBody): boolean {
  return (
    (body.pitch ?? null) === null &&
    (body.concept ?? null) === null &&
    (body.formats ?? []).length === 0
  );
}

/** The body of the one `POST` (RG47, exactly these fields, no price while D78 holds). */
export function applicationBodyOf(
  campaignId: string,
  form: ApplicationForm,
  options: {
    common: readonly SubmissionFormat[];
    giftRequired: boolean;
    termsVersionId: string;
  },
): ApplicationBody {
  return {
    campaignId,
    pitch: form.pitch.trim(),
    concept: textOrNull(form.concept),
    acceptsGift: options.giftRequired && form.acceptsGift,
    availableOnPeriod: true,
    formats: formatsOfKeys(form.formats, options.common),
    termsVersionId: options.termsVersionId,
  };
}

/** Which texts hold what looks like a contact detail (RG51): told, never blocking, never a copy. */
export function signalFieldsOf(signals: readonly ContactSignalFinding[]): {
  pitch: boolean;
  concept: boolean;
} {
  return {
    pitch: signals.some((signal) => signal.field === "pitch"),
    concept: signals.some((signal) => signal.field === "concept"),
  };
}

/** How a refusal of the door is told; the form is always kept. */
export type ApplicationFailure =
  | "stale_terms"
  | "too_short"
  | "formats"
  | "unavailable"
  | "rate_limited"
  | "failed";

export function applicationFailureOf(refusal: {
  code?: string;
  issues?: readonly string[];
}): ApplicationFailure {
  const issues = refusal.issues ?? [];
  switch (refusal.code) {
    case "conflict":
      return issues.includes(STALE_TERMS_ISSUE) ? "stale_terms" : "failed";
    case "terms_acceptance_required":
      return "stale_terms";
    case "validation_failed":
      if (issues.includes(FORMAT_NOT_OFFERED_ISSUE)) {
        return "formats";
      }
      return issues.includes(INTRODUCTION_TEXT_ISSUE) ? "too_short" : "failed";
    case "not_found":
      return "unavailable";
    case "rate_limited":
      return "rate_limited";
    default:
      return "failed";
  }
}

/** What the answer of the door says of the application. */
export type ApplicationOutcome =
  | { kind: "sent"; reference: string; signal: boolean }
  | { kind: "invited" }
  | { kind: "already_open" }
  | { kind: "unavailable" }
  | { kind: "capped" };

export function applicationOutcomeOf(
  response: ApplicationResponse,
): ApplicationOutcome {
  const { result } = response;
  switch (result.state) {
    case "submitted":
      return {
        kind: "sent",
        reference: provisionalReferenceOf(result.introductionId),
        signal: response.signals.length > 0,
      };
    case "invited":
      return { kind: "invited" };
    case "open":
      return { kind: "already_open" };
    case "cap_reached":
      return { kind: "capped" };
    default:
      return { kind: "unavailable" };
  }
}

/** The words the reminder of the profile and the formats are written with (the locale files', never the base's). */
export type ApplicationWords = {
  network: (code: string) => string;
  format: (code: string) => string;
  topic: (code: string) => string;
  country: (code: string) => string;
  band: (code: string) => string;
};

/** A (network, format) couple as a box names it: « Instagram · Reel ». */
export function formatLabelOf(
  format: SubmissionFormat,
  words: ApplicationWords,
): string {
  return `${words.network(format.networkCode)} · ${words.format(format.formatCode)}`;
}

/**
 * The reminder of RG48, read only: what the commercial (and later the brand) reads of the profile, from the preview
 * the API serves (07 RG104), never asked again. The alias, the main topic, the country, each listed line with its
 * band and whether its account is verified.
 */
export type ProfileReminder = {
  alias: string;
  facts: string[];
  networks: { label: string; verified: boolean }[];
};

export function profileReminderOf(
  preview: CreatorPreviewResponse,
  words: ApplicationWords,
): ProfileReminder {
  const card = preview.before;
  const facts = [
    ...(card.primaryTopic === null ? [] : [words.topic(card.primaryTopic)]),
    words.country(card.residenceCountry),
  ];
  return {
    alias: card.alias,
    facts,
    networks: card.networks.map((line) => ({
      label:
        line.audienceBand === null
          ? words.network(line.networkCode)
          : `${words.network(line.networkCode)} ${words.band(line.audienceBand)}`,
      verified: line.badges.some((badge) => badge.level === "account_verified"),
    })),
  };
}

/** The period of the campaign as the box of availability names it; null when the campaign gives none. */
export function periodOf(
  campaign: { startsOn: string | null; endsOn: string | null },
  civilDate: (date: string) => string,
): { start: string; end: string } | null {
  return campaign.startsOn === null || campaign.endsOn === null
    ? null
    : { start: civilDate(campaign.startsOn), end: civilDate(campaign.endsOn) };
}
