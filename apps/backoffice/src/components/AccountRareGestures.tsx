"use client";

// « Gestes rares » of the record of a member account (E06.1-S28 to S31, E06.2-S12; proto-bo-fiche-compte.html, states
// `marque` and `corriger`; 15 RG44, §G; 05 RG108, RG93; jalons/ruk/modele-po.md E06-Q07, E06-Q08, modele-archi.md §2):
// folds of 44 px under a hairline, closed at rest. « Corriger statut, pays ou langue » opens on the values of the
// account and sends only what changed, with its reason; « Données personnelles » holds the requests « mes données »
// and the lift of a Brevo suppression; « Changer le rôle : créateur vers marque » asks for the dual control. The
// administrator's actions (role change, "mes données" execution) are REQUESTED here and confirmed on the distinct
// screen of the dual control (03 PD2); the lift of a Brevo suppression asks for R. An agent reads the requests and
// sees a gesture of an administrator as reserved, never offered. What is typed survives an error and a closed fold
// (15 RG116): the folds are native `details`, their content stays mounted. Rules: account-record-forms.ts.
import type { AccountDetailResponse } from "@influx/contracts/backoffice-accounts";
import {
  CORRECTION_REASONS,
  ROLE_CHANGE_REASONS,
  SUPPRESSION_LIFT_REASONS,
} from "@influx/contracts/backoffice-actions";
import { UI_LOCALES } from "@influx/contracts/auth";
import { DECLARED_STATUSES } from "@influx/contracts/signup";
import { useRouter } from "next/navigation";
import { useId, useMemo, useRef, useState, type FormEvent } from "react";
import { messages } from "@/messages/fr";
import { ActionFeedback } from "./ActionFeedback";
import {
  correctionDraftOf,
  correctionNotice,
  correctionOutcome,
  LEGAL_NAME_MAX,
  NOTE_MAX,
  roleChangeOutcome,
  suppressionCanSubmit,
  suppressionOutcome,
  suppressionRefusal,
  type CorrectionFields,
} from "./account-record-forms";
import {
  correctAccount,
  liftSuppression,
  requestDualControl,
} from "./backoffice-api";
import { ErrorNotice } from "./ErrorNotice";
import { useMe } from "./Shell";
import { Button } from "./ui/Button";
import { Disclosure } from "./ui/Disclosure";
import { Field } from "./ui/Field";
import {
  memberControlClasses,
  memberTextAreaClasses,
} from "./ui/field-classes";
import { useFieldIds } from "./ui/field-ids";
import { Notice } from "./ui/Notice";
import { useAction } from "./use-action";
import { countryOptions, formatDate, formatDateTime } from "./view-model";

type Detail = AccountDetailResponse;

const t = messages.account;

/** The pile of folds: a hairline above, one under each fold (`.rare`, `.rare details`). */
const PILE_CLASSES =
  "flex flex-col border-t-(length:--border-width-thin) border-border-subtle";
const FOLD_CLASSES =
  "border-b-(length:--border-width-thin) border-border-subtle";
const OVERLINE_CLASSES =
  "font-display text-xs font-bold uppercase tracking-overline text-text-tertiary";
/** `.xs.c2`: the help of a gesture; `.xs`: a sentence of fact. */
const HELP_CLASSES = "text-xs text-text-secondary";
const FACT_CLASSES = "text-xs text-text-primary";
const SUBTITLE_CLASSES = "font-display text-xs font-semibold text-text-primary";

