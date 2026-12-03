"use client";

// The automatic save of "mes informations" (docs/mvp/jalons/rue/modele-archi.md §2; modele-secu §4): the
// fields are sent by themselves after a pause, in ONE call that carries all that differs from the account as
// last served, so that a burst of keystrokes is a single PATCH /v1/me (each call that changes something emits one
// `lead.updated`, RG15, RG73). The rules that decide what is sent are pure (account-view.ts); this hook is the
// timer and the queue around them.
//   - the timer is the form's, restarted at each change, with the delay of the field changed last (a language or a
//     status 600 ms, a country 1 500 ms or when its field is left);
//   - one call at a time; the answer is adopted as the account, then what differs is computed again;
//   - a refused country is put back and said under its field, the rest leaves at the next term; any other refusal,
//     a failure or the lack of a connection keeps what was typed and offers « Réessayer », which is one call: no
//     attempt is ever made by itself;
//   - the call also leaves when the page goes to the background and when the screen goes away, through the relay
//     alone (same origin): no other channel, and never a copy of the draft kept in the browser.
// `companyName` is never sent (RUE-P E20-Q1).
import type { MeResponse } from "@influx/contracts/account";
import { useCallback, useEffect, useRef, useState } from "react";
import { useAnnouncer } from "@/components/member/ui/Announcer";
import { updateMe } from "./account-api";
import {
  DETAILS_SAVE_DELAY_MS,
  changedFieldsOf,
  detailsRefusalOf,
  detailsSaveDelayOf,
  draftOf,
  type DetailsDraft,
} from "./account-view";

/** The four states of C25 and the time of the last save, as an instant the screen writes in its language. */
export type DetailsSaveStatus = {
  state: "idle" | "saving" | "saved" | "failed";
  savedAt: string | null;
};

export type DetailsSave = {
  draft: DetailsDraft;
  status: DetailsSaveStatus;
  /** The country the API refused: it has been put back, and C19 says it under the field. */
  countryRefused: boolean;
  /** A field changed: the draft is updated at once, the call leaves at the end of the pause. */
  change: <Field extends keyof DetailsDraft>(
    field: Field,
    value: DetailsDraft[Field],
  ) => void;
  /** Sends now what is waiting for the end of its pause (the member leaves a field). */
  flush: () => void;
  /** « Réessayer »: one call, now. */
  retry: () => void;
};

export function useDetailsSave({
  me,
  online,
  refresh,
  recoveredMessage,
}: {
  me: MeResponse;
  online: boolean;
  refresh: () => Promise<void>;
  /** The sentence the announcer reads when a retry succeeds: the only announcement of a success (U31). */
  recoveredMessage: string;
}): DetailsSave {
  const announce = useAnnouncer();
  const [draft, setDraft] = useState<DetailsDraft>(() => draftOf(me));
  const [status, setStatus] = useState<DetailsSaveStatus>({
    state: "idle",
    savedAt: null,
  });
  const [countryRefused, setCountryRefused] = useState(false);

  const draftRef = useRef(draft);
  const servedRef = useRef(me);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const inFlight = useRef(false);
  const failed = useRef(false);
  const mounted = useRef(true);
  // What the callbacks read when they run, never what they closed over.
  const latest = useRef({ online, refresh, recoveredMessage, announce });
  useEffect(() => {
    latest.current = { online, refresh, recoveredMessage, announce };
  });
  const sendRef = useRef<() => Promise<void>>(async () => {});

  // The account as the frame served it last (read again after a save, an address change…).
  useEffect(() => {
    servedRef.current = me;
  }, [me]);

  const arm = useCallback((delay: number) => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => void sendRef.current(), delay);
  }, []);

  const send = useCallback(async () => {
    clearTimeout(timer.current);
    timer.current = undefined;
    if (inFlight.current) {
      // Taken again when the answer comes: what differs is then computed afresh.
      return;
    }
    const body = changedFieldsOf(servedRef.current, draftRef.current);
    if (body === null) {
      if (failed.current && mounted.current) {
        failed.current = false;
        setStatus((previous) => ({ ...previous, state: "idle" }));
      }
      return;
    }
    if (!latest.current.online) {
      failed.current = true;
      if (mounted.current) {
        setStatus((previous) => ({ ...previous, state: "failed" }));
      }
      return;
    }
    inFlight.current = true;
    if (mounted.current) {
      setStatus((previous) => ({ ...previous, state: "saving" }));
    }
    try {
      const result = await updateMe(body);
      if (result.kind === "ok") {
        servedRef.current = result.data;
        if (mounted.current) {
          setCountryRefused(false);
          setStatus({ state: "saved", savedAt: new Date().toISOString() });
          if (failed.current) {
            latest.current.announce(latest.current.recoveredMessage);
          }
        }
        failed.current = false;
        void latest.current.refresh();
      } else if (detailsRefusalOf(result) === "countryUnavailable") {
        // The refused country is put back; the other fields of the same call were refused with it and leave at the
        // next term (RUE-A §2).
        const restored = {
          ...draftRef.current,
          countryCode: servedRef.current.countryCode,
        };
        draftRef.current = restored;
        if (mounted.current) {
          setDraft(restored);
          setCountryRefused(true);
          setStatus((previous) => ({ ...previous, state: "idle" }));
        }
      } else {
        failed.current = true;
        if (mounted.current) {
          setStatus((previous) => ({ ...previous, state: "failed" }));
        }
      }
    } finally {
      inFlight.current = false;
    }
    // A change made during the call waits for its own pause; one that has none armed yet is armed now.
    if (
      !failed.current &&
      timer.current === undefined &&
      changedFieldsOf(servedRef.current, draftRef.current) !== null
    ) {
      arm(DETAILS_SAVE_DELAY_MS);
    }
  }, [arm]);
  useEffect(() => {
    sendRef.current = send;
  }, [send]);

  const change = useCallback(
    <Field extends keyof DetailsDraft>(
      field: Field,
      value: DetailsDraft[Field],
    ) => {
      const next = { ...draftRef.current, [field]: value };
      draftRef.current = next;
      setDraft(next);
      if (field === "countryCode") {
        setCountryRefused(false);
      }
      arm(detailsSaveDelayOf(field));
    },
    [arm],
  );

  const flush = useCallback(() => {
    if (timer.current !== undefined) {
      void sendRef.current();
    }
  }, []);

  const retry = useCallback(() => {
    void sendRef.current();
  }, []);

  useEffect(() => {
    mounted.current = true;
    function leave() {
      if (
        document.visibilityState === "hidden" &&
        timer.current !== undefined
      ) {
        void sendRef.current();
      }
    }
    document.addEventListener("visibilitychange", leave);
    return () => {
      document.removeEventListener("visibilitychange", leave);
      if (timer.current !== undefined) {
        void sendRef.current();
      }
      mounted.current = false;
    };
  }, []);

  return { draft, status, countryRefused, change, flush, retry };
}
