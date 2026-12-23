"use client";

// The decision screen of an introduction of queue 8 (docs/mvp/11 RG27 to RG37; 13 RG32, RG33; 15 RG27 C1, C2;
// 17b §2.5, §3.1, I10; jalons/l4c/modele.md §2, §3, §6; l4c-fiche invariants 8, 10; L4C-05). Opening is claiming
// (C1): the page calls POST …/open when it appears; the journal of apps/api keeps the opening (`introduction.reviewed`)
// and serves the whole file to the holder of the live claim. Three modes, as the other claimed queues: it decides
// (the claim is the caller's), it reads (a colleague holds it, named: « déjà prise en charge par … depuis … », never
// an error screen, no action) or the introduction is already decided. The frame, the claim and the calls are the
// claimed queues' (`ClaimedEntryFrame`, `useClaimedEntry`): « Je rends la main » ‹l›, the reminder before the claim
// falls and the lifting of a claim by an administrator come with them. The five blocks are the dossier; the column
// holds no decision yet: approving, refusing and reassigning are L4C-06's, which plugs them into this column. It
// only draws: the rules are the database's. No amount, no tariff anywhere (D48, D78).
import { messages } from "@/messages/fr";
import { HELP_CLASSES } from "./auth-classes";
import {
  extendIntroductionEntryClaim,
  forceReleaseIntroductionClaim,
  openIntroductionEntry,
  releaseIntroductionEntry,
} from "./backoffice-api";
import { framedRules } from "./claimed-entry-view";
import { ClaimedEntryFrame } from "./ClaimedEntryFrame";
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

/** No decision is wired to a key yet (L4C-06): ‹v› and ‹r› open nothing. */
const KEYS: ClaimedKeys<never> = { positive: null, negative: null };

/** The words of this queue's claim and refusals, and its line of facts (the claim and the lateness say themselves). */
const RULES = {
  ...framedRules<IntroductionReviewView>("introduction", entrySubtitle),
  factsOf: introductionFacts,
};

const SHORTCUTS = {
  keys: t.decision.shortcuts.keys,
  rows: [
    ["l", messages.claimedReview.shortcuts.release],
    ["Échap", messages.claimedReview.shortcuts.escape],
  ],
} as const;

export function IntroductionReviewEntryScreen({ id }: { id: string }) {
  const entry = useClaimedEntry<IntroductionReviewView, never>(
    id,
    INTRODUCTION_LIST,
    API,
    KEYS,
    RULES,
  );
  return (
    <ClaimedEntryFrame
      entry={entry}
      list={INTRODUCTION_LIST}
      heading={messages.queue.introductions}
      titleOf={entryTitle}
      shortcuts={SHORTCUTS}
      column={(view, mode) =>
        mode === "closed" ? (
          <p data-introduction-closed="" className="text-sm text-text-primary">
            {view.case === null
              ? t.noDossier
              : t.decision.closed(statusWords(view.case.status))}
          </p>
        ) : (
          <p className={HELP_CLASSES}>{t.decision.validateNotReveal}</p>
        )
      }
    >
      {(view) =>
        view.case === null ? (
          <Notice tone="info">{t.noDossier}</Notice>
        ) : (
          <>
            <SituationSection view={view} />
            <BrandSection file={view.case} />
            <CreatorSection file={view.case} />
            <WrittenSection file={view.case} />
            <AlertsSection view={view} />
          </>
        )
      }
    </ClaimedEntryFrame>
  );
}
