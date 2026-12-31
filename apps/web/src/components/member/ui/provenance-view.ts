// How a source of figures is drawn (docs/social-apis/04 RG-CONF02; archives/jalons/sae/modele.md §4): one icon and one tone per
// provenance, decided here and not in the component. The source is the one the API served (`figuresSource`, written by
// the database alone): nothing here derives it from a date or from a badge, and the text written beside it is composed
// by the caller (`preview.figuresAt`), so that the word and the date, not the colour, carry the meaning.
import type { CreatorPublicFiguresSource } from "@influx/contracts/creator-projection";

/** The icons of the catalogue (`icons.ts`) a provenance uses; the word beside it says what it means. */
export type ProvenanceIcon = "clock" | "badge-check" | "repeat" | "hourglass";

/** `warning` for a synchronisation to refresh, `neutral` for the three others: a tone reinforces the word, never replaces it. */
export type ProvenanceTone = "neutral" | "warning";

export type ProvenanceView = {
  source: CreatorPublicFiguresSource;
  icon: ProvenanceIcon;
  tone: ProvenanceTone;
};

const VIEWS: Readonly<
  Record<
    CreatorPublicFiguresSource,
    { icon: ProvenanceIcon; tone: ProvenanceTone }
  >
> = {
  declared: { icon: "clock", tone: "neutral" },
  agent_observed: { icon: "badge-check", tone: "neutral" },
  official_api: { icon: "repeat", tone: "neutral" },
  official_api_stale: { icon: "hourglass", tone: "warning" },
};

export function provenanceViewOf(
  source: CreatorPublicFiguresSource,
): ProvenanceView {
  return { source, ...VIEWS[source] };
}

/** Whether the figures of a line come from the official API of the network, fresh or to refresh (RG-CONF02). */
export function isOfficialSource(source: CreatorPublicFiguresSource): boolean {
  return source === "official_api" || source === "official_api_stale";
}
