// The anonymous profile of a creator as a brand reads it (E06-Q05, EC-RUK-03-1; jalons/ruk/modele-archi.md §3,
// modele-secu.md S4): its address, what the record hands to its tab, and the page, in the order of the preview of
// apps/web (`apps/web/src/components/creator-profile/creator-preview-view.ts`, `cardOfProjection`, never imported): the
// alias, the short title and the bio, the first three visuals, the rows of the profile, each listed line with its
// badges, its bands and the source and date of its figures, the audience of the main line, the offer. The values are
// the layer A the record was served (`creator.anonymousView`) and nothing else: no legal name, handle, URL, exact
// figure, contact nor internal block exists in it (C62), and none is added here. A value that is not served is not
// shown. Pure functions; no price, rate, net or currency (D48, D78, RG103).
import type {
  CreatorProjectionBefore,
  CreatorProjectionNetwork,
} from "@influx/contracts/creator-projection";
import { messages } from "@/messages/fr";
import type {
  AnonymousProfileAnswer,
  AnonymousProfileVisual,
} from "@/lib/preview-channel";
import { humanCode } from "./queue-review-facts";
import { languageWords } from "./identified-search-view";
import { countryName } from "./view-model";

const t = messages.anonymousProfile;
const brandWords = messages.queueReview.preview;
const searchWords = messages.identifiedSearch;

/** The card shows the first three approved visuals (17 §7.1, RG84), as the preview of apps/web does. */
export const ANONYMOUS_VISUALS_SHOWN = 3;

/** The address of the tab: the record's own, with the preview asked; the bare address is the record (a logged read). */
export function anonymousProfileHref(accountId: string): string {
  return `/inscrits/${accountId}?apercu=profil-anonyme`;
}

/**
 * What the record answers to its tab: the view it was served, and the pictures it already drew of the visuals the card
 * shows (`imageOf` never reads); null while no view is served (an unpublished profile has none).
 */
export function anonymousAnswerOf(
  accountId: string,
  view: CreatorProjectionBefore | null,
  imageOf: (visualId: string) => Blob | null,
): AnonymousProfileAnswer | null {
  if (view === null) {
    return null;
  }
  const visuals: AnonymousProfileVisual[] = [];
  for (const visual of shownVisualsOf(view)) {
    const image = imageOf(visual.id);
    if (image !== null && image.type.startsWith("image/")) {
      visuals.push({ id: visual.id, image });
    }
  }
  return { kind: "answer", accountId, preview: view, visuals };
}

/** A labelled value, with the field of the projection it renders. */
export type AnonymousRow = { field: string; label: string; value: string };

export type AnonymousNetwork = {
  code: string;
  name: string;
  primary: boolean;
  badges: { level: string; text: string }[];
  metrics: AnonymousRow[];
  /** « Déclarés par le créateur · chiffres au 12 mars 2026 »: the source and the date of the figures (RG49). */
  figures: string;
};

export type AnonymousVisual = { id: string; position: number; name: string };

export type AnonymousProfileView = {
  /** « Profil 93JMS4 »: the one name a brand reads (D45). */
  alias: string;
  headline: string | null;
  bio: string | null;
  visuals: AnonymousVisual[];
  profile: AnonymousRow[];
  networks: AnonymousNetwork[];
  audience: AnonymousRow[];
  offer: AnonymousRow[];
};

function labelOf(
  table: Readonly<Record<string, string>>,
  code: string,
): string {
  return table[code] ?? humanCode(code);
}

// the words a brand reads: the brand page's own where they differ from the dossier's (brand-submitted-view.ts)
const TOPICS = { ...searchWords.topics, ...brandWords.topics };
const FORMATS = { ...searchWords.formats, ...brandWords.formats };

const UTC_DAY = new Intl.DateTimeFormat("fr-FR", {
  dateStyle: "long",
  timeZone: "UTC",
});

