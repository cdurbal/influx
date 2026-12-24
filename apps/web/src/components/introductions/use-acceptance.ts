"use client";

// The memory of the acceptance screen (docs/mvp/13 RG66 to RG73, RG88, RG89; 17 §7.2; archives/jalons/l4d line 07), outside the
// components (CLAUDE.md §5): the member's own card read at the mount, then the invitation while it may answer or the
// other party once revealed; the box (never ticked beforehand, RG70), the acceptance and its refusals, the decline and
// its reason of list B. Nothing is decided here: the base says the stage, the CGU version in force and the reveal.
import type {
  DeclineReasonCode,
  IntroductionCard,
  Invitation,
} from "@influx/contracts/introductions";
import type { RevealedParty } from "@influx/contracts/introduction-reveal";
import { useCallback, useEffect, useState } from "react";
import { useMember } from "@/components/member/member-context";
import {
  acceptIntroduction,
  declineIntroduction,
  readIntroduction,
  readInvitation,
  readRevealed,
} from "./acceptance-api";
import {
  acceptanceFailureOf,
  declineFailureOf,
  stageOf,
  type AcceptanceFailure,
  type AcceptanceStage,
  type DeclineFailure,
} from "./acceptance-view";

export type AcceptanceScreenState =
  | { phase: "loading" }
  | { phase: "failed" }
  | { phase: "notFound" }
  | {
      phase: "ready";
      card: IntroductionCard;
      stage: AcceptanceStage;
      /** Served while the member may answer (RG73); null at every other stage. */
      invitation: Invitation | null;
      /** Served once the identities are revealed; null before. */
      revealed: RevealedParty | null;
    };

/** What a gesture ended with, for the screen to move its focus and announce. */
export type AcceptanceOutcome =
  "revealed" | "waiting" | "declined" | "moved" | "staleTerms";

export type AcceptanceMemory = {
  screen: AcceptanceScreenState;
  /** The first name of the owner agent as the invitation gave it, kept for the reveal that follows it. */
  agentFirstName: string | null;
  reload: () => Promise<void>;
  accepted: boolean;
  setAccepted: (accepted: boolean) => void;
  consentMissing: boolean;
  acceptBusy: boolean;
  acceptFailure: AcceptanceFailure | null;
  /** False when the box is not ticked: the screen then points at it. */
  accept: () => Promise<boolean>;
  declining: boolean;
  openDecline: () => void;
  cancelDecline: () => void;
  reason: DeclineReasonCode | null;
  setReason: (reason: DeclineReasonCode) => void;
  reasonMissing: boolean;
  declineBusy: boolean;
  declineFailure: DeclineFailure | null;
  /** False when no reason is chosen: the screen then points at the list. */
  decline: () => Promise<boolean>;
};

type Read =
  { kind: "screen"; screen: AcceptanceScreenState } | { kind: "signedOut" };

/** The screen of a card: the invitation while the member may answer, the other party once revealed. */
async function screenOf(card: IntroductionCard): Promise<Read> {
  const stage = stageOf(card);
  if (stage === "invitation") {
    const read = await readInvitation(card.introductionId);
    if (read.kind === "unauthenticated") {
      return { kind: "signedOut" };
    }
    return read.kind === "ok"
      ? {
          kind: "screen",
          screen: {
            phase: "ready",
            card,
            stage,
            invitation: read.data.invitation,
            revealed: null,
          },
        }
      : { kind: "screen", screen: { phase: "failed" } };
  }
  if (stage === "revealed") {
    const read = await readRevealed(card.introductionId);
    if (read.kind === "unauthenticated") {
      return { kind: "signedOut" };
    }
    return read.kind === "ok"
      ? {
          kind: "screen",
          screen: {
            phase: "ready",
            card,
            stage,
            invitation: null,
            revealed: read.data.revealed,
          },
        }
      : { kind: "screen", screen: { phase: "failed" } };
  }
  return {
    kind: "screen",
    screen: { phase: "ready", card, stage, invitation: null, revealed: null },
  };
}

/** The member's own card, then its screen; any refusal of the card reads as « introuvable » (a 404 for a non-party). */
async function readScreen(id: string): Promise<Read> {
  const read = await readIntroduction(id);
  if (read.kind === "unauthenticated") {
    return { kind: "signedOut" };
  }
  if (read.kind !== "ok") {
    return {
      kind: "screen",
      screen:
        read.code === "not_found" || read.code === "validation_failed"
          ? { phase: "notFound" }
          : { phase: "failed" },
    };
  }
  return screenOf(read.data.introduction);
}

