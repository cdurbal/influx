// The lines of meta of the card C48 (11 RG15 as RUG-00 amends it, D98; F0 Q6; D78): the deliverables and the nature of
// the consideration, ended by « À négocier avec votre commercial » on the same line (its own span, `data-feed-notice`),
// then the countries and the topics on one line (D131 (2), « pays et thématique », as the photo card C31 writes its own
// facts). Shared by the feed (E08.1) and the review of the brand (E07.6), from the one model of `feedCardOf`: never a
// figure.
import type { ReactNode } from "react";
import type { FeedCardModel } from "./open-campaigns-view";

/** The separator of the facts of one line, as the model joins them. */
const META_JOIN = " · ";

export function feedCardMetaOf(card: FeedCardModel): ReactNode[] {
  return [
    <>
      {card.work === null ? null : `${card.work}${META_JOIN}`}
      <span data-feed-notice="">{card.notice}</span>
    </>,
    ...(card.countries === null && card.topics === null
      ? []
      : [
          [card.countries, card.topics]
            .filter((part): part is string => part !== null)
            .join(META_JOIN),
        ]),
  ];
}
