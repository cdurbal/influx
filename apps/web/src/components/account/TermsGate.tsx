"use client";

// The blocking re-acceptance of the terms of service (docs/mvp/17 §6.7; 05 RG28, CA70; RUE-B §6): shown
// before any page of the space while a version in force waits for acceptance, on the layout of the entry (C50, wide,
// its card from 640 px, no navigation). It shows EXACTLY the version whose `id` the acceptance sends (RG24), in the
// language served (RG25). Refusing signs out WITHOUT deleting the account; the rights of the person stay reachable from
// here (J7 A3: "mes préférences", "mes données"), and the privacy policy says how to write to INFLUXX.
import type { TermsToAccept } from "@influx/contracts/account";
import type { CurrentTermsResponse } from "@influx/contracts/terms";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  ENTRY_LEAD_CLASSES,
  ENTRY_TITLE_CLASSES,
  ENTRY_TOP_CLASSES,
  INFO_CLASSES,
} from "@/components/auth/auth-classes";
import { signOut } from "@/components/auth/member-auth";
import { LegalMarkdown } from "@/components/legal/LegalMarkdown";
import { AuthLayout } from "@/components/member/ui/AuthLayout";
import { Button } from "@/components/member/ui/Button";
import { Notice } from "@/components/member/ui/Notice";
import { Section } from "@/components/member/ui/Section";
import { Skeleton } from "@/components/member/ui/Skeleton";
import { ErrorNotice } from "@/components/ui/ErrorNotice";
import { Link } from "@/i18n/navigation";
import { LEGAL_DOCUMENT_SLUGS } from "@/lib/legal-documents";
import { parseLegalMarkdown } from "@/lib/legal-markdown";
import { memberPageHref } from "@/lib/member-paths";
import {
  INLINE_LINK_CLASSES,
  TERMS_ACTIONS_CLASSES,
  TERMS_DOCUMENT_CLASSES,
  TERMS_HELP_CLASSES,
  TERMS_RIGHTS_LIST_CLASSES,
} from "./account-classes";
import { acceptTerms, readTermsToAccept } from "./account-api";
import { formatDate } from "./account-view";

type Text =
  | { kind: "loading" }
  | { kind: "ready"; terms: CurrentTermsResponse }
  | { kind: "unavailable" };

type Message = "newerVersion" | "acceptUnavailable" | null;

