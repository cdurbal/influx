"use client";

// The writing zone of ONE space of an agent's thread (docs/mvp/12 RG35, RG37, RG39, RG121; 17b §3.4.b; 20 §7.2, §7.4;
// D112; L4G-08): it names its readers above the field, ties that sentence to the field, writes in the space on screen and
// nowhere else, keeps the text when a send fails and says why. The text and the attempt belong to the memory of the thread
// (use-agent-composer.ts); nothing is decided here. Emojis are typed with the system keyboard and counted in characters;
// there is no picker (L4F). The internal note and the documents are other lines: there is nothing here for them.
import { useEffect, useId, useRef, type KeyboardEvent } from "react";
import { messages } from "@/messages/fr";
import type { AgentConversationFrame } from "@influx/contracts/backoffice-conversations";
import type { MessageChannel } from "@influx/contracts/conversations";
import {
  MESSAGE_MAX_CHARACTERS,
  amountWarningTextOf,
  composerAudienceOf,
  countCharacters,
  isCounterDue,
  isRetryable,
  isSendable,
  limitCharacters,
  placeholderOf,
  refusalTextOf,
  sendWordsOf,
  type SpaceDraft,
} from "./agent-composer-view";
import {
  COMPOSER_AUDIENCE_CLASSES,
  COMPOSER_CLASSES,
  COMPOSER_FAILED_CLASSES,
  COMPOSER_FOOT_CLASSES,
  COMPOSER_HINT_CLASSES,
  COMPOSER_ICON_CLASSES,
  PHONE_FIELD_CLASSES,
  PRIVATE_FIELD_CLASSES,
  composerCounterClasses,
} from "./agent-conversations-classes";
import { ErrorNotice } from "./ErrorNotice";
import { Button } from "./ui/Button";
import { LockIcon } from "./ui/icons";
import { Notice } from "./ui/Notice";
import { cn } from "./ui/class-names";
import { memberTextAreaClasses } from "./ui/field-classes";

const t = messages.agentComposer;

