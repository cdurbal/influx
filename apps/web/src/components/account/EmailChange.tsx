"use client";

// The change of address (docs/mvp/17 §6.1; 05 RG57, RG58; RUE-B E20-Q8 to Q12; RUE-S §3; E20a E20.3), in the section of
// the address and in three numbered steps (C51): the new address first, checked HERE (U33: format and « already your
// address », no call, no code), then the fresh code for the session (C49, sent to the address of the session alone:
// FreshCode), then one code from EACH address, within 24 hours. No call carries the new address before the fresh code
// is verified: it leaves with `onVerified`, fixed at step 1, and going back to step 1 unmounts FreshCode (its token is
// forgotten). Until both codes are typed the screen says so and that the sign-in address stays the old one (RG58). A
// request refused after the code (400, 503) is told at step 1, the address kept: the proof of the fresh code was spent
// by the attempt (E20-Q10); a 429 refuses before it is spent. The events are told by the one region of the page (C29).
import type {
  EmailChangeRequest,
  EmailChangeSide,
  MeResponse,
} from "@influx/contracts/account";
import { LOGIN_CODE_PATTERN, MAX_EMAIL_LENGTH } from "@influx/contracts/auth";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useId, useState, type FormEvent } from "react";
import { ActionLink } from "@/components/member/ui/ActionLink";
import { useAnnouncer } from "@/components/member/ui/Announcer";
import { Button } from "@/components/member/ui/Button";
import { MEMBER_FIELD_LABEL_CLASSES } from "@/components/member/ui/field-classes";
import { InnerPanel } from "@/components/member/ui/InnerPanel";
import { Notice } from "@/components/member/ui/Notice";
import { NumberedSteps } from "@/components/member/ui/NumberedSteps";
import { OtpField } from "@/components/member/ui/OtpField";
import { Section } from "@/components/member/ui/Section";
import { TextField } from "@/components/member/ui/TextField";
import { CircleCheckIcon } from "@/components/ui/icons";
import { ErrorNotice } from "@/components/ui/ErrorNotice";
import {
  ACCOUNT_SECTION_CLASSES,
  ACTIONS_CLASSES,
  ADDRESS_CLASSES,
  ADDRESS_HOW_CLASSES,
  CODE_CONFIRMED_CLASSES,
  CODE_CONFIRMED_ICON_CLASSES,
  CODE_PAIR_CLASSES,
  CODE_SIDE_CLASSES,
  EMAIL_HINT_CLASSES,
  EMAIL_SENT_CLASSES,
  EMAIL_STEP_CLASSES,
  PANEL_CLASSES,
  REQUEST_LINE_CLASSES,
  SENTENCE_ADDRESS_CLASSES,
} from "./account-classes";
import {
  cancelEmailChange,
  confirmEmailChange,
  readEmailChange,
  startEmailChange,
} from "./account-api";
import {
  confirmedSidesOf,
  confirmStepOf,
  emailChangeRefusalOf,
  formatDateTime,
  newAddressCheckOf,
  type EmailChangeMessage,
  type NewAddressMessage,
} from "./account-view";
import { FreshCode } from "./FreshCode";

type EndMessage =
  "addressUnavailable" | "tooManyAttempts" | "expired" | "gone" | "cancelled";

type Phase =
  | { kind: "loading" }
  | { kind: "idle"; notice: EndMessage | null }
  /** Step 1: the address; `refusal` is what the API said after the fresh code. */
  | { kind: "address"; refusal: EmailChangeMessage | null }
  /** Step 2: the fresh code, for the address fixed at step 1. */
  | { kind: "freshCode"; address: string }
  /** The request leaves, right after the fresh code (step 3 is the next to show). */
  | { kind: "starting" }
  /** Step 3; `fresh`: the member comes from the steps, so the first field takes the focus. */
  | { kind: "pending"; request: EmailChangeRequest; fresh: boolean }
  | { kind: "completed"; email: string };

/** Stands for the address in its sentence, so that the address alone is drawn in bold (E20.3-S08, S15). */
const ADDRESS_MARK = "\u0000";

