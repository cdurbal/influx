"use client";

// The column of the decision on a brand profile (RUJ-05; E05.1-S27 to S38; proto-bo-decision.html; docs/mvp/17b
// §2.5, §4.3, §4.8; 15 RG114 to RG116; 06 RG6, RG65, RG66): one pane at a time, in the card. At rest, the lead, the
// facultative internal comment and two issues; « Valider » opens the recap, « Refuser avec motif » the closed list
// of reasons with the message the brand will read (a key never decides alone, RG115); giving the entry back with
// typed work asks first. The draft belongs to the cycle: a pane closed by ‹Échap› loses nothing (RG116), and the
// focus goes back to the comment when it holds something, to « Valider » otherwise. No rule here: the screen says
// what it sends, the server decides.
import type { OpenEntryResponse } from "@influx/contracts/backoffice-queues";
import { INTERNAL_COMMENT_MAX_LENGTH } from "@influx/contracts/backoffice-queues";
import { useEffect, useRef } from "react";
import { messages } from "@/messages/fr";
import { CODE_TEXT_CLASSES, HELP_CLASSES } from "./auth-classes";
import { BoReasonPicker, type PickerProblem } from "./BoReasonPicker";
import { ErrorNotice } from "./ErrorNotice";
import type { Draft } from "./queue-review-view";
import { Button } from "./ui/Button";
import { cn } from "./ui/class-names";
import { Field } from "./ui/Field";
import { memberTextAreaClasses } from "./ui/field-classes";
import { describedByOf, useFieldIds } from "./ui/field-ids";
import { InnerPanel } from "./ui/InnerPanel";

const t = messages.queueReview.decision;

export type DecisionPanel = "publish" | "reject" | "release" | null;

const BLOCK_CLASSES = "font-display text-md font-bold text-text-primary";

function KeyHint({ letter }: { letter: string }) {
  return (
    <kbd aria-hidden="true" className={cn(CODE_TEXT_CLASSES, "ml-1")}>
      {letter}
    </kbd>
  );
}

const COUNT = new Intl.NumberFormat("fr-FR");

