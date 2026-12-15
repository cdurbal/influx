"use client";

// The decision screen of queue 1, "Profils marque à valider" (docs/mvp/06 RG6, RG9, RG65, RG66; 15 RG27
// C1 to C8, RG36, RG114 to RG117; 17b §2.4 to §2.6, §4.3, §4.8, §4.11; jalons/l2c/file.md A3, A6, A8,
// A9, A10; L2C-17). Opening is claiming (C1): the page calls POST …/open when it appears, and the
// journal of apps/api keeps the opening. Three modes: it decides (the claim is the caller's), it reads
// (a colleague holds the entry: a sentence, never an error screen), or the entry is closed. RUJ-X1: the
// frame, the claim and the calls are the nine queues' (`ClaimedEntryFrame`, `useClaimedEntry`), with the
// words and the rules of queue 1 (`REVIEW_RULES`); the dossier and the two decisions are this screen's own.
// It only draws: the wording and the checks are `queue-review-view.ts` and `queue-review-facts.ts`; the
// database and apps/api decide. The decision stays in the dossier until RUJ-05.
import type { OpenEntryResponse } from "@influx/contracts/backoffice-queues";
import { messages } from "@/messages/fr";
import {
  extendBrandReviewClaim,
  forceReleaseBrandReviewClaim,
  openBrandReviewEntry,
  publishBrandReviewEntry,
  rejectBrandReviewEntry,
  releaseBrandReviewEntry,
} from "./backoffice-api";
import { ClaimedEntryFrame } from "./ClaimedEntryFrame";
import {
  decisionNotice,
  publishCheck,
  rejectCheck,
  REVIEW_RULES,
} from "./queue-review-view";
import { REVIEW_LIST } from "./queue-view-model";
import {
  AlertsBlock,
  BrandBlock,
  ClosedBlock,
  ContactBlock,
  WrittenBlock,
} from "./ReviewBlocks";
import { StatusBanner } from "./ReviewBanners";
import { ReviewDecision, type DecisionPanel } from "./ReviewDecision";
import {
  useClaimedEntry,
  type ClaimedApi,
  type ClaimedKeys,
} from "./use-claimed-entry";
import { formatDateTime } from "./view-model";

const t = messages.queueReview;

const API: ClaimedApi<OpenEntryResponse> = {
  open: openBrandReviewEntry,
  release: releaseBrandReviewEntry,
  extend: extendBrandReviewClaim,
  forceRelease: forceReleaseBrandReviewClaim,
};

/** ‹v› opens the recap, ‹r› the picker: neither decides (RG114, RG115); the sentence shown stays. */
const KEYS: ClaimedKeys<NonNullable<DecisionPanel>> = {
  positive: "publish",
  negative: "reject",
  keepsProblem: true,
};

const SHORTCUTS = {
  keys: t.shortcuts.keys,
  rows: [
    ["v", t.shortcuts.publish],
    ["r", t.shortcuts.reject],
    ["l", t.shortcuts.release],
    ["Échap", t.shortcuts.escape],
    ["?", t.shortcuts.help],
  ],
} as const;

export function BrandReviewEntryScreen({ id }: { id: string }) {
  const entry = useClaimedEntry(id, REVIEW_LIST, API, KEYS, REVIEW_RULES);
  const { perform, finish, draft, setProblem, panel, problem, busy } = entry;
  const changes = entry.screen.kind === "ready" ? entry.screen.changes : null;

  function publish(view: OpenEntryResponse) {
    if (view.reviewToken === null) {
      return;
    }
    const checked = publishCheck(draft, view.reviewToken);
    if (!checked.ok) {
      setProblem({ field: checked.field, text: checked.error });
      return;
    }
    void perform(
      "publish",
      view,
      () => publishBrandReviewEntry(view.entry.id, checked.body),
      (data) =>
        finish(
          view,
          data.next,
          decisionNotice("published", view.profile.brandName, null, data.late),
        ),
    );
  }

  function reject(view: OpenEntryResponse) {
    if (view.reviewToken === null) {
      return;
    }
    const checked = rejectCheck(draft, view.reasons, view.reviewToken);
    if (!checked.ok) {
      setProblem({ field: checked.field, text: checked.error });
      return;
    }
    void perform(
      "reject",
      view,
      () => rejectBrandReviewEntry(view.entry.id, checked.body),
      (data) =>
        finish(
          view,
          data.next,
          decisionNotice(
            "rejected",
            view.profile.brandName,
            checked.body.reasonCode,
            data.late,
          ),
        ),
    );
  }

  return (
    <ClaimedEntryFrame
      entry={entry}
      list={REVIEW_LIST}
      heading={messages.queue.profiles_advertiser}
      titleOf={(view) => t.title(view.profile.brandName)}
      subtitleOf={(view) =>
        t.subtitle(
          messages.queueList.kinds[view.entry.kind],
          formatDateTime(view.entry.createdAt),
        )
      }
      shortcuts={SHORTCUTS}
      notices={
        changes === null ? null : (
          <StatusBanner
            banner={{
              tone: "alert",
              lines: [t.modifiedAfterLine(changes.labels.join(", "))],
            }}
          />
        )
      }
    >
      {(view, mode) => (
        <>
          {mode === "closed" ? <ClosedBlock view={view} /> : null}
          <BrandBlock view={view} changes={changes} />
          <WrittenBlock view={view} changes={changes} />
          <AlertsBlock view={view} />
          <ContactBlock view={view} />
          {mode === "deciding" ? (
            <ReviewDecision
              view={view}
              draft={draft}
              problem={panel === "force" ? null : problem}
              busy={busy === "publish" || busy === "reject"}
              panel={panel === "publish" || panel === "reject" ? panel : null}
              onPanel={(next) => {
                setProblem(null);
                entry.setPanel(next);
              }}
              onDraft={entry.setDraft}
              onPublish={() => publish(view)}
              onReject={() => reject(view)}
            />
          ) : null}
        </>
      )}
    </ClaimedEntryFrame>
  );
}
