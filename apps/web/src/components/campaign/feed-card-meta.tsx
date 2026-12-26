// The lines of meta of the card C48 (11 RG15 as RUG-00 amends it, D98; F0 Q6; D78; D131, founder test 2026-12-26, the
// mockup proto-cartes-campagnes.html): what is asked in short words, the deliverables grouped by network with the short
// nature of the consideration (« Instagram : 1 Reel, 2 stories · produit envoyé »), then the countries and the topics on
// one line, with no word before them (« Belgique · Cuisine et gastronomie »). No notice and no long nature: the campaign
// page tells them (E08.2). Shared by the feed (E08.1) and the review of the brand (E07.6), from the one model of
// `feedCardOf`: never a figure.
import type { ReactNode } from "react";
import type { FeedCardModel } from "./open-campaigns-view";

/** The separator of the facts of one line, as the model joins them. */
const META_JOIN = " · ";

export function feedCardMetaOf(card: FeedCardModel): ReactNode[] {
  const where = [card.countries, card.topics].filter(
    (part): part is string => part !== null,
  );
  return [
    ...(card.work === null ? [] : [card.work]),
    ...(where.length === 0 ? [] : [where.join(META_JOIN)]),
  ];
}
