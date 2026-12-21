"use client";

// Three sections of the "Santé technique" screen, from one read the screen holds (E21.7, proto-bo-admin state
// `sante`; docs/mvp/02 §20.5, §11.3; 15 RG165; jalons/ruk/modele-archi.md E21-Q21): the availability measured by
// the probe, the worker and its periodic tasks, the open technical alerts. Each section draws its own states.
// Read only. A state is a word with a symbol; the colour only reinforces it.
import {
  OPS_PROBE_TARGETS,
  type OpsAlert,
  type OpsProbe,
  type OpsStatusResponse,
} from "@influx/contracts/backoffice-ops";
import { messages } from "@/messages/fr";
import { HELP_CLASSES } from "./auth-classes";
import { BLOCK_TITLE, TABULAR_CLASSES } from "./bo-classes";
import {
  LoadGate,
  SectionFrame,
  StateText,
  SUB_LINE_CLASSES,
  WRAP_CELL_CLASSES,
  type Tone,
} from "./HealthParts";
import {
  badgeCycleOf,
  beatAgeOf,
  formatAge,
  formatAlertValue,
  formatAvailability,
  probeState,
  secondsSince,
  STALE_AFTER_SECONDS,
} from "./ops-view-model";
import { DenseTable, type DenseRow } from "./ui/DenseTable";
import { PropertyList } from "./ui/PropertyList";
import type { OpsLoad } from "./use-ops-read";
import { formatDateTime, formatShortDateTime, formatTime } from "./view-model";

const t = messages.health;
const ta = t.availability;
const tl = t.alerts;
const tw = t.worker;

type SectionProps = { load: OpsLoad<OpsStatusResponse>; retry: () => void };

/** The last reading of a target: its state, its cause and its hour; an old one carries its day and says so. */
function Reading({ probe, now }: { probe: OpsProbe; now: string }) {
  const state = probeState(probe);
  const last = probe.last;
  if (last === null) {
    return <StateText tone="neutral">{ta.unknown}</StateText>;
  }
  const stale = secondsSince(now, last.checkedAt) > STALE_AFTER_SECONDS;
  const failure =
    last.failureCode === null
      ? null
      : [
          ta.failures[last.failureCode],
          last.statusCode === null ? null : ta.statusCode(last.statusCode),
        ]
          .filter((part) => part !== null)
          .join(", ");
  return (
    <>
      <StateText tone={state === "up" ? "ok" : "bad"}>
        {ta.reading(
          `${ta[state]}${failure === null ? "" : ta.cause(failure)}`,
          stale
            ? formatShortDateTime(last.checkedAt)
            : formatTime(last.checkedAt),
        )}
      </StateText>
      {stale ? (
        <span className="block">
          <StateText tone="warn">{ta.stale}</StateText>
        </span>
      ) : null}
    </>
  );
}

/** The availability of a window, its failures under it; a dash before any check, never 100 %. */
function Share({ window }: { window: OpsProbe["availability"]["day"] }) {
  if (window.checks === 0) {
    return messages.common.none;
  }
  return (
    <>
      {formatAvailability(window)}
      {window.failures === 0 ? null : (
        <span className={SUB_LINE_CLASSES}>
          {ta.failed(window.failures, window.checks)}
        </span>
      )}
    </>
  );
}

function probeRow(probe: OpsProbe, now: string): DenseRow {
  return {
    id: probe.target,
    cells: [
      ta.targets[probe.target],
      <Reading key="reading" probe={probe} now={now} />,
      probe.last === null
        ? messages.common.none
        : `${probe.last.durationMs} ms`,
      <Share key="day" window={probe.availability.day} />,
      <Share key="week" window={probe.availability.week} />,
      <Share key="month" window={probe.availability.month} />,
    ],
  };
}

const AVAILABILITY_COLUMNS = [
  { id: "target", label: ta.columns.target },
  { id: "state", label: ta.columns.state },
  { id: "duration", label: ta.columns.duration, align: "end" as const },
  { id: "day", label: ta.columns.day, align: "end" as const },
  { id: "week", label: ta.columns.week, align: "end" as const },
  { id: "month", label: ta.columns.month, align: "end" as const },
];

