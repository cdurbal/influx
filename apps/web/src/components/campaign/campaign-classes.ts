// Token-only classes of the campaign screens (docs/mvp/17 §4.3; 20 §11.8): the page, the cards of a
// step, the conditional block of a step, the list of the campaigns. The page and the cards are those of
// "mon profil de marque" (same ground, same card), re-exported under the names this feature reads; the
// wizard is the frame C41 (RUG-02), its steps in the column of the space. Every value is a token of
// src/styles/tokens.css (CA22, G3).
import { cn } from "@/components/ui/class-names";
import { MEMBER_FIELD_LABEL_CLASSES } from "@/components/member/ui/field-classes";
import {
  PROFILE_CARD_CLASSES,
  PROFILE_PAGE_CLASSES,
  SECTION_FIELDSET_CLASSES,
} from "@/components/brand-profile/brand-profile-classes";

export const CAMPAIGN_PAGE_CLASSES = PROFILE_PAGE_CLASSES;
export const CAMPAIGN_CARD_CLASSES = PROFILE_CARD_CLASSES;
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

/** "What a creator sees": the logo of the brand as the profile draws it, and the rows of a name and its value. */
export const PREVIEW_LOGO_CLASSES =
  "size-11 shrink-0 rounded-md border-(length:--border-width-thin) border-border-default bg-surface-raised object-contain";
export const PREVIEW_ROW_LIST_CLASSES = "flex flex-col gap-2 text-md";
export const PREVIEW_LABEL_CLASSES = "text-sm text-text-secondary";
export const PREVIEW_VALUE_CLASSES = "text-md text-text-primary";

/** The feed of a creator (L3D, C5): the count and the sort above, the cards in one column, two from lg. */
export const FEED_TOOLBAR_CLASSES =
  "flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between";

export const FEED_SORT_CLASSES =
  "flex min-w-0 flex-col gap-1 sm:w-(--size-feed-sort)";

export const FEED_COUNT_CLASSES =
  "font-display text-md font-bold text-text-primary";

export const FEED_LIST_CLASSES = "grid grid-cols-1 gap-4 lg:grid-cols-2";

/** A card of the feed: its blocks stacked; a greyed one (applications closed) keeps the page's own ground. */
export const FEED_CARD_CLASSES = "h-full";

export const FEED_CARD_CLOSED_CLASSES = "bg-surface-page";

/** The brand at the head of a card: its logo when it has one, its name, then what is checked of it. */
export const FEED_BRAND_CLASSES = "flex items-start gap-3";

/** What the brand pays and the notice that follows it, set apart from the facts of the campaign. */
export const FEED_PAY_CLASSES =
  "flex flex-col gap-1 border-t-(length:--border-width-thin) border-border-default pt-3";

export const FEED_FACTS_CLASSES =
  "flex flex-col gap-1 text-sm text-text-secondary";

/** A skeleton of a card while the first page loads: a block of the card's own height. */
export const FEED_SKELETON_CLASSES =
  "h-(--size-feed-skeleton) rounded-card border-(length:--border-width-thin) border-border-default bg-surface-card";

/**
 * The glance of the page of a brand (E05b.1-S07; RUI-B §5) laid out around C35 `figures` as delivered (its twin of the
 * backoffice stays equal): two columns, the verified cell alone on the first row with a filet under it, then the
 * campaigns and the size at equal parts, the one of them alone taking the whole row; the filet before the size only.
 * Plain strings: every class holds `[` (CA22).
 */
export const BRAND_PAGE_GLANCE_CLASSES = [
  "[&>dl]:grid-cols-2 [&>dl]:gap-y-4",
  "[&_[data-key-figure=verified]]:col-span-2 [&_[data-key-figure=verified]]:pb-4",
  "[&_[data-key-figure=verified]]:border-b-(length:--border-width-thin)",
  "[&_[data-key-figure=verified]+div]:border-l-0",
  "[&_[data-key-figure=verified]+div+div]:border-l-(length:--border-width-thin)",
  "[&_[data-key-figure=verified]+div:last-child]:col-span-2 [&>dl>div:only-child]:col-span-2",
].join(" ");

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
  "max-w-(--measure-text) text-balance font-display text-title-detail font-extrabold tracking-heading text-text-primary";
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
