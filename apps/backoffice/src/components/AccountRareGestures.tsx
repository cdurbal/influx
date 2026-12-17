"use client";

// « Gestes rares » of the record of a member account (E06.1-S28 to S31; proto-bo-fiche-compte.html; 15 RG44, §G;
// 05 RG108, RG93; jalons/ruk/modele-archi.md §2): the forms of the record moved as they were from AccountScreen.tsx
// (RUK-01), each with its reason, its R and its dual control; RUK-02 folds them. The admin's actions (role change,
// "mes données" execution) are REQUESTED here and confirmed on the distinct screen of the dual control (03 PD2); the
// lift of a Brevo suppression asks for R.
import type { AccountDetailResponse } from "@influx/contracts/backoffice-accounts";
import {
  CORRECTION_REASONS,
  ROLE_CHANGE_REASONS,
  SUPPRESSION_LIFT_REASONS,
} from "@influx/contracts/backoffice-actions";
import { UI_LOCALES } from "@influx/contracts/auth";
import { DECLARED_STATUSES } from "@influx/contracts/signup";
import { useRouter } from "next/navigation";
import { useId, useMemo, useState, type FormEvent } from "react";
import { messages } from "@/messages/fr";
import { HELP_CLASSES, inputClasses } from "./auth-classes";
import { ActionFeedback, AdminOnlyNotice } from "./ActionFeedback";
import {
  correctionNotice,
  correctionOutcome,
  LEGAL_NAME_MAX,
  NOTE_MAX,
  roleChangeOutcome,
  suppressionCanSubmit,
  suppressionOutcome,
  suppressionRefusal,
} from "./account-record-forms";
import {
  correctAccount,
  liftSuppression,
  requestDualControl,
} from "./backoffice-api";
import {
  FIELD_CLASSES,
  ROW_GROUP_CLASSES,
  SECTION_CLASSES,
  SECTION_TITLE,
  SELECT_CLASSES,
  SMALL_LABEL_CLASSES,
  SMALL_PRIMARY_CLASSES,
  SMALL_SECONDARY_CLASSES,
  SUCCESS_CLASSES,
  TEXTAREA_CLASSES,
} from "./bo-classes";
import { ErrorNotice } from "./ErrorNotice";
import { useMe } from "./Shell";
import { useAction } from "./use-action";
import { countryOptions, formatDate, formatDateTime } from "./view-model";

type Detail = AccountDetailResponse;

const t = messages.account;

