// What the decision on a brand profile reads out of the opening, block by block, as proto-bo-decision.html draws it
// (RUJ-05; E05.1-S07 to S26; jalons/ruj/modele-po.md §3, §4, §6; modele-ux.md §4): « À savoir », the checks of
// « À contrôler » with their questions (a closed table, never a verdict), « Ce qu'elle recherche », « Entreprise et
// conditions » with what is not filled grouped on one line, « Compte », the contact person and the events the
// opening serves. Pure functions, outside the components. No rule is decided here: apps/api serves the profile as
// validated, the revisions side by side with it, the alerts and the reasons; this module words and orders.
import type {
  ModeratedFieldCode,
  OpenEntryResponse,
  RejectionReasonCode,
  ReviewAlert,
  ReviewedProfile,
  ReviewedRevision,
} from "@influx/contracts/backoffice-queues";
import { messages } from "@/messages/fr";
import {
  alertLine,
  humanCode,
  languageName,
  logoLine,
  type ChangeSet,
} from "./queue-review-facts";
import { fieldWords } from "./queue-view-model";
import { countryName, formatShortDateTime } from "./view-model";

const t = messages.queueReview;

const labels = messages.identifiedSearch;

/** A sector in French, by the table of the reference list the backoffice holds (E05.1-S16, as drawn). */
export function sectorWords(code: string): string {
  return labels.sectors[code] ?? humanCode(code);
}

/** A theme in French, by the same table (E05.1-S17, S21). */
export function topicWords(code: string): string {
  return labels.topics[code] ?? humanCode(code);
}

/** « a », « a et b », « a, b et c ». */
export function wordsWithAnd(words: readonly string[]): string {
  if (words.length <= 1) {
    return words.join("");
  }
  return `${words.slice(0, -1).join(", ")}${t.know.and}${words.at(-1) ?? ""}`;
}

function revisionsByField(
  revisions: readonly ReviewedRevision[],
): ReadonlyMap<ModeratedFieldCode, ReviewedRevision> {
  return new Map(revisions.map((revision) => [revision.fieldCode, revision]));
}

/** The fields a revision changes, once each, in the order of the opening. */
export function revisedFields(view: OpenEntryResponse): ModeratedFieldCode[] {
  return [...revisionsByField(view.revisions).keys()];
}

/**
 * The fields whose line carries the badge « Alerte » (modele-ux.md §5): the one the alert names; a likeness names
 * none, so it stands on the trading name, a domain already used on the website.
 */
function alertedFields(
  alerts: readonly ReviewAlert[],
): ReadonlySet<ModeratedFieldCode> {
  return new Set(
    alerts.map((alert) =>
      alert.code === "duplicate_brand"
        ? "advertiser.brand_name"
        : alert.code === "duplicate_domain"
          ? "advertiser.website_domain"
          : alert.field,
    ),
  );
}

// --- À savoir (E05.1-S07 to S09) -------------------------------------------------------------------

export type KnowBlock = { alerts: string[]; kind: string };

export function knowBlock(view: OpenEntryResponse): KnowBlock {
  const alerts = view.alerts.map(alertLine);
  if (view.entry.kind === "submission") {
    return { alerts, kind: t.know.submission };
  }
  const fields = revisedFields(view);
  return {
    alerts,
    kind:
      fields.length === 0
        ? t.written.noRevision
        : t.know.revision(
            fields.length,
            wordsWithAnd(fields.map((field) => t.know.fields[field])),
          ),
  };
}

// --- À contrôler (E05.1-S13 to S20; P E05-Q07, E05-Q16) ---------------------------------------------

/** The closed table of the questions each field can call (P §4): the codes served, never a verdict. */
const QUESTIONS: Readonly<
  Record<ModeratedFieldCode, readonly RejectionReasonCode[]>
> = {
  "advertiser.brand_name": ["misleading_brand_name", "duplicate_brand"],
  "advertiser.logo": ["logo_non_compliant"],
  "advertiser.tagline": ["contact_in_public_field", "illicit_content"],
  "advertiser.presentation": [
    "presentation_insufficient",
    "contact_in_public_field",
    "illicit_content",
  ],
  "advertiser.primary_sector": ["sector_inconsistent"],
  "advertiser.website_domain": ["duplicate_brand"],
  "advertiser.contact_role": [],
};

/** The questions of a field, among the reasons the opening served only (E05.1-CA07). */
export function questionsOf(
  field: ModeratedFieldCode,
  served: readonly { code: RejectionReasonCode }[],
): string[] {
  const codes = new Set(served.map((reason) => reason.code));
  return QUESTIONS[field].flatMap((code) =>
    code !== "other" && codes.has(code) ? [t.check.questions[code]] : [],
  );
}

