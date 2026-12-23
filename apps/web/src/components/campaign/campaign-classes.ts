// Token-only classes of the campaign screens (docs/mvp/17 §4.3; 20 §11.8): the page, the cards of a
// step, the conditional block of a step, the list of the campaigns. The page is that of
// "mon profil de marque" (same ground), re-exported under the names this feature reads; the
// wizard is the frame C41 (RUG-02), its steps in the column of the space. Every value is a token of
// src/styles/tokens.css (CA22, G3).
import { cn } from "@/components/ui/class-names";
import {
  SEARCH_BAND_CLASSES,
  SEARCH_BAND_MAIN_CLASSES,
  SEARCH_CONTEXT_CLASSES,
  SEARCH_COUNT_CLASSES,
  SEARCH_FOCUS_TARGET_CLASSES,
  SEARCH_INLINE_FIELD_CLASSES,
  SEARCH_RESULTS_CELL_CLASSES,
  SEARCH_RESULTS_GRID_CLASSES,
  SEARCH_RESULTS_SECTION_CLASSES,
  SEARCH_RESULTS_SKELETON_CLASSES,
  SEARCH_WIDENINGS_CLASSES,
} from "@/components/creator-search/creator-search-classes";
import { MEMBER_FIELD_LABEL_CLASSES } from "@/components/member/ui/field-classes";
import {
  PROFILE_PAGE_CLASSES,
  SECTION_FIELDSET_CLASSES,
} from "@/components/brand-profile/brand-profile-classes";

export const CAMPAIGN_PAGE_CLASSES = PROFILE_PAGE_CLASSES;
/** The fields of a step that is no longer editable are a disabled set, drawing no box of its own. */
export const CAMPAIGN_FIELDSET_CLASSES = SECTION_FIELDSET_CLASSES;

/** A group of the list (E12.1): its title and its count, then its rows, 8 px apart. */
export const CAMPAIGN_GROUP_CLASSES = "flex flex-col gap-2";

/** The title of a group: Manrope 700, 14 px, secondary text; its count is tertiary and tabular. */
export const CAMPAIGN_GROUP_TITLE_CLASSES =
  "flex items-center gap-2 font-display text-sm font-bold text-text-secondary";
export const CAMPAIGN_GROUP_COUNT_CLASSES =
  "font-regular tabular-nums text-text-tertiary";

/** The state of a row and its precision under it; on one wrapping line under 768 px (the mockup's `.st`). */
export const CAMPAIGN_ROW_STATE_CLASSES =
  "flex flex-col items-start gap-1 max-md:flex-row max-md:flex-wrap max-md:items-center max-md:gap-x-2";
export const CAMPAIGN_ROW_SUB_CLASSES = "text-xs text-text-secondary";

/** The line under a refused row: the reason in the warning text, the step after it on the same line. */
export const CAMPAIGN_ROW_NOTE_CLASSES = "flex flex-col gap-1 text-sm";
export const CAMPAIGN_ROW_REASON_CLASSES =
  "flex flex-wrap items-baseline gap-x-3 gap-y-1 text-feedback-warning-text";
/** A link inside a row stands above the stretched link of its title. */
export const CAMPAIGN_ROW_ACTION_CLASSES = "relative z-(--z-raised)";
/** « Supprimer » under the title of a row (RUG-fix-6): a text button above the stretched link, at the start of its line. */
export const CAMPAIGN_ROW_WITHDRAW_CLASSES = cn(
  CAMPAIGN_ROW_ACTION_CLASSES,
  "self-start",
);

/** The card of the first campaign: its steps are a numbered list of 14 px. */
export const CAMPAIGN_FIRST_STEPS_CLASSES =
  "flex list-decimal flex-col gap-2 pl-5 text-sm text-text-secondary";

/** The cells of the lines of the key messages: a label over its control, small. */
export const DELIVERABLE_CELL_CLASSES = "flex min-w-0 flex-1 flex-col gap-1";

export const DELIVERABLE_LABEL_CLASSES = cn(
  MEMBER_FIELD_LABEL_CLASSES,
  "text-sm",
);

/** The buttons under a list of lines: told by words, never an icon alone. */
export const LIST_ACTIONS_CLASSES = "flex flex-wrap items-center gap-3";

/** A block of a step told by its own label of the layer (E07.4's public block): the label, then its fields, 16 px apart. */
export const CAMPAIGN_STEP_BLOCK_CLASSES = "flex flex-col gap-4";

/**
 * What a choice asks for when another answer calls for it (E07.2-S05): its fields under the answer, a thick rule at the
 * left, entering by `rise-in` (instant under reduced motion).
 */
export const CAMPAIGN_CONDITIONAL_CLASSES = cn(
  "flex flex-col gap-5 animate-rise-in",
  "border-l-(length:--border-width-thick) border-border-default pl-4",
);

/**
 * The feed of a creator (E08.1; E08 §2): the count and the sort beside the title (under it, full width, below 640 px),
 * the cards C48 in a grid that fills its row with columns of 18 rem at least, 16 px apart.
 */
/**
 * The campaign search of a creator (D129 (3)) in the frame of the brand's creator search (M4): the page, the band of
 * the count and the sort, the grid of the cards and its skeletons, the same tokens; the page takes the whole width
 * from 1 536 px as M4 does. No bar fixed at the bottom: a creator keeps no selection.
 */
