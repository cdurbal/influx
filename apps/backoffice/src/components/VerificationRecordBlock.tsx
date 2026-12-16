"use client";

// Blocks "Ce que je constate" and "Écarts avec le déclaré" of the decision screen of a creator's verification
// request (docs/mvp/08 RG25, RG37, RG38, RG38bis, RG41, RG42, RG47, RG48, CA13, CA25, CA27; 17b §3.7; jalons/l2e/
// modele.md -19; L2E-22; RUJ-08, E05.5-S05): what the agent TYPES, in the dossier and in the identified view (C62),
// never pre-filled, never copied from the declared (CA25). For the account: the handle seen on the public profile
// and the code read there, which the database compares (it is never shown). For the audience: the handle seen on
// the piece, the three priority figures in the order of D61, the period displayed, the facultative engagement. The
// declared figures and the gap come back after the typing, on a button, from the database (modele -19), in a block
// of their own, and say that they are internal. No rule here.
import type { VerificationOpenResponse } from "@influx/contracts/verification";
import { useEffect, useId } from "react";
import { messages } from "@/messages/fr";
import { HELP_CLASSES, inputClasses } from "./auth-classes";
import {
  BLOCK_TITLE,
  FIELD_CLASSES,
  SMALL_PRIMARY_CLASSES,
  SMALL_SECONDARY_CLASSES,
  TABLE_CLASSES,
  TD_CLASSES,
  TH_CLASSES,
} from "./bo-classes";
import { DenseTableRegion } from "./DenseTableRegion";
import { ErrorNotice } from "./ErrorNotice";
import type { Comparison } from "./use-verification-entry";
import {
  comparisonRows,
  figuresKeyOf,
  isAudience,
  type Draft,
  type FieldName,
  type Problem,
} from "./verification-decision-view";
import { IdentifiedSection } from "./VerificationDossierBlocks";

const t = messages.verificationReview;

export const FIELD_ID = (field: FieldName) => `verification-record-${field}`;

export function TypedField({
  field,
  label,
  help,
  value,
  problem,
  inputMode,
  type = "text",
  mono,
  onChange,
}: {
  field: FieldName;
  label: string;
  help?: string;
  value: string;
  problem: Problem | null;
  inputMode?: "numeric" | "decimal";
  type?: "text" | "date";
  mono?: boolean;
  onChange: (next: string) => void;
}) {
  const ids = { help: useId(), problem: useId() };
  const mine = problem?.field === field ? problem : null;
  return (
    <div className={FIELD_CLASSES}>
      <label
        htmlFor={FIELD_ID(field)}
        className="text-sm font-semibold text-text-primary"
      >
        {label}
      </label>
      <input
        id={FIELD_ID(field)}
        type={type}
        {...(inputMode === undefined ? {} : { inputMode })}
        value={value}
        autoComplete="off"
        autoCapitalize="off"
        spellCheck={false}
        aria-invalid={mine !== null || undefined}
        aria-describedby={
          [
            help === undefined ? null : ids.help,
            mine === null ? null : ids.problem,
          ]
            .filter((id) => id !== null)
            .join(" ") || undefined
        }
        onChange={(event) => onChange(event.target.value)}
        className={`${inputClasses(mine !== null)}${mono === true ? " font-mono" : ""}`}
      />
      {help === undefined ? null : (
        <p id={ids.help} className={HELP_CLASSES}>
          {help}
        </p>
      )}
      {mine === null ? null : (
        <ErrorNotice id={ids.problem} announce={false}>
          {mine.text}
        </ErrorNotice>
      )}
    </div>
  );
}

/** The period displayed on the piece, both days typed (08 RG38bis): shared with the overturn of a refused audience. */
export function PeriodFields({
  draft,
  problem,
  column = false,
  onDraft,
}: {
  draft: Draft;
  /** In the column of a decision (RUJ-09): one day under the other. */
  column?: boolean;
  /** The problem of the field `period`, or null. */
  problem: Problem | null;
  onDraft: (next: Draft) => void;
}) {
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-1 text-sm font-semibold text-text-primary">
        {t.record.periodLegend}
      </legend>
      <div
        className={
          column
            ? "grid grid-cols-1 gap-3"
            : "grid grid-cols-1 gap-3 md:grid-cols-2"
        }
      >
        <div className={FIELD_CLASSES}>
          <label
            htmlFor="verification-record-period-start"
            className="text-sm font-semibold text-text-primary"
          >
            {t.record.periodStart}
          </label>
          <input
            id="verification-record-period-start"
            type="date"
            value={draft.periodStart}
            aria-invalid={problem !== null || undefined}
            onChange={(event) =>
              onDraft({ ...draft, periodStart: event.target.value })
            }
            className={inputClasses(problem !== null)}
          />
        </div>
        <div className={FIELD_CLASSES}>
          <label
            htmlFor="verification-record-period-end"
            className="text-sm font-semibold text-text-primary"
          >
            {t.record.periodEnd}
          </label>
          <input
            id="verification-record-period-end"
            type="date"
            value={draft.periodEnd}
            aria-invalid={problem !== null || undefined}
            onChange={(event) =>
              onDraft({ ...draft, periodEnd: event.target.value })
            }
            className={inputClasses(problem !== null)}
          />
        </div>
      </div>
      {problem === null ? null : <ErrorNotice>{problem.text}</ErrorNotice>}
    </fieldset>
  );
}

/**
 * « Écarts avec le déclaré » (E05.5-S05; RG48), a block of its own after the typing, in the identified view: the
 * declared figures and the gap, from the database, on the agent's request only (CA04).
 */
