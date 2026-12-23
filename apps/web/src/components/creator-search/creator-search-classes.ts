// Token-only classes of M4, the brand's anonymous creator search (docs/mvp/17 §4.4, §7.1; 20 §11.8; jalons/l3f,
// commit 10; jalons/ruh, lines 02 and 03): the page of one column under the bar of the criteria, the band of the
// result, the grid of the photo cards, the bar « Ma sélection » below 1 024 px. Every value is a token of
// src/styles/tokens.css (CA22, G3).
import { PROFILE_PAGE_CLASSES } from "@/components/brand-profile/brand-profile-classes";
import {
  BUTTON_BASE_CLASSES,
  BUTTON_VARIANT_CLASSES,
} from "@/components/member/ui/button-classes";
import { FILTER_SELECT_CLASSES } from "@/components/member/ui/filter-bar-classes";
import { CARD_TITLE } from "@/components/member/ui/heading-classes";
import { TOUCH_ZONE_CLASSES } from "@/components/member/ui/touch-zone-classes";
import { cn } from "@/components/ui/class-names";

export const SEARCH_PAGE_CLASSES = PROFILE_PAGE_CLASSES;

/**
 * The page of the search (E02 §2, jalons/ruh line 03): the frame, and below 1 024 px the room of the bar « Ma
 * sélection » fixed over the bottom bar (`--size-mobile-space-search`, 3,75 rem). From 1 440 px it takes the whole width
 * beside the column, past `--container-max` (founder, R5a: accepted deviation from the mockup, 06b §7).
 */
export const SEARCH_SCREEN_CLASSES = cn(
  SEARCH_PAGE_CLASSES,
  "max-lg:pb-(--size-mobile-space-search) 2xl:max-w-none",
);

/** Zones 3 to 5 of E02 §2: the band of the result, the grid, the foot, 24 px apart. */
export const SEARCH_RESULTS_SECTION_CLASSES = "flex min-w-0 flex-col gap-5";

/** The band of the result (S12 to S16): the count and its context on the left, « Ma sélection » on the right. */
export const SEARCH_BAND_CLASSES =
  "flex flex-wrap items-center justify-between gap-x-5 gap-y-3";

export const SEARCH_BAND_MAIN_CLASSES = "flex min-w-0 flex-col gap-1";

/** « Liée à », « Tri » and « Ce n'est pas un score »: one line that wraps, 14 px, secondary text. */
export const SEARCH_CONTEXT_CLASSES =
  "flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-text-secondary";

/** A compact list of the band (S13, S14): its visible label, then the select without a frame (C30's). */
export const SEARCH_INLINE_FIELD_CLASSES =
  "inline-flex min-h-(--size-touch-target) items-center gap-1";

/**
 * « Liée à » alone (RULU-1): a native select is as wide as its longest option, here a campaign title of up to 140
 * characters. The field never passes its line: its label stays on one line, the list shrinks and cuts its value with an
 * ellipsis (the open list shows each title whole). Its wrapper is that of C30 without `shrink-0`, which the scrolling
 * bar of the filters needs and this line must not have.
 */
export const SEARCH_CAMPAIGN_FIELD_CLASSES = cn(
  SEARCH_INLINE_FIELD_CLASSES,
  "max-w-full min-w-0 whitespace-nowrap",
);
export const SEARCH_CAMPAIGN_WRAPPER_CLASSES =
  "relative inline-flex min-w-0 items-center";
export const SEARCH_CAMPAIGN_SELECT_CLASSES = cn(
  FILTER_SELECT_CLASSES,
  "min-w-0 max-w-full truncate",
);

/** The explanation of the sort (C26 `fold`, B Q15): its text under its summary when open, no height animated. */
export const SEARCH_SORT_EXPLAIN_CLASSES = "min-w-0";

export const SEARCH_SORT_EXPLAIN_TEXT_CLASSES =
  "max-w-(--container-narrow) text-sm text-text-secondary";

/** « Ma sélection privée » of the band (S16), from 1 024 px: a pill link, its heart and its counter. */
export const SEARCH_SELECTION_LINK_CLASSES = cn(
  "inline-flex min-h-(--size-touch-target) items-center gap-2 rounded-pill px-3 text-sm text-text-secondary",
  "hover:bg-surface-raised hover:text-text-primary max-lg:hidden",
);

