"use client";

// The "code frais" step before a sensitive action (docs/mvp/05 RG57; 17 §6.1, §6.3; RUE-B E20-Q8; RUE-S E11-Q8, §3):
// a sign-in code sent to the address of the session, valid for this one action. It is drawn in the section of its
// screen, without a card: its title (focused on arrival), the sentence that says where the code goes and the one
// button that sends it (nothing leaves when the step opens, RG44), then the notice, the matching phrase above the
// field (RG48, its instruction never folded), the six boxes of C49, the button of the gesture, the resend and the
// way out. The journey token of the code lives in this component's state only: never stored, forgotten once used,
// closed or abandoned (C4.c of the J7 commit 7), so that the code dies with the tab. The sixth digit sends the code.
import {
  LOGIN_CODE_PATTERN,
  RESEND_DELAY_SECONDS,
} from "@influx/contracts/auth";
import type { ReauthPurpose } from "@influx/contracts/account";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import {
  CODE_FIELD_CLASSES,
  CODE_HELP_CLASSES,
  CODE_PHRASE_CLASSES,
  CODE_PHRASE_HELP_CLASSES,
  CODE_PHRASE_LABEL_CLASSES,
  CODE_PHRASE_TEXT_CLASSES,
  CODE_ROW_CLASSES,
  HELP_CLASSES,
} from "@/components/auth/auth-classes";
import { announcedSeconds } from "@/components/auth/auth-steps";
import { ActionLink } from "@/components/member/ui/ActionLink";
import { useAnnouncer } from "@/components/member/ui/Announcer";
import { Button } from "@/components/member/ui/Button";
import { describedByOf } from "@/components/member/ui/field-ids";
import { FieldMessage } from "@/components/member/ui/FieldMessage";
import { CARD_TITLE } from "@/components/member/ui/heading-classes";
import { Notice } from "@/components/member/ui/Notice";
import { OtpField } from "@/components/member/ui/OtpField";
import { ErrorNotice } from "@/components/ui/ErrorNotice";
import { requestFreshCode, verifyFreshCode } from "./account-api";
import { ACTIONS_CLASSES } from "./account-classes";
import {
  freshCodeRequestMessage,
  freshCodeStepOf,
  type FreshCodeMessage,
} from "./account-view";

type Sent = { token: string; phrase: string };

/** The four gestures that ask for a fresh code: the button that validates says which one (U63). */
export type FreshCodeGesture =
  "emailChange" | "export" | "download" | "deletion";

