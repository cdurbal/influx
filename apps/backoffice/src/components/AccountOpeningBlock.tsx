"use client";

// « Lancer la vérification » on the record of a member account (docs/mvp/06 RG51; 15 RG36; 17b §3.6; jalons/l2f,
// commit 20; D83 A; RUK-02: E06.1-S07, S32, jalons/ruk/modele-ux.md §2 E06-Q09): an agent who knows a member opens
// the verification himself, by line of network for a creator or for the brand. The button of the head opens this
// panel under the table of the badges, the keyboard on the first target; it holds what the block held: the targets,
// the request already open, and the form of one target. The same request, the same queue 4, the same decisions as
// a member's: the form names the reason of the closed list, an internal comment, and, for a brand that holds no
// internal block, its three fields; it says what the member will receive before anything leaves. « Audience
// vérifiée » is never offered (the rows of the database hold the two other levels only). Nothing is decided here and
// no badge is granted: the request waits for a constat. The comment is never echoed. The targets are read by the
// record (use-account-record.ts), once per opening and again after a launch only.
import {
  VERIFICATION_INTERNAL_COMMENT_MAX_LENGTH,
  type AccountOpeningsResponse,
} from "@influx/contracts/verification";
import Link from "next/link";
import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { messages } from "@/messages/fr";
import {
  asksInternalDetails,
  COUNTRY_OPTIONS,
  EMPTY_OPENING_DRAFT,
  isBlockedBrand,
  openedNotice,
  OPENING_REASONS,
  openingOutcome,
  openingRefusal,
  queueAddressOf,
  reasonWords,
  recapLines,
  requestWords,
  sortedTargets,
  targetName,
  type OpeningDraft,
  type OpeningField,
  type OpeningTarget,
} from "./account-opening-view";
import { ActionFeedback } from "./ActionFeedback";
import { openVerificationForMember } from "./backoffice-api";
import { ErrorNotice } from "./ErrorNotice";
import { Button } from "./ui/Button";
import { DenseTable } from "./ui/DenseTable";
import { Field } from "./ui/Field";
import {
  memberControlClasses,
  memberTextAreaClasses,
} from "./ui/field-classes";
import { useFieldIds } from "./ui/field-ids";
import { CARD_TITLE } from "./ui/heading-classes";
import { InnerPanel } from "./ui/InnerPanel";
import { Notice } from "./ui/Notice";
import { useAction } from "./use-action";
import type { Part } from "./use-account-record";

const t = messages.accountOpening;

const HELP_CLASSES = "text-xs text-text-secondary";
const LINK_CLASSES =
  "font-semibold text-text-primary underline underline-offset-2";
const SUBTITLE_CLASSES = "font-display text-sm font-bold text-text-primary";

type Done = { text: string; href: string };

function keyOf(row: OpeningTarget): string {
  return row.socialAccountId ?? row.level;
}

