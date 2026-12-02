"use client";

// Screen 1, the address (docs/mvp/17 §3.1, §3.5; 05 RG3, RG6, RG110, RG112, RG113, RG115; E11.2, E11.3). The door
// chosen is said once, in the meta line, and can be changed; the sign-in page has no step and no role. The
// information notice is visible on this screen, never folded, with Brevo and Apollo.io named (RG6, RUE-S E11-Q1).
// The answer of apps/api is the same whatever the address (RG113): the screen only shows it. A refusal of the
// address is the message of the field (C19), announced as an alert and tied to the field (E11-Q7).
import type { SignupDoor } from "@influx/contracts/auth";
import { ActionLink } from "@/components/member/ui/ActionLink";
import { Button } from "@/components/member/ui/Button";
import { FieldMessage } from "@/components/member/ui/FieldMessage";
import { useLocale, useTranslations } from "next-intl";
import { useId, useRef, useState, type FormEvent } from "react";
import { legalDocumentPath } from "@/lib/legal-documents";
import {
  FIELD_CLASSES,
  inputClasses,
  LABEL_CLASSES,
  PRIVACY_TEXT_CLASSES,
  PRIVACY_TITLE_CLASSES,
  TEXT_LINK_CLASSES,
} from "./auth-classes";
import {
  emailFormMessage,
  isEmailFieldError,
  requestMessage,
  type EmailMessage,
} from "./auth-steps";
import { StepTitle } from "./AuthScreen";
import { requestCode } from "./member-auth";

export function EmailStep({
  door,
  email,
  onEmailChange,
  initialMessage,
  online,
  onSent,
  onChangeDoor,
}: {
  /** Null on the sign-in page: no door is recalled there. */
  door: SignupDoor | null;
  email: string;
  onEmailChange: (email: string) => void;
  /** A message carried from another step (the journey expired on screen 3). */
  initialMessage: EmailMessage;
  online: boolean;
  onSent: (email: string, matchingPhrase: string) => void;
  onChangeDoor: () => void;
}) {
  const t = useTranslations("auth");
  const locale = useLocale();
  const ids = {
    email: useId(),
    emailError: useId(),
    privacy: useId(),
  };
  const [message, setMessage] = useState<EmailMessage>(initialMessage);
  const [busy, setBusy] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || !online) {
      return; // 05 RG110: a double submission has no effect; offline, the banner explains.
    }
    const formMessage = emailFormMessage(email);
    setMessage(formMessage);
    if (formMessage !== null) {
      // E11.2 §5: the focus goes back to the field, which the alert below it names.
      inputRef.current?.focus();
      return;
    }
    setBusy(true);
    try {
      const address = email.trim();
      const result = await requestCode(address, locale);
      if (result.kind !== "ok") {
        setMessage("serviceUnavailable");
        return;
      }
      const outcome = requestMessage(result.data.outcome);
      if (outcome !== null || result.data.matchingPhrase === undefined) {
        setMessage(outcome ?? "serviceUnavailable");
        return;
      }
      onSent(address, result.data.matchingPhrase);
    } finally {
      setBusy(false);
    }
  }

  // E11.2-S06: the refusal of the format goes at the first keystroke; a refusal of the service stays until the next send.
  function change(value: string) {
    if (isEmailFieldError(message)) {
      setMessage(null);
    }
    onEmailChange(value);
  }

  function messageText(value: Exclude<EmailMessage, null>): string {
    switch (value) {
      case "required":
      case "format":
      case "tooLong":
        return t(`emailErrors.${value}`);
      case "serviceUnavailable":
        return t("errors.serviceUnavailable");
      case "sessionLost":
        return t("code.errors.sessionLost");
      default:
        return t(`email.errors.${value}`);
    }
  }

  const isFieldError = isEmailFieldError(message);
  return (
    <>
      <StepTitle
        step={door === null ? null : 1}
        context={door === null ? undefined : t(`context.signup.${door}`)}
        action={
          door === null ? undefined : (
            <ActionLink dense onClick={onChangeDoor}>
              {t("step1.roleChange")}
            </ActionLink>
          )
        }
        lead={t("step1.lead")}
      >
        {door === null ? t("signIn.title") : t("step1.title")}
      </StepTitle>
      <form noValidate onSubmit={submit} className="flex flex-col gap-5">
        <div className={FIELD_CLASSES}>
          <label htmlFor={ids.email} className={LABEL_CLASSES}>
            {t("step1.emailLabel")}
          </label>
          <input
            ref={inputRef}
            id={ids.email}
            type="email"
            inputMode="email"
            autoComplete="email"
            spellCheck={false}
            required
            value={email}
            aria-invalid={isFieldError ? true : undefined}
            aria-describedby={message !== null ? ids.emailError : undefined}
            onChange={(event) => change(event.target.value)}
            className={inputClasses(isFieldError)}
          />
          {message !== null ? (
            <div role="alert">
              <FieldMessage kind="error" id={ids.emailError}>
                {messageText(message)}
              </FieldMessage>
            </div>
          ) : null}
        </div>
        <Button
          type="submit"
          block
          busy={busy}
          busyLabel={t("step1.submitBusy")}
          aria-disabled={!online ? true : undefined}
        >
          {t("step1.submit")}
        </Button>
        {/* 05 RG6: visible from screen 1, never folded away. */}
        <div className="flex flex-col gap-2">
          <h2 id={ids.privacy} className={PRIVACY_TITLE_CLASSES}>
            {t("privacy.title")}
          </h2>
          <p className={PRIVACY_TEXT_CLASSES}>{t("privacy.notice")}</p>
          <a
            href={legalDocumentPath("privacy_policy", locale)}
            target="_blank"
            rel="noopener noreferrer"
            className={TEXT_LINK_CLASSES}
          >
            {t("privacy.link")}
          </a>
        </div>
      </form>
    </>
  );
}