export const SEARCH_HEART_ICON_CLASSES = "size-(--size-icon-sm) shrink-0";

/** The link of the head to the request (S02), from 1 024 px: a `go` of one line, without chevron, 44 px high. */
export const SEARCH_REQUEST_HEAD_CLASSES = "whitespace-nowrap max-lg:hidden";

/** Its sparkles, 2 px to the right on hover as the icon of a `go`, motion allowed. */
export const SEARCH_REQUEST_ICON_CLASSES = cn(
  SEARCH_HEART_ICON_CLASSES,
  "transition-lift motion-safe:group-hover:translate-x-(--size-nudge)",
);

/** The count band and the results take the focus from the app, never from the keyboard: no ring (like the titles). */
export const SEARCH_FOCUS_TARGET_CLASSES = "focus-visible:outline-none";

/** The results (and the states that stand for them): also the place the focus falls on when nothing else is shown. */
export const SEARCH_RESULTS_CELL_CLASSES = cn(
  "flex min-w-0 flex-col gap-5",
  SEARCH_FOCUS_TARGET_CLASSES,
);

/** The tranche of the count (S12): Manrope 700, `text-md`. */
export const SEARCH_COUNT_CLASSES =
  "font-display text-md font-bold text-text-primary";

/** The grid of the photo cards (S17, CA12): columns of 18 rem at least, 32 px between rows, 24 between columns. */
export const SEARCH_GRID_CLASSES =
  "m-0 grid list-none grid-cols-(--grid-photo-cards) gap-x-5 gap-y-6 p-0";

/** The grid of the results of the search alone: four columns from 1 440 px (R5a); a selection keeps the grid above. */
export const SEARCH_RESULTS_GRID_CLASSES = cn(
  SEARCH_GRID_CLASSES,
  "2xl:grid-cols-4",
);

/** A result: its photo card, then the note of vigilance under it, whole (B Q5). */
export const SEARCH_RESULT_CLASSES = [
  "flex min-w-0 flex-col gap-2",
  // the hand over the visuals, which open the profile on a click (RUH R3b, ux-recette-3 §1); the badge laid on the
  // photo lets the click through, to the track or to the link
  "[&_[data-photo-track]]:cursor-pointer",
  "[&_[data-photo-card]>div:first-child>span]:pointer-events-none",
  // the arrows are seen when the track has the keyboard focus, as they are on the hover (ux-recette-3 §2 (b))
  "[&_[data-photo-track]:focus-visible~[data-photo-arrow]]:opacity-100",
].join(" ");

/** The note of vigilance (B Q5): its icon of 16 px, 12 px of secondary text, never clamped. */
export const SEARCH_VIGILANCE_CLASSES =
  "flex items-start gap-2 text-xs text-text-secondary";

export const SEARCH_VIGILANCE_ICON_CLASSES =
  "size-(--size-icon-sm) shrink-0 text-feedback-warning-icon";

/** The six skeletons of a page being read (C09, F0 Q4): the stack of C09 laid in the grid of the cards. */
export const SEARCH_SKELETON_CLASSES =
  "[&>[aria-hidden]]:grid [&>[aria-hidden]]:grid-cols-(--grid-photo-cards) [&>[aria-hidden]]:gap-x-5 [&>[aria-hidden]]:gap-y-6";

/** The skeletons of the search, in the grid of its results (R5a). */
export const SEARCH_RESULTS_SKELETON_CLASSES = [
  SEARCH_SKELETON_CLASSES,
  "2xl:[&>[aria-hidden]]:grid-cols-4",
].join(" ");

/** The widenings of the state below the threshold (S33, S34): side by side where they fit. */
export const SEARCH_WIDENINGS_CLASSES = "flex flex-wrap items-center gap-3";

/** The bar « Ma sélection » below 1 024 px (S35): the heart, its words and its counter on one line. */
export const SELECTION_BAR_TEXT_CLASSES =
  "flex min-w-0 items-center gap-2 text-sm text-text-primary";

/** Its link and « Voir », boxes apart (B Q14); the link on two lines of 12 px on a narrow phone. */
export const SELECTION_BAR_ACTIONS_CLASSES = "flex items-center gap-3";

