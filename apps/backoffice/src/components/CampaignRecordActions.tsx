"use client";

// « Gestes » of the record of a campaign (E17.1; proto-bo-campagne.html; docs/mvp/09 RG8, RG9, RG93, RG94, CA60;
// l3c/modele.md §5, §6; l3c-fiche invariants 6, 7; jalons/ruk/modele-po.md E17-Q01, Q09): a pile of folds, closed
// at rest: correct ONE field (a draft, a refused campaign, or a pending one under the agent's own claim), pause,
// resume, close (irreversible, confirmed by a box). The state decides what is offered (the database refuses the
// rest: a conflict reads the record again). Every act asks for a typed reason, is journaled in the agent's name by
// apps/api and told to the brand by e-mail; nothing here decides a rule. Each act keeps its own draft: a closed
// fold loses nothing (15 RG116). The forms are `CampaignRecordPanels`.
import type { CampaignRecordResponse } from "@influx/contracts/campaign-review";
import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { messages } from "@/messages/fr";
import { ActionFeedback } from "./ActionFeedback";
import { correctCampaignField, passCampaign } from "./backoffice-api";
import {
  actFailureOf,
  actionsNote,
  actionsOf,
  correctedNotice,
  correctionCheck,
  EMPTY_CORRECTION,
  EMPTY_PASSAGE,
  entryHref,
  foldsOf,
  openEntryIdOf,
  passageCheck,
  type CorrectionDraft,
  type PassageDraft,
  type Problem,
  type RecordAction,
} from "./campaign-record-view";
import { CorrectionForm, PassageForm } from "./CampaignRecordPanels";
import { Disclosure } from "./ui/Disclosure";
import { Notice } from "./ui/Notice";
import { Section } from "./ui/Section";
import { useAction } from "./use-action";

const t = messages.campaignRecord;

/** The pile of folds: a hairline above, one under each fold (`.rare`, `.rare details`). */
const PILE_CLASSES =
  "flex flex-col border-t-(length:--border-width-thin) border-border-subtle";
const FOLD_CLASSES =
  "border-b-(length:--border-width-thin) border-border-subtle";
const HELP_CLASSES = "text-xs text-text-secondary";

type Passage = Exclude<RecordAction, "correct">;

const NO_PASSAGE_DRAFTS: Readonly<Record<Passage, PassageDraft>> = {
  pause: EMPTY_PASSAGE,
  resume: EMPTY_PASSAGE,
  close: EMPTY_PASSAGE,
};

/**
 * A fold of the pile. Opened from its summary, the focus goes to its first control, so that the keyboard goes on
 * from there; ‹Échap› closes it and hands the focus back to the summary.
 */
function Fold({
  act,
  forceOpen,
  children,
}: {
  act: RecordAction;
  forceOpen: boolean;
  children: ReactNode;
}) {
  const body = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const content = body.current;
    const details = content?.closest("details");
    if (!content || !details) {
      return;
    }
    const summary = details.querySelector("summary");
    function focusFirst() {
      if (details?.open && document.activeElement === summary) {
        content
          ?.querySelector<HTMLElement>("select, input, textarea, button")
          ?.focus();
      }
    }
    function close(event: KeyboardEvent) {
      if (event.key === "Escape" && details) {
        details.open = false;
        summary?.focus();
      }
    }
    details.addEventListener("toggle", focusFirst);
    details.addEventListener("keydown", close);
    return () => {
      details.removeEventListener("toggle", focusFirst);
      details.removeEventListener("keydown", close);
    };
  }, []);
  return (
    <Disclosure
      variant="rare"
      summary={t.actions[act]}
      forceOpen={forceOpen}
      className={FOLD_CLASSES}
      data-act={act}
    >
      <div ref={body} className="flex flex-col gap-3">
        {children}
      </div>
    </Disclosure>
  );
}