function OpeningForm({
  accountId,
  target,
  onCancel,
  onOpened,
}: {
  accountId: string;
  target: OpeningTarget;
  onCancel: () => void;
  onOpened: (done: Done) => void;
}) {
  const titleId = useId();
  const ids = {
    reason: useFieldIds(),
    comment: useFieldIds(),
    legalName: useFieldIds(),
    country: useFieldIds(),
    number: useFieldIds(),
  };
  const fieldIds: Record<OpeningField, string> = {
    reason: ids.reason.control,
    comment: ids.comment.control,
    legalName: ids.legalName.control,
    country: ids.country.control,
    number: ids.number.control,
  };
  const reasonField = useRef<HTMLSelectElement>(null);
  const action = useAction();
  const [draft, setDraft] = useState<OpeningDraft>(EMPTY_OPENING_DRAFT);
  const [problem, setProblem] = useState<{
    field: OpeningField;
    text: string;
  } | null>(null);
  const details = asksInternalDetails(target);

  // the keyboard lands on the first field when the form opens
  useEffect(() => {
    reasonField.current?.focus();
  }, []);

  function set(patch: Partial<OpeningDraft>) {
    setDraft({ ...draft, ...patch });
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (action.busy) {
      return;
    }
    const outcome = openingOutcome(target, draft);
    if (!outcome.ok) {
      setProblem({ field: outcome.field, text: outcome.error });
      document.getElementById(fieldIds[outcome.field])?.focus();
      return;
    }
    setProblem(null);
    void action.run(
      () => openVerificationForMember(accountId, outcome.body),
      (data) =>
        onOpened({
          text: openedNotice(target, data.created),
          href: queueAddressOf(target, data.requestId),
        }),
      openingRefusal,
    );
  }

  const mine = (field: OpeningField) =>
    problem?.field === field ? problem.text : null;
  const invalid = (field: OpeningField) => mine(field) !== null;

  return (
    <form
      noValidate
      onSubmit={submit}
      aria-labelledby={titleId}
      className="flex flex-col gap-3"
    >
      <h3 id={titleId} className={SUBTITLE_CLASSES}>
        {t.formTitle(targetName(target))}
      </h3>
      <p className={HELP_CLASSES}>{t.formLead}</p>
      <Field ids={ids.reason} kind="single" size="bo" label={t.reason}>
        <select
          ref={reasonField}
          id={ids.reason.control}
          value={draft.reasonCode}
          aria-invalid={invalid("reason") || undefined}
          onChange={(event) => set({ reasonCode: event.target.value })}
          className={memberControlClasses(invalid("reason"))}
        >
          <option value="">{t.reasonPlaceholder}</option>
          {OPENING_REASONS.map((code) => (
            <option key={code} value={code}>
              {reasonWords(code)}
            </option>
          ))}
        </select>
      </Field>
      {mine("reason") === null ? null : (
        <ErrorNotice>{mine("reason")}</ErrorNotice>
      )}
      <Field
        ids={ids.comment}
        kind="single"
        size="bo"
        label={draft.reasonCode === "other" ? t.commentRequired : t.comment}
        help={t.commentHelp}
      >
        <textarea
          id={ids.comment.control}
          rows={2}
          value={draft.comment}
          maxLength={VERIFICATION_INTERNAL_COMMENT_MAX_LENGTH + 200}
          aria-invalid={invalid("comment") || undefined}
          aria-describedby={ids.comment.help}
          onChange={(event) => set({ comment: event.target.value })}
          className={memberTextAreaClasses(invalid("comment"))}
        />
      </Field>
      {mine("comment") === null ? null : (
        <ErrorNotice>{mine("comment")}</ErrorNotice>
      )}
      {target.brand === null ? null : details ? (
        <fieldset className="flex flex-col gap-3">
          <legend className="mb-1 text-sm font-semibold text-text-primary">
            {t.detailsTitle}
          </legend>
          <p className={HELP_CLASSES}>{t.detailsLead}</p>
          <Field
            ids={ids.legalName}
            kind="single"
            size="bo"
            label={t.legalName}
          >
            <input
              id={ids.legalName.control}
              type="text"
              value={draft.legalName}
              autoComplete="off"
              spellCheck={false}
              aria-invalid={invalid("legalName") || undefined}
              onChange={(event) => set({ legalName: event.target.value })}
              className={memberControlClasses(invalid("legalName"))}
            />
          </Field>
          {mine("legalName") === null ? null : (
            <ErrorNotice>{mine("legalName")}</ErrorNotice>
          )}
          <Field
            ids={ids.country}
            kind="single"
            size="bo"
            label={t.registrationCountry}
          >
            <select
              id={ids.country.control}
              value={draft.registrationCountryCode}
              aria-invalid={invalid("country") || undefined}
              onChange={(event) =>
                set({ registrationCountryCode: event.target.value })
              }
              className={memberControlClasses(invalid("country"))}
            >
              <option value="">{t.countryPlaceholder}</option>
              {COUNTRY_OPTIONS.map((country) => (
                <option key={country.code} value={country.code}>
                  {country.name}
                </option>
              ))}
            </select>
          </Field>
          {mine("country") === null ? null : (
            <ErrorNotice>{mine("country")}</ErrorNotice>
          )}
          <Field
            ids={ids.number}
            kind="single"
            size="bo"
            label={t.registrationNumber}
          >
            <input
              id={ids.number.control}
              type="text"
              value={draft.registrationNumber}
              autoComplete="off"
              spellCheck={false}
              aria-invalid={invalid("number") || undefined}
              onChange={(event) =>
                set({ registrationNumber: event.target.value })
              }
              className={memberControlClasses(invalid("number"))}
            />
          </Field>
          {mine("number") === null ? null : (
            <ErrorNotice>{mine("number")}</ErrorNotice>
          )}
        </fieldset>
      ) : (
        <p className={HELP_CLASSES}>{t.detailsPresent}</p>
      )}
      <p className="text-sm font-semibold text-text-primary">{t.recapTitle}</p>
      <ul className="list-disc pl-6 text-sm text-text-primary">
        {recapLines(target).map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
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
  );
}

export function OpeningPanel({
  accountId,
  openings,
  onClose,
  onOpened,
}: {
  accountId: string;
  openings: Part<AccountOpeningsResponse>;
  /** « Annuler »: the panel closes, the focus goes back to the button that opened it. */
  onClose: () => void;
  /** A request was opened or taken over: the record reads the targets again. */
  onOpened: () => void;
}) {
  const titleId = useId();
  const table = useRef<HTMLDivElement>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [done, setDone] = useState<Done | null>(null);
  const opener = useRef<HTMLElement | null>(null);

  // the keyboard lands on the first target when the panel opens (modele-ux.md §2)
  useEffect(() => {
    table.current?.querySelector<HTMLElement>("[data-opening-launch]")?.focus();
  }, []);

  const rows =
    openings.kind === "ok" ? sortedTargets(openings.data.openings) : [];
  const picked = rows.find((row) => keyOf(row) === selected) ?? null;

  return (
    <InnerPanel variant="form" data-badge-panel="launch">
      <section aria-labelledby={titleId} className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 id={titleId} className={CARD_TITLE}>
            {t.title}
          </h3>
          <Button type="button" variant="text" onClick={onClose}>
            {messages.common.cancel}
          </Button>
        </div>
        <p className={HELP_CLASSES}>{t.lead}</p>
        {done === null ? null : (
          <Notice tone="success">
            {done.text}{" "}
            <Link href={done.href} className={LINK_CLASSES}>
              {t.openRequest}
            </Link>
          </Notice>
        )}
        <div ref={table}>
          <DenseTable
            caption={t.tableLabel}
            framed
            surface="raised"
            columns={[
              { id: "target", label: t.columns.target },
              { id: "request", label: t.columns.request },
              { id: "action", label: t.columns.action, labelHidden: true },
            ]}
            rows={rows.map((row) => ({
              id: keyOf(row),
              attributes: { "data-opening-row": row.level },
              cells: [
                <span key="target" className="flex flex-col">
                  <span className="font-semibold">{targetName(row)}</span>
                  {isBlockedBrand(row) ? <span>{t.noDomain}</span> : null}
                </span>,
                <span key="request" className="flex flex-col">
                  <span>{requestWords(row)}</span>
                  {row.request === null ? null : (
                    <Link
                      href={queueAddressOf(row, row.request.id)}
                      className={LINK_CLASSES}
                    >
                      {t.openRequest}
                    </Link>
                  )}
                </span>,
                isBlockedBrand(row) ? (
                  messages.common.none
                ) : (
                  <Button
                    key="action"
                    type="button"
                    variant="text"
                    data-opening-launch=""
                    aria-label={t.launchOf(targetName(row))}
                    aria-expanded={selected === keyOf(row)}
                    onClick={(event) => {
                      opener.current = event.currentTarget;
                      setDone(null);
                      setSelected(keyOf(row));
                    }}
                  >
                    {t.launch}
                  </Button>
                ),
              ],
            }))}
            state={
              openings.kind === "loading"
                ? "loading"
                : openings.kind === "error"
                  ? "error"
                  : rows.length === 0
                    ? "empty"
                    : "ready"
            }
            message={
              openings.kind === "error" ? (
                <ErrorNotice>{t.error}</ErrorNotice>
              ) : (
                <p className={HELP_CLASSES}>{t.emptyBrand}</p>
              )
            }
          />
        </div>
        {picked === null ? null : (
          <OpeningForm
            key={keyOf(picked)}
            accountId={accountId}
            target={picked}
            onCancel={() => {
              setSelected(null);
              opener.current?.focus();
            }}
            onOpened={(next) => {
              setSelected(null);
              setDone(next);
              onOpened();
            }}
          />
        )}
      </section>
    </InnerPanel>
  );
}