function CorrectionFold({
  detail,
  onCorrected,
}: {
  detail: Detail;
  onCorrected: () => void;
}) {
  const { account } = detail;
  const current = {
    declaredStatus: account.declaredStatus,
    country: account.countryCode,
    language: account.preferredLanguage,
  };
  const ids = {
    status: useFieldIds(),
    country: useFieldIds(),
    language: useFieldIds(),
    reason: useFieldIds(),
    note: useFieldIds(),
  };
  const problemId = useId();
  const reasonField = useRef<HTMLSelectElement>(null);
  const action = useAction();
  const countries = useMemo(() => countryOptions(), []);
  const [fields, setFields] = useState<CorrectionFields>(() =>
    correctionDraftOf(current),
  );
  const [problem, setProblem] = useState<{
    field: "values" | "reason";
    text: string;
  } | null>(null);
  const [done, setDone] = useState<{
    text: string;
    tone: "success" | "info";
  } | null>(null);

  function set(patch: Partial<CorrectionFields>) {
    setFields({ ...fields, ...patch });
    setDone(null);
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (action.busy) {
      return;
    }
    const outcome = correctionOutcome(current, fields);
    if (!outcome.ok) {
      setProblem({ field: outcome.field, text: outcome.error });
      if (outcome.field === "reason") {
        reasonField.current?.focus();
      }
      return;
    }
    setProblem(null);
    void action.run(
      () => correctAccount(account.id, outcome.body),
      (data) => {
        setDone({
          text: correctionNotice(data.changed),
          tone: data.changed ? "success" : "info",
        });
        if (data.changed) {
          onCorrected();
        }
      },
    );
  }

  const reasonInvalid = problem?.field === "reason";
  return (
    <Disclosure
      variant="rare"
      summary={t.correction}
      forceOpen={problem !== null || action.error !== null}
      className={FOLD_CLASSES}
      data-rare-gesture="correction"
    >
      <form
        noValidate
        onSubmit={submit}
        aria-label={t.correction}
        className="flex flex-col gap-3"
      >
        <p className={HELP_CLASSES}>{t.correctionsLead}</p>
        <Field
          ids={ids.status}
          kind="single"
          size="bo"
          label={t.declaredStatus}
        >
          <select
            id={ids.status.control}
            value={fields.declaredStatus}
            onChange={(event) => set({ declaredStatus: event.target.value })}
            className={memberControlClasses(false)}
          >
            {DECLARED_STATUSES.map((value) => (
              <option key={value} value={value}>
                {messages.declaredStatus[value]}
              </option>
            ))}
          </select>
        </Field>
        <Field ids={ids.country} kind="single" size="bo" label={t.country}>
          <select
            id={ids.country.control}
            value={fields.country}
            onChange={(event) => set({ country: event.target.value })}
            className={memberControlClasses(false)}
          >
            {countries.map((option) => (
              <option key={option.code} value={option.code}>
                {option.name}
              </option>
            ))}
          </select>
        </Field>
        <Field
          ids={ids.language}
          kind="single"
          size="bo"
          label={t.languageOfAccount}
        >
          <select
            id={ids.language.control}
            value={fields.language}
            onChange={(event) => set({ language: event.target.value })}
            className={memberControlClasses(false)}
          >
            {UI_LOCALES.map((value) => (
              <option key={value} value={value}>
                {messages.languages[value]}
              </option>
            ))}
          </select>
        </Field>
        <Field
          ids={ids.reason}
          kind="single"
          size="bo"
          label={messages.common.reason}
        >
          <select
            ref={reasonField}
            id={ids.reason.control}
            value={fields.reason}
            aria-invalid={reasonInvalid || undefined}
            aria-describedby={reasonInvalid ? problemId : undefined}
            onChange={(event) => set({ reason: event.target.value })}
            className={memberControlClasses(reasonInvalid)}
          >
            <option value="">{messages.common.reasonPlaceholder}</option>
            {CORRECTION_REASONS.map((code) => (
              <option key={code} value={code}>
                {t.correctionsReasons[code]}
              </option>
            ))}
          </select>
        </Field>
        <Field ids={ids.note} kind="single" size="bo" label={t.commentOptional}>
          <textarea
            id={ids.note.control}
            rows={2}
            maxLength={NOTE_MAX}
            value={fields.note}
            onChange={(event) => set({ note: event.target.value })}
            className={memberTextAreaClasses(false)}
          />
        </Field>
        {problem === null ? null : (
          <ErrorNotice id={problemId}>{problem.text}</ErrorNotice>
        )}
        <ActionFeedback action={action} />
        {done === null ? (
          <div className="flex flex-wrap gap-3">
            <Button
              type="submit"
              variant="secondary"
              busy={action.busy}
              busyLabel={messages.common.busy}
            >
              {t.correctionSubmit}
            </Button>
          </div>
        ) : (
          <Notice tone={done.tone}>{done.text}</Notice>
        )}
      </form>
    </Disclosure>
  );
}

