// « Ce que voit une marque » on the body of the anonymous profile (E15.1; docs/mvp/07 RG102, RG104; jalons/ruh line 09,
// F0 Q6, A §5, M §7, B §5, S-3): the answer of `GET /v1/me/creator-profile/preview` drawn by the view of the brand's page
// (`profileViewOf`, the same rules of visibility, E15.1-CA07), and nothing else. The tab « avant » is that view of the
// layer A as it is; the tab « après » writes, in the slots that only this module fills, what an introduction reveals and
// the API serves: the handle and the address typed as text (E15-Q4), the exact figures beside the bands they replace,
// the exact shares drawn from 0 to their value (B Q5), with the source and the date of the main line. « Proposé car » is
// an example built of the served values alone (M §7), announced as such, absent under two reasons. No region, no date of
// sign-up, no vigilance: none is served here (RG104). Pure functions, unit-tested; no amount (D48, D78, RG103).
import type {
  CreatorPreviewResponse,
  CreatorProfileProjection,
  CreatorProjectionAfter,
  CreatorProjectionBefore,
  CreatorProjectionIdentifiedNetwork,
} from "@influx/contracts/creator-projection";
import type { CreatorSearchReason } from "@influx/contracts/creator-search";
import {
  profileScoresViewOf,
  type ProfileScoresView,
  type SearchLabels,
} from "@/components/creator-search/creator-search-view";
import { isOfficialSource } from "@/components/member/ui/provenance-view";
import {
  keyFigureEntriesOf,
  keyFiguresLabelOf,
  lineFigureEntriesOf,
  lineKeysOf,
  MAIN_AUDIENCE_KEY,
  profileViewOf,
  type AnonymousProfileView,
  type OpenedProfile,
  type ProfileAudience,
  type ProfileFigure,
  type ProfileFigureEntry,
  type ProfileRange,
} from "@/components/creator-search/shortlists-view";
import {
  afterEmptyOf,
  previewCardOf,
  type PreviewAfterEmpty,
  type PreviewRow,
  type PreviewTab,
} from "./creator-preview-view";

/** What one tab of the preview draws. */
export type PreviewBody = {
  /** The body of the anonymous profile, the tab's revealed values written in. */
  view: AnonymousProfileView;
  /** E15.1-S09: the sentence of the tab under the title. */
  mode: string;
  /** E15.1-S14: « Exemple : … » above the reasons; null when the section is absent (no reason drawn either). */
  example: string | null;
  /**
   * SAH-08 (modele §5): « Scores INFLUXX » as the preview serves them, one key for both tabs, drawn by the brand's own
   * section (layer A: no format, no point, no advice); null when none is served (the screen says so).
   */
  scores: ProfileScoresView | null;
  /** The sentence above the section (« mêmes scores avant et après ») and the notice standing in for it. */
  scoresText: { note: string; empty: string };
  /** The tab « après » reveals nothing more: why (the screen says so instead of drawing the same page twice). */
  afterEmpty: PreviewAfterEmpty | null;
};

/** The rank of a badge level, the highest first (08 RG35, palier 3), as the search ranks them. */
const BADGE_RANK: Readonly<Record<string, number>> = {
  audience_verified: 2,
  account_verified: 1,
};

/**
 * The reasons of the example (M §7): the main topic, then the main audience country and its band, then the highest
 * badge of the main line, in the order of the mockup (jalons/ruh R1, founder 2026-12-11: the mockup is the truth), each
 * from a value served and none other; fewer than two, none (a card is served with two to four, 10 RG41: one alone
 * would show a card that does not exist).
 */
export function exampleReasonsOf(
  before: CreatorProjectionBefore,
): CreatorSearchReason[] {
  const reasons: CreatorSearchReason[] = [];
  const main = before.networks.find((network) => network.isPrimary);
  const [highest] = [...(main?.badges ?? [])].sort(
    (a, b) => (BADGE_RANK[b.level] ?? 0) - (BADGE_RANK[a.level] ?? 0),
  );
  if (before.primaryTopic !== null) {
    reasons.push({
      code: "primary_topic",
      params: { topic: before.primaryTopic },
    });
  }
  if (
    before.mainAudienceCountry !== null &&
    before.mainAudienceShareBand !== null
  ) {
    reasons.push({
      code: "main_audience",
      params: {
        country: before.mainAudienceCountry,
        shareBand: before.mainAudienceShareBand,
      },
    });
  }
  if (main !== undefined && highest !== undefined) {
    reasons.push({
      code: highest.level,
      params: { network: main.networkCode },
    });
  }
  return reasons.length >= 2 ? reasons : [];
}