export function ReviewDecision({
  view,
  draft,
  problem,
  busy,
  panel,
  onPanel,
  onClose,
  onDraft,
  onPublish,
  onReject,
  onRelease,
}: {
  view: OpenEntryResponse;
  draft: Draft;
  problem: PickerProblem | null;
  /** The call in flight: the decision, or the release. */
  busy: "decision" | "release" | null;
  panel: DecisionPanel;
  /** Opens a pane, or comes back to rest, by a gesture: the sentence of a former try goes. */
  onPanel: (next: DecisionPanel) => void;
  /** Comes back to rest and keeps the sentence: a refused comment is told where it is typed. */
  onClose: () => void;
  onDraft: (next: Draft) => void;
  onPublish: () => void;
  onReject: () => void;
  onRelease: () => void;
}) {
  const commentIds = useFieldIds();
  const comment = useRef<HTMLTextAreaElement>(null);
  const publishButton = useRef<HTMLButtonElement>(null);
  const confirmPublish = useRef<HTMLButtonElement>(null);
  const keep = useRef<HTMLButtonElement>(null);
  const before = useRef<DecisionPanel>(panel);

  const commentProblem = problem?.field === "internalComment" ? problem : null;
  const picker: PickerProblem | null =
    problem !== null && problem.field !== "internalComment" ? problem : null;
  const typed = draft.internalComment.trim();

  // A refused comment is told under the comment: the rest is shown again.
  useEffect(() => {
    if (commentProblem !== null && panel !== null) {
      onClose();
    }
  }, [commentProblem, panel, onClose]);

  // A pane takes the focus on its safe or main gesture (B §4); back at rest, the comment if it holds something.
  useEffect(() => {
    if (panel === "publish") {
      confirmPublish.current?.focus();
    } else if (panel === "release") {
      keep.current?.focus();
    } else if (panel === null && before.current !== null) {
      if (commentProblem !== null || typed !== "") {
        comment.current?.focus();
      } else {
        publishButton.current?.focus();
      }
    }
    before.current = panel;
  }, [panel, commentProblem, typed]);

  if (panel === "publish") {
    const language = (messages.languages as Readonly<Record<string, string>>)[
      view.account.preferredLanguage
    ];
    return (
      <InnerPanel>
        <h3 className={BLOCK_CLASSES}>{t.publishTitle}</h3>
        <p className="text-sm text-text-primary">
          {t.publishRecap(view.profile.brandName, language ?? "")}
        </p>
        {view.revisions.length === 0 ? null : (
          <p className="text-sm text-text-primary">
            {t.publishRevisions(view.revisions.length)}
          </p>
        )}
        {typed === "" ? null : (
          <p className="whitespace-pre-wrap text-sm text-text-secondary">
            {t.publishCommentRecap(typed)}
          </p>
        )}
        {picker === null ? null : <ErrorNotice>{picker.text}</ErrorNotice>}
        <div className="flex flex-wrap items-center gap-3">
          <Button
            ref={confirmPublish}
            busy={busy === "decision"}
            busyLabel={t.busy}
            onClick={() => {
              if (busy === null) {
                onPublish();
              }
            }}
          >
            {t.publishConfirm}
          </Button>
          <Button variant="text" onClick={() => onPanel(null)}>
            {t.cancel}
          </Button>
        </div>
      </InnerPanel>
    );
  }

  if (panel === "reject") {
    return (
      <InnerPanel>
        <BoReasonPicker
          reasons={view.reasons}
          draft={draft}
          problem={picker}
          busy={busy === "decision"}
          onChange={onDraft}
          onConfirm={onReject}
          onCancel={() => onPanel(null)}
        />
      </InnerPanel>
    );
  }

  if (panel === "release") {
    return (
      <InnerPanel>
        <h3 className={BLOCK_CLASSES}>{t.releaseTitle}</h3>
        <p className="text-sm text-text-primary">{t.releaseLead}</p>
        <div className="flex flex-wrap items-center gap-3">
          <Button
            busy={busy === "release"}
            busyLabel={t.busy}
            onClick={() => {
              if (busy === null) {
                onRelease();
              }
            }}
          >
            {t.releaseConfirm}
          </Button>
          <Button ref={keep} variant="text" onClick={() => onPanel(null)}>
            {t.releaseKeep}
          </Button>
        </div>
      </InnerPanel>
    );
  }

  const length = draft.internalComment.length;
  return (
    <div className="flex flex-col gap-4">
      <p className={HELP_CLASSES}>{t.lead}</p>
      <Field
        ids={commentIds}
        kind="single"
        label={t.comment}
        help={t.commentHelp}
        counter={{
          value: length,
          max: INTERNAL_COMMENT_MAX_LENGTH,
          text: t.commentCount(COUNT.format(length)),
        }}
        error={commentProblem?.text ?? null}
      >
        <textarea
          ref={comment}
          id={commentIds.control}
          rows={3}
          value={draft.internalComment}
          maxLength={INTERNAL_COMMENT_MAX_LENGTH + 200}
          aria-invalid={commentProblem !== null || undefined}
          aria-describedby={describedByOf(
            commentIds.help,
            commentIds.counter,
            commentProblem !== null && commentIds.error,
          )}
          onChange={(event) =>
            onDraft({ ...draft, internalComment: event.target.value })
          }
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
      {picker === null ? null : <ErrorNotice>{picker.text}</ErrorNotice>}
      <div className="flex flex-col items-start gap-3">
        <Button
          ref={publishButton}
          aria-keyshortcuts="v"
          aria-expanded={false}
          onClick={() => onPanel("publish")}
        >
          {t.publish}
          <KeyHint letter="v" />
        </Button>
        <Button
          variant="secondary"
          aria-keyshortcuts="r"
          aria-expanded={false}
          onClick={() => onPanel("reject")}
        >
          {t.reject}
          <KeyHint letter="r" />
        </Button>
      </div>
    </div>
  );
}
