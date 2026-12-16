"use client";

// The decision screen of an identifier change, queue 6 (docs/mvp/08 RG78, CA54, RG98; 15 RG27 C1 to C8, RG29;
// 17b §2.7; jalons/l2f/modele.md §1 points 12 and 13, §5; L2F-19). Opening is claiming: the page calls POST
// …/open, and only the holder of the live claim is served the former and the new identifier (internal, never
// public, never in a list nor in a register). The badge stays: the agent states that it is the same account
// (typing the handle he reads), or requires a new proof (« à reconfirmer »). The screen is the cadre of queue 1
// (E05.8, RUJ-09): the change and the badges held, in the identified view (C62) once served; the two issues in
// the column (`IdentifierChangeColumn`); the next entry offered and opened by a click only (RUJ-T3). It only draws.
import type { IdentifierChangeOpenResponse } from "@influx/contracts/verification";
import { useCallback } from "react";
import { messages } from "@/messages/fr";
import {
  confirmIdentifierChangeEntry,
  extendIdentifierChangeClaim,
  forceReleaseIdentifierChangeClaim,
  openIdentifierChangeEntry,
  releaseIdentifierChangeEntry,
  requireIdentifierProofEntry,
} from "./backoffice-api";
import { framedRules } from "./claimed-entry-view";
import { ClaimedEntryFrame } from "./ClaimedEntryFrame";
import { IdentifierChangeColumn } from "./IdentifierChangeColumn";
import {
  BadgesBlock,
  ChangeBlock,
  IdentifierClosedSummary,
} from "./IdentifierChangeDossierBlocks";
import {
  confirmCheck,
  confirmedNotice,
  proofCheck,
  proofNotice,
  type IdentifierPanel,
} from "./identifier-decision-view";
import {
  useClaimedEntry,
  type ClaimedApi,
  type ClaimedKeys,
} from "./use-claimed-entry";
import { networkWords } from "./verification-queue-view";
import { formatDateTime } from "./view-model";

const t = messages.identifierReview;
const LIST = "/files/identifiants-modifies";

const API: ClaimedApi<IdentifierChangeOpenResponse> = {
  open: openIdentifierChangeEntry,
  release: releaseIdentifierChangeEntry,
  extend: extendIdentifierChangeClaim,
  forceRelease: forceReleaseIdentifierChangeClaim,
};

/** ‹v› opens the statement « même compte » (the badge stays), ‹r› the demand of a new proof. */
const KEYS: ClaimedKeys<IdentifierPanel> = {
  positive: "confirm",
  negative: "proof",
};

/** The words of this queue's claim and refusals (RUJ-X1), and its line of facts (RUJ-09). */
const RULES = framedRules<IdentifierChangeOpenResponse>("identifier", (view) =>
  t.subtitle(formatDateTime(view.entry.createdAt)),
);

const SHORTCUTS = {
  keys: t.shortcuts.keys,
  rows: [
    ["v", t.shortcuts.confirm],
    ["r", t.shortcuts.proof],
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

export function IdentifierChangeEntryScreen({ id }: { id: string }) {
  const entry = useClaimedEntry<IdentifierChangeOpenResponse, IdentifierPanel>(
    id,
    LIST,
    API,
    KEYS,
    RULES,
  );
  const { perform, finish, draft, setProblem, setPanel, panel, problem, busy } =
    entry;
  const closePanel = useCallback(() => setPanel(null), [setPanel]);

  function confirm(view: IdentifierChangeOpenResponse) {
    if (view.reviewToken === null) {
      return;
    }
    const checked = confirmCheck(draft, view.reviewToken);
    if (!checked.ok) {
      setProblem(checked.problem);
      return;
    }
    void perform(
      "confirm",
      view,
      () => confirmIdentifierChangeEntry(view.entry.id, checked.body),
      (data) => finish(view, data.next, confirmedNotice(view, data.late)),
    );
  }

  function requireProof(view: IdentifierChangeOpenResponse) {
    if (view.reviewToken === null) {
      return;
    }
    const checked = proofCheck(draft, view.reviewToken);
    if (!checked.ok) {
      setProblem(checked.problem);
      return;
    }
    void perform(
      "proof",
      view,
      () => requireIdentifierProofEntry(view.entry.id, checked.body),
      (data) => finish(view, data.next, proofNotice(view, data.late)),
    );
  }

  return (
    <ClaimedEntryFrame
      entry={entry}
      list={LIST}
      heading={messages.queue.identity_change_review}
      titleOf={(view) => t.title(networkWords(view.entry.networkCode))}
      shortcuts={SHORTCUTS}
      // the hat of the identified view says the logged read, once the dossier is served (B §4)
      logged={
        entry.screen.kind !== "ready" || entry.screen.view.dossier === null
      }
      recordOf={(view) => `/inscrits/${view.account.id}`}
      column={(view, mode) =>
        mode === "closed" ? (
          <IdentifierClosedSummary view={view} />
        ) : (
          <IdentifierChangeColumn
            panel={panel === "force" ? null : panel}
            draft={draft}
            problem={panel === "force" ? null : problem}
            busy={
              busy === "confirm" || busy === "proof"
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
            onConfirm={() => confirm(view)}
            onRequireProof={() => requireProof(view)}
            onRelease={() => entry.release(view)}
          />
        )
      }
    >
      {(view) => (
        <>
          <ChangeBlock view={view} />
          <BadgesBlock view={view} />
        </>
      )}
    </ClaimedEntryFrame>
  );
}
