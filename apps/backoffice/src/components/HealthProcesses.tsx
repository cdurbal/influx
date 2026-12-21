"use client";

// The health of the processes and the connections of the base (docs/mvp/02 §20.5, "Temps de
// réponse et volume d'appels"; 21 §J9 commit 9). The delay of the event loop is the most direct
// sign of slowness of a Node service; the connections are read every minute by the worker. A
// reading older than three minutes is said to be old: a recorder that stopped must not look calm.
import type {
  OpsProcess,
  OpsProcessesResponse,
} from "@influx/contracts/backoffice-ops";
import { messages } from "@/messages/fr";
import { HELP_CLASSES } from "./auth-classes";
import { readOpsProcesses } from "./backoffice-api";
import { BLOCK_TITLE, TABULAR_CLASSES } from "./bo-classes";
import {
  Curve,
  LoadGate,
  SectionFrame,
  StateText,
  SUB_LINE_CLASSES,
} from "./HealthParts";
import {
  connectionShare,
  formatAge,
  formatBytes,
  formatMs,
  formatPercent,
  STALE_AFTER_SECONDS,
} from "./ops-view-model";
import { DenseTable, type DenseRow } from "./ui/DenseTable";
import { useOpsRead } from "./use-ops-read";
import { formatTime } from "./view-model";

const t = messages.health;
const tp = t.processes;

function processRow(process: OpsProcess): DenseRow {
  const stale = process.ageSeconds > STALE_AFTER_SECONDS;
  const { hour } = process;
  return {
    id: `${process.service}-${process.instance}`,
    cells: [
      <span key="process">
        <span className="font-semibold">{tp.services[process.service]}</span>{" "}
        <span className="font-mono">{process.instance}</span>
      </span>,
      <span key="last">
        {t.timeAndAge(
          formatTime(process.lastMinute),
          formatAge(process.ageSeconds),
        )}
        {stale ? (
          <>
            {" "}
            <StateText tone="warn">{tp.stale}</StateText>
          </>
        ) : null}
      </span>,
      formatMs(process.eventLoopDelayP99Ms),
      hour.eventLoopDelayP99AvgMs === null || hour.eventLoopDelayMaxMs === null
        ? messages.common.none
        : tp.loopHour(
            formatMs(hour.eventLoopDelayP99AvgMs),
            formatMs(hour.eventLoopDelayMaxMs),
          ),
      <span key="memory">
        {formatBytes(process.rssBytes)}
        {hour.rssMaxBytes === null ? null : (
          <span className={SUB_LINE_CLASSES}>
            {tp.peak(formatBytes(hour.rssMaxBytes))}
          </span>
        )}
      </span>,
      <span key="cpu">
        {formatPercent(process.cpuPercent)}
        {hour.cpuMaxPercent === null ? null : (
          <span className={SUB_LINE_CLASSES}>
            {tp.peak(formatPercent(hour.cpuMaxPercent))}
          </span>
        )}
      </span>,
    ],
  };
}

const PROCESS_COLUMNS = [
  { id: "process", label: tp.columns.process },
  { id: "last", label: tp.columns.last },
  { id: "loop", label: tp.columns.loop, align: "end" as const },
  { id: "loopHour", label: tp.columns.loopHour, align: "end" as const },
  { id: "memory", label: tp.columns.memory, align: "end" as const },
  { id: "cpu", label: tp.columns.cpu, align: "end" as const },
];

function Database({
  database,
}: {
  database: OpsProcessesResponse["database"];
}) {
  const td = tp.database;
  const { last } = database;
  if (last === null) {
    return <p className={HELP_CLASSES}>{td.none}</p>;
  }
  const values = database.samples.map((sample) => sample.connections);
  const peak = Math.max(0, ...values);
  const stale =
    database.lastAgeSeconds !== null &&
    database.lastAgeSeconds > STALE_AFTER_SECONDS;
  return (
    <div className="flex flex-wrap items-center gap-4">
      <div className="flex flex-col gap-1">
        <p className={`font-semibold text-text-primary ${TABULAR_CLASSES}`}>
          {td.now(
            last.connections,
            last.maxConnections,
            connectionShare(last.connections, last.maxConnections),
          )}
        </p>
        {database.peak24h === null ? null : (
          <p className={`${HELP_CLASSES} ${TABULAR_CLASSES}`}>
            {td.peak(database.peak24h)}
          </p>
        )}
        {stale && database.lastAgeSeconds !== null ? (
          <p>
            <StateText tone="warn">
              {td.stale(formatAge(database.lastAgeSeconds))}
            </StateText>
          </p>
        ) : null}
      </div>
      <Curve
        large
        values={values}
        ceiling={last.maxConnections}
        label={td.curveLabel(last.connections, peak)}
      />
    </div>
  );
}

export function ProcessesSection({ refresh }: { refresh: number }) {
  const { load, retry } = useOpsRead(readOpsProcesses, refresh);
  return (
    <SectionFrame title={tp.title} lead={tp.lead}>
      <LoadGate load={load} retry={retry}>
        {(answer) => (
          <>
            {answer.processes.length === 0 ? (
              <p className={HELP_CLASSES}>{tp.empty}</p>
            ) : (
              <DenseTable
                caption={tp.title}
                landmark={false}
                columns={PROCESS_COLUMNS}
                rows={answer.processes.map(processRow)}
                state="ready"
              />
            )}
            <h3 className={BLOCK_TITLE}>{tp.database.title}</h3>
            <Database database={answer.database} />
          </>
        )}
      </LoadGate>
    </SectionFrame>
  );
}
