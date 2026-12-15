"use client";

// The decision screen of a verification request, queue 4, in either view: "Vérifications des créateurs"
// (docs/mvp/08 RG43 to RG59, RG64, RG98, CA25 to CA33; 17b §3.7; jalons/l2e/modele.md §4, §6; L2E-22) or
// "Vérifications des marques" (06 RG46 to RG52, RG61; L2E-23: its own blocks, none of the creator's pieces
// or figures). Opening is claiming: the page calls POST …/open when it appears, and the register of apps/api keeps the opening.
// Everything the decision needs is on this one screen (RG55): the request, the pieces opened one by one,
// the procedure, what the agent types, the decision. Three modes: it decides (the claim is the caller's),
// it reads (a colleague holds the request: a sentence, never an error screen, and no dossier), or the
// request is closed. RUJ-X1: the frame, the claim and the calls are the nine queues' (`ClaimedEntryFrame`,
// `useClaimedEntry`, through `use-verification-entry.ts`), with the words and the rules of queue 4; the
// dossier and the decisions are this screen's own. It only draws: the wording and the checks are
// `verification-decision-view.ts`; the database and apps/api decide. The decision stays in the dossier until RUJ.
import type { VerificationQueueView } from "@influx/contracts/verification";
import { messages } from "@/messages/fr";
import { ClaimedEntryFrame } from "./ClaimedEntryFrame";
import { useVerificationEntry } from "./use-verification-entry";
import {
  BrandProcedureBlock,
  BrandRecordBlock,
  BrandRequestBlock,
} from "./VerificationBrandBlocks";
import { VerificationDecision } from "./VerificationDecision";
import { isAudience, isBrand, titleOf } from "./verification-decision-view";
import { ClosedBlock, RequestBlock } from "./VerificationDossierBlocks";
import { EvidenceBlock, ProcedureBlock } from "./VerificationEvidenceBlocks";
import { VERIFICATION_VIEW_ADDRESS } from "./verification-queue-view";
import { RecordBlock } from "./VerificationRecordBlock";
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

export function VerificationEntryScreen({
  id,
  view: queue,
}: {
  id: string;
  view: VerificationQueueView;
}) {
  const list = VERIFICATION_VIEW_ADDRESS[queue];
  const entry = useVerificationEntry(id, queue, list);
  const { panel, problem, busy, evidence } = entry;
  const heading =
    queue === "brands"
      ? messages.queue.verification_brands
      : messages.queue.verification_creators;
  const busyNow = busy !== null;
  const decisionPanel =
    panel === "grant" || panel === "reject" || panel === "reexamine"
      ? panel
      : null;

  return (
    <ClaimedEntryFrame
      entry={entry}
      list={list}
      heading={heading}
      titleOf={titleOf}
      subtitleOf={(view) => t.subtitle(formatDateTime(view.entry.submittedAt))}
      shortcuts={SHORTCUTS}
    >
      {(view, mode) => {
        const audience = isAudience(view);
        const brand = isBrand(view);
        return (
          <>
            {mode === "closed" ? <ClosedBlock view={view} /> : null}
            {brand ? (
              <BrandRequestBlock view={view} />
            ) : (
              <RequestBlock view={view} />
            )}
            {mode === "deciding" ? (
              <>
                {audience ? (
                  <EvidenceBlock
                    view={view}
                    pieces={evidence.pieces}
                    blocked={evidence.blocked}
                    onOpen={(evidenceId) => void evidence.open(evidenceId)}
                    onClose={evidence.close}
                  />
                ) : null}
                {brand ? (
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
                  </>
                ) : (
                  <>
                    <ProcedureBlock view={view} />
                    <RecordBlock
                      view={view}
                      draft={entry.draft}
                      problem={panel === "force" ? null : problem}
                      comparison={entry.comparison}
                      busy={busyNow}
                      comparing={busy === "compare"}
                      onDraft={entry.setDraft}
                      onCompare={() => entry.compare(view)}
                    />
                  </>
                )}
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
                    entry.setProblem(null);
                    entry.setPanel(next);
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
        );
      }}
    </ClaimedEntryFrame>
  );
}
