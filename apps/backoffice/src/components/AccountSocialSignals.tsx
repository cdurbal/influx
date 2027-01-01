"use client";

// « Signaux à examiner » of the social block of a creator (SAI-06; jalons/sai/ecrans.md §1; modele.md §2; 15 RG65; D34,
// D84, D125; SAFS-2): the signals of T6 in words, the open ones first, and « Classer le signal » for the commercial who
// holds the creator and for an administrator. The panel opens under the signal (the model of the panel under the
// table of the badges, RUK-00): a closed reason in radios, no comment, « irréversible », one confirmation; the
// keyboard lands on the first reason and goes back to the button on « Annuler ». Only `Traité` brings the deduction
// into the note; the three others retire nothing, and the words say it before the gesture. A signal is classified once:
// a second attempt is refused in words. Words and rules: account-social-view.ts.
import type { SocialRecordSignal } from "@influx/contracts/backoffice-social";
import {
  useEffect,
  useId,
  useRef,
  useState,
  type FormEvent,
  type RefObject,
} from "react";
import { messages } from "@/messages/fr";
import { ActionFeedback } from "./ActionFeedback";
import {
  reasonOf,
  reviewOffer,
  reviewReasons,
  reviewRefusal,
  signalsOf,
  type SignalView,
} from "./account-social-view";
import { reviewSocialAnomaly } from "./backoffice-api";
import { SOCIAL_SIGNALS_ANCHOR } from "./contact-detections-view";
import { ANCHOR_TARGET_CLASSES } from "./shell-classes";
import { useMe } from "./Shell";
import { Button } from "./ui/Button";
import { cn } from "./ui/class-names";
import { ChoiceGroup } from "./ui/ChoiceGroup";
import { InnerPanel } from "./ui/InnerPanel";
import { Notice } from "./ui/Notice";
import { StatusBadge } from "./ui/StatusBadge";
import { useAction } from "./use-action";

const t = messages.accountSocial;

const HELP_CLASSES = "text-xs text-text-secondary";
const ITEM_CLASSES =
  "flex flex-col gap-2 border-t-(length:--border-width-thin) border-border-default py-3 first:border-t-0";

export function ReviewPanel({
  signal,
  onCancel,
  onDone,
}: {
  signal: SignalView;
  onCancel: () => void;
  onDone: (reasonLabel: string) => void;
}) {
  const titleId = useId();
  const effectId = useId();
  const root = useRef<HTMLDivElement>(null);
  const action = useAction();
  const [picked, setPicked] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const reasons = reviewReasons();
  const chosen = reasons.find((reason) => reason.code === picked) ?? null;

  // the keyboard lands on the first reason when the panel opens
  useEffect(() => {
    root.current?.querySelector<HTMLInputElement>("input[type=radio]")?.focus();
  }, []);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (action.busy) {
      return;
    }
    const reason = reasonOf(picked);
    if (reason === null || chosen === null) {
      setFormError(t.review.pick);
      return;
    }
    setFormError(null);
    void action.run(
      () => reviewSocialAnomaly(signal.id, reason),
      () => onDone(chosen.label),
      reviewRefusal,
    );
  }

  return (
    <InnerPanel variant="form" data-social-panel="review">
      <div ref={root}>
        <form
          noValidate
          onSubmit={submit}
          aria-labelledby={titleId}
          className="flex flex-col gap-3"
        >
          <h4
            id={titleId}
            className="font-display text-sm font-bold text-text-primary"
          >
            {t.review.title(signal.label)}
          </h4>
          <ChoiceGroup
            type="radio"
            name={`social-review-${signal.id}`}
            label={t.review.legend}
            value={picked}
            dense
            error={formError}
            options={reasons.map((reason) => ({
              code: reason.code,
              label: reason.label,
            }))}
            onChange={(code) => {
              setPicked(code);
              setFormError(null);
            }}
          />
          {/* always rendered, so the reader announces the effect when it appears (SAIU-2) */}
          <div
            role="status"
            id={effectId}
            className="text-sm text-text-primary"
          >
            {chosen === null ? null : <p data-review-effect>{chosen.effect}</p>}
          </div>
          <p className={HELP_CLASSES}>{t.review.irreversible}</p>
          <ActionFeedback action={action} />
          <div className="flex flex-wrap gap-3">
            <Button
              type="submit"
              busy={action.busy}
              busyLabel={t.review.busy}
              aria-describedby={effectId}
            >
              {t.review.confirm}
            </Button>
            <Button type="button" variant="text" onClick={onCancel}>
              {t.review.cancel}
            </Button>
          </div>
        </form>
      </div>
    </InnerPanel>
  );
}

