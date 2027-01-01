"use client";

// « Réseaux sociaux connectés » of the record of a creator (SAI-06; jalons/sai/ecrans.md §1, modele.md §3, §4; 17b §3.6;
// 15 RG63 to RG70; D34, D120): after « Réseaux et audience », in the same identified view. One row per connection: its
// state in words and in a badge (never a colour alone), its last synchronisation and its five last jobs in a fold, the
// declared figures and the official ones side by side with their date and their source (no gap computed), the Trust
// and Performance scores exactly as served (« Non vérifié » or « Pas encore calculable » for a score without a value,
// never 0) with the fold that explains them. « Resynchroniser » asks for a confirmation, shows the request in progress
// and reads a 429 and a 409 in words; it queues a job, it never calls the network (modele §4). The signals of T6 and
// their classification are in AccountSocialSignals.tsx. The block is read once per opening, a logged read, and again
// after its own gestures. Words and rules: account-social-view.ts; nothing is decided or computed here.
import type { AccountCreator } from "@influx/contracts/backoffice-accounts";
import type {
  AccountSocialResponse,
  SocialRecordConnection,
} from "@influx/contracts/backoffice-social";
import { useEffect, useId, useRef, useState } from "react";
import { messages } from "@/messages/fr";
import { ActionFeedback } from "./ActionFeedback";
import {
  canResync,
  connectionStateOf,
  figuresOf,
  jobsOf,
  lastSyncWords,
  networkName,
  resyncDoneWords,
  resyncRefusal,
  scoresOf,
  socialArrivalOf,
  type FigureSideView,
  type ScoreView,
} from "./account-social-view";
import { SocialSignals } from "./AccountSocialSignals";
import { requestSocialSync } from "./backoffice-api";
import {
  SOCIAL_RECORD_ANCHOR,
  SOCIAL_SIGNALS_ANCHOR,
} from "./contact-detections-view";
import { ErrorNotice } from "./ErrorNotice";
import { ANCHOR_TARGET_CLASSES } from "./shell-classes";
import { Button } from "./ui/Button";
import { DenseTable } from "./ui/DenseTable";
import { Disclosure } from "./ui/Disclosure";
import { IdentifiedMark, IdentifiedView } from "./ui/IdentifiedView";
import { Section } from "./ui/Section";
import { Skeleton } from "./ui/Skeleton";
import { StatusBadge } from "./ui/StatusBadge";
import { useAction } from "./use-action";
import type { Part } from "./use-account-record";

const t = messages.accountSocial;

const HELP_CLASSES = "text-xs text-text-secondary";
const LABEL_CLASSES = "text-xs font-semibold text-text-tertiary";
const CELL_CLASSES = "flex flex-col gap-1 whitespace-normal";
/** The six columns share the main column of the record: cells at 8 px, as « Réseaux et audience » (RUKU-1). */
const TABLE_CLASSES = "[--spacing-bo-cell-x:var(--spacing-2)]";

function FigureSide({ side }: { side: FigureSideView }) {
  return (
    <div className="flex flex-col gap-(--size-nudge)">
      <span className={LABEL_CLASSES}>{side.heading}</span>
      {side.empty === null ? (
        side.lines.map((line) => (
          <span key={line} className="tabular-nums">
            {line}
          </span>
        ))
      ) : (
        <span className="text-text-secondary">{side.empty}</span>
      )}
    </div>
  );
}

function ScoreCell({ score }: { score: ScoreView }) {
  return (
    <span className={CELL_CLASSES}>
      {score.value === null ? null : (
        <span className="font-semibold tabular-nums">{score.value}</span>
      )}
      {score.status === null ? null : (
        <span
          className={
            score.value === null ? "text-text-secondary" : HELP_CLASSES
          }
        >
          {score.status}
        </span>
      )}
      {score.confidence === null ? null : (
        <span className={HELP_CLASSES}>{score.confidence}</span>
      )}
      {score.period === null ? null : (
        <span className={`${HELP_CLASSES} tabular-nums`}>{score.period}</span>
      )}
    </span>
  );
}

