"use client";

// The memory of the supervision notice (docs/mvp/12 RG103, RG104; archives/jalons/l4f/modele.md §6, §7), outside the components
// (CLAUDE.md §5): whether the information is due before the first message, the text of the version in force, and the
// taking note of it. Nothing is decided here: « due » is the API's answer, once per account and per version. A read that
// fails leaves the thread usable (the send itself answers 409 while the notice is due); the screen is not a consent
// and has no refusal, so the only gesture is the acknowledgement.
import type { SupervisionNoticeVersion } from "@influx/contracts/conversations";
import { useCallback, useEffect, useRef, useState } from "react";
import { useMember } from "@/components/member/member-context";
import {
  acknowledgeSupervisionNotice,
  readSupervisionNotice,
} from "./conversations-api";

export type SupervisionNoticeMemory = {
  /** The version to show, or null when nothing is due (read not over, none in force, already taken note of). */
  due: SupervisionNoticeVersion | null;
  /** The acknowledgement is on its way. */
  busy: boolean;
  /** The last acknowledgement did not go through: the same gesture tries again. */
  failed: boolean;
  /** Takes note of the version shown. */
  acknowledge: () => void;
  /** Reads again whether the notice is due (after a send the base refused for it). */
  reload: () => void;
};

export function useSupervisionNotice(): SupervisionNoticeMemory {
  const { signedOut } = useMember();
  const [due, setDue] = useState<SupervisionNoticeVersion | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [run, setRun] = useState(0);
  const flying = useRef(false);

  useEffect(() => {
    let live = true;
    void readSupervisionNotice().then((result) => {
      if (!live) {
        return;
      }
      if (result.kind === "ok") {
        setDue(result.data.required ? result.data.version : null);
      } else if (result.kind === "unauthenticated") {
        signedOut(null);
      }
    });
    return () => {
      live = false;
    };
  }, [run, signedOut]);

  const acknowledge = useCallback(() => {
    if (due === null || flying.current) {
      return;
    }
    flying.current = true;
    setBusy(true);
    setFailed(false);
    void acknowledgeSupervisionNotice(due.versionId).then((result) => {
      flying.current = false;
      setBusy(false);
      if (result.kind === "ok") {
        setDue(null);
      } else if (result.kind === "unauthenticated") {
        signedOut(null);
      } else {
        setFailed(true);
      }
    });
  }, [due, signedOut]);

  const reload = useCallback(() => setRun((count) => count + 1), []);

  return { due, busy, failed, acknowledge, reload };
}
