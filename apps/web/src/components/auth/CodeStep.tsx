"use client";

// Screen 2, the code (E11.4; docs/mvp/17 §3.2, §3.5, §3.6; 05 RG42, RG47 to RG51, RG112, RG115, RG136, RG137;
// RUE-B E11-Q10, Q12, Q13; RUE-S E11-Q6, Q8). Six boxes drawn, ONE field (C49): the code offered by the system or
// pasted fills them at once, and a screen reader hears one field. The sixth digit sends the code; the button stays,
// for the keyboard and for screen readers. The neutral sentence of RG112 stays on the screen, the same for every
// address (RUE-S E11-Q6). The matching phrase sits ABOVE the field with its instruction (RG48), so that a forged page
// is seen before typing. The countdown is drawn each second, hidden from screen readers, and told every ten seconds
// by the region of the journey (C29). A code that can no longer succeed takes the field away and leaves « Request
// a new code » in its place (RG137). « I haven't received the code » opens the panel of 17 §3.3 inside the card.
import { RESEND_DELAY_SECONDS, type SignupDoor } from "@influx/contracts/auth";
import { ActionLink } from "@/components/member/ui/ActionLink";
import { useAnnouncer } from "@/components/member/ui/Announcer";
import { Button } from "@/components/member/ui/Button";
import { describedByOf } from "@/components/member/ui/field-ids";
import { FieldMessage } from "@/components/member/ui/FieldMessage";
import { Notice } from "@/components/member/ui/Notice";
import { OtpField } from "@/components/member/ui/OtpField";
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
  SENTENCE_LINK_CLASSES,
} from "./auth-classes";
import {
  announcedSeconds,
  codeFormMessage,
  resendLineOf,
  resendSecondsLeft,
  verifyStepOf,
  type CodeMessage,
  type VerifyStep,
} from "./auth-steps";
import { StepTitle } from "./AuthScreen";
import { CodeNotReceived } from "./CodeNotReceived";
import { requestCode, verifyCode } from "./member-auth";

const CODE_LENGTH = 6;

/** Stands for the address in its sentence, so that the address alone is drawn in bold (E11.4-S03). */
const ADDRESS_MARK = "\u0000";

