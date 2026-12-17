// What the record of a campaign draws, block by block, in the order of its mockup (E17.1; proto-bo-campagne.html;
// jalons/ruk/modele-po.md E17-Q01 to Q12, modele-ux.md E17-Q04, Q07): the head, « À traiter », the four groups
// of the campaign, the properties of the column, the alerts. Pure functions, outside the components: apps/api
// and the database say what is served, this module only words it (D36: French alone). No amount, total or
// currency is read or written (D48, D78): the budget is the label of its band.
import type { CampaignStatus } from "@influx/contracts/campaign";
import type { CampaignRecordResponse } from "@influx/contracts/campaign-review";
import { messages } from "@/messages/fr";
import { columnInstant, dayOf, sentenceInstant } from "./account-record-view";
import { entryHref, recordHref } from "./campaign-record-view";
import { alertLine, budgetWords, duplicateLine } from "./campaign-review-view";
import {
  languageWords,
  sectorWords,
  topicWords,
} from "./identified-search-view";
import { humanCode } from "./queue-review-facts";
import { networkWords } from "./verification-queue-view";
import { countryName, formatDate, formatDay } from "./view-model";

const t = messages.campaignRecord;
const r = messages.campaignReview;
const w = t.words;

type Record_ = CampaignRecordResponse;
type Fields = Record_["fields"];

// --- The head ----------------------------------------------------------------------------------------

export type CampaignBadge = {
  tone: "neutral" | "success" | "warning" | "error" | "info";
  label: string;
  /** Which icon goes with the word; a closed campaign has none (E17.1-S04). */
  icon: "draft" | "validation" | "published" | "paused" | "rejected" | "none";
};

const BADGES: Readonly<
  Record<CampaignStatus, Pick<CampaignBadge, "tone" | "icon">>
> = {
  draft: { tone: "neutral", icon: "draft" },
  pending_review: { tone: "info", icon: "validation" },
  published: { tone: "success", icon: "published" },
  paused: { tone: "warning", icon: "paused" },
  closed: { tone: "neutral", icon: "none" },
  rejected: { tone: "error", icon: "rejected" },
};

export function statusWord(status: CampaignStatus): string {
  return messages.accountRecord.campaigns.statuses[status] ?? status;
}

export function badgeOf(status: CampaignStatus): CampaignBadge {
  return { ...BADGES[status], label: statusWord(status) };
}

function filled(text: string | null): string | null {
  return text === null || text.trim() === "" ? null : text;
}

/** The `h1`: the title alone (E17.1-S03). */
export function headingOf(record: Pick<Record_, "fields">): string {
  return filled(record.fields.title) ?? t.untitled;
}

export function brandNameOf(record: Pick<Record_, "brand">): string {
  return filled(record.brand.name) ?? t.brandUnnamed;
}

function lowercased(words: string): string {
  return words.charAt(0).toLowerCase() + words.slice(1);
}

/** The line under the title, after the brand: the type of campaign, the responsible. */
export function metaOf(record: Record_): string[] {
  const type = record.fields.campaignType;
  const owner = record.cycle.owner?.displayName ?? null;
  return [
    ...(type === null
      ? []
      : [lowercased(t.campaignTypes[type] ?? humanCode(type))]),
    ...(owner === null ? [] : [messages.accountRecord.meta.owner(owner)]),
  ];
}

// --- « À traiter » -------------------------------------------------------------------------------------

export type CampaignTodo =
  | {
      kind: "entry";
      id: string;
      href: string;
      title: string;
      sub: { key: string; text: string; late: boolean }[];
    }
  | {
      kind: "sentence";
      icon: "done" | "paused" | "draft" | "rejected" | "validation";
      text: string;
      reason: string | null;
    };

/** The civil day of an instant, as the dates of a campaign are written (« 2027-01-15 »). */
function civilDay(iso: string): string {
  const at = new Date(iso);
  const two = (value: number) => String(value).padStart(2, "0");
  return `${at.getFullYear()}-${two(at.getMonth() + 1)}-${two(at.getDate())}`;
}

function sentence(
  icon: Extract<CampaignTodo, { kind: "sentence" }>["icon"],
  text: string,
  reason: string | null = null,
): CampaignTodo {
  return { kind: "sentence", icon, text, reason };
}

