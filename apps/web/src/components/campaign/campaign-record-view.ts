// The record of a campaign a brand no longer writes (E18.1; docs/mvp/09 RG3, RG8 to RG10, RG72, RG73, RG83, RG90, D48,
// D78; 17 §4.9; jalons/rug, commit 07, modele-po.md E18-Q3, Q6, Q7, Q9, Q12, modele-archi.md §4, §5, modele-ux.md §5,
// modele-secu.md §4, S-3), pure: the answer of `GET /v1/me/campaigns/:id` in, what the screen writes out: the four
// essentials, the rows of each section, the history (C53), the box and the bar by state, the gestures the state and
// the origin of a pause allow. Everything comes from the answer as it is served: a date the answer does not hold makes
// no line, the days left are a difference of civil dates (E18-Q12), the history is made of dates and kinds, never of a
// text typed by someone (RU-37: no agent, no name). The budget is a band by its label and the value of the product,
// the currency a parameter: no amount is read, computed or written (CLAUDE.md §2, D48, D78), and what only the brand
// and INFLUXX see stays under `layer.internal` (S-3). Unit-tested (tests/campaign-record-view.test.ts).
import type { CampaignResponse } from "@influx/contracts/campaign";
import type { useTranslations } from "next-intl";
import type { ChoiceOption } from "@/components/member/ui/choice-option";
import { CAMPAIGN_TERRITORY_SELECTED } from "./campaign-domain";
import type { CampaignOptions } from "./campaign-options";
import {
  joined,
  labelOf,
  labelsOf,
  productLineOf,
  SEPARATOR,
} from "./campaign-review-view";
import { campaignResumeOf } from "./campaign-steps";
import type { CampaignStep } from "./campaign-domain";
import { draftOf, type CampaignDraft } from "./campaign-view";

type CampaignTranslator = ReturnType<typeof useTranslations<"campaign">>;

/** Under this many days left the line is told in the tone of an alert (E18-Q12). */
export const URGENT_DAYS = 3;

// --- The days left ------------------------------------------------------------------------------------------------

/**
 * The deadline of the applications read against today (E18-Q12, RG72, RG73): a difference of civil dates, so that no
 * hour and no zone moves it; `today` is the brand's own civil day. 0 is « Dernier jour », a passed date is told as
 * closed, no date is no line.
 */
export type RecordDays =
  | { kind: "none" }
  | { kind: "left"; days: number; urgent: boolean }
  | { kind: "over"; on: string };