function CorrectionForm({
  detail,
  onCorrected,
}: {
  detail: Detail;
  onCorrected: () => void;
}) {
  const ids = {
    status: useId(),
    country: useId(),
    language: useId(),
    reason: useId(),
    note: useId(),
  };
  const action = useAction();
  const countries = useMemo(() => countryOptions(), []);
  const [declaredStatus, setDeclaredStatus] = useState("");
  const [country, setCountry] = useState("");
  const [language, setLanguage] = useState("");
  const [reason, setReason] = useState("");
  const [note, setNote] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setNotice(null);
    const outcome = correctionOutcome({
      declaredStatus,
      country,
      language,
      reason,
      note,
    });
    if (!outcome.ok) {
      setFormError(outcome.error);
      return;
    }
    setFormError(null);
    void action.run(
      () => correctAccount(detail.account.id, outcome.body),
      (data) => {
        setNotice(correctionNotice(data.changed));
        if (data.changed) {
          onCorrected();
        }
      },
    );
  }

  return (
    <form
      noValidate
      onSubmit={submit}
      aria-labelledby="correct-title"
      className={SECTION_CLASSES}
    >
      <h2 id="correct-title" className={SECTION_TITLE}>
        {t.corrections}
      </h2>
      <p className={HELP_CLASSES}>{t.correctionsLead}</p>
      <div className={ROW_GROUP_CLASSES}>
        <div className={FIELD_CLASSES}>
          <label htmlFor={ids.status} className={SMALL_LABEL_CLASSES}>
            {t.declaredStatus}
          </label>
          <select
            id={ids.status}
            value={declaredStatus}
            onChange={(event) => setDeclaredStatus(event.target.value)}
            className={SELECT_CLASSES}
          >
            <option value="">{t.unchanged}</option>
            {DECLARED_STATUSES.map((value) => (
              <option key={value} value={value}>
                {messages.declaredStatus[value]}
              </option>
            ))}
          </select>
        </div>
        <div className={FIELD_CLASSES}>
          <label htmlFor={ids.country} className={SMALL_LABEL_CLASSES}>
            {t.country}
          </label>
          <select
            id={ids.country}
            value={country}
            onChange={(event) => setCountry(event.target.value)}
            className={SELECT_CLASSES}
          >
            <option value="">{t.unchanged}</option>
            {countries.map((option) => (
              <option key={option.code} value={option.code}>
                {option.name}
              </option>
            ))}
          </select>
        </div>
        <div className={FIELD_CLASSES}>
          <label htmlFor={ids.language} className={SMALL_LABEL_CLASSES}>
            {t.language}
          </label>
          <select
            id={ids.language}
            value={language}
            onChange={(event) => setLanguage(event.target.value)}
            className={SELECT_CLASSES}
          >
            <option value="">{t.unchanged}</option>
            {UI_LOCALES.map((value) => (
              <option key={value} value={value}>
                {messages.languages[value]}
              </option>
            ))}
          </select>
        </div>
        <div className={FIELD_CLASSES}>
          <label htmlFor={ids.reason} className={SMALL_LABEL_CLASSES}>
            {messages.common.reason}
          </label>
          <select
            id={ids.reason}
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            className={SELECT_CLASSES}
          >
            <option value="">{messages.common.reasonPlaceholder}</option>
            {CORRECTION_REASONS.map((code) => (
              <option key={code} value={code}>
                {t.correctionsReasons[code]}
              </option>
            ))}
          </select>
        </div>
      </div>
      <div className={FIELD_CLASSES}>
        <label htmlFor={ids.note} className={SMALL_LABEL_CLASSES}>
          {messages.common.note}
        </label>
        <textarea
          id={ids.note}
          maxLength={NOTE_MAX}
          value={note}
          onChange={(event) => setNote(event.target.value)}
          className={TEXTAREA_CLASSES}
        />
      </div>
      {formError === null ? null : <ErrorNotice>{formError}</ErrorNotice>}
      <ActionFeedback action={action} />
      {notice === null ? null : (
        <p role="status" className={SUCCESS_CLASSES}>
          {notice}
        </p>
      )}
      <button
        type="submit"
        aria-disabled={action.busy || undefined}
        className={`${SMALL_PRIMARY_CLASSES} self-start`}
      >
        {action.busy ? messages.common.busy : messages.common.send}
      </button>
    </form>
  );
}

function RoleChangeForm({ detail }: { detail: Detail }) {
  const router = useRouter();
  const ids = { legalName: useId(), reason: useId() };
  const action = useAction();
  const [legalName, setLegalName] = useState("");
  const [reason, setReason] = useState("");
  const [formError, setFormError] = useState<string | null>(null);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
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
    <form
      noValidate
      onSubmit={submit}
      aria-labelledby="role-title"
      className={SECTION_CLASSES}
    >
      <h2 id="role-title" className={SECTION_TITLE}>
        {t.roleChange}
      </h2>
      <p className={HELP_CLASSES}>{t.roleChangeLead}</p>
      <div className={ROW_GROUP_CLASSES}>
        <div className={FIELD_CLASSES}>
          <label htmlFor={ids.legalName} className={SMALL_LABEL_CLASSES}>
            {t.legalName}
          </label>
          <input
            id={ids.legalName}
            type="text"
            maxLength={LEGAL_NAME_MAX}
            value={legalName}
            onChange={(event) => setLegalName(event.target.value)}
            className={inputClasses(false)}
          />
        </div>
        <div className={FIELD_CLASSES}>
          <label htmlFor={ids.reason} className={SMALL_LABEL_CLASSES}>
            {messages.common.reason}
          </label>
          <select
            id={ids.reason}
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            className={SELECT_CLASSES}
          >
            <option value="">{messages.common.reasonPlaceholder}</option>
            {ROLE_CHANGE_REASONS.map((code) => (
              <option key={code} value={code}>
                {t.roleChangeReasons[code]}
              </option>
            ))}
          </select>
        </div>
      </div>
      {formError === null ? null : <ErrorNotice>{formError}</ErrorNotice>}
      <ActionFeedback action={action} />
      <button
        type="submit"
        aria-disabled={action.busy || undefined}
        className={`${SMALL_PRIMARY_CLASSES} self-start`}
      >
        {t.requestDualControl}
      </button>
    </form>
  );
}

