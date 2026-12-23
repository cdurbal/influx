"use client";

// The column of a decision (RUJ-05, RUJ-06; E05.1-S27 to S38; E05c §2; proto-bo-decision.html; docs/mvp/17b §2.5,
// §4.3, §4.8; 15 RG114 to RG116), one for the queues that draw it: one pane at a time, in the card. At rest, the
// lead, the facultative internal comment and the two issues; the first opens the recap, the second the closed list
// of reasons (a key never decides alone, RG115); giving the entry back with typed work asks first. The draft belongs
// to the cycle: a pane closed by ‹Échap› loses nothing (RG116), and the focus goes back to the comment when it holds
// something, to the first issue otherwise. The words, the recap and the reasons are each queue's; a queue may add a
// field both issues read (RUJ-07: the responsible of a campaign) and one facultative issue of its own; where the
// recap holds what is typed (RUJ-09: queues 5 and 6), it is a form. No rule here:
// the screen says what it sends, the server decides.
import { useEffect, useRef, type ReactNode } from "react";
import { messages } from "@/messages/fr";
import { CODE_TEXT_CLASSES, HELP_CLASSES } from "./auth-classes";
import { ErrorNotice } from "./ErrorNotice";
import { Button } from "./ui/Button";
import { cn } from "./ui/class-names";
import { Field } from "./ui/Field";
import { memberTextAreaClasses } from "./ui/field-classes";
import { describedByOf, useFieldIds } from "./ui/field-ids";
import { InnerPanel } from "./ui/InnerPanel";

/** Giving the entry back is said the same way in every queue (E05c §4). */
const release = messages.queueReview.decision;

export type DecisionPanel = "publish" | "reject" | "release" | null;

export type ColumnProblem = { field: string | null; text: string };

export type DecisionColumnWords = {
  lead: string;
  comment: string;
  commentHelp: string;
  /** The two issues: the first is the green one, ‹v›; the second ‹r›. */
  positive: string;
  negative: string;
  recapTitle: string;
  confirm: string;
  cancel: string;
  busy: string;
};

const BLOCK_CLASSES = "font-display text-md font-bold text-text-primary";

const COUNT = new Intl.NumberFormat("fr-FR");

export function KeyHint({ letter }: { letter: string }) {
  return (
    <kbd aria-hidden="true" className={cn(CODE_TEXT_CLASSES, "ml-1")}>
      {letter}
    </kbd>
  );
}

/** « Rendre la main et revenir à la file ? » (E05c-Q07): « Garder la main » takes the focus. */
export function ReleasePane({
  busy,
  busyLabel,
  onRelease,
  onKeep,
}: {
  /** The release is on its way. */
  busy: boolean;
  busyLabel: string;
  onRelease: () => void;
  onKeep: () => void;
}) {
  const keep = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    keep.current?.focus();
  }, []);
  return (
    <InnerPanel>
      <h3 className={BLOCK_CLASSES}>{release.releaseTitle}</h3>
      <p className="text-sm text-text-primary">{release.releaseLead}</p>
      <div className="flex flex-wrap items-center gap-3">
        <Button
          busy={busy}
          busyLabel={busyLabel}
          onClick={() => {
            if (!busy) {
              onRelease();
            }
          }}
        >
          {release.releaseConfirm}
        </Button>
        <Button ref={keep} variant="text" onClick={onKeep}>
          {release.releaseKeep}
        </Button>
      </div>
    </InnerPanel>
  );
}

