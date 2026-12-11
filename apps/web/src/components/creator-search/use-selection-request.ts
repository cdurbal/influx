"use client";

// The request of a brand to the INFLUXX team (docs/mvp/10 RG1, RG61, RG61.1 to RG61.6, CA39; 17 §4.4; D45, D46, D48,
// D78; jalons/ruh line 08), outside the component (CLAUDE.md §5): what is typed (the message, the campaign, the
// attached selection), what the form is (waiting, sending, sent, refused) and the one `POST` of a press. The same
// memory serves the block « Et ensuite ? » of a selection (E09.3) and the page of the request (E09 §10): a draft stays
// in the memory of the page when the block is folded and is emptied once it is sent (E09-Q12), never in a storage (D60).
// Nothing is decided here: the base trims the message, holds the day's bound, admits a campaign and a list; a refusal is
// only told. The body carries the identifier of ONE list the brand read, or null (CA39.5): never an alias.
import type { CreatorSearchFilters } from "@influx/contracts/creator-search";
import { useCallback, useEffect, useRef, useState } from "react";
import { requestTeamSelection } from "./shortlists-api";
import {
  messageProblemOf,
  requestBodyOf,
  requestCampaignOf,
  selectionFailureOf,
  type JoinableList,
  type SelectionFailure,
} from "./shortlists-view";

/** What the form is: waiting for the brand, sending, sent (the day the team answers by), or refused. */
export type RequestStatus =
  | { kind: "idle" }
  | { kind: "sending" }
  | { kind: "sent"; answerBy: string; joined: boolean }
  | { kind: "not_published" }
  | { kind: "refused"; failure: SelectionFailure };

export type SelectionRequest = {
  status: RequestStatus;
  message: string;
  setMessage: (value: string) => void;
  /** The campaign of the request: the brand's choice, else the address's, else the list's (E09.3-CA03). */
  campaignId: string | null;
  setCampaignId: (value: string | null) => void;
  /** The list the request may join: null when there is none to offer (RG61.1, E09-Q8, E09-Q9). */
  joinable: JoinableList | null;
  /** Whether the list is joined: offered and not unticked (ticked by default, RG61.1). */
  attached: boolean;
  setAttached: (value: boolean) => void;
  /** What is wrong with the message before it leaves; null when nothing is. */
  problem: "too_long" | null;
  /** One request per press: the base counts every request against the day's bound. A sent request is not sent twice. */
  send: () => Promise<RequestStatus | null>;
};

export function useSelectionRequest(options: {
  /** The criteria of the search the request is made from: empty from a selection. */
  filters: CreatorSearchFilters;
  /** The campaign of the address; null from a selection. */
  askedCampaignId: string | null;
  /** The campaign of the selection the block belongs to; null elsewhere. */
  listCampaignId: string | null;
  /** The ids of the campaigns a request may name, once read; null while they are not. */
  admittedCampaignIds: readonly string[] | null;
  joinable: JoinableList | null;
  /** The session ended: the shell shows "signed out". */
  onSignedOut: () => void;
}): SelectionRequest {
  const { filters, joinable } = options;
  const [message, setMessage] = useState("");
  const [chosen, setChosen] = useState<string | null | undefined>(undefined);
  const [detached, setDetached] = useState(false);
  const [status, setStatus] = useState<RequestStatus>({ kind: "idle" });
  const sending = useRef(false);
  const signedOut = useRef(options.onSignedOut);
  useEffect(() => {
    signedOut.current = options.onSignedOut;
  }, [options.onSignedOut]);

  const campaignId =
    chosen !== undefined
      ? chosen
      : requestCampaignOf(
          options.askedCampaignId,
          options.listCampaignId,
          options.admittedCampaignIds,
        );
  const attached = joinable !== null && !detached;
  const problem = messageProblemOf(message);

  const send = useCallback(async (): Promise<RequestStatus | null> => {
    if (sending.current || problem !== null || status.kind === "sent") {
      return null;
    }
    sending.current = true;
    setStatus({ kind: "sending" });
    const joined = attached && joinable !== null;
    const result = await requestTeamSelection(
      requestBodyOf(filters, campaignId, message, joined ? joinable.id : null),
    );
    sending.current = false;
    if (result.kind === "unauthenticated") {
      signedOut.current();
      setStatus({ kind: "idle" });
      return null;
    }
    let next: RequestStatus;
    if (result.kind === "failed") {
      next = { kind: "refused", failure: selectionFailureOf(result) };
    } else if (result.data.state === "requested") {
      next = { kind: "sent", answerBy: result.data.answerBy, joined };
      setMessage("");
    } else {
      next = { kind: "not_published" };
    }
    setStatus(next);
    return next;
  }, [attached, campaignId, filters, joinable, message, problem, status.kind]);

  return {
    status,
    message,
    setMessage,
    campaignId,
    setCampaignId: setChosen,
    joinable,
    attached,
    setAttached: (value) => setDetached(!value),
    problem,
    send,
  };
}