/** The number of civil days from `from` to `to` (both `YYYY-MM-DD`). */
export function civilDaysBetween(from: string, to: string): number {
  const day = 24 * 60 * 60 * 1000;
  return Math.round(
    (Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / day,
  );
}

export function recordDaysOf(
  applicationsCloseOn: string | null,
  today: string,
): RecordDays {
  if (applicationsCloseOn === null || applicationsCloseOn === "") {
    return { kind: "none" };
  }
  const days = civilDaysBetween(today, applicationsCloseOn);
  return days < 0
    ? { kind: "over", on: applicationsCloseOn }
    : { kind: "left", days, urgent: days < URGENT_DAYS };
}

// --- Dates in the language, in words ------------------------------------------------------------------------------

/** A civil date (`YYYY-MM-DD`) in words: a day, never an instant, so it is written in UTC and no zone moves it. */
export function civilDateText(date: string, locale: string): string {
  return new Intl.DateTimeFormat(locale, {
    dateStyle: "long",
    timeZone: "UTC",
  }).format(new Date(`${date}T00:00:00Z`));
}

/** An instant of the base as a day in words, in the zone of the reader. */
export function instantDateText(
  iso: string,
  locale: string,
  timeZone?: string,
): string {
  return new Intl.DateTimeFormat(locale, {
    dateStyle: "long",
    timeZone,
  }).format(new Date(iso));
}

/** An instant of the base as a time of day, in the zone of the reader. */
export function instantTimeText(
  iso: string,
  locale: string,
  timeZone?: string,
): string {
  return new Intl.DateTimeFormat(locale, {
    timeStyle: "short",
    timeZone,
  }).format(new Date(iso));
}

// --- The head -----------------------------------------------------------------------------------------------------

/**
 * The line of dates under the state in the head (E18.1-S05, S06): when the campaign was published, when it was sent,
 * when INFLUXX asked for a correction. Taken from the dates served; none, no line.
 */
export type RecordMeta =
  | { kind: "publishedOn"; at: string }
  | { kind: "sentOn"; at: string }
  | { kind: "reviewedOn"; at: string }
  | null;

export function recordMetaOf(campaign: CampaignResponse): RecordMeta {
  switch (campaign.status) {
    case "published":
    case "paused":
    case "closed": {
      const published = campaign.reviews.find(
        (line) => line.state === "published" && line.decidedAt !== null,
      );
      return published?.decidedAt === undefined || published.decidedAt === null
        ? null
        : { kind: "publishedOn", at: published.decidedAt };
    }
    case "pending_review":
      return campaign.submittedAt === null
        ? null
        : { kind: "sentOn", at: campaign.submittedAt };
    case "rejected":
      return campaign.refusal === null
        ? null
        : { kind: "reviewedOn", at: campaign.refusal.decidedAt };
    default:
      return null;
  }
}

/**
 * The sentence of the state under the head (E18.1-S07, E18-Q7): a published, paused or closed campaign says what it
 * means; a pause tells who made it, INFLUXX without a name (RU-37) or neutral when the answer does not serve it.
 */
export type RecordSentence =
  "published" | "paused" | "pausedByInflux" | "pausedNoOrigin" | "closed";

export function recordSentenceOf(
  campaign: CampaignResponse,
): RecordSentence | null {
  switch (campaign.status) {
    case "published":
      return "published";
    case "closed":
      return "closed";
    case "paused":
      return campaign.pauseOrigin === "brand"
        ? "paused"
        : campaign.pauseOrigin === "influx"
          ? "pausedByInflux"
          : "pausedNoOrigin";
    default:
      return null;
  }
}

// --- The gestures -------------------------------------------------------------------------------------------------

/**
 * What the brand may do now (RG8, RG9, E18-Q7): pause a published campaign, resume a pause it made itself and no other
 * (a pause of INFLUXX, or one the answer does not attribute, shows its sentence and no button, so that no click is
 * refused), close a published or paused one for good. A closed campaign has none. The base is the judge.
 */
export type RecordGestures = {
  pause: boolean;
  resume: boolean;
  close: boolean;
  /** A pause that is not the brand's to lift: the sentence stands where the button would. */
  heldPause: boolean;
};

export function recordGesturesOf(campaign: CampaignResponse): RecordGestures {
  const published = campaign.status === "published";
  const paused = campaign.status === "paused";
  return {
    pause: published,
    resume: paused && campaign.pauseOrigin === "brand",
    close: published || paused,
    heldPause: paused && campaign.pauseOrigin !== "brand",
  };
}

/**
 * Where « Corriger ma campagne » leads (E18.1-S10, CA05): the first step with a gap, else the review; none for a
 * refusal to talk about (`contact`: the sentence alone, no gesture of correction).
 */
export type RecordFix = { to: CampaignStep | "review" } | null;

export function recordFixOf(campaign: CampaignResponse): RecordFix {
  if (campaign.status !== "rejected") {
    return null;
  }
  if (campaign.refusal !== null && campaign.refusal.followUp === "contact") {
    return null;
  }
  return { to: campaignResumeOf(campaign.missingRequired) };
}

// --- The box and the bar ------------------------------------------------------------------------------------------

/** The big line of the box (E18.1-S22) and the words under it. */
export type RecordAside = {
  big: { kind: "days"; days: number; urgent: boolean } | { kind: "state" };
  caption:
    | { kind: "until"; on: string }
    | { kind: "over"; on: string }
    | { kind: "since"; at: string }
    | { kind: "review" }
    | { kind: "toCorrect" }
    | null;
};

export function recordAsideOf(
  campaign: CampaignResponse,
  today: string,
): RecordAside {
  switch (campaign.status) {
    case "published": {
      const days = recordDaysOf(campaign.applicationsCloseOn, today);
      if (days.kind === "left") {
        return {
          big: { kind: "days", days: days.days, urgent: days.urgent },
          caption: { kind: "until", on: campaign.applicationsCloseOn ?? "" },
        };
      }
      return {
        big: { kind: "state" },
        caption: days.kind === "over" ? { kind: "over", on: days.on } : null,
      };
    }
    case "paused":
      return {
        big: { kind: "state" },
        caption:
          campaign.pausedAt === null
            ? null
            : { kind: "since", at: campaign.pausedAt },
      };
    case "closed":
      return {
        big: { kind: "state" },
        caption:
          campaign.campaignClosedAt === null
            ? null
            : { kind: "since", at: campaign.campaignClosedAt },
      };
    case "pending_review":
      return { big: { kind: "state" }, caption: { kind: "review" } };
    case "rejected":
      return { big: { kind: "state" }, caption: { kind: "toCorrect" } };
    default:
      return { big: { kind: "state" }, caption: null };
  }
}

/**
 * The bar under 1 024 px (E18.1-S30, CA16): the days and « Gérer » on a published campaign, « Reprendre » on a pause
 * of the brand, « Corriger » on a refusal to correct; none otherwise (a closed, reviewed or held campaign, or a refusal
 * to talk about): the page then keeps no room for it.
 */
export type RecordBar =
  | { kind: "manage"; days: RecordDays }
  | { kind: "resume" }
  | { kind: "fix" }
  | null;

export function recordBarOf(
  campaign: CampaignResponse,
  today: string,
): RecordBar {
  switch (campaign.status) {
    case "published":
      return {
        kind: "manage",
        days: recordDaysOf(campaign.applicationsCloseOn, today),
      };
    case "paused":
      return recordGesturesOf(campaign).resume ? { kind: "resume" } : null;
    case "rejected":
      return recordFixOf(campaign) === null ? null : { kind: "fix" };
    default:
      return null;
  }
}

// --- The history (C53) --------------------------------------------------------------------------------------------

/** What a line of the history says; each is a sentence of the translation files, never a typed text (RU-37). */
export type HistoryKind =
  | "created"
  | "sent"
  | "published"
  | "rejected"
  | "paused"
  | "pausedByInflux"
  | "closed";

export type HistoryEvent = { at: string; kind: HistoryKind };

/** The order of the events of one instant: a decision follows its sending, a closing everything. */
const HISTORY_RANK: Readonly<Record<HistoryKind, number>> = {
  created: 0,
  sent: 1,
  published: 2,
  rejected: 2,
  paused: 3,
  pausedByInflux: 3,
  closed: 4,
};

/**
 * The events of the campaign, the most recent first (E18.1-CA10): its creation, each sending and each decision of
 * `reviews`, the pause with its origin, the closing. A pause the answer does not attribute is not told (no claim
 * about who made it); a withdrawn examination leaves only its sending.
 */
export function campaignHistoryOf(campaign: CampaignResponse): HistoryEvent[] {
  const events: HistoryEvent[] = [{ at: campaign.createdAt, kind: "created" }];
  for (const line of campaign.reviews) {
    events.push({ at: line.submittedAt, kind: "sent" });
    if (line.decidedAt !== null) {
      if (line.state === "published") {
        events.push({ at: line.decidedAt, kind: "published" });
      } else if (line.state === "rejected") {
        events.push({ at: line.decidedAt, kind: "rejected" });
      }
    }
  }
  if (campaign.reviews.length === 0 && campaign.submittedAt !== null) {
    events.push({ at: campaign.submittedAt, kind: "sent" });
  }
  if (campaign.pausedAt !== null && campaign.pauseOrigin !== null) {
    events.push({
      at: campaign.pausedAt,
      kind: campaign.pauseOrigin === "brand" ? "paused" : "pausedByInflux",
    });
  }
  if (campaign.campaignClosedAt !== null) {
    events.push({ at: campaign.campaignClosedAt, kind: "closed" });
  }
  return events.sort(
    (first, second) =>
      Date.parse(second.at) - Date.parse(first.at) ||
      HISTORY_RANK[second.kind] - HISTORY_RANK[first.kind],
  );
}

/** One line of the timeline: the time of day, the instant for the `time` element, and what happened. */
export type HistoryLine = { time: string; at: string; kind: HistoryKind };

/** The events grouped by day, the day and the time written in the language (the zone of the reader). */
export function historyGroupsOf(
  events: readonly HistoryEvent[],
  locale: string,
  timeZone?: string,
): { day: string; items: HistoryLine[] }[] {
  const groups: { day: string; items: HistoryLine[] }[] = [];
  for (const event of events) {
    const day = instantDateText(event.at, locale, timeZone);
    const line: HistoryLine = {
      time: instantTimeText(event.at, locale, timeZone),
      at: event.at,
      kind: event.kind,
    };
    const last = groups.at(-1);
    if (last !== undefined && last.day === day) {
      last.items.push(line);
    } else {
      groups.push({ day, items: [line] });
    }
  }
  return groups;
}

// --- The sections -------------------------------------------------------------------------------------------------

/** What the writing of the sections needs: the words, the labelled lists, the bands of the campaign's currency. */
export type CampaignRecordInput = {
  t: CampaignTranslator;
  locale: string;
  campaign: CampaignResponse;
  options: CampaignOptions;
  /** The bands of the grid of the campaign's currency, labelled with it (`bandOptionsOf`). */
  bands: readonly ChoiceOption[];
  /** The label of a format of a network (the brand profile's vocabulary). */
  formatLabel: (code: string) => string;
  /** The brand's own civil day (`YYYY-MM-DD`), for the days left. */
  today: string;
};

/** A cell of « L'essentiel »: always four, in this order (E18.1-CA06); the screen draws the icon of each. */
export type RecordEssential = {
  id: "applications" | "publication" | "work" | "counterpart";
  label: string;
  value: string;
  sub?: string;
};

export type RecordRow = { label: string; value: string };

export type RecordSections = {
  essentials: RecordEssential[];
  brief: string | null;
  /** « Ce qui est attendu »: the key messages, then what is forbidden, as the lines they are. */
  expected: { keyMessages: string[]; restrictions: string[] };
  conditions: RecordRow[];
  who: RecordRow[];
  /** What only the brand and INFLUXX read (RG83, D78, S-3): the reference, the band, the value of the product. */
  internal: RecordRow[];
  /** The sentence « Tranche de budget… » stands under the band, only when there is one (D48, frozen). */
  internalBand: boolean;
};

function row(label: string, value: string | null | undefined): RecordRow[] {
  return value === null || value === undefined || value.trim() === ""
    ? []
    : [{ label, value: value.trim() }];
}

/** The lines of a text typed in a field, blanks dropped: the forbidden things are a list on the page. */
function linesOf(text: string | null): string[] {
  return (text ?? "")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line !== "");
}

