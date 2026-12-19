"use client";

// The error groups of the "Santé technique" screen (E21.7-S04; docs/mvp/02 §20.5, "Erreurs serveur" and
// "Erreurs du navigateur"; 21 §J9 commit 9): the columns of the mockup first (error, route, state, count, last),
// the service read with its route; then those kept from the screen before it (first, versions, detail). One state at a time (the open ones by default), one
// origin, a group opened on demand to see its kept occurrences. Read only: classifying a group is
// not part of this screen. What is shown is the NORMALISED message of a group and the cleaned
// message and stack of an occurrence (02 §20.8), always as plain text. J9S-7: the message of a
// browser group is free text written by a member's browser: it carries the note "source navigateur,
// texte non vérifié" and stays inert text (no link, no `href`, no HTML), whatever it contains.
import {
  OPS_ERROR_FILTERS,
  OPS_ERROR_SOURCES,
  type OpsErrorFilter,
  type OpsErrorGroup,
  type OpsErrorsResponse,
  type OpsOccurrence,
} from "@influx/contracts/backoffice-ops";
import { useCallback, useId, useState } from "react";
import { messages } from "@/messages/fr";
import { HELP_CLASSES } from "./auth-classes";
import { readOpsError, readOpsErrors } from "./backoffice-api";
import {
  FIELD_CLASSES,
  MONO_CLASSES,
  SELECT_CLASSES,
  SMALL_LABEL_CLASSES,
  SMALL_PRIMARY_CLASSES,
  SMALL_SECONDARY_CLASSES,
  TABULAR_CLASSES,
} from "./bo-classes";
import {
  LoadGate,
  SectionFrame,
  StateText,
  SUB_LINE_CLASSES,
  WRAP_CELL_CLASSES,
} from "./HealthParts";
import { formatCount } from "./ops-view-model";
import { DenseTable, type DenseRow } from "./ui/DenseTable";
import { useOpsRead } from "./use-ops-read";
import { formatDateTime, formatTime } from "./view-model";

const t = messages.health;
const te = t.errors;

type SourceChoice = "all" | (typeof OPS_ERROR_SOURCES)[number];

/** The count behind a chip, from the counts of the answer (they follow the origin, not the state). */
function countOf(
  filter: OpsErrorFilter,
  counts: OpsErrorsResponse["counts"],
): number {
  switch (filter) {
    case "open":
      return counts.new + counts.acknowledged;
    case "all":
      return counts.new + counts.acknowledged + counts.fixed + counts.ignored;
    default:
      return counts[filter];
  }
}

/** The state in words, as the mockup draws it; a regression alone takes its symbol. */
function GroupStatus({ group }: { group: OpsErrorGroup }) {
  return group.regression ? (
    <StateText tone="bad">{te.regression(group.regressionCount)}</StateText>
  ) : (
    te.statuses[group.status]
  );
}

/** The note that goes with a message whose source is a member's browser (J9S-7). */
function UnverifiedNote({ source }: { source: OpsErrorGroup["source"] }) {
  return source === "browser" ? (
    <span className={`block ${HELP_CLASSES}`}>{te.unverified}</span>
  ) : null;
}

const OCCURRENCE_COLUMNS = (
  [
    "when",
    "service",
    "version",
    "route",
    "request",
    "account",
    "message",
  ] as const
).map((id) => ({ id, label: te.detailColumns[id] }));

/** One kept occurrence; its cleaned stack, when it has one, folded on the line under it. */
function occurrenceRow(
  occurrence: OpsOccurrence,
  source: OpsErrorGroup["source"],
): DenseRow {
  const td = te.detailColumns;
  return {
    id: `${occurrence.occurredAt}-${occurrence.requestId ?? ""}-${occurrence.message}`,
    cells: [
      formatDateTime(occurrence.occurredAt),
      te.services[occurrence.service],
      <span key="version" className="font-mono">
        {occurrence.version}
      </span>,
      <span key="route" className={`font-mono ${WRAP_CELL_CLASSES}`}>
        {occurrence.route ?? te.noRoute}
        {occurrence.route === null ? null : <UnverifiedNote source={source} />}
      </span>,
      occurrence.requestId === null ? (
        messages.common.none
      ) : (
        <span key="request" aria-label={td.request} className={MONO_CLASSES}>
          {occurrence.requestId}
        </span>
      ),
      occurrence.accountId === null ? (
        messages.common.none
      ) : (
        <span key="account" aria-label={td.account} className={MONO_CLASSES}>
          {occurrence.accountId}
        </span>
      ),
      <span key="message" className={WRAP_CELL_CLASSES}>
        {occurrence.message}
        <UnverifiedNote source={source} />
        {occurrence.userAgentSummary === null ? null : (
          <span className={SUB_LINE_CLASSES}>
            {te.userAgent(occurrence.userAgentSummary)}
          </span>
        )}
      </span>,
    ],
    note:
      occurrence.stack === null ? undefined : (
        <details>
          <summary className="cursor-pointer text-text-secondary">
            {te.stack}
          </summary>
          <pre className="font-mono text-sm break-words whitespace-pre-wrap text-text-primary">
            {occurrence.stack}
          </pre>
          <UnverifiedNote source={source} />
        </details>
      ),
  };
}