function SuppressionForm({ detail }: { detail: Detail }) {
  const ids = { reason: useId() };
  const action = useAction();
  const [reason, setReason] = useState("");
  const [notice, setNotice] = useState<string | null>(null);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const outcome = suppressionOutcome(reason);
    if (!outcome.ok) {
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
      aria-labelledby="suppression-title"
      className={SECTION_CLASSES}
    >
      <h2 id="suppression-title" className={SECTION_TITLE}>
        {t.suppression}
      </h2>
      <p className={HELP_CLASSES}>{t.suppressionLead}</p>
      <div className={FIELD_CLASSES}>
        <label htmlFor={ids.reason} className={SMALL_LABEL_CLASSES}>
          {messages.common.reason}
        </label>
        <select
          id={ids.reason}
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          className={`${SELECT_CLASSES} self-start`}
        >
          <option value="">{messages.common.reasonPlaceholder}</option>
          {SUPPRESSION_LIFT_REASONS.map((code) => (
            <option key={code} value={code}>
              {t.suppressionReasons[code]}
            </option>
          ))}
        </select>
      </div>
      <ActionFeedback action={action} />
      {notice === null ? null : (
        <p role="status" className={SUCCESS_CLASSES}>
          {notice}
        </p>
      )}
      <button
        type="submit"
        aria-disabled={
          !suppressionCanSubmit(reason) || action.busy || undefined
        }
        className={`${SMALL_PRIMARY_CLASSES} self-start`}
      >
        {t.suppressionSubmit}
      </button>
    </form>
  );
}

function DataRequests({ detail }: { detail: Detail }) {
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

  return (
    <section aria-labelledby="data-title" className={SECTION_CLASSES}>
      <h2 id="data-title" className={SECTION_TITLE}>
        {t.dataRequests}
      </h2>
      {detail.dataRequests.length === 0 ? (
        <p className={HELP_CLASSES}>{t.noDataRequest}</p>
      ) : (
        <ul className="flex flex-col gap-3 text-sm">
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
                <button
                  type="button"
                  onClick={() => approve(request)}
                  aria-disabled={action.busy || undefined}
                  className={`${SMALL_SECONDARY_CLASSES} self-start`}
                >
                  {t.dataRequestApprove}
                </button>
              ) : (
                <span className={HELP_CLASSES}>{t.dataRequestAgent}</span>
              )}
            </li>
          ))}
        </ul>
      )}
      <p className={HELP_CLASSES}>{t.dataRequestClosing}</p>
      <ActionFeedback action={action} />
    </section>
  );
}

/** The rare gestures, in the order of the record before RUK; a deleted account keeps its open data request only. */
export function AccountRareGestures({
  detail,
  onCorrected,
}: {
  detail: Detail;
  onCorrected: () => void;
}) {
  const me = useMe();
  const { account } = detail;
  if (account.status === "deleted") {
    return detail.dataRequests.some(
      (request) => request.status !== "closed",
    ) ? (
      <DataRequests detail={detail} />
    ) : null;
  }
  return (
    <>
      <CorrectionForm detail={detail} onCorrected={onCorrected} />
      <DataRequests detail={detail} />
      {me.role === "admin" ? (
        <>
          {account.role === "creator" && account.status === "active" ? (
            <RoleChangeForm detail={detail} />
          ) : null}
          <SuppressionForm detail={detail} />
        </>
      ) : (
        <AdminOnlyNotice />
      )}
    </>
  );
}
