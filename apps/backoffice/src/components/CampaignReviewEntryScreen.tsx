"use client";

// The decision screen of queue 7, « Campagnes à valider » (docs/mvp/09 RG5, RG6, RG21 to RG23, RG85, RG87 to
// RG95; 15 RG27 C1 to C8, RG36, RG114 to RG116; 17b §3.8; jalons/l3c/modele.md §1, §3, §4; L3C-08). Opening is
// claiming (C1): the page calls POST …/open when it appears; the journal of apps/api keeps the opening, which
// serves the brief and the first opinion to the holder only: the screen marks it. Three modes: it decides (the
// claim is the caller's), it reads (a colleague holds the entry: « En cours — … », never an error screen), or
// the entry is closed. The frame, the claim and the calls are the nine queues' (`ClaimedEntryFrame`,
// `useClaimedEntry`); since RUJ-07 it is the cadre of queue 1: the dossier in its order (E05c §2), the decisions in
// the column, the next entry offered and opened by a click only (RUJ-T3). ‹v› and ‹r› open a panel and never
// decide. An enhanced review (RG85, D84) is decided by one person like any other: the main button stays
// « Publier »; « Demander un second avis » is a facultative secondary gesture that gives the entry back, readable
// by all, and blocks nothing. It only draws: the rules are the database's and apps/api's.
import type {
  CampaignRejectionReasonCode,
  OpenCampaignEntryResponse,
} from "@influx/contracts/campaign-review";
import { useCallback, useState } from "react";
import { messages } from "@/messages/fr";
import {
  extendCampaignEntryClaim,
  firstReviewCampaignEntry,
  forceReleaseCampaignEntryClaim,
  openCampaignEntry,
  publishCampaignEntry,
  rejectCampaignEntry,
  releaseCampaignEntry,
} from "./backoffice-api";
import { CAMPAIGN_REVIEW_LIST } from "./campaign-queue-view";
import {
  askedLines,
  defaultOwnerOf,
  entrySubtitle,
  entryTitle,
  firstReviewCheck,
  publishCheck,
  publishedLines,
  rejectCheck,
  rejectedLines,
} from "./campaign-review-view";
import {
  BrandSection,
  BriefSection,
  CampaignSection,
  ClosedBlock,
  KnowBlock,
} from "./CampaignReviewBlocks";
import { CampaignPhotosBlock } from "./CampaignPhotosBlock";
import {
  CampaignReviewDecision,
  type CampaignPanel,
} from "./CampaignReviewDecision";
import { framedRules } from "./claimed-entry-view";
import { ClaimedEntryFrame } from "./ClaimedEntryFrame";
import type { DecisionPanel } from "./DecisionColumn";
import {
  useClaimedEntry,
  type ClaimedApi,
  type ClaimedKeys,
} from "./use-claimed-entry";

const t = messages.campaignReview;

const API: ClaimedApi<OpenCampaignEntryResponse> = {
  open: openCampaignEntry,
  release: releaseCampaignEntry,
  extend: extendCampaignEntryClaim,
  forceRelease: forceReleaseCampaignEntryClaim,
};

/** ‹v› opens the recap of the publication, ‹r› the picker of the reason: neither decides. */
const KEYS: ClaimedKeys<CampaignPanel> = {
  positive: "publish",
  negative: "reject",
};

/** The words of this queue's claim and refusals (RUJ-X1), and its line of facts (RUJ-07). */
const RULES = framedRules<OpenCampaignEntryResponse>("campaign", entrySubtitle);