function entryTodo(entry: Record_["entries"][number], now: Date): CampaignTodo {
  const d = t.todo;
  const holder = entry.claim?.holder ?? null;
  const claim = entry.claim;
  const line = (key: string, text: string, late = false) => ({
    key,
    text,
    late,
  });
  return {
    kind: "entry",
    id: entry.id,
    href: entryHref(entry.id),
    title: d.title,
    sub: [
      line("queue", d.queue),
      line("submitted", d.submitted(sentenceInstant(entry.createdAt, now))),
      line("due", d.due(sentenceInstant(entry.slaDueAt, now))),
      ...(entry.overdue ? [line("late", d.overdue, true)] : []),
      line(
        "claim",
        claim === null || (holder === null && !claim.heldByCaller)
          ? d.free
          : d.held(holder?.displayName ?? d.heldUnknown),
      ),
    ],
  };
}

function refusalOf(record: Record_): string | null {
  const code = record.entries
    .flatMap((entry) =>
      entry.state === "rejected" && entry.decision !== null
        ? [entry.decision]
        : [],
    )
    .sort(
      (a, b) => Date.parse(b.decidedAt) - Date.parse(a.decidedAt),
    )[0]?.rejectionReasonCode;
  return code === undefined || code === null
    ? null
    : t.todo.reason(r.decision.reasonLabels[code] ?? code);
}

/** What waits on the campaign: its open entry while it is in validation, else the sentence of its state. */
export function todoOf(record: Record_): CampaignTodo {
  const d = t.todo;
  const { cycle } = record;
  const now = new Date(record.asOf);
  switch (cycle.status) {
    case "draft":
      return sentence("draft", d.draft);
    case "rejected":
      return sentence("rejected", d.rejected, refusalOf(record));
    case "pending_review": {
      const open = record.entries.find((entry) => entry.state === "open");
      return open === undefined
        ? sentence("validation", statusWord(cycle.status))
        : entryTodo(open, now);
    }
    case "published": {
      const close = record.fields.applicationsCloseOn;
      if (close === null) {
        return sentence("done", d.published);
      }
      return sentence(
        "done",
        close >= civilDay(record.asOf)
          ? d.publishedUntil(formatDay(close))
          : d.publishedClosed(formatDay(close)),
      );
    }
    case "paused":
      return sentence(
        "paused",
        d.paused(
          cycle.pausedAt === null ? null : sentenceInstant(cycle.pausedAt, now),
          cycle.pauseOrigin,
        ),
      );
    case "closed":
      return sentence(
        "done",
        d.closed(cycle.closedAt === null ? null : dayOf(cycle.closedAt, now)),
      );
  }
}

// --- The campaign, in four groups --------------------------------------------------------------------

export type CampaignLine = {
  key: string;
  label: string;
  value: string;
  /** Nothing served: written in the tertiary text. */
  empty: boolean;
  /** A free text keeps its line breaks. */
  multiline: boolean;
};

function line(
  key: string,
  label: string,
  value: string | null,
  {
    multiline = false,
    emptyWords = r.unset,
  }: { multiline?: boolean; emptyWords?: string } = {},
): CampaignLine {
  const text = filled(value);
  return {
    key,
    label,
    value: text ?? emptyWords,
    empty: text === null,
    multiline,
  };
}

function listOf(
  values: readonly string[],
  render: (value: string) => string,
): string | null {
  return values.length === 0 ? null : values.map(render).join(", ");
}

/** « alimentation et boissons » after a description, the sensitive sector said in words. */
function sectorOf(fields: Fields): string | null {
  if (fields.productSector === null) {
    return null;
  }
  const sector = lowercased(sectorWords(fields.productSector));
  return fields.sectorIsSensitive ? `${sector} (${r.sensitive})` : sector;
}

function yesNo(value: boolean | null): string | null {
  return value === null ? null : value ? r.yes : r.no;
}

function wordOf(
  words: Readonly<Record<string, string>>,
  code: string | null,
): string | null {
  return code === null ? null : (words[code] ?? humanCode(code));
}

export function offerLines(fields: Fields): CampaignLine[] {
  const o = t.offer;
  const sector = sectorOf(fields);
  const product = [filled(fields.productDescription), sector].filter(
    (part): part is string => part !== null,
  );
  return [
    line("title", o.title, fields.title),
    line("publicSummary", o.publicSummary, fields.publicSummary, {
      multiline: true,
    }),
    line("brief", o.brief, fields.brief, { multiline: true }),
    line(
      "keyMessages",
      o.keyMessages,
      fields.keyMessages
        .map((text, at) => r.keyMessage(at + 1, text))
        .join("\n"),
      { multiline: true },
    ),
    line("restrictions", o.restrictions, fields.restrictions, {
      multiline: true,
    }),
    line("product", o.product, product.join(" · ")),
    line("productSent", o.productSent, yesNo(fields.productIsSent)),
    line("keepsProduct", o.keepsProduct, yesNo(fields.creatorKeepsProduct)),
    line(
      "shipping",
      o.shipping,
      wordOf(r.shippingPayers, fields.shippingCostsBorneBy),
    ),
  ];
}