/** A day served as "YYYY-MM-DD" (0345, RUHS-1), told in UTC, long form, as apps/web tells it. */
function dayWords(day: string): string {
  return UTC_DAY.format(new Date(`${day.slice(0, 10)}T00:00:00Z`));
}

function row(field: string, label: string, value: string): AnonymousRow {
  return { field, label, value };
}

function listOf(values: readonly string[]): string {
  return values.join(", ");
}

function filled(text: string | null): string | null {
  return text === null || text.trim() === "" ? null : text;
}

function shownVisualsOf(
  view: CreatorProjectionBefore,
): CreatorProjectionBefore["visuals"] {
  return [...view.visuals]
    .sort((left, right) => left.order - right.order)
    .slice(0, ANONYMOUS_VISUALS_SHOWN);
}

/** The rows of the profile that carry no network: topics, tones, languages, residence, travel, experience. */
function profileRowsOf(p: CreatorProjectionBefore): AnonymousRow[] {
  const f = t.fields;
  const rows: AnonymousRow[] = [];
  if (p.primaryTopic !== null) {
    rows.push(
      row("primaryTopic", f.primaryTopic, labelOf(TOPICS, p.primaryTopic)),
    );
  }
  if (p.secondaryTopics.length > 0) {
    rows.push(
      row(
        "secondaryTopics",
        f.secondaryTopics,
        listOf(p.secondaryTopics.map((code) => labelOf(TOPICS, code))),
      ),
    );
  }
  if (p.tones.length > 0) {
    rows.push(
      row(
        "tones",
        f.tones,
        listOf(p.tones.map((code) => labelOf(t.tones, code))),
      ),
    );
  }
  if (p.publicationLanguages.length > 0) {
    rows.push(
      row(
        "publicationLanguages",
        f.publicationLanguages,
        listOf(p.publicationLanguages.map(languageWords)),
      ),
    );
  }
  rows.push(
    row(
      "residenceCountry",
      f.residenceCountry,
      countryName(p.residenceCountry),
    ),
  );
  if (p.travelScope !== null) {
    rows.push(
      row("travelScope", f.travelScope, labelOf(t.travel, p.travelScope)),
    );
  }
  if (p.collaborationExperience !== null) {
    rows.push(
      row(
        "collaborationExperience",
        f.collaborationExperience,
        labelOf(t.experience, p.collaborationExperience),
      ),
    );
  }
  return rows;
}

/** The audience of the main line, as bands (RG58): the main country and its band, the others, the ages, the gender. */
function audienceRowsOf(p: CreatorProjectionBefore): AnonymousRow[] {
  const rows: AnonymousRow[] = [];
  if (p.mainAudienceCountry !== null) {
    const country = countryName(p.mainAudienceCountry);
    rows.push(row("mainAudienceCountry", t.mainAudience, country));
    if (p.mainAudienceShareBand !== null) {
      rows.push(
        row(
          "mainAudienceShareBand",
          country,
          labelOf(t.shares, p.mainAudienceShareBand),
        ),
      );
    }
  }
  const others = p.audienceBands.filter((band) => band.dimension === "country");
  if (others.length > 0) {
    rows.push(
      row(
        "audienceBands",
        t.audienceCountries,
        listOf(
          others.map(
            (band) =>
              `${countryName(band.code)} : ${labelOf(t.shares, band.shareBand)}`,
          ),
        ),
      ),
    );
  }
  const ages = p.audienceBands.filter((band) => band.dimension === "age");
  if (ages.length > 0) {
    rows.push(
      row(
        "audienceBands",
        t.audienceAges,
        listOf(
          ages.map(
            (band) =>
              `${labelOf(t.ages, band.code)} : ${labelOf(t.shares, band.shareBand)}`,
          ),
        ),
      ),
    );
  }
  if (p.audienceGenderBand !== null) {
    rows.push(
      row(
        "audienceGenderBand",
        t.audienceGender,
        labelOf(t.genders, p.audienceGenderBand),
      ),
    );
  }
  return rows;
}