/**
 * The precision under a reason of the example (the mockup, jalons/ruh R1): the example is a brand that searches the
 * topic and the country it names (the frozen sentence above it), so the topic and the country are its criteria, said
 * in the words E02b §4 writes for them; the badge keeps the precision of the brand's page.
 */
const EXAMPLE_DETAILS: Readonly<Partial<Record<string, string>>> = {
  primary_topic: "profile.reasonDetail.topic_match",
  main_audience: "profile.reasonDetail.audience_country_match",
};

function withExampleDetails(
  view: AnonymousProfileView,
  labels: SearchLabels,
): AnonymousProfileView {
  return {
    ...view,
    reasonItems: view.reasonItems.map((reason) => {
      const key = EXAMPLE_DETAILS[reason.code];
      return key === undefined
        ? reason
        : { ...reason, detail: labels.text(key) };
    }),
  };
}

/**
 * The sentence of the example (frozen, RU-30): the topic and the country of the audience it names are served, or the
 * section is absent (EC-RUH-09-1: a frozen sentence is never written with a hole).
 */
function exampleOf(
  before: CreatorProjectionBefore,
  reasons: readonly CreatorSearchReason[],
  labels: SearchLabels,
): string | null {
  if (
    reasons.length === 0 ||
    before.primaryTopic === null ||
    before.mainAudienceCountry === null
  ) {
    return null;
  }
  return labels.card.text("preview.example", {
    topic: labels.card.topic(before.primaryTopic),
    country: labels.card.country(before.mainAudienceCountry),
  });
}

/**
 * The page a brand would open, from the layer A served to the creator: no region, no vigilance (not served here); the
 * scores are the ones the preview serves for his storefront, as the opened profile serves them (SAH 03, D117).
 */
function openedOf(
  before: CreatorProfileProjection,
  reasons: CreatorSearchReason[],
  scores: CreatorPreviewResponse["scores"],
): OpenedProfile {
  return {
    state: "profile",
    creator: before,
    residenceRegion: null,
    reasons,
    vigilance: null,
    scores,
  };
}

/** Which exact figure stands for which band, in the order of D61 and RG113. */
const EXACT_OF_BAND = [
  ["audienceBand", "followersCount"],
  ["publicationFrequency", "postsLast30Days"],
  ["commentBand", "avgCommentsPerPost"],
  ["reachBand", "avgReachPerPost"],
] as const;

type ExactField = (typeof EXACT_OF_BAND)[number][1];

/** The key figures hold the three priority ones alone (E15.1-S13, cases 2 to 4): never the reach. */
const KEY_EXACT_OF_BAND = EXACT_OF_BAND.slice(0, 3);

/**
 * The figures in their order, each exact one in place of its band (or alone when no band is served), the others kept;
 * `exactItem` writes an exact figure. Whether at least one is exact.
 */
function withExact(
  entries: readonly ProfileFigureEntry[],
  line: CreatorProjectionIdentifiedNetwork | undefined,
  exactItem: (band: string, value: number) => ProfileFigure,
  pairs: readonly (readonly [string, ExactField])[] = EXACT_OF_BAND,
): { items: ProfileFigure[]; revealed: boolean } {
  const items: ProfileFigure[] = [];
  let revealed = false;
  const bandFields = new Set<string>(pairs.map(([band]) => band));
  // what stands before the bands (the badge of the key figures) stays first
  for (const entry of entries) {
    if (entry.field === null) {
      items.push(entry.item);
    }
  }
  for (const [band, exactField] of pairs) {
    const value = line?.[exactField] ?? null;
    const kept = entries.find((entry) => entry.field === band);
    if (value !== null) {
      items.push(exactItem(band, value));
      revealed = true;
    } else if (kept !== undefined) {
      items.push(kept.item);
    }
  }
  // the engagement and any other band, after them (RG48: never from a declared rate)
  for (const entry of entries) {
    if (entry.field !== null && !bandFields.has(entry.field)) {
      items.push(entry.item);
    }
  }
  return { items, revealed };
}

/** An exact figure of a line (E15.1-S18): Abonnés, Publications en 30 jours, Commentaires par publication, the reach. */
function lineExactOf(labels: SearchLabels) {
  return (band: string, value: number): ProfileFigure => {
    const count = labels.card.count(value);
    switch (band) {
      case "audienceBand":
        return {
          label: labels.text("profile.metrics.followers"),
          value: count,
        };
      case "publicationFrequency":
        return {
          label: labels.card.text("preview.metrics.posts"),
          value: count,
          sub: labels.card.text("preview.metrics.last30"),
        };
      case "commentBand":
        return {
          label: labels.text("profile.metrics.comments"),
          value: count,
          sub: labels.text("profile.metrics.perPost"),
        };
      default:
        return {
          label: labels.card.text("preview.metrics.reach"),
          value: count,
        };
    }
  };
}