/** « Reel Instagram » beside its network is « Reel ». */
function formatShort(code: string, network: string): string {
  const full =
    messages.queueReview.preview.formats[code] ??
    messages.identifiedSearch.formats[code] ??
    humanCode(code);
  return full.replace(` ${network}`, "");
}

/** « Instagram : 1 × Reel, 3 × Story », one line per network. */
function deliverablesOf(fields: Fields): string | null {
  const byNetwork = new Map<string, string[]>();
  for (const item of fields.deliverables) {
    const network = networkWords(item.networkCode);
    byNetwork.set(network, [
      ...(byNetwork.get(network) ?? []),
      `${item.quantity} × ${formatShort(item.formatCode, network)}`,
    ]);
  }
  return byNetwork.size === 0
    ? null
    : [...byNetwork]
        .map(([network, items]) =>
          t.work.deliverableLine(network, items.join(", ")),
        )
        .join("\n");
}

export function usageRightWord(code: string): string {
  return code === "none"
    ? w.noUsageRight
    : (messages.queueReview.preview.usageRights[code] ?? humanCode(code));
}

/** The right, its duration and its territory. */
function usageOf(fields: Fields): string | null {
  const scope = wordOf(r.territoryScopes, fields.usageRightsTerritoryScope);
  const countries = listOf(fields.usageRightsTerritories, countryName);
  const territory =
    scope === null
      ? countries
      : countries === null
        ? scope
        : `${scope} (${countries})`;
  const parts = [
    fields.usageRights === null ? null : usageRightWord(fields.usageRights),
    wordOf(r.usageDurations, fields.usageRightsDuration),
    territory,
  ].filter((part): part is string => part !== null);
  return parts.length === 0 ? null : parts.join(" · ");
}

export function workLines(fields: Fields): CampaignLine[] {
  const o = t.work;
  return [
    line("deliverables", o.deliverables, deliverablesOf(fields), {
      multiline: true,
    }),
    line(
      "requestedItems",
      o.requestedItems,
      listOf(
        fields.requestedItems,
        (code) => w.requestedItems[code] ?? humanCode(code),
      ),
    ),
    line("usage", o.usage, usageOf(fields)),
    line(
      "exclusivity",
      o.exclusivity,
      wordOf(r.exclusivities, fields.exclusivity),
    ),
    line(
      "reviewDelay",
      o.reviewDelay,
      wordOf(r.reviewDelays, fields.contentReviewDelay),
    ),
  ];
}

export function whoLines(fields: Fields): CampaignLine[] {
  const o = t.who;
  return [
    line(
      "countries",
      o.countries,
      listOf(fields.audienceCountries, countryName),
    ),
    line(
      "languages",
      o.languages,
      listOf(fields.audienceLanguages, languageWords),
    ),
    line("topics", o.topics, listOf(fields.audienceTopics, topicWords)),
    line(
      "bands",
      o.bands,
      listOf(fields.audienceBands, (code) => w.bands[code] ?? humanCode(code)),
    ),
    line(
      "ages",
      o.ages,
      listOf(
        fields.audienceAgeBands,
        (code) => messages.anonymousProfile.ages[code] ?? humanCode(code),
      ),
    ),
    line("gender", o.gender, wordOf(w.genders, fields.audienceGender)),
  ];
}

export function calendarLines(fields: Fields): CampaignLine[] {
  const o = t.calendar;
  const day = (value: string | null) =>
    value === null ? null : formatDay(value);
  return [
    line("applications", o.applications, day(fields.applicationsCloseOn)),
    line("contentDue", o.contentDue, day(fields.contentDueOn)),
    line(
      "publication",
      o.publication,
      fields.startsOn === null && fields.endsOn === null
        ? null
        : r.periodRange(day(fields.startsOn), day(fields.endsOn)),
    ),
    line(
      "maxApplications",
      o.maxApplications,
      fields.maxApplications === null ? null : String(fields.maxApplications),
      { emptyWords: r.none },
    ),
  ];
}

// --- The properties of the column --------------------------------------------------------------------

export type CampaignProperty = {
  key: string;
  label: string;
  value: string;
  empty?: boolean;
  sub?: string;
};

