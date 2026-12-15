// The loading of a block of the dashboard: bars at a fixed height, without a sweep (modele-ux.md §2),
// and the word for a screen reader.
import { messages } from "@/messages/fr";
import { DENSE_SKELETON_BAR_CLASSES } from "./ui/dense-table-classes";

const BARS = 3;

export function HomeSkeleton() {
  return (
    <div role="status" className="flex flex-col gap-3">
      <span className="sr-only">{messages.common.loading}</span>
      {Array.from({ length: BARS }, (_, bar) => (
        <span
          key={bar}
          aria-hidden="true"
          className={DENSE_SKELETON_BAR_CLASSES}
        />
      ))}
    </div>
  );
}
