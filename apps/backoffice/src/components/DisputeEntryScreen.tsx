"use client";

// The decision screen of a contest, queue 5 (docs/mvp/08 RG77, CA52, CA53, RG98; 15 RG27 C1 to C8; 17b
// §2.7; jalons/l2f/modele.md §1 points 9 and 10, §5; L2F-19). Opening is claiming: the page calls POST
// …/open when it appears, and the register of apps/api keeps the opening. Three modes: it decides (the claim
// is the caller's), it reads (a colleague holds the contest, or the caller decided what is contested and
// another person judges it: a sentence, never an error screen, and no dossier), or the contest is closed.
// The screen is the cadre of queue 1 (E05.7, RUJ-09): the dossier in its order (the contest, the decision
// contested, the pieces of the refusal), in the identified view (C62) once served; the two issues in the column
// (`DisputeColumn`); the next entry offered and opened by a click only (RUJ-T3). It only draws.
import type { DisputeOpenResponse } from "@influx/contracts/verification";
import { useCallback, useState } from "react";
import { messages } from "@/messages/fr";
import {
  openDisputeEntry,
  overturnDisputeEntry,
  readDisputeEvidence,
  releaseDisputeEntry,
  extendDisputeEntryClaim,
  forceReleaseDisputeEntryClaim,
  upholdDisputeEntry,
} from "./backoffice-api";
import { framedRules } from "./claimed-entry-view";
import { ClaimedEntryFrame } from "./ClaimedEntryFrame";
import { DisputeColumn } from "./DisputeColumn";
import {
  ContestBlock,
  ContestedDecisionBlock,
  DisputeClosedSummary,
  DisputeEvidenceBlock,
} from "./DisputeDossierBlocks";
import {
  overturnCheck,
  overturnedNotice,
  overturnTargetOf,
  upheldNotice,
  upholdCheck,
  upholdReasonsOf,
  type DisputePanel,
} from "./dispute-decision-view";
import {
  useClaimedEntry,
  type ClaimedApi,
  type ClaimedKeys,
} from "./use-claimed-entry";
import { useVerificationEvidence } from "./use-verification-evidence";
import { levelWords, networkWords } from "./verification-queue-view";
import { formatDateTime } from "./view-model";

const t = messages.disputeReview;
const LIST = "/files/contestations";

const API: ClaimedApi<DisputeOpenResponse> = {
  open: openDisputeEntry,
  release: releaseDisputeEntry,
  extend: extendDisputeEntryClaim,
  forceRelease: forceReleaseDisputeEntryClaim,
};

/** ‹v› opens the overturn (the outcome that gives the badge back), ‹r› the confirmation of the decision. */
const KEYS: ClaimedKeys<DisputePanel> = {
  positive: "overturn",
  negative: "uphold",
};

/** The words of this queue's claim and refusals (RUJ-X1), and its line of facts (RUJ-09). */
const RULES = framedRules<DisputeOpenResponse>("dispute", (view) =>
  t.subtitle(formatDateTime(view.entry.submittedAt)),
);

const SHORTCUTS = {
  keys: t.shortcuts.keys,
  rows: [
    ["v", t.shortcuts.overturn],
    ["r", t.shortcuts.uphold],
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

export function DisputeEntryScreen({ id }: { id: string }) {
  // the motive picked belongs to this screen: it stays across every error and closed panel (RG116)
  const [outcomeCode, setOutcomeCode] = useState<string | null>(null);
  const entry = useClaimedEntry<DisputeOpenResponse, DisputePanel>(
    id,
    LIST,
    API,
    KEYS,
    RULES,
    { holdsWork: () => outcomeCode !== null },
  );
  const evidence = useVerificationEvidence(id, readDisputeEvidence);
  const { perform, finish, draft, setProblem, setPanel, panel, problem, busy } =
    entry;
  const closePanel = useCallback(() => setPanel(null), [setPanel]);

  function uphold(view: DisputeOpenResponse) {
    if (view.reviewToken === null) {
      return;
    }
    const checked = upholdCheck(
      draft,
      outcomeCode,
      upholdReasonsOf(view),
      view.reviewToken,
    );
    if (!checked.ok) {
      setProblem(checked.problem);
      return;
    }
    void perform(
      "uphold",
      view,
      () => upholdDisputeEntry(view.entry.id, checked.body),
      (data) => finish(view, data.next, upheldNotice(view, data.late)),
    );
  }

  function overturn(view: DisputeOpenResponse) {
    const target = overturnTargetOf(view);
    if (view.reviewToken === null || target === null) {
      return;
    }
    const checked = overturnCheck(target, draft, view.reviewToken);
    if (!checked.ok) {
      setProblem(checked.problem);
      return;
    }
    void perform(
      "overturn",
      view,
      () => overturnDisputeEntry(view.entry.id, checked.body),
      (data) => finish(view, data.next, overturnedNotice(view, data.late)),
    );
  }

  return (
    <ClaimedEntryFrame
      entry={entry}
      list={LIST}
      heading={messages.queue.verification_disputes}
      titleOf={(view) =>
        t.title(
          messages.disputeQueue.kinds[view.entry.kind],
          networkWords(view.entry.networkCode),
          levelWords(view.entry.level),
        )
      }
      shortcuts={SHORTCUTS}
      // the hat of the identified view says the logged read, once the dossier is served (B §4)
      logged={
        entry.screen.kind !== "ready" || entry.screen.view.dossier === null
      }
      recordOf={(view) => `/inscrits/${view.account.id}`}
      column={(view, mode) =>
        mode === "closed" ? (
          <DisputeClosedSummary view={view} />
        ) : (
          <DisputeColumn
            view={view}
            panel={panel === "force" ? null : panel}
            draft={draft}
            outcomeCode={outcomeCode}
            problem={panel === "force" ? null : problem}
            busy={
              busy === "uphold" || busy === "overturn"
                ? "decision"
                : busy === "release"
                  ? "release"
                  : null
            }
            onPanel={(next) => {
              setProblem(null);
              setPanel(next);
            }}
            onClose={closePanel}
            onDraft={entry.setDraft}
            onOutcome={setOutcomeCode}
            onUphold={() => uphold(view)}
            onOverturn={() => overturn(view)}
            onRelease={() => entry.release(view)}
          />
        )
      }
    >
      {(view, mode) => (
        <>
          <ContestBlock view={view} />
          <ContestedDecisionBlock view={view} />
          {mode === "deciding" &&
          overturnTargetOf(view) === "refusal_audience" ? (
            <DisputeEvidenceBlock
              view={view}
              pieces={evidence.pieces}
              blocked={evidence.blocked}
              onOpen={(evidenceId) => void evidence.open(evidenceId)}
              onClose={evidence.close}
            />
          ) : null}
        </>
      )}
    </ClaimedEntryFrame>
  );
}
