"use client";

// The panel of the proposal (17b §3.2; 13 RG52 to RG60; archives/jalons/l4e/modele.md §6, §7): a non-modal `<dialog>` of 480 px
// on the right of the work area, so that the search stays readable and the selection editable behind it. Its content:
// the campaign, the creators picked (aliases only, D45), the ceilings, the reason (counter tied by `aria-describedby`),
// a folded « Personnaliser », the box « ce qui va se passer », and the send. `Échap` closes it and keeps everything typed
// (it stays mounted); a send that did not leave keeps the input and says why; a send that left is answered by the report,
// in a `role="status"` that takes the place of the form: who was sent, who was skipped, why, and whether it is replayable.
// The words of the causes are the API's (RG60); the caps are the base's (read in the context). No amount, no tariff.
// It is drawn in the body of the page (a portal): the work area is a size container, where a `fixed` panel would scroll.
import {
  PROPOSAL_REASON_MAX_LENGTH,
  PROPOSAL_REASON_MIN_LENGTH,
  type ProposalContextResponse,
} from "@influx/contracts/backoffice-proposals";
import {
  useEffect,
  useId,
  useRef,
  useState,
  useSyncExternalStore,
  type KeyboardEvent,
  type RefObject,
} from "react";
import { createPortal } from "react-dom";
import { messages } from "@/messages/fr";
import {
  closeTeamSelectionWithProposal,
  sendProposals,
} from "./backoffice-api";
import { SMALL_SECONDARY_CLASSES } from "./bo-classes";
import { ErrorNotice } from "./ErrorNotice";
import { ReasonCounter } from "./ReasonCounter";
import {
  PANEL_ACTIONS_CLASSES,
  PANEL_DIALOG_CLASSES,
  PANEL_ERROR_TEXT_CLASSES,
  PANEL_FOOT_CLASSES,
  PANEL_HEAD_CLASSES,
  PANEL_INNER_CLASSES,
  PANEL_ITEM_CLASSES,
  PANEL_LABEL_CLASSES,
  PANEL_LINK_CLASSES,
  PANEL_LIST_CLASSES,
  PANEL_MUTED_CLASSES,
  PANEL_SECTION_CLASSES,
  PANEL_TITLE_CLASSES,
  REPORT_FOCUS_CLASSES,
  REPORT_HEADING_CLASSES,
} from "./proposal-classes";
import {
  canSend,
  ceilingsWords,
  dayCapWarning,
  focusAfterRemoval,
  foldedNames,
  introductionHref,
  personalProblemOf,
  reasonProblemOf,
  reportOf,
  requestOf,
  sendFailureWords,
  sendOutlook,
  type Picked,
  type ReportView,
} from "./proposal-view";
import { Button } from "./ui/Button";
import { cn } from "./ui/class-names";
import { Disclosure } from "./ui/Disclosure";
import { memberTextAreaClasses } from "./ui/field-classes";
import { CloseIcon } from "./ui/icons";
import { Notice } from "./ui/Notice";

const t = messages.identifiedSearch.proposal;

const NEVER = () => () => undefined;

/** The closure of the request of queue 9 by the batch sent: what the report says of it (L4E-06). */
type RequestClosure =
  | { kind: "none" }
  | { kind: "closing"; batchId: string }
  | { kind: "closed" }
  | { kind: "failed"; batchId: string };

/** The phases of the panel: typing, the request in flight, the report, a send that did not leave. */
type Phase =
  | { kind: "editing" }
  | { kind: "sending" }
  | { kind: "failed"; words: string }
  | { kind: "report"; report: ReportView };

