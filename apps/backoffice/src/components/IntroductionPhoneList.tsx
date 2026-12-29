"use client";

// Queue 8 on a phone (D58; docs/mvp/17b §1.7; jalons/l4k/vues-telephone.md §2, L4K-08): the entries in a list, a row a link of
// 64 px at least, opened by a touch, which takes the entry in charge (the opening is the claim, as at the workstation).
// A row says the trading name and the reference, the deadline in words (the entries past it first, written « Hors
// délai »), the origin and the alias, the campaign and the holder of the lock; never a registered name, a pseudonym,
// an amount, a filter, a sort, a counter nor an action of mass. The server orders; this only draws.
import type { RelayResult } from "@influx/web-platform/relay-client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { messages } from "@/messages/fr";
import { HELP_CLASSES } from "./auth-classes";
import { searchIntroductionEntries } from "./backoffice-api";
import { ErrorNotice } from "./ErrorNotice";
import { listRowOf, searchOf } from "./introduction-queue-view";
import { phoneRowOf, type PhoneRow } from "./phone-view";
import {
  PHONE_LIST_CLASSES,
  PHONE_ROW_CLASSES,
  PHONE_ROW_LINE_CLASSES,
  PHONE_ROW_TITLE_CLASSES,
} from "./phone-classes";
import { DueMark } from "./PhoneDue";
import { Button } from "./ui/Button";
import { DECISION_TITLE_CLASSES } from "./ui/decision-layout-classes";
import { EmptyState } from "./ui/EmptyState";
import { Skeleton } from "./ui/Skeleton";

const t = messages.phone.queue;

type State =
  | { kind: "loading" }
  | { kind: "failed" }
  | { kind: "ready"; rows: PhoneRow[]; next: string | null };

/** The rows of one page of the queue, in the order the server serves them. */
async function readPage(
  cursor: string | null,
): Promise<RelayResult<{ rows: PhoneRow[]; next: string | null }>> {
  const page = await searchIntroductionEntries(
    searchOf(cursor === null ? {} : { cursor }),
  );
  return page.kind === "ok"
    ? {
        kind: "ok",
        data: {
          rows: page.data.items.map((item) =>
            phoneRowOf(listRowOf(item), page.data.asOf),
          ),
          next: page.data.nextCursor,
        },
      }
    : page;
}

export function IntroductionPhoneList() {
  const [state, setState] = useState<State>({ kind: "loading" });
  const [more, setMore] = useState(false);

  const load = useCallback(() => {
    setState({ kind: "loading" });
    void readPage(null).then((result) =>
      setState(
        result.kind === "ok"
          ? { kind: "ready", ...result.data }
          : { kind: "failed" },
      ),
    );
  }, []);

  useEffect(() => {
    let alive = true;
    void readPage(null).then((result) => {
      if (alive) {
        setState(
          result.kind === "ok"
            ? { kind: "ready", ...result.data }
            : { kind: "failed" },
        );
      }
    });
    return () => {
      alive = false;
    };
  }, []);

  function loadMore(cursor: string, rows: PhoneRow[]) {
    setMore(true);
    void readPage(cursor).then((result) => {
      setMore(false);
      if (result.kind === "ok") {
        setState({
          kind: "ready",
          rows: [...rows, ...result.data.rows],
          next: result.data.next,
        });
      } else {
        setState({ kind: "failed" });
      }
    });
  }

  return (
    <>
      <h1 className={DECISION_TITLE_CLASSES}>{messages.queue.introductions}</h1>
      <p className={HELP_CLASSES}>{t.lead}</p>
      {state.kind === "loading" ? (
        <Skeleton shape="row" count={3} label={messages.common.loading} />
      ) : null}
      {state.kind === "failed" ? (
        <div className="flex flex-col items-start gap-3">
          <ErrorNotice>{t.error}</ErrorNotice>
          <Button size="lg" variant="secondary" onClick={load}>
            {messages.common.retry}
          </Button>
        </div>
      ) : null}
      {state.kind === "ready" && state.rows.length === 0 ? (
        <EmptyState kind="empty" title={t.empty} />
      ) : null}
      {state.kind === "ready" && state.rows.length > 0 ? (
        <>
          <ul aria-label={t.listLabel} className={PHONE_LIST_CLASSES}>
            {state.rows.map((row) => (
              <li key={row.id}>
                <Link
                  href={row.href}
                  prefetch={false}
                  aria-label={row.label}
                  className={PHONE_ROW_CLASSES}
                  data-phone-row=""
                >
                  <span className={PHONE_ROW_TITLE_CLASSES}>{row.title}</span>
                  {row.due === null ? null : (
                    <span className={PHONE_ROW_LINE_CLASSES}>
                      <DueMark due={row.due} />
                    </span>
                  )}
                  <span className={PHONE_ROW_LINE_CLASSES}>{row.source}</span>
                  <span className={PHONE_ROW_LINE_CLASSES}>{row.place}</span>
                </Link>
              </li>
            ))}
          </ul>
          {state.next === null ? null : (
            <div>
              <Button
                size="lg"
                variant="secondary"
                busy={more}
                busyLabel={t.loadingMore}
                onClick={() => {
                  if (!more && state.next !== null) {
                    loadMore(state.next, state.rows);
                  }
                }}
              >
                {t.more}
              </Button>
            </div>
          )}
        </>
      ) : null}
    </>
  );
}
