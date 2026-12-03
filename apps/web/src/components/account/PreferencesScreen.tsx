"use client";

// "Mes préférences de communication" (docs/mvp/17 §6.2; 05 RG34, RG35, RG92 to RG96; E20b E20.4): the value in
// force in a panel, its date and its origin written in full; ONE action to withdraw, no reason asked, effective at
// once. An unsubscription that came back from Brevo is shown as such, never as an error (RG96). What withdrawing does
// not change is said beside it (RG35, RG94). Reachable while a version of the terms waits (J7 A3): consent is
// withdrawn at any time. The success is read once, by the announcer of the page (E20-Q23); its notice has no role.
import type { ConsentResponse } from "@influx/contracts/account";
import { useLocale, useTranslations } from "next-intl";
import { useCallback, useEffect, useState } from "react";
import { useAnnouncer } from "@/components/member/ui/Announcer";
import { Button } from "@/components/member/ui/Button";
import { CheckLists } from "@/components/member/ui/CheckLists";
import { EmptyState } from "@/components/member/ui/EmptyState";
import { InnerPanel } from "@/components/member/ui/InnerPanel";
import { Notice } from "@/components/member/ui/Notice";
import { PageHeader } from "@/components/member/ui/PageHeader";
import { Section } from "@/components/member/ui/Section";
import { Skeleton } from "@/components/member/ui/Skeleton";
import { ErrorNotice } from "@/components/ui/ErrorNotice";
import { readConsent, updateConsent } from "./account-api";
import { consentOriginOf, formatDate } from "./account-view";
import {
  ACCOUNT_SECTION_CLASSES,
  CONSENT_HELP_CLASSES,
  CONSENT_SINCE_CLASSES,
  CONSENT_STATE_CLASSES,
  CONSENT_VALUE_CLASSES,
  PANEL_CLASSES,
  STACK_CLASSES,
} from "./account-classes";
import type { AccountContext } from "./AccountShell";

type State =
  | { kind: "loading" }
  | { kind: "ready"; consent: ConsentResponse }
  | { kind: "unavailable" };

export function PreferencesScreen({ online, notices }: AccountContext) {
  const t = useTranslations("account.preferences");
  const tAccount = useTranslations("account");
  const locale = useLocale();
  const announce = useAnnouncer();
  const [state, setState] = useState<State>({ kind: "loading" });
  const [done, setDone] = useState<"withdrawn" | "granted" | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    void readConsent().then((result) => {
      if (active) {
        setState(
          result.kind === "ok"
            ? { kind: "ready", consent: result.data }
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

  async function change(granted: boolean) {
    if (busy || !online) {
      return;
    }
    setBusy(true);
    setFailed(false);
    try {
      const result = await updateConsent(granted);
      if (result.kind !== "ok") {
        setFailed(true);
        return;
      }
      const { granted: now, occurredAt, source } = result.data;
      setState({
        kind: "ready",
        consent: { granted: now, occurredAt, source },
      });
      const outcome = granted ? "granted" : "withdrawn";
      setDone(outcome);
      announce(t(`done.${outcome}`));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <PageHeader titleSize="section" title={t("title")} />
      {notices}
      {state.kind === "loading" ? (
        <Skeleton shape="row" count={2} label={tAccount("loading")} />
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
      {state.kind === "ready" ? (
        <Section
          variant="account"
          title={t("cardTitle")}
          className={ACCOUNT_SECTION_CLASSES}
        >
          <InnerPanel
            variant="readonly"
            className={PANEL_CLASSES}
            action={
              state.consent.occurredAt !== null &&
              state.consent.source !== null ? (
                <span className={CONSENT_SINCE_CLASSES}>
                  {t("since", {
                    date: formatDate(state.consent.occurredAt, locale),
                    origin: t(
                      `origin.${consentOriginOf(state.consent.source)}`,
                    ),
                  })}
                </span>
              ) : undefined
            }
          >
            <span className={CONSENT_STATE_CLASSES}>
              {t("stateLabel")}{" "}
              <b className={CONSENT_VALUE_CLASSES}>
                {state.consent.granted ? t("granted") : t("withdrawn")}
              </b>
            </span>
          </InnerPanel>
          <div className={STACK_CLASSES}>
            <Button
              variant="secondary"
              busy={busy}
              busyLabel={
                state.consent.granted ? t("withdrawing") : t("granting")
              }
              aria-disabled={!online || undefined}
              onClick={() => void change(!state.consent.granted)}
              className="self-start"
            >
              {state.consent.granted ? t("withdraw") : t("grant")}
            </Button>
            <p className={CONSENT_HELP_CLASSES}>
              {state.consent.granted ? t("withdrawHelp") : t("grantHelp")}
            </p>
          </div>
          {done !== null ? (
            <Notice tone="success" announce={false}>
              {t(`done.${done}`)}
            </Notice>
          ) : null}
          {failed ? <ErrorNotice>{t("unavailable")}</ErrorNotice> : null}
        </Section>
      ) : null}
      <Section
        variant="account"
        title={t("unchanged.title")}
        className={ACCOUNT_SECTION_CLASSES}
      >
        <CheckLists
          columns={[
            {
              tone: "yes",
              items: [
                t("unchanged.code"),
                t("unchanged.introductions"),
                t("unchanged.account"),
              ],
            },
          ]}
        />
      </Section>
    </>
  );
}
