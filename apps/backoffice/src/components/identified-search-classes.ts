// Classes of the identified search of the mockup (RUK-05; E13.1; proto-bo-recherche.html l. 12-114; jalons/ruk/
// modele-ux.md §1, §4): the context of the head, the groups of the dialog, and what the backoffice lays on the photo of
// an identified card that the twin of ui/PhotoCard does not draw (its badges of state, the gesture of the cover). The
// twin stays as apps/web holds it (G8): what it does not draw is composed here, by classes on the tokens alone.
import { cn } from "@/components/ui/class-names";

/**
 * The `h1` « Créateurs » and its mark ▮ (keo `.mark`), in the hue of the identified view (the classes of C62): drawn by
 * its `after`, so that the heading reads its word alone.
 */
export const PAGE_TITLE_CLASSES =
  "flex items-center gap-2 font-display text-title-page font-extrabold tracking-heading text-text-primary";
export const PAGE_TITLE_MARK_CLASSES = "after:content-['▮']";

/** The bar of the criteria, then « Internes » and its two pills (E13.1-S05 to S10): wrapping, 8 px apart. */
export const CRITERIA_ROW_CLASSES = "flex flex-wrap items-center gap-2";
export const INTERNAL_LABEL_CLASSES =
  "text-xs font-semibold uppercase tracking-overline text-text-tertiary";

/** The head of the results (E13.1-S11 to S15): the count, then the context on one wrapping line. */
export const RESULTS_HEAD_CLASSES = "flex flex-col gap-1";
export const RESULTS_COUNT_CLASSES =
  "font-display text-md font-bold tabular-nums text-text-primary";
export const RESULTS_CONTEXT_CLASSES =
  "flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-text-secondary";
export const CONTEXT_ITEM_CLASSES = "inline-flex items-center gap-1";
export const CONTEXT_ICON_CLASSES = "size-(--size-icon-sm) shrink-0";
export const CONTEXT_LINK_CLASSES = cn(
  "min-h-(--size-bo-control) text-sm font-semibold text-text-primary underline underline-offset-(--offset-link)",
);
/** The select of the head, drawn in line (keo `.inline-select`): no frame, semi-bold, a chevron after it. */
export const INLINE_CONTROL_CLASSES = cn(
  "inline-flex min-h-(--size-bo-control) cursor-pointer items-center gap-1 rounded-sm bg-transparent",
  "px-1 text-sm font-semibold text-text-primary",
);

/** The panel of « Liée à »: under the line of the head, the campaigns admitted as one list of buttons. */
export const LINKED_PANEL_CLASSES = cn(
  "flex basis-full flex-col gap-3 rounded-md border-(length:--border-width-thin) border-border-default",
  "bg-surface-raised p-4 text-sm text-text-primary",
);
export const LINKED_FORM_CLASSES = "flex flex-wrap items-end gap-2";
export const LINKED_LIST_CLASSES = "flex flex-col gap-1";
export const LINKED_OPTION_CLASSES = cn(
  "flex min-h-(--size-bo-control) w-full items-center rounded-sm px-2 text-left text-sm text-text-primary",
  "hover:bg-surface-hover aria-current:font-semibold",
);
export const LINKED_FIELD_CLASSES = cn(
  "min-h-(--size-bo-control) rounded-md border-(length:--border-width-thin) border-border-strong",
  "bg-surface-page px-2 text-sm text-text-primary",
);

/** A group of the dialog (keo `.fgroup`): its title, then its controls. */
export const FACET_TITLE_CLASSES =
  "font-display text-md font-bold text-text-primary";
export const FACET_CHOICES_CLASSES = "flex flex-wrap gap-x-6";
export const FACET_CHOICE_CLASSES =
  "flex min-h-(--size-bo-control) cursor-pointer items-center gap-2 text-sm text-text-primary";
export const FACET_CHECK_CLASSES =
  "size-(--size-checkbox) shrink-0 cursor-pointer accent-action-primary-bg";
export const FACET_SELECT_CLASSES = cn(
  "min-h-(--size-bo-control) w-full max-w-(--container-field-sm) rounded-md border-(length:--border-width-thin)",
  "border-border-strong bg-surface-page px-2 text-sm text-text-primary",
);
export const FACET_HELP_CLASSES = "text-sm text-text-secondary";
export const FACET_NOTE_CLASSES = "text-xs text-text-secondary";

