"use client";

// "Mes sessions" (docs/mvp/17 §6.4; 05 RG56, RG143, RG144; CA33; E20b E20.5): the open sessions, one row each with
// its browser, its system and its dates, never a place (RG143); the current one marked « Cet appareil » and without a
// « Fermer »: « Se déconnecter » closes it (E20-Q14). « Fermer toutes les sessions » closes this one too, which the
// fold says BEFORE the red button (17 §6.4); closing the fold sends nothing (E20-Q22). Closing a session is read once,
// by the announcer of the page, and the focus goes to the next row's button, or to the title.
import type { MemberSession } from "@influx/contracts/account";
import { useLocale, useTranslations } from "next-intl";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { useAnnouncer } from "@/components/member/ui/Announcer";
import { Button } from "@/components/member/ui/Button";
import { Disclosure } from "@/components/member/ui/Disclosure";
import { EmptyState } from "@/components/member/ui/EmptyState";
import { PageHeader } from "@/components/member/ui/PageHeader";
import { RowList } from "@/components/member/ui/RowList";
import { Skeleton } from "@/components/member/ui/Skeleton";
import { StatusBadge } from "@/components/member/ui/StatusBadge";
import { ErrorNotice } from "@/components/ui/ErrorNotice";
import { MonitorIcon, SmartphoneIcon } from "@/components/ui/icons";
import {
  DANGER_FOLD_CLASSES,
  SESSION_DEVICE_ICON_CLASSES,
  SESSION_HELP_CLASSES,
  SESSIONS_SECTION_CLASSES,
  SESSIONS_TITLE_CLASSES,
  WARNING_TEXT_CLASSES,
} from "./account-classes";
import { readSessions, revokeAllSessions, revokeSession } from "./account-api";
import {
  browserOf,
  formatDate,
  sessionActivityOf,
  sessionIconOf,
} from "./account-view";
import type { AccountContext } from "./AccountShell";

type State =
  | { kind: "loading" }
  | { kind: "ready"; sessions: MemberSession[] }
  | { kind: "unavailable" };