const SHORTCUTS = {
  keys: t.shortcuts.keys,
  rows: [
    ["v", t.shortcuts.publish],
    ["r", t.shortcuts.reject],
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

export function CampaignReviewEntryScreen({ id }: { id: string }) {
  // what is typed or picked here belongs to this screen: it stays across every error and closed panel (RG116)
  const [reasonCode, setReasonCode] =
    useState<CampaignRejectionReasonCode | null>(null);
  const [opinion, setOpinion] = useState("");
  const entry = useClaimedEntry<OpenCampaignEntryResponse, CampaignPanel>(
    id,
    CAMPAIGN_REVIEW_LIST,
    API,
    KEYS,
    RULES,
    { holdsWork: () => reasonCode !== null || opinion.trim() !== "" },
  );
  const { perform, finish, draft, setProblem, setPanel, panel, problem, busy } =
    entry;
  const closePanel = useCallback(() => setPanel(null), [setPanel]);
  // the responsible is picked once, then kept across the readings of the entry (the default is « moi »)
  const [pickedOwner, setPickedOwner] = useState<{
    value: string | null;
  } | null>(null);
  // the API said the brand is suspended (« brand_not_publishable »): publishing is over, refusing is not
  const [brandBlocked, setBrandBlocked] = useState(false);

  function askOpinion(view: OpenCampaignEntryResponse) {
    if (view.reviewToken === null) {
      return;
    }
    const checked = firstReviewCheck(opinion, view.reviewToken);
    if (!checked.ok) {
      setProblem(checked.problem);
      return;
    }
    void perform(
      "opinion",
      view,
      () => firstReviewCampaignEntry(view.entry.id, checked.body),
      (data) => finish(view, data.next, askedLines(view)),
    );
  }

  function publish(view: OpenCampaignEntryResponse) {
    if (view.reviewToken === null) {
      return;
    }
    const token = view.reviewToken;
    const owner =
      pickedOwner === null ? defaultOwnerOf(view) : pickedOwner.value;
    const checked = publishCheck(draft, owner, view.responsibles, token);
    if (!checked.ok) {
      setProblem(checked.problem);
      return;
    }
    void perform(
      "publish",
      view,
      async () => {
        const result = await publishCampaignEntry(view.entry.id, checked.body);
        if (
          result.kind === "failed" &&
          (result.issues ?? []).includes("brand_not_publishable")
        ) {
          setBrandBlocked(true);
          setPanel(null);
        }
        return result;
      },
      (data) => finish(view, data.next, publishedLines(view, data.late)),
    );
  }

  function reject(view: OpenCampaignEntryResponse) {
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
      () => rejectCampaignEntry(view.entry.id, checked.body),
      (data) => finish(view, data.next, rejectedLines(view, code, data.late)),
    );
  }

  // a suspended brand has no recap of publication nor request of an opinion left to show
  const decisionPanel: DecisionPanel | "secondary" =
    panel === "release" || panel === "reject"
      ? panel
      : brandBlocked
        ? null
        : panel === "publish"
          ? panel
          : panel === "opinion"
            ? "secondary"
            : null;

  return (
    <ClaimedEntryFrame
      entry={entry}
      list={CAMPAIGN_REVIEW_LIST}
      heading={messages.queue.campaigns}
      titleOf={entryTitle}
      subtitleOf={entrySubtitle}
      shortcuts={SHORTCUTS}
      recordOf={(view) => `/inscrits/${view.brand.accountId}`}
      column={(view, mode) =>
        mode === "closed" ? (
          <ClosedBlock view={view} />
        ) : (
          <CampaignReviewDecision
            view={view}
            panel={decisionPanel}
            draft={draft}
            reasonCode={reasonCode}
            ownerAgentId={
              pickedOwner === null ? defaultOwnerOf(view) : pickedOwner.value
            }
            opinion={opinion}
            problem={panel === "force" ? null : problem}
            busy={
              busy === "publish" || busy === "reject" || busy === "opinion"
                ? "decision"
                : busy === "release"
                  ? "release"
                  : null
            }
            brandBlocked={brandBlocked}
            onPanel={(next) => {
              setProblem(null);
              setPanel(next);
            }}
            onOpenOpinion={() => {
              setProblem(null);
              setPanel("opinion");
            }}
            onClose={closePanel}
            onDraft={entry.setDraft}
            onReason={setReasonCode}
            onOwner={(value) => setPickedOwner({ value })}
            onOpinion={setOpinion}
            onPublish={() => publish(view)}
            onAskOpinion={() => askOpinion(view)}
            onReject={() => reject(view)}
            onRelease={() => entry.release(view)}
          />
        )
      }
    >
      {(view, mode) => (
        <>
          <KnowBlock
            view={view}
            mode={mode}
            suspended={brandBlocked && mode === "deciding"}
          />
          <BriefSection view={view} />
          <CampaignSection view={view}>
            <CampaignPhotosBlock
              campaignId={view.campaignId}
              photos={view.campaign.photos}
              reading={
                mode === "deciding"
                  ? { kind: "read", context: "review_entry" }
                  : mode === "closed"
                    ? { kind: "closed" }
                    : { kind: "holder-only" }
              }
              nested
            />
          </CampaignSection>
          <BrandSection view={view} />
        </>
      )}
    </ClaimedEntryFrame>
  );
}