/**
 * An exact key figure of the main line (E15.1-S13) as the mockup draws it: « 47 900 » in large over « abonnés » in
 * small, « 14 » over « publications en 30 jours »; the unit is written once, never inside the figure (jalons/ruh R2).
 */
function keyExactOf(labels: SearchLabels) {
  const line = lineExactOf(labels);
  return (band: string, value: number): ProfileFigure => {
    const count = labels.card.count(value);
    switch (band) {
      case "audienceBand":
        return {
          label: labels.card.text("preview.line.followers", { count: value }),
          value: count,
        };
      case "publicationFrequency":
        return {
          label: labels.card.text("preview.line.posts30", { count: value }),
          value: count,
        };
      case "commentBand":
        return {
          label: labels.card.text("preview.line.comments", { count: value }),
          value: count,
        };
      default:
        return line(band, value);
    }
  };
}

/** A share drawn from 0 to its value (B Q5), the value written beside it. */
function shareRangeOf(
  labels: SearchLabels,
  label: string,
  share: number,
): ProfileRange {
  return {
    label,
    from: 0,
    to: share,
    valueLabel: `${labels.card.count(share)} %`,
  };
}

/** The words of a code of a group of `creatorProfile`, or the code itself. */
function wordsOf(labels: SearchLabels, group: string, code: string): string {
  const key = `${group}.${code}`;
  return labels.card.has(key) ? labels.card.text(key) : code;
}

/**
 * The audience of one line in the tab « après » (E15.1-S19; D110 B4: line by line): the exact shares of that line served
 * in place of the bands of their dimension, from 0 to their value; the gender in one sentence when its three shares are
 * served, else the shares served one by one; the source and the date of that line under them. A dimension without an
 * exact share keeps its bands; a line without any keeps them all, without the note.
 */
function revealedAudienceOf(
  audience: ProfileAudience,
  shares: CreatorProjectionAfter["audienceShares"],
  source: string | null,
  labels: SearchLabels,
): ProfileAudience {
  if (shares.length === 0) {
    return audience;
  }
  const of = (dimension: "country" | "age" | "gender") =>
    shares.filter((share) => share.dimension === dimension);
  const countries = of("country").map((share) =>
    shareRangeOf(labels, labels.card.country(share.code), share.share),
  );
  const ages = of("age").map((share) =>
    shareRangeOf(
      labels,
      wordsOf(labels, "preview.age", share.code),
      share.share,
    ),
  );
  const genders = of("gender");
  const genderShare = (code: string) =>
    genders.find((share) => share.code === code)?.share;
  const [female, male, other] = ["female", "male", "other"].map(genderShare);
  let gender = audience.gender;
  if (female !== undefined && male !== undefined && other !== undefined) {
    gender = labels.card.text("preview.sharesLine", {
      female: labels.card.count(female),
      male: labels.card.count(male),
      other: labels.card.count(other),
    });
  } else if (genders.length > 0) {
    gender = genders
      .map(
        (share) =>
          `${wordsOf(labels, "preview.gender", share.code)} ${labels.card.count(share.share)} %`,
      )
      .join(", ");
  }
  return {
    ...audience,
    countries: countries.length === 0 ? audience.countries : countries,
    mainCountry: countries.length === 0 ? audience.mainCountry : null,
    ages: ages.length === 0 ? audience.ages : ages,
    gender,
    ...(source === null ? {} : { revealedNote: source }),
  };
}

/** The handle and the address the creator typed, as text (E15-Q4: never a link). */
function identityOf(
  line: CreatorProjectionIdentifiedNetwork,
  labels: SearchLabels,
): PreviewRow[] {
  const rows: PreviewRow[] = [];
  if (line.handle !== null) {
    rows.push({
      field: "handle",
      label: labels.card.text("networks.fields.handle.label"),
      value: line.handle,
    });
  }
  if (line.profileUrl !== null) {
    rows.push({
      field: "profileUrl",
      label: labels.card.text("networks.fields.profileUrl.label"),
      value: line.profileUrl,
    });
  }
  return rows;
}

