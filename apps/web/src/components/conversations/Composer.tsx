"use client";

// The writing zone of a space (docs/mvp/12 RG35, RG37, RG39, RG40, RG121; 17 §4.7; 20 §7.2, §7.8; D37; archives/jalons/l4f
// line 07): it names its readers above the field and the exception on its button, writes in the space on screen and
// nowhere else, keeps the text when a send fails and says why. The text and the attempt belong to the thread's memory
// (use-composer.ts); nothing is decided here. Documents are L4I's: there is no button for them. Emojis are typed with the
// system keyboard and counted in characters, as the base counts them.
import { useId, type KeyboardEvent } from "react";
import { useTranslations } from "next-intl";
import { cn } from "@/components/ui/class-names";
import { Button } from "@/components/member/ui/Button";
import { ActionLink } from "@/components/member/ui/ActionLink";
import { ErrorNotice } from "@/components/ui/ErrorNotice";
import { LockIcon } from "@/components/ui/icons";
import {
  countCharacters,
  limitCharacters,
} from "@/components/member/ui/text-limits";
import {
  MESSAGE_MAX_CHARACTERS,
  isCounterDue,
  isRetryable,
  isSendable,
  refusalTextOf,
  sendKeyOf,
  type SpaceDraft,
} from "./composer-view";
import type { ConversationSpace } from "./conversations-view";
import {
  THREAD_AUDIENCE_CLASSES,
  THREAD_COMPOSER_CLASSES,
  THREAD_COMPOSER_FOOT_CLASSES,
  THREAD_COUNTER_CLASSES,
  THREAD_FAILED_CLASSES,
  THREAD_ICON_CLASSES,
  threadCounterClasses,
  threadFieldClasses,
} from "./thread-classes";
import type { Say } from "./thread-view";

export function Composer({
  space,
  audience,
  draft,
  online,
  say,
  onEdit,
  onSend,
}: {
  space: ConversationSpace;
  /** « Lu par … », already written for this space (composer-view.ts `audienceOf`). */
  audience: string;
  draft: SpaceDraft;
  online: boolean;
  say: Say;
  onEdit: (text: string) => void;
  onSend: () => void;
}) {
  const t = useTranslations("conversations.thread");
  const ids = useId();
  const audienceId = `${ids}-audience`;
  const counterId = `${ids}-counter`;
  const reasonId = `${ids}-reason`;
  const sending = draft.attempt.phase === "sending";
  const sendable = isSendable(draft.text);
  const count = countCharacters(draft.text);
  const failed = draft.attempt.phase === "failed" ? draft.attempt : null;
  // Why the button cannot be used right now, in words (17 §1.3 rule 4): offline first, then nothing to send.
  const reason = !online
    ? t("composer.offline")
    : sendable
      ? undefined
      : t("composer.hintEmpty");
  const submit = () => {
    if (online && sendable && !sending) {
      onSend();
    }
  };
  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    // Enter writes a new line (a phone has no other way to); Ctrl or Cmd with Enter sends, in this field's space.
    if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
      event.preventDefault();
      submit();
    }
  };

  return (
    <div className={THREAD_COMPOSER_CLASSES} data-thread-composer={space}>
      <p
        id={audienceId}
        className={THREAD_AUDIENCE_CLASSES}
        data-thread-audience={space}
      >
        {space === "private" ? (
          <LockIcon aria-hidden="true" className={THREAD_ICON_CLASSES} />
        ) : null}
        <span>{audience}</span>
      </p>
      <textarea
        name={`message-${space}`}
        aria-label={t(`composer.label.${space}`)}
        aria-describedby={`${audienceId} ${counterId}`}
        placeholder={t(`composer.placeholder.${space}`)}
        value={draft.text}
        rows={2}
        className={threadFieldClasses(space)}
        onChange={(event) =>
          onEdit(limitCharacters(event.target.value, MESSAGE_MAX_CHARACTERS))
        }
        onKeyDown={onKeyDown}
        data-thread-field={space}
      />
      {failed === null ? null : (
        <div className={THREAD_FAILED_CLASSES} data-thread-failed="">
          <ErrorNotice>
            <strong className="font-semibold">{t("composer.notSent")} </strong>
            {refusalTextOf(failed.refusal, say)}
          </ErrorNotice>
          {isRetryable(failed.refusal) ? (
            <ActionLink
              onClick={submit}
              aria-disabled={!online || sending ? true : undefined}
              data-thread-retry=""
            >
              {t("retry")}
            </ActionLink>
          ) : null}
        </div>
      )}
      <div className={THREAD_COMPOSER_FOOT_CLASSES}>
        <p
          id={counterId}
          className={threadCounterClasses(isCounterDue(count))}
          data-thread-counter=""
        >
          {t("composer.counter", { count, max: MESSAGE_MAX_CHARACTERS })}
        </p>
        <Button
          variant="primary"
          busy={sending}
          busyLabel={t("composer.sending")}
          disabledReason={
            sending ? undefined : reason === undefined ? undefined : reasonId
          }
          onClick={submit}
          data-thread-send={space}
        >
          {say(sendKeyOf(space))}
        </Button>
      </div>
      {reason === undefined || sending ? null : (
        <p
          id={reasonId}
          // « write a message to send it » is plain beside an empty field: below lg it is read, not drawn (the offline
          // reason stays drawn); the button keeps it as its description
          className={cn(THREAD_COUNTER_CLASSES, online && "max-lg:sr-only")}
          data-thread-reason=""
        >
          {reason}
        </p>
      )}
    </div>
  );
}
