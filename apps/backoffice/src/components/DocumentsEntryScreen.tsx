"use client";

// The screen of a document of queue 11, « documents à contrôler » (docs/mvp/12 RG65 to RG75; 15 RG27 C1 to C3, RG36,
// RG114 to RG116; 17b §2.4 to §2.8; jalons/l4i/modele.md §5, §8; L4I-06). Opening is claiming (C1): the page calls
// POST …/claim when it appears. Three modes, as the other claimed queues: it decides (the claim is the caller's), it
// reads (a colleague holds the document: « En cours — … », never an error screen), or the document is decided. The
// frame, the claim and the calls are the queues' (`ClaimedEntryFrame`, `useClaimedEntry`): the dossier in its order,
// the decision in the column, the next document offered and opened by a click only (RUJ-T3). There is no forced
// release and no extension of the claim: reading the document again, which the frame offers, takes it again. The
// decision is the typed one of RG69: a transmission, or a refusal with a reason of the closed list; ‹v› and ‹r› open
// them and never decide. It only draws: the rules are the database's.
import type { DocumentDecision } from "@influx/contracts/backoffice-documents";
import { useState } from "react";
import { messages } from "@/messages/fr";
import { REFUSAL_REASON_ORDER } from "./agent-document-view";
import {
  decideDocument,
  openDocumentReview,
  releaseDocumentReview,
} from "./backoffice-api";
import { framedRules } from "./claimed-entry-view";
import { ClaimedEntryFrame } from "./ClaimedEntryFrame";
import {
  decidedLines,
  decisionCheck,
  DOCUMENTS_LIST,
  documentViewOf,
  entrySubtitle,
  entryTitle,
  type DocumentView,
} from "./documents-view";
import {
  DecidedBlock,
  DocumentSection,
  EffectsSection,
  ImageSection,
} from "./DocumentsBlocks";
import { DocumentsDecision, type DocumentPanel } from "./DocumentsDecision";
import {
  useClaimedEntry,
  type ClaimedApi,
  type ClaimedKeys,
} from "./use-claimed-entry";

const t = messages.documentsReview;

/** The calls of the queue, the opening read into the shape the claimed queues share; no extension of the claim. */
function apiOf(id: string): ClaimedApi<DocumentView> {
  return {
    open: async (entryId) => {
      const result = await openDocumentReview(entryId);
      return result.kind === "ok"
        ? { kind: "ok", data: documentViewOf(result.data, id) }
        : result;
    },
    release: releaseDocumentReview,
    extend: async (entryId) => {
      const result = await openDocumentReview(entryId);
      if (result.kind !== "ok") {
        return result;
      }
      const { claimExpiresAt } = result.data;
      return claimExpiresAt === null
        ? { kind: "failed", code: "conflict", issues: ["claim_not_held"] }
        : { kind: "ok", data: { claimExpiresAt } };
    },
  };
}

/** ‹v› opens the transmission and ‹r› the refusal: neither of them ever decides. */
const KEYS: ClaimedKeys<DocumentPanel> = {
  positive: "approve",
  negative: "refuse",
};

/** The words of this queue's claim and refusals (RUJ-X1), and its line of facts (RUJ-07). */
const RULES = framedRules<DocumentView>("document", entrySubtitle);

const SHORTCUTS = {
  keys: t.shortcuts.keys,
  rows: [
    ["v", t.shortcuts.approve],
    ["r", t.shortcuts.refuse],
    ["l", messages.claimedReview.shortcuts.release],
    ["Échap", messages.claimedReview.shortcuts.escape],
  ],
} as const;

export function DocumentsEntryScreen({ id }: { id: string }) {
  // the reason picked stays across every error and closed panel (RG116); giving the document back asks a
  // confirmation while one is picked (L2EU-7)
  const [reason, setReason] = useState<string | null>(null);
  const [api] = useState(() => apiOf(id));
  const entry = useClaimedEntry<DocumentView, DocumentPanel>(
    id,
    DOCUMENTS_LIST,
    api,
    KEYS,
    RULES,
    { holdsWork: () => reason !== null },
  );
  const { perform, finish, setProblem, panel, problem, busy } = entry;

  function decide(view: DocumentView, decision: DocumentDecision) {
    const checked = decisionCheck(decision, reason, REFUSAL_REASON_ORDER);
    if (!checked.ok) {
      setProblem(checked.problem);
      return;
    }
    void perform(
      decision === "approved" ? "approve" : "refuse",
      view,
      () => decideDocument(view.entry.id, checked.body),
      () => finish(view, null, decidedLines(view, decision)),
    );
  }

  return (
    <ClaimedEntryFrame
      entry={entry}
      list={DOCUMENTS_LIST}
      heading={messages.nav.documentsQueue}
      titleOf={entryTitle}
      shortcuts={SHORTCUTS}
      column={(view, mode) =>
        mode === "closed" ? (
          <DecidedBlock view={view} />
        ) : (
          <DocumentsDecision
            panel={
              panel === "approve" || panel === "refuse" || panel === "release"
                ? panel
                : null
            }
            reason={reason}
            problem={problem}
            busy={
              busy === "approve" || busy === "refuse" || busy === "release"
                ? busy
                : null
            }
            onPanel={(next) => {
              setProblem(null);
              entry.setPanel(next);
            }}
            onReason={setReason}
            onConfirm={(which) =>
              decide(view, which === "approve" ? "approved" : "rejected")
            }
            onRelease={() => entry.release(view)}
          />
        )
      }
    >
      {(view) => (
        <>
          <DocumentSection view={view} />
          <ImageSection view={view} />
          <EffectsSection />
        </>
      )}
    </ClaimedEntryFrame>
  );
}