function Availability({ status }: { status: OpsStatusResponse }) {
  const probes = [...status.probes].sort(
    (left, right) =>
      OPS_PROBE_TARGETS.indexOf(left.target) -
      OPS_PROBE_TARGETS.indexOf(right.target),
  );
  const measured = probes.some((probe) => probe.last !== null);
  return (
    <>
      <DenseTable
        caption={ta.title}
        landmark={false}
        columns={AVAILABILITY_COLUMNS}
        rows={probes.map((probe) => probeRow(probe, status.now))}
        state="ready"
      />
      {measured ? null : <p className={HELP_CLASSES}>{ta.noMeasure}</p>}
    </>
  );
}

/** The three facts the mockup draws first: the worker, the last pass of the badges, the open alerts. */
function WorkerFacts({ status }: { status: OpsStatusResponse }) {
  const { worker, alerts } = status;
  const tone: Tone =
    worker.state === "running"
      ? "ok"
      : worker.state === "silent"
        ? "bad"
        : "warn";
  const age = beatAgeOf(worker.processes);
  const cycle = badgeCycleOf(status.periodic, status.now);
  const first = alerts[0];
  return (
    <PropertyList
      items={[
        {
          label: tw.facts.worker,
          value: (
            <StateText tone={tone}>
              {age === null
                ? tw.state[worker.state]
                : tw.lastBeat(tw.state[worker.state], formatAge(age))}
            </StateText>
          ),
        },
        { label: tw.facts.badgeCycle, value: cycle },
        {
          label: tl.title,
          value:
            first === undefined ? (
              <StateText tone="ok">{tl.none}</StateText>
            ) : (
              <StateText tone="warn">
                {tl.summary(
                  alerts.length,
                  alerts.length === 1
                    ? (tl.titles[first.code] ?? tl.untitled)
                    : null,
                )}
              </StateText>
            ),
        },
      ]}
    />
  );
}

const PROCESS_COLUMNS = (
  ["instance", "version", "started", "beat", "turn", "state"] as const
).map((id) => ({ id, label: tw.columns[id] }));

function Processes({ status }: { status: OpsStatusResponse }) {
  if (status.worker.processes.length === 0) {
    return <p className={HELP_CLASSES}>{tw.noBeat}</p>;
  }
  return (
    <DenseTable
      caption={tw.processes}
      columns={PROCESS_COLUMNS}
      state="ready"
      rows={status.worker.processes.map((process) => ({
        id: `${process.instance}-${process.startedAt}`,
        cells: [
          <span key="instance" className="font-mono">
            {process.instance}
          </span>,
          <span key="version" className="font-mono">
            {process.version}
          </span>,
          formatDateTime(process.startedAt),
          t.timeAndAge(
            formatTime(process.beatAt),
            formatAge(process.beatAgeSeconds),
          ),
          t.timeAndAge(
            formatTime(process.loopTurnAt),
            formatAge(process.loopTurnAgeSeconds),
          ),
          process.silent === null ? (
            <StateText key="state" tone="warn">
              {tw.notEvaluated}
            </StateText>
          ) : process.silent ? (
            <StateText key="state" tone="bad">
              {tw.silent}
            </StateText>
          ) : (
            <StateText key="state" tone="ok">
              {tw.beating}
            </StateText>
          ),
        ],
      }))}
    />
  );
}

const TASK_COLUMNS = (
  ["task", "period", "started", "finished", "outcome"] as const
).map((id) => ({ id, label: tw.tasks.columns[id] }));

