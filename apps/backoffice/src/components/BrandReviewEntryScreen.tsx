"use client";

// The decision screen of queue 1, "Profils marque à valider" (docs/mvp/06 RG6, RG9, RG65, RG66; 15 RG27
// C1 to C8, RG36, RG114 to RG117; 17b §2.4 to §2.6, §4.3, §4.8, §4.11; RUJ-05, E05.1, proto-bo-decision.html).
// Opening is claiming (C1): the page calls POST …/open when it appears, and the journal of apps/api keeps the
// opening. The frame, the claim and the calls are the nine queues' (`ClaimedEntryFrame`, `useClaimedEntry`), with
// the words and the rules of queue 1 (`REVIEW_RULES`): its line of facts, the confirmation before typed work is
// dropped. The dossier is this screen's, in the order of the mockup; its two decisions stand in the column. It reads
// the logo it shows once, and answers the tab of the submitted version with it (RUJ-05b, use-brand-preview.ts). After
// a decision the next entry is offered, and only a click opens it (RUJ-T3). It only draws: the wording and the
// checks are `queue-review-view.ts` and `decision-summary.ts`; the database and apps/api decide.
import type { OpenEntryResponse } from "@influx/contracts/backoffice-queues";
import { useCallback } from "react";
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
import { shownLogoIdOf } from "./decision-summary";
import {
  AccountBlock,
  CheckBlock,
  ClosedBlock,
  ConditionsBlock,
  ContactBlock,
  HistoryBlock,
  KnowBlock,
  LookBlock,
} from "./ReviewBlocks";
import { StatusBanner } from "./ReviewBanners";
import { ReviewDecision, type DecisionPanel } from "./ReviewDecision";
import {
  useClaimedEntry,
  type ClaimedApi,
  type ClaimedKeys,
} from "./use-claimed-entry";
import { useBrandPreviewSource } from "./use-brand-preview";
import { useReviewLogo } from "./use-review-logo";
import { formatDateTime } from "./view-model";

const t = messages.queueReview;

const API: ClaimedApi<OpenEntryResponse> = {
  open: openBrandReviewEntry,
  release: releaseBrandReviewEntry,
  extend: extendBrandReviewClaim,
  forceRelease: forceReleaseBrandReviewClaim,
};

/** ‹v› opens the recap, ‹r› the picker: neither decides (RG114, RG115). */
const KEYS: ClaimedKeys<"publish" | "reject"> = {
  positive: "publish",
  negative: "reject",
};

/** E05.1-S31, S41: the rows of the list of the shell, the reminder of the column. */
const SHORTCUTS = {
  keys: "",
  rows: [
    ["v", t.shortcuts.publish],
    ["r", t.shortcuts.reject],
    ["l", t.shortcuts.release],
    [[t.shortcuts.ctrl, t.shortcuts.enter], t.shortcuts.confirm],
    ["Échap", t.shortcuts.escape],
  ],
  line: t.decision.keysLine,
} as const;

export function BrandReviewEntryScreen({ id }: { id: string }) {
  const entry = useClaimedEntry(id, REVIEW_LIST, API, KEYS, REVIEW_RULES);
  const { perform, finish, draft, setProblem, setPanel, panel, problem, busy } =
    entry;
  const changes = entry.screen.kind === "ready" ? entry.screen.changes : null;
  const closePanel = useCallback(() => setPanel(null), [setPanel]);
  const opened = entry.screen.kind === "ready" ? entry.screen.view : null;
  const logo = useReviewLogo(
    id,
    opened === null ? null : shownLogoIdOf(opened),
  );
  useBrandPreviewSource(id, opened, logo.kind === "ready" ? logo.blob : null);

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
          decisionNotice(
            "published",
            view.profile.brandName,
            null,
            data.late,
            data.decidedAt,
          ),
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
            data.decidedAt,
          ),
        ),
    );
  }

  const decisionPanel: DecisionPanel =
    panel === "publish" || panel === "reject" || panel === "release"
      ? panel
      : null;

  return (
    <ClaimedEntryFrame
      entry={entry}
      list={REVIEW_LIST}
      heading={messages.queue.profiles_advertiser}
      titleOf={(view) => view.profile.brandName}
      subtitleOf={(view) =>
        t.subtitle(
          messages.queueList.kinds[view.entry.kind],
          formatDateTime(view.entry.createdAt),
        )
      }
      shortcuts={SHORTCUTS}
      logged={false}
      recordOf={(view) => `/inscrits/${view.account.id}`}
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
      column={(view, mode) =>
        mode === "closed" ? (
          <ClosedBlock view={view} />
        ) : (
          <ReviewDecision
            view={view}
            draft={draft}
            problem={panel === "force" ? null : problem}
            busy={
              busy === "publish" || busy === "reject"
                ? "decision"
                : busy === "release"
                  ? "release"
                  : null
            }
            panel={decisionPanel}
            onPanel={(next) => {
              setProblem(null);
              setPanel(next);
            }}
            onClose={closePanel}
            onDraft={entry.setDraft}
            onPublish={() => publish(view)}
            onReject={() => reject(view)}
            onRelease={() => entry.release(view)}
          />
        )
      }
    >
      {(view) => (
        <>
          <KnowBlock view={view} />
          <CheckBlock view={view} changes={changes} logo={logo} />
          <LookBlock view={view} changes={changes} />
          <ConditionsBlock view={view} changes={changes} />
          <AccountBlock view={view} />
          <ContactBlock view={view} />
          <HistoryBlock view={view} />
        </>
      )}
    </ClaimedEntryFrame>
  );
}
