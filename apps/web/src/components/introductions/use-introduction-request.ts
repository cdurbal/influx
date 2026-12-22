"use client";

// The memory of the brand's introduction request (docs/mvp/10 RG52 to RG54; 13 RG14, RG15, RG70; 17 §4.5; D45, D46,
// D128; jalons/l4b line 05), outside the components (CLAUDE.md §5): the state of the pair and the P5 counter read
// once per alias; the campaigns and the CGU in force read when the panel opens; what is typed (campaign, pitch, the
// box of the CGU) and the one `POST` of a press. A refusal keeps the pitch; a request sent empties it. Nothing is
// decided here: the base admits the pair, the campaign and the CGU version, and counts the cap.
import type { UiLocale } from "@influx/contracts/auth";
import type {
  CounterListResponse,
  PairStateResponse,
} from "@influx/contracts/introductions";
import type { CurrentTermsResponse } from "@influx/contracts/terms";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  readBrandCampaigns,
  readCounters,
  readPairState,
  readTermsInForce,
  sendContactRequest,
} from "./introductions-api";
import {
  activeRequestsCapOf,
  contactRequestBodyOf,
  pitchProblemOf,
  requestActionOf,
  requestCampaignsOf,
  requestFailureOf,
  requestOutcomeOf,
  type Load,
  type PitchProblem,
  type RequestAction,
  type RequestFailure,
} from "./introductions-view";

/** What the panel is: waiting for the brand, sending, sent, refused, or answered by the door with another state. */
export type PanelStatus =
  | { kind: "idle" }
  | { kind: "sending" }
  | { kind: "sent"; reference: string; signal: boolean }
  | { kind: "refused"; failure: RequestFailure }
  | { kind: "capped"; cap: number }
  | { kind: "invited" }
  | { kind: "already_open" };

export type RequestCampaign = { id: string; title: string | null };

export type IntroductionRequest = {
  alias: string;
  action: RequestAction;
  /** Reads the pair and the counter again (« Réessayer »). */
  reload: () => void;
  open: boolean;
  openPanel: () => void;
  closePanel: () => void;
  status: PanelStatus;
  campaigns: Load<RequestCampaign[]>;
  terms: Load<CurrentTermsResponse>;
  reloadTerms: () => void;
  campaignId: string | null;
  setCampaignId: (value: string | null) => void;
  pitch: string;
  setPitch: (value: string) => void;
  accepted: boolean;
  setAccepted: (value: boolean) => void;
  /** What is wrong with the pitch before it leaves; null when nothing is. */
  problem: PitchProblem | null;
  /** One request per press; nothing leaves without the box ticked, a valid pitch and the CGU version read. */
  send: () => Promise<PanelStatus | null>;
};