/** The lines of the screen a check stands for, to say that it moved after the reading (B §5). */
const CHANGE_KEYS: Readonly<Record<ModeratedFieldCode, readonly string[]>> = {
  "advertiser.brand_name": ["brandName"],
  "advertiser.logo": ["logo.active", "logo.inReview"],
  "advertiser.tagline": ["tagline"],
  "advertiser.presentation": ["presentation"],
  "advertiser.primary_sector": ["primarySector", "secondarySectors"],
  "advertiser.website_domain": ["websiteDomain"],
  "advertiser.contact_role": ["contactRole"],
};

export type CheckRow = {
  field: ModeratedFieldCode;
  label: string;
  /** `big`: a name in the display face; `text`: a text of 16 px that keeps its breaks; `logo`: the plate. */
  shape: "big" | "text" | "logo";
  /** The value the agent decides on: the proposed one when the field is revised; null when empty. */
  value: string | null;
  /** The logo shown, by the id the opening served; null without one. */
  logo: { id: string; state: "active" | "inReview" } | null;
  meta: string | null;
  /** The validated value a revision replaces, in words. */
  before: string | null;
  near: string | null;
  questions: string[];
  /** The field is in `revisions` (badge « Modifié »). */
  changed: boolean;
  /** The field moved after the first reading (« modifié après examen »). */
  stale: boolean;
  /** The website: an internal value of the dossier, never on the public page (RU-23). */
  internal: boolean;
  /** An alert names the field (badge « Alerte »). */
  alerted: boolean;
};

function textOf(value: ReviewedRevision["proposed"]): string | null {
  return value.kind === "text" ? value.text : null;
}

function filled(value: string | null): string | null {
  return value === null || value.trim() === "" ? null : value;
}

function readable(
  field: ModeratedFieldCode,
  value: string | null,
): string | null {
  const text = filled(value);
  if (text === null) {
    return null;
  }
  return field === "advertiser.primary_sector" ||
    field === "advertiser.contact_role"
    ? field === "advertiser.primary_sector"
      ? sectorWords(text)
      : humanCode(text)
    : text;
}

/** The validated value a revision replaces, as the dossier wrote it (`queue-review-facts` words). */
function beforeOf(revision: ReviewedRevision): string {
  if (revision.validated.kind === "logo") {
    return revision.validated.logoObjectId === null
      ? t.written.logoNoneYet
      : t.written.logoCurrent;
  }
  return (
    readable(revision.fieldCode, revision.validated.text) ??
    t.written.emptyValue
  );
}

function shownLogo(
  profile: ReviewedProfile,
  revision: ReviewedRevision | undefined,
): CheckRow["logo"] {
  const { active, inReview } = profile.logos;
  if (revision !== undefined && revision.proposed.kind === "logo") {
    if (revision.proposed.logoObjectId === null) {
      return null;
    }
    if (inReview !== null) {
      return { id: inReview.id, state: "inReview" };
    }
  }
  return active === null ? null : { id: active.id, state: "active" };
}

/** The logo the screen shows and reads once, by the id the opening served; null when it shows none. */
export function shownLogoIdOf(view: OpenEntryResponse): string | null {
  const revision = revisionsByField(view.revisions).get("advertiser.logo");
  return shownLogo(view.profile, revision)?.id ?? null;
}

