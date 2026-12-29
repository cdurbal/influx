"use client";

// The gestures of an agent on a thread (docs/mvp/12 RG17 to RG25; 13 RG48; 17b §3.4.c; archives/jalons/l4g/modele.md §4, P9;
// L4G-08): pause, resume, close, reopen, archive, and the addition of an agent. Each one opens a panel that SAYS what it
// will do before it is made; a gesture with a reason gives the closed list of it (radio buttons, « Autre » asks a
// comment), the others are confirmed as they are. Nothing is decided here: the base judges, the state offered comes
// from the frame, and a refusal is worded from its code. The comment stays internal; neither the parties nor the
// thread show it. Resumption and archiving write no message; every other gesture says it in the thread.
import { useRouter } from "next/navigation";
import type { RelayResult } from "@influx/web-platform/relay-client";
import { useEffect, useId, useState } from "react";
import { messages } from "@/messages/fr";
import type { AgentConversationFrame } from "@influx/contracts/backoffice-conversations";
import {
  GESTURES_CLASSES,
  GESTURE_CONSEQUENCE_CLASSES,
  GESTURE_PANEL_CLASSES,
  GESTURE_TITLE_CLASSES,
} from "./agent-conversations-classes";
import {
  addAgentToConversation,
  gestureAgentConversation,
  quietGestureAgentConversation,
  readInternalAccounts,
} from "./backoffice-api";
import {
  ACCESS_COMMENT_MAX_LENGTH,
  COMMENT_REASON,
  EMPTY_GESTURE,
  asksReason,
  candidatesOf,
  consequenceOf,
  gestureCheck,
  gestureRefusalOf,
  gesturesOf,
  reasonOptionsOf,
  staleGesture,
  type GestureDraft,
  type GestureKind,
  type GestureProblem,
  type ReasonGesture,
} from "./thread-gestures-view";
import { ErrorNotice } from "./ErrorNotice";
import { ReasonPickerForm } from "./ReasonPickerForm";
import { useMe } from "./Shell";
import { Button } from "./ui/Button";
import { useAnnouncer } from "./ui/Announcer";
import { Field } from "./ui/Field";
import { memberControlClasses } from "./ui/field-classes";
import { useFieldIds } from "./ui/field-ids";

const t = messages.threadGestures;

type Candidates =
  | { phase: "loading" }
  | { phase: "failed" }
  | { phase: "ready"; list: { id: string; label: string }[] };

export function ThreadGestures({
  frame,
  onChanged,
}: {
  frame: AgentConversationFrame;
  /** Reads the frame again, silently: the state shown follows the base. */
  onChanged: () => void;
}) {
  const me = useMe();
  const kinds = gesturesOf(frame.state, {
    role: me.role,
    isParticipant: frame.isParticipant,
    threadKind: frame.kind,
  });
  const [open, setOpen] = useState<GestureKind | null>(null);
  if (kinds.length === 0) {
    return null;
  }
  // A gesture the state no longer offers has no panel (the thread changed under it).
  const active = open !== null && kinds.includes(open) ? open : null;
  return (
    <div
      role="group"
      aria-label={t.label}
      className="flex min-w-0 flex-col gap-3"
    >
      <div className={GESTURES_CLASSES}>
        {kinds.map((kind) => (
          <Button
            key={kind}
            variant="secondary"
            data-thread-gesture={kind}
            aria-expanded={active === kind}
            onClick={() => setOpen(active === kind ? null : kind)}
          >
            {t.buttons[kind]}
          </Button>
        ))}
      </div>
      {active === null ? null : (
        <GesturePanel
          key={active}
          kind={active}
          frame={frame}
          onClose={() => setOpen(null)}
          onChanged={onChanged}
        />
      )}
    </div>
  );
}