export function FreshCode({
  purpose,
  gesture,
  email,
  online,
  headingAs: Heading = "h3",
  onVerified,
  onCancel,
}: {
  purpose: ReauthPurpose;
  /** What the code is for, written on the button that validates it. */
  gesture: FreshCodeGesture;
  /** The address of the session, where the code goes (never one typed). */
  email: string;
  online: boolean;
  /** `h3` inside a section that has its `h2` (the address); `h2` when the step stands under the `h1`. */
  headingAs?: "h2" | "h3";
  onVerified: () => void;
  onCancel: () => void;
}) {
  const t = useTranslations("account.freshCode");
  const tAccount = useTranslations("account");
  const locale = useLocale();
  const announce = useAnnouncer();
  const codeId = useId();
  const ids = {
    title: useId(),
    phrase: useId(),
    message: `${codeId}-message`,
    help: `${codeId}-hint`,
  };
  const titleRef = useRef<HTMLHeadingElement>(null);
  const [sent, setSent] = useState<Sent | null>(null);
  const [code, setCode] = useState("");
  const [message, setMessage] = useState<{
    key: FreshCodeMessage;
    remaining?: number;
  } | null>(null);
  const [busy, setBusy] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(0);

  // Closed while a code was being checked (the fold of the deletion, step 1 of the address): the gesture is abandoned,
  // a code verified after it is never handed on (RUE-S §3).
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    titleRef.current?.focus();
    return () => {
      mounted.current = false;
    };
  }, []);

  // The field takes the focus once the code has left (and after a resend).
  useEffect(() => {
    if (sent !== null) {
      document.getElementById(codeId)?.focus();
    }
  }, [sent, codeId]);

  // 05 RG50: the resend countdown, drawn each second.
  useEffect(() => {
    if (secondsLeft <= 0) {
      return undefined;
    }
    const timer = setTimeout(() => setSecondsLeft(secondsLeft - 1), 1_000);
    return () => clearTimeout(timer);
  }, [secondsLeft]);

  // RUE-B E20-Q8 (E11-Q10): told every ten seconds and at the last one, never each second.
  const announced = announcedSeconds(secondsLeft);
  const countdownText =
    announced > 0 ? t("countdown", { seconds: announced }) : null;
  useEffect(() => {
    if (countdownText !== null) {
      announce(countdownText);
    }
  }, [countdownText, announce]);

  function selectCode() {
    const input = document.getElementById(codeId);
    if (input instanceof HTMLInputElement) {
      input.focus();
      input.select();
    }
  }

  async function send() {
    if (busy || !online) {
      return;
    }
    setBusy(true);
    try {
      const result = await requestFreshCode(purpose);
      const refusal = freshCodeRequestMessage(result);
      if (refusal !== null || result.kind !== "ok") {
        setMessage({ key: refusal ?? "sendUnavailable" });
        return;
      }
      setSent({
        token: result.data.reauthToken ?? "",
        phrase: result.data.matchingPhrase ?? "",
      });
      setCode("");
      setMessage(null);
      setSecondsLeft(RESEND_DELAY_SECONDS);
    } finally {
      setBusy(false);
    }
  }

  async function verify(value: string) {
    if (busy || !online || sent === null) {
      return;
    }
    if (value === "") {
      setMessage({ key: "required" });
      selectCode();
      return;
    }
    if (!LOGIN_CODE_PATTERN.test(value)) {
      setMessage({ key: "format" });
      selectCode();
      return;
    }
    setBusy(true);
    try {
      const step = freshCodeStepOf(
        await verifyFreshCode(purpose, value, sent.token),
      );
      if (!mounted.current) {
        return;
      }
      if (step.kind === "verified") {
        setSent(null); // the token is spent: forgotten at once
        onVerified();
        return;
      }
      setMessage({ key: step.message, remaining: step.remaining });
      if (step.closed) {
        setSent(null); // RG137: only a new code helps
        setCode("");
        return;
      }
      selectCode();
    } finally {
      setBusy(false);
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void verify(code);
  }

  function change(digits: string) {
    // The message of the code goes at the first keystroke.
    setMessage(null);
    setCode(digits);
    if (digits.length === 6 && digits !== code) {
      void verify(digits); // 17 §3.2: sent at the sixth digit
    }
  }

  const messageText =
    message === null
      ? null
      : message.key === "invalid"
        ? t("messages.invalid", { remaining: message.remaining ?? 1 })
        : t(`messages.${message.key}`);

  return (
    <div className="flex flex-col gap-4">
      <Heading
        id={ids.title}
        ref={titleRef}
        tabIndex={-1}
        className={CARD_TITLE}
      >
        {t("title")}
      </Heading>
      {sent === null ? (
        <>
          <p className={HELP_CLASSES}>{t("lead", { email })}</p>
          {messageText !== null ? (
            <ErrorNotice>{messageText}</ErrorNotice>
          ) : null}
          <div className={ACTIONS_CLASSES}>
            <Button
              variant="secondary"
              busy={busy}
              busyLabel={t("sending")}
              aria-disabled={!online ? true : undefined}
              onClick={() => void send()}
            >
              {t("send")}
            </Button>
            <ActionLink dense onClick={onCancel}>
              {tAccount("cancel")}
            </ActionLink>
          </div>
        </>
      ) : (
        <>
          <Notice tone="info">{t("sent", { email })}</Notice>
          {/* 05 RG48, RUE-S E11-Q8: above the field, its instruction never folded. */}
          <section aria-labelledby={ids.phrase} className={CODE_PHRASE_CLASSES}>
            <p id={ids.phrase} className={CODE_PHRASE_LABEL_CLASSES}>
              {t("phraseLabel")}
            </p>
            <p lang={locale} className={CODE_PHRASE_TEXT_CLASSES}>
              {sent.phrase}
            </p>
            <p className={CODE_PHRASE_HELP_CLASSES}>{t("phraseHelp")}</p>
          </section>
          <form noValidate onSubmit={submit} className="flex flex-col gap-5">
            <div className={CODE_FIELD_CLASSES}>
              <OtpField
                id={codeId}
                label={t("codeLabel")}
                value={code}
                onChange={change}
                invalid={messageText !== null}
                busy={busy}
                describedBy={describedByOf(
                  messageText !== null && ids.message,
                  ids.help,
                )}
              />
              {messageText !== null ? (
                <div role="alert">
                  <FieldMessage kind="error" id={ids.message}>
                    {messageText}
                  </FieldMessage>
                </div>
              ) : null}
              <p id={ids.help} className={CODE_HELP_CLASSES}>
                {t("stayInTab")} {t("autoSubmitHint")}
              </p>
            </div>
            <Button
              type="submit"
              busy={busy}
              busyLabel={t("submitBusy")}
              aria-disabled={!online ? true : undefined}
              className="self-start"
            >
              {t(`submitFor.${gesture}`)}
            </Button>
          </form>
          <div className={CODE_ROW_CLASSES}>
            {secondsLeft > 0 ? (
              <span aria-hidden="true" className="tabular-nums">
                {t("resendIn", { seconds: secondsLeft })}
              </span>
            ) : (
              <ActionLink
                dense
                onClick={() => void send()}
                aria-disabled={busy || !online ? true : undefined}
              >
                {t("resend")}
              </ActionLink>
            )}
            <ActionLink
              dense
              onClick={() => {
                setSent(null);
                onCancel();
              }}
            >
              {tAccount("cancel")}
            </ActionLink>
          </div>
        </>
      )}
    </div>
  );
}