export function ProposalPanel({
  context,
  selection,
  open,
  opener,
  queueRequestId = null,
  onClose,
  onRemove,
  onClearSelection,
  onDone,
  onUnauthenticated,
}: {
  context: ProposalContextResponse;
  selection: readonly Picked[];
  open: boolean;
  /** The button that opened the panel: the focus goes back to it when the panel closes. */
  opener: RefObject<HTMLButtonElement | null>;
  /** The request of queue 9 this search was opened from: the send closes it with the batch it opened (L4E-06). */
  queueRequestId?: string | null;
  onClose: () => void;
  onRemove: (accountId: string) => void;
  onClearSelection: () => void;
  /**
   * « Retour à la recherche » after a report: the screen replaces the selection by the creators left out for a replayable
   * cause (EC-L4E-U-2), says so, and reads the context again.
   */
  onDone: (kept: Picked[]) => void;
  onUnauthenticated: () => void;
}) {
  const mounted = useSyncExternalStore(
    NEVER,
    () => true,
    () => false,
  );
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const reportBox = useRef<HTMLDivElement>(null);
  const reasonField = useRef<HTMLTextAreaElement>(null);
  const listTitle = useRef<HTMLParagraphElement>(null);
  // Where the focus goes once the removal has been drawn: a creator's cross, or null for the title of the list (J5).
  const refocus = useRef<{ accountId: string | null } | null>(null);
  const titleId = useId();
  const reasonId = useId();
  const counterId = useId();
  const hintId = useId();
  const emptyId = useId();
  const personalErrorId = useId();
  const [reason, setReason] = useState("");
  const [touched, setTouched] = useState(false);
  const [personal, setPersonal] = useState<Record<string, string>>({});
  const [phase, setPhase] = useState<Phase>({ kind: "editing" });
  // The closure of the request of queue 9 by the batch that was just sent: none asked, in flight, done, or refused.
  const closureTurn = useRef(0);
  const [requestClosure, setRequestClosure] = useState<RequestClosure>({
    kind: "none",
  });

  // The dialog follows `open` and is never unmounted: what was typed survives `Échap` (it only hides).
  useEffect(() => {
    const element = dialog.current;
    if (element === null) {
      return;
    }
    if (open && !element.open) {
      element.show();
      // the reason is the next gesture: the focus opens on it, the report (when there is one) keeps its own
      (reportBox.current ?? reasonField.current ?? heading.current)?.focus();
    } else if (!open && element.open) {
      element.close();
      opener.current?.focus();
    }
  }, [open, mounted, opener]);

  // A creator removed from the list: the focus goes to the next cross, else the previous, else the title of the list.
  useEffect(() => {
    const wanted = refocus.current;
    if (wanted === null) {
      return;
    }
    refocus.current = null;
    const cross =
      wanted.accountId === null
        ? null
        : dialog.current?.querySelector<HTMLElement>(
            `[data-picked-remove="${wanted.accountId}"]`,
          );
    cross?.focus();
    if (cross == null || document.activeElement !== cross) {
      listTitle.current?.focus();
    }
  }, [selection]);

  // The report takes the focus, so that the reading starts at it (CA27).
  useEffect(() => {
    if (phase.kind === "report") {
      reportBox.current?.focus();
    }
  }, [phase.kind]);

  const sending = phase.kind === "sending";
  const reasonProblem = reasonProblemOf(reason);
  const personalProblem = selection.some((picked) =>
    personalProblemOf(personal[picked.accountId] ?? ""),
  );
  const sendable = canSend(selection, reason, personal);
  const names = foldedNames(selection);
  const outlook = sendOutlook(selection.length, context.caps.remainingToday);
  const capWarning = dayCapWarning(
    selection.length,
    context.caps.remainingToday,
  );
  const empty = selection.length === 0;

  function removeOne(accountId: string) {
    refocus.current = { accountId: focusAfterRemoval(selection, accountId) };
    onRemove(accountId);
  }

  function removeAll() {
    refocus.current = { accountId: null };
    onClearSelection();
  }

  function closeRequest(batchId: string) {
    if (queueRequestId === null) {
      return;
    }
    const turn = closureTurn.current;
    setRequestClosure({ kind: "closing", batchId });
    void closeTeamSelectionWithProposal(queueRequestId, batchId).then(
      (result) => {
        // « Retour à la recherche » was pressed meanwhile: the answer belongs to a report no longer drawn
        if (turn !== closureTurn.current) {
          return;
        }
        if (result.kind === "unauthenticated") {
          onUnauthenticated();
          return;
        }
        setRequestClosure(
          result.kind === "ok"
            ? { kind: "closed" }
            : { kind: "failed", batchId },
        );
      },
    );
  }

  function finish() {
    closureTurn.current += 1;
    setRequestClosure({ kind: "none" });
    setReason("");
    setTouched(false);
    setPersonal({});
    setPhase({ kind: "editing" });
    onDone(phase.kind === "report" ? phase.report.stays : []);
  }

  function close() {
    // `Échap` and the cross are as inert as « Annuler » while the request is in flight: the report has to find the panel
    if (sending) {
      return;
    }
    if (phase.kind === "report") {
      finish();
      return;
    }
    onClose();
  }

  function onKeyDown(event: KeyboardEvent<HTMLDialogElement>) {
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      close();
    }
  }

  function send() {
    if (sending) {
      return;
    }
    setTouched(true);
    if (!sendable) {
      // the answer to a refused send: the counter says what lacks, in words, and the focus is where it is typed
      if (reasonProblem !== null) {
        reasonField.current?.focus();
      }
      return;
    }
    setPhase({ kind: "sending" });
    void sendProposals(
      requestOf(context.campaign.id, selection, reason, personal),
    ).then((result) => {
      if (result.kind === "unauthenticated") {
        onUnauthenticated();
        return;
      }
      if (result.kind === "ok") {
        setPhase({
          kind: "report",
          // the creators of THIS send (the copy taken here): the replayable ones stay ticked on the way back (EC-L4E-U-2)
          report: reportOf(result.data, selection),
        });
        // the batch of THIS send closes the request, and only when something left (modele §5)
        if (result.data.created.length > 0) {
          closeRequest(result.data.proposalBatchId);
        }
        return;
      }
      setPhase({
        kind: "failed",
        words: sendFailureWords(
          result.code,
          result.issues,
          context.caps.perBatch,
        ),
      });
    });
  }

  if (!mounted) {
    return null;
  }
  const campaign = context.campaign;
  const body =
    phase.kind === "report" ? (
      <Report
        report={phase.report}
        boxRef={reportBox}
        onBack={finish}
        closure={requestClosure}
        onRetryClosure={closeRequest}
      />
    ) : (
      <>
        <div className={PANEL_SECTION_CLASSES}>
          <p className={PANEL_LABEL_CLASSES}>{t.panel.campaign}</p>
          <p>
            {t.panel.campaignLine(
              campaign.title,
              campaign.brand,
              campaign.reference,
            )}
          </p>
          <p className={PANEL_MUTED_CLASSES}>{t.panel.published}</p>
        </div>
        <div className={PANEL_SECTION_CLASSES}>
          <div className={PANEL_ITEM_CLASSES}>
            <p
              ref={listTitle}
              tabIndex={-1}
              className={cn(PANEL_LABEL_CLASSES, "outline-none")}
            >
              {t.panel.selected(selection.length)}
            </p>
            <button
              type="button"
              disabled={sending || empty}
              onClick={removeAll}
              className={SMALL_SECONDARY_CLASSES}
            >
              {t.panel.clearAll}
            </button>
          </div>
          <ul className={PANEL_LIST_CLASSES}>
            {names.shown.map((picked) => (
              <PickedName
                key={picked.accountId}
                picked={picked}
                disabled={sending}
                onRemove={removeOne}
              />
            ))}
          </ul>
          {names.folded.length === 0 ? null : (
            <Disclosure
              variant="fold"
              summary={t.panel.seeOthers(names.folded.length)}
            >
              <ul className={PANEL_LIST_CLASSES}>
                {names.folded.map((picked) => (
                  <PickedName
                    key={picked.accountId}
                    picked={picked}
                    disabled={sending}
                    onRemove={removeOne}
                  />
                ))}
              </ul>
            </Disclosure>
          )}
          <p className={PANEL_MUTED_CLASSES}>
            {ceilingsWords(context, selection.length)}
          </p>
          {capWarning === null ? null : (
            <Notice tone="warning" announce={false} data-proposal-day-cap="">
              {capWarning}
            </Notice>
          )}
        </div>
        <div className={PANEL_SECTION_CLASSES}>
          <label htmlFor={reasonId} className={PANEL_LABEL_CLASSES}>
            {t.panel.reasonLabel}{" "}
            <span className={PANEL_MUTED_CLASSES}>
              {t.panel.reasonRequired}
            </span>
          </label>
          <textarea
            ref={reasonField}
            id={reasonId}
            rows={5}
            value={reason}
            readOnly={sending}
            aria-required="true"
            aria-invalid={
              reasonProblem === "long" || (touched && reasonProblem !== null)
                ? true
                : undefined
            }
            aria-describedby={`${hintId} ${counterId}`}
            onChange={(event) => setReason(event.currentTarget.value)}
            className={memberTextAreaClasses(
              reasonProblem === "long" || (touched && reasonProblem !== null),
            )}
          />
          <p id={hintId} className={PANEL_MUTED_CLASSES}>
            {t.panel.reasonHint}
          </p>
          <ReasonCounter id={counterId} text={reason} attempted={touched} />
        </div>
        <Disclosure
          variant="fold"
          summary={t.panel.personalise}
          forceOpen={personalProblem}
        >
          <div className={PANEL_SECTION_CLASSES}>
            <p className={PANEL_MUTED_CLASSES}>{t.panel.personalHelp}</p>
            {selection.map((picked) => (
              <PersonalReason
                key={picked.accountId}
                alias={picked.alias}
                value={personal[picked.accountId] ?? ""}
                readOnly={sending}
                onChange={(value) =>
                  setPersonal((current) => ({
                    ...current,
                    [picked.accountId]: value,
                  }))
                }
              />
            ))}
            {personalProblem ? (
              <p id={personalErrorId} className={PANEL_ERROR_TEXT_CLASSES}>
                {t.panel.personalInvalid(
                  PROPOSAL_REASON_MIN_LENGTH,
                  PROPOSAL_REASON_MAX_LENGTH,
                )}
              </p>
            ) : null}
          </div>
        </Disclosure>
        <Notice tone="info" announce={false} title={t.panel.willTitle}>
          <ul className={PANEL_LIST_CLASSES}>
            {empty ? null : (
              <li>
                {capWarning === null
                  ? t.panel.willCreate(outlook.willCreate)
                  : t.panel.willCreateAtMost(outlook.willCreate)}
              </li>
            )}
            <li>{t.panel.willInvite}</li>
            <li>{t.panel.willOwner}</li>
            {queueRequestId === null ? null : (
              <li data-proposal-closes-request="">
                {t.panel.willCloseRequest}
              </li>
            )}
            <li>{t.panel.reversible}</li>
          </ul>
        </Notice>
        {phase.kind === "failed" ? (
          <ErrorNotice>
            <p className="font-semibold">{t.panel.failed.lead}</p>
            <p>{phase.words}</p>
          </ErrorNotice>
        ) : null}
        {empty ? (
          <p id={emptyId} className={PANEL_MUTED_CLASSES}>
            {t.panel.noneSelected}
          </p>
        ) : null}
        <div className={PANEL_FOOT_CLASSES}>
          <Button
            busy={sending}
            busyLabel={t.panel.sending}
            aria-disabled={sendable ? undefined : true}
            aria-describedby={
              sendable || sending
                ? undefined
                : empty
                  ? emptyId
                  : reasonProblem !== null
                    ? counterId
                    : personalProblem
                      ? personalErrorId
                      : hintId
            }
            onClick={send}
          >
            {phase.kind === "failed"
              ? t.panel.retry
              : t.panel.send(selection.length)}
          </Button>
          <button
            type="button"
            disabled={sending}
            onClick={close}
            className={SMALL_SECONDARY_CLASSES}
          >
            {t.panel.cancel}
          </button>
        </div>
      </>
    );
  return createPortal(
    <dialog
      ref={dialog}
      aria-labelledby={titleId}
      data-proposal-panel=""
      onKeyDown={onKeyDown}
      className={PANEL_DIALOG_CLASSES}
    >
      <div className={PANEL_INNER_CLASSES}>
        <div className={PANEL_HEAD_CLASSES}>
          <h2
            id={titleId}
            ref={heading}
            tabIndex={-1}
            className={PANEL_TITLE_CLASSES}
          >
            {t.panel.title}
          </h2>
          <button
            type="button"
            aria-label={t.panel.close}
            disabled={sending}
            onClick={close}
            className={SMALL_SECONDARY_CLASSES}
          >
            <CloseIcon aria-hidden="true" className="size-(--size-icon-sm)" />
          </button>
        </div>
        {body}
      </div>
    </dialog>,
    document.body,
  );
}