function DataRequestLines({ detail }: { detail: Detail }) {
  const me = useMe();
  const router = useRouter();
  const action = useAction();

  function approve(request: Detail["dataRequests"][number]) {
    void action.run(
      () =>
        requestDualControl({
          code: "privacy.approve_data_request",
          requestId: request.id,
          requestType: request.type,
          reasonCode: "request_instructed",
        }),
      (view) => router.push(`/double-validation/${view.id}`),
    );
  }

  if (detail.dataRequests.length === 0) {
    return (
      <>
        <p className={FACT_CLASSES}>{t.noDataRequestLine}</p>
        <p className={HELP_CLASSES}>{t.dataRequestClosing}</p>
      </>
    );
  }
  return (
    <div className="flex flex-col gap-2" data-data-requests="">
      <p className={SUBTITLE_CLASSES}>{t.dataRequests}</p>
      <ul className="flex flex-col gap-3 text-xs text-text-primary">
        {detail.dataRequests.map((request) => (
          <li key={request.id} className="flex flex-col gap-1">
            <span>
              {t.dataRequestLine(
                t.dataRequestType[request.type],
                formatDate(request.receivedAt),
                formatDate(request.dueAt),
                request.outcome === null
                  ? t.dataRequestStatus[request.status]
                  : t.dataRequestOutcome[request.outcome],
              )}
            </span>
            {request.execution === null ? null : request.execution
                .authorisedBy === "member_fresh_code" ? (
              <span>
                {t.dataRequestMemberErasure(
                  formatDateTime(request.execution.approvedAt),
                  request.execution.executedAt === null
                    ? null
                    : formatDateTime(request.execution.executedAt),
                  messages.syncState[detail.account.sync.brevo.state],
                  messages.syncState[detail.account.sync.apollo.state],
                  request.completedAt === null
                    ? null
                    : formatDateTime(request.completedAt),
                )}
              </span>
            ) : request.execution.executedAt === null ? (
              <span>
                {t.dataRequestApproved(
                  formatDateTime(request.execution.approvedAt),
                )}
              </span>
            ) : (
              <span>
                {t.dataRequestExecuted(
                  formatDateTime(request.execution.executedAt),
                )}
              </span>
            )}
            {request.export === null ? null : (
              <span>
                {t.dataRequestExport(
                  formatDateTime(request.export.expiresAt),
                  request.export.downloads,
                )}
              </span>
            )}
            {request.status === "closed" ||
            request.execution !== null ? null : me.role === "admin" ? (
              <Button
                variant="secondary"
                className="self-start"
                busy={action.busy}
                onClick={() => approve(request)}
              >
                {t.dataRequestApprove}
              </Button>
            ) : (
              <span className="text-text-secondary">{t.dataRequestAgent}</span>
            )}
          </li>
        ))}
      </ul>
      <p className={HELP_CLASSES}>{t.dataRequestClosing}</p>
      <ActionFeedback action={action} />
    </div>
  );
}

/** The lift of a Brevo suppression, an administrator's gesture with R (05 RG93); reserved for an agent. */
function SuppressionLift({ detail }: { detail: Detail }) {
  const me = useMe();
  const titleId = useId();
  const ids = useFieldIds();
  const action = useAction();
  const [reason, setReason] = useState("");
  const [notice, setNotice] = useState<string | null>(null);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const outcome = suppressionOutcome(reason);
    if (!outcome.ok || action.busy) {
      return;
    }
    setNotice(null);
    void action.run(
      () => liftSuppression(detail.account.id, outcome.body),
      (data) => setNotice(t.suppressionDone(data.resyncQueued)),
      suppressionRefusal,
    );
  }

  return (
    <form
      noValidate
      onSubmit={submit}
      aria-labelledby={titleId}
      className="flex flex-col gap-3"
    >
      <h3 id={titleId} className={SUBTITLE_CLASSES}>
        {t.suppression}
      </h3>
      <p className={HELP_CLASSES}>{t.suppressionLead}</p>
      {me.role === "admin" ? (
        <>
          <Field
            ids={ids}
            kind="single"
            size="bo"
            label={messages.common.reason}
          >
            <select
              id={ids.control}
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              className={memberControlClasses(false)}
            >
              <option value="">{messages.common.reasonPlaceholder}</option>
              {SUPPRESSION_LIFT_REASONS.map((code) => (
                <option key={code} value={code}>
                  {t.suppressionReasons[code]}
                </option>
              ))}
            </select>
          </Field>
          <ActionFeedback action={action} />
          {notice === null ? null : <Notice tone="success">{notice}</Notice>}
          <Button
            type="submit"
            variant="secondary"
            className="self-start"
            busy={action.busy}
            aria-disabled={!suppressionCanSubmit(reason) || undefined}
          >
            {t.suppressionSubmit}
          </Button>
        </>
      ) : (
        <Button
          type="button"
          variant="secondary"
          className="self-start"
          aria-disabled="true"
        >
          {t.adminReserved}
        </Button>
      )}
    </form>
  );
}

