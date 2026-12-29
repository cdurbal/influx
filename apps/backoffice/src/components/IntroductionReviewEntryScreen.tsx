"use client";

// The decision screen of an introduction of queue 8 (docs/mvp/11 RG27 to RG37; 13 RG32, RG33, RG41 to RG47, RG83;
// 15 RG27 C1, C2, RG114 to RG116; 17b §2.5, §2.6, §3.1, I10; archives/jalons/l4c/modele.md §2, §3, §6, §7; l4c-fiche
// invariants 8, 10; L4C-05, L4C-06). Opening is claiming (C1): the page calls POST …/open when it appears; the
// journal of apps/api keeps the opening (`introduction.reviewed`) and serves the whole file to the holder of the live
// claim. Three modes, as the other claimed queues: it decides (the claim is the caller's), it reads (a colleague holds
// it, named, never an error screen, no action) or the introduction is already decided (an approved one may be
// reassigned, modele §7). The frame, the claim and the calls are the claimed queues' (`ClaimedEntryFrame`,
// `useClaimedEntry`). ‹v› approves at once when nothing is revealed (RG44) and opens the irreversible dialog when the
// parties sought each other; R follows when the API asks it. ‹r› opens the reasons of the origin. Once decided, the
// next entry is offered and opened by the agent's click only (D109). It only draws: the rules are the database's. No
// amount, no tariff anywhere (D48, D78).
import type { IntroductionOrigin } from "@influx/contracts/backoffice-introductions";
import { useCallback, useEffect, useState } from "react";
import { useWindowSize } from "@/lib/small-window";
import { messages } from "@/messages/fr";
import {
  approveIntroductionEntry,
  extendIntroductionEntryClaim,
  forceReleaseIntroductionClaim,
  openIntroductionEntry,
  readIntroductionReasons,
  rejectIntroductionEntry,
  releaseIntroductionEntry,
  searchIntroductionEntries,
} from "./backoffice-api";
import { claimedModeOf, framedRules } from "./claimed-entry-view";
import { ClaimedEntryFrame } from "./ClaimedEntryFrame";
import { proposalActViewOf } from "./proposal-act-view";
import { ProposalWithdraw } from "./ProposalWithdraw";
import {
  approvedLines,
  approveStepOf,
  nextIntroductionOf,
  rejectCheck,
  rejectedLines,
  revealsOnApproval,
} from "./introduction-decision-view";
import { IntroductionPhoneDecision } from "./IntroductionPhoneDecision";
import { revealAfterRefusal } from "./phone-view";
import {
  IntroductionDecision,
  IntroductionReassign,
  RevealDialog,
  type ReasonsState,
  type RevealStep,
} from "./IntroductionReviewDecision";
import {
  AlertsSection,
  BrandSection,
  CreatorSection,
  SituationSection,
  WrittenSection,
} from "./IntroductionReviewBlocks";
import {
  entryTitle,
  INTRODUCTION_LIST,
  introductionFacts,
  entrySubtitle,
  introductionViewOf,
  statusWords,
  type IntroductionReviewView,
} from "./introduction-review-view";
import { Notice } from "./ui/Notice";
import {
  useClaimedEntry,
  type ClaimedApi,
  type ClaimedKeys,
} from "./use-claimed-entry";

const t = messages.introductionReview;

/** The calls of the queue: the opening is read into the shape the claimed queues share (it names no entry when closed). */
function apiOf(): ClaimedApi<IntroductionReviewView> {
  return {
    open: async (id) => {
      const result = await openIntroductionEntry(id);
      return result.kind === "ok"
        ? { kind: "ok", data: introductionViewOf(result.data, id) }
        : result;
    },
    release: releaseIntroductionEntry,
    extend: extendIntroductionEntryClaim,
    forceRelease: forceReleaseIntroductionClaim,
  };
}

const API = apiOf();

/** The words of this queue's claim and refusals, and its line of facts (the claim and the lateness say themselves). */
const RULES = {
  ...framedRules<IntroductionReviewView>("introduction", entrySubtitle),
  factsOf: introductionFacts,
};

const SHORTCUTS = {
  keys: t.decision.shortcuts.keys,
  rows: [
    ["v", t.decision.shortcuts.approve],
    ["r", t.decision.shortcuts.reject],
    ["l", messages.claimedReview.shortcuts.release],
    ["Échap", messages.claimedReview.shortcuts.escape],
  ],
} as const;

/** The entry offered once this one is decided: the first of the queue that no colleague holds. */
async function nextOf(currentId: string) {
  const list = await searchIntroductionEntries({});
  return list.kind === "ok"
    ? nextIntroductionOf(list.data.items, currentId)
    : null;
}