export function checkRows(
  view: OpenEntryResponse,
  changes: ChangeSet | null,
): CheckRow[] {
  const { profile, account, reasons } = view;
  const revised = revisionsByField(view.revisions);
  const alerted = alertedFields(view.alerts);
  const stale = (field: ModeratedFieldCode): boolean =>
    changes !== null &&
    [...CHANGE_KEYS[field], `revision.${field}`].some((key) =>
      changes.keys.has(key),
    );
  const row = (
    field: ModeratedFieldCode,
    label: string,
    shape: CheckRow["shape"],
    live: string | null,
    extra: Partial<Pick<CheckRow, "meta" | "near" | "logo" | "internal">> = {},
  ): CheckRow => {
    const revision = revised.get(field);
    const value =
      revision === undefined
        ? readable(field, live)
        : readable(field, textOf(revision.proposed));
    return {
      field,
      label,
      shape,
      value,
      logo: extra.logo ?? null,
      meta: extra.meta ?? null,
      before: revision === undefined ? null : beforeOf(revision),
      near: extra.near ?? null,
      questions: questionsOf(field, reasons),
      changed: revision !== undefined,
      stale: stale(field),
      internal: extra.internal === true,
      alerted: alerted.has(field),
    };
  };
  const rows: CheckRow[] = [
    row(
      "advertiser.brand_name",
      t.check.labels.brandName,
      "big",
      profile.brandName,
    ),
  ];
  const logo = shownLogo(profile, revised.get("advertiser.logo"));
  const logoFacts =
    logo === null
      ? null
      : profile.logos[logo.state === "active" ? "active" : "inReview"];
  rows.push(
    row("advertiser.logo", t.check.labels.logo, "logo", null, {
      logo,
      meta: logoFacts == null ? null : logoLine(logoFacts),
    }),
  );
  // D106: the tagline, before the presentation, once filled or revised (P E05-Q07)
  const tagline = row(
    "advertiser.tagline",
    t.check.labels.tagline,
    "text",
    profile.tagline,
  );
  if (tagline.value !== null || tagline.changed) {
    rows.push(tagline);
  }
  const presentation = row(
    "advertiser.presentation",
    t.check.labels.presentation,
    "text",
    profile.presentation,
  );
  rows.push({
    ...presentation,
    meta:
      presentation.value === null
        ? null
        : t.check.length(
            [...presentation.value].length,
            languageName(account.preferredLanguage),
          ),
  });
  const topics = profile.lists.topics.map(topicWords);
  rows.push(
    row(
      "advertiser.primary_sector",
      t.check.labels.primarySector,
      "big",
      profile.primarySector,
      {
        meta: t.check.secondary(
          profile.lists.secondarySectors.length === 0
            ? t.none
            : profile.lists.secondarySectors.map(sectorWords).join(", "),
        ),
        near: topics.length === 0 ? null : t.check.near(topics.join(", ")),
      },
    ),
  );
  if (revised.has("advertiser.website_domain")) {
    rows.push(
      row(
        "advertiser.website_domain",
        t.check.labels.websiteDomain,
        "text",
        profile.websiteDomain,
        { internal: true },
      ),
    );
  }
  if (revised.has("advertiser.contact_role")) {
    rows.push(
      row(
        "advertiser.contact_role",
        t.check.labels.contactRole,
        "text",
        profile.contactRole,
      ),
    );
  }
  return rows;
}

// --- Ce qu'elle recherche, Entreprise et conditions (E05.1-S21 to S23) -------------------------------

export type Prop = {
  key: string;
  label: string;
  value: string;
  internal?: boolean;
  stale?: boolean;
  alerted?: boolean;
};

function listWords(
  values: readonly string[],
  render: (value: string) => string,
): string | null {
  return values.length === 0 ? null : values.map(render).join(", ");
}

function staleOf(changes: ChangeSet | null, key: string): boolean {
  return changes?.keys.has(key) === true;
}

/** The five properties of « Ce qu'elle recherche », the ones filled only (E05.1-CA11). */
export function lookProps(
  view: OpenEntryResponse,
  changes: ChangeSet | null,
): Prop[] {
  const { lists } = view.profile;
  const f = t.facts;
  const lines: [string, string, string | null][] = [
    ["topics", f.topics, listWords(lists.topics, topicWords)],
    ["networks", f.networks, listWords(lists.networks, humanCode)],
    ["formats", f.formats, listWords(lists.formats, humanCode)],
    [
      "audienceCountries",
      f.audienceCountries,
      listWords(lists.audienceCountries, countryName),
    ],
    [
      "targetMarkets",
      f.targetMarkets,
      listWords(lists.targetMarkets, countryName),
    ],
    [
      "workingLanguages",
      f.workingLanguages,
      listWords(lists.workingLanguages, languageName),
    ],
  ];
  return lines.flatMap(([key, label, value]) =>
    value === null ? [] : [{ key, label, value, stale: staleOf(changes, key) }],
  );
}

function companySizeWords(band: string | null): string | null {
  if (band === null) {
    return null;
  }
  const known = t.companySizes as Readonly<Record<string, string>>;
  return known[band] ?? humanCode(band);
}

/**
 * « Entreprise et conditions »: the properties filled, then the others named on one line (« Non renseignés : … »).
 * The website stands here, « interne », unless a revision puts it among the checks (P E05-Q07).
 */