function applicationsOf(
  input: CampaignRecordInput,
): Pick<RecordEssential, "value" | "sub"> {
  const { t, locale, campaign, today } = input;
  if (campaign.status === "paused") {
    return { value: t("record.suspended"), sub: t("record.untilResume") };
  }
  if (campaign.status === "closed") {
    const on = campaign.campaignClosedAt ?? campaign.applicationsCloseOn;
    return {
      value:
        on === null
          ? t("status.label.closed")
          : t("record.closedSince", {
              date:
                on === campaign.applicationsCloseOn
                  ? civilDateText(on, locale)
                  : instantDateText(on, locale),
            }),
    };
  }
  const days = recordDaysOf(campaign.applicationsCloseOn, today);
  if (days.kind === "none") {
    return { value: t("review.dates.unspecified") };
  }
  if (days.kind === "over") {
    return {
      value: t("record.closedSince", { date: civilDateText(days.on, locale) }),
    };
  }
  return {
    value: t("record.until", {
      date: civilDateText(campaign.applicationsCloseOn ?? "", locale),
    }),
    ...(campaign.status === "published"
      ? { sub: t("record.daysLeft", { days: days.days }) }
      : {}),
  };
}

function essentialsOf(input: CampaignRecordInput): RecordEssential[] {
  const { t, locale, campaign, options, formatLabel } = input;
  const date = (iso: string) => civilDateText(iso, locale);
  const work = new Map<string, string[]>();
  for (const line of campaign.deliverables) {
    const items = work.get(line.networkCode) ?? [];
    items.push(`${line.quantity} ${formatLabel(line.formatCode)}`);
    work.set(line.networkCode, items);
  }
  const workLines = [...work].map(([network, items]) =>
    t("record.work.line", {
      network: labelOf(options.networks, network) ?? network,
      items: items.join(", "),
    }),
  );
  const delay = labelOf(options.reviewDelays, campaign.contentReviewDelay);
  const nature = labelOf(options.remunerations, campaign.remunerationKind);
  return [
    {
      id: "applications",
      label: t("record.applications"),
      ...applicationsOf(input),
    },
    {
      id: "publication",
      label: t("record.publication"),
      value:
        campaign.startsOn === null || campaign.endsOn === null
          ? t("review.dates.unspecified")
          : t("review.dates.range", {
              from: date(campaign.startsOn),
              to: date(campaign.endsOn),
            }),
      ...(campaign.contentDueOn === null
        ? {}
        : {
            sub: t("record.dueBefore", { date: date(campaign.contentDueOn) }),
          }),
    },
    {
      id: "work",
      label: t("record.work.title"),
      value:
        workLines.length === 0
          ? t("review.dates.unspecified")
          : workLines.join(SEPARATOR),
      ...(delay === null ? {} : { sub: t("record.reviewBy.brand", { delay }) }),
    },
    {
      id: "counterpart",
      label: t("record.counterpart"),
      value: nature ?? t("review.dates.unspecified"),
      // D48: the money is negotiated with the commercial, never written here.
      sub: t("budget.negotiate"),
    },
  ];
}

