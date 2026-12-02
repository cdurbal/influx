// Layout classes of a creator's home beyond those of a brand's (docs/mvp/22-refonte-ux-ui/ecrans/E01b §2, §3;
// E01.2-S08 to S30): every value a token. The stacks and the two-column grid are the brand's (E01b §2: « même pile que
// E01.1 »), read from `brand-home-classes.ts`; what follows is what only the creator's home draws.
import { cn } from "@/components/ui/class-names";

export {
  HOME_GRID_CLASSES,
  HOME_MEASURE_CLASSES,
  HOME_NARROW_CLASSES,
  HOME_SIDE_CLASSES,
} from "@/components/brand-profile/brand-home-classes";

/** What a task of « Bien démarrer » says is left, then the links of the sections: the text, then a wrapping line. */
export const HOME_LEFT_TEXT_CLASSES = "block";
export const HOME_LEFT_LINKS_CLASSES =
  "mt-1 flex flex-wrap gap-x-4 gap-y-1 text-sm";

/** The text of a row of « À faire » that stands for the gesture (« Vérifier ›): the row's link is its title. */
export const HOME_GO_LABEL_CLASSES = cn(
  "inline-flex items-center gap-1 font-display font-action-secondary text-md text-text-primary",
);
export const HOME_GO_ICON_CLASSES = "size-(--size-icon-sm) shrink-0";

/** What stands under the title of a campaign: the brand line, then the deadline. */
export const HOME_ROW_SUB_CLASSES = "flex flex-col gap-1";

/** The brand of a campaign: its name, then its dated badge, wrapping. */
export const HOME_BRAND_LINE_CLASSES =
  "flex flex-wrap items-center gap-x-2 gap-y-1";

/** The deadline under a title: the clock and the day, 14 px at 600. */
export const HOME_DEADLINE_CLASSES = cn(
  "inline-flex items-center gap-2 text-sm font-semibold text-text-primary",
);
export const HOME_DEADLINE_ICON_CLASSES = "size-(--size-icon-sm) shrink-0";

/** « Mon profil »: the alias and its state, the completeness with its bar, the two links. */
export const HOME_PROFILE_BODY_CLASSES = "flex flex-col gap-3";
export const HOME_PROFILE_LINE_CLASSES =
  "flex flex-wrap items-center gap-x-3 gap-y-2";
export const HOME_ALIAS_CLASSES =
  "font-display text-md font-bold text-text-primary";
export const HOME_COMPLETENESS_CLASSES = "flex flex-col gap-2";
export const HOME_COMPLETENESS_ROW_CLASSES =
  "flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 text-sm text-text-secondary";
export const HOME_COMPLETENESS_VALUE_CLASSES =
  "font-display font-bold tabular-nums text-text-primary";
export const HOME_PROFILE_LINKS_CLASSES = "flex flex-col";
export const HOME_LINK_ICON_CLASSES = "size-(--size-icon-sm) shrink-0";