export function conditionsBlock(
  view: OpenEntryResponse,
  changes: ChangeSet | null,
): { props: Prop[]; unset: string | null } {
  const { profile } = view;
  const { lists } = profile;
  const f = t.facts;
  const revised = new Set(revisedFields(view));
  const lines: [string, string, string | null, boolean, boolean][] = [
    [
      "companySize",
      f.companySize,
      companySizeWords(profile.companySize),
      true,
      false,
    ],
    [
      "websiteDomain",
      f.websiteDomain,
      filled(profile.websiteDomain),
      !revised.has("advertiser.website_domain"),
      true,
    ],
    // the secondary sectors are read beside the primary one; only their absence is said here, as drawn
    [
      "secondarySectors",
      f.secondarySectors,
      null,
      lists.secondarySectors.length === 0,
      false,
    ],
    [
      "exclusivity",
      f.exclusivity,
      profile.exclusivityBand === null
        ? null
        : humanCode(profile.exclusivityBand),
      true,
      false,
    ],
    [
      "rhythm",
      f.rhythm,
      profile.collaborationRhythm === null
        ? null
        : humanCode(profile.collaborationRhythm),
      true,
      false,
    ],
    [
      "nonMonetary",
      f.nonMonetary,
      profile.offersNonMonetary === null
        ? null
        : profile.offersNonMonetary
          ? t.yes
          : t.no,
      true,
      false,
    ],
    [
      "usageRights",
      f.usageRights,
      listWords(lists.usageRights, humanCode),
      true,
      false,
    ],
  ];
  const props: Prop[] = [];
  const unset: string[] = [];
  for (const [key, label, value, here, internal] of lines) {
    if (!here) {
      continue;
    }
    if (value === null) {
      unset.push(fieldWords(label));
    } else {
      props.push({
        key,
        label,
        value,
        internal,
        stale: staleOf(changes, key),
        // the website is the one property here an alert can name
        alerted:
          key === "websiteDomain" &&
          alertedFields(view.alerts).has("advertiser.website_domain"),
      });
    }
  }
  return {
    props,
    unset: unset.length === 0 ? null : t.unsetList(unset.join(", ")),
  };
}

// --- Compte, interlocuteur, historique (E05.1-S24 to S26) --------------------------------------------

/** « Belgique · compte en français · responsable : Julien · fonction de l'interlocuteur : Marketing · … ». */
export function accountLine(view: OpenEntryResponse): string {
  const { account, profile } = view;
  const parts = [
    countryName(account.countryCode),
    t.account.language(languageName(account.preferredLanguage)),
  ];
  if (account.owner?.displayName != null) {
    parts.push(t.account.owner(account.owner.displayName));
  }
  if (
    profile.contactRole !== null &&
    !revisedFields(view).includes("advertiser.contact_role")
  ) {
    parts.push(t.account.contactRole(humanCode(profile.contactRole)));
  }
  if (profile.completenessPercent !== null) {
    parts.push(t.account.completeness(profile.completenessPercent));
  }
  return parts.join(t.separator);
}

/** The contact person, the lines served only (E05.1-CA12: never outside the identified frame). */
export function contactProps(
  contact: ReviewedProfile["contact"],
): { key: string; label: string; value: string }[] {
  const lines: [string, string, string | null][] = [
    ["firstName", t.contact.firstName, contact.firstName],
    ["email", t.contact.email, contact.email],
    ["phone", t.contact.phone, contact.phone],
    ["url", t.contact.url, contact.url],
  ];
  return lines.flatMap(([key, label, value]) => {
    const text = filled(value);
    return text === null ? [] : [{ key, label, value: text }];
  });
}

export type HistoryItem = { at: string; time: string; text: string };

/**
 * The events the opening serves, oldest first (E05-Q08: nothing that is not served): the filing, the claim in
 * force, the last lifting, the decision of a closed entry.
 */
export function historyItems(view: OpenEntryResponse): HistoryItem[] {
  const { entry } = view;
  const h = t.history;
  const items: { at: string; text: string }[] = [
    { at: entry.createdAt, text: h.filed },
  ];
  const lifted = entry.lastForcedRelease;
  if (lifted !== null) {
    items.push({
      at: lifted.releasedAt,
      text: h.lifted(lifted.releasedBy?.displayName ?? null),
    });
  }
  if (entry.state === "open" && entry.claim.claimedAt !== null) {
    items.push({
      at: entry.claim.claimedAt,
      text: h.taken(entry.claim.holder?.displayName ?? null),
    });
  }
  const { decision } = entry;
  if (decision !== null) {
    const name = decision.decidedBy?.displayName ?? null;
    items.push({
      at: decision.decidedAt,
      text:
        entry.state === "published"
          ? h.published(name)
          : entry.state === "rejected"
            ? h.rejected(name)
            : h.withdrawn,
    });
  }
  return items
    .sort((a, b) => Date.parse(a.at) - Date.parse(b.at))
    .map((item) => ({ ...item, time: formatShortDateTime(item.at) }));
}