export const SELECTION_BAR_REQUEST_CLASSES = "max-sm:text-xs";

/** The actions under a card or a profile: the add button, the way to the profile or to the request. */
export const CARD_ACTIONS_CLASSES = "flex flex-col gap-3";

export const CARD_ACTION_ROW_CLASSES = "flex flex-wrap items-center gap-3";

/**
 * A list just made is the first row (the newest comes first): its ground flashes once over 320 ms, instant under
 * reduced motion (02c C06 « nouvelle »). The row is not the component's to mark, so the list does it.
 */
export const LIST_FRESH_CLASSES = "[&>li:first-child]:animate-flash";

/** A form of a screen of the lists: its fields stacked, its action under them. */
export const FORM_CLASSES = "flex flex-col gap-4";

// --- the anonymous profile (E02b.1; jalons/ruh line 04) ----------------------------------------------------------

/**
 * The head of the profile (E02b §2): the way back, the gallery, the title. In the DOM the gallery comes before the
 * title (E02b §5): its carousel is above the title below 768 px; from 768 px its mosaic stands under the title.
 */
export const PROFILE_HEAD_CLASSES = "flex flex-col gap-5";

/** The gallery of the head: under the title from 768 px; below, edge to edge (E02b §2 zone 2). */
export const PROFILE_GALLERY_CLASSES = "md:order-last max-md:-mx-page-gutter";

/**
 * The page of the profile (E02b §2, jalons/ruh line 05): the frame and, below 1 024 px, the room of the bar S42 fixed
 * over the bottom bar (`--size-mobile-space-reading`, 4,25 rem), so that it never hides the end of the page (CA22).
 */
export const PROFILE_SCREEN_CLASSES = cn(
  SEARCH_PAGE_CLASSES,
  "max-lg:pb-(--size-mobile-space-reading)",
);

/** « Ajouter à ma sélection » beside the title (S05): from 768 px; below, the bar S42 holds the gesture. */
export const PROFILE_SAVE_CLASSES = "flex flex-col gap-2 max-md:hidden";

/**
 * The heart of that link, filled once the creator is in the list: the link carries no `aria-pressed` (its name is the
 * verb that changes, WCAG 4.1.2), so the fill follows the state of the screen, not the attribute.
 */
export const PROFILE_SAVE_HELD_CLASSES = "[&>svg]:fill-current";

/** S19: its icon of 16 px and 12 px of secondary text. */
export const PROFILE_NOT_A_SCORE_CLASSES =
  "flex items-start gap-2 text-xs text-text-secondary";

/** The note of vigilance after the last reason (B Q7): the grid of a reason of C36, its icon of warning. */
export const PROFILE_VIGILANCE_CLASSES =
  "grid grid-cols-[var(--size-icon-lg)_minmax(0,1fr)] gap-4";

export const PROFILE_VIGILANCE_ICON_CLASSES =
  "size-(--size-icon-lg) text-feedback-warning-icon";

/** The presentation (S20): the creator's own line breaks, cut at four lines until « Lire la suite ». */
export const PROFILE_BIO_CLASSES = "wrap-anywhere whitespace-pre-line text-md";

export const PROFILE_BIO_CLAMP_CLASSES = "line-clamp-4";

/** « Ligne éditoriale et offre » (S30): its groups in two columns from 640 px, 24 px apart. */
export const PROFILE_OFFER_GRID_CLASSES =
  "grid grid-cols-1 gap-5 form:grid-cols-2";

export const PROFILE_OFFER_GROUP_CLASSES = "flex min-w-0 flex-col gap-2";

/** The availability of the box (S35): a wide pill, its icon in the tone of success, 14 px semibold. */
export const PROFILE_AVAILABILITY_CLASSES = cn(
  "flex items-center justify-center gap-2 rounded-card p-3 text-sm font-semibold",
  "border-(length:--border-width-thin) border-border-default",
);

export const PROFILE_AVAILABILITY_ICON_CLASSES =
  "size-(--size-icon-md) shrink-0 text-feedback-success-icon";

/** The title of the box and its sentence (S36). */
export const PROFILE_BOX_HEAD_CLASSES = "flex flex-col gap-1";