export const FEED_SCREEN_CLASSES = cn(CAMPAIGN_PAGE_CLASSES, "2xl:max-w-none");
export const FEED_RESULTS_SECTION_CLASSES = SEARCH_RESULTS_SECTION_CLASSES;
export const FEED_BAND_CLASSES = SEARCH_BAND_CLASSES;
export const FEED_BAND_MAIN_CLASSES = SEARCH_BAND_MAIN_CLASSES;
export const FEED_CONTEXT_CLASSES = SEARCH_CONTEXT_CLASSES;
export const FEED_INLINE_FIELD_CLASSES = SEARCH_INLINE_FIELD_CLASSES;
export const FEED_COUNT_CLASSES = SEARCH_COUNT_CLASSES;
export const FEED_FOCUS_TARGET_CLASSES = SEARCH_FOCUS_TARGET_CLASSES;
export const FEED_RESULTS_CELL_CLASSES = SEARCH_RESULTS_CELL_CLASSES;
export const FEED_GRID_CLASSES = SEARCH_RESULTS_GRID_CLASSES;
export const FEED_SKELETON_CLASSES = SEARCH_RESULTS_SKELETON_CLASSES;
/** The actions of a state (retry, remove the filters): side by side where they fit. */
export const FEED_ACTIONS_CLASSES = SEARCH_WIDENINGS_CLASSES;

/**
 * The glance of the page of a brand (E05b.1-S07; jalons/ruh R4d §6, §7: the mockup proto-marque.html) around C35
 * `figures` as delivered (its twin of the backoffice stays equal): from 640 px one row of the cells served at equal
 * widths, two by two below (C35's own); the date of the verified cell is read, not shown (its `dd` off screen, the pair
 * of the `dl` kept). Plain strings, one per count of cells, so that the classes are found in the source: every class
 * holds `[` (CA22).
 */
const BRAND_PAGE_GLANCE_VERIFIED_CLASSES =
  "[&_[data-key-figure=verified]>dd]:sr-only";
const BRAND_PAGE_GLANCE_COLUMNS: Readonly<Record<number, string>> = {
  1: "form:[&>dl]:grid-cols-1",
  2: "form:[&>dl]:grid-cols-2",
  3: "form:[&>dl]:grid-cols-3",
  4: "form:[&>dl]:grid-cols-4",
};

export function brandPageGlanceClasses(cells: number): string {
  return [
    BRAND_PAGE_GLANCE_COLUMNS[cells] ?? "",
    BRAND_PAGE_GLANCE_VERIFIED_CLASSES,
  ]
    .join(" ")
    .trim();
}

/** The head of the page of a brand on the ambient halo of the mockup, above the ground of its card (R4d §3). */
export const BRAND_PAGE_HERO_CLASSES = "bg-halo-ambient";

/**
 * The record of a campaign of a brand (E18.1; docs/mvp/22-refonte-ux-ui/ecrans/E18 §2, modele-ux.md §5): the head, its
 * title at `text-title-detail` (26 / 30 / 34 px by the media queries of the tokens, never fluid) stopping at the
 * measure of a text, the line of the state and the notice; the box of the follow-up with its figure
 * (`text-aside-figure`), the commercial without a name, the gestures; the bar below 1 024 px keeps its reserve.
 */
export const RECORD_PAGE_CLASSES = "flex flex-col gap-5";
export const RECORD_BAR_RESERVE_CLASSES =
  "max-lg:pb-(--size-mobile-space-reading)";
export const RECORD_HEAD_CLASSES = "flex flex-col gap-3";
export const RECORD_TITLE_CLASSES =
  "max-w-(--measure-text) text-balance wrap-anywhere font-display text-title-detail font-extrabold tracking-heading text-text-primary";
export const RECORD_STATE_LINE_CLASSES =
  "flex flex-wrap items-center gap-2 text-sm text-text-secondary";
export const RECORD_SENTENCE_CLASSES =
  "max-w-(--measure-wide) text-sm text-text-secondary";
export const RECORD_NOTICE_BODY_CLASSES = "flex flex-col items-start gap-2";
export const RECORD_ASIDE_CLASSES = "flex flex-col gap-4";
export const RECORD_ASIDE_FIGURE_CLASSES =
  "font-display text-aside-figure font-extrabold";
export const RECORD_ALERT_CLASSES = "text-feedback-warning-text";
export const RECORD_CAPTION_CLASSES = "text-sm text-text-secondary";
export const RECORD_WHO_CLASSES = "flex items-center gap-3";
export const RECORD_BUTTON_BLOCK_CLASSES = "w-full justify-center";
export const RECORD_GESTURES_CLASSES =
  "flex flex-col border-t-(length:--border-width-thin) border-border-default";
export const RECORD_GESTURE_TEXT_CLASSES = "text-xs text-text-secondary";
export const RECORD_GESTURE_BODY_CLASSES = "flex flex-col items-start gap-3";
/** The sub-heads of « Ce qui est attendu » and their bullets. */
export const RECORD_LABEL_CLASSES = "text-sm font-semibold text-text-secondary";
export const RECORD_BULLETS_CLASSES = "flex list-disc flex-col gap-2 pl-5";
/** The suivi of a phone, at the foot of the page: a rule above, 16 px between its blocks. */
export const RECORD_FOLLOW_CLASSES =
  "flex flex-col gap-4 border-t-(length:--border-width-thin) border-border-default pt-5 lg:hidden";

/**
 * The record of a campaign as a creator reads it, and the brand's preview of it (E08.2; E08 §2, modele-ux.md §6): the
 * head of the brand with its plate of 48 px, its name in Manrope 700, its badge and its sector and country; the sentence
 * under the facts compared (never a score) with its icon of 16 px.
 */
export const READ_BRAND_CLASSES = "flex items-start gap-3";
export const READ_BRAND_NAME_CLASSES =
  "wrap-anywhere font-display text-md font-bold text-text-primary";
export const READ_FACTS_NOTE_CLASSES =
  "flex items-center gap-2 text-xs text-text-secondary";
export const READ_NOTE_ICON_CLASSES = "size-(--size-icon-sm) shrink-0";