export function TermsGate({
  termsToAccept,
  onAccepted,
  onRefused,
}: {
  termsToAccept: TermsToAccept;
  /** Reads the account again: the gate goes once nothing is left to accept. */
  onAccepted: () => Promise<void>;
  onRefused: (message: string) => void;
}) {
  const t = useTranslations("account");
  const locale = useLocale();
  const titleRef = useRef<HTMLHeadingElement>(null);
  const [text, setText] = useState<Text>({ kind: "loading" });
  const [message, setMessage] = useState<Message>(null);
  const [busy, setBusy] = useState<"accept" | "refuse" | null>(null);

  useEffect(() => {
    let active = true;
    void readTermsToAccept(termsToAccept.locale).then((result) => {
      if (active) {
        setText(
          result.kind === "ok"
            ? { kind: "ready", terms: result.data }
            : { kind: "unavailable" },
        );
      }
    });
    return () => {
      active = false;
    };
  }, [termsToAccept.locale, termsToAccept.versionId]);

  useEffect(() => {
    titleRef.current?.focus();
  }, []);

  const blocks = useMemo(
    () => (text.kind === "ready" ? parseLegalMarkdown(text.terms.content) : []),
    [text],
  );

  async function accept(terms: CurrentTermsResponse) {
    if (busy !== null) {
      return;
    }
    setBusy("accept");
    try {
      const result = await acceptTerms(terms.id);
      if (result.kind === "ok") {
        await onAccepted();
        return;
      }
      if (result.kind === "unauthenticated") {
        await onAccepted(); // the frame sends the member to the sign-in page
        return;
      }
      if (result.code === "conflict") {
        // Another version came into force meanwhile: the account is read again, then its text.
        setMessage("newerVersion");
        await onAccepted();
        return;
      }
      setMessage("acceptUnavailable");
    } finally {
      setBusy(null);
    }
  }

  async function refuse() {
    if (busy !== null) {
      return;
    }
    setBusy("refuse");
    try {
      // 05 RG28: refusing is signing out; the account and its data stay.
      await signOut();
      onRefused(t("terms.refused"));
    } finally {
      setBusy(null);
    }
  }

  const privacyHref = `/${LEGAL_DOCUMENT_SLUGS.privacy_policy[locale]}`;

  return (
    <AuthLayout width="wide" brand={{ label: t("brand"), href: `/${locale}` }}>
      <div className={ENTRY_TOP_CLASSES}>
        <h1 ref={titleRef} tabIndex={-1} className={ENTRY_TITLE_CLASSES}>
          {t("terms.title")}
        </h1>
        <p className={ENTRY_LEAD_CLASSES}>
          {t("terms.lead", {
            label: termsToAccept.versionLabel,
            date: formatDate(termsToAccept.effectiveFrom, locale),
          })}
        </p>
      </div>
      {message === "newerVersion" ? (
        <Notice tone="info">{t("terms.newerVersion")}</Notice>
      ) : null}
      {text.kind === "loading" ? (
        <Skeleton shape="line" count={4} label={t("terms.loading")} />
      ) : null}
      {text.kind === "unavailable" ? (
        <ErrorNotice>{t("terms.unavailable")}</ErrorNotice>
      ) : null}
      {text.kind === "ready" ? (
        <section
          aria-label={t("terms.documentLabel", {
            label: text.terms.versionLabel,
          })}
          className={TERMS_DOCUMENT_CLASSES}
        >
          {text.terms.isFallback ? (
            <p role="note" className={INFO_CLASSES}>
              {t("terms.fallback")}
            </p>
          ) : null}
          <article lang={text.terms.locale}>
            <LegalMarkdown blocks={blocks} variant="keo" />
          </article>
        </section>
      ) : null}
      <div className={TERMS_ACTIONS_CLASSES}>
        {message === "acceptUnavailable" ? (
          <ErrorNotice>{t("terms.acceptUnavailable")}</ErrorNotice>
        ) : null}
        {text.kind === "ready" ? (
          <Button
            busy={busy === "accept"}
            busyLabel={t("terms.accepting")}
            aria-disabled={busy !== null ? true : undefined}
            onClick={() => void accept(text.terms)}
          >
            {t("terms.accept")}
          </Button>
        ) : null}
        <Button
          variant="secondary"
          aria-disabled={busy !== null ? true : undefined}
          onClick={() => void refuse()}
        >
          {t("terms.refuse")}
        </Button>
        <p className={TERMS_HELP_CLASSES}>{t("terms.refuseHelp")}</p>
      </div>
      <Section variant="account" title={t("terms.rightsTitle")}>
        <p className={TERMS_HELP_CLASSES}>{t("terms.rightsText")}</p>
        <ul className={TERMS_RIGHTS_LIST_CLASSES}>
          <li>
            <Link
              href={memberPageHref("accountPreferences", locale)}
              className={INLINE_LINK_CLASSES}
            >
              {t("terms.rightsPreferences")}
            </Link>
          </li>
          <li>
            <Link
              href={memberPageHref("accountData", locale)}
              className={INLINE_LINK_CLASSES}
            >
              {t("terms.rightsData")}
            </Link>
          </li>
        </ul>
        <p className={TERMS_HELP_CLASSES}>
          {t("terms.contact")}{" "}
          <Link href={privacyHref} className={INLINE_LINK_CLASSES}>
            {t("terms.contactLink")}
          </Link>
        </p>
      </Section>
    </AuthLayout>
  );
}