/** A creator of the selection: the alias and its removal. */
function PickedName({
  picked,
  disabled,
  onRemove,
}: {
  picked: Picked;
  disabled: boolean;
  onRemove: (accountId: string) => void;
}) {
  return (
    <li className={PANEL_ITEM_CLASSES}>
      <span>{picked.alias}</span>
      <button
        type="button"
        disabled={disabled}
        aria-label={t.panel.remove(picked.alias)}
        data-picked-remove={picked.accountId}
        onClick={() => onRemove(picked.accountId)}
        className={SMALL_SECONDARY_CLASSES}
      >
        <CloseIcon aria-hidden="true" className="size-(--size-icon-sm)" />
      </button>
    </li>
  );
}

/** The own reason of one creator: empty keeps the common one. */
function PersonalReason({
  alias,
  value,
  readOnly,
  onChange,
}: {
  alias: string;
  value: string;
  readOnly: boolean;
  onChange: (value: string) => void;
}) {
  const id = useId();
  const warningId = useId();
  const invalid = personalProblemOf(value);
  return (
    <div className={PANEL_SECTION_CLASSES}>
      <label htmlFor={id} className={PANEL_LABEL_CLASSES}>
        {t.panel.personalFor(alias)}
      </label>
      <textarea
        id={id}
        rows={3}
        value={value}
        readOnly={readOnly}
        aria-invalid={invalid ? true : undefined}
        aria-describedby={warningId}
        onChange={(event) => onChange(event.currentTarget.value)}
        className={memberTextAreaClasses(invalid)}
      />
      <p id={warningId} className={PANEL_MUTED_CLASSES}>
        {t.panel.personalWarning(alias)}
      </p>
    </div>
  );
}

