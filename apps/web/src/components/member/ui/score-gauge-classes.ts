// Token-only classes of the score gauge and of its explanation (docs/mvp/jalons/sah/modele.md §1; C37 for the band):
// a label, the note in large figures with its « /100 », a band of 8 px drawn as `RangeBar` does (attributes of a
// drawing, never a `style`), the status in words and an icon, the confidence under it. The band is `data-2` for a
// score to trust and `data-3` for one to refresh; the written value and status carry the information.
import type { ScoreBand } from "./score-display-view";

export const SCORE_GAUGE_CLASSES = "flex min-w-0 flex-col gap-2";

export const SCORE_KIND_CLASSES = "text-sm font-semibold text-text-secondary";

export const SCORE_NOTE_CLASSES =
  "flex items-baseline gap-1 tabular-nums text-text-primary";

export const SCORE_VALUE_CLASSES =
  "font-display text-aside-figure font-extrabold";

export const SCORE_SCALE_CLASSES = "text-sm text-text-secondary";

export const SCORE_TRACK_CLASSES =
  "block h-2 w-full overflow-hidden rounded-pill bg-surface-active";

const SCORE_BAND_CLASSES: Readonly<Record<ScoreBand, string>> = {
  calculated: "fill-data-2 [rx:var(--spacing-1)] [ry:var(--spacing-1)]",
  to_refresh: "fill-data-3 [rx:var(--spacing-1)] [ry:var(--spacing-1)]",
};

export function scoreBandClasses(band: ScoreBand): string {
  return SCORE_BAND_CLASSES[band];
}

export const SCORE_CONFIDENCE_CLASSES =
  "text-sm text-text-secondary underline decoration-dotted underline-offset-4";

export const SCORE_PERIOD_CLASSES = "text-sm text-text-secondary";

export const SCORE_STATUS_NOTE_CLASSES = "text-sm text-text-secondary";

export const SCORE_EXPLANATION_CLASSES = "flex min-w-0 flex-col gap-2";

export const SCORE_EXPLANATION_TITLE_CLASSES =
  "text-sm font-semibold text-text-secondary";

export const SCORE_EXPLANATION_LIST_CLASSES =
  "flex list-disc flex-col gap-1 pl-5 text-sm text-text-primary marker:text-text-tertiary";
