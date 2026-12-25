// The counter under a reason (17b §3.2; L4E-fix-1), common to the proposal panel and to the dialog of an act: the plain
// count while the reason is in bounds; once a send was tried, or when the reason is too long, an error written in a
// sentence with its icon (the colour never carries it alone). It is the text the field points to by `aria-describedby`.
import { PANEL_MUTED_CLASSES } from "./proposal-classes";
import { reasonCounterView } from "./proposal-view";
import { FieldMessage } from "./ui/FieldMessage";

export function ReasonCounter({
  id,
  text,
  attempted,
}: {
  id: string;
  text: string;
  /** A send was tried with this reason: « trop court » is then an error. */
  attempted: boolean;
}) {
  const view = reasonCounterView(text, attempted);
  return view.tone === "error" ? (
    <FieldMessage kind="error" id={id}>
      {view.words}
    </FieldMessage>
  ) : (
    <p id={id} className={PANEL_MUTED_CLASSES}>
      {view.words}
    </p>
  );
}