/** « Dans « {nom} » · n créateurs » (S39): the tone of success, 600, entering in a fade (none under reduced motion). */
export const PROFILE_IN_LIST_CLASSES =
  "flex items-center gap-2 font-semibold text-feedback-success-text motion-safe:animate-fade-in";

export const PROFILE_IN_LIST_ICON_CLASSES = "size-(--size-icon-md) shrink-0";

/** The filet of the box over the sentence of the costs (S40). */
export const PROFILE_RULE_CLASSES =
  "border-t-(length:--border-width-thin) border-border-default";

/** The heart of a button of the selection: filled once the creator is in the list (a shape, never the colour alone). */
export const PROFILE_HEART_CLASSES = "size-(--size-icon-md) shrink-0";

export const PROFILE_HEART_HELD_CLASSES = "fill-current";

/** The choice of the list (S37) and the form of a new one. */
export const PROFILE_PICKER_CLASSES = "flex flex-col gap-3";

export const PROFILE_PICKER_FIELD_CLASSES = "flex min-w-0 flex-col gap-1";

export const PROFILE_PICKER_ACTIONS_CLASSES =
  "flex flex-wrap items-center gap-3";

/** The block « Ma sélection privée » that ends the column below 1 024 px (B Q8); from 1 024 px the box holds it all. */
export const PROFILE_END_CLASSES = "lg:hidden";

/** The words of the bar S42: the availability over « Privé : aucun créateur prévenu ». */
export const PROFILE_BAR_TITLE_CLASSES =
  "font-display text-sm font-bold text-text-primary";

export const PROFILE_BAR_NOTE_CLASSES = "text-xs text-text-secondary";

/** « Profil {alias} » (S03): 14 px Manrope, the primary text. */
export const PROFILE_NAME_CLASSES =
  "font-display text-sm font-bold text-text-primary";

/**
 * « Profil {alias} », the logos of its networks (D129 (1)) and the icon « Profil vérifié » (E02b.1-S03, E15.1-S08;
 * D102), on one line that wraps on a narrow screen rather than squeezing the alias.
 */
export const PROFILE_NAME_ROW_CLASSES = cn(
  PROFILE_NAME_CLASSES,
  "flex flex-wrap items-center gap-2",
);

/** The icon « Profil vérifié »: 16 px, the verified tint (the mockup's `.i--sm`); its name is read, never seen. */
export const PROFILE_VERIFIED_CLASSES =
  "inline-flex shrink-0 text-verified-text";

export const PROFILE_VERIFIED_ICON_CLASSES = "size-(--size-icon-sm)";

/** The line of who (E02b.1-S17, C33): the pastille, then the name, the seniority and the date of the figures. */
export const PROFILE_WHO_CLASSES = "flex items-center gap-4";

/**
 * The pastille of the alias (S2 §4) as the mockup draws it (jalons/ruh R1, founder 2026-12-11, lifting RU-07 here):
 * 48 px, round, its light over `surface-active`, Manrope 800 at 14 px; one look for every profile: nothing in it is
 * derived from the alias but its two characters. `size-8`, not `size-12`: the spacing scale is the tokens' own
 * (`--spacing-8` is 3 rem, `--spacing-12` is 8 rem), so `size-12` drew a pastille of 128 px (jalons/ruh R2).
 */
export const PROFILE_PASTILLE_CLASSES = cn(
  "inline-flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-round",
  "bg-surface-active bg-pastille font-display text-sm font-extrabold text-text-primary",
);

/** « Profil {alias} » over the seniority (the mockup's `.t-card`), the two one under the other. */
export const PROFILE_WHO_BODY_CLASSES = "flex min-w-0 flex-col";

/** « Profil {alias} » in the line of who, then the logos of its networks (D129 (1)); it wraps on a narrow screen. */
export const PROFILE_WHO_NAME_CLASSES = cn(
  CARD_TITLE,
  "flex flex-wrap items-center gap-2",
);

/** « Sur INFLUXX depuis … · Chiffres mis à jour le … » (S17): the mockup's `sm c2`. */
export const PROFILE_WHO_TEXT_CLASSES = "text-sm text-text-secondary";

/** The sentence of anonymity (S04) and its icon, on one line that wraps under its text. */
export const PROFILE_ANONYMOUS_CLASSES =
  "flex items-start gap-2 text-sm text-text-secondary";