/** A sentence whose address is drawn in bold: the text is written with the mark where the address goes. */
function SentenceWithAddress({
  text,
  address,
}: {
  text: string;
  address: string;
}) {
  const [before = "", after = ""] = text.split(ADDRESS_MARK);
  return (
    <>
      {before}
      <b className={SENTENCE_ADDRESS_CLASSES}>{address}</b>
      {after}
    </>
  );
}

const STEPS = ["address", "verify", "codes"] as const;

/** The three steps seen at once (C51, E20.3-S01): the ones before `current` are done, told by a check and a text. */
function EmailSteps({ current }: { current: 1 | 2 | 3 }) {
  const t = useTranslations("account.email.steps");
  return (
    <NumberedSteps
      label={t("label")}
      stateLabels={{
        todo: t("state.todo"),
        current: t("state.current"),
        done: t("state.done"),
      }}
      items={STEPS.map((step, index) => ({
        label: t(step),
        state:
          index + 1 < current
            ? "done"
            : index + 1 === current
              ? "current"
              : "todo",
      }))}
    />
  );
}

export function EmailChange({
  me,
  online,
  onCompleted,
}: {
  me: MeResponse;
  online: boolean;
  /** The address changed: the frame reads the account again. */
  onCompleted: () => Promise<void>;
}) {
  const t = useTranslations("account.email");
  const tAuth = useTranslations("auth.emailErrors");
  const tAccount = useTranslations("account");
  const locale = useLocale();
  const announce = useAnnouncer();
  const addressId = useId();
  const [phase, setPhase] = useState<Phase>({ kind: "loading" });
  const [typed, setTyped] = useState("");
  const [fieldError, setFieldError] = useState<NewAddressMessage | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    void readEmailChange().then((result) => {
      if (!active) {
        return;
      }
      // Unreadable: the screen offers the change; the API refuses a second open request itself.
      const request = result.kind === "ok" ? result.data.request : null;
      setPhase(
        request === null
          ? { kind: "idle", notice: null }
          : { kind: "pending", request, fresh: false },
      );
    });
    return () => {
      active = false;
    };
  }, []);

  // Step 1 opens on its field (E20.3 §5), also when a refusal sends the member back to it.
  const atAddress = phase.kind === "address";
  useEffect(() => {
    if (atAddress) {
      document.getElementById(addressId)?.focus();
    }
  }, [atAddress, addressId]);

  function fieldMessageOf(message: NewAddressMessage): string {
    return message === "sameAsCurrent"
      ? t("messages.sameAsCurrent")
      : tAuth(message);
  }

  /** Step 1 to step 2: the address is checked here, and nothing leaves (U33, E20.3-CA02). */
  function continueToFreshCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || !online) {
      return;
    }
    const check = newAddressCheckOf(typed, me.email);
    if (check.kind === "error") {
      setFieldError(check.message);
      document.getElementById(addressId)?.focus();
      return;
    }
    setFieldError(null);
    setTyped(check.email);
    setPhase({ kind: "freshCode", address: check.email });
  }

  /** The fresh code is verified: only now the new address leaves (RUE-S §3). */
  async function start(address: string) {
    setPhase({ kind: "starting" });
    const result = await startEmailChange(address);
    if (result.kind === "ok") {
      announce(t("announce.verified"));
      setPhase({ kind: "pending", request: result.data.request, fresh: true });
      return;
    }
    // E20-Q10: the fresh code was spent; the member is back at step 1, the address kept, with the reason.
    setPhase({ kind: "address", refusal: emailChangeRefusalOf(result) });
  }

  async function cancel(request: EmailChangeRequest) {
    if (busy) {
      return;
    }
    setBusy(true);
    try {
      await cancelEmailChange(request.id);
      // Cancelled, or already closed (404): in both cases nothing is open any more.
      announce(t("pending.cancelled"));
      setPhase({ kind: "idle", notice: "cancelled" });
    } finally {
      setBusy(false);
    }
  }

  function ended(notice: Exclude<EndMessage, "cancelled">) {
    setPhase({ kind: "idle", notice });
  }

  function completed(request: EmailChangeRequest) {
    announce(t("announce.changed"));
    setPhase({ kind: "completed", email: request.newEmail });
    void onCompleted();
  }

  const currentAddress = (
    <span className={ADDRESS_CLASSES}>{t("current", { email: me.email })}</span>
  );

  function body() {
    switch (phase.kind) {
      case "loading":
        return (
          <InnerPanel variant="readonly" className={PANEL_CLASSES}>
            {currentAddress}
          </InnerPanel>
        );
      case "address":
        return (
          <div className={EMAIL_STEP_CLASSES}>
            <EmailSteps current={1} />
            {phase.refusal !== null ? (
              <ErrorNotice>{t(`messages.${phase.refusal}`)}</ErrorNotice>
            ) : null}
            <form
              noValidate
              onSubmit={continueToFreshCode}
              className={EMAIL_STEP_CLASSES}
            >
              <TextField
                id={addressId}
                name="newEmail"
                type="email"
                autoComplete="email"
                width="xl"
                maxLength={MAX_EMAIL_LENGTH}
                label={t("newLabel")}
                value={typed}
                error={fieldError === null ? null : fieldMessageOf(fieldError)}
                onChange={(value) => {
                  setTyped(value);
                  setFieldError(null); // E20.3-S04: the message goes at the first keystroke
                }}
              />
              <p className={EMAIL_HINT_CLASSES}>{t("checkLocal")}</p>
              <div className={ACTIONS_CLASSES}>
                <Button
                  type="submit"
                  aria-disabled={!online ? true : undefined}
                >
                  {t("continue")}
                </Button>
                <Button
                  variant="text"
                  onClick={() => {
                    setFieldError(null);
                    setPhase({ kind: "idle", notice: null });
                  }}
                >
                  {tAccount("cancel")}
                </Button>
              </div>
            </form>
          </div>
        );
      case "freshCode":
        return (
          <div className={EMAIL_STEP_CLASSES}>
            <EmailSteps current={2} />
            <FreshCode
              purpose="email_change"
              gesture="emailChange"
              email={me.email}
              online={online}
              onVerified={() => void start(phase.address)}
              onCancel={() => setPhase({ kind: "idle", notice: null })}
            />
          </div>
        );
      case "starting":
        return (
          <div className={EMAIL_STEP_CLASSES}>
            <EmailSteps current={3} />
            <p className={ADDRESS_HOW_CLASSES}>{t("sending")}</p>
          </div>
        );
      case "pending": {
        const { request, fresh } = phase;
        const firstOpen = request.oldConfirmed ? "new" : "old";
        return (
          <div className={EMAIL_STEP_CLASSES}>
            <EmailSteps current={3} />
            <p className={EMAIL_SENT_CLASSES}>
              {t("pending.sent")}{" "}
              <SentenceWithAddress
                text={t("pending.stays", { email: ADDRESS_MARK })}
                address={me.email}
              />
            </p>
            <div className={CODE_PAIR_CLASSES}>
              {(["old", "new"] as const).map((side) => (
                <ConfirmSide
                  key={side}
                  request={request}
                  side={side}
                  address={side === "old" ? me.email : request.newEmail}
                  confirmed={
                    side === "old" ? request.oldConfirmed : request.newConfirmed
                  }
                  focusOnMount={fresh && side === firstOpen}
                  online={online}
                  onPending={(next) =>
                    setPhase({ kind: "pending", request: next, fresh: false })
                  }
                  onCompleted={() => completed(request)}
                  onEnded={ended}
                />
              ))}
            </div>
            <div className={REQUEST_LINE_CLASSES}>
              <p>
                {t("pending.status", {
                  confirmed: confirmedSidesOf(request),
                  date: formatDateTime(request.expiresAt, locale),
                })}
              </p>
              <ActionLink
                dense
                onClick={() => void cancel(request)}
                aria-disabled={busy || undefined}
              >
                {t("pending.cancel")}
              </ActionLink>
            </div>
          </div>
        );
      }
      case "completed":
        return (
          <Notice tone="success" announce={false}>
            <SentenceWithAddress
              text={t("completed", { email: ADDRESS_MARK })}
              address={phase.email}
            />
          </Notice>
        );
      case "idle":
        return (
          <>
            {phase.notice === "cancelled" ? (
              <Notice tone="info" announce={false}>
                {t("pending.cancelled")}
              </Notice>
            ) : phase.notice !== null ? (
              <ErrorNotice>{t(`messages.${phase.notice}`)}</ErrorNotice>
            ) : null}
            <InnerPanel
              variant="readonly"
              className={PANEL_CLASSES}
              action={
                <Button
                  variant="secondary"
                  size="sm"
                  aria-disabled={!online || undefined}
                  onClick={() => {
                    setTyped("");
                    setFieldError(null);
                    setPhase({ kind: "address", refusal: null });
                  }}
                >
                  {t("start")}
                </Button>
              }
            >
              {currentAddress}
            </InnerPanel>
            <p className={ADDRESS_HOW_CLASSES}>{t("how")}</p>
          </>
        );
    }
  }

  const inSteps =
    phase.kind === "address" ||
    phase.kind === "freshCode" ||
    phase.kind === "starting" ||
    phase.kind === "pending";

  return (
    <Section
      variant="account"
      title={t("title")}
      busy={phase.kind === "starting"}
      className={ACCOUNT_SECTION_CLASSES}
    >
      {/* The address of the session stays on screen all along the steps, as the mockup draws it (E20.3). */}
      {inSteps ? (
        <InnerPanel variant="readonly" className={PANEL_CLASSES}>
          {currentAddress}
        </InnerPanel>
      ) : null}
      {body()}
    </Section>
  );
}