/** The report, in the place of the form: what left, what did not and why, what is replayable (RG60; CA27). */
function Report({
  report,
  boxRef,
  onBack,
  closure,
  onRetryClosure,
}: {
  report: ReportView;
  boxRef: RefObject<HTMLDivElement | null>;
  onBack: () => void;
  closure: RequestClosure;
  onRetryClosure: (batchId: string) => void;
}) {
  const r = t.report;
  return (
    <div
      ref={boxRef}
      role="status"
      tabIndex={-1}
      data-proposal-report=""
      className={REPORT_FOCUS_CLASSES}
    >
      <h3 className={REPORT_HEADING_CLASSES}>{report.title}</h3>
      {report.sent.length === 0 ? null : (
        <div className={PANEL_SECTION_CLASSES}>
          <p className={PANEL_LABEL_CLASSES}>{r.sent(report.sent.length)}</p>
          <ul className={PANEL_LIST_CLASSES}>
            {report.sent.map((line) => (
              <li key={line.introductionId}>
                {r.reference(line.reference, line.alias)}
              </li>
            ))}
          </ul>
        </div>
      )}
      {report.skipped.length === 0 ? null : (
        <div className={PANEL_SECTION_CLASSES}>
          <p className={PANEL_LABEL_CLASSES}>
            {r.skipped(report.skipped.length)}
          </p>
          <ul className={PANEL_LIST_CLASSES}>
            {report.skipped.map((line, at) => (
              <li key={`${line.alias}-${at}`}>
                <b>{line.alias}</b>
                {r.cause(line.words, line.replayable)}
              </li>
            ))}
          </ul>
        </div>
      )}
      {report.kept === null ? null : (
        <p className={PANEL_MUTED_CLASSES}>{report.kept}</p>
      )}
      {closure.kind === "none" ? null : (
        <div data-proposal-request-closure={closure.kind}>
          {closure.kind === "failed" ? (
            <ErrorNotice>{r.requestFailed}</ErrorNotice>
          ) : (
            <p className={PANEL_MUTED_CLASSES}>
              {closure.kind === "closing" ? r.requestClosing : r.requestClosed}
            </p>
          )}
          {closure.kind === "failed" ? (
            <Button
              variant="secondary"
              onClick={() => onRetryClosure(closure.batchId)}
            >
              {r.requestRetry}
            </Button>
          ) : null}
        </div>
      )}
      {report.sent.length === 0 ? null : (
        <Disclosure variant="fold" summary={r.see(report.sent.length)}>
          <ul className={PANEL_LIST_CLASSES}>
            {report.sent.map((line) => (
              <li key={line.introductionId}>
                <a
                  href={introductionHref(line.introductionId)}
                  aria-label={r.opens(line.reference)}
                  className={PANEL_LINK_CLASSES}
                >
                  {r.reference(line.reference, line.alias)}
                </a>
              </li>
            ))}
          </ul>
        </Disclosure>
      )}
      <div className={PANEL_ACTIONS_CLASSES}>
        <Button onClick={onBack}>{r.back}</Button>
      </div>
    </div>
  );
}