/** « Resynchroniser »: a confirmation, the request in progress, then the next possible instant or the refusal in words. */
function ResyncGesture({
  connection,
  running,
  onRequested,
}: {
  connection: SocialRecordConnection;
  running: boolean;
  onRequested: () => void;
}) {
  const action = useAction();
  const retryAfter = useRef<number | undefined>(undefined);
  const opener = useRef<HTMLButtonElement>(null);
  const confirmButton = useRef<HTMLButtonElement>(null);
  const reasonId = useId();
  const [asking, setAsking] = useState(false);
  const [done, setDone] = useState<string | null>(null);
  const network = networkName(connection);

  useEffect(() => {
    if (asking) {
      confirmButton.current?.focus();
    }
  }, [asking]);

  function confirm() {
    if (action.busy) {
      return;
    }
    void action.run(
      async () => {
        const result = await requestSocialSync(connection.connectionId);
        retryAfter.current =
          result.kind === "failed" ? result.retryAfterSeconds : undefined;
        return result;
      },
      (data) => {
        setAsking(false);
        setDone(resyncDoneWords(data.nextAvailableAt));
        requestAnimationFrame(() => opener.current?.focus());
        onRequested();
      },
      (code) => resyncRefusal(code, retryAfter.current),
    );
  }

  return (
    <div className="flex flex-col gap-2" data-social-resync="">
      <div>
        <Button
          ref={opener}
          type="button"
          variant="secondary"
          aria-label={t.resync.actionName(network)}
          aria-expanded={asking}
          disabledReason={done !== null || running ? reasonId : undefined}
          onClick={() => {
            action.clear();
            setDone(null);
            setAsking(true);
          }}
        >
          {t.resync.action}
        </Button>
      </div>
      {done !== null || running ? (
        <p id={reasonId} className={HELP_CLASSES} role="status">
          {done ?? messages.accountSocial.state.running}
        </p>
      ) : null}
      {asking ? (
        <div className="flex flex-col gap-2" data-social-panel="resync">
          <p className="text-sm text-text-primary">
            {t.resync.confirm(network)}
          </p>
          <ActionFeedback action={action} />
          <div className="flex flex-wrap gap-3">
            <Button
              ref={confirmButton}
              type="button"
              busy={action.busy}
              busyLabel={t.resync.busy}
              onClick={confirm}
            >
              {t.resync.confirmYes}
            </Button>
            <Button
              type="button"
              variant="text"
              onClick={() => {
                action.clear();
                setAsking(false);
                opener.current?.focus();
              }}
            >
              {t.resync.cancel}
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function RowExtras({
  connection,
  social,
  readOnly,
  onRequested,
}: {
  connection: SocialRecordConnection;
  social: AccountSocialResponse;
  readOnly: boolean;
  onRequested: () => void;
}) {
  const jobs = jobsOf(connection, social.jobs);
  const scores = scoresOf(connection, social);
  const state = connectionStateOf(connection, social.jobs);
  const explained = [
    {
      key: "trust",
      title: t.scores.explainTrust,
      reasons: scores.trust.reasons,
    },
    {
      key: "performance",
      title: t.scores.explainPerformance,
      reasons: scores.performance.reasons,
    },
  ].filter((group) => group.reasons.length > 0);
  return (
    <div className="flex flex-col gap-2">
      {jobs.length === 0 ? null : (
        <Disclosure variant="fold" summary={t.sync.recent(jobs.length)}>
          <ul className="flex flex-col gap-1 text-sm text-text-secondary">
            {jobs.map((job) => (
              <li key={job.key}>
                {job.line}
                {job.cause === null ? null : ` · ${job.cause}`}
              </li>
            ))}
          </ul>
        </Disclosure>
      )}
      {explained.length === 0 ? null : (
        <Disclosure variant="fold" summary={t.scores.explain}>
          <div className="flex flex-col gap-2 text-sm text-text-secondary">
            {explained.map((group) => (
              <div key={group.key}>
                <p className={LABEL_CLASSES}>{group.title}</p>
                <ul className="list-disc pl-6">
                  {group.reasons.map((reason) => (
                    <li key={reason}>{reason}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </Disclosure>
      )}
      {readOnly || !canResync(connection) ? null : (
        <ResyncGesture
          connection={connection}
          running={state.running !== null}
          onRequested={onRequested}
        />
      )}
    </div>
  );
}

export function AccountSocialBlock({
  social,
  declared,
  holdsCreator,
  readOnly,
  onReload,
}: {
  social: Part<AccountSocialResponse>;
  /** The lines of « Réseaux et audience »: the declared figures that stand beside the official ones. */
  declared: AccountCreator["networks"];
  /** The caller is the commercial who holds the creator. */
  holdsCreator: boolean;
  readOnly: boolean;
  /** A gesture was recorded: the record reads this block again, one more logged read. */
  onReload: () => void;
}) {
  const data = social.kind === "ok" ? social.data : null;
  const titleRef = useRef<HTMLHeadingElement>(null);
  const signalsRef = useRef<HTMLHeadingElement>(null);
  const arrived = useRef(false);
  const signalsRendered =
    data !== null && (data.connections.length > 0 || data.signals.length > 0);

  // An alert link lands here (SAIU-1): once, when the block leaves `loading` (its anchors then exist).
  useEffect(() => {
    if (arrived.current) {
      return;
    }
    const arrival = socialArrivalOf(
      window.location.hash,
      social.kind,
      signalsRendered,
    );
    if (arrival === null) {
      return;
    }
    arrived.current = true;
    const target =
      arrival === "signals"
        ? document.getElementById(SOCIAL_SIGNALS_ANCHOR.slice(1))
        : document.getElementById(SOCIAL_RECORD_ANCHOR.slice(1));
    target?.scrollIntoView({ block: "start" });
    (arrival === "signals" ? signalsRef : titleRef).current?.focus({
      preventScroll: true,
    });
  }, [social.kind, signalsRendered]);

  return (
    <Section
      id={SOCIAL_RECORD_ANCHOR.slice(1)}
      titleRef={titleRef}
      className={ANCHOR_TARGET_CLASSES}
      title={
        <>
          {t.title}
          <IdentifiedMark
            label={messages.queueReview.parenthesized(
              messages.accountCreator.markLabel,
            )}
          />
        </>
      }
      variant="bo"
      busy={social.kind === "loading"}
      data-record-section="social"
    >
      {social.kind === "loading" ? (
        <Skeleton shape="card" label={t.loading} />
      ) : null}
      {social.kind === "error" ? (
        <div className="flex flex-col items-start gap-2">
          <ErrorNotice>{t.failed}</ErrorNotice>
          <Button type="button" variant="secondary" onClick={onReload}>
            {t.retry}
          </Button>
        </div>
      ) : null}
      {data === null ? null : (
        <IdentifiedView
          variant="block"
          label={t.identifiedLabel}
          hat={t.hat}
          note={t.note}
        >
          {data.connections.length === 0 ? (
            <p className="text-sm text-text-secondary">{t.none}</p>
          ) : (
            <DenseTable
              caption={t.tableLabel}
              framed
              surface="identified"
              className={TABLE_CLASSES}
              columns={[
                { id: "network", label: t.columns.network },
                { id: "state", label: t.columns.state },
                { id: "sync", label: t.columns.sync },
                { id: "figures", label: t.columns.figures },
                { id: "trust", label: t.columns.trust },
                { id: "performance", label: t.columns.performance },
              ]}
              rows={data.connections.map((connection) => {
                const state = connectionStateOf(connection, data.jobs);
                const figures = figuresOf(connection, data, declared);
                const scores = scoresOf(connection, data);
                return {
                  id: connection.connectionId,
                  attributes: { "data-social-connection": connection.status },
                  cells: [
                    <span
                      key="network"
                      className="font-semibold whitespace-normal"
                    >
                      {networkName(connection)}
                    </span>,
                    <span key="state" className={CELL_CLASSES}>
                      <StatusBadge tone={state.tone}>{state.label}</StatusBadge>
                      {state.running === null ? null : (
                        <StatusBadge tone="info">{state.running}</StatusBadge>
                      )}
                    </span>,
                    <span key="sync" className="whitespace-normal tabular-nums">
                      {lastSyncWords(connection)}
                    </span>,
                    <span key="figures" className={CELL_CLASSES}>
                      <FigureSide side={figures.declared} />
                      <FigureSide side={figures.official} />
                      {figures.gap ? (
                        <StatusBadge tone="warning">
                          {t.figures.gap}
                        </StatusBadge>
                      ) : null}
                    </span>,
                    <ScoreCell key="trust" score={scores.trust} />,
                    <ScoreCell key="performance" score={scores.performance} />,
                  ],
                  note: (
                    <RowExtras
                      connection={connection}
                      social={data}
                      readOnly={readOnly}
                      onRequested={onReload}
                    />
                  ),
                };
              })}
              state="ready"
            />
          )}
          {data.connections.length === 0 && data.signals.length === 0 ? null : (
            <SocialSignals
              signals={data.signals}
              holdsCreator={holdsCreator}
              readOnly={readOnly}
              onReviewed={onReload}
              headingRef={signalsRef}
            />
          )}
        </IdentifiedView>
      )}
    </Section>
  );
}