/** The offer: formats, rights, delay, exclusivity, non-monetary, availability, as served (RG103: no price). */
function offerRowsOf(p: CreatorProjectionBefore): AnonymousRow[] {
  const f = t.fields;
  const rows: AnonymousRow[] = [];
  if (p.formats.length > 0) {
    rows.push(
      row(
        "formats",
        f.formats,
        listOf(p.formats.map((code) => labelOf(FORMATS, code))),
      ),
    );
  }
  for (const [inclusion, label] of [
    ["included", f.usageIncluded],
    ["optional", f.usageOptional],
  ] as const) {
    const rights = p.usageRights.filter(
      (right) => right.inclusion === inclusion,
    );
    if (rights.length > 0) {
      rows.push(
        row(
          "usageRights",
          label,
          listOf(
            rights.map((right) => labelOf(brandWords.usageRights, right.code)),
          ),
        ),
      );
    }
  }
  if (p.deliveryLead !== null) {
    rows.push(
      row("deliveryLead", f.deliveryLead, labelOf(t.delivery, p.deliveryLead)),
    );
  }
  if (p.maxExclusivity !== null) {
    rows.push(
      row(
        "maxExclusivity",
        f.maxExclusivity,
        labelOf(brandWords.exclusivities, p.maxExclusivity),
      ),
    );
  }
  rows.push(
    row(
      "acceptsNonMonetary",
      f.acceptsNonMonetary,
      p.acceptsNonMonetary ? t.yes : t.no,
    ),
  );
  if (p.availability !== null) {
    rows.push(
      row(
        "availability",
        f.availability,
        labelOf(t.availability, p.availability),
      ),
    );
  }
  return rows;
}

/**
 * A listed line: the three priority metrics first, always in this order (RG113), the reach and the engagement after
 * them (the engagement only when served: never unverified, RG48); bands alone, never an exact figure (layer A).
 */
function networkOf(network: CreatorProjectionNetwork): AnonymousNetwork {
  const m = t.metrics;
  const metrics: AnonymousRow[] = [];
  for (const [field, label, table, band] of [
    ["audienceBand", m.followers, t.audienceBands, network.audienceBand],
    [
      "publicationFrequency",
      m.rhythm,
      t.publicationFrequencies,
      network.publicationFrequency,
    ],
    ["commentBand", m.comments, t.commentBands, network.commentBand],
    ["reachBand", m.reach, t.audienceBands, network.reachBand],
    ["engagementBand", m.engagement, t.engagementBands, network.engagementBand],
  ] as const) {
    if (band !== null) {
      metrics.push(row(field, label, labelOf(table, band)));
    }
  }
  const source = labelOf(t.sources, network.figuresSource);
  return {
    code: network.networkCode,
    name: labelOf(messages.verificationQueue.networks, network.networkCode),
    primary: network.isPrimary,
    badges: network.badges.map((badge) => ({
      level: badge.level,
      text: t.badges[badge.level]?.(dayWords(badge.since)) ?? badge.level,
    })),
    metrics,
    figures:
      network.figuresMeasuredAt === null
        ? t.figuresUndated(source)
        : t.figuresAt(source, dayWords(network.figuresMeasuredAt)),
  };
}

/** The page of the anonymous profile, from the view the record was served, as it is. */
export function anonymousProfileOf(
  view: CreatorProjectionBefore,
): AnonymousProfileView {
  return {
    alias: t.aliasName(view.alias),
    headline: filled(view.headline),
    bio: filled(view.bio),
    visuals: shownVisualsOf(view).map((visual) => ({
      id: visual.id,
      position: visual.order,
      name: messages.accountCreator.visualName(visual.order),
    })),
    profile: profileRowsOf(view),
    networks: view.networks.map(networkOf),
    audience: audienceRowsOf(view),
    offer: offerRowsOf(view),
  };
}
