"use client";

// The forms of the folds of « Gestes » (E17.1; docs/mvp/09 RG8, RG9, RG93, RG94, CA60; l3c/modele.md §5, §6;
// L3C-09): the correction of ONE field (the field, its value now, the new value typed by the kind of the field, the
// reason), and the passage (pause, resumption, closing: what it does, the reason, the confirmation; a closing is
// ticked before it is sent). They only draw and collect: the state, the checks and the calls are
// `CampaignRecordActions`.
import type { CampaignRecordResponse } from "@influx/contracts/campaign-review";
import { useState, type FormEvent, type ReactNode } from "react";
import { messages } from "@/messages/fr";
import { CampaignActReason } from "./CampaignActReason";
import {
  CORRECTABLE_FIELDS,
  currentWords,
  fieldLabel,
  informedLine,
  initialText,
  specOf,
  type CorrectionDraft,
  type FieldSpec,
  type PassageDraft,
  type Problem,
} from "./campaign-record-view";
import { ErrorNotice } from "./ErrorNotice";
import { Button } from "./ui/Button";
import { Field, type FieldIds } from "./ui/Field";
import {
  memberControlClasses,
  memberTextAreaClasses,
} from "./ui/field-classes";
import { describedByOf, useFieldIds } from "./ui/field-ids";

const t = messages.campaignRecord;

const HELP_CLASSES = "text-xs text-text-secondary";
const TEXT_CLASSES = "text-xs text-text-primary";
const SUBTITLE_CLASSES = "font-display text-xs font-semibold text-text-primary";

/** The control of the new value, by the kind of the field: a text, a list, a yes or no, a number, a date. */
function ValueField({
  ids,
  spec,
  text,
  error,
  onText,
}: {
  ids: FieldIds;
  spec: FieldSpec;
  text: string;
  error: string | null;
  onText: (next: string) => void;
}) {
  const invalid = error !== null;
  const help = spec.kind === "lines" ? t.correct.linesHelp : undefined;
  const common = {
    id: ids.control,
    "aria-invalid": invalid || undefined,
    "aria-describedby": describedByOf(
      help !== undefined && ids.help,
      invalid && ids.error,
    ),
  };
  const field = (control: ReactNode) => (
    <Field
      ids={ids}
      kind="single"
      size="bo"
      label={t.correct.newValue}
      help={help}
      error={error}
    >
      {control}
    </Field>
  );
  switch (spec.kind) {
    case "multiline":
    case "lines":
      return field(
        <textarea
          {...common}
          rows={spec.kind === "lines" ? 5 : 6}
          value={text}
          onChange={(event) => onText(event.target.value)}
          className={memberTextAreaClasses(invalid)}
        />,
      );
    case "choice":
      return field(
        <select
          {...common}
          value={text}
          onChange={(event) => onText(event.target.value)}
          className={memberControlClasses(invalid)}
        >
          <option value="">{t.correct.valuePlaceholder}</option>
          {(spec.options ?? []).map((code) => (
            <option key={code} value={code}>
              {spec.words?.[code] ?? code}
            </option>
          ))}
        </select>,
      );
    case "yesno":
      return (
        <Field
          ids={ids}
          kind="group"
          size="bo"
          label={t.correct.newValue}
          error={error}
          radioGroup={{ invalid }}
        >
          <div className="flex flex-wrap gap-4">
            {(["yes", "no"] as const).map((value) => (
              <label
                key={value}
                className="flex min-h-(--size-bo-control) items-center gap-2 text-sm text-text-primary"
              >
                <input
                  type="radio"
                  name={ids.control}
                  value={value}
                  checked={text === value}
                  onChange={() => onText(value)}
                  className="size-(--size-checkbox)"
                />
                {value === "yes" ? t.correct.yes : t.correct.no}
              </label>
            ))}
          </div>
        </Field>
      );
    case "integer":
      return field(
        <input
          {...common}
          type="text"
          inputMode="numeric"
          value={text}
          onChange={(event) => onText(event.target.value)}
          className={memberControlClasses(invalid)}
        />,
      );
    case "date":
    case "text":
      return field(
        <input
          {...common}
          type={spec.kind}
          value={text}
          onChange={(event) => onText(event.target.value)}
          className={memberControlClasses(invalid)}
        />,
      );
  }
}

