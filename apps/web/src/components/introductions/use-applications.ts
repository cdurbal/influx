"use client";

// The memory of « Mes candidatures » (docs/mvp/11 RG63, RG71, RG76, RG81; 17 §5.7, C8; D45, D48, D78; jalons/l4b line 07),
// outside the components (CLAUDE.md §5): the introductions and the counter read once at the mount, the chosen tab, the
// withdrawal asked, confirmed or refused. A confirmed withdrawal changes the card at once and frees its place in the
// counter, then the counter is read again and the base's figure wins. Nothing is decided here: the state, the
// withdrawal and the cap are the base's.
import type { IntroductionCard } from "@influx/contracts/introductions";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useMember } from "@/components/member/member-context";
import { activeCounterOf } from "./application-view";
import {
  readCounters,
  readOwnIntroductions,
  withdrawIntroduction,
} from "./applications-api";
import {
  counterAfterWithdrawal,
  rowsOf,
  rowsOfTab,
  withdrawalFailureOf,
  withdrawnCardsOf,
  type ActiveCounter,
  type ApplicationRow,
  type ApplicationTab,
  type WithdrawalFailure,
} from "./applications-view";
import type { Load } from "./introductions-view";

type Data = {
  cards: IntroductionCard[];
  /** Null when the counter could not be read: the list stays, its bar does not. */
  counter: ActiveCounter | null;
  /** The day of a withdrawal made in this visit, by introduction. */
  withdrawnAt: Record<string, string>;
};

/** What a gesture of withdrawal ended with, for the screen to announce. */
export type WithdrawalOutcome = {
  kind: "withdrawn" | "gone";
  title: string | null;
};

export type ApplicationsMemory = {
  load: Load<Data>;
  rows: ApplicationRow[];
  active: ApplicationRow[];
  done: ApplicationRow[];
  counter: ActiveCounter | null;
  tab: ApplicationTab;
  setTab: (tab: ApplicationTab) => void;
  reload: () => Promise<void>;
  /** The application whose withdrawal is asked, null while no confirmation is open. */
  target: ApplicationRow | null;
  busy: boolean;
  failure: WithdrawalFailure | null;
  ask: (row: ApplicationRow) => void;
  cancel: () => void;
  confirm: () => Promise<void>;
};

export function useApplications({
  onOutcome,
}: {
  /** An application that left the actives, or one the base no longer offers: the screen says so. */
  onOutcome: (outcome: WithdrawalOutcome) => void;
}): ApplicationsMemory {
  const { signedOut } = useMember();
  const [now] = useState(() => new Date());
  const [load, setLoad] = useState<Load<Data>>({ phase: "loading" });
  const [tab, setTab] = useState<ApplicationTab>("active");
  const [target, setTarget] = useState<ApplicationRow | null>(null);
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
        counter:
          counters.kind === "ok"
            ? activeCounterOf(counters.data.counters)
            : null,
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
  const active = useMemo(() => rowsOfTab(rows, "active"), [rows]);
  const done = useMemo(() => rowsOfTab(rows, "done"), [rows]);

  function ask(row: ApplicationRow) {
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
      onOutcome({ kind: "withdrawn", title: asked.campaignTitle });
      const counters = await readCounters();
      if (counters.kind === "ok") {
        const counter = activeCounterOf(counters.data.counters);
        setLoad((current) =>
          current.phase !== "ready" || counter === null
            ? current
            : { phase: "ready", value: { ...current.value, counter } },
        );
      }
      return;
    }
    if (withdrawalFailureOf(result) === "gone") {
      // The application is no longer one the member may withdraw: the list is read again, as the base has it.
      setTarget(null);
      onOutcome({ kind: "gone", title: asked.campaignTitle });
      await reload();
      return;
    }
    setFailure("failed");
  }

  return {
    load,
    rows,
    active,
    done,
    counter: data?.counter ?? null,
    tab,
    setTab,
    reload,
    target,
    busy,
    failure,
    ask,
    cancel,
    confirm,
  };
}
