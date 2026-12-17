"use client";

// The block « Badges » of the record of a member account (docs/mvp/08 RG70, RG73 to RG77; 06 RG55; 15
// RG75; 17b §3.6, §3.13.c; jalons/l2f, commit 18): every badge of the account whatever its state, written
// (a colour never carries a state alone), with its date and, for a badge that stands, the ask for its
// withdrawal. Nothing is withdrawn here: the ask opens a double validation that an administrator other than
// the asker confirms on its own screen (03 PD2, EC-L2F-4). The block shows no figure and no identifier of
// a network (the dossier of the queue holds the exact ones, whose reading is journaled).
// RUK-01, RUK-02 (E06.1-S21, S32, S33; jalons/ruk/modele-archi.md §2, modele-ux.md §2 E06-Q09): « Badges » of the
// mockup in the dense table (C58). « Retirer », in the last column (its head read only, « Action »), opens the panel
// of the withdrawal under the table; « Lancer la vérification » of the head opens the panel of the targets at the
// same place: one panel at a time, « Annuler » gives the focus back. A deleted account offers no gesture (E06-Q10).
// The badges are read by the record (use-account-record.ts), once per opening and again after the ask only.
import {
  VERIFICATION_MEMBER_MESSAGE_MAX_LENGTH,
  VERIFICATION_MEMBER_MESSAGE_MIN_LENGTH,
  type AccountBadgeRow,
  type AccountBadgesResponse,
  type AccountOpeningsResponse,
} from "@influx/contracts/verification";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { messages } from "@/messages/fr";
import { ActionFeedback } from "./ActionFeedback";
import {
  badgeName,
  canRequestWithdrawal,
  dateWords,
  disputeWords,
  hasLiveRequest,
  offersWithdrawal,
  pendingWords,
  reasonWords,
  reasonsFor,
  recapLines,
  revokedForWords,
  sortedBadges,
  stateWords,
  withdrawalOutcome,
  withdrawalRefusal,
} from "./account-badges-view";
import { OpeningPanel } from "./AccountOpeningBlock";
import { requestBadgeRevocation } from "./backoffice-api";
import { ErrorNotice } from "./ErrorNotice";
import { useMe } from "./Shell";
import { Button } from "./ui/Button";
import { DenseTable } from "./ui/DenseTable";
import { Field } from "./ui/Field";
import {
  memberControlClasses,
  memberTextAreaClasses,
} from "./ui/field-classes";
import { useFieldIds } from "./ui/field-ids";
import { InnerPanel } from "./ui/InnerPanel";
import { Notice } from "./ui/Notice";
import { Section } from "./ui/Section";
import { useAction } from "./use-action";
import type { Part } from "./use-account-record";
import { formatDate } from "./view-model";

const t = messages.accountBadges;

const HELP_CLASSES = "text-xs text-text-secondary";
const LINK_CLASSES =
  "font-semibold text-text-primary underline underline-offset-2";

/** The one panel under the table: the targets of a verification, or the withdrawal of one badge. */
export type BadgePanel =
  null | { kind: "launch" } | { kind: "withdraw"; badgeId: string };