export function OccurrenceTable({
  caption,
  occurrences,
  source,
}: {
  caption: string;
  occurrences: readonly OpsOccurrence[];
  source: OpsErrorGroup["source"];
}) {
  return (
    <DenseTable
      caption={caption}
      landmark={false}
      columns={OCCURRENCE_COLUMNS}
      rows={occurrences.map((occurrence) => occurrenceRow(occurrence, source))}
      state="ready"
    />
  );
}

/** The route of a group: narrower than its error, which carries the message (RUKU-6). */
const ROUTE_CELL_CLASSES =
  "block max-w-(--container-field-xs) whitespace-normal wrap-anywhere";

/**
 * The first sighting and the versions of a group, at the head of its opened detail: they left the line of the
 * table, which the mockup draws with five columns (RUKU-6, RU-26: nothing is lost).
 */
export function GroupFacts({ group }: { group: OpsErrorGroup }) {
  return (
    <dl className="flex flex-wrap gap-x-6 gap-y-1 text-sm">
      <div className="flex gap-2">
        <dt className="text-text-secondary">{te.columns.first}</dt>
        <dd className={TABULAR_CLASSES}>{formatDateTime(group.firstSeenAt)}</dd>
      </div>
      <div className="flex gap-2">
        <dt className="text-text-secondary">{te.columns.versions}</dt>
        <dd className="font-mono">
          {te.versions(group.firstVersion, group.lastVersion)}
        </dd>
      </div>
    </dl>
  );
}

function GroupDetail({
  group,
  refresh,
}: {
  group: OpsErrorGroup;
  refresh: number;
}) {
  const read = useCallback(() => readOpsError(group.id), [group.id]);
  const { load, retry } = useOpsRead(read, refresh);
  return (
    <div
      className="flex flex-col gap-2"
      role="region"
      aria-label={te.detailTitle(group.errorType)}
    >
      <GroupFacts group={group} />
      <p className={HELP_CLASSES}>{te.detailLead}</p>
      <LoadGate load={load} retry={retry}>
        {(detail) =>
          detail.occurrences.length === 0 ? (
            <p className={HELP_CLASSES}>{te.detailEmpty}</p>
          ) : (
            <OccurrenceTable
              caption={te.detailTitle(group.errorType)}
              occurrences={detail.occurrences}
              source={group.source}
            />
          )
        }
      </LoadGate>
    </div>
  );
}

const GROUP_COLUMNS = [
  { id: "error", label: te.columns.error },
  { id: "route", label: te.columns.route },
  { id: "status", label: te.columns.status },
  { id: "count", label: te.columns.count, align: "end" as const },
  { id: "last", label: te.columns.last, align: "end" as const },
  { id: "detail", label: te.columns.detail, labelHidden: true },
];

/** The last occurrence: its hour alone when it is of today, as the mockup draws it. */
function lastSeenWords(iso: string): string {
  return new Date(iso).toDateString() === new Date().toDateString()
    ? formatTime(iso)
    : formatDateTime(iso);
}