export function AgentComposer({
  space,
  frame,
  draft,
  online,
  buttonSize = "md",
  onEdit,
  onSend,
  onSendAnyway,
  onModify,
}: {
  /** The space on screen: the channel of every send of this zone. */
  space: MessageChannel;
  frame: AgentConversationFrame;
  draft: SpaceDraft;
  online: boolean;
  /** `lg` on a phone: the buttons are 44 px at least (D58). */
  buttonSize?: "md" | "lg";
  onEdit: (text: string) => void;
  onSend: () => void;
  /** « Envoyer quand même »: the same text goes with the token of the amount warning (RG163). */
  onSendAnyway: () => void;
  /** « Modifier »: the warning is dropped, the text stays. */
  onModify: () => void;
}) {
  const ids = useId();
  const audienceId = `${ids}-audience`;
  const counterId = `${ids}-counter`;
  const reasonId = `${ids}-reason`;
  const sending = draft.attempt.phase === "sending";
  const sendable = isSendable(draft.text);
  const count = countCharacters(draft.text);
  const failed = draft.attempt.phase === "failed" ? draft.attempt : null;
  // The alert of RG163: an amount a party confided in private. It does not block: two actions, and the agent chooses.
  const warned = draft.attempt.phase === "warned" ? draft.attempt : null;
  const field = useRef<HTMLTextAreaElement>(null);
  const modifyButton = useRef<HTMLButtonElement>(null);
  const warningId = `${ids}-amount-warning`;
  // Why the button cannot be used right now, in words: offline first, then a warning to answer, then nothing to send.
  const reason = !online
    ? t.offline
    : warned !== null
      ? t.amountWarning.pending
      : sendable
        ? undefined
        : t.hintEmpty;
  const submit = () => {
    if (online && sendable && !sending && warned === null) {
      onSend();
    }
  };
  // The warning is announced as it appears, and the focus goes to its first action: the agent reads before he chooses.
  const warningShown = warned !== null;
  useEffect(() => {
    if (warningShown) {
      modifyButton.current?.focus();
    }
  }, [warningShown]);
  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    // Enter writes a new line; Ctrl or Cmd with Enter sends, in the space of this very field.
    if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
      event.preventDefault();
      submit();
    }
  };

  return (
    <div className={COMPOSER_CLASSES} data-agent-composer={space}>
      <p id={audienceId} className={COMPOSER_AUDIENCE_CLASSES}>
        {space === "common" ? null : (
          <LockIcon aria-hidden="true" className={COMPOSER_ICON_CLASSES} />
        )}
        <span>{composerAudienceOf(space, frame)}</span>
      </p>
      <textarea
        name={`message-${space}`}
        aria-label={t.label(messages.agentConversations.spaces[space])}
        ref={field}
        aria-describedby={`${audienceId} ${counterId}${warned === null ? "" : ` ${warningId}`}`}
        placeholder={placeholderOf(space, frame)}
        value={draft.text}
        rows={3}
        className={cn(
          space === "common"
            ? memberTextAreaClasses(false)
            : PRIVATE_FIELD_CLASSES,
          PHONE_FIELD_CLASSES,
        )}
        onChange={(event) =>
          onEdit(limitCharacters(event.target.value, MESSAGE_MAX_CHARACTERS))
        }
        onKeyDown={onKeyDown}
        data-agent-field={space}
      />
      {warned === null ? null : (
        <div className="flex flex-col gap-2" data-agent-amount-warning="">
          <Notice tone="warning" title={t.amountWarning.title}>
            <span id={warningId}>
              {amountWarningTextOf(warned.warning, frame)}
            </span>{" "}
            <span data-agent-amount-limit="">{t.amountWarning.limit}</span>
          </Notice>
          <div className={COMPOSER_FAILED_CLASSES}>
            {/* The safe gesture is the main one; sending anyway is the deliberate, quieter one (J4). */}
            <Button
              variant="primary"
              size={buttonSize}
              ref={modifyButton}
              onClick={() => {
                onModify();
                field.current?.focus();
              }}
              data-agent-amount-modify=""
            >
              {t.amountWarning.modify}
            </Button>
            <Button
              variant="secondary"
              size={buttonSize}
              onClick={onSendAnyway}
              disabledReason={!online ? reasonId : undefined}
              data-agent-amount-send=""
            >
              {t.amountWarning.sendAnyway}
            </Button>
          </div>
        </div>
      )}
      {failed === null ? null : (
        <div className={COMPOSER_FAILED_CLASSES} data-agent-failed="">
          <ErrorNotice>
            <strong className="font-semibold">{t.notSent} </strong>
            {refusalTextOf(failed.refusal)}
          </ErrorNotice>
          {isRetryable(failed.refusal) ? (
            <Button
              variant="secondary"
              size={buttonSize}
              onClick={submit}
              disabledReason={!online || sending ? reasonId : undefined}
              data-agent-retry=""
            >
              {t.retry}
            </Button>
          ) : null}
        </div>
      )}
      <div className={COMPOSER_FOOT_CLASSES}>
        <p
          id={counterId}
          className={composerCounterClasses(isCounterDue(count))}
        >
          {t.counter(count, MESSAGE_MAX_CHARACTERS)}
        </p>
        <Button
          variant="primary"
          size={buttonSize}
          busy={sending}
          busyLabel={t.sending}
          disabledReason={
            sending ? undefined : reason === undefined ? undefined : reasonId
          }
          onClick={submit}
          data-agent-send={space}
        >
          {sendWordsOf(space, frame)}
        </Button>
      </div>
      {reason === undefined || sending ? null : (
        <p id={reasonId} className={COMPOSER_HINT_CLASSES}>
          {reason}
        </p>
      )}
    </div>
  );
}
