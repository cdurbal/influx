"use client";

// The screen of a request of queue 9, « sélection par l'équipe INFLUXX » (docs/mvp/10 RG61, RG84; 15 RG27 C1 to
// C3, RG36, RG114 to RG116; 17b §2.4 to §2.6, I13; jalons/l3g/modele.md §5, §8; l3g-fiche invariants 8, 11, 12, 13;
// L3G-13). Opening is claiming (C1): the page calls POST …/open when it appears; the journal of apps/api keeps the
// opening, which serves the criteria and the message to the holder of the live claim. Three modes, as the other
// claimed queues: it decides (the claim is the caller's), it reads (a colleague holds the request: « En cours —
// … », never an error screen), or the request is closed. The frame, the claim and the calls are the nine queues'
// (`ClaimedEntryFrame`, `useClaimedEntry`); since RUJ-07 it is the cadre of queue 1: the dossier in its order (E05c
// §2), the decision in the column, the next request offered and opened by a click only (RUJ-T3). There is no forced
// release here (modele §5). The decision is the closure by a reason of the closed list; ‹r› opens it and never
// decides. Or the proposal (L4E-06): « Prendre en charge et proposer » opens the search of the request's campaign with
// the request, and the send of its panel closes the request by the batch it opened (l4e/modele.md §5). The closure
// by a reason writes nothing to the outbox, to `matching.*` nor to a creator (D45, RG8). It only draws: the rules
// are the database's.
import type { TeamSelectionCloseReason } from "@influx/contracts/backoffice-queues";
import { useState } from "react";
import { messages } from "@/messages/fr";
import {
  closeTeamSelectionEntry,
  extendTeamSelectionEntryClaim,
  openTeamSelectionEntry,
  releaseTeamSelectionEntry,
} from "./backoffice-api";
import { framedRules } from "./claimed-entry-view";
import { ClaimedEntryFrame } from "./ClaimedEntryFrame";
import { accountHref } from "./campaign-record-view";
import {
  closedLines,
  closeCheck,
  entrySubtitle,
  entryTitle,
  proposeHrefOf,
  TEAM_SELECTION_LIST,
  teamSelectionViewOf,
  type TeamSelectionView,
} from "./team-selection-view";
import {
  ClosureBlock,
  CriteriaSection,
  MessageSection,
  RequestSection,
} from "./TeamSelectionBlocks";
import {
  TeamSelectionDecision,
  type TeamSelectionPanel,
} from "./TeamSelectionDecision";
import {
  useClaimedEntry,
  type ClaimedApi,
  type ClaimedKeys,
} from "./use-claimed-entry";

const t = messages.teamSelectionReview;

/** The calls of the queue: the opening is read into the shape the claimed queues share; no forced release. */
const API: ClaimedApi<TeamSelectionView> = {
  open: async (id) => {
    const result = await openTeamSelectionEntry(id);
    return result.kind === "ok"
      ? { kind: "ok", data: teamSelectionViewOf(result.data) }
      : result;
  },
  release: releaseTeamSelectionEntry,
  extend: extendTeamSelectionEntryClaim,
};

/** ‹r› opens the closure: it never decides. The queue has no second decision, so ‹v› opens nothing. */
const KEYS: ClaimedKeys<TeamSelectionPanel> = {
  positive: null,
  negative: "close",
};

/** The words of this queue's claim and refusals (RUJ-X1), and its line of facts (RUJ-07). */
const RULES = framedRules<TeamSelectionView>("teamSelection", entrySubtitle);

const SHORTCUTS = {
  keys: t.shortcuts.keys,
  rows: [
    ["r", t.shortcuts.close],
    ["l", messages.claimedReview.shortcuts.release],
    ["Échap", messages.claimedReview.shortcuts.escape],
  ],
} as const;

export function TeamSelectionEntryScreen({ id }: { id: string }) {
  // what is typed or picked here stays across every error and closed panel (RG116); the comment lives in the
  // draft of the frame, so that giving the request back asks a confirmation while one is typed (L2EU-7)
  const [reasonCode, setReasonCode] = useState<TeamSelectionCloseReason | null>(
    null,
  );
  const entry = useClaimedEntry<TeamSelectionView, TeamSelectionPanel>(
    id,
    TEAM_SELECTION_LIST,
    API,
    KEYS,
    RULES,
    { holdsWork: () => reasonCode !== null },
  );
  const { perform, finish, draft, setDraft, setProblem, panel, problem, busy } =
    entry;

  function close(view: TeamSelectionView) {
    const checked = closeCheck(reasonCode, draft.internalComment);
    if (!checked.ok) {
      setProblem(checked.problem);
      return;
    }
    const code = checked.body.reasonCode;
    void perform(
      "close",
      view,
      () => closeTeamSelectionEntry(view.entry.id, checked.body),
      (data) => finish(view, data.next, closedLines(view, code)),
    );
  }

  return (
    <ClaimedEntryFrame
      entry={entry}
      list={TEAM_SELECTION_LIST}
      heading={messages.queue.team_selection}
      titleOf={entryTitle}
      shortcuts={SHORTCUTS}
      recordOf={(view) => accountHref(view.request.advertiserAccountId)}
      column={(view, mode) =>
        mode === "closed" ? (
          <ClosureBlock view={view} />
        ) : (
          <TeamSelectionDecision
            panel={panel === "close" || panel === "release" ? panel : null}
            reasonCode={reasonCode}
            note={draft.internalComment}
            problem={problem}
            proposeHref={proposeHrefOf(view.request)}
            busy={
              busy === "close"
                ? "decision"
                : busy === "release"
                  ? "release"
                  : null
            }
            onPanel={(next) => {
              setProblem(null);
              entry.setPanel(next);
            }}
            onReason={setReasonCode}
            onNote={(text) => setDraft({ ...draft, internalComment: text })}
            onConfirm={() => close(view)}
            onRelease={() => entry.release(view)}
          />
        )
      }
    >
      {(view) => (
        <>
          <RequestSection view={view} />
          <CriteriaSection view={view} />
          <MessageSection view={view} />
        </>
      )}
    </ClaimedEntryFrame>
  );
}
