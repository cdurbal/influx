"use client";

// The dialog of a report, a block or a lifting (docs/mvp/12 RG79 to RG89; 17 §4.7; jalons/l4h/modele.md §5, §6): the
// consequence told first, then the closed list of reasons the API gave for this side, a comment when the reason needs
// one, and the confirmation (RG81) or the refusal in a sentence of its own. Nothing is decided here: the lists, the
// cap of reports and what a party may lift are the API's and the base's. The text stays in the dialog on a refusal.
import {
  blockBodySchema,
  liftBlockBodySchema,
  reportBodySchema,
} from "@influx/contracts/conversations";
import { useTranslations } from "next-intl";
import { useCallback, useId, useState } from "react";
import { Button } from "@/components/member/ui/Button";
import { ChoiceGroup } from "@/components/member/ui/ChoiceGroup";
import { Dialog } from "@/components/member/ui/Dialog";
import { TextAreaField } from "@/components/member/ui/TextAreaField";
import { ErrorNotice } from "@/components/ui/ErrorNotice";
import { Notice } from "@/components/member/ui/Notice";
import {
  SAFETY_COMMENT_MAX_CHARACTERS,
  commentOf,
  isSafetyReady,
  reasonLabelOf,
  safetyRefusalTextOf,
  type SafetyMode,
  type SafetyRefusal,
} from "./safety-view";
import { THREAD_SAFETY_BODY_CLASSES } from "./thread-classes";
import type { Say } from "./thread-view";
import type { Safety, SafetyOutcome } from "./use-safety";

/** What the dialog is asked for: the gesture, and for a report the message it is about (none: the thread). */
export type SafetyTarget = {
  /** Changes at each opening: the form starts again. */
  opening: number;
  mode: SafetyMode;
  messageId?: string;
};

export function SafetyDialog({
  target,
  open,
  onClose,
  safety,
}: {
  target: SafetyTarget;
  open: boolean;
  onClose: () => void;
  safety: Safety;
}) {
  const t = useTranslations("conversations.thread");
  const say = useCallback<Say>(
    (key, values) => t(key as Parameters<typeof t>[0], values),
    [t],
  );
  const { mode } = target;
  const [seen, setSeen] = useState(target.opening);
  const [code, setCode] = useState<string | null>(null);
  const [comment, setComment] = useState("");
  const [phase, setPhase] = useState<"form" | "busy" | "done">("form");
  const [refusal, setRefusal] = useState<SafetyRefusal | null>(null);
  if (seen !== target.opening) {
    // a new opening starts a new form (the pattern React names for a state derived from a value)
    setSeen(target.opening);
    setCode(null);
    setComment("");
    setPhase("form");
    setRefusal(null);
  }

  const { reasons } = safety;
  const list = reasons.phase === "ready" ? reasons.reasons[mode] : [];
  const choice = list.find((reason) => reason.code === code) ?? null;
  const ready = isSafetyReady(choice, comment);
  const busy = phase === "busy";
  const hintId = useId();
  const title =
    mode === "report" && target.messageId !== undefined
      ? t("safety.report.titleMessage")
      : t(`safety.${mode}.title`);

  const submit = async () => {
    if (choice === null || !ready || busy) {
      return;
    }
    setPhase("busy");
    setRefusal(null);
    const text = commentOf(comment);
    // the payload is read through the contract: a code the screen does not know is never sent
    let outcome: SafetyOutcome = { kind: "refused", refusal: "failed" };
    if (mode === "report") {
      const payload = reportBodySchema.safeParse({
        messageId: target.messageId,
        reasonCode: choice.code,
        comment: text,
      });
      outcome = payload.success ? await safety.report(payload.data) : outcome;
    } else if (mode === "block") {
      const payload = blockBodySchema.safeParse({
        reasonCode: choice.code,
        comment: text,
      });
      outcome = payload.success
        ? await safety.blockPair(payload.data)
        : outcome;
    } else {
      const payload = liftBlockBodySchema.safeParse({
        liftReasonCode: choice.code,
      });
      outcome = payload.success ? await safety.lift(payload.data) : outcome;
    }
    if (outcome.kind === "ok") {
      setPhase("done");
    } else {
      setPhase("form");
      setRefusal(outcome.refusal);
    }
  };

  let content;
  let actions;
  if (phase === "done") {
    content = (
      <Notice tone="success" data-thread-safety-done={mode}>
        {t(`safety.${mode}.done`)}
      </Notice>
    );
    actions = (
      <Button variant="primary" onClick={onClose} data-thread-safety-close="">
        {t("safety.close")}
      </Button>
    );
  } else if (reasons.phase === "failed") {
    content = <ErrorNotice>{t("safety.reasonsFailed")}</ErrorNotice>;
    actions = (
      <>
        <Button variant="secondary" onClick={onClose}>
          {t("safety.cancel")}
        </Button>
        <Button variant="primary" onClick={safety.loadReasons}>
          {t("retry")}
        </Button>
      </>
    );
  } else if (reasons.phase !== "ready") {
    content = <p>{t("safety.reasonsLoading")}</p>;
    actions = (
      <Button variant="secondary" onClick={onClose}>
        {t("safety.cancel")}
      </Button>
    );
  } else {
    content = (
      <div
        className={THREAD_SAFETY_BODY_CLASSES}
        data-thread-safety-form={mode}
      >
        <p data-thread-safety-intro="">{t(`safety.${mode}.intro`)}</p>
        <ChoiceGroup
          type="radio"
          name={`safety-${mode}`}
          label={t(`safety.${mode}.legend`)}
          value={code}
          onChange={setCode}
          options={list.map((reason) => ({
            code: reason.code,
            label: reasonLabelOf(mode, reason.code, say),
          }))}
          disabled={busy}
        />
        {choice?.commentRequired === true ? (
          <TextAreaField
            name={`safety-${mode}-comment`}
            label={t("safety.commentLabel")}
            requiredLabel={t("safety.required")}
            help={t("safety.commentHelp")}
            value={comment}
            onChange={setComment}
            maxLength={SAFETY_COMMENT_MAX_CHARACTERS}
            counterText={(count, max) => t("composer.counter", { count, max })}
            rows={3}
            disabled={busy}
          />
        ) : null}
        {refusal === null ? null : (
          <ErrorNotice>{safetyRefusalTextOf(refusal, say)}</ErrorNotice>
        )}
      </div>
    );
    actions = (
      <>
        <Button variant="secondary" onClick={busy ? undefined : onClose}>
          {t("safety.cancel")}
        </Button>
        <Button
          variant="primary"
          busy={busy}
          onClick={() => void submit()}
          disabledReason={ready ? undefined : hintId}
          data-thread-safety-submit={mode}
        >
          {t(`safety.${mode}.submit`)}
        </Button>
      </>
    );
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      size="wide"
      dismissible={!busy}
      title={title}
      data-thread-safety-dialog={mode}
      actions={actions}
    >
      {content}
      {phase === "form" && reasons.phase === "ready" && !ready ? (
        <p id={hintId} className="sr-only">
          {t(choice === null ? "safety.hintChoose" : "safety.hintComment")}
        </p>
      ) : null}
    </Dialog>
  );
}