export function useAcceptance({
  id,
  onOutcome,
}: {
  id: string;
  onOutcome: (outcome: AcceptanceOutcome) => void;
}): AcceptanceMemory {
  const { signedOut } = useMember();
  const [screen, setScreen] = useState<AcceptanceScreenState>({
    phase: "loading",
  });
  const [agentFirstName, setAgentFirstName] = useState<string | null>(null);
  const [accepted, setAcceptedState] = useState(false);
  const [consentMissing, setConsentMissing] = useState(false);
  const [acceptBusy, setAcceptBusy] = useState(false);
  const [acceptFailure, setAcceptFailure] = useState<AcceptanceFailure | null>(
    null,
  );
  const [declining, setDeclining] = useState(false);
  const [reason, setReasonState] = useState<DeclineReasonCode | null>(null);
  const [reasonMissing, setReasonMissing] = useState(false);
  const [declineBusy, setDeclineBusy] = useState(false);
  const [declineFailure, setDeclineFailure] = useState<DeclineFailure | null>(
    null,
  );

  const apply = useCallback(
    (read: Read): boolean => {
      if (read.kind === "signedOut") {
        signedOut(null);
        return false;
      }
      setScreen(read.screen);
      if (read.screen.phase === "ready" && read.screen.invitation !== null) {
        setAgentFirstName(read.screen.invitation.ownerFirstName);
      }
      return true;
    },
    [signedOut],
  );

  const reload = useCallback(async () => {
    setScreen({ phase: "loading" });
    apply(await readScreen(id));
  }, [apply, id]);

  useEffect(() => {
    // The read starts once, at the mount; its answer is the state of the screen.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void reload();
  }, [reload]);

  const invitation = screen.phase === "ready" ? screen.invitation : null;

  function setAccepted(value: boolean) {
    setAcceptedState(value);
    if (value) {
      setConsentMissing(false);
    }
  }

  async function accept(): Promise<boolean> {
    if (acceptBusy || declineBusy || invitation === null) {
      return true;
    }
    if (!accepted) {
      setConsentMissing(true);
      return false;
    }
    const terms = invitation.terms;
    if (terms === null) {
      return true;
    }
    setAcceptBusy(true);
    setAcceptFailure(null);
    const result = await acceptIntroduction(id, terms.versionId);
    if (result.kind === "unauthenticated") {
      setAcceptBusy(false);
      signedOut(null);
      return true;
    }
    if (result.kind === "ok") {
      const read = await screenOf(result.data.introduction);
      setAcceptBusy(false);
      if (apply(read)) {
        const stage = stageOf(result.data.introduction);
        onOutcome(
          stage === "revealed"
            ? "revealed"
            : stage === "waiting"
              ? "waiting"
              : "moved",
        );
      }
      return true;
    }
    const failure = acceptanceFailureOf(result);
    if (failure === "failed") {
      // the box stays ticked: « Réessayer » sends the same answer again
      setAcceptBusy(false);
      setAcceptFailure("failed");
      return true;
    }
    // the CGU changed (the new version is read, the box unticked), or the introduction moved on: read again
    const read = await readScreen(id);
    setAcceptBusy(false);
    setAcceptedState(false);
    if (apply(read)) {
      setAcceptFailure(failure);
      onOutcome(failure === "stale_terms" ? "staleTerms" : "moved");
    }
    return true;
  }

  function openDecline() {
    if (acceptBusy) {
      return;
    }
    setDeclining(true);
    setDeclineFailure(null);
  }

  function cancelDecline() {
    if (declineBusy) {
      return;
    }
    setDeclining(false);
    setReasonMissing(false);
    setDeclineFailure(null);
  }

  function setReason(value: DeclineReasonCode) {
    setReasonState(value);
    setReasonMissing(false);
  }

  async function decline(): Promise<boolean> {
    if (declineBusy || acceptBusy) {
      return true;
    }
    if (reason === null) {
      setReasonMissing(true);
      return false;
    }
    setDeclineBusy(true);
    setDeclineFailure(null);
    const result = await declineIntroduction(id, reason);
    if (result.kind === "unauthenticated") {
      setDeclineBusy(false);
      signedOut(null);
      return true;
    }
    if (result.kind === "ok") {
      const read = await screenOf(result.data.introduction);
      setDeclineBusy(false);
      setDeclining(false);
      if (apply(read)) {
        onOutcome("declined");
      }
      return true;
    }
    const failure = declineFailureOf(result);
    if (failure === "failed") {
      setDeclineBusy(false);
      setDeclineFailure("failed");
      return true;
    }
    const read = await readScreen(id);
    setDeclineBusy(false);
    setDeclining(false);
    if (apply(read)) {
      onOutcome("moved");
    }
    return true;
  }

  return {
    screen,
    agentFirstName,
    reload,
    accepted,
    setAccepted,
    consentMissing,
    acceptBusy,
    acceptFailure,
    accept,
    declining,
    openDecline,
    cancelDecline,
    reason,
    setReason,
    reasonMissing,
    declineBusy,
    declineFailure,
    decline,
  };
}
