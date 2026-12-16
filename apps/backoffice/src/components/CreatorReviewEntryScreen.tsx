"use client";

// The decision screen of queue 2, « Profils créateur à valider » (docs/mvp/07 RG4 to RG10, RG16, RG93 to RG98;
// 15 RG27 C1 to C8, RG36, RG114 to RG117; 17b §2.4 to §2.6; jalons/l2g/modele.md §1, §3 « 0244 »; L2G-15).
// Opening is claiming (C1): the page calls POST …/open when it appears, and the journal of apps/api keeps the
// opening, which serves layer I (handle, link, exact figures) to the holder only: the screen marks it. Three
// modes: it decides (the claim is the caller's), it reads (a colleague holds the entry: a sentence, never an
// error screen), or the entry is closed. The frame, the claim and the calls are the nine queues'
// (`ClaimedEntryFrame`, `useClaimedEntry`); since RUJ-06 it is the cadre of queue 1: the dossier in its order (E05c
// §2), the two decisions in the column, the next entry offered and opened by a click only (RUJ-T3). ‹v› and ‹r› open
// a panel and never decide. It only draws: the rules are the database's and apps/api's.
import type { CreatorRejectionReasonCode } from "@influx/contracts/creator-profile";
import type { OpenCreatorEntryResponse } from "@influx/contracts/creator-queues";
import { useCallback, useState } from "react";
import { messages } from "@/messages/fr";
import {
  extendCreatorEntryClaim,
  forceReleaseCreatorEntryClaim,
  openCreatorEntry,
  publishCreatorEntry,
  rejectCreatorEntry,
  releaseCreatorEntry,
} from "./backoffice-api";
import { framedRules } from "./claimed-entry-view";
import { ClaimedEntryFrame } from "./ClaimedEntryFrame";
import { CREATOR_REVIEW_LIST } from "./creator-queue-view";
import {
  entrySubtitle,
  entryTitle,
  publishCheck,
  publishedLines,
  rejectCheck,
  rejectedLines,
} from "./creator-review-view";
import {
  CheckBlock,
  ClosedBlock,
  KnowBlock,
  LinesBlock,
  ProfileBlock,
  VisualsBlock,
} from "./CreatorReviewBlocks";
import { CreatorReviewDecision } from "./CreatorReviewDecision";
import type { DecisionPanel } from "./DecisionColumn";
import {
  useClaimedEntry,
  type ClaimedApi,
  type ClaimedKeys,
} from "./use-claimed-entry";
import { useVisualDisplay } from "./use-visual-display";

const t = messages.creatorReview;

const API: ClaimedApi<OpenCreatorEntryResponse> = {
  open: openCreatorEntry,
  release: releaseCreatorEntry,
  extend: extendCreatorEntryClaim,
  forceRelease: forceReleaseCreatorEntryClaim,
};

/** ‹v› opens the recap of the publication, ‹r› the picker of the reason: neither decides (RG114, RG115). */
const KEYS: ClaimedKeys<"publish" | "reject"> = {
  positive: "publish",
  negative: "reject",
};

/** The words of this queue's claim and refusals (RUJ-X1), and its line of facts (RUJ-06). */
const RULES = framedRules<OpenCreatorEntryResponse>("creator", entrySubtitle);

const SHORTCUTS = {
  keys: t.shortcuts.keys,
  rows: [
    ["v", t.shortcuts.publish],
    ["r", t.shortcuts.reject],
    ["i", t.shortcuts.show],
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

export function CreatorReviewEntryScreen({ id }: { id: string }) {
  const display = useVisualDisplay(id);
  // the reason typed belongs to this screen: it stays across every error and closed panel (RG116)
  const [reasonCode, setReasonCode] =
    useState<CreatorRejectionReasonCode | null>(null);
  const entry = useClaimedEntry<OpenCreatorEntryResponse, "publish" | "reject">(
    id,
    CREATOR_REVIEW_LIST,
    API,
    KEYS,
    RULES,
    { onShow: display.requestShow, holdsWork: () => reasonCode !== null },
  );
  const { perform, finish, draft, setProblem, setPanel, panel, problem, busy } =
    entry;
  const closePanel = useCallback(() => setPanel(null), [setPanel]);

  function publish(view: OpenCreatorEntryResponse) {
    if (view.reviewToken === null) {
      return;
    }
    const checked = publishCheck(draft, view.reviewToken);
    if (!checked.ok) {
      setProblem(checked.problem);
      return;
    }
    void perform(
      "publish",
      view,
      () => publishCreatorEntry(view.entry.id, checked.body),
      (data) => finish(view, data.next, publishedLines(view, data.late)),
    );
  }

  function reject(view: OpenCreatorEntryResponse) {
    if (view.reviewToken === null) {
      return;
    }
    const checked = rejectCheck(
      draft,
      reasonCode,
      view.reasons,
      view.reviewToken,
    );
    if (!checked.ok) {
      setProblem(checked.problem);
      return;
    }
    const code = checked.body.reasonCode;
    void perform(
      "reject",
      view,
      () => rejectCreatorEntry(view.entry.id, checked.body),
      (data) => finish(view, data.next, rejectedLines(view, code, data.late)),
    );
  }

  const decisionPanel: DecisionPanel =
    panel === "publish" || panel === "reject" || panel === "release"
      ? panel
      : null;

  return (
    <ClaimedEntryFrame
      entry={entry}
      list={CREATOR_REVIEW_LIST}
      heading={messages.queue.profiles_creator}
      titleOf={entryTitle}
      subtitleOf={entrySubtitle}
      shortcuts={SHORTCUTS}
      logged={false}
      recordOf={(view) => `/inscrits/${view.account.id}`}
      column={(view, mode) =>
        mode === "closed" ? (
          <ClosedBlock view={view} />
        ) : (
          <CreatorReviewDecision
            view={view}
            panel={decisionPanel}
            draft={draft}
            reasonCode={reasonCode}
            problem={panel === "force" ? null : problem}
            busy={
              busy === "publish" || busy === "reject"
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
            onReason={setReasonCode}
            onPublish={() => publish(view)}
            onReject={() => reject(view)}
            onRelease={() => entry.release(view)}
          />
        )
      }
    >
      {(view, mode) => (
        <>
          <KnowBlock view={view} />
          <CheckBlock view={view} />
          <VisualsBlock
            view={view}
            canRead={mode === "deciding"}
            display={display}
          />
          <LinesBlock view={view} />
          <ProfileBlock view={view} />
        </>
      )}
    </ClaimedEntryFrame>
  );
}