function PersonalDataFold({
  detail,
  deleted,
}: {
  detail: Detail;
  deleted: boolean;
}) {
  return (
    <Disclosure
      variant="rare"
      summary={t.personalData}
      className={FOLD_CLASSES}
      data-rare-gesture="personal-data"
    >
      <DataRequestLines detail={detail} />
      {deleted ? null : <SuppressionLift detail={detail} />}
    </Disclosure>
  );
}

function RoleChangeFold({ detail }: { detail: Detail }) {
  const me = useMe();
  const router = useRouter();
  const ids = { legalName: useFieldIds(), reason: useFieldIds() };
  const action = useAction();
  const [legalName, setLegalName] = useState("");
  const [reason, setReason] = useState("");
  const [formError, setFormError] = useState<string | null>(null);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (action.busy) {
      return;
    }
    const outcome = roleChangeOutcome(detail.account.id, { legalName, reason });
    if (!outcome.ok) {
      setFormError(outcome.error);
      return;
    }
    setFormError(null);
    void action.run(
      () => requestDualControl(outcome.body),
      (view) => router.push(`/double-validation/${view.id}`),
    );
  }

  return (
    <Disclosure
      variant="rare"
      summary={t.roleChange}
      forceOpen={formError !== null || action.error !== null}
      className={FOLD_CLASSES}
      data-rare-gesture="role"
    >
      <p className={HELP_CLASSES}>{t.roleChangeLead}</p>
      {me.role === "admin" ? (
        <form
          noValidate
          onSubmit={submit}
          aria-label={t.roleChange}
          className="flex flex-col gap-3"
        >
          <Field
            ids={ids.legalName}
            kind="single"
            size="bo"
            label={t.legalName}
          >
            <input
              id={ids.legalName.control}
              type="text"
              maxLength={LEGAL_NAME_MAX}
              value={legalName}
              onChange={(event) => setLegalName(event.target.value)}
              className={memberControlClasses(false)}
            />
          </Field>
          <Field
            ids={ids.reason}
            kind="single"
            size="bo"
            label={messages.common.reason}
          >
            <select
              id={ids.reason.control}
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              className={memberControlClasses(false)}
            >
              <option value="">{messages.common.reasonPlaceholder}</option>
              {ROLE_CHANGE_REASONS.map((code) => (
                <option key={code} value={code}>
                  {t.roleChangeReasons[code]}
                </option>
              ))}
            </select>
          </Field>
          {formError === null ? null : <ErrorNotice>{formError}</ErrorNotice>}
          <ActionFeedback action={action} />
          <Button
            type="submit"
            variant="secondary"
            className="self-start"
            busy={action.busy}
          >
            {t.requestDualControl}
          </Button>
        </form>
      ) : (
        <Button
          type="button"
          variant="secondary"
          className="self-start"
          aria-disabled="true"
        >
          {t.adminReserved}
        </Button>
      )}
    </Disclosure>
  );
}

/**
 * The rare gestures, folded (E06-Q16: the last group of the column). A deleted account keeps the fold « Données
 * personnelles » while a request is not closed, and nothing else (E06-Q10); the role change is offered for an active
 * creator only.
 */
export function AccountRareGestures({
  detail,
  onCorrected,
}: {
  detail: Detail;
  onCorrected: () => void;
}) {
  const { account } = detail;
  const deleted = account.status === "deleted";
  if (
    deleted &&
    !detail.dataRequests.some((request) => request.status !== "closed")
  ) {
    return null;
  }
  return (
    <div className="flex flex-col gap-3" data-record-group="rare">
      <p className={OVERLINE_CLASSES}>{messages.accountRecord.rare}</p>
      <div className={PILE_CLASSES}>
        {deleted ? null : (
          <CorrectionFold detail={detail} onCorrected={onCorrected} />
        )}
        <PersonalDataFold detail={detail} deleted={deleted} />
        {!deleted &&
        account.role === "creator" &&
        account.status === "active" ? (
          <RoleChangeFold detail={detail} />
        ) : null}
      </div>
    </div>
  );
}