export const PROFILE_LINE_ICON_CLASSES = "mt-px size-(--size-icon-sm) shrink-0";

/** The small secondary text of a section: a date, a source, a sentence of 08 RG10. */
export const PROFILE_NOTE_CLASSES = "text-xs text-text-secondary";

/**
 * C35 `figures` as delivered (its twin of the backoffice stays equal) holds four columns: with fewer figures served
 * (B §1: a figure not served is not drawn), as many columns as figures, two below 640 px. Plain strings (CA22).
 */
const KEY_FIGURES_COLUMNS: readonly string[] = [
  "[&>dl]:grid-cols-1",
  "[&>dl]:grid-cols-2",
  "[&>dl]:grid-cols-3 max-form:[&>dl]:grid-cols-2",
  "",
];

/** The columns of the key figures of the main line, by the number of figures served (1 to 4). */
export function profileKeyFiguresClasses(count: number): string {
  return KEY_FIGURES_COLUMNS[Math.min(Math.max(count, 1), 4) - 1] ?? "";
}

/** The listed lines (S23): one under the other, a filet between them. */
export const PROFILE_NETWORKS_CLASSES = "m-0 flex list-none flex-col p-0";

export const PROFILE_NETWORK_CLASSES = cn(
  "flex flex-col gap-3 py-4 first:pt-0 last:pb-0",
  "border-border-subtle not-first:border-t-(length:--border-width-thin)",
);

/** The head of a line (the mockup's `.net__h`): its name, the star of the main account, its badges, wrapping. */
export const PROFILE_NETWORK_HEAD_CLASSES =
  "flex flex-wrap items-center gap-x-3 gap-y-2";

/** The name of a line (`h3`) and the logo of its network before it (founder, 2026-12-11). */
export const PROFILE_NETWORK_NAME_CLASSES =
  "flex items-center gap-2 font-display text-md font-bold text-text-primary";

/** The star of the main account, its name read (the mockup's `.star`): 20 px, filled, the tint of the main line. */
export const PROFILE_PRIMARY_CLASSES = "inline-flex shrink-0";

export const PROFILE_PRIMARY_ICON_CLASSES =
  "size-(--size-icon-md) fill-current text-network-primary";

/** What an introduction reveals on the creator's preview (E15.1-S17 to S19): its mark, then the values, 8 px apart. */
export const PROFILE_REVEALED_CLASSES = "flex flex-col gap-2";

/** The mark of what is revealed keeps its own width in a column. */
export const PROFILE_REVEALED_MARK_CLASSES = "self-start";

/** The audience (S25 to S29): the network named, then the groups of bars, 32 px apart. */
export const PROFILE_AUDIENCE_GROUPS_CLASSES = "flex flex-col gap-6";

export const PROFILE_AUDIENCE_GROUP_CLASSES = "flex flex-col gap-3";

export const PROFILE_AUDIENCE_TITLE_CLASSES =
  "font-display text-md font-bold text-text-primary";

/**
 * D110 (ux-audience-carousel.md §4, §5): the two arrows then the « Modifier » of the preview, 8 px apart, in the head of
 * the section; `-my-1` gives back the 4 px a 36 px arrow adds to the height of the head (F4), so that nothing under
 * the title moves.
 */
export const PROFILE_AUDIENCE_NAV_CLASSES = "-my-1 flex items-center gap-2";

/**
 * An arrow: the secondary button of the connected spaces, the icon alone in a 36 px square, its touch zone reaching
 * 44 px on both axes without growing the layout (`TOUCH_ZONE_CLASSES`). `aria-disabled` at either end (no loop).
 */
export const PROFILE_AUDIENCE_ARROW_CLASSES = cn(
  BUTTON_BASE_CLASSES,
  BUTTON_VARIANT_CLASSES.secondary,
  "border-action-secondary-border hover:border-action-secondary-border-hover",
  "size-(--size-tag) min-w-0 shrink-0 justify-center px-0",
  TOUCH_ZONE_CLASSES,
);

export const PROFILE_AUDIENCE_ARROW_ICON_CLASSES = "size-(--size-icon-sm)";

