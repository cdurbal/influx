// One list of the brand as its page draws it (E09.2; docs/mvp/10 RG47, RG49, RG63; 17 §4.9, §7.1; jalons/ruh line 07, M §4,
// B §4), pure: the cards of the creators, the rows of the comparison table and the pieces the header says. Every value is a
// field the list serves (`shortlistItemSchema`: the card whole, the note, the day of the addition): nothing is deduced,
// counted or ranked here, and the vigilance, which the list does not serve, is not written (M §4). The table lists no
// export and no total (RG63).
import type { ShortlistItem } from "@influx/contracts/shortlists";
import {
  bandLabelOf,
  cardMediaOf,
  PENDING_VISUAL_SRC,
  searchCardViewOf,
  type SearchCardView,
  type SearchLabels,
} from "./creator-search-view";

type ServedImage = { contentType: string; data: string };

/** The card of an item: the card of the search without its reasons and its note of vigilance, which the list does not serve. */
export function itemCardViewOf(
  item: ShortlistItem,
  labels: SearchLabels,
): SearchCardView {
  const view = searchCardViewOf(
    { creator: item.creator, reasons: [], vigilance: null },
    labels,
  );
  return { ...view, reasons: [], vigilance: null };
}

/** The one visual of a card of a list (A §3): its picture once read, the ground before, none when it did not come. */
export function itemMediaOf(
  item: ShortlistItem,
  images: Readonly<Record<string, ServedImage>>,
  failed: ReadonlySet<string>,
): { src: string; alt: string }[] {
  return cardMediaOf({ creator: item.creator }, images, failed).slice(0, 1);
}

/** A row of the table (C54), every cell a text or null: null is « not served », a dash for the eye (E09.2-S16). */
export type ComparisonRowView = {
  alias: string;
  /** « Profil 93JMS4 ». */
  name: string;
  /** The picture of the first visual: its source once read (absent before), null when there is none to show. */
  picture: { src?: string } | null;
  /** The main network and its badge written dated (08 RG4, B §4); the badge is null when the line holds none. */
  network: { name: string; badge: string | null } | null;
  /** The band of followers and where it comes from and when (RG49): said once per row, the other figures point to it. */
  followers: { band: string; figures: string } | null;
  rhythm: string | null;
  comments: string | null;
  country: string | null;
  topic: string | null;
  note: string | null;
};

/** The rank of a badge level, the highest shown (08 RG35, palier 3: the audience above the account). */
const BADGE_RANK = { account_verified: 1, audience_verified: 2 } as const;

export function comparisonRowOf(
  item: ShortlistItem,
  labels: SearchLabels,
  images: Readonly<Record<string, ServedImage>>,
  failed: ReadonlySet<string>,
): ComparisonRowView {
  const { creator } = item;
  const { card: words } = labels;
  const main = creator.networks.find((network) => network.isPrimary) ?? null;
  const [media] = itemMediaOf(item, images, failed);
  const badge =
    main === null
      ? undefined
      : [...main.badges].sort(
          (a, b) => BADGE_RANK[b.level] - BADGE_RANK[a.level],
        )[0];
  const source =
    main === null ? "" : words.text(`preview.source.${main.figuresSource}`);
  return {
    alias: creator.alias,
    name: words.text("alias.name", { alias: creator.alias }),
    picture:
      media === undefined
        ? null
        : media.src === PENDING_VISUAL_SRC
          ? {}
          : { src: media.src },
    network:
      main === null
        ? null
        : {
            name: words.network(main.networkCode),
            badge:
              badge === undefined
                ? null
                : labels.verification(
                    badge.level === "audience_verified"
                      ? "verif.badge.audienceVerified.label"
                      : "verif.badge.accountVerified.label",
                    {
                      network: words.network(main.networkCode),
                      date: words.date(badge.since),
                    },
                  ),
          },
    followers:
      main === null || main.audienceBand === null
        ? null
        : {
            band: bandLabelOf(
              words,
              "reference.audience_band_short",
              main.audienceBand,
            ),
            figures:
              main.figuresMeasuredAt === null
                ? words.text("preview.figuresUndated", { source })
                : words.text("preview.figuresAt", {
                    source,
                    date: words.date(main.figuresMeasuredAt),
                  }),
          },
    rhythm:
      main === null || main.publicationFrequency === null
        ? null
        : bandLabelOf(
            words,
            "reference.publication_frequency",
            main.publicationFrequency,
          ),
    comments:
      main === null || main.commentBand === null
        ? null
        : labels.text("list.table.perPost", {
            band: bandLabelOf(
              words,
              "reference.comment_band",
              main.commentBand,
            ),
          }),
    country:
      creator.mainAudienceCountry === null
        ? null
        : words.country(creator.mainAudienceCountry),
    topic:
      creator.primaryTopic === null ? null : words.topic(creator.primaryTopic),
    note: item.note,
  };
}