/** One group; its occurrences, asked on demand, on the line under it. */
function groupRow(
  group: OpsErrorGroup,
  {
    open,
    detailId,
    onToggle,
    refresh,
  }: {
    open: boolean;
    detailId: string;
    onToggle: () => void;
    refresh: number;
  },
): DenseRow {
  return {
    id: group.id,
    cells: [
      <span key="error" className={WRAP_CELL_CLASSES}>
        <span className="block font-semibold">{group.errorType}</span>
        {group.message}
        <UnverifiedNote source={group.source} />
      </span>,
      <span key="route" className={ROUTE_CELL_CLASSES}>
        <code className="font-mono">
          {te.serviceRoute(group.service, group.route ?? te.noRoute)}
        </code>
        {group.route === null ? null : <UnverifiedNote source={group.source} />}
      </span>,
      <GroupStatus key="status" group={group} />,
      formatCount(group.occurrenceCount),
      lastSeenWords(group.lastSeenAt),
      <button
        key="detail"
        type="button"
        aria-expanded={open}
        aria-controls={open ? detailId : undefined}
        onClick={onToggle}
        className={SMALL_SECONDARY_CLASSES}
      >
        {open ? te.hide : te.show}
      </button>,
    ],
    note: open ? (
      <div id={detailId} className="w-0 min-w-full">
        <GroupDetail group={group} refresh={refresh} />
      </div>
    ) : undefined,
  };
}

export function GroupTable({
  groups,
  opened,
  onToggle,
  refresh,
}: {
  groups: readonly OpsErrorGroup[];
  opened: string | null;
  onToggle: (id: string) => void;
  refresh: number;
}) {
  const base = useId();
  return (
    <DenseTable
      caption={te.title}
      landmark={false}
      columns={GROUP_COLUMNS}
      rows={groups.map((group) =>
        groupRow(group, {
          open: opened === group.id,
          detailId: `${base}-${group.id}`,
          onToggle: () => onToggle(group.id),
          refresh,
        }),
      )}
      state="ready"
    />
  );
}

export function ErrorsSection({ refresh }: { refresh: number }) {
  const ids = { source: useId() };
  const [filter, setFilter] = useState<OpsErrorFilter>("open");
  const [source, setSource] = useState<SourceChoice>("all");
  const [opened, setOpened] = useState<string | null>(null);
  const read = useCallback(
    () => readOpsErrors(filter, source === "all" ? null : source),
    [filter, source],
  );
  const { load, retry } = useOpsRead(read, refresh);
  const counts = load.kind === "ok" ? load.data.counts : null;

  return (
    <SectionFrame title={te.title}>
      <div className="flex flex-wrap items-end gap-3">
        <div
          className="flex flex-wrap gap-2"
          role="group"
          aria-label={te.filter}
        >
          {OPS_ERROR_FILTERS.map((value) => (
            <button
              key={value}
              type="button"
              aria-pressed={filter === value}
              onClick={() => {
                setFilter(value);
                setOpened(null);
              }}
              className={
                filter === value
                  ? SMALL_PRIMARY_CLASSES
                  : SMALL_SECONDARY_CLASSES
              }
            >
              {te.chip(
                te.filters[value],
                counts === null ? null : countOf(value, counts),
              )}
            </button>
          ))}
        </div>
        <div className={FIELD_CLASSES}>
          <label htmlFor={ids.source} className={SMALL_LABEL_CLASSES}>
            {te.source}
          </label>
          <select
            id={ids.source}
            value={source}
            onChange={(event) => {
              setSource(event.target.value as SourceChoice);
              setOpened(null);
            }}
            className={SELECT_CLASSES}
          >
            {(["all", ...OPS_ERROR_SOURCES] as const).map((value) => (
              <option key={value} value={value}>
                {te.sources[value]}
              </option>
            ))}
          </select>
        </div>
      </div>
      <LoadGate load={load} retry={retry}>
        {(answer) =>
          answer.groups.length === 0 ? (
            <p>
              <StateText
                tone={
                  filter === "open" || filter === "regression"
                    ? "ok"
                    : "neutral"
                }
              >
                {filter === "open"
                  ? te.empty.open
                  : filter === "regression"
                    ? te.empty.regression
                    : te.empty.other}
              </StateText>
            </p>
          ) : (
            <>
              <GroupTable
                groups={answer.groups}
                opened={opened}
                onToggle={(id) => setOpened(opened === id ? null : id)}
                refresh={refresh}
              />
              {answer.truncated ? (
                <p className={HELP_CLASSES}>
                  {te.truncated(answer.groups.length)}
                </p>
              ) : null}
            </>
          )
        }
      </LoadGate>
    </SectionFrame>
  );
}
