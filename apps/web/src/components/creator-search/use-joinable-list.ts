"use client";

// The list a request of the page of E09 §10 may join (docs/mvp/10 RG61.1, CA39.5; jalons/ruh line 08, A §4, E09-Q9): the
// `list` of the address, as the brand's own lists say it. ONE read of `GET /v1/me/shortlists` at the mount, only with a
// `list` in the address (a request without one reads nothing), never journalled nor counted against a bucket. The front
// sends the identifier of a list it has read at the brand's, never one it copied from the address unread, and never an
// alias. A read that fails, a list unknown or of another brand, an empty one: none, the request goes without a
// selection (E09-Q8). Nothing is decided here: the base answers 404 to a list that is not the brand's (CA39.2).
import { useEffect, useMemo, useRef, useState } from "react";
import { readShortlists } from "./shortlists-api";
import { joinableListOf, type JoinableList } from "./shortlists-view";

/** What the page knows of the list: still reading it, or the one it may offer (null: none). */
export type JoinableListState =
  { phase: "reading" } | { phase: "done"; list: JoinableList | null };

export function useJoinableList(
  listId: string | null,
  onSignedOut: () => void,
): JoinableListState {
  const [read, setRead] = useState<{
    listId: string;
    list: JoinableList | null;
  } | null>(null);
  const signedOut = useRef(onSignedOut);
  useEffect(() => {
    signedOut.current = onSignedOut;
  }, [onSignedOut]);
  useEffect(() => {
    if (listId === null) {
      return;
    }
    let current = true;
    void readShortlists().then((result) => {
      if (!current) {
        return;
      }
      if (result.kind === "unauthenticated") {
        signedOut.current();
        return;
      }
      setRead({
        listId,
        list:
          result.kind === "ok" && result.data.state === "shortlists"
            ? joinableListOf(result.data.shortlists, listId)
            : null,
      });
    });
    return () => {
      current = false;
    };
  }, [listId]);
  return useMemo<JoinableListState>(
    () =>
      listId === null
        ? { phase: "done", list: null }
        : read !== null && read.listId === listId
          ? { phase: "done", list: read.list }
          : { phase: "reading" },
    [listId, read],
  );
}