/** The slides in one cell of a grid: the section takes the height of the tallest, nothing under it moves. */
export const PROFILE_AUDIENCE_SLIDES_CLASSES = "grid";

export const PROFILE_AUDIENCE_SLIDE_CLASSES = "col-start-1 row-start-1";

/** A slide not shown keeps its room, out of sight and out of the tree (with `inert`). */
export const PROFILE_AUDIENCE_SLIDE_HIDDEN_CLASSES = "invisible";

/** The slide that comes in after a change of network: a fade, nothing under reduced motion. */
export const PROFILE_AUDIENCE_SLIDE_ENTER_CLASSES =
  "motion-safe:animate-fade-in";

// --- one list of the brand (E09.2; jalons/ruh line 07) --------------------------------------------------------------

/** The note read under a card: the pen of the line, then the quoted text on its lines, `text-sm`. */
export const SHORTLIST_NOTE_QUOTE_CLASSES = "flex items-start gap-2 text-sm";

export const SHORTLIST_NOTE_QUOTE_ICON_CLASSES =
  "mt-(--size-nudge) inline size-(--size-icon-sm) shrink-0 text-text-tertiary";

/** « Ajouter depuis la recherche » and the choice of the view: one line that wraps, the view to the right. */
export const SHORTLIST_TOOLS_CLASSES =
  "flex flex-wrap items-center justify-between gap-3";

/** The foot of the page: a hairline over « Gérer la sélection » (E09.2-S18). */
export const SHORTLIST_MANAGE_CLASSES =
  "border-t-(length:--border-width-thin) border-border-default pt-2";

// --- the request to the team (E09.3 and E09 §10; jalons/ruh line 08) --------------------------------------------------

/** The block « Et ensuite ? » and the form of the request: the parts one under the other, 16 px apart. */
export const REQUEST_STACK_CLASSES = "flex flex-col gap-4";

/** The campaign of the request: 26 rem at most (the field width of the mockup), the whole line on a phone. */
export const REQUEST_CAMPAIGN_CLASSES =
  "flex w-full min-w-0 max-w-(--container-field-xl) flex-col gap-1";

/** The two actions: whole and one under the other on a phone (S07), side by side from 640 px. */
export const REQUEST_ACTIONS_CLASSES =
  "flex flex-col gap-3 sm:flex-row sm:items-center";

/** A sentence of the form or of the confirmation (S06, S09): `text-xs` in the secondary text. */
export const REQUEST_NOTE_CLASSES = "text-xs text-text-secondary";

// --- the foot of the results (ux-recette-3 §3; jalons/ruh, line R3e) -------------------------------------------------

/** The foot: « Page n sur N » over the row on a phone, on the same line from 640 px; centred. */
export const RESULTS_PAGER_CLASSES =
  "flex flex-col items-center gap-2 form:flex-row form:justify-center form:gap-4";

/** The position: 14 px, secondary text, tabular figures (the line of the former pager). */
export const RESULTS_PAGER_SUMMARY_CLASSES =
  "text-center text-sm tabular-nums text-text-secondary";

/** « Précédent », the numbers, « Suivant »: one row, 4 px apart (7 × 44 + 6 × 4 = 332 px under 343). */
export const RESULTS_PAGER_ROW_CLASSES = "flex items-center gap-1 form:gap-2";

/** « Précédent » and « Suivant » under 640 px: the icon alone, 44 px square, the label read by a screen reader. */
export const RESULTS_PAGER_SIDE_CLASSES =
  "max-form:w-(--size-touch-target) max-form:min-w-0 max-form:px-0";

/** A page number: a 44 px round target, the figure in tabular digits. */
export const RESULTS_PAGER_NUMBER_CLASSES =
  "inline-flex size-(--size-touch-target) items-center justify-center rounded-pill border-(length:--border-width-thin) border-transparent text-sm tabular-nums text-text-primary hover:bg-surface-hover";

/** The page shown: a contour, a ground and a weight (never the colour alone). */
export const RESULTS_PAGER_CURRENT_CLASSES =
  "border-text-primary bg-surface-active font-semibold";

/** The gap between two windows of numbers: decorative, the same width as a number. */
export const RESULTS_PAGER_GAP_CLASSES =
  "inline-flex size-(--size-touch-target) items-center justify-center text-sm text-text-secondary";