/** The grid of the cards (C31): the token of the photo cards, a gap of `spacing-6` between rows, `spacing-5` between columns. */
export const CARDS_GRID_CLASSES =
  "grid grid-cols-(--grid-photo-cards) gap-x-5 gap-y-6";

/**
 * The card of a creator: the twin of the members' card is drawn whole, and the frame of its photo is covered by what
 * the backoffice lays on it, raised above the stretched link of the name (U-T2: the link covers the body, never the
 * frame). The block of its details lets a click through to that link, its own controls excepted (CARD_BODY_CLASSES).
 * A blocked pair is not dimmed: no token holds the 45 % of the mockup (EC-RUK-05-2), and its frame shows no cover.
 */
export const CARD_CLASSES = "*:nth-2:*:last:pointer-events-none";
// The frame holds the focus from « Voir le visuel » on (RUKU-2): its ring is drawn inside it, the card clips what is out.
export const COVER_FRAME_CLASSES = cn(
  "absolute inset-x-0 top-0 z-(--z-raised) flex aspect-photo items-center justify-center overflow-hidden",
  "rounded-card focus-visible:outline-solid focus-visible:outline-(length:--focus-ring-width)",
  "focus-visible:outline-focus-ring focus-visible:outline-offset-(--focus-ring-offset-inset)",
);
export const COVER_STATE_CLASSES =
  "flex flex-col items-center gap-2 p-4 text-center text-sm text-text-primary";
export const COVER_SKELETON_CLASSES = "absolute inset-0";

/**
 * The badge laid top left of the photo (keo `.ph__badge`): « Audience vérifiée » in the light pill of the twin, a state
 * not published in the pill of C13 (StatusBadge), its icon and its word.
 */
export const PHOTO_STATE_BADGE_PLACE_CLASSES = "absolute left-3 top-3";
export const PHOTO_BADGE_ICON_CLASSES = "size-(--size-icon-sm) shrink-0";

/**
 * The body of the card, above the stretched link only where it holds a control of its own: its text lets a click go
 * through to the name's link (U-T2), its links and its fold take it.
 */
export const CARD_BODY_CLASSES =
  "pointer-events-none flex flex-col gap-(--size-nudge) [&_a]:pointer-events-auto [&_summary]:pointer-events-auto [&_details]:pointer-events-auto";
export const CARD_LINE2_CLASSES =
  "flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-text-secondary";
export const CARD_HANDLE_CLASSES =
  "inline-flex items-center gap-1 text-text-secondary underline";
export const CARD_SMALL_ICON_CLASSES = "size-3 shrink-0";
export const CARD_HEADLINE_CLASSES = "line-clamp-1 text-sm text-text-primary";
export const CARD_TAGS_CLASSES = "text-sm text-text-secondary";
export const CARD_AUDIENCE_CLASSES = "text-sm text-text-primary";
export const CARD_FIGURE_CLASSES = "font-display font-bold tabular-nums";
export const CARD_WHY_CLASSES =
  "mt-1 line-clamp-1 text-xs text-text-tertiary [&_b]:font-semibold [&_b]:text-text-secondary";
export const CARD_BLOCKED_CLASSES =
  "mt-1 flex items-start gap-1 text-xs font-semibold text-feedback-error-text";
export const CARD_BLOCKED_ICON_CLASSES =
  "size-(--size-icon-sm) shrink-0 text-feedback-error-icon";
export const CARD_FOLD_CLASSES = "mt-1 text-xs";

/** The tone of a state on the second line (keo `.st`): semi-bold, an icon when it is not published. */
const STATE_TONES = {
  published: "",
  warning: "text-feedback-warning-text",
  error: "text-feedback-error-text",
};

export function cardStateClasses(tone: keyof typeof STATE_TONES): string {
  return cn("inline-flex items-center gap-1 font-semibold", STATE_TONES[tone]);
}

/** A card loading (keo `.sk`): the photo, then three lines of 55, 85 and 65 %. */
export const SKELETON_CARD_CLASSES = "flex flex-col gap-3";
export const SKELETON_WIDTHS = ["w-11/20", "w-17/20", "w-13/20"] as const;

/** The foot of the results: the sentence of what is not offered (E13.1-S30). */
export const FOOT_NOTE_CLASSES = "text-xs text-text-tertiary";