export function useIntroductionRequest(options: {
  alias: string;
  /** The language the base judges the acceptance in: the account's. */
  termsLocale: UiLocale;
  onSignedOut: () => void;
}): IntroductionRequest {
  const { alias, termsLocale } = options;
  const [pair, setPair] = useState<{
    alias: string;
    load: Load<PairStateResponse>;
  } | null>(null);
  const [counters, setCounters] = useState<Load<CounterListResponse>>({
    phase: "loading",
  });
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState<PanelStatus>({ kind: "idle" });
  const [campaigns, setCampaigns] = useState<Load<RequestCampaign[]>>({
    phase: "loading",
  });
  const [terms, setTerms] = useState<Load<CurrentTermsResponse>>({
    phase: "loading",
  });
  const [campaignId, setCampaignId] = useState<string | null>(null);
  const [pitch, setPitch] = useState("");
  const [accepted, setAccepted] = useState(false);
  const sending = useRef(false);
  const signedOut = useRef(options.onSignedOut);
  useEffect(() => {
    signedOut.current = options.onSignedOut;
  }, [options.onSignedOut]);

  const readCounter = useCallback(async () => {
    const result = await readCounters();
    if (result.kind === "unauthenticated") {
      signedOut.current();
      return null;
    }
    const next: Load<CounterListResponse> =
      result.kind === "ok"
        ? { phase: "ready", value: result.data }
        : { phase: "failed" };
    setCounters(next);
    return next;
  }, []);

  const readPair = useCallback(async () => {
    const result = await readPairState(alias);
    if (result.kind === "unauthenticated") {
      signedOut.current();
      return;
    }
    setPair({
      alias,
      load:
        result.kind === "ok"
          ? { phase: "ready", value: result.data }
          : { phase: "failed" },
    });
  }, [alias]);

  const reload = useCallback(() => {
    setPair(null);
    void readPair();
    void readCounter();
  }, [readCounter, readPair]);

  useEffect(() => {
    // The reads start at the mount; their answers are the state of the action.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void readPair();
    void readCounter();
  }, [readCounter, readPair]);

  const reloadTerms = useCallback(() => {
    setTerms({ phase: "loading" });
    void readTermsInForce(termsLocale).then((result) => {
      if (result.kind === "unauthenticated") {
        signedOut.current();
        return;
      }
      setTerms(
        result.kind === "ok"
          ? { phase: "ready", value: result.data }
          : { phase: "failed" },
      );
    });
  }, [termsLocale]);

  const openPanel = useCallback(() => {
    setStatus({ kind: "idle" });
    setOpen(true);
    reloadTerms();
    setCampaigns({ phase: "loading" });
    void readBrandCampaigns().then((result) => {
      if (result.kind === "unauthenticated") {
        signedOut.current();
        return;
      }
      setCampaigns(
        result.kind === "ok"
          ? { phase: "ready", value: requestCampaignsOf(result.data) }
          : { phase: "failed" },
      );
    });
  }, [reloadTerms]);

  const closePanel = useCallback(() => {
    if (sending.current) {
      return;
    }
    setOpen(false);
    if (status.kind !== "idle" && status.kind !== "refused") {
      // the door changed the pair (sent, invited, open, capped): the action says it from the API again
      void readPair();
      void readCounter();
    }
  }, [readCounter, readPair, status.kind]);

  const problem = pitchProblemOf(pitch);

  const send = useCallback(async (): Promise<PanelStatus | null> => {
    if (
      sending.current ||
      problem !== null ||
      !accepted ||
      terms.phase !== "ready" ||
      status.kind === "sent"
    ) {
      return null;
    }
    sending.current = true;
    setStatus({ kind: "sending" });
    const result = await sendContactRequest(
      contactRequestBodyOf(alias, campaignId, pitch, terms.value.id),
    );
    sending.current = false;
    if (result.kind === "unauthenticated") {
      signedOut.current();
      setStatus({ kind: "idle" });
      return null;
    }
    let next: PanelStatus;
    if (result.kind === "failed") {
      const failure = requestFailureOf(result);
      next = { kind: "refused", failure };
      if (failure === "stale_terms") {
        // a new version is in force: it is read again and the box is ticked again for it (RG70)
        setAccepted(false);
        reloadTerms();
      }
    } else {
      const outcome = requestOutcomeOf(result.data, alias);
      switch (outcome.kind) {
        case "sent":
          next = outcome;
          setPitch("");
          setAccepted(false);
          setCampaignId(null);
          break;
        case "capped": {
          const read = await readCounter();
          const active = read === null ? null : activeRequestsCapOf(read);
          next =
            active === null
              ? { kind: "refused", failure: "failed" }
              : { kind: "capped", cap: active.cap };
          break;
        }
        case "unavailable":
          next = { kind: "refused", failure: "unavailable" };
          break;
        default:
          next = outcome;
      }
    }
    setStatus(next);
    return next;
  }, [
    accepted,
    alias,
    campaignId,
    pitch,
    problem,
    readCounter,
    reloadTerms,
    status.kind,
    terms,
  ]);

  return {
    alias,
    action: requestActionOf(
      pair?.alias === alias ? pair.load : { phase: "loading" },
      counters,
    ),
    reload,
    open,
    openPanel,
    closePanel,
    status,
    campaigns,
    terms,
    reloadTerms,
    campaignId,
    setCampaignId,
    pitch,
    setPitch,
    accepted,
    setAccepted,
    problem,
    send,
  };
}