export function SocialSignals({
  signals,
  holdsCreator,
  readOnly,
  onReviewed,
  headingRef,
}: {
  signals: readonly SocialRecordSignal[];
  /** The caller is the commercial who holds the creator (the entries of the record). */
  holdsCreator: boolean;
  /** A deleted account: the signals are read, no gesture is offered. */
  readOnly: boolean;
  /** The classification was recorded: the record reads the block again (a list refreshed). */
  onReviewed: () => void;
  /** The heading takes the focus of an arrival by `#social-signaux` (SAIU-1). */
  headingRef?: RefObject<HTMLHeadingElement | null>;
}) {
  const me = useMe();
  const views = signalsOf(signals);
  const offer = readOnly ? null : reviewOffer(me.role, holdsCreator);
  const [openId, setOpenId] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const opener = useRef<HTMLElement | null>(null);
  const doneBox = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (done !== null) {
      doneBox.current?.focus();
    }
  }, [done]);

  function close(refocus: boolean) {
    setOpenId(null);
    if (refocus) {
      opener.current?.focus();
    }
  }

  return (
    <div
      id={SOCIAL_SIGNALS_ANCHOR.slice(1)}
      className={cn("flex flex-col gap-2", ANCHOR_TARGET_CLASSES)}
      data-social-signals=""
    >
      <h3
        ref={headingRef}
        tabIndex={headingRef === undefined ? undefined : -1}
        className="font-display text-xs font-bold uppercase tracking-overline text-text-tertiary"
      >
        {t.signals.title}
      </h3>
      <p className={HELP_CLASSES}>{t.signals.lead}</p>
      {done === null ? null : (
        <div ref={doneBox} tabIndex={-1}>
          <Notice tone="success">{t.review.done(done)}</Notice>
        </div>
      )}
      {views.length === 0 ? (
        <p className="text-sm text-text-secondary">{t.signals.none}</p>
      ) : (
        <ul aria-label={t.signals.listLabel} className="flex flex-col">
          {views.map((signal) => (
            <li
              key={signal.id}
              className={ITEM_CLASSES}
              data-social-signal={signal.open ? "open" : "reviewed"}
            >
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <span className="text-sm font-semibold text-text-primary">
                  {signal.label}
                </span>
                <StatusBadge tone={signal.tone}>{signal.state}</StatusBadge>
              </div>
              <p className={HELP_CLASSES}>{signal.window}</p>
              {signal.open && offer === "offered" ? (
                <div>
                  <Button
                    type="button"
                    variant="text"
                    aria-label={t.signals.classifyName(signal.label)}
                    aria-expanded={openId === signal.id}
                    onClick={(event) => {
                      opener.current = event.currentTarget;
                      setDone(null);
                      setOpenId(signal.id);
                    }}
                  >
                    {t.signals.classify}
                  </Button>
                </div>
              ) : null}
              {signal.open && offer === "owner_only" ? (
                <p className={HELP_CLASSES}>{t.signals.ownerOnly}</p>
              ) : null}
              {openId === signal.id ? (
                <ReviewPanel
                  key={signal.id}
                  signal={signal}
                  onCancel={() => close(true)}
                  onDone={(reason) => {
                    setOpenId(null);
                    setDone(reason);
                    onReviewed();
                  }}
                />
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
