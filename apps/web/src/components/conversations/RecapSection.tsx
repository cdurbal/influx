"use client";

// The recap card in the common space (docs/mvp/12 RG156 to RG161; 20 §7; D48, D78; l4j/modele.md §8): the recap in force
// first, each party's agreement in words and an icon, « Je suis d'accord » once for the reader's own side, the older
// ones marked « remplacé » and kept readable. An agreement in principle, never a contract (RG161), and no amount: the
// pay is told in private with INFLUXX. The recaps and the agreement are the API's (use-recaps.ts, recap-view.ts); a
// recap is proposed by an agent, never here.
import { useLocale, useTranslations } from "next-intl";
import { useMemo } from "react";
import type { ConversationFrame } from "@influx/contracts/conversations";
import { useAnnouncer } from "@/components/member/ui/Announcer";
import { Button } from "@/components/member/ui/Button";
import { Disclosure } from "@/components/member/ui/Disclosure";
import { StatusBadge } from "@/components/member/ui/StatusBadge";
import { ErrorNotice } from "@/components/ui/ErrorNotice";
import {
  CheckIcon,
  ClockIcon,
  HandshakeIcon,
  MinusIcon,
} from "@/components/ui/icons";
import {
  RECAP_CARD_CLASSES,
  RECAP_CARD_REPLACED_CLASSES,
  RECAP_FIELDS_CLASSES,
  RECAP_FIELDS_SCROLL_CLASSES,
  RECAP_FOOT_CLASSES,
  RECAP_HEAD_CLASSES,
  RECAP_ICON_CLASSES,
  RECAP_NOTICE_CLASSES,
  RECAP_PARTIES_CLASSES,
  RECAP_PARTY_CLASSES,
  RECAP_SECTION_CLASSES,
  RECAP_TERM_CLASSES,
  RECAP_TITLE_CLASSES,
  RECAP_VALUE_CLASSES,
} from "./recap-classes";
import { agreeRefusalText, recapsViewOf, type RecapCard } from "./recap-view";
import { clockOf, type Say, type Viewer } from "./thread-view";
import { useRecaps } from "./use-recaps";
import { cn } from "@/components/ui/class-names";

export function RecapSection({
  conversationId,
  frame,
  viewer,
  other,
  say,
  online,
  onAgreed,
}: {
  conversationId: string;
  frame: Pick<ConversationFrame, "commonWriteRefusal">;
  viewer: Viewer;
  other: string;
  say: Say;
  online: boolean;
  /** Runs once the reader's agreement is accepted: the thread reads its messages again. */
  onAgreed: () => void;
}) {
  const t = useTranslations("conversations.thread");
  const locale = useLocale();
  const announce = useAnnouncer();
  const memory = useRecaps(conversationId);
  const clock = useMemo(() => clockOf(locale), [locale]);
  const { recaps } = memory;
  const view = useMemo(
    () =>
      recaps === null
        ? null
        : recapsViewOf(
            recaps,
            viewer,
            other,
            frame.commonWriteRefusal === null,
            clock,
            say,
          ),
    [recaps, viewer, other, frame.commonWriteRefusal, clock, say],
  );
  if (view === null || (view.inForce === null && view.replaced.length === 0)) {
    return null;
  }
  const agree = async (seq: number) => {
    if (await memory.agree(seq)) {
      announce(t("recap.agreedDone"));
      onAgreed();
    }
  };
  return (
    <section
      className={RECAP_SECTION_CLASSES}
      aria-label={t("recap.section")}
      data-thread-recaps=""
    >
      {view.inForce === null ? null : (
        <Card
          card={view.inForce}
          online={online}
          busy={memory.agreeing === view.inForce.seq}
          onAgree={() => void agree(view.inForce?.seq ?? 0)}
        />
      )}
      {memory.refusal === null ? null : (
        <ErrorNotice>
          <span data-thread-recap-refusal={memory.refusal.kind}>
            {agreeRefusalText(memory.refusal, say)}
          </span>
        </ErrorNotice>
      )}
      {view.replaced.length === 0 ? null : (
        <Disclosure
          variant="fold"
          summary={t("recap.earlier", { count: view.replaced.length })}
          data-thread-recaps-earlier=""
        >
          <div className={RECAP_FIELDS_CLASSES}>
            {view.replaced.map((card) => (
              <Card
                key={card.seq}
                card={card}
                online={online}
                busy={false}
                onAgree={() => undefined}
              />
            ))}
          </div>
        </Disclosure>
      )}
    </section>
  );
}

/** One recap: its fields, what each party said, the gesture of the reader's side, the mention of RG161. */
function Card({
  card,
  online,
  busy,
  onAgree,
}: {
  card: RecapCard;
  online: boolean;
  busy: boolean;
  onAgree: () => void;
}) {
  const t = useTranslations("conversations.thread");
  return (
    <article
      className={cn(
        RECAP_CARD_CLASSES,
        !card.inForce && RECAP_CARD_REPLACED_CLASSES,
      )}
      data-thread-recap={card.inForce ? "in-force" : "replaced"}
      data-thread-recap-seq={card.seq}
    >
      <div className={RECAP_HEAD_CLASSES}>
        <p className={RECAP_TITLE_CLASSES}>
          <HandshakeIcon aria-hidden="true" className={RECAP_ICON_CLASSES} />
          {t("recap.title")}
        </p>
        {card.inForce ? null : (
          <StatusBadge tone="neutral" data-thread-recap-replaced="">
            {t("recap.replaced")}
          </StatusBadge>
        )}
        <p className="text-xs text-text-secondary">{card.proposed}</p>
      </div>
      <dl className={RECAP_FIELDS_SCROLL_CLASSES}>
        {card.fields.map((field) => (
          <div key={field.key} data-thread-recap-field={field.key}>
            <dt className={RECAP_TERM_CLASSES}>{field.label}</dt>
            <dd className={RECAP_VALUE_CLASSES}>{field.value}</dd>
          </div>
        ))}
      </dl>
      <ul className={RECAP_PARTIES_CLASSES} aria-label={t("recap.parties")}>
        {card.parties.map((party) => (
          <li
            key={party.side}
            className={RECAP_PARTY_CLASSES}
            data-thread-recap-party={party.side}
            data-agreed={party.agreed ? "" : undefined}
          >
            {party.agreed ? (
              <CheckIcon aria-hidden="true" className={RECAP_ICON_CLASSES} />
            ) : party.waiting ? (
              <ClockIcon aria-hidden="true" className={RECAP_ICON_CLASSES} />
            ) : (
              <MinusIcon aria-hidden="true" className={RECAP_ICON_CLASSES} />
            )}
            <span className="font-semibold">
              {t("recap.partyLine", { role: party.role, name: party.name })}
            </span>
            <span>{party.status}</span>
          </li>
        ))}
      </ul>
      <div className={RECAP_FOOT_CLASSES}>
        {card.canAgree ? (
          <Button
            variant="primary"
            size="sm"
            busy={busy}
            disabled={!online}
            onClick={onAgree}
            data-thread-recap-agree=""
          >
            {t("recap.agree")}
          </Button>
        ) : null}
        <p className={RECAP_NOTICE_CLASSES} data-thread-recap-notice="">
          {t("recap.notice")}
        </p>
      </div>
    </article>
  );
}