export function ComparisonBlock({
  view,
  comparison,
  draft,
}: {
  view: VerificationOpenResponse;
  comparison: Comparison;
  draft: Draft;
}) {
  const rows = comparisonRows(comparison.typed, comparison.result);
  const percent = comparison.result.gapAlertPercent;
  return (
    <IdentifiedSection
      title={t.sections.comparison}
      block="comparison"
      asOf={view.asOf}
    >
      <ComparisonTable
        rows={rows}
        percent={percent}
        alert={comparison.result.alert}
        stale={comparison.key !== figuresKeyOf(draft)}
      />
    </IdentifiedSection>
  );
}

function ComparisonTable({
  rows,
  percent,
  alert,
  stale,
}: {
  rows: ReturnType<typeof comparisonRows>;
  percent: number;
  alert: boolean;
  stale: boolean;
}) {
  return (
    <div className="flex flex-col gap-2" data-comparison>
      <p className={HELP_CLASSES}>{t.comparison.lead}</p>
      {stale ? (
        <p role="status" className="text-sm font-semibold text-text-primary">
          {t.comparison.stale}
        </p>
      ) : null}
      <DenseTableRegion label={t.comparison.tableLabel}>
        <table className={TABLE_CLASSES}>
          <thead>
            <tr>
              {(
                [
                  t.comparison.columns.figure,
                  t.comparison.columns.declared,
                  t.comparison.columns.observed,
                  t.comparison.columns.gap,
                ] as const
              ).map((header) => (
                <th key={header} scope="col" className={TH_CLASSES}>
                  {header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.key}>
                <th scope="row" className={`${TD_CLASSES} text-left`}>
                  {row.figure}
                </th>
                <td className={`${TD_CLASSES} tabular-nums`}>{row.declared}</td>
                <td className={`${TD_CLASSES} tabular-nums`}>{row.observed}</td>
                <td className={`${TD_CLASSES} tabular-nums`}>{row.gap}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </DenseTableRegion>
      <p
        className={
          alert
            ? "text-sm font-semibold text-text-primary"
            : "text-sm text-text-primary"
        }
      >
        {alert ? t.comparison.alert(percent) : t.comparison.noAlert(percent)}
      </p>
    </div>
  );
}

export function RecordBlock({
  view,
  draft,
  problem,
  compared,
  busy,
  comparing,
  onDraft,
  onCompare,
}: {
  view: VerificationOpenResponse;
  draft: Draft;
  problem: Problem | null;
  /** A comparison was made: its button steps back (the gap is the next block). */
  compared: boolean;
  busy: boolean;
  comparing: boolean;
  onDraft: (next: Draft) => void;
  onCompare: () => void;
}) {
  const audience = isAudience(view);

  // A refused field takes the focus: the agent goes on from there (the typed text is still all there).
  const failing = problem?.field ?? null;
  useEffect(() => {
    const target =
      failing === null
        ? null
        : failing === "period"
          ? "verification-record-period-start"
          : FIELD_ID(failing);
    if (target !== null) {
      document.getElementById(target)?.focus();
    }
  }, [failing, problem]);

  const set = (patch: Partial<Draft>) => onDraft({ ...draft, ...patch });
  const periodProblem = problem?.field === "period" ? problem : null;

  return (
    <IdentifiedSection
      title={t.sections.record}
      block="record"
      asOf={view.asOf}
    >
      <p className={HELP_CLASSES}>{t.record.lead}</p>
      <TypedField
        field="handle"
        label={audience ? t.record.handleAudience : t.record.handleAccount}
        value={draft.handle}
        problem={problem}
        mono
        onChange={(handle) => set({ handle })}
      />
      {audience ? (
        <>
          <h3 className={BLOCK_TITLE}>{t.record.priority}</h3>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            <TypedField
              field="followers"
              label={t.record.followers}
              help={t.record.followersHelp}
              value={draft.followers}
              problem={problem}
              inputMode="numeric"
              onChange={(followers) => set({ followers })}
            />
            <TypedField
              field="posts"
              label={t.record.posts}
              help={t.record.postsHelp}
              value={draft.posts}
              problem={problem}
              inputMode="numeric"
              onChange={(posts) => set({ posts })}
            />
            <TypedField
              field="comments"
              label={t.record.comments}
              help={t.record.commentsHelp}
              value={draft.comments}
              problem={problem}
              inputMode="numeric"
              onChange={(comments) => set({ comments })}
            />
          </div>
          <PeriodFields
            draft={draft}
            problem={periodProblem}
            onDraft={onDraft}
          />
          <TypedField
            field="engagement"
            label={t.record.engagement}
            help={t.record.engagementHelp}
            value={draft.engagement}
            problem={problem}
            inputMode="decimal"
            onChange={(engagement) => set({ engagement })}
          />
          <p className={HELP_CLASSES}>{t.record.today}</p>
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              aria-disabled={busy || undefined}
              onClick={() => {
                if (!busy) {
                  onCompare();
                }
              }}
              className={
                compared ? SMALL_SECONDARY_CLASSES : SMALL_PRIMARY_CLASSES
              }
            >
              {comparing ? t.decision.busy : t.comparison.button}
            </button>
          </div>
        </>
      ) : (
        <TypedField
          field="code"
          label={t.record.code}
          help={t.record.codeHelp}
          value={draft.code}
          problem={problem}
          mono
          onChange={(code) => set({ code })}
        />
      )}
    </IdentifiedSection>
  );
}
