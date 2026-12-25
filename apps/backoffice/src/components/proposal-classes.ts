// Classes of the proposal screen (L4E-05; 17b §3.2): the bar of the selection, the box of a card, the panel on the
// right of the work area (30 rem, the token of the dialogs) and its report. Tokens only, KEO.
import { cn } from "./ui/class-names";

/** The bar: raised, sticky at the foot of the work area, so that « Proposer » is never out of sight. */
export const PROPOSAL_BAR_CLASSES = cn(
  "sticky bottom-0 z-(--z-raised) flex flex-wrap items-center gap-x-4 gap-y-2 rounded-md",
  "border-(length:--border-width-thin) border-border-default bg-surface-raised p-3 text-sm text-text-primary",
);
export const PROPOSAL_BAR_TEXT_CLASSES = "flex min-w-0 flex-col gap-1";
export const PROPOSAL_BAR_COUNT_CLASSES = "font-semibold tabular-nums";
export const PROPOSAL_BAR_HINT_CLASSES = "text-sm text-text-secondary";

/** The row of the page box, above the grid, and the row of a card's box, above its photo. */
export const PAGE_BOX_ROW_CLASSES =
  "flex flex-wrap items-center gap-x-4 gap-y-1";
export const PICK_ROW_CLASSES =
  "flex min-h-(--size-bo-control) items-center gap-2 pb-2";
export const PICK_NOTE_CLASSES = "pt-2 text-sm text-text-secondary";

/** The panel: a non-modal dialog fixed to the right, the layout living in the inner block (a closed dialog stays hidden). */
export const PANEL_DIALOG_CLASSES = cn(
  "fixed inset-y-0 left-auto right-0 m-0 h-full max-h-none w-(--container-dialog) max-w-full overflow-y-auto p-0",
  "z-(--z-overlay) border-l-(length:--border-width-thin) border-border-default bg-surface-raised text-text-primary",
  "shadow-lg",
);
export const PANEL_INNER_CLASSES = "flex min-h-full flex-col gap-5 p-5 text-sm";
export const PANEL_HEAD_CLASSES = "flex items-start justify-between gap-3";
export const PANEL_TITLE_CLASSES =
  "font-display text-md font-bold text-text-primary outline-none";
export const PANEL_SECTION_CLASSES = "flex flex-col gap-2";
export const PANEL_LABEL_CLASSES = "font-semibold text-text-primary";
export const PANEL_MUTED_CLASSES = "text-sm text-text-secondary";
export const PANEL_LIST_CLASSES = "flex flex-col gap-1";
export const PANEL_ITEM_CLASSES = "flex items-center justify-between gap-2";
export const PANEL_ACTIONS_CLASSES =
  "mt-auto flex flex-wrap items-center gap-2 pt-2";
/** The foot of the form: raised and sticky at the bottom of the panel, a rule above, so that the send stays in reach. */
export const PANEL_FOOT_CLASSES = cn(
  "sticky bottom-0 z-(--z-raised) mt-auto -mx-5 -mb-5 flex flex-wrap items-center gap-2",
  "border-t-(length:--border-width-thin) border-border-default bg-surface-raised px-5 py-3",
);
export const PANEL_ERROR_TEXT_CLASSES = "text-sm text-feedback-error-text";
export const PANEL_LINK_CLASSES =
  "text-text-primary underline underline-offset-(--offset-link)";
export const REPORT_FOCUS_CLASSES = "flex flex-col gap-4 outline-none";
export const REPORT_HEADING_CLASSES =
  "font-display text-md font-bold text-text-primary";
