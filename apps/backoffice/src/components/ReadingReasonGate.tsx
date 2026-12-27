"use client";

// The door of the reason before the first message (docs/mvp/12 RG55 to RG57; 17b §3.4.a; L4G-08), for an agent who does not
// take part in the thread: the reference and the parties are above it (the head of the thread), the notice says what
// the journal keeps and who sees it, the reason is a closed list of radio buttons (the agent must SEE the reasons), « Autre »
// asks a comment. Nothing is read before « Ouvrir le fil »: this component calls no read and holds no message. It
// only draws; the choice is checked by reading-gate-view.ts and kept in memory by the screen.
import { useRouter } from "next/navigation";
import { useState } from "react";
import { messages } from "@/messages/fr";
import type { AgentConversationFrame } from "@influx/contracts/backoffice-conversations";
import {
  ACCESS_COMMENT_MAX_LENGTH,
  EMPTY_GATE,
  GATE_REASONS,
  COMMENT_REASON,
  gateCheck,
  isGateReason,
  type GateDraft,
  type GateProblem,
  type ReadAccess,
} from "./reading-gate-view";
import {
  GATE_CLASSES,
  GATE_LINE_CLASSES,
  GATE_TITLE_CLASSES,
} from "./agent-conversations-classes";
import { AGENT_CONVERSATIONS_LIST } from "./agent-conversations-view";
import { ReasonPickerForm } from "./ReasonPickerForm";
import { Notice } from "./ui/Notice";

const t = messages.readingGate;

/** The label of the entry points of the logged read, the same everywhere (modele §7). */
export const READ_THREAD_LABEL = t.readThread;

export function ReadingReasonGate({
  frame,
  refused,
  onOpen,
}: {
  frame: AgentConversationFrame;
  /** The base refused the reason that was given: nothing was read, the door says so. */
  refused: boolean;
  onOpen: (access: ReadAccess) => void;
}) {
  const router = useRouter();
  const [draft, setDraft] = useState<GateDraft>(EMPTY_GATE);
  const [problem, setProblem] = useState<GateProblem | null>(null);
  const owner = frame.ownerAgentFirstName?.trim() ?? "";

  function confirm() {
    const checked = gateCheck(draft);
    if (!checked.ok) {
      setProblem(checked.problem);
      return;
    }
    setProblem(null);
    onOpen(checked.access);
  }

  return (
    <section className={GATE_CLASSES} aria-label={t.title}>
      <h3 className={GATE_TITLE_CLASSES}>{t.title}</h3>
      <p className={GATE_LINE_CLASSES}>
        {owner === "" ? t.noOwner : t.owner(owner)}
      </p>
      <Notice tone="info">{t.notice}</Notice>
      <ReasonPickerForm
        words={{
          form: t.title,
          legend: t.legend,
          invite: t.invite,
          messageTo: t.invite,
          confirm: t.open,
          cancel: t.cancel,
          busy: t.opening,
        }}
        options={GATE_REASONS.map((code) => ({
          code,
          label: t.reasons[code],
        }))}
        value={draft.reason}
        onPick={(code) => {
          setProblem(null);
          setDraft((current) => ({
            ...current,
            reason: isGateReason(code) ? code : null,
          }));
        }}
        preview={null}
        own={
          draft.reason === COMMENT_REASON
            ? {
                label: t.comment,
                help: t.commentHelp,
                value: draft.comment,
                max: ACCESS_COMMENT_MAX_LENGTH,
                count: t.commentCount(
                  draft.comment.trim().length,
                  ACCESS_COMMENT_MAX_LENGTH,
                ),
                onChange: (comment) => {
                  setProblem(null);
                  setDraft((current) => ({ ...current, comment }));
                },
              }
            : null
        }
        problem={
          problem ??
          (refused ? { field: null, text: t.problems.refused } : null)
        }
        busy={false}
        onConfirm={confirm}
        onCancel={() => router.push(AGENT_CONVERSATIONS_LIST)}
      />
    </section>
  );
}
