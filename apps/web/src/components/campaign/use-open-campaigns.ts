"use client";

// The state of the creator's campaign search (docs/mvp/11 RG29, RG33, RG35, RG36 as D129 amends it; 17 §5.5; D129 (3)),
// outside the component (CLAUDE.md §5). The address is the search: the page of its query is read once, and a gesture
// (a pill, the cross of a chip, the dialog, the sort, a page) shows its own search at once and hands its address to
// the page (`onApplied`), so that a reload and the back button read it again; an address that changes by itself (the
// back button) takes the screen back. A late answer for another address changes nothing (`feedReducer`,
// open-campaigns-view.ts, tested alone). Nothing is decided here: apps/api filters, orders, counts and pages, and says
// when a read is too soon.
import { useCallback, useEffect, useReducer, useRef, useState } from "react";
import { searchOpenCampaigns } from "./open-campaigns-api";
import {
  feedBodyOf,
  feedKeyOf,
  feedReducer,
  initialFeedState,
  type FeedAddress,
  type FeedState,
} from "./open-campaigns-view";

export type OpenCampaignsSearch = {
  state: FeedState;
  /** The search the screen shows (the address's, or the last gesture's while the address follows). */
  shown: FeedAddress;
  /** A gesture: its search is shown and asked, the address follows; the search already shown asks nothing. */
  apply: (next: FeedAddress) => void;
  /** Asks the page shown again (the retry of a refusal). */
  retry: () => void;
};

export function useOpenCampaigns(options: {
  /** The search of the address of the page. */
  address: FeedAddress;
  /** The session ended: the shell shows "signed out". */
  onSignedOut: () => void;
  /** A gesture changed the search: the address takes it. */
  onApplied: (next: FeedAddress) => void;
}): OpenCampaignsSearch {
  const { address } = options;
  const addressKey = feedKeyOf(address);
  const [shown, setShown] = useState<FeedAddress>(address);
  const [seenAddress, setSeenAddress] = useState(addressKey);
  if (seenAddress !== addressKey) {
    setSeenAddress(addressKey);
    if (feedKeyOf(shown) !== addressKey) {
      setShown(address);
    }
  }
  const shownKey = feedKeyOf(shown);
  const [attempt, setAttempt] = useState(0);
  const [state, dispatch] = useReducer(feedReducer, shownKey, (key) =>
    initialFeedState(key),
  );
  const callbacks = useRef(options);
  useEffect(() => {
    callbacks.current = options;
  }, [options]);
  // The read being made, so that a second run of the effect (React's strict mode) never asks twice: every page is one
  // read of the bucket of the account (RG21).
  const inflight = useRef<string | null>(null);

  useEffect(() => {
    const id = `${shownKey}|${attempt}`;
    if (inflight.current === id) {
      return;
    }
    inflight.current = id;
    dispatch({ type: "ask", key: shownKey });
    void searchOpenCampaigns(feedBodyOf(shown)).then((result) => {
      if (result.kind === "ok") {
        dispatch({ type: "answer", key: shownKey, response: result.data });
      } else if (result.kind === "unauthenticated") {
        callbacks.current.onSignedOut();
      } else {
        dispatch({ type: "refused", key: shownKey, refusal: result });
      }
    });
  }, [shown, shownKey, attempt]);

  const apply = useCallback(
    (next: FeedAddress) => {
      if (feedKeyOf(next) === shownKey) {
        return;
      }
      setShown(next);
      callbacks.current.onApplied(next);
    },
    [shownKey],
  );

  const retry = useCallback(() => setAttempt((count) => count + 1), []);

  // until the effect has asked the page of a new search, the screen of the old one is not shown for it
  return {
    state: state.key === shownKey ? state : initialFeedState(shownKey),
    shown,
    apply,
    retry,
  };
}
