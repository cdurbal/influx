"use client";

// The state of M4 (docs/mvp/10 RG63, RG64; 17 §4.4; jalons/l3f, commit 10; jalons/ruh A §2, P E02-Q2), outside the
// component (CLAUDE.md §5). Two ways to a search, one search each:
// - the address: the page of the query of the address asked once, the pages already answered kept (a page is one
//   search of the bucket of the account, so going back asks nothing), a refusal kept until « Réessayer » is pressed;
// - the application: a gesture (a pill, the cross of a criterion, the dialog, the sort, a page) asks the search FIRST
//   and the address follows the answer, so that a refusal (the bucket full, 429) leaves the address, the pills and
//   the results as they were, the application kept for « Réessayer ». A second identical gesture asks nothing.
// The transitions are `searchReducer` and `applyDecisionOf` (creator-search-view.ts, tested alone). Nothing is decided
// here: apps/api and the base say what is open, what is served and when the bucket is full.
import { useCallback, useEffect, useReducer, useRef, useState } from "react";
import { searchCreators } from "./creator-search-api";
import {
  applicationKeyOf,
  applyDecisionOf,
  bodyOf,
  initialSearchState,
  needsAsking,
  queryKeyOf,
  refusalScreenOf,
  screenOf,
  searchFailureOf,
  searchReducer,
  type Application,
  type SearchFailure,
  type SearchQuery,
  type SearchScreen,
} from "./creator-search-view";

/** An application that has not been accepted: being asked, or refused (and kept for « Réessayer »). */
type Pending = Application & {
  phase: "asking" | "refused";
  failure: SearchFailure | null;
  retryAfterSeconds: number | null;
};

export type CreatorSearch = {
  screen: SearchScreen;
  /** Asks the page again after a refusal. */
  retry: () => void;
  /** A gesture of application: one search, the address following its answer. */
  apply: (query: SearchQuery, page?: number) => void;
  /** What the controls read: the application being asked, else what is shown (a refusal gives it back). */
  current: Application;
};

export function useCreatorSearch(options: {
  query: SearchQuery;
  page: number;
  /** The session ended: the shell shows "signed out". */
  onSignedOut: () => void;
  /** The search of an application was answered: the address takes its criteria and its page. */
  onApplied: (query: SearchQuery, page: number) => void;
}): CreatorSearch {
  const { query, page } = options;
  const addressKey = applicationKeyOf({ query, page });
  // What the screen shows: the address, until an application is accepted (then it is the application; the address
  // catches up). An address that changes by itself (the back button) takes the screen back.
  const [shown, setShown] = useState<Application>({ query, page });
  const [seenAddress, setSeenAddress] = useState(addressKey);
  const [pending, setPending] = useState<Pending | null>(null);
  if (seenAddress !== addressKey) {
    setSeenAddress(addressKey);
    if (applicationKeyOf(shown) !== addressKey) {
      setShown({ query, page });
      setPending(null);
    }
  }
  const queryKey = queryKeyOf(shown.query);
  const [state, dispatch] = useReducer(searchReducer, queryKey, (key) =>
    initialSearchState(key),
  );
  const callbacks = useRef(options);
  useEffect(() => {
    callbacks.current = options;
  }, [options]);
  // The page being asked, so that a second run of the effect (React's strict mode) never asks twice.
  const inflight = useRef<string | null>(null);
  // The application whose answer is the one awaited: an older one answering late changes nothing.
  const awaited = useRef<string | null>(null);

  useEffect(() => {
    if (!needsAsking(state, queryKey, shown.page)) {
      return;
    }
    const id = `${queryKey}|${shown.page}`;
    if (inflight.current === id) {
      return;
    }
    inflight.current = id;
    dispatch({ type: "ask", queryKey, page: shown.page });
    void searchCreators(bodyOf(shown.query, shown.page)).then((result) => {
      if (result.kind === "ok") {
        dispatch({
          type: "answer",
          queryKey,
          page: shown.page,
          response: result.data,
        });
      } else if (result.kind === "unauthenticated") {
        callbacks.current.onSignedOut();
      } else {
        dispatch({
          type: "refused",
          queryKey,
          page: shown.page,
          refusal: result,
        });
      }
    });
  }, [state, queryKey, shown]);

  const ask = useCallback((next: Application) => {
    const key = applicationKeyOf(next);
    awaited.current = key;
    setPending({
      ...next,
      phase: "asking",
      failure: null,
      retryAfterSeconds: null,
    });
    void searchCreators(bodyOf(next.query, next.page)).then((result) => {
      if (awaited.current !== key) {
        return;
      }
      if (result.kind === "ok") {
        const nextKey = queryKeyOf(next.query);
        // the pages of the new query start with this one; the page asked, held in `inflight`, is not asked again
        inflight.current = key;
        dispatch({ type: "ask", queryKey: nextKey, page: next.page });
        dispatch({
          type: "answer",
          queryKey: nextKey,
          page: next.page,
          response: result.data,
        });
        setShown(next);
        setPending(null);
        callbacks.current.onApplied(next.query, next.page);
      } else if (result.kind === "unauthenticated") {
        setPending(null);
        callbacks.current.onSignedOut();
      } else {
        setPending({
          ...next,
          phase: "refused",
          failure: searchFailureOf(result),
          retryAfterSeconds: result.retryAfterSeconds ?? null,
        });
      }
    });
  }, []);

  const apply = useCallback(
    (nextQuery: SearchQuery, nextPage = 1) => {
      const next: Application = { query: nextQuery, page: nextPage };
      const asking =
        pending !== null && pending.phase === "asking"
          ? { query: pending.query, page: pending.page }
          : null;
      const decision = applyDecisionOf({ next, shown, asking, state });
      if (decision === "skip") {
        // back to what is shown: an application asked or refused is given up (its answer, if it comes, is not awaited)
        if (applicationKeyOf(next) === applicationKeyOf(shown)) {
          awaited.current = null;
          setPending(null);
        }
        return;
      }
      if (decision === "show") {
        awaited.current = null;
        setPending(null);
        setShown(next);
        callbacks.current.onApplied(next.query, next.page);
        return;
      }
      ask(next);
    },
    [ask, pending, shown, state],
  );

  const retry = useCallback(() => {
    if (pending !== null && pending.phase === "refused") {
      ask({ query: pending.query, page: pending.page });
      return;
    }
    inflight.current = null;
    dispatch({ type: "retry", page: shown.page });
  }, [ask, pending, shown.page]);

  let screen: SearchScreen;
  if (pending === null) {
    screen = screenOf(state, queryKey, shown.page);
  } else if (pending.phase === "asking" || pending.failure === null) {
    screen = { kind: "loading" };
  } else {
    screen = refusalScreenOf(
      state.queryKey === queryKey ? state : initialSearchState(queryKey),
      shown.page,
      {
        failure: pending.failure,
        retryAfterSeconds: pending.retryAfterSeconds,
      },
    );
  }
  const current: Application =
    pending !== null && pending.phase === "asking"
      ? { query: pending.query, page: pending.page }
      : shown;
  return { screen, retry, apply, current };
}