function WithdrawalForm({
  accountId,
  badge,
  reasons,
  onCancel,
  onSent,
}: {
  accountId: string;
  badge: AccountBadgeRow;
  reasons: AccountBadgesResponse["reasons"];
  onCancel: () => void;
  onSent: (dualControlRequestId: string) => void;
}) {
  const titleId = useId();
  const ids = { reason: useFieldIds(), message: useFieldIds() };
  const reasonField = useRef<HTMLSelectElement>(null);
  const action = useAction();
  const [reasonCode, setReasonCode] = useState("");
  const [memberMessage, setMemberMessage] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const offered = reasonsFor(reasons, badge.level);
  const chosen = offered.find((reason) => reason.code === reasonCode);

  // the keyboard lands on the first field when the form opens
  useEffect(() => {
    reasonField.current?.focus();
  }, []);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (action.busy) {
      return;
    }
    const outcome = withdrawalOutcome({
      badge,
      reasons,
      reasonCode,
      memberMessage,
    });
    if (!outcome.ok) {
      setFormError(outcome.error);
      return;
    }
    setFormError(null);
    void action.run(
      () => requestBadgeRevocation(accountId, badge.id, outcome.body),
      (data) => onSent(data.dualControlRequestId),
      withdrawalRefusal,
    );
  }

  return (
    <InnerPanel variant="form" data-badge-panel="withdraw">
      <form
        noValidate
        onSubmit={submit}
        aria-labelledby={titleId}
        className="flex flex-col gap-3"
      >
        <h3
          id={titleId}
          className="font-display text-sm font-bold text-text-primary"
        >
          {t.formTitle(badgeName(badge))}
        </h3>
        <p className={HELP_CLASSES}>{t.formLead}</p>
        <Field ids={ids.reason} kind="single" size="bo" label={t.reason}>
          <select
            ref={reasonField}
            id={ids.reason.control}
            value={reasonCode}
            onChange={(event) => setReasonCode(event.target.value)}
            className={memberControlClasses(false)}
          >
            <option value="">{t.reasonPlaceholder}</option>
            {offered.map((reason) => (
              <option key={reason.code} value={reason.code}>
                {reasonWords(reason.code)}
              </option>
            ))}
          </select>
        </Field>
        {chosen === undefined ? null : (
          <>
            {chosen.escalatesToAdmin ? (
              <p className={HELP_CLASSES}>{t.escalated}</p>
            ) : null}
            {chosen.requiresMemberMessage ? (
              <Field
                ids={ids.message}
                kind="single"
                size="bo"
                label={t.memberMessage(
                  VERIFICATION_MEMBER_MESSAGE_MIN_LENGTH,
                  VERIFICATION_MEMBER_MESSAGE_MAX_LENGTH,
                )}
              >
                <textarea
                  id={ids.message.control}
                  maxLength={VERIFICATION_MEMBER_MESSAGE_MAX_LENGTH}
                  value={memberMessage}
                  onChange={(event) => setMemberMessage(event.target.value)}
                  className={memberTextAreaClasses(false)}
                />
              </Field>
            ) : null}
            <p className={HELP_CLASSES}>{t.memberReceives}</p>
            <blockquote
              data-member-sentence
              className="border-l-(length:--border-width-thick) border-border-strong pl-3 text-sm text-text-primary"
            >
              {chosen.message}
            </blockquote>
          </>
        )}
        <p className="text-sm font-semibold text-text-primary">
          {t.recapTitle}
        </p>
        <ul className="list-disc pl-6 text-sm text-text-primary">
          {recapLines(badge).map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
        {formError === null ? null : <ErrorNotice>{formError}</ErrorNotice>}
        <ActionFeedback action={action} />
        <div className="flex flex-wrap gap-3">
          <Button type="submit" busy={action.busy} busyLabel={t.busy}>
            {t.submit}
          </Button>
          <Button type="button" variant="text" onClick={onCancel}>
            {t.cancel}
          </Button>
        </div>
      </form>
    </InnerPanel>
  );
}

function StateCell({ badge }: { badge: AccountBadgeRow }) {
  const me = useMe();
  const pending = pendingWords(badge);
  const revoked = revokedForWords(badge);
  const dispute = disputeWords(badge);
  return (
    <span className="flex flex-col">
      <span className="font-semibold">{stateWords(badge.state)}</span>
      {revoked === null ? null : <span>{revoked}</span>}
      {pending === null ? null : (
        <span>
          {pending}
          {badge.pendingRevocation !== null &&
          me.role === "admin" &&
          hasLiveRequest(badge) ? (
            <>
              {" "}
              <Link
                href={`/double-validation/${badge.pendingRevocation.dualControlRequestId}`}
                className={LINK_CLASSES}
              >
                {t.openRequest}
              </Link>
            </>
          ) : null}
        </span>
      )}
      {dispute === null ? null : <span>{dispute}</span>}
    </span>
  );
}