function GesturePanel({
  kind,
  frame,
  onClose,
  onChanged,
}: {
  kind: GestureKind;
  frame: AgentConversationFrame;
  onClose: () => void;
  onChanged: () => void;
}) {
  const router = useRouter();
  const announce = useAnnouncer();
  const [draft, setDraft] = useState<GestureDraft>(EMPTY_GESTURE);
  const [problem, setProblem] = useState<GestureProblem | null>(null);
  const [refusal, setRefusal] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [candidates, setCandidates] = useState<Candidates>({
    phase: "loading",
  });
  const agentIds = useFieldIds();
  const panelId = useId();

  useEffect(() => {
    if (kind !== "addAgent") {
      return;
    }
    let live = true;
    void readInternalAccounts().then((result) => {
      if (!live) {
        return;
      }
      if (result.kind === "unauthenticated") {
        router.replace("/");
        return;
      }
      setCandidates(
        result.kind === "ok"
          ? {
              phase: "ready",
              list: candidatesOf(
                result.data.accounts,
                frame.agents.map((agent) => agent.accountId),
              ),
            }
          : { phase: "failed" },
      );
    });
    return () => {
      live = false;
    };
  }, [kind, frame.agents, router]);

  async function run(make: () => Promise<RelayResult<unknown>>) {
    if (busy) {
      return;
    }
    setBusy(true);
    setRefusal(null);
    const result = await make();
    setBusy(false);
    if (result.kind === "unauthenticated") {
      router.replace("/");
      return;
    }
    if (result.kind === "ok") {
      announce(t.done[kind]);
      onClose();
      onChanged();
      return;
    }
    setRefusal(gestureRefusalOf(result));
    if (staleGesture(result)) {
      onChanged();
    }
  }

  function confirmWithReason(reasonKind: ReasonGesture) {
    const checked = gestureCheck(reasonKind, draft);
    if (!checked.ok) {
      setProblem(checked.problem);
      return;
    }
    setProblem(null);
    const { payload } = checked;
    void run(() =>
      reasonKind === "addAgent"
        ? addAgentToConversation(frame.conversationId, {
            agentAccountId: payload.agentAccountId ?? "",
            reason: payload.reason,
            ...(payload.comment === undefined
              ? {}
              : { comment: payload.comment }),
          })
        : gestureAgentConversation(frame.conversationId, reasonKind, {
            reason: payload.reason,
            ...(payload.comment === undefined
              ? {}
              : { comment: payload.comment }),
          }),
    );
  }

  if (!asksReason(kind)) {
    return (
      <section
        id={panelId}
        aria-label={t.titles[kind]}
        className={GESTURE_PANEL_CLASSES}
        data-thread-gesture-panel={kind}
      >
        <h3 className={GESTURE_TITLE_CLASSES}>{t.titles[kind]}</h3>
        <p className={GESTURE_CONSEQUENCE_CLASSES}>
          {consequenceOf(kind, frame.kind)}
        </p>
        {refusal === null ? null : <ErrorNotice>{refusal}</ErrorNotice>}
        <div className="flex flex-wrap items-center gap-3">
          <Button
            busy={busy}
            busyLabel={t.confirmBusy}
            onClick={() =>
              void run(() =>
                quietGestureAgentConversation(frame.conversationId, kind),
              )
            }
          >
            {t.buttons[kind]}
          </Button>
          <Button variant="text" onClick={onClose}>
            {t.cancel}
          </Button>
        </div>
      </section>
    );
  }

  const agentProblem = problem?.field === "agent" ? problem : null;
  const agentSelect =
    kind !== "addAgent" ? undefined : (
      <Field
        ids={agentIds}
        kind="single"
        size="bo"
        label={t.agent.label}
        error={agentProblem?.text ?? null}
      >
        {candidates.phase === "loading" ? (
          <p className={GESTURE_CONSEQUENCE_CLASSES}>{t.agent.loading}</p>
        ) : candidates.phase === "failed" ? (
          <ErrorNotice>{t.agent.failed}</ErrorNotice>
        ) : candidates.list.length === 0 ? (
          <p className={GESTURE_CONSEQUENCE_CLASSES}>{t.agent.none}</p>
        ) : (
          <select
            id={agentIds.control}
            value={draft.agentAccountId ?? ""}
            aria-invalid={agentProblem !== null || undefined}
            onChange={(event) => {
              setProblem(null);
              setDraft((current) => ({
                ...current,
                agentAccountId:
                  event.target.value === "" ? null : event.target.value,
              }));
            }}
            className={memberControlClasses(agentProblem !== null)}
          >
            <option value="">{t.agent.placeholder}</option>
            {candidates.list.map((candidate) => (
              <option key={candidate.id} value={candidate.id}>
                {candidate.label}
              </option>
            ))}
          </select>
        )}
      </Field>
    );

  return (
    <section
      id={panelId}
      aria-label={t.titles[kind]}
      className={GESTURE_PANEL_CLASSES}
      data-thread-gesture-panel={kind}
    >
      <ReasonPickerForm
        words={{
          form: t.titles[kind],
          legend: t.legends[kind],
          invite: null,
          messageTo: "",
          confirm: t.buttons[kind],
          cancel: t.cancel,
          busy: t.confirmBusy,
        }}
        title={t.titles[kind]}
        lead={consequenceOf(kind, frame.kind)}
        options={reasonOptionsOf(kind, frame.kind)}
        value={draft.reason}
        onPick={(code) => {
          setProblem(null);
          setDraft((current) => ({ ...current, reason: code }));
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
        extra={agentSelect}
        problem={
          problem !== null && problem.field !== "agent"
            ? problem
            : refusal === null
              ? null
              : { field: null, text: refusal }
        }
        busy={busy}
        onConfirm={() => confirmWithReason(kind)}
        onCancel={onClose}
      />
    </section>
  );
}