/** The sections of the record, from the answer alone (RUG-A §4: the rest is read at the preview, E18-Q6). */
export function campaignRecordSectionsOf(
  input: CampaignRecordInput,
): RecordSections {
  const { t, locale, campaign, options, bands } = input;
  const draft: CampaignDraft = draftOf(campaign);
  const territory =
    draft.usageRightsTerritoryScope === CAMPAIGN_TERRITORY_SELECTED
      ? labelsOf(options.countries, draft.usageRightsTerritories)
      : labelOf(options.usageTerritories, draft.usageRightsTerritoryScope);
  const band = labelOf(bands, campaign.budgetBand);
  const value = labelOf(bands, campaign.productValueBand);
  return {
    essentials: essentialsOf(input),
    brief:
      campaign.brief === null || campaign.brief.trim() === ""
        ? null
        : campaign.brief.trim(),
    expected: {
      keyMessages: campaign.keyMessages
        .map((message) => message.trim())
        .filter((message) => message !== ""),
      restrictions: linesOf(campaign.restrictions),
    },
    conditions: [
      ...row(
        t("preview.rows.usageRights"),
        joined([
          labelOf(options.usageRights, draft.usageRights),
          labelOf(options.usageDurations, draft.usageRightsDuration),
          territory,
        ]),
      ),
      ...row(
        t("preview.rows.exclusivity"),
        labelOf(options.exclusivities, draft.exclusivity),
      ),
      ...row(
        t("preview.rows.productIsSent"),
        productLineOf({
          t,
          locale,
          draft,
          options,
          bands,
          formatLabel: input.formatLabel,
        }),
      ),
      ...row(
        t("preview.rows.audienceLanguages"),
        labelsOf(options.languages, draft.audienceLanguages),
      ),
    ],
    who: [
      ...row(
        t("fields.audienceCountries.label"),
        labelsOf(options.countries, draft.audienceCountries),
      ),
      ...row(
        t("preview.rows.audienceTopics"),
        labelsOf(options.topics, draft.audienceTopics),
      ),
      ...row(
        t("preview.rows.audienceBands"),
        labelsOf(options.audienceBands, draft.audienceBands),
      ),
      // The number of creators is public (RG98, S-1): it is not under the internal layer.
      ...row(
        t("preview.rows.creatorsWanted"),
        draft.creatorsWanted === null
          ? null
          : t("review.creatorsCount", { count: draft.creatorsWanted }),
      ),
    ],
    internal: [
      ...row(t("fields.internalReference.label"), draft.internalReference),
      ...row(
        t("fields.budgetBand.label"),
        band === null ? null : t("review.perCreator", { band }),
      ),
      ...(draft.productIsSent === true
        ? row(t("fields.productValueBand.label"), value)
        : []),
    ],
    internalBand: band !== null,
  };
}