/** The correction of ONE field (09 RG94, CA60): the old value shown, the new value, a typed reason, the brand told. */
export function CorrectionForm({
  record,
  draft,
  problem,
  busy,
  onDraft,
  onSubmit,
}: {
  record: CampaignRecordResponse;
  draft: CorrectionDraft;
  problem: Problem | null;
  busy: boolean;
  onDraft: (next: CorrectionDraft) => void;
  onSubmit: () => void;
}) {
  const fieldIds = useFieldIds();
  const valueIds = useFieldIds();
  const spec = specOf(draft.fieldCode);
  const fieldError = problem?.field === "field" ? problem.text : null;
  const valueError = problem?.field === "value" ? problem.text : null;
  const otherError =
    problem !== null &&
    problem.field !== "field" &&
    problem.field !== "value" &&
    problem.field !== "reason" &&
    problem.field !== "comment"
      ? problem.text
      : null;

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!busy) {
      onSubmit();
    }
  }

  return (
    <form
      noValidate
      aria-label={t.actions.correct}
      onSubmit={submit}
      className="flex flex-col gap-3"
    >
      <p className={HELP_CLASSES}>{t.correct.lead}</p>
      <p className={HELP_CLASSES}>{t.correct.scope}</p>
      <Field
        ids={fieldIds}
        kind="single"
        size="bo"
        label={t.correct.field}
        error={fieldError}
      >
        <select
          id={fieldIds.control}
          value={draft.fieldCode ?? ""}
          aria-invalid={fieldError !== null || undefined}
          aria-describedby={describedByOf(
            fieldError !== null && fieldIds.error,
          )}
          onChange={(event) => {
            const next =
              CORRECTABLE_FIELDS.find(
                (item) => item.code === event.target.value,
              ) ?? null;
            onDraft({
              ...draft,
              fieldCode: next?.code ?? null,
              text: next === null ? "" : initialText(next, record.fields),
            });
          }}
          className={memberControlClasses(fieldError !== null)}
        >
          <option value="">{t.correct.fieldPlaceholder}</option>
          {CORRECTABLE_FIELDS.map((item) => (
            <option key={item.code} value={item.code}>
              {fieldLabel(item)}
            </option>
          ))}
        </select>
      </Field>
      {spec === null ? null : (
        <>
          <div className="flex flex-col gap-1">
            <p className={SUBTITLE_CLASSES}>{t.correct.current}</p>
            <p
              data-current-value
              className="text-sm break-words whitespace-pre-wrap text-text-primary"
            >
              {currentWords(spec, record.fields)}
            </p>
          </div>
          <ValueField
            key={spec.code}
            ids={valueIds}
            spec={spec}
            text={draft.text}
            error={valueError}
            onText={(text) => onDraft({ ...draft, text })}
          />
        </>
      )}
      <CampaignActReason
        reasonCode={draft.reasonCode}
        comment={draft.comment}
        problem={problem}
        onReason={(reasonCode) => onDraft({ ...draft, reasonCode })}
        onComment={(comment) => onDraft({ ...draft, comment })}
      />
      <p className={HELP_CLASSES}>{informedLine(record)}</p>
      {otherError === null ? null : <ErrorNotice>{otherError}</ErrorNotice>}
      <Button
        type="submit"
        variant="secondary"
        className="self-start"
        busy={busy}
        busyLabel={t.actions.busy}
      >
        {t.correct.confirm}
      </Button>
    </form>
  );
}

/** The passage of an agent (09 RG8, RG9): what it does, the reason, the brand told; a closing is told irreversible. */
export function PassageForm({
  passage,
  record,
  draft,
  problem,
  busy,
  onDraft,
  onSubmit,
}: {
  passage: "pause" | "resume" | "close";
  record: CampaignRecordResponse;
  draft: PassageDraft;
  problem: Problem | null;
  busy: boolean;
  onDraft: (next: PassageDraft) => void;
  onSubmit: () => void;
}) {
  const words = t.passage[passage];
  const [confirmed, setConfirmed] = useState(false);
  const blocked = passage === "close" && !confirmed;

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!busy && !blocked) {
      onSubmit();
    }
  }

  return (
    <form
      noValidate
      aria-label={t.actions[passage]}
      onSubmit={submit}
      className="flex flex-col gap-3"
    >
      <p className={TEXT_CLASSES}>{words.lead}</p>
      <CampaignActReason
        reasonCode={draft.reasonCode}
        comment={draft.comment}
        problem={problem}
        onReason={(reasonCode) => onDraft({ ...draft, reasonCode })}
        onComment={(comment) => onDraft({ ...draft, comment })}
      />
      <p className={HELP_CLASSES}>{informedLine(record)}</p>
      {passage === "close" ? (
        <label className="flex min-h-(--size-bo-control) items-center gap-2 text-xs text-text-primary">
          <input
            type="checkbox"
            checked={confirmed}
            onChange={(event) => setConfirmed(event.target.checked)}
            className="size-(--size-checkbox)"
          />
          {t.actions.confirmClose}
        </label>
      ) : null}
      <Button
        type="submit"
        variant={passage === "close" ? "danger" : "secondary"}
        className="self-start"
        aria-disabled={blocked || undefined}
        busy={busy}
        busyLabel={t.actions.busy}
      >
        {words.confirm}
      </Button>
    </form>
  );
}