function PeriodicTasks({ status }: { status: OpsStatusResponse }) {
  if (status.periodic.length === 0) {
    return <p className={HELP_CLASSES}>{tw.tasks.empty}</p>;
  }
  return (
    <DenseTable
      caption={tw.tasks.title}
      columns={TASK_COLUMNS}
      state="ready"
      rows={status.periodic.map((run) => ({
        id: run.task,
        cells: [
          tw.tasks.names[run.task],
          <span key="period" className={`font-mono ${TABULAR_CLASSES}`}>
            {run.period}
          </span>,
          formatDateTime(run.startedAt),
          run.finishedAt === null
            ? messages.common.none
            : formatDateTime(run.finishedAt),
          run.outcome === null ? (
            <StateText key="outcome" tone="neutral">
              {tw.tasks.running}
            </StateText>
          ) : (
            <StateText
              key="outcome"
              tone={run.outcome === "succeeded" ? "ok" : "bad"}
            >
              {tw.tasks.outcomes[run.outcome] ?? run.outcome}
            </StateText>
          ),
        ],
      }))}
    />
  );
}

function Worker({ status }: { status: OpsStatusResponse }) {
  const { worker } = status;
  return (
    <>
      <WorkerFacts status={status} />
      {worker.maxBeatAgeSeconds === null ? null : (
        <p className={HELP_CLASSES}>{tw.threshold(worker.maxBeatAgeSeconds)}</p>
      )}
      <Processes status={status} />
      <p className={HELP_CLASSES}>{tw.turnHint}</p>
      <h3 className={BLOCK_TITLE}>{tw.tasks.title}</h3>
      <PeriodicTasks status={status} />
    </>
  );
}

const ALERT_COLUMNS = (["alert", "since", "notified", "value"] as const).map(
  (id) => ({ id, label: tl.columns[id] }),
);

function alertRow(alert: OpsAlert, now: string): DenseRow {
  return {
    id: `${alert.code}-${alert.subject}`,
    cells: [
      <span key="alert" className={WRAP_CELL_CLASSES}>
        <span className="font-semibold">{alert.code}</span>{" "}
        {tl.titles[alert.code] ?? tl.untitled}
        {alert.subject === "" ? null : (
          <span className={SUB_LINE_CLASSES}>{tl.subject(alert.subject)}</span>
        )}
      </span>,
      <span key="since" className={TABULAR_CLASSES}>
        {formatDateTime(alert.openedAt)}
        <span className={SUB_LINE_CLASSES}>
          {t.ago(formatAge(secondsSince(now, alert.openedAt)))}
        </span>
      </span>,
      alert.lastNotifiedAt === null
        ? tl.notNotified
        : tl.notified(
            formatDateTime(alert.lastNotifiedAt),
            alert.notifiedCount,
          ),
      alert.value.length === 0 ? (
        messages.common.none
      ) : (
        <dl key="value" className={`flex flex-col ${WRAP_CELL_CLASSES}`}>
          {alert.value.map((entry) => (
            <div key={entry.key} className="flex gap-1">
              <dt className="font-mono text-text-secondary">{entry.key}</dt>
              <dd className={`font-mono ${TABULAR_CLASSES}`}>
                {formatAlertValue(entry.value)}
              </dd>
            </div>
          ))}
        </dl>
      ),
    ],
  };
}

function Alerts({ status }: { status: OpsStatusResponse }) {
  if (status.alerts.length === 0) {
    return (
      <p>
        <StateText tone="ok">{tl.empty}</StateText>
      </p>
    );
  }
  return (
    <DenseTable
      caption={tl.title}
      landmark={false}
      columns={ALERT_COLUMNS}
      rows={status.alerts.map((alert) => alertRow(alert, status.now))}
      state="ready"
    />
  );
}

export function AvailabilitySection({ load, retry }: SectionProps) {
  return (
    <SectionFrame title={ta.title}>
      <LoadGate load={load} retry={retry}>
        {(status) => <Availability status={status} />}
      </LoadGate>
    </SectionFrame>
  );
}

export function WorkerSection({ load, retry }: SectionProps) {
  return (
    <SectionFrame title={tw.title}>
      <LoadGate load={load} retry={retry}>
        {(status) => <Worker status={status} />}
      </LoadGate>
    </SectionFrame>
  );
}

export function AlertsSection({ load, retry }: SectionProps) {
  return (
    <SectionFrame title={tl.title} lead={tl.lead}>
      <LoadGate load={load} retry={retry}>
        {(status) => <Alerts status={status} />}
      </LoadGate>
    </SectionFrame>
  );
}
