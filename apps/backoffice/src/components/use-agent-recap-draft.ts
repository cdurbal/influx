"use client";

// The memory of the proposal of a recap (docs/mvp/12 RG156, RG157; l4j/modele.md §7; L4J-10), outside the components
// (CLAUDE.md §5): the four texts typed, kept when the dialog is closed or a proposal is refused (the typed text is never
// lost), the prefill read once from the campaign the API serves, and the proposal itself. What a text is worth is the API's
// and the base's (an amount, a contact detail, 500 characters): this file only spares the round trip for the two required
// fields and reads the refusal from its code.
import type { RecapField } from "@influx/contracts/backoffice-conversations";
import { useRouter } from "next/navigation";
import { useCallback, useRef, useState } from "react";
import { proposeAgentRecap, readAgentRecapDraft } from "./backoffice-api";
import {
  EMPTY_RECAP_FORM,
  isPrefilled,
  recapPayloadOf,
  recapPrefillOf,
  recapProblemsOf,
  recapRefusalOf,
  type RecapForm,
  type RecapRefusal,
} from "./agent-recap-view";

/** Where the prefill stands: not asked yet, being read, brought something, brought nothing, or could not be read. */
export type PrefillPhase = "idle" | "loading" | "ready" | "empty" | "failed";

export type RecapProposalMemory = {
  form: RecapForm;
  prefill: PrefillPhase;
  /** A proposal was tried with a required field empty: the problems are shown. */
  touched: boolean;
  busy: boolean;
  refusal: RecapRefusal | null;
  edit: (field: RecapField, text: string) => void;
  /** Reads the campaign once, when the dialog first opens; a form already typed is never overwritten. */
  loadPrefill: () => void;
  /** `sent` once accepted (the memory is cleared), `invalid` when a required field is empty, `refused` otherwise. */
  submit: () => Promise<"sent" | "invalid" | "refused">;
};

export function useAgentRecapDraft(
  conversationId: string,
  /** Runs after a refusal that says the thread is no longer the one on screen: the frame is read again. */
  onStale: () => void,
): RecapProposalMemory {
  const router = useRouter();
  const [form, setForm] = useState<RecapForm>(EMPTY_RECAP_FORM);
  const formRef = useRef<RecapForm>(EMPTY_RECAP_FORM);
  const [prefill, setPrefill] = useState<PrefillPhase>("idle");
  const [touched, setTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  const [refusal, setRefusal] = useState<RecapRefusal | null>(null);
  const flying = useRef(false);
  const asked = useRef(false);

  const put = useCallback((next: RecapForm) => {
    formRef.current = next;
    setForm(next);
  }, []);

  const edit = useCallback(
    (field: RecapField, text: string) =>
      put({ ...formRef.current, [field]: text }),
    [put],
  );

  const loadPrefill = useCallback(() => {
    if (asked.current) {
      return;
    }
    asked.current = true;
    setPrefill("loading");
    void readAgentRecapDraft(conversationId).then((result) => {
      if (result.kind === "unauthenticated") {
        router.replace("/");
        return;
      }
      if (result.kind !== "ok") {
        setPrefill("failed");
        return;
      }
      const prefilled = recapPrefillOf(result.data.draft);
      // what the agent typed while the campaign was read stays: the prefill only fills an empty form
      if (!isPrefilled(formRef.current)) {
        put(prefilled);
      }
      setPrefill(isPrefilled(prefilled) ? "ready" : "empty");
    });
  }, [conversationId, put, router]);

  const submit = useCallback(async (): Promise<
    "sent" | "invalid" | "refused"
  > => {
    if (flying.current) {
      return "refused";
    }
    const current = formRef.current;
    if (Object.keys(recapProblemsOf(current)).length > 0) {
      setTouched(true);
      return "invalid";
    }
    flying.current = true;
    setBusy(true);
    setRefusal(null);
    const result = await proposeAgentRecap(
      conversationId,
      recapPayloadOf(current),
    );
    flying.current = false;
    setBusy(false);
    if (result.kind === "ok") {
      // sent: the memory is cleared and the next opening reads the campaign again
      put(EMPTY_RECAP_FORM);
      setTouched(false);
      setPrefill("idle");
      asked.current = false;
      return "sent";
    }
    if (result.kind === "unauthenticated") {
      router.replace("/");
      return "refused";
    }
    const refused = recapRefusalOf(result);
    // the text is kept, whatever the refusal says (an amount, a contact detail, a thread that moved)
    setRefusal(refused);
    if (
      refused.kind === "not_participant" ||
      refused.kind === "conversation_paused" ||
      refused.kind === "conversation_not_writable" ||
      refused.kind === "missing"
    ) {
      onStale();
    }
    return "refused";
  }, [conversationId, onStale, put, router]);

  return { form, prefill, touched, busy, refusal, edit, loadPrefill, submit };
}