export function CodeStep({
  email,
  matchingPhrase,
  resendAvailableAt,
  door,
  online,
  onVerified,
  onResent,
  onChangeEmail,
}: {
  email: string;
  matchingPhrase: string;
  /** When a new code may be asked for (epoch milliseconds, RG50): the countdown starts from it. */
  resendAvailableAt: number;
  /** Null on the sign-in page: the contract asks for a door, the real role decides (RG66). */
  door: SignupDoor | null;
  online: boolean;
  /** Any outcome but an error of the code: the parent routes (17 §2.5). */
  onVerified: (step: Exclude<VerifyStep, { kind: "codeError" }>) => void;
  onResent: (matchingPhrase: string) => void;
  /** « Change » and « Correct my address »: the address step of the same door, the journey reset (E11-Q5). */
  onChangeEmail: () => void;
}) {
  const t = useTranslations("auth");
  const locale = useLocale();
  const announce = useAnnouncer();
  const codeId = useId();
  const ids = {
    message: `${codeId}-message`,
    help: `${codeId}-hint`,
    phrase: useId(),
    panel: useId(),
  };
  const [code, setCode] = useState("");
  const [message, setMessage] = useState<CodeMessage>(null);
  const [closed, setClosed] = useState(false);
  const [busy, setBusy] = useState(false);
  // Read once, at mount: a resumed journey (D66) goes on with the delay left, not a full one.
  const [secondsLeft, setSecondsLeft] = useState(() =>
    resendSecondsLeft(resendAvailableAt, Date.now()),
  );
  const [showHelp, setShowHelp] = useState(false);
  const focusPending = useRef(false);

  // 05 RG50: the resend countdown, drawn each second.
  useEffect(() => {
    if (secondsLeft <= 0) {
      return undefined;
    }
    const timer = setTimeout(() => setSecondsLeft(secondsLeft - 1), 1_000);
    return () => clearTimeout(timer);
  }, [secondsLeft]);

  // 17 §3.2, RUE-B E11-Q10: told every ten seconds and at the last one, never each second.
  const announced = announcedSeconds(secondsLeft);
  const countdownText =
    announced > 0 ? t("code.resend.countdown", { seconds: announced }) : null;
  useEffect(() => {
    if (countdownText !== null) {
      announce(countdownText);
    }
  }, [countdownText, announce]);

  // After a new code, the field (back if it was closed) takes the focus that its button had, once drawn.
  useEffect(() => {
    if (focusPending.current) {
      focusPending.current = false;
      document.getElementById(codeId)?.focus();
    }
  });

  /** 17 §3.5: the boxes are kept and selected, ready for the corrected code. */
  function selectCode() {
    const input = document.getElementById(codeId);
    if (input instanceof HTMLInputElement) {
      input.focus();
      input.select();
    }
  }

  async function verify(value: string) {
    if (busy || !online) {
      return;
    }
    const formMessage = codeFormMessage(value);
    if (formMessage !== null) {
      setMessage(formMessage);
      selectCode();
      return;
    }
    setBusy(true);
    try {
      const result = await verifyCode(value, door ?? "advertiser");
      const step =
        result.kind === "ok"
          ? verifyStepOf(result.data, door !== null)
          : ({
              kind: "codeError",
              message: { key: "verifyUnavailable" },
              closed: false,
            } as const);
      if (step.kind !== "codeError") {
        onVerified(step);
        return;
      }
      setMessage(step.message);
      setClosed(step.closed);
      if (!step.closed) {
        selectCode();
      }
    } finally {
      setBusy(false);
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void verify(code);
  }

  function change(digits: string) {
    // E11.4-S07: the message of the code goes at the first keystroke.
    setMessage(null);
    setCode(digits);
    if (digits.length === CODE_LENGTH && digits !== code) {
      void verify(digits); // 17 §3.2: sent at the sixth digit, or by a whole code pasted over the last one.
    }
  }

  async function resend() {
    if (busy || !online) {
      return;
    }
    setBusy(true);
    try {
      const result = await requestCode(email, locale);
      const phrase =
        result.kind === "ok" && result.data.outcome === "sent"
          ? result.data.matchingPhrase
          : undefined;
      if (phrase === undefined) {
        setMessage({ key: "resendLimit" });
        return;
      }
      onResent(phrase);
      setCode("");
      setMessage(null);
      setClosed(false);
      setSecondsLeft(RESEND_DELAY_SECONDS);
      focusPending.current = true;
    } finally {
      setBusy(false);
    }
  }

  function messageText(value: Exclude<CodeMessage, null>): string {
    switch (value.key) {
      case "invalid":
        return t("code.errors.invalid", { remaining: value.remaining });
      case "resendLimit":
        return t("code.resend.limit");
      default:
        return t(`code.errors.${value.key}`);
    }
  }

  // E11-Q7, Q12: the message of the code is C19, announced as an alert; the limit of the resends is a warning,
  // the code itself is not refused.
  const messageLine =
    message === null ? null : (
      <div role="alert">
        <FieldMessage
          kind={message.key === "resendLimit" ? "warning" : "error"}
          id={ids.message}
        >
          {messageText(message)}
        </FieldMessage>
      </div>
    );
  const hasError = message !== null && message.key !== "resendLimit";
  const [beforeAddress = "", afterAddress = ""] = t("step2.sentTo", {
    email: ADDRESS_MARK,
  }).split(ADDRESS_MARK);
  const line = resendLineOf(secondsLeft, closed);
  return (
    <>
      <StepTitle
        step={door === null ? null : 2}
        context={
          door === null ? t("context.signIn") : t(`context.signup.${door}`)
        }
        lead={
          <>
            {beforeAddress}
            <b>{email}</b>
            {afterAddress}{" "}
            <button
              type="button"
              onClick={onChangeEmail}
              className={SENTENCE_LINK_CLASSES}
            >
              {t("step2.changeEmail")}
            </button>
          </>
        }
      >
        {t("step2.title")}
      </StepTitle>
      {/* 05 RG112, RUE-S E11-Q6: the one sentence of success before the code, the same for any address. */}
      <Notice tone="info">{t("code.sent")}</Notice>
      {/* 05 RG48, RUE-S E11-Q8: above the field, its instruction never folded. */}
      <section aria-labelledby={ids.phrase} className={CODE_PHRASE_CLASSES}>
        <p id={ids.phrase} className={CODE_PHRASE_LABEL_CLASSES}>
          {t("step2.phrase.label")}
        </p>
        <p lang={locale} className={CODE_PHRASE_TEXT_CLASSES}>
          {matchingPhrase}
        </p>
        <p className={CODE_PHRASE_HELP_CLASSES}>{t("step2.phrase.help")}</p>
      </section>
      {closed ? (
        // 05 RG137, RUE-B E11-Q12: the field is gone; a new code, once the delay is over, takes its place.
        <div className={CODE_FIELD_CLASSES}>
          {messageLine}
          {secondsLeft > 0 ? null : (
            <Button
              block
              busy={busy}
              aria-disabled={!online ? true : undefined}
              onClick={resend}
            >
              {t("step2.newCode")}
            </Button>
          )}
        </div>
      ) : (
        <form noValidate onSubmit={submit} className="flex flex-col gap-5">
          <div className={CODE_FIELD_CLASSES}>
            <OtpField
              id={codeId}
              label={t("step2.codeLabel")}
              value={code}
              onChange={change}
              invalid={hasError}
              busy={busy}
              describedBy={describedByOf(
                message !== null && ids.message,
                ids.help,
              )}
            />
            {messageLine}
            <p id={ids.help} className={CODE_HELP_CLASSES}>
              {t("step2.stayInTab")} {t("step2.autoSubmitHint")}
            </p>
          </div>
          <Button
            type="submit"
            block
            busy={busy}
            busyLabel={t("step2.submitBusy")}
            aria-disabled={!online ? true : undefined}
          >
            {door === null ? t("step2.signIn") : t("step2.continueSignup")}
          </Button>
        </form>
      )}
      <div className={CODE_ROW_CLASSES}>
        {line === "countdown" ? (
          <span aria-hidden="true" className="tabular-nums">
            {t("step2.resendIn", { seconds: secondsLeft })}
          </span>
        ) : line === "resend" ? (
          <ActionLink
            dense
            onClick={resend}
            aria-disabled={busy || !online ? true : undefined}
          >
            {t("step2.resend")}
          </ActionLink>
        ) : null}
        <ActionLink
          dense
          aria-expanded={showHelp}
          aria-controls={showHelp ? ids.panel : undefined}
          onClick={() => setShowHelp(!showHelp)}
        >
          {t("step2.notReceived.label")}
        </ActionLink>
      </div>
      {showHelp ? (
        <CodeNotReceived
          id={ids.panel}
          email={email}
          online={online}
          onChangeEmail={onChangeEmail}
        />
      ) : null}
    </>
  );
}