export function IntroductionReviewEntryScreen({ id }: { id: string }) {
  // what is picked here belongs to this screen: it stays across every error and closed panel (RG116), and across the
  // window growing or shrinking: only the drawing of the decision changes with it (D58)
  const phone = useWindowSize() === "small";
  const [reasonCode, setReasonCode] = useState<string | null>(null);
  const [reveal, setReveal] = useState<RevealStep | null>(null);
  const [reasons, setReasons] = useState<{
    origin: IntroductionOrigin;
    state: ReasonsState;
  } | null>(null);

  // ‹v› is the button's own gesture: it approves, or opens the dialog of a reveal (never a reveal in one gesture)
  const keys: ClaimedKeys<"reject", IntroductionReviewView> = {
    positive: (view) => positive(view),
    negative: "reject",
  };
  const entry = useClaimedEntry<IntroductionReviewView, "reject">(
    id,
    INTRODUCTION_LIST,
    API,
    keys,
    RULES,
    {
      holdsWork: () => reasonCode !== null,
      onReopen: () => setReveal(null),
    },
  );
  const { perform, finish, draft, setProblem, setPanel, panel, problem, busy } =
    entry;
  const closePanel = useCallback(() => setPanel(null), [setPanel]);

  // The reasons of the origin, read once the entry is decided here (13 RG83, 11 RG92).
  const ready = entry.screen.kind === "ready" ? entry.screen.view : null;
  const origin =
    ready !== null && claimedModeOf(ready) === "deciding"
      ? (ready.case?.origin ?? null)
      : null;
  useEffect(() => {
    if (origin === null) {
      return;
    }
    let alive = true;
    void readIntroductionReasons(origin).then((result) => {
      if (alive) {
        setReasons({
          origin,
          state:
            result.kind === "ok"
              ? { kind: "ok", reasons: result.data.reasons }
              : { kind: "failed" },
        });
      }
    });
    return () => {
      alive = false;
    };
  }, [origin]);
  const reasonsState: ReasonsState =
    reasons !== null && reasons.origin === origin
      ? reasons.state
      : { kind: "loading" };

  function approve(view: IntroductionReviewView, confirmReveal: boolean) {
    void perform(
      "approve",
      view,
      async () => {
        const result = approveStepOf(
          await approveIntroductionEntry(view.entry.id, confirmReveal),
        );
        if (result.kind !== "ok") {
          // a refusal is said in the column, under the issues: the dialog goes; on a phone the sheet stays and
          // carries the error (J3), the bar alone would leave the agent retouching « Valider et révéler » unread
          setReveal((current) => revealAfterRefusal(phone, current));
        }
        return result;
      },
      async (step) => {
        if (step.step !== "done") {
          setReveal(step.step);
          return;
        }
        setReveal(null);
        finish(
          view,
          await nextOf(view.entry.id),
          approvedLines(step.data.outcome),
        );
      },
    );
  }

  function positive(view: IntroductionReviewView) {
    if (busy !== null) {
      return;
    }
    setProblem(null);
    if (revealsOnApproval(view.case)) {
      setPanel(null);
      setReveal("confirm");
      return;
    }
    approve(view, false);
  }

  function reject(view: IntroductionReviewView) {
    const checked = rejectCheck(
      reasonCode,
      draft.internalComment,
      reasonsState.kind === "ok" ? reasonsState.reasons : [],
    );
    if (!checked.ok) {
      setProblem(checked.problem);
      return;
    }
    void perform(
      "reject",
      view,
      () => rejectIntroductionEntry(view.entry.id, checked.body),
      async (data) =>
        finish(
          view,
          await nextOf(view.entry.id),
          rejectedLines(data.reasonCode),
        ),
    );
  }

  return (
    <ClaimedEntryFrame
      entry={entry}
      list={INTRODUCTION_LIST}
      heading={messages.queue.introductions}
      titleOf={entryTitle}
      shortcuts={SHORTCUTS}
      column={(view, mode) =>
        mode === "closed" || view.case === null ? (
          <div className="flex flex-col gap-4">
            <p
              data-introduction-closed=""
              className="text-sm text-text-primary"
            >
              {view.case === null
                ? t.noDossier
                : t.decision.closed(statusWords(view.case.status))}
            </p>
            {mode === "closed" && !phone ? (
              <>
                <ProposalWithdraw
                  id={view.entry.id}
                  view={proposalActViewOf(view.proposal)}
                />
                <IntroductionReassign id={view.entry.id} />
              </>
            ) : null}
          </div>
        ) : phone ? (
          <IntroductionPhoneDecision
            file={view.case}
            reveals={revealsOnApproval(view.case)}
            reveal={reveal}
            draft={draft}
            reasons={reasonsState}
            reasonCode={reasonCode}
            problem={problem}
            busy={busy === "approve" || busy === "reject"}
            onValidate={() => approve(view, false)}
            onReveal={() => positive(view)}
            onRevealBack={() => setReveal(null)}
            onRevealConfirm={() => approve(view, true)}
            onDraft={entry.setDraft}
            onReason={setReasonCode}
            onReject={() => reject(view)}
          />
        ) : (
          <>
            <IntroductionDecision
              file={view.case}
              reveals={revealsOnApproval(view.case)}
              panel={panel === "reject" || panel === "release" ? panel : null}
              draft={draft}
              reasons={reasonsState}
              reasonCode={reasonCode}
              problem={panel === "force" ? null : problem}
              busy={
                busy === "approve" || busy === "reject"
                  ? "decision"
                  : busy === "release"
                    ? "release"
                    : null
              }
              onPositive={() => positive(view)}
              onPanel={(next) => {
                setProblem(null);
                setPanel(next === "publish" ? null : next);
              }}
              onClose={closePanel}
              onDraft={entry.setDraft}
              onReason={setReasonCode}
              onReject={() => reject(view)}
              onRelease={() => entry.release(view)}
            />
            <RevealDialog
              file={view.case}
              step={reveal}
              busy={busy === "approve"}
              onBack={() => setReveal(null)}
              onConfirm={() => approve(view, true)}
              onReauthConfirmed={() => approve(view, true)}
            />
          </>
        )
      }
    >
      {(view) =>
        view.case === null ? (
          <Notice tone="info">{t.noDossier}</Notice>
        ) : (
          <>
            <SituationSection view={view} />
            <BrandSection file={view.case} phone={phone} />
            <CreatorSection file={view.case} phone={phone} />
            <WrittenSection file={view.case} />
            <AlertsSection view={view} />
          </>
        )
      }
    </ClaimedEntryFrame>
  );
}
