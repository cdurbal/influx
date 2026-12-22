"use client";

// The memory of « Demandes » (docs/mvp/13 RG63, RG100; 17 §4.6, M6; D45, D48, D78; jalons/l4b line 08), outside the
// components (CLAUDE.md §5): the introductions and the counter read once at the mount, the two filters, the withdrawal
// asked, confirmed or refused. A confirmed withdrawal changes the row at once and frees its place in the counter, then the
// counter is read again and the base's figure wins. Nothing is decided here: the state, the withdrawal and the cap are
// the base's.
import type {
  CounterListResponse,
  IntroductionCard,
} from "@influx/contracts/introductions";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useMember } from "@/components/member/member-context";
import {
  readCounters,
  readOwnIntroductions,
  withdrawIntroduction,
} from "./applications-api";
import {
  withdrawalFailureOf,
  type ActiveCounter,
  type WithdrawalFailure,
} from "./applications-view";
import type { Load } from "./introductions-view";
import {
  ALL_CAMPAIGNS,
  campaignOptionsOf,
  counterAfterWithdrawal,
  filteredRowsOf,
  hasNoCampaign,
  requestsCounterOf,
  rowsOf,
  withdrawnCardsOf,
  type RequestRow,
  type StatusFilter,
} from "./requests-view";

type Data = {
  cards: IntroductionCard[];
  /** Null when the counter could not be read: the list stays, its bar does not. */
  counter: ActiveCounter | null;
  /** The day of a withdrawal made in this visit, by introduction. */
  withdrawnAt: Record<string, string>;
};

/** What a gesture of withdrawal ended with, for the screen to announce. */
export type WithdrawalOutcome = { kind: "withdrawn" | "gone" };

export type RequestsMemory = {
  load: Load<Data>;
  /** Every request of the brand; the screen draws `visible`. */
  rows: RequestRow[];
  visible: RequestRow[];
  campaigns: { id: string; title: string | null }[];
  hasNoCampaign: boolean;
  counter: ActiveCounter | null;
  status: StatusFilter;
  campaign: string;
  setStatus: (status: StatusFilter) => void;
  setCampaign: (campaign: string) => void;
  clearFilters: () => void;
  reload: () => Promise<void>;
  /** The request whose withdrawal is asked, null while no confirmation is open. */
  target: RequestRow | null;
  busy: boolean;
  failure: WithdrawalFailure | null;
  ask: (row: RequestRow) => void;
  cancel: () => void;
  confirm: () => Promise<void>;
};

function counterOf(data: CounterListResponse): ActiveCounter | null {
  return requestsCounterOf(data);
}

export function useRequests({
  onOutcome,
}: {
  /** A request that left the waiting ones, or one the base no longer offers: the screen says so. */
  onOutcome: (outcome: WithdrawalOutcome) => void;
}): RequestsMemory {
  const { signedOut } = useMember();
  const [now] = useState(() => new Date());
  const [load, setLoad] = useState<Load<Data>>({ phase: "loading" });
  const [status, setStatus] = useState<StatusFilter>("all");
  const [campaign, setCampaign] = useState<string>(ALL_CAMPAIGNS);
  const [target, setTarget] = useState<RequestRow | null>(null);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<WithdrawalFailure | null>(null);

  const reload = useCallback(async () => {
    setLoad({ phase: "loading" });
    const [introductions, counters] = await Promise.all([
      readOwnIntroductions(),
      readCounters(),
    ]);
    if (
      introductions.kind === "unauthenticated" ||
      counters.kind === "unauthenticated"
    ) {
      signedOut(null);
      return;
    }
    if (introductions.kind !== "ok") {
      setLoad({ phase: "failed" });
      return;
    }
    setLoad({
      phase: "ready",
      value: {
        cards: introductions.data.introductions,
        counter: counters.kind === "ok" ? counterOf(counters.data) : null,
        withdrawnAt: {},
      },
    });
  }, [signedOut]);

  useEffect(() => {
    // The read starts once, at the mount; its answer is the state of the screen.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void reload();
  }, [reload]);

  const data = load.phase === "ready" ? load.value : null;
  const rows = useMemo(
    () => (data === null ? [] : rowsOf(data.cards, now, data.withdrawnAt)),
    [data, now],
  );
  const visible = useMemo(
    () => filteredRowsOf(rows, status, campaign),
    [rows, status, campaign],
  );
  const campaigns = useMemo(() => campaignOptionsOf(rows), [rows]);
  const withoutCampaign = useMemo(() => hasNoCampaign(rows), [rows]);

  function ask(row: RequestRow) {
    if (busy) {
      return;
    }
    setFailure(null);
    setTarget(row);
  }

  function cancel() {
    if (busy) {
      return;
    }
    setTarget(null);
    setFailure(null);
  }

  async function confirm() {
    if (busy || target === null) {
      return;
    }
    const asked = target;
    setBusy(true);
    setFailure(null);
    const result = await withdrawIntroduction(asked.id);
    setBusy(false);
    if (result.kind === "unauthenticated") {
      signedOut(null);
      return;
    }
    if (result.kind === "ok") {
      // The place is free at once; the base's own figure replaces the estimate as soon as it is read.
      setLoad((current) =>
        current.phase !== "ready"
          ? current
          : {
              phase: "ready",
              value: {
                cards: withdrawnCardsOf(current.value.cards, asked.id),
                counter: counterAfterWithdrawal(
                  current.value.counter,
                  asked.state,
                ),
                withdrawnAt: {
                  ...current.value.withdrawnAt,
                  [asked.id]: new Date().toISOString(),
                },
              },
            },
      );
      setTarget(null);
      onOutcome({ kind: "withdrawn" });
      const counters = await readCounters();
      if (counters.kind === "ok") {
        const counter = counterOf(counters.data);
        setLoad((current) =>
          current.phase !== "ready" || counter === null
            ? current
            : { phase: "ready", value: { ...current.value, counter } },
        );
      }
      return;
    }
    if (withdrawalFailureOf(result) === "gone") {
      // The request is no longer one the member may withdraw: the list is read again, as the base has it.
      setTarget(null);
      onOutcome({ kind: "gone" });
      await reload();
      return;
    }
    setFailure("failed");
  }

  return {
    load,
    rows,
    visible,
    campaigns,
    hasNoCampaign: withoutCampaign,
    counter: data?.counter ?? null,
    status,
    campaign,
    setStatus,
    setCampaign,
    clearFilters: () => {
      setStatus("all");
      setCampaign(ALL_CAMPAIGNS);
    },
    reload,
    target,
    busy,
    failure,
    ask,
    cancel,
    confirm,
  };
}
