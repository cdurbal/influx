"use client";

// The screen of a report of queue 10, « signalements » (docs/mvp/12 RG79 to RG85, RG140; 15 RG27 C1 to C3, RG36, RG114
// to RG116; 17b §2.4 to §2.8; 03 C(27); jalons/l4h/modele.md §5, §8; L4H-09). Opening is claiming (C1): the page calls
// POST …/open when it appears. Three modes, as the other claimed queues: it decides (the claim is the caller's), it
// reads (a colleague holds the report: « En cours — … », never an error screen), or the report is decided. The frame,
// the claim and the calls are the queues' (`ClaimedEntryFrame`, `useClaimedEntry`): the dossier in its order, the
// decision in the column, the next report offered and opened by a click only (RUJ-T3). There is no forced release
// and no extension of the claim: reading the report again, which the frame offers, takes it again. The decision is
// the typed one of RG84; ‹r› opens it and never decides. A report an agent may not instruct (C(27)) answers like an
// address that does not exist: the screen says the same. It only draws: the rules are the database's.
import type { ReportOutcomeCode } from "@influx/contracts/backoffice-safety";
import { useState } from "react";
import { messages } from "@/messages/fr";
import { decideReport, openReport, releaseReport } from "./backoffice-api";
import { framedRules } from "./claimed-entry-view";
import { ClaimedEntryFrame } from "./ClaimedEntryFrame";
import {
  decidedLines,
  decisionCheck,
  entrySubtitle,
  entryTitle,
  REPORTS_LIST,
  reportViewOf,
  type InfluxBlockReason,
  type ReportView,
} from "./reports-view";
import {
  CommentSection,
  DecidedBlock,
  EffectsSection,
  ReportSection,
} from "./ReportsBlocks";
import { ReportsDecision, type ReportPanel } from "./ReportsDecision";
import {
  useClaimedEntry,
  type ClaimedApi,
  type ClaimedKeys,
} from "./use-claimed-entry";

const t = messages.reportsReview;

/**
 * The calls of the queue: the opening is read into the shape the claimed queues share. The door has no extension of
 * the claim: the frame's « Prolonger » reads the report again, which keeps a claim the caller holds.
 */
const API: ClaimedApi<ReportView> = {
  open: async (id) => {
    const result = await openReport(id);
    return result.kind === "ok"
      ? { kind: "ok", data: reportViewOf(result.data) }
      : result;
  },
  release: releaseReport,
  extend: async (id) => {
    const result = await openReport(id);
    if (result.kind !== "ok") {
      return result;
    }
    const { claimExpiresAt } = result.data;
    return claimExpiresAt === null
      ? { kind: "failed", code: "conflict", issues: ["claim_not_held"] }
      : { kind: "ok", data: { claimExpiresAt } };
  },
};

/** ‹r› opens the decision: it never decides. The queue has no second decision, so ‹v› opens nothing. */
const KEYS: ClaimedKeys<ReportPanel> = {
  positive: null,
  negative: "decide",
};

/** The words of this queue's claim and refusals (RUJ-X1), and its line of facts (RUJ-07). */
const RULES = framedRules<ReportView>("report", entrySubtitle);

const SHORTCUTS = {
  keys: t.shortcuts.keys,
  rows: [
    ["r", t.shortcuts.decide],
    ["l", messages.claimedReview.shortcuts.release],
    ["Échap", messages.claimedReview.shortcuts.escape],
  ],
} as const;

export function ReportsEntryScreen({ id }: { id: string }) {
  // what is typed or picked here stays across every error and closed panel (RG116); the comment lives in the
  // draft of the frame, so that giving the report back asks a confirmation while one is typed (L2EU-7)
  const [outcome, setOutcome] = useState<ReportOutcomeCode | null>(null);
  const [blockReason, setBlockReason] = useState<InfluxBlockReason | null>(
    null,
  );
  const entry = useClaimedEntry<ReportView, ReportPanel>(
    id,
    REPORTS_LIST,
    API,
    KEYS,
    RULES,
    { holdsWork: () => outcome !== null },
  );
  const { perform, finish, draft, setDraft, setProblem, panel, problem, busy } =
    entry;

  function decide(view: ReportView) {
    const checked = decisionCheck(outcome, blockReason, draft.internalComment);
    if (!checked.ok) {
      setProblem(checked.problem);
      return;
    }
    const code = checked.body.outcomeCode;
    void perform(
      "decide",
      view,
      () => decideReport(view.entry.id, checked.body),
      () => finish(view, null, decidedLines(view, code)),
    );
  }

  return (
    <ClaimedEntryFrame
      entry={entry}
      list={REPORTS_LIST}
      heading={messages.nav.reportsQueue}
      titleOf={entryTitle}
      shortcuts={SHORTCUTS}
      column={(view, mode) =>
        mode === "closed" ? (
          <DecidedBlock view={view} />
        ) : (
          <ReportsDecision
            panel={panel === "decide" || panel === "release" ? panel : null}
            outcome={outcome}
            blockReason={blockReason}
            comment={draft.internalComment}
            problem={problem}
            busy={
              busy === "decide"
                ? "decision"
                : busy === "release"
                  ? "release"
                  : null
            }
            onPanel={(next) => {
              setProblem(null);
              entry.setPanel(next);
            }}
            onOutcome={setOutcome}
            onBlockReason={setBlockReason}
            onComment={(text) => setDraft({ ...draft, internalComment: text })}
            onConfirm={() => decide(view)}
            onRelease={() => entry.release(view)}
          />
        )
      }
    >
      {(view) => (
        <>
          <ReportSection view={view} />
          <CommentSection view={view} />
          <EffectsSection />
        </>
      )}
    </ClaimedEntryFrame>
  );
}
