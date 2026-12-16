"use client";

// The decision screen of a verification request, queue 4, in either view: "Vérifications des créateurs"
// (docs/mvp/08 RG43 to RG59, RG64, RG98, CA25 to CA33; 17b §3.7; jalons/l2e/modele.md §4, §6; L2E-22) or
// "Vérifications des marques" (06 RG46 to RG52, RG61; L2E-23: its own blocks, none of the creator's pieces
// or figures). Opening is claiming: the page calls POST …/open when it appears, and the register of apps/api keeps the opening.
// Everything the decision needs is on this one screen (RG55): the request, the pieces opened one by one,
// the procedure, what the agent types, the decision. Three modes: it decides (the claim is the caller's),
// it reads (a colleague holds the request: a sentence, never an error screen, and no dossier), or the
// request is closed. RUJ-X1: the frame, the claim and the calls are the nine queues' (`ClaimedEntryFrame`,
// `useClaimedEntry`, through `use-verification-entry.ts`), with the words and the rules of queue 4. Since RUJ-08 a
// creator's request is the cadre of queue 1 (E05.5): « À savoir », then the blocks in the order of the procedure
// (08 RG43: Demande, Pièces, Ce qu'il faut constater, Ce que je constate, Écarts), the issues in the column, the
// next request offered and opened by a click only (RUJ-T3); a brand's keeps its decision in the dossier until
// RUJ-08b. It only draws: the wording and the checks are `verification-decision-view.ts`; the database and
// apps/api decide.
import type {
  VerificationOpenResponse,
  VerificationQueueView,
} from "@influx/contracts/verification";
import { useCallback } from "react";
import { messages } from "@/messages/fr";
import { ClaimedEntryFrame } from "./ClaimedEntryFrame";
import type { DecisionPanel } from "./DecisionColumn";
import { useVerificationEntry } from "./use-verification-entry";
import {
  BrandProcedureBlock,
  BrandRecordBlock,
  BrandRequestBlock,
} from "./VerificationBrandBlocks";
import { VerificationColumn } from "./VerificationColumn";
import { VerificationDecision } from "./VerificationDecision";
import { isAudience, titleOf } from "./verification-decision-view";
import {
  ClosedBlock,
  CreatorClosedSummary,
  CreatorKnowBlock,
  RequestBlock,
} from "./VerificationDossierBlocks";
import { EvidenceBlock, ProcedureBlock } from "./VerificationEvidenceBlocks";
import { VERIFICATION_VIEW_ADDRESS } from "./verification-queue-view";
import { ComparisonBlock, RecordBlock } from "./VerificationRecordBlock";
import { formatDateTime } from "./view-model";

const t = messages.verificationReview;

const SHORTCUTS = {
  keys: t.shortcuts.keys,
  rows: [
    ["v", t.shortcuts.grant],
    ["r", t.shortcuts.reject],
    ["l", t.shortcuts.release],
    ["Échap", t.shortcuts.escape],
    ["?", t.shortcuts.help],
  ],
} as const;

/** A creator's request in the cadre of queue 1 (RUJ-08): the shell lists ‹?›, the comment confirms by Ctrl + Entrée. */
const CREATOR_SHORTCUTS = {
  keys: t.shortcuts.keys,
  rows: [
    ["v", t.shortcuts.grant],
    ["r", t.shortcuts.reject],
    ["l", messages.claimedReview.shortcuts.release],
    [
      [
        messages.queueReview.shortcuts.ctrl,
        messages.queueReview.shortcuts.enter,
      ],
      messages.queueReview.shortcuts.confirm,
    ],
    ["Échap", messages.claimedReview.shortcuts.escape],
  ],
} as const;