export function cycleProperties(record: Record_): CampaignProperty[] {
  const { cycle } = record;
  const c = t.cycle;
  const now = new Date(record.asOf);
  const day = (key: string, label: string, iso: string | null) =>
    iso === null ? [] : [{ key, label, value: formatDate(iso) }];
  return [
    { key: "status", label: c.status, value: statusWord(cycle.status) },
    ...day("createdAt", c.createdAt, cycle.createdAt),
    ...day("submittedAt", c.submittedAt, cycle.submittedAt),
    cycle.firstPublishedAt === null
      ? {
          key: "firstPublishedAt",
          label: c.firstPublishedAt,
          value: c.notYet,
          empty: true,
        }
      : {
          key: "firstPublishedAt",
          label: c.firstPublishedAt,
          value: formatDate(cycle.firstPublishedAt),
        },
    ...(cycle.status === "paused" && cycle.pausedAt !== null
      ? [
          {
            key: "pausedAt",
            label: c.pausedAt,
            value: columnInstant(cycle.pausedAt, now),
            sub:
              cycle.pauseOrigin === null
                ? undefined
                : c.origins[cycle.pauseOrigin],
          },
        ]
      : []),
    ...day("closedAt", c.closedAt, cycle.closedAt),
    cycle.snapshotVersion === null
      ? {
          key: "snapshot",
          label: c.snapshot,
          value: c.snapshotNone,
          empty: true,
        }
      : {
          key: "snapshot",
          label: c.snapshot,
          value: c.snapshotValue(cycle.snapshotVersion),
        },
    {
      key: "owner",
      label: c.owner,
      value: cycle.owner?.displayName ?? c.ownerNone,
      empty: cycle.owner === null,
    },
  ];
}

/** The brand of the campaign, as the agent who reads it needs it (17b §3.8). */
export function brandProperties(record: Record_): CampaignProperty[] {
  const { brand } = record;
  const b = t.brandGroup;
  return [
    {
      key: "verified",
      label: b.verified,
      value: brand.verified ? r.verified.yes : r.verified.no,
    },
    { key: "country", label: b.country, value: countryName(brand.countryCode) },
    {
      key: "language",
      label: b.language,
      value:
        messages.languages[brand.preferredLanguage] ?? brand.preferredLanguage,
    },
    {
      key: "published",
      label: b.published,
      value: String(brand.publishedCount),
    },
    {
      key: "owner",
      label: b.owner,
      value: brand.owner?.displayName ?? t.cycle.ownerNone,
      empty: brand.owner === null,
    },
  ];
}

/** The internal block (09 RG83): what is never published nor read of a creator. The total is never served. */
export function internalProperties(record: Record_): CampaignProperty[] {
  const i = t.internal;
  const { fields } = record;
  const band = budgetWords(fields.budgetBandLabelKey);
  const optional = (key: string, label: string, value: string | null) => ({
    key,
    label,
    value: value ?? r.unset,
    empty: value === null,
  });
  return [
    optional(
      "remuneration",
      i.remuneration,
      wordOf(r.remunerationKinds, fields.remunerationKind),
    ),
    optional("band", i.band, band === null ? null : i.bandValue(band)),
    optional(
      "creatorsWanted",
      i.creatorsWanted,
      fields.creatorsWanted === null ? null : String(fields.creatorsWanted),
    ),
    {
      key: "totalBudget",
      label: i.totalBudget,
      value: i.totalBudgetValue,
      sub: i.totalBudgetNote,
    },
    optional("reference", i.reference, filled(fields.internalReference)),
  ];
}

// --- The alerts (09 RG21 to RG23, RG95) ----------------------------------------------------------------

/** The findings of detection, then the duplicate where there is one: information, never a refusal. */
export function alertItemsOf(
  record: Pick<Record_, "alerts" | "duplicateOf">,
): { id: string; label: string; value: string; reasons: string[] }[] {
  const duplicate = duplicateLine(record);
  return [
    ...record.alerts.map((alert, at) => ({
      id: `${at}:${alert.code}:${alert.field}`,
      label: r.alerts.fields[alert.field] ?? alert.field,
      value: alertLine(alert),
      reasons: [],
    })),
    ...(duplicate === null
      ? []
      : [
          {
            id: "duplicate",
            label: t.duplicateLabel,
            value: duplicate,
            reasons: [],
          },
        ]),
  ];
}

// --- The way out to what a creator reads ---------------------------------------------------------------

/** The value of `?apercu=` that draws the campaign as a creator reads it (E17-Q03). */
export const CREATOR_VIEW_PARAM = "vue-createur";

export function creatorViewHref(campaignId: string): string {
  return `${recordHref(campaignId)}?apercu=${CREATOR_VIEW_PARAM}`;
}