export function AccountBadgesBlock({
  accountId,
  readOnly,
  load,
  openings,
  panel,
  onPanel,
  onClose,
  onChanged,
  onOpened,
}: {
  accountId: string;
  /** A deleted account: the badges are read, no gesture is offered. */
  readOnly: boolean;
  load: Part<AccountBadgesResponse>;
  /** The targets of « Lancer la vérification », read with the record; null on a deleted account. */
  openings: Part<AccountOpeningsResponse> | null;
  panel: BadgePanel;
  /** A button of the table opens a panel: it is the one the focus goes back to. */
  onPanel: (next: BadgePanel, opener: HTMLElement) => void;
  /** « Annuler »: the panel closes and the focus goes back to its opener; `false` leaves the focus where it is. */
  onClose: (refocus: boolean) => void;
  /** The ask was sent: the record reads the badges again. */
  onChanged: () => void;
  /** A verification was launched: the record reads the targets again. */
  onOpened: () => void;
}) {
  const me = useMe();
  const router = useRouter();
  const [notice, setNotice] = useState<string | null>(null);

  function sent(dualControlRequestId: string) {
    onClose(false);
    // the 2V screens are the administrator's (03 PD2): he goes on to confirm, an agent waits for one
    if (me.role === "admin") {
      router.push(`/double-validation/${dualControlRequestId}`);
      return;
    }
    setNotice(t.sentAgent);
    onChanged();
  }

  const rows = load.kind === "ok" ? sortedBadges(load.data.badges) : [];
  const gestures = !readOnly && offersWithdrawal(rows);
  const picked =
    panel?.kind === "withdraw" && load.kind === "ok"
      ? (rows.find((badge) => badge.id === panel.badgeId) ?? null)
      : null;

  return (
    <Section
      title={t.title}
      variant="bo"
      description={t.lead}
      data-record-section="badges"
    >
      {notice === null ? null : <Notice tone="success">{notice}</Notice>}
      <DenseTable
        caption={t.tableLabel}
        framed
        columns={[
          { id: "badge", label: t.columns.badge },
          { id: "state", label: t.columns.state },
          { id: "granted", label: t.columns.granted },
          { id: "date", label: t.columns.date },
          ...(gestures
            ? [{ id: "action", label: t.columns.action, labelHidden: true }]
            : []),
        ]}
        rows={rows.map((badge) => ({
          id: badge.id,
          attributes: { "data-badge-row": badge.state },
          cells: [
            badgeName(badge),
            <StateCell key="state" badge={badge} />,
            <span key="granted" className="tabular-nums">
              {formatDate(badge.grantedAt)}
            </span>,
            dateWords(badge),
            ...(gestures
              ? [
                  canRequestWithdrawal(badge) ? (
                    <Button
                      key="action"
                      type="button"
                      variant="text"
                      aria-label={t.requestWithdrawalOf(badgeName(badge))}
                      aria-expanded={picked?.id === badge.id}
                      onClick={(event) => {
                        setNotice(null);
                        onPanel(
                          { kind: "withdraw", badgeId: badge.id },
                          event.currentTarget,
                        );
                      }}
                    >
                      {t.requestWithdrawal}
                    </Button>
                  ) : (
                    messages.common.none
                  ),
                ]
              : []),
          ],
        }))}
        state={
          load.kind === "loading"
            ? "loading"
            : load.kind === "error"
              ? "error"
              : rows.length === 0
                ? "empty"
                : "ready"
        }
        message={
          load.kind === "error" ? (
            <ErrorNotice>{t.error}</ErrorNotice>
          ) : (
            <p className="text-sm text-text-secondary">{t.empty}</p>
          )
        }
      />
      {panel?.kind === "launch" && openings !== null && !readOnly ? (
        <OpeningPanel
          accountId={accountId}
          openings={openings}
          onClose={() => onClose(true)}
          onOpened={onOpened}
        />
      ) : null}
      {picked === null || load.kind !== "ok" || readOnly ? null : (
        <WithdrawalForm
          key={picked.id}
          accountId={accountId}
          badge={picked}
          reasons={load.data.reasons}
          onCancel={() => onClose(true)}
          onSent={sent}
        />
      )}
    </Section>
  );
}