export function SessionsScreen({ online, signedOut, notices }: AccountContext) {
  const t = useTranslations("account.sessions");
  const tAccount = useTranslations("account");
  const locale = useLocale();
  const announce = useAnnouncer();
  const ids = { list: useId(), warning: useId() };
  const [state, setState] = useState<State>({ kind: "loading" });
  const [refused, setRefused] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  // The row a closed one leaves behind: where the focus goes once the list is drawn again.
  const focusRow = useRef<number | null>(null);

  useEffect(() => {
    let active = true;
    void readSessions().then((result) => {
      if (active) {
        setState(
          result.kind === "ok"
            ? { kind: "ready", sessions: result.data.sessions }
            : { kind: "unavailable" },
        );
      }
    });
    return () => {
      active = false;
    };
  }, [attempt]);

  const reload = useCallback(() => {
    setState({ kind: "loading" });
    setAttempt((count) => count + 1);
  }, []);

  useEffect(() => {
    const row = focusRow.current;
    if (row === null) {
      return;
    }
    focusRow.current = null;
    const buttons = document.querySelectorAll<HTMLElement>(
      "[data-session-close]",
    );
    const next = buttons[Math.min(row, buttons.length - 1)];
    (next ?? document.querySelector<HTMLElement>("main h1"))?.focus();
  }, [state]);

  function browserText(session: MemberSession): string {
    const browser = browserOf(session.browser);
    return browser === null
      ? t("unidentified")
      : t("browser", {
          family: t(`family.${browser.family}`),
          system: t(`system.${browser.system}`),
        });
  }

  function activityText(session: MemberSession): string {
    const activity = sessionActivityOf(
      session.lastActivityAt,
      new Date(),
      locale,
    );
    return activity.kind === "today"
      ? t("activity.today", { time: activity.time })
      : t("activity.other", { date: activity.date });
  }

  async function close(session: MemberSession, position: number) {
    if (busy !== null || !online || state.kind !== "ready") {
      return;
    }
    setBusy(session.id);
    setRefused(false);
    try {
      const result = await revokeSession(session.id);
      if (result.kind === "unauthenticated") {
        signedOut(t("signedOut"));
        return;
      }
      // Closed now, or already (404: unknown, closed or not ours) — either way it is gone.
      if (result.kind === "ok" || result.code === "not_found") {
        if (result.kind === "ok" && result.data.signedOut) {
          signedOut(t("signedOut"));
          return;
        }
        setState({
          kind: "ready",
          sessions: state.sessions.filter((item) => item.id !== session.id),
        });
        announce(t("closed"));
        focusRow.current = position;
        return;
      }
      setRefused(true);
    } finally {
      setBusy(null);
    }
  }

  async function closeAll() {
    if (busy !== null || !online) {
      return;
    }
    setBusy("all");
    setRefused(false);
    try {
      const result = await revokeAllSessions();
      if (result.kind === "failed") {
        setRefused(true);
        return;
      }
      signedOut(t("allClosed"));
    } finally {
      setBusy(null);
    }
  }

  return (
    <>
      <PageHeader titleSize="section" title={t("title")} lead={t("lead")} />
      {notices}
      {state.kind === "loading" ? (
        <Skeleton shape="row" count={3} label={tAccount("loading")} />
      ) : null}
      {state.kind === "unavailable" ? (
        <EmptyState
          kind="error"
          title={tAccount("unavailable")}
          action={
            <Button variant="secondary" onClick={reload}>
              {tAccount("retry")}
            </Button>
          }
        />
      ) : null}
      {refused ? <ErrorNotice>{t("unavailable")}</ErrorNotice> : null}
      {state.kind === "ready" ? (
        <section
          aria-labelledby={ids.list}
          className={SESSIONS_SECTION_CLASSES}
        >
          <h2 id={ids.list} className={SESSIONS_TITLE_CLASSES}>
            {t("listTitle")}
          </h2>
          <RowList
            variant="sessions"
            label={t("title")}
            items={state.sessions.map((session, position) => {
              const Icon =
                sessionIconOf(session.browser) === "smartphone"
                  ? SmartphoneIcon
                  : MonitorIcon;
              const browser = browserText(session);
              const activity = activityText(session);
              return {
                id: session.id,
                title: browser,
                sub: t("line", {
                  opened: formatDate(session.createdAt, locale),
                  activity,
                }),
                media: (
                  <Icon
                    aria-hidden="true"
                    className={SESSION_DEVICE_ICON_CLASSES}
                  />
                ),
                meta: session.current ? (
                  <StatusBadge tone="info">{t("current")}</StatusBadge>
                ) : undefined,
                action: session.current ? undefined : (
                  <Button
                    variant="secondary"
                    size="sm"
                    busy={busy === session.id}
                    busyLabel={t("closing")}
                    aria-label={t("closeLabel", { browser, activity })}
                    aria-disabled={busy !== null || !online ? true : undefined}
                    data-session-close=""
                    onClick={() => void close(session, position)}
                  >
                    {t("closeShort")}
                  </Button>
                ),
              };
            })}
          />
          <p className={SESSION_HELP_CLASSES}>{t("help")}</p>
        </section>
      ) : null}
      <Disclosure
        variant="danger"
        summary={t("closeAll")}
        className={DANGER_FOLD_CLASSES}
      >
        <div className="flex flex-col items-start gap-3">
          <p id={ids.warning} className={WARNING_TEXT_CLASSES}>
            {t("closeAllWarning")}
          </p>
          <Button
            variant="danger"
            busy={busy === "all"}
            busyLabel={t("closing")}
            aria-describedby={ids.warning}
            aria-disabled={busy !== null || !online ? true : undefined}
            onClick={() => void closeAll()}
          >
            {t("closeAllConfirm")}
          </Button>
        </div>
      </Disclosure>
    </>
  );
}
