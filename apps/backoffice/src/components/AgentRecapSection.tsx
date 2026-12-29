"use client";

// The recap card in the common space (docs/mvp/12 RG156 to RG161; 20 §7; D48, D78; l4j/modele.md §7; L4J-10): the recap in
// force first, what each party said in words and with an icon, the older ones marked « remplacé » and kept readable. An
// agreement in principle, never a contract (RG161), and no amount. An agent never agrees (RG158): the card has NO
// button of agreement, the two parties give theirs on their own side. The recaps are the API's, read at the cadence of
// the thread (a non-participant names the read session of his logged read of this space).
import { useCallback, useEffect, useRef } from "react";
import { messages } from "@/messages/fr";
import type { AgentConversationFrame } from "@influx/contracts/backoffice-conversations";
import {
  RECAP_CARD_CLASSES,
  RECAP_CARD_REPLACED_CLASSES,
  RECAP_FIELDS_CLASSES,
  RECAP_FIELDS_SCROLL_CLASSES,
  RECAP_HEAD_CLASSES,
  RECAP_ICON_CLASSES,
  RECAP_NOTICE_CLASSES,
  RECAP_PARTIES_CLASSES,
  RECAP_PARTY_CLASSES,
  RECAP_SECTION_CLASSES,
  RECAP_TITLE_CLASSES,
  RECAP_VALUE_CLASSES,
} from "./agent-recap-classes";
import { agentRecapsViewOf, type AgentRecapCard } from "./agent-recap-view";
import { POLL_MS } from "./agent-conversations-view";
import { partiesOf } from "./agent-thread-view";
import { readAgentRecaps } from "./backoffice-api";
import { cn } from "@/components/ui/class-names";
import { Button } from "./ui/Button";
import { Disclosure } from "./ui/Disclosure";
import { CheckIcon, ClockIcon, HandshakeIcon, MinusIcon } from "./ui/icons";
import { Notice } from "./ui/Notice";
import { PropertyList } from "./ui/PropertyList";
import { StatusBadge } from "./ui/StatusBadge";
import { useAgentPoll } from "./use-agent-poll";

const t = messages.agentRecap.card;

export function AgentRecapSection({
  frame,
  readSessionId,
  revision,
}: {
  frame: Pick<
    AgentConversationFrame,
    "conversationId" | "brandName" | "creatorAlias"
  >;
  /** Set for an agent who does not take part: the read session of his logged read of the common space. */
  readSessionId: string | null;
  /** Counts the proposals of this agent: each one reads the recaps again at once. */
  revision: number;
}) {
  const { conversationId } = frame;
  const read = useCallback(
    () => readAgentRecaps(conversationId, readSessionId),
    [conversationId, readSessionId],
  );
  const { load, reload, refresh } = useAgentPoll(read, POLL_MS.conversation);
  const seen = useRef(revision);
  useEffect(() => {
    if (seen.current !== revision) {
      seen.current = revision;
      refresh();
    }
  }, [revision, refresh]);
  const names = partiesOf(frame);
  const view =
    load.phase === "ready" ? agentRecapsViewOf(load.value.recaps, names) : null;
  if (load.phase === "failed") {
    return (
      <Notice tone="warning">
        {t.loadFailed}{" "}
        <Button variant="secondary" onClick={reload}>
          {t.retry}
        </Button>
      </Notice>
    );
  }
  if (view === null || (view.inForce === null && view.replaced.length === 0)) {
    return null;
  }
  return (
    <section
      className={RECAP_SECTION_CLASSES}
      aria-label={t.section}
      data-agent-recaps=""
    >
      {view.inForce === null ? null : <Card card={view.inForce} />}
      {view.replaced.length === 0 ? null : (
        <Disclosure
          variant="fold"
          summary={t.earlier(view.replaced.length)}
          data-agent-recaps-earlier=""
        >
          <div className={RECAP_FIELDS_CLASSES}>
            {view.replaced.map((card) => (
              <Card key={card.seq} card={card} />
            ))}
          </div>
        </Disclosure>
      )}
    </section>
  );
}

/** One recap: its fields, what each party said, the mention of RG161. No gesture: an agent reads, he never agrees. */
function Card({ card }: { card: AgentRecapCard }) {
  return (
    <article
      className={cn(
        RECAP_CARD_CLASSES,
        !card.inForce && RECAP_CARD_REPLACED_CLASSES,
      )}
      data-agent-recap={card.inForce ? "in-force" : "replaced"}
      data-agent-recap-seq={card.seq}
    >
      <div className={RECAP_HEAD_CLASSES}>
        <p className={RECAP_TITLE_CLASSES}>
          <HandshakeIcon aria-hidden="true" className={RECAP_ICON_CLASSES} />
          {t.title}
        </p>
        {card.inForce ? null : (
          <StatusBadge tone="neutral">{t.replaced}</StatusBadge>
        )}
        <p className="text-xs text-text-secondary">{card.proposed}</p>
      </div>
      <PropertyList
        size="sm"
        labelWidth="compact"
        className={RECAP_FIELDS_SCROLL_CLASSES}
        items={card.fields.map((field) => ({
          label: field.label,
          value: <span className={RECAP_VALUE_CLASSES}>{field.value}</span>,
        }))}
      />
      <ul className={RECAP_PARTIES_CLASSES} aria-label={t.parties}>
        {card.parties.map((party) => (
          <li
            key={party.side}
            className={RECAP_PARTY_CLASSES}
            data-agent-recap-party={party.side}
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
              {t.partyLine(party.role, party.name)}
            </span>
            <span>{party.status}</span>
          </li>
        ))}
      </ul>
      <p className={RECAP_NOTICE_CLASSES} data-agent-recap-notice="">
        {t.notice}
      </p>
    </article>
  );
}