/** One side of the open request (E20.3-S09, S10): its code, or « Code confirmed » once typed. */
function ConfirmSide({
  request,
  side,
  address,
  confirmed,
  focusOnMount,
  online,
  onPending,
  onCompleted,
  onEnded,
}: {
  request: EmailChangeRequest;
  side: EmailChangeSide;
  address: string;
  confirmed: boolean;
  focusOnMount: boolean;
  online: boolean;
  onPending: (request: EmailChangeRequest) => void;
  onCompleted: () => void;
  onEnded: (
    notice: "addressUnavailable" | "tooManyAttempts" | "expired" | "gone",
  ) => void;
}) {
  const t = useTranslations("account.email");
  const codeId = useId();
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const label = t(side === "old" ? "pending.oldLabel" : "pending.newLabel", {
    email: address,
  });

  // The first side to confirm takes the focus when the member arrives from the steps.
  useEffect(() => {
    if (focusOnMount && !confirmed) {
      document.getElementById(codeId)?.focus();
    }
  }, [focusOnMount, confirmed, codeId]);

  function refuse(message: string) {
    setError(message);
    const input = document.getElementById(codeId);
    if (input instanceof HTMLInputElement) {
      input.focus();
      input.select();
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || !online) {
      return;
    }
    if (!LOGIN_CODE_PATTERN.test(code)) {
      refuse(t("messages.format"));
      return;
    }
    setBusy(true);
    try {
      const step = confirmStepOf(
        await confirmEmailChange(request.id, side, code),
      );
      switch (step.kind) {
        case "pending":
          setError(null);
          onPending(step.request);
          return;
        case "completed":
          onCompleted();
          return;
        case "ended":
          onEnded(step.message);
          return;
        case "codeError":
          refuse(
            step.message === "invalid"
              ? t("messages.invalid", { remaining: step.remaining ?? 1 })
              : t("messages.codeUnavailable"),
          );
      }
    } finally {
      setBusy(false);
    }
  }

  if (confirmed) {
    return (
      <div className={CODE_SIDE_CLASSES}>
        <p className={MEMBER_FIELD_LABEL_CLASSES}>{label}</p>
        <p className={CODE_CONFIRMED_CLASSES}>
          <CircleCheckIcon
            aria-hidden="true"
            className={CODE_CONFIRMED_ICON_CLASSES}
          />
          {t("pending.confirmed")}
        </p>
      </div>
    );
  }

  return (
    <form noValidate onSubmit={submit} className={CODE_SIDE_CLASSES}>
      <OtpField
        id={codeId}
        variant="line"
        label={label}
        value={code}
        error={error}
        busy={busy}
        onChange={(digits) => {
          setError(null);
          setCode(digits);
        }}
      />
      <Button
        type="submit"
        variant="secondary"
        busy={busy}
        busyLabel={t("pending.confirming")}
        aria-disabled={!online ? true : undefined}
        className="self-start"
      >
        {t("pending.confirm")}
      </Button>
    </form>
  );
}
