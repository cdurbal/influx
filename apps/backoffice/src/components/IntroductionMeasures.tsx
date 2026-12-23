"use client";

// The dashboard of queue 8 (docs/mvp/13 RG107; 15 RG17; 17b §1.6; archives/jalons/l4c/modele.md §4; L4C-04): the measures of the
// caller, and the team's for an administrator, read once when the screen opens and « arrêtées à » an instant of the
// database (no refresh by itself, 15 RG17). Read only, figures to the right, never a button of action. Nothing is
// computed here: `introduction-queue-view.ts` words what the API served.
import { messages } from "@/messages/fr";
import { readIntroductionMeasures } from "./backoffice-api";
import { ErrorNotice } from "./ErrorNotice";
import { SECONDARY_CLASSES } from "./home-classes";
import { HomeSkeleton } from "./HomeSkeleton";
import {
  measureTablesOf,
  type MeasureLine,
  type MeasureTables,
} from "./introduction-queue-view";
import { DenseTable, type DenseColumn } from "./ui/DenseTable";
import { Section } from "./ui/Section";
import { useBlock } from "./use-block";

const t = messages.introductionMeasures;

const LINE_COLUMNS: readonly DenseColumn[] = [
  { id: "measure", label: t.columns.measure },
  { id: "value", label: t.columns.value, align: "end" },
];

function LinesTable({
  caption,
  lines,
}: {
  caption: string;
  lines: readonly MeasureLine[];
}) {
  return (
    <DenseTable
      caption={caption}
      landmark={false}
      state="ready"
      columns={LINE_COLUMNS}
      rows={lines.map((line) => ({
        id: line.key,
        cells: [
          line.label,
          <span key="value" className="tabular-nums" data-measure={line.key}>
            {line.value}
          </span>,
        ],
      }))}
    />
  );
}

function TeamTables({ tables }: { tables: MeasureTables }) {
  return (
    <>
      {tables.team === null ? null : (
        <LinesTable caption={t.teamTitle} lines={tables.team} />
      )}
      <DenseTable
        caption={t.perAgentTitle}
        landmark={false}
        state={tables.perAgent.length === 0 ? "empty" : "ready"}
        message={<p className={SECONDARY_CLASSES}>{t.noRows}</p>}
        columns={[
          { id: "agent", label: t.perAgentColumns.agent },
          { id: "week", label: t.perAgentColumns.week },
          { id: "decided", label: t.perAgentColumns.decided, align: "end" },
        ]}
        rows={tables.perAgent.map((row) => ({
          id: row.key,
          cells: [row.agent, row.week, row.decided],
        }))}
      />
      <DenseTable
        caption={t.refusalsTitle}
        landmark={false}
        state={tables.refusals.length === 0 ? "empty" : "ready"}
        message={<p className={SECONDARY_CLASSES}>{t.noRows}</p>}
        columns={[
          { id: "reason", label: t.refusalsColumns.reason },
          { id: "count", label: t.refusalsColumns.count, align: "end" },
        ]}
        rows={tables.refusals.map((row) => ({
          id: row.key,
          cells: [row.reason, row.count],
        }))}
      />
      <DenseTable
        caption={t.otherTitle}
        landmark={false}
        state={tables.other.length === 0 ? "empty" : "ready"}
        message={<p className={SECONDARY_CLASSES}>{t.noRows}</p>}
        columns={[
          { id: "origin", label: t.otherColumns.origin },
          { id: "share", label: t.otherColumns.share, align: "end" },
        ]}
        rows={tables.other.map((row) => ({
          id: row.key,
          cells: [row.origin, row.share],
        }))}
      />
    </>
  );
}

export function IntroductionMeasures() {
  const block = useBlock(readIntroductionMeasures);
  const tables = block.data === null ? null : measureTablesOf(block.data);
  return (
    <Section
      variant="bo"
      title={t.title}
      description={tables?.asOf}
      divider={false}
    >
      {tables !== null ? (
        <div className="flex flex-col gap-4">
          <LinesTable caption={t.selfTitle} lines={tables.self} />
          <TeamTables tables={tables} />
        </div>
      ) : block.failed ? (
        <ErrorNotice>{t.error}</ErrorNotice>
      ) : (
        <HomeSkeleton />
      )}
    </Section>
  );
}