/** The tab « après » written into the view of the tab « avant »: only the values the API served in `after`. */
function revealedViewOf(
  view: AnonymousProfileView,
  opened: OpenedProfile,
  after: CreatorProjectionAfter,
  labels: SearchLabels,
): AnonymousProfileView {
  const lineOf = (code: string) =>
    after.networks.find((network) => network.networkCode === code);
  const main = after.networks.find((network) => network.isPrimary);
  const keyLabel = keyFiguresLabelOf(opened, labels);
  // SAE modele §5: a line the official API feeds shows no exact figure and no exact share, whatever is typed
  const exactLineOf = (line: CreatorProjectionIdentifiedNetwork | undefined) =>
    line === undefined || isOfficialSource(line.figuresSource)
      ? undefined
      : line;
  const key = withExact(
    keyFigureEntriesOf(opened, labels),
    exactLineOf(main),
    keyExactOf(labels),
    KEY_EXACT_OF_BAND,
  );
  const networks = view.networks.map((network) => {
    const line = lineOf(network.code);
    const served = opened.creator.networks.find(
      (candidate) => candidate.networkCode === network.code,
    );
    if (line === undefined || served === undefined) {
      return network;
    }
    // the three figures of the mockup a line, exact or in bands (jalons/ruh R1): never the reach
    const figures = withExact(
      lineFigureEntriesOf(served, labels),
      exactLineOf(line),
      lineExactOf(labels),
      KEY_EXACT_OF_BAND,
    );
    return {
      ...network,
      figures: figures.items,
      provenance: line.figuresSource,
      revealed: {
        identity: identityOf(line, labels),
        figures: figures.revealed,
        // an observed line: this session reads none of its exact figures (EC-L2G-09-3), said rather than invented;
        // an official one likewise: no door gives the creator the official figure (SAE modele §5, EC-SAE-4)
        observedNote: isOfficialSource(line.figuresSource)
          ? labels.card.text("preview.official")
          : line.figuresSource === "agent_observed" &&
              line.followersCount === null
            ? labels.card.text("preview.observed")
            : null,
      },
    };
  });
  // D110: each slide paired with its line by the key of the line (RG42), its own shares and its own source
  const afterKeys = lineKeysOf(after.networks);
  const viewKeys = lineKeysOf(
    view.networks.map((network) => ({ networkCode: network.code })),
  );
  const audiences = view.audiences.map((audience) => {
    const line = after.networks[afterKeys.indexOf(audience.key)];
    const typedShares =
      line?.audienceShares ??
      (audience.key === MAIN_AUDIENCE_KEY &&
      (main === undefined || !isOfficialSource(main.figuresSource))
        ? after.audienceShares
        : []);
    // an official line carries no exact share: the shares typed would pass for official ones (SAE modele §5)
    const shares =
      line !== undefined && isOfficialSource(line.figuresSource)
        ? []
        : typedShares;
    const source =
      view.networks[viewKeys.indexOf(audience.key)]?.source ??
      (audience.key === MAIN_AUDIENCE_KEY
        ? (view.networks.find((network) => network.primary)?.source ?? null)
        : null);
    return revealedAudienceOf(audience, shares, source, labels);
  });
  return {
    ...view,
    keyFigures:
      keyLabel === null || key.items.length === 0
        ? null
        : { label: keyLabel, items: key.items, revealed: key.revealed },
    networks,
    audiences,
  };
}

/** One tab of the preview, from the answer of the API as it is. */
export function previewBodyOf(
  preview: CreatorPreviewResponse,
  tab: PreviewTab,
  labels: SearchLabels,
  list: (items: string[]) => string = (items) => items.join(", "),
): PreviewBody {
  const reasons = exampleReasonsOf(preview.before);
  const example = exampleOf(preview.before, reasons, labels);
  const opened = openedOf(
    preview.before,
    example === null ? [] : reasons,
    preview.scores,
  );
  const before = withExampleDetails(
    profileViewOf(opened, labels, list),
    labels,
  );
  const afterEmpty =
    tab === "after"
      ? afterEmptyOf(previewCardOf(preview, "after", labels.card))
      : null;
  return {
    scores: profileScoresViewOf(
      preview.scores,
      before.networks.map((network) => network.code),
      (code) => labels.card.network(code),
    ),
    scoresText: {
      note: labels.card.text("preview.scoresNote"),
      empty: labels.card.text("preview.scoresEmpty"),
    },
    view:
      tab === "after"
        ? revealedViewOf(before, opened, preview.after, labels)
        : before,
    mode: labels.card.text(
      tab === "before" ? "preview.mode.before" : "preview.mode.after",
    ),
    example,
    afterEmpty,
  };
}
