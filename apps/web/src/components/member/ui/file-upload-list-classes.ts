// Classes of the list of files to upload (C64; docs/mvp/22-refonte-ux-ui/02b C64, E14 §2, RUI-B §4): one line per
// file, a 20 px icon, the name over its state, then its action; hairlines of `border-subtle` between the lines, none
// above the first. Under 480 px the action goes under the text, at the text's start. The icon of a file being sent
// turns under `motion-safe:` only (AN-1). The states are the keys of their object, not quoted strings (TK7.2).
import { cn } from "@/components/ui/class-names";

export const FILE_UPLOAD_ROOT_CLASSES = "flex flex-col gap-3";

export const FILE_UPLOAD_LIST_CLASSES = "flex flex-col";

/** A line: the icon, then its body (the text and the actions); a hairline above every line but the first. */
export const FILE_UPLOAD_ROW_CLASSES = cn(
  "flex items-start gap-3 py-3 first:pt-0",
  "not-first:border-t-(length:--border-width-thin) border-border-subtle",
);

/** The text and the actions: side by side from 480 px, the actions under the text on a phone. */
export const FILE_UPLOAD_BODY_CLASSES =
  "flex min-w-0 flex-1 flex-col gap-2 sm:flex-row sm:items-center sm:justify-between";

/** The name and the state, one over the other; a long name breaks rather than widen the line. */
export const FILE_UPLOAD_TEXT_CLASSES = "flex min-w-0 flex-col gap-1";

export const FILE_UPLOAD_NAME_CLASSES =
  "text-sm font-semibold break-words text-text-primary";

export const FILE_UPLOAD_DETAIL_CLASSES = "text-sm text-text-secondary";

/** Why a file was not taken: the text of an error, never the colour alone (the icon of the line says it too). */
export const FILE_UPLOAD_REASON_CLASSES =
  "text-sm font-semibold text-feedback-error-text";

/** The actions of a line: beside the text from 480 px, under it (in its column) on a phone. */
export const FILE_UPLOAD_ACTIONS_CLASSES =
  "flex shrink-0 flex-wrap items-center gap-x-2";

export const FILE_UPLOAD_ADD_CLASSES = "flex flex-col items-start gap-2";

export const FILE_UPLOAD_HELP_CLASSES = "text-sm text-text-secondary";

const FILE_UPLOAD_ICON_CLASSES = {
  sending: "text-text-secondary motion-safe:animate-spin",
  done: "text-text-secondary",
  failed: "text-feedback-error-icon",
};

export type FileUploadState = keyof typeof FILE_UPLOAD_ICON_CLASSES;

/** The 20 px icon of a line: as high as the first line of its name (14 px over 20). */
export function fileUploadIconClasses(state: FileUploadState): string {
  return cn("size-(--size-icon-md) shrink-0", FILE_UPLOAD_ICON_CLASSES[state]);
}
