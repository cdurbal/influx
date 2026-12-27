"use client";

// The writing zone of ONE space of an agent's thread (docs/mvp/12 RG35, RG37, RG39, RG121; 17b §3.4.b; 20 §7.2, §7.4;
// D112; L4G-08): it names its readers above the field, ties that sentence to the field, writes in the space on screen and
// nowhere else, keeps the text when a send fails and says why. The text and the attempt belong to the memory of the thread
// (use-agent-composer.ts); nothing is decided here. Emojis are typed with the system keyboard and counted in characters;
// there is no picker (L4F). The internal note and the documents are other lines: there is nothing here for them.
import { useId, type KeyboardEvent } from "react";
import { messages } from "@/messages/fr";
import type { AgentConversationFrame } from "@influx/contracts/backoffice-conversations";
import type { MessageChannel } from "@influx/contracts/conversations";
import {
  MESSAGE_MAX_CHARACTERS,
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
  PRIVATE_FIELD_CLASSES,
  composerCounterClasses,
} from "./agent-conversations-classes";
import { ErrorNotice } from "./ErrorNotice";
import { Button } from "./ui/Button";
import { LockIcon } from "./ui/icons";
import { memberTextAreaClasses } from "./ui/field-classes";

const t = messages.agentComposer;

export function AgentComposer({
  space,
  frame,
  draft,
  online,
  onEdit,
  onSend,
}: {
  /** The space on screen: the channel of every send of this zone. */
  space: MessageChannel;
  frame: AgentConversationFrame;
  draft: SpaceDraft;
  online: boolean;
  onEdit: (text: string) => void;
  onSend: () => void;
}) {
  const ids = useId();
  const audienceId = `${ids}-audience`;
  const counterId = `${ids}-counter`;
  const reasonId = `${ids}-reason`;
  const sending = draft.attempt.phase === "sending";
  const sendable = isSendable(draft.text);
  const count = countCharacters(draft.text);
  const failed = draft.attempt.phase === "failed" ? draft.attempt : null;
  // Why the button cannot be used right now, in words: offline first, then nothing to send.
  const reason = !online ? t.offline : sendable ? undefined : t.hintEmpty;
  const submit = () => {
    if (online && sendable && !sending) {
      onSend();
    }
  };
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
        aria-describedby={`${audienceId} ${counterId}`}
        placeholder={placeholderOf(space, frame)}
        value={draft.text}
        rows={3}
        className={
          space === "common"
            ? memberTextAreaClasses(false)
            : PRIVATE_FIELD_CLASSES
        }
        onChange={(event) =>
          onEdit(limitCharacters(event.target.value, MESSAGE_MAX_CHARACTERS))
        }
        onKeyDown={onKeyDown}
        data-agent-field={space}
      />
      {failed === null ? null : (
        <div className={COMPOSER_FAILED_CLASSES} data-agent-failed="">
          <ErrorNotice>
            <strong className="font-semibold">{t.notSent} </strong>
            {refusalTextOf(failed.refusal)}
          </ErrorNotice>
          {isRetryable(failed.refusal) ? (
            <Button
              variant="secondary"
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