export function DecisionColumn({
  words,
  comment: value,
  commentMax,
  problem,
  busy,
  panel,
  recap,
  typed: typing = false,
  picker,
  field,
  secondary = null,
  blocked = false,
  positiveAction,
  onPanel,
  onClose,
  onComment,
  onConfirm,
  onRelease,
}: {
  words: DecisionColumnWords;
  /** The internal comment as typed. */
  comment: string;
  commentMax: number;
  problem: ColumnProblem | null;
  /** The call in flight: the decision, or the release. */
  busy: "decision" | "release" | null;
  /** `secondary` is the pane of the facultative issue a queue adds. */
  panel: DecisionPanel | "secondary";
  /** What the recap says before the positive decision. */
  recap: ReactNode;
  /**
   * The recap holds what is typed for the decision (RUJ-09: queues 5 and 6): it is a form that ‹Entrée› submits,
   * its first field takes the focus, and a refused field too; a field's error is drawn under it, not here.
   */
  typed?: boolean;
  /** The pane of the second issue: the list of reasons and its own buttons. */
  picker: ReactNode;
  /** A field both issues read, at rest and in the recap; its own error is its screen's to draw. */
  field?: ReactNode;
  /** A facultative issue between the two, with its own pane, which its screen opens. */
  secondary?: { label: string; pane: ReactNode; onOpen: () => void } | null;
  /** The first issue cannot be taken: it stays drawn and said so; the screen says why. */
  blocked?: boolean;
  /**
   * The first issue's own gesture, in place of the recap (L4C-06, queue 8): an approval that reveals nothing is
   * sent at once (13 RG44, no confirmation), one that reveals opens its screen's irreversible dialog.
   */
  positiveAction?: () => void;
  /** Opens a pane, or comes back to rest, by a gesture: the sentence of a former try goes. */
  onPanel: (next: DecisionPanel) => void;
  /** Comes back to rest and keeps the sentence: a refused comment is told where it is typed. */
  onClose: () => void;
  onComment: (next: string) => void;
  onConfirm: () => void;
  onRelease: () => void;
}) {
  const commentIds = useFieldIds();
  const comment = useRef<HTMLTextAreaElement>(null);
  const positiveButton = useRef<HTMLButtonElement>(null);
  const confirmButton = useRef<HTMLButtonElement>(null);
  const form = useRef<HTMLFormElement>(null);
  const before = useRef(panel);

  const commentProblem = problem?.field === "internalComment" ? problem : null;
  const other =
    problem !== null && problem.field !== "internalComment" ? problem : null;
  const typed = value.trim();
  // a typed recap draws each field's error under its field: here, only what names none
  const recapProblem =
    other !== null && (!typing || other.field === null) ? other : null;

  // A refused comment is told under the comment: the rest is shown again.
  useEffect(() => {
    if (commentProblem !== null && panel !== null) {
      onClose();
    }
  }, [commentProblem, panel, onClose]);

  // A pane takes the focus on its safe or main gesture (B §4); back at rest, the comment if it holds something.
  useEffect(() => {
    if (panel === "publish") {
      (
        form.current?.querySelector<HTMLElement>("input, textarea") ??
        confirmButton.current
      )?.focus();
    } else if (panel === null && before.current !== null) {
      if (commentProblem !== null || typed !== "") {
        comment.current?.focus();
      } else {
        positiveButton.current?.focus();
      }
    }
    before.current = panel;
  }, [panel, commentProblem, typed]);

  // a refused field of a typed recap takes the focus: its message, tied to it, is then read
  useEffect(() => {
    if (problem?.field != null) {
      form.current?.querySelector<HTMLElement>("[aria-invalid=true]")?.focus();
    }
  }, [problem]);

  if (panel === "publish") {
    const content = (
      <>
        <h3 className={BLOCK_CLASSES}>{words.recapTitle}</h3>
        {recap}
        {typed === "" ? null : (
          <p className="whitespace-pre-wrap text-sm text-text-secondary">
            {release.publishCommentRecap(typed)}
          </p>
        )}
        {field}
        {recapProblem === null ? null : (
          <ErrorNotice>{recapProblem.text}</ErrorNotice>
        )}
        <div className="flex flex-wrap items-center gap-3">
          <Button
            ref={confirmButton}
            type={typing ? "submit" : "button"}
            busy={busy === "decision"}
            busyLabel={words.busy}
            onClick={
              typing
                ? undefined
                : () => {
                    if (busy === null) {
                      onConfirm();
                    }
                  }
            }
          >
            {words.confirm}
          </Button>
          <Button variant="text" onClick={() => onPanel(null)}>
            {words.cancel}
          </Button>
        </div>
      </>
    );
    return (
      <InnerPanel>
        {typing ? (
          <form
            ref={form}
            noValidate
            aria-label={words.recapTitle}
            onSubmit={(event) => {
              event.preventDefault();
              if (busy === null) {
                onConfirm();
              }
            }}
            className="flex flex-col gap-3"
          >
            {content}
          </form>
        ) : (
          content
        )}
      </InnerPanel>
    );
  }

  if (panel === "reject") {
    return <InnerPanel>{picker}</InnerPanel>;
  }

  if (panel === "release") {
    return (
      <ReleasePane
        busy={busy === "release"}
        busyLabel={words.busy}
        onRelease={onRelease}
        onKeep={() => onPanel(null)}
      />
    );
  }

  if (panel === "secondary" && secondary !== null) {
    return <InnerPanel>{secondary.pane}</InnerPanel>;
  }

  const length = value.length;
  return (
    <div className="flex flex-col gap-4">
      <p className={HELP_CLASSES}>{words.lead}</p>
      {field}
      <Field
        ids={commentIds}
        kind="single"
        label={words.comment}
        help={words.commentHelp}
        counter={{
          value: length,
          max: commentMax,
          text: release.commentCount(COUNT.format(length)),
        }}
        error={commentProblem?.text ?? null}
      >
        <textarea
          ref={comment}
          id={commentIds.control}
          rows={3}
          value={value}
          maxLength={commentMax + 200}
          aria-invalid={commentProblem !== null || undefined}
          aria-describedby={describedByOf(
            commentIds.help,
            commentIds.counter,
            commentProblem !== null && commentIds.error,
          )}
          onChange={(event) => onComment(event.target.value)}
          onKeyDown={(event) => {
            // Ctrl + Entrée opens the recap from the comment: it records nothing (E05 §5)
            if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
              event.preventDefault();
              onPanel("publish");
            }
          }}
          className={memberTextAreaClasses(commentProblem !== null)}
        />
      </Field>
      {other === null ? null : <ErrorNotice>{other.text}</ErrorNotice>}
      <div className="flex flex-col items-start gap-3">
        <Button
          ref={positiveButton}
          aria-keyshortcuts="v"
          aria-expanded={positiveAction === undefined ? false : undefined}
          aria-disabled={blocked || undefined}
          busy={positiveAction !== undefined && busy === "decision"}
          busyLabel={words.busy}
          onClick={() => {
            if (blocked) {
              return;
            }
            if (positiveAction === undefined) {
              onPanel("publish");
            } else if (busy === null) {
              positiveAction();
            }
          }}
        >
          {words.positive}
          <KeyHint letter="v" />
        </Button>
        {secondary === null ? null : (
          <Button
            variant="secondary"
            aria-expanded={false}
            onClick={secondary.onOpen}
          >
            {secondary.label}
          </Button>
        )}
        <Button
          variant="secondary"
          aria-keyshortcuts="r"
          aria-expanded={false}
          onClick={() => onPanel("reject")}
        >
          {words.negative}
          <KeyHint letter="r" />
        </Button>
      </div>
    </div>
  );
}
