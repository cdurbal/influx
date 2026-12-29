"use client";

// The memory of the recap card (docs/mvp/12 RG156 to RG159; l4j/modele.md §7, §8), outside the components (CLAUDE.md §5):
// the recaps read through the relay at the cadence of the frame, and the agreement of the reader's own side, once. The
// side is the session's, never sent; the API says what it refuses (replaced, already agreed, thread not writable).
import type { MemberRecap } from "@influx/contracts/conversations";
import { useCallback, useRef, useState } from "react";
import { useMember } from "@/components/member/member-context";
import { agreeToRecap, readRecaps } from "./conversations-api";
import { POLL_MS } from "./conversations-cadence";
import { agreeRefusalOf, type AgreeRefusal } from "./recap-view";
import { usePoll, type Poll } from "./use-poll";

export type Recaps = {
  /** The recaps as the API served them, once read; null while they are not known or when the read failed. */
  recaps: readonly MemberRecap[] | null;
  /** The recap an agreement is in flight for, null otherwise. */
  agreeing: number | null;
  refusal: AgreeRefusal | null;
  /** Gives the reader's agreement on `seq`; true once it is accepted. */
  agree: (seq: number) => Promise<boolean>;
  poll: Poll<readonly MemberRecap[]>;
};

export function useRecaps(conversationId: string): Recaps {
  const { signedOut } = useMember();
  const read = useCallback(async () => {
    const result = await readRecaps(conversationId);
    return result.kind === "ok"
      ? { kind: "ok" as const, data: result.data.recaps }
      : result;
  }, [conversationId]);
  const poll = usePoll(read, POLL_MS.conversation);
  const [agreeing, setAgreeing] = useState<number | null>(null);
  const [refusal, setRefusal] = useState<AgreeRefusal | null>(null);
  const flying = useRef(false);
  const { refresh } = poll;

  const agree = useCallback(
    async (seq: number) => {
      if (flying.current) {
        return false;
      }
      flying.current = true;
      setAgreeing(seq);
      setRefusal(null);
      const result = await agreeToRecap(conversationId, seq);
      flying.current = false;
      setAgreeing(null);
      if (result.kind === "unauthenticated") {
        signedOut(null);
        return false;
      }
      if (result.kind === "ok") {
        refresh();
        return true;
      }
      setRefusal(agreeRefusalOf(result));
      // a refusal says the recap changed under the reader: it is read again
      refresh();
      return false;
    },
    [conversationId, signedOut, refresh],
  );

  return {
    recaps: poll.load.phase === "ready" ? poll.load.value : null,
    agreeing,
    refusal,
    agree,
    poll,
  };
}