export function CampaignRecordActions({
  record,
  onChanged,
}: {
  record: CampaignRecordResponse;
  /** The record changed (or the base says it is not what was drawn): the screen reads it again. */
  onChanged: () => void;
}) {
  const action = useAction();
  const [active, setActive] = useState<RecordAction | null>(null);
  const [correction, setCorrection] =
    useState<CorrectionDraft>(EMPTY_CORRECTION);
  const [passages, setPassages] = useState(NO_PASSAGE_DRAFTS);
  const [problem, setProblem] = useState<Problem | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  /** Counts the acts done: the folds are drawn anew, closed. */
  const [done, setDone] = useState(0);
  const noticeRef = useRef<HTMLDivElement>(null);

  const folds = foldsOf(record);
  const note = actionsNote(record.cycle.status);
  const pending = record.cycle.status === "pending_review";
  const unclaimed =
    pending && actionsOf(record.cycle.status).length > folds.length;
  const entryId = openEntryIdOf(record);
  // the fold of the last act may be gone after a reading again: its answer then stands under the pile
  const drawn = active !== null && folds.includes(active);

  useEffect(() => {
    if (done > 0) {
      noticeRef.current?.focus();
    }
  }, [done]);

  /** A message of a form leaves as soon as the agent types in it (E17.1-S20). */
  function typed(act: RecordAction) {
    if (active === act) {
      setProblem(null);
    }
  }

  function start(act: RecordAction) {
    setActive(act);
    setNotice(null);
  }

  function failure(code: string | undefined, issues: readonly string[]) {
    const own = actFailureOf(code, issues);
    if (own === null) {
      return null;
    }
    if (own.readsAgain) {
      onChanged();
    }
    return own.text;
  }

  function succeed(text: string) {
    setNotice(text);
    setActive(null);
    setDone((count) => count + 1);
    onChanged();
  }

  function submitCorrection() {
    start("correct");
    action.clear();
    const checked = correctionCheck(correction, record.fields);
    if (!checked.ok) {
      setProblem(checked.problem);
      return;
    }
    setProblem(null);
    void action.run(
      () => correctCampaignField(record.id, checked.body),
      (data) => {
        setCorrection(EMPTY_CORRECTION);
        succeed(correctedNotice(data.reviewToken));
      },
      failure,
    );
  }

  function submitPassage(which: Passage) {
    start(which);
    action.clear();
    const checked = passageCheck(passages[which]);
    if (!checked.ok) {
      setProblem(checked.problem);
      return;
    }
    setProblem(null);
    void action.run(
      () => passCampaign(record.id, which, checked.body),
      () => {
        setPassages((drafts) => ({ ...drafts, [which]: EMPTY_PASSAGE }));
        succeed(t.passage[which].done);
      },
      failure,
    );
  }

  return (
    <Section
      variant="overline"
      title={t.sections.actions}
      data-record-group="gestures"
    >
      {notice === null ? null : (
        <div ref={noticeRef} tabIndex={-1}>
          <Notice tone="success" announce>
            {notice}
          </Notice>
        </div>
      )}
      {folds.length === 0 ? null : (
        <>
          <p className={HELP_CLASSES}>{t.actions.lead}</p>
          <div key={done} className={PILE_CLASSES}>
            {folds.map((act) => (
              <Fold
                key={act}
                act={act}
                forceOpen={
                  active === act &&
                  (problem !== null || action.error !== null || action.reauth)
                }
              >
                {act === "correct" ? (
                  <CorrectionForm
                    record={record}
                    draft={correction}
                    problem={active === act ? problem : null}
                    busy={action.busy}
                    onDraft={(draft) => {
                      typed(act);
                      setCorrection(draft);
                    }}
                    onSubmit={submitCorrection}
                  />
                ) : (
                  <PassageForm
                    passage={act}
                    record={record}
                    draft={passages[act]}
                    problem={active === act ? problem : null}
                    busy={action.busy}
                    onDraft={(draft) => {
                      typed(act);
                      setPassages((drafts) => ({ ...drafts, [act]: draft }));
                    }}
                    onSubmit={() => submitPassage(act)}
                  />
                )}
                {active === act ? <ActionFeedback action={action} /> : null}
              </Fold>
            ))}
          </div>
        </>
      )}
      {unclaimed ? (
        <p className={HELP_CLASSES}>
          {t.correct.pending}{" "}
          {entryId === null ? null : (
            <Link
              href={entryHref(entryId)}
              className="text-text-primary underline underline-offset-(--offset-link)"
            >
              {t.correct.openEntry}
            </Link>
          )}
        </p>
      ) : null}
      {note === null ? null : <p className={HELP_CLASSES}>{note}</p>}
      {pending ? <p className={HELP_CLASSES}>{t.correct.queue}</p> : null}
      {drawn ? null : <ActionFeedback action={action} />}
    </Section>
  );
}
