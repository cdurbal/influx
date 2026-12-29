"use client";

// The answer of a gesture (docs/mvp/17b §2.8, §3.14.d): the refusal in words, or the confirmation
// of identity R (password + TOTP, never a recovery code, B-5) before the same call is sent again.
// The password lives in this form's state only and is cleared after every attempt.
// Not a <form>: this block is shown INSIDE the gesture's own form (an invitation, a setting), and a
// nested form is invalid HTML — React never sees its submit and the browser reloads the page, losing
// the gesture. A plain group, its button and Enter in its fields never submit the outer form (U41).
// It is drawn as one panel under the gesture (C05), never a card inside a card, with the fields (C18)
// and the buttons (C10) of the catalogue; the identity dialog (C27) belongs to the screens of E21. On E21.3 it stands
// where the mockup draws « Second facteur », its two fields stacked at the width of that field (RUK-B §6, E21-Q07);
// it takes the focus on its first field when it appears (RUK-B §6).
import Link from "next/link";
import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { messages } from "@/messages/fr";
import { HELP_CLASSES, WARNING_CLASSES } from "./auth-classes";
import { reauthenticate } from "./backoffice-api";
import type { Action } from "./use-action";
import { ErrorNotice } from "./ErrorNotice";
import { Button } from "./ui/Button";
import { buttonClasses } from "./ui/button-classes";
import { Field } from "./ui/Field";
import type { FieldWidth } from "./ui/field-classes";
import { memberControlClasses } from "./ui/field-classes";
import { useFieldIds } from "./ui/field-ids";
import { CARD_TITLE } from "./ui/heading-classes";
import { InnerPanel } from "./ui/InnerPanel";

const TOTP_SHAPE = /^\d{6}$/;

/** Also drawn inside the dialog of a reveal (L4C-06), where the confirmation asks R before the same call. */
export function ReauthForm({
  onConfirmed,
  onCancelled,
  fieldWidth,
  large = false,
}: {
  onConfirmed: () => void;
  onCancelled: () => void;
  fieldWidth: FieldWidth | undefined;
  /** On a phone (D58): fields of a touch target, buttons stacked at 44 px or more. */
  large?: boolean;
}) {
  const passwordIds = useFieldIds();
  const codeIds = useFieldIds();
  const titleId = useId();
  const passwordRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    passwordRef.current?.focus();
  }, []);
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<
    "generic" | "recoverySession" | "revoked" | null
  >(null);

  /** Enter in a field confirms here, never the implicit submission of the outer form. */
  function onEnter(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Enter" && !event.nativeEvent.isComposing) {
      event.preventDefault();
      void submit();
    }
  }

  async function submit() {
    if (busy || password === "" || !TOTP_SHAPE.test(code.trim())) {
      setFailure("generic");
      return;
    }
    setBusy(true);
    setFailure(null);
    try {
      const result = await reauthenticate(password, code.trim());
      const outcome = result.kind === "ok" ? result.data.outcome : "refused";
      if (outcome === "confirmed") {
        onConfirmed();
        return;
      }
      setFailure(
        outcome === "recovery_session"
          ? "recoverySession"
          : outcome === "session_revoked"
            ? "revoked"
            : "generic",
      );
    } finally {
      setPassword("");
      setCode("");
      setBusy(false);
    }
  }

  return (
    <div role="group" aria-labelledby={titleId}>
      <InnerPanel variant="form">
        <h2 id={titleId} className={CARD_TITLE}>
          {messages.reauth.title}
        </h2>
        <p className={HELP_CLASSES}>{messages.reauth.lead}</p>
        <Field
          ids={passwordIds}
          kind="single"
          label={messages.reauth.passwordLabel}
          width={fieldWidth}
        >
          <input
            ref={passwordRef}
            id={passwordIds.control}
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            onKeyDown={onEnter}
            className={memberControlClasses(false, large)}
          />
        </Field>
        <Field
          ids={codeIds}
          kind="single"
          label={messages.reauth.codeLabel}
          width={fieldWidth}
        >
          <input
            id={codeIds.control}
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            value={code}
            onChange={(event) => setCode(event.target.value)}
            onKeyDown={onEnter}
            className={memberControlClasses(false, large)}
          />
        </Field>
        {failure === null ? null : (
          <ErrorNotice>{messages.reauth[failure]}</ErrorNotice>
        )}
        {failure === "revoked" ? (
          <Link
            href="/"
            className={buttonClasses("secondary", large ? "lg" : undefined)}
          >
            {messages.logout.signInAgain}
          </Link>
        ) : (
          <div
            className={
              large ? "flex flex-col gap-2 *:w-full" : "flex flex-wrap gap-3"
            }
          >
            <Button
              size={large ? "lg" : "md"}
              onClick={() => void submit()}
              busy={busy}
              busyLabel={messages.reauth.busy}
            >
              {messages.reauth.submit}
            </Button>
            <Button
              variant="secondary"
              size={large ? "lg" : "md"}
              onClick={onCancelled}
            >
              {messages.common.cancel}
            </Button>
          </div>
        )}
      </InnerPanel>
    </div>
  );
}

export function ActionFeedback({
  action,
  fieldWidth,
}: {
  action: Action;
  /** The width of the two fields of R; the full line of the panel when absent. */
  fieldWidth?: FieldWidth;
}) {
  if (action.reauth) {
    return (
      <ReauthForm
        onConfirmed={action.reauthConfirmed}
        onCancelled={action.reauthCancelled}
        fieldWidth={fieldWidth}
      />
    );
  }
  return action.error === null ? null : (
    <ErrorNotice>{action.error}</ErrorNotice>
  );
}

/** A permanent notice that an action is the admins' (CA63: the server refuses it anyway). */
export function AdminOnlyNotice() {
  return <p className={WARNING_CLASSES}>{messages.common.adminOnly}</p>;
}
