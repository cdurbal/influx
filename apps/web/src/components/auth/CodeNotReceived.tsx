"use client";

// "Je ne reçois pas le code" (E11.4-S13 to S17; docs/mvp/17 §3.3; 05 RG60, RG65, CA26): a panel IN the card — a
// journey in progress is never left — with the three gestures as numbered steps (C51): check the spam folders,
// correct the address, then report it through the rescue channel, from another address, in the form under them.
// The channel never gives a code, never opens a session and never puts two members in touch: the screen says so,
// and announces no delay that no written policy holds. The answer is one value whatever the addresses; a refusal
// is C19 under the form (RUE-B E11-Q12), the report recorded is told by the region of the journey (C29).
import { CARD_TITLE } from "@/components/member/ui/heading-classes";
import { useAnnouncer } from "@/components/member/ui/Announcer";
import { Button } from "@/components/member/ui/Button";
import { memberTextAreaClasses } from "@/components/member/ui/field-classes";
import { FieldMessage } from "@/components/member/ui/FieldMessage";
import { Notice } from "@/components/member/ui/Notice";
import { NumberedSteps } from "@/components/member/ui/NumberedSteps";
import { MAX_DELIVERY_REPORT_MESSAGE_LENGTH } from "@influx/contracts/support";
import { useLocale, useTranslations } from "next-intl";
import { useId, useState, type FormEvent } from "react";
import {
  FIELD_CLASSES,
  inputClasses,
  LABEL_CLASSES,
  RESCUE_CLASSES,
  RESCUE_PROMISE_CLASSES,
  SENTENCE_LINK_CLASSES,
} from "./auth-classes";
import { contactFormMessage, type ContactMessage } from "./auth-steps";
import { reportCodeNotReceived } from "./member-auth";

type Outcome = "received" | "rateLimited" | "serviceUnavailable" | null;

export function CodeNotReceived({
  id,
  email,
  online,
  onChangeEmail,
}: {
  /** The id the button that opens the panel controls (`aria-controls`). */
  id: string;
  /** The sign-in address the code was sent to. */
  email: string;
  online: boolean;
  onChangeEmail: () => void;
}) {
  const t = useTranslations("auth");
  const locale = useLocale();
  const announce = useAnnouncer();
  const ids = {
    title: useId(),
    contact: useId(),
    contactError: useId(),
    message: useId(),
    promise: useId(),
  };
  const [contact, setContact] = useState("");
  const [message, setMessage] = useState("");
  const [fieldMessage, setFieldMessage] = useState<ContactMessage>(null);
  const [outcome, setOutcome] = useState<Outcome>(null);
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || !online) {
      return;
    }
    const checked = contactFormMessage(email, contact);
    setFieldMessage(checked);
    if (checked !== null) {
      return;
    }
    setBusy(true);
    try {
      const result = await reportCodeNotReceived(
        email.trim(),
        contact.trim(),
        message.trim(),
        locale,
      );
      const next: Outcome =
        result.kind === "ok"
          ? "received"
          : result.kind === "failed" && result.code === "rate_limited"
            ? "rateLimited"
            : "serviceUnavailable";
      setOutcome(next);
      if (next === "received") {
        announce(t("step2.notReceived.received"));
      }
    } finally {
      setBusy(false);
    }
  }

  function fieldText(value: Exclude<ContactMessage, null>): string {
    return value === "same"
      ? t("step2.notReceived.contactSame")
      : t(`emailErrors.${value}`);
  }

  return (
    <section id={id} aria-labelledby={ids.title} className={RESCUE_CLASSES}>
      <h2 id={ids.title} className={CARD_TITLE}>
        {t("step2.notReceived.title")}
      </h2>
      <NumberedSteps
        items={[
          { label: t("step2.notReceived.checklist") },
          {
            label: t("step2.notReceived.addressCheck", { email }),
            body: (
              <button
                type="button"
                onClick={onChangeEmail}
                className={SENTENCE_LINK_CLASSES}
              >
                {t("step2.notReceived.fixAddress")}
              </button>
            ),
          },
          { label: t("step2.notReceived.stillNothing") },
        ]}
      />
      {outcome === "received" ? (
        // Told once by the region of the journey; the notice stays, without a region of its own.
        <Notice tone="info" announce={false}>
          {t("step2.notReceived.received")}
        </Notice>
      ) : (
        <form
          noValidate
          onSubmit={submit}
          aria-describedby={ids.promise}
          className="flex flex-col gap-4"
        >
          <div className={FIELD_CLASSES}>
            <label htmlFor={ids.contact} className={LABEL_CLASSES}>
              {t("step2.notReceived.contactLabel")}
            </label>
            <input
              id={ids.contact}
              type="email"
              inputMode="email"
              autoComplete="email"
              spellCheck={false}
              required
              value={contact}
              aria-invalid={fieldMessage !== null ? true : undefined}
              aria-describedby={
                fieldMessage !== null ? ids.contactError : undefined
              }
              onChange={(event) => {
                setFieldMessage(null);
                setContact(event.target.value);
              }}
              className={inputClasses(fieldMessage !== null)}
            />
            {fieldMessage !== null ? (
              <div role="alert">
                <FieldMessage kind="error" id={ids.contactError}>
                  {fieldText(fieldMessage)}
                </FieldMessage>
              </div>
            ) : null}
          </div>
          <div className={FIELD_CLASSES}>
            <label htmlFor={ids.message} className={LABEL_CLASSES}>
              {t("step2.notReceived.messageLabel")}
            </label>
            <textarea
              id={ids.message}
              rows={2}
              maxLength={MAX_DELIVERY_REPORT_MESSAGE_LENGTH}
              value={message}
              onChange={(event) => setMessage(event.target.value)}
              className={memberTextAreaClasses(false)}
            />
          </div>
          <Button
            type="submit"
            variant="secondary"
            block
            busy={busy}
            busyLabel={t("step2.notReceived.submitBusy")}
            aria-disabled={!online ? true : undefined}
          >
            {t("step2.notReceived.submit")}
          </Button>
          {outcome === "rateLimited" || outcome === "serviceUnavailable" ? (
            <div role="alert">
              <FieldMessage kind="error">
                {outcome === "rateLimited"
                  ? t("step2.notReceived.rateLimited")
                  : t("errors.serviceUnavailable")}
              </FieldMessage>
            </div>
          ) : null}
        </form>
      )}
      <p id={ids.promise} className={RESCUE_PROMISE_CLASSES}>
        {t("step2.notReceived.promise")}
      </p>
    </section>
  );
}