export function VerificationEntryScreen({
  id,
  view: queue,
}: {
  id: string;
  view: VerificationQueueView;
}) {
  const list = VERIFICATION_VIEW_ADDRESS[queue];
  const entry = useVerificationEntry(id, queue, list);
  const { panel, problem, busy, evidence, setPanel, setProblem } = entry;
  const busyNow = busy !== null;
  const closePanel = useCallback(() => setPanel(null), [setPanel]);

  if (queue === "brands") {
    const decisionPanel =
      panel === "grant" || panel === "reject" || panel === "reexamine"
        ? panel
        : null;
    return (
      <ClaimedEntryFrame
        entry={entry}
        list={list}
        heading={messages.queue.verification_brands}
        titleOf={titleOf}
        subtitleOf={(view) =>
          t.subtitle(formatDateTime(view.entry.submittedAt))
        }
        shortcuts={SHORTCUTS}
      >
        {(view, mode) => (
          <>
            {mode === "closed" ? <ClosedBlock view={view} /> : null}
            <BrandRequestBlock view={view} />
            {mode === "deciding" ? (
              <>
                <BrandProcedureBlock view={view} />
                <BrandRecordBlock
                  view={view}
                  draft={entry.draft}
                  proof={entry.proof}
                  problem={panel === "force" ? null : problem}
                  onDraft={entry.setDraft}
                  onProof={entry.setProof}
                />
                <VerificationDecision
                  view={view}
                  draft={entry.draft}
                  proof={entry.proof}
                  problem={panel === "force" ? null : problem}
                  busy={busyNow}
                  busyKind={
                    busy === "grant" ||
                    busy === "reject" ||
                    busy === "reexamine"
                      ? busy
                      : null
                  }
                  panel={decisionPanel}
                  onPanel={(next) => {
                    setProblem(null);
                    setPanel(next);
                  }}
                  onDraft={entry.setDraft}
                  onOpenGrant={() => entry.openGrant(view)}
                  onGrant={() => entry.grant(view)}
                  onReject={() => entry.reject(view)}
                  onReexamine={() => entry.reexamine(view)}
                />
              </>
            ) : null}
          </>
        )}
      </ClaimedEntryFrame>
    );
  }

  // the panes of the column: the recap of the grant is the frame's « publish », the mark its facultative issue
  const columnPanel: DecisionPanel | "secondary" =
    panel === "grant"
      ? "publish"
      : panel === "reexamine"
        ? "secondary"
        : panel === "reject" || panel === "release"
          ? panel
          : null;

  function openPanel(view: VerificationOpenResponse, next: DecisionPanel) {
    if (next === "publish") {
      // the recap opens once what is typed is checked (RG115): the gesture is the hook's
      entry.openGrant(view);
      return;
    }
    setProblem(null);
    setPanel(next);
  }

  return (
    <ClaimedEntryFrame
      entry={entry}
      list={list}
      heading={messages.queue.verification_creators}
      titleOf={titleOf}
      subtitleOf={(view) => t.subtitle(formatDateTime(view.entry.submittedAt))}
      shortcuts={CREATOR_SHORTCUTS}
      logged={false}
      recordOf={(view) => `/inscrits/${view.account.id}`}
      column={(view, mode) =>
        mode === "closed" ? (
          <CreatorClosedSummary view={view} />
        ) : (
          <VerificationColumn
            view={view}
            panel={columnPanel}
            draft={entry.draft}
            problem={panel === "force" ? null : problem}
            busy={
              busy === "grant" || busy === "reject" || busy === "reexamine"
                ? "decision"
                : busy === "release"
                  ? "release"
                  : null
            }
            onPanel={(next) => openPanel(view, next)}
            onOpenReexamine={() => {
              setProblem(null);
              setPanel("reexamine");
            }}
            onClose={closePanel}
            onDraft={entry.setDraft}
            onGrant={() => entry.grant(view)}
            onReject={() => entry.reject(view)}
            onReexamine={() => entry.reexamine(view)}
            onRelease={() => entry.release(view)}
          />
        )
      }
    >
      {(view, mode) => (
        <>
          <CreatorKnowBlock view={view} />
          <RequestBlock view={view} />
          {mode === "deciding" ? (
            <>
              {isAudience(view) ? (
                <EvidenceBlock
                  view={view}
                  pieces={evidence.pieces}
                  blocked={evidence.blocked}
                  onOpen={(evidenceId) => void evidence.open(evidenceId)}
                  onClose={evidence.close}
                />
              ) : null}
              <ProcedureBlock view={view} />
              <RecordBlock
                view={view}
                draft={entry.draft}
                problem={panel === "force" ? null : problem}
                compared={entry.comparison !== null}
                busy={busyNow}
                comparing={busy === "compare"}
                onDraft={entry.setDraft}
                onCompare={() => entry.compare(view)}
              />
              {entry.comparison === null ? null : (
                <ComparisonBlock
                  view={view}
                  comparison={entry.comparison}
                  draft={entry.draft}
                />
              )}
            </>
          ) : null}
        </>
      )}
    </ClaimedEntryFrame>
  );
}
