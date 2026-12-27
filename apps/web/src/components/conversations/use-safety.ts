"use client";

// The memory of the safety gestures of a thread (docs/mvp/12 RG79 to RG89; jalons/l4h/modele.md §5, §6, §8), outside
// the components (CLAUDE.md §5): whether the pair is blocked and whether the session may lift it, the closed lists of
// reasons (read when a dialog first opens), the session's own reports of the thread, and the three gestures. Nothing is
// decided here: the API says what is blocked and what is allowed; a refusal comes back as a sentence of its own.
import type {
  BlockPayload,
  BlockStateResponse,
  LiftBlockPayload,
  OwnReport,
  ReportPayload,
  SafetyReasonsResponse,
} from "@influx/contracts/conversations";
import type { RelayResult } from "@influx/web-platform/relay-client";
import { useCallback, useEffect, useRef, useState } from "react";
import { useMember } from "@/components/member/member-context";
import {
  blockThread,
  liftThreadBlock,
  readBlockState,
  readOwnReports,
  readSafetyReasons,
  reportThread,
} from "./conversations-api";
import { safetyRefusalOf, type SafetyRefusal } from "./safety-view";

export type SafetyOutcome =
  { kind: "ok" } | { kind: "refused"; refusal: SafetyRefusal };

export type ReasonsLoad =
  | { phase: "idle" }
  | { phase: "loading" }
  | { phase: "failed" }
  | { phase: "ready"; reasons: SafetyReasonsResponse };

export type Safety = {
  /** Null until the API has said; then whether the pair is blocked and whether this session may lift it. */
  block: BlockStateResponse | null;
  reports: readonly OwnReport[];
  reasons: ReasonsLoad;
  /** Reads the closed lists of reasons, once (again after a failure). */
  loadReasons: () => void;
  report: (payload: ReportPayload) => Promise<SafetyOutcome>;
  blockPair: (payload: BlockPayload) => Promise<SafetyOutcome>;
  lift: (payload: LiftBlockPayload) => Promise<SafetyOutcome>;
};

export function useSafety(
  conversationId: string,
  /** The refusal the API says a write to the common space meets: a change of it says the block may have changed. */
  commonWriteRefusal: string | null,
  /** Runs once a block is posed or lifted: the frame is read again, so that the writing zone follows. */
  onChanged: () => void,
): Safety {
  const { signedOut } = useMember();
  const [block, setBlock] = useState<BlockStateResponse | null>(null);
  const [reports, setReports] = useState<readonly OwnReport[]>([]);
  const [reasons, setReasons] = useState<ReasonsLoad>({ phase: "idle" });
  const reasonsBusy = useRef(false);
  const reasonsRead = useRef(false);

  const readBlock = useCallback(async () => {
    const result = await readBlockState(conversationId);
    if (result.kind === "ok") {
      setBlock(result.data);
    }
  }, [conversationId]);
  const readReports = useCallback(async () => {
    const result = await readOwnReports();
    if (result.kind === "ok") {
      setReports(result.data.reports);
    }
  }, []);

  // read once on opening, and again when the refusal of the common space changes (the block may have changed)
  useEffect(() => {
    let current = true;
    void readBlockState(conversationId).then((result) => {
      if (current && result.kind === "ok") {
        setBlock(result.data);
      }
    });
    return () => {
      current = false;
    };
  }, [conversationId, commonWriteRefusal]);
  useEffect(() => {
    let current = true;
    void readOwnReports().then((result) => {
      if (current && result.kind === "ok") {
        setReports(result.data.reports);
      }
    });
    return () => {
      current = false;
    };
  }, []);

  const loadReasons = useCallback(() => {
    if (reasonsBusy.current || reasonsRead.current) {
      return;
    }
    reasonsBusy.current = true;
    setReasons({ phase: "loading" });
    void readSafetyReasons().then((result) => {
      reasonsBusy.current = false;
      reasonsRead.current = result.kind === "ok";
      setReasons(
        result.kind === "ok"
          ? { phase: "ready", reasons: result.data }
          : { phase: "failed" },
      );
    });
  }, []);

  const outcomeOf = useCallback(
    (result: RelayResult<unknown>): SafetyOutcome => {
      if (result.kind === "ok") {
        return { kind: "ok" };
      }
      if (result.kind === "unauthenticated") {
        signedOut(null);
        return { kind: "refused", refusal: "failed" };
      }
      return { kind: "refused", refusal: safetyRefusalOf(result) };
    },
    [signedOut],
  );

  const report = useCallback(
    async (payload: ReportPayload) => {
      const outcome = outcomeOf(await reportThread(conversationId, payload));
      // a refused report may still say that the cap was met: what waits is read again either way
      void readReports();
      return outcome;
    },
    [conversationId, outcomeOf, readReports],
  );
  const blockPair = useCallback(
    async (payload: BlockPayload) => {
      const outcome = outcomeOf(await blockThread(conversationId, payload));
      void readBlock();
      if (outcome.kind === "ok") {
        onChanged();
      }
      return outcome;
    },
    [conversationId, onChanged, outcomeOf, readBlock],
  );
  const lift = useCallback(
    async (payload: LiftBlockPayload) => {
      const outcome = outcomeOf(await liftThreadBlock(conversationId, payload));
      void readBlock();
      if (outcome.kind === "ok") {
        onChanged();
      }
      return outcome;
    },
    [conversationId, onChanged, outcomeOf, readBlock],
  );

  return { block, reports, reasons, loadReasons, report, blockPair, lift };
}
