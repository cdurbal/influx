"use client";

// The decision screen of queue 3, « Visuels de portfolio à modérer » (docs/mvp/07 RG77 to RG85, RG93, RG95 to
// RG97; 15 RG27 C1 to C8, RG36, RG114 to RG117; 17b §2.4 to §2.6; jalons/l2g/modele.md §1 points 2, 10, §3
// « 0244 »; L2G-16). The entry IS one visual. Opening is claiming (C1): the page calls POST …/open when it
// appears. Three modes: it decides (the claim is the caller's), it reads (a colleague holds the entry: a
// sentence, never an error screen), or the entry is closed. The frame, the claim and the calls are the nine queues'
// (`ClaimedEntryFrame`, `useClaimedEntry`); since RUJ-06 it is the cadre of queue 1: the dossier in its order (E05c
// §2), the two decisions in the column, the next entry offered and opened by a click only (RUJ-T3). ‹v› and ‹r› open
// a panel and never decide. It only draws: the rules are the database's and apps/api's. No mass action (Lot 6bis):
// one visual, one decision (07 RG78).
import type { PortfolioReviewReason } from "@influx/contracts/creator-queues";
import { useCallback, useState } from "react";
import { messages } from "@/messages/fr";
import {
  approvePortfolioItem,
  extendPortfolioItemClaim,
  forceReleasePortfolioItemClaim,
  openPortfolioItem,
  rejectPortfolioItem,
  releasePortfolioItem,
} from "./backoffice-api";
import { framedRules } from "./claimed-entry-view";
import { ClaimedEntryFrame } from "./ClaimedEntryFrame";
import { PORTFOLIO_REVIEW_LIST } from "./portfolio-queue-view";
import {
  approveCheck,
  approvedLines,
  entrySubtitle,
  entryTitle,
  rejectCheck,
  rejectedLines,
  type PortfolioReviewView,
} from "./portfolio-review-view";
import {
  CaptionBlock,
  ClosedBlock,
  FactsBlock,
  KnowBlock,
  VisualAndGridBlock,
} from "./PortfolioReviewBlocks";
import type { DecisionPanel } from "./DecisionColumn";
import { PortfolioReviewDecision } from "./PortfolioReviewDecision";
import {
  useClaimedEntry,
  type ClaimedApi,
  type ClaimedKeys,
} from "./use-claimed-entry";
import { useVisualDisplay } from "./use-visual-display";

const t = messages.portfolioReview;

const API: ClaimedApi<PortfolioReviewView> = {
  open: openPortfolioItem,
  release: releasePortfolioItem,
  extend: extendPortfolioItemClaim,
  forceRelease: forceReleasePortfolioItemClaim,
};

/** ‹v› opens the recap of the approval, ‹r› the picker of the reason: neither decides (RG114, RG115). */
const KEYS: ClaimedKeys<"publish" | "reject"> = {
  positive: "publish",
  negative: "reject",
};

/** The words of this queue's claim and refusals (RUJ-X1), and its line of facts (RUJ-06). */
const RULES = framedRules<PortfolioReviewView>("portfolio", entrySubtitle);

const SHORTCUTS = {
  keys: t.shortcuts.keys,
  rows: [
    ["v", t.shortcuts.approve],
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

export function PortfolioReviewEntryScreen({ id }: { id: string }) {
  const display = useVisualDisplay(id);
  // the reason picked belongs to this screen: it stays across every error and closed panel (RG116)
  const [reasonCode, setReasonCode] = useState<
    PortfolioReviewReason["code"] | null
  >(null);
  const entry = useClaimedEntry<PortfolioReviewView, "publish" | "reject">(
    id,
    PORTFOLIO_REVIEW_LIST,
    API,
    KEYS,
    RULES,
    { onShow: display.requestShow, holdsWork: () => reasonCode !== null },
  );
  const { perform, finish, draft, setProblem, setPanel, panel, problem, busy } =
    entry;
  const closePanel = useCallback(() => setPanel(null), [setPanel]);

  function approve(view: PortfolioReviewView) {
    if (view.reviewToken === null) {
      return;
    }
    const checked = approveCheck(draft, view.reviewToken);
    if (!checked.ok) {
      setProblem(checked.problem);
      return;
    }
    void perform(
      "approve",
      view,
      () => approvePortfolioItem(view.item.id, checked.body),
      (data) => finish(view, data.next, approvedLines(view, data.late)),
    );
  }

  function reject(view: PortfolioReviewView) {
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
      () => rejectPortfolioItem(view.item.id, checked.body),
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
      list={PORTFOLIO_REVIEW_LIST}
      heading={messages.queue.portfolio_moderation}
      titleOf={entryTitle}
      subtitleOf={entrySubtitle}
      shortcuts={SHORTCUTS}
      recordOf={(view) => `/inscrits/${view.account.id}`}
      column={(view, mode) =>
        mode === "closed" ? (
          <ClosedBlock view={view} />
        ) : (
          <PortfolioReviewDecision
            view={view}
            shown={display.shownIds.includes(view.item.id)}
            panel={decisionPanel}
            draft={draft}
            reasonCode={reasonCode}
            problem={panel === "force" ? null : problem}
            busy={
              busy === "approve" || busy === "reject"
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
            onApprove={() => approve(view)}
            onReject={() => reject(view)}
            onRelease={() => entry.release(view)}
          />
        )
      }
    >
      {(view, mode) => (
        <>
          <KnowBlock view={view} />
          <VisualAndGridBlock
            view={view}
            canRead={mode === "deciding"}
            display={display}
          />
          <CaptionBlock view={view} />
          <FactsBlock view={view} />
        </>
      )}
    </ClaimedEntryFrame>
  );
}
