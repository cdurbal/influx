// The deadline of an entry on a phone (D91, RG119): written first (« Hors délai : … »), the flag and the colour only
// underline it, never alone.
import { cn } from "./auth-classes";
import { ICON_CLASSES, LATE_CLASSES } from "./home-classes";
import { FlagIcon } from "./ui/icons";

export function DueMark({ due }: { due: { late: boolean; text: string } }) {
  return due.late ? (
    <span className={cn(LATE_CLASSES, "tabular-nums")}>
      <FlagIcon
        aria-hidden="true"
        className={cn(ICON_CLASSES, "text-bo-sla-overdue-text")}
      />
      {due.text}
    </span>
  ) : (
    <span className="tabular-nums">{due.text}</span>
  );
}
