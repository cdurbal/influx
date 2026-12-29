"use client";

// The state and the flow of the campaign form (docs/mvp/17 §4.3; 09 RG4, RG108; jalons/l3b, commits 09
// and 10),
// outside the components (CLAUDE.md §5): the campaign as the API last said it, the draft the form
// holds, the autosave (a pause after the last key, one save at a time, what changed only), the new
// attempt 5 s after a failure with the entry kept in memory (a brand interrupted never starts over,
// even in the middle of the deliverables), the submission (what is on the screen saved first, the
// missing fields named from the API's own count, the declaration of RG85 sent only when ticked). No
// rule is decided here: the patch comes from campaign-view.ts, the missing fields from the API. Nothing is kept in the browser's storage (D37):
// the draft lives in memory and in the database.
import type {
  CampaignRegime,
  CampaignResponse,
  DeclarationLocale,
  SaveCampaignResponse,
} from "@influx/contracts/campaign";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type Dispatch,
  type SetStateAction,
} from "react";
import {
  readCampaign,
  saveCampaignFields,
  submitCampaign,
} from "./campaign-api";
import type { CampaignStep } from "./campaign-domain";
import {
  afterSavedRegime,
  isLiveStatus,
  liveRefusalOf,
  type LiveRefusal,
} from "./campaign-regime";
import {
  afterSave,
  applyChange,
  DEPENDENT_KEYS,
  draftOf,
  fieldErrorOf,
  firstInvalid,
  firstMissing,
  invalidFields,
  isWritable,
  missingErrors,
  missingGroups,
  missingShownOf,
  planPatch,
  RELATED_ERROR_KEYS,
  singleFieldPatch,
  type CampaignDraft,
  type DraftKey,
  type FieldErrors,
} from "./campaign-view";

/** The pause after the last key before a save (RG108: the draft saves itself). */
export const SAVE_DELAY_MS = 600;
/** 17 §4.2: "Modifications non enregistrées — nouvelle tentative dans 5 s". */
export const RETRY_DELAY_MS = 5000;

export type LoadPhase = "loading" | "ready" | "unavailable" | "gone";

export type SaveState =
  | { kind: "idle" }
  | { kind: "saving" }
  | { kind: "saved"; at: Date }
  | { kind: "retrying" };

/**
 * Where the submission stands (RG4): `profileRequired` the brand profile is not published (CA2),
 * `declaration` the box of RG85 is not ticked, `unsaved` a save is waiting for its new attempt,
 * `invalid` a field refused is still on the screen.
 */
export type SubmitState =
  | "idle"
  | "submitting"
  | "done"
  | "unavailable"
  | "unsaved"
  | "invalid"
  | "locked"
  | "declaration"
  | "profileRequired"
  | "nothingToSend"
  | "revisionPending";

/**
 * What a click on "Soumettre" led to; `missing` carries the first missing field, to focus it (CA3),
 * `invalid` the first field refused and still on the screen (RG110, L3BU-4).
 */
export type SubmitOutcome =
  | { kind: "submitted" }
  | { kind: "missing"; step: CampaignStep; key: DraftKey }
  | { kind: "invalid"; step: CampaignStep; key: DraftKey }
  | { kind: "declaration" }
  | { kind: "stopped" };

export type CampaignState = {
  phase: LoadPhase;
  campaign: CampaignResponse | null;
  draft: CampaignDraft | null;
  /** The fields the API or the browser refused, each with its reason. */
  fieldErrors: FieldErrors;
  save: SaveState;
  /**
   * What the saves of a campaign published or paused were served as (09 RG7, L4K): the fields in force and the fields
   * waiting for INFLUXX; null for a draft and before any save of a live one.
   */
  regime: CampaignRegime | null;
  /** The last save a live campaign refused, told above the form until the brand types again; null otherwise. */
  liveRefusal: LiveRefusal | null;
  submitState: SubmitState;
  /** A submission named what is missing: the list stays, and the fields stay named, until filled. */
  missingShown: boolean;
  /** The fields refused that a submission found on the screen, in the order of the screen (RG110). */
  invalidShown: { step: CampaignStep; key: DraftKey }[];
  /** The submission: `declaredIn` is the language of the box of RG85 when it was ticked, else null. */
  submit: (declaredIn: DeclarationLocale | null) => Promise<SubmitOutcome>;
  change: <Key extends DraftKey>(key: Key, value: CampaignDraft[Key]) => void;
  /** "Réessayer maintenant" after a failed save: the entry kept in memory goes at once. */
  retryNow: () => void;
  /**
   * Sends what the pause still holds, settled once its answer came (RUG-A §1): called at each change of screen,
   * the way back included, and awaited by « Continuer » and « Précédent » (D97 (7)). Nothing else is sent.
   */
  flush: () => Promise<void>;
  /**
   * The focus left a field (F1 of RUG, return 3): the fields typed in since the last leaving are marked once the save
   * under way has its answer, if the API still counts them missing; nothing is sent for it.
   */
  leaveField: () => void;
  /** A step was left (a button, a segment, the column): what it still lacks, once the save has its answer, is marked. */
  leaveStep: (step: CampaignStep) => Promise<void>;
  reload: () => void;
  /** The campaign a passage (pause, resume, close) answered: the new state of the screen, the draft kept. */
  adoptCampaign: (campaign: CampaignResponse) => void;
  /** Reads the campaign again, as after a refusal that says its state changed. */
  refreshCampaign: () => Promise<void>;
};

export function useCampaign(
  id: string,
  options: {
    /** The session ended while the campaign was open: the shell shows "signed out". */
    onSignedOut: () => void;
  },
): CampaignState {
  const [phase, setPhase] = useState<LoadPhase>("loading");
  const [campaign, setCampaign] = useState<CampaignResponse | null>(null);
  const [draft, setDraft] = useState<CampaignDraft | null>(null);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [save, setSave] = useState<SaveState>({ kind: "idle" });
  const [submitState, setSubmitState] = useState<SubmitState>("idle");
  const [regime, setRegime] = useState<CampaignRegime | null>(null);
  const [liveRefusal, setLiveRefusal] = useState<LiveRefusal | null>(null);
  // Once a submission named what is missing, the fields stay named until they are filled (CA3).
  const [showMissing, setShowMissing] = useState(false);
  const [invalidShown, setInvalidShown] = useState<
    { step: CampaignStep; key: DraftKey }[]
  >([]);
  const submitting = useRef(false);
  // F1 of RUG, return 3: the fields marked in the page because they were left missing (a field left after an entry, the
  // fields of a step left), each until the API no longer counts it missing. `typed`: the fields typed in since the last
  // leaving; `left`: the fields left whose verdict waits for the answer of the save under way.
  const [marked, setMarked] = useState<ReadonlySet<DraftKey>>(new Set());
  const markedRef = useRef<ReadonlySet<DraftKey>>(new Set());
  const typedRef = useRef(new Set<DraftKey>());
  const leftRef = useRef(new Set<DraftKey>());

  // What the asynchronous steps read: the latest values, never a stale closure.
  const campaignRef = useRef<CampaignResponse | null>(null);
  const draftRef = useRef<CampaignDraft | null>(null);
  const savedRef = useRef<CampaignDraft | null>(null);
  const errorsRef = useRef<FieldErrors>({});
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const running = useRef<Promise<void> | null>(null);
  const again = useRef(false);
  const signedOutRef = useRef(options.onSignedOut);
  useEffect(() => {
    signedOutRef.current = options.onSignedOut;
  }, [options.onSignedOut]);

  const writeErrors: Dispatch<SetStateAction<FieldErrors>> = useCallback(
    (update) => {
      const next =
        typeof update === "function" ? update(errorsRef.current) : update;
      errorsRef.current = next;
      setErrors(next);
    },
    [],
  );

  const clearTimer = useCallback(() => {
    if (saveTimer.current !== null) {
      clearTimeout(saveTimer.current);
      saveTimer.current = null;
    }
  }, []);

  const writeMarked = useCallback((next: ReadonlySet<DraftKey>) => {
    markedRef.current = next;
    setMarked(next);
  }, []);

  /** The fields the campaign the API last answered counts missing, as fields of the form (never computed here). */
  const missingKeysNow = useCallback((): ReadonlySet<DraftKey> => {
    const current = campaignRef.current;
    const draftNow = draftRef.current;
    return current === null || draftNow === null
      ? new Set()
      : new Set(
          Object.keys(
            missingErrors(current.missingRequired, draftNow),
          ) as DraftKey[],
        );
  }, []);

  /** Adds the fields among `keys` that the API counts missing to the fields marked. */
  const markMissing = useCallback(
    (keys: Iterable<DraftKey>) => {
      const missing = missingKeysNow();
      const next = new Set(markedRef.current);
      for (const key of keys) {
        if (missing.has(key)) {
          next.add(key);
        }
      }
      if (next.size !== markedRef.current.size) {
        writeMarked(next);
      }
    },
    [missingKeysNow, writeMarked],
  );

  const adopt = useCallback(
    (next: CampaignResponse) => {
      campaignRef.current = next;
      setCampaign(next);
      // A field marked stays so until the API no longer counts it missing: the correction clears it.
      if (markedRef.current.size > 0) {
        const missing = missingKeysNow();
        const kept = [...markedRef.current].filter((key) => missing.has(key));
        if (kept.length !== markedRef.current.size) {
          writeMarked(new Set(kept));
        }
      }
    },
    [missingKeysNow, writeMarked],
  );

  /** The fields left get their verdict from the answer the API gave last, none waiting (no entry in the pause). */
  const settleLeft = useCallback(() => {
    if (leftRef.current.size === 0) {
      return;
    }
    const left = leftRef.current;
    leftRef.current = new Set();
    markMissing(left);
  }, [markMissing]);

  /** Reads the campaign again after a refusal that says it changed (409), keeping the draft. */
  const refreshCampaign = useCallback(async () => {
    const result = await readCampaign(id);
    if (result.kind === "ok") {
      adopt(result.data);
    } else if (result.kind === "unauthenticated") {
      signedOutRef.current();
    }
  }, [adopt, id]);

  /** The network or the service failed: the entry stays in memory, a new attempt in 5 s. */
  const retryLater = useCallback(
    (attempt: () => void) => {
      setSave({ kind: "retrying" });
      clearTimer();
      saveTimer.current = setTimeout(attempt, RETRY_DELAY_MS);
    },
    [clearTimer],
  );

  const saveRef = useRef<() => Promise<void>>(() => Promise.resolve());

  /** Takes an accepted answer: the campaign as the API says it, the fields sent as the new reference. */
  const accept = useCallback(
    (
      answer: SaveCampaignResponse,
      sent: CampaignDraft,
      keys: readonly DraftKey[],
    ) => {
      adopt(answer);
      if (answer.regime !== undefined) {
        const served = answer.regime;
        setRegime((previous) => afterSavedRegime(previous, served));
      }
      setLiveRefusal(null);
      const saved = savedRef.current;
      if (saved !== null) {
        savedRef.current = afterSave(saved, sent, keys);
      }
      setSave({ kind: "saved", at: new Date() });
    },
    [adopt],
  );

  /** A patch the API refused as invalid: each field alone, to name the wrong one (CA3). */
  const localize = useCallback(
    async (sent: CampaignDraft, keys: readonly DraftKey[]): Promise<void> => {
      const refused: FieldErrors = {};
      const handled = new Set<DraftKey>();
      for (const key of keys) {
        const saved = savedRef.current;
        if (handled.has(key) || saved === null) {
          continue;
        }
        const single = singleFieldPatch(key, sent, saved);
        if (single === null) {
          continue;
        }
        const result = await saveCampaignFields(id, single.body);
        if (result.kind === "ok") {
          accept(result.data, sent, single.keys);
          single.keys.forEach((member) => handled.add(member));
        } else if (result.kind === "unauthenticated") {
          signedOutRef.current();
          return;
        } else if (result.code === "validation_failed") {
          refused[key] = fieldErrorOf(result);
        } else if (result.code === "conflict") {
          await refreshCampaign();
          return;
        } else {
          retryLater(() => void saveRef.current());
          return;
        }
      }
      writeErrors((previous) => ({ ...previous, ...refused }));
    },
    [accept, id, refreshCampaign, retryLater, writeErrors],
  );

  const saveOnce = useCallback(async (): Promise<void> => {
    const current = draftRef.current;
    const saved = savedRef.current;
    const status = campaignRef.current?.status;
    if (
      current === null ||
      saved === null ||
      status === undefined ||
      !isWritable(status)
    ) {
      return;
    }
    const plan = planPatch(current, saved, errorsRef.current);
    if (Object.keys(plan.refused).length > 0) {
      writeErrors((previous) => ({ ...previous, ...plan.refused }));
    }
    if (plan.body === null) {
      return;
    }
    setSave({ kind: "saving" });
    const result = await saveCampaignFields(id, plan.body);
    if (result.kind === "ok") {
      accept(result.data, current, plan.keys);
    } else if (result.kind === "unauthenticated") {
      signedOutRef.current();
    } else if (result.code === "validation_failed") {
      await localize(current, plan.keys);
    } else if (result.code === "conflict") {
      const refusal = isLiveStatus(status) ? liveRefusalOf(result) : null;
      if (refusal !== null) {
        // A live campaign refused what was typed (09 RG7: a date brought forward, a cap lowered, a revision under
        // examination): the fields of this save go back to what the base holds, and the refusal is told.
        const back = afterSave(current, saved, plan.keys);
        draftRef.current = back;
        setDraft(back);
        setLiveRefusal(refusal);
        setSave({ kind: "idle" });
        return;
      }
      await refreshCampaign();
      setSave({ kind: "idle" });
    } else if (result.code === "not_found") {
      setPhase("gone");
    } else {
      // The network, the service or a limit: the entry stays, a new attempt follows.
      retryLater(() => void saveRef.current());
    }
  }, [accept, id, localize, refreshCampaign, retryLater, writeErrors]);

  /** One save at a time; a change made meanwhile makes the running one go round again. */
  const runSave = useCallback(async (): Promise<void> => {
    clearTimer();
    if (running.current !== null) {
      again.current = true;
      return running.current;
    }
    const job = (async () => {
      do {
        again.current = false;
        await saveOnce();
      } while (again.current);
      // The answer is there: the fields left are judged by it, unless an entry still waits in the pause (its own save
      // will judge them).
      if (saveTimer.current === null) {
        settleLeft();
      }
    })();
    running.current = job;
    try {
      await job;
    } finally {
      running.current = null;
    }
  }, [clearTimer, saveOnce, settleLeft]);
  useEffect(() => {
    saveRef.current = runSave;
  }, [runSave]);

  const leaveField = useCallback(() => {
    if (typedRef.current.size === 0) {
      // A field only crossed: nothing to judge.
      return;
    }
    for (const key of typedRef.current) {
      leftRef.current.add(key);
    }
    typedRef.current = new Set();
    if (running.current === null && saveTimer.current === null) {
      settleLeft();
    }
  }, [settleLeft]);

  const leaveStep = useCallback(
    async (step: CampaignStep): Promise<void> => {
      await runSave();
      const current = campaignRef.current;
      const draftNow = draftRef.current;
      if (current === null || draftNow === null) {
        return;
      }
      markMissing(
        missingGroups(current.missingRequired, draftNow).find(
          (group) => group.step === step,
        )?.keys ?? [],
      );
    },
    [markMissing, runSave],
  );

  /** The first missing field after the campaign the API holds, with its step; the fields get named. */
  const missingOutcome = useCallback((): SubmitOutcome | null => {
    const current = campaignRef.current;
    const draftNow = draftRef.current;
    if (current === null || draftNow === null) {
      return null;
    }
    const first = firstMissing(current.missingRequired, draftNow);
    if (first === null) {
      return null;
    }
    setShowMissing(true);
    return { kind: "missing", step: first.step, key: first.key };
  }, []);

  /**
   * The submission (RG4, RG5): what is on the screen is saved first, a field refused is never left
   * behind, the missing fields are those of the API's own count, the box of RG85 is asked before the
   * call (and refused by the base all the same). The campaign answered is the new state of the screen.
   */
  const submit = useCallback(
    async (declaredIn: DeclarationLocale | null): Promise<SubmitOutcome> => {
      const current = campaignRef.current;
      if (current === null || submitting.current) {
        return { kind: "stopped" };
      }
      if (!isWritable(current.status)) {
        setSubmitState("locked");
        return { kind: "stopped" };
      }
      submitting.current = true;
      setSubmitState("submitting");
      try {
        await runSave();
        const draftNow = draftRef.current;
        const savedNow = savedRef.current;
        if (draftNow === null || savedNow === null) {
          return { kind: "stopped" };
        }
        if (planPatch(draftNow, savedNow, errorsRef.current).body !== null) {
          // A save is waiting for its new attempt: the campaign the API holds is not the form's.
          setSubmitState("unsaved");
          return { kind: "stopped" };
        }
        const refused = firstInvalid(draftNow, savedNow, errorsRef.current);
        if (refused !== null) {
          setInvalidShown(invalidFields(draftNow, savedNow, errorsRef.current));
          setSubmitState("invalid");
          return { kind: "invalid", ...refused };
        }
        const missing = missingOutcome();
        if (missing !== null) {
          setSubmitState("idle");
          return missing;
        }
        if (
          campaignRef.current?.sectorIsSensitive === true &&
          declaredIn === null
        ) {
          setSubmitState("declaration");
          return { kind: "declaration" };
        }
        const result = await submitCampaign(id, declaredIn);
        if (result.kind === "ok") {
          adopt(result.data);
          setShowMissing(false);
          setRegime(null);
          setSubmitState("done");
          return { kind: "submitted" };
        }
        if (result.kind === "unauthenticated") {
          signedOutRef.current();
          return { kind: "stopped" };
        }
        if (result.code === "validation_failed") {
          // The base found something missing that the last answer did not: read it again, name it.
          await refreshCampaign();
          const missingNow = missingOutcome();
          if (missingNow !== null) {
            setSubmitState("idle");
            return missingNow;
          }
          setSubmitState("declaration");
          return { kind: "declaration" };
        }
        if (result.code === "conflict") {
          // A live campaign: nothing was modified since the last revision, or one is already under examination.
          const nothing = result.issues?.includes("nothing_to_submit") === true;
          const pending = result.issues?.includes("revision_pending") === true;
          setSubmitState(
            nothing
              ? "nothingToSend"
              : pending
                ? "revisionPending"
                : result.issues?.includes("profile_not_published")
                  ? "profileRequired"
                  : "locked",
          );
          await refreshCampaign();
          return { kind: "stopped" };
        }
        if (result.code === "not_found") {
          setPhase("gone");
          return { kind: "stopped" };
        }
        setSubmitState("unavailable");
        return { kind: "stopped" };
      } finally {
        submitting.current = false;
      }
    },
    [adopt, id, missingOutcome, refreshCampaign, runSave],
  );

  const load = useCallback(async (): Promise<void> => {
    setPhase("loading");
    const result = await readCampaign(id);
    if (result.kind === "ok") {
      const first = draftOf(result.data);
      adopt(result.data);
      draftRef.current = first;
      savedRef.current = first;
      setDraft(first);
      // The first display marks nothing.
      typedRef.current = new Set();
      leftRef.current = new Set();
      writeMarked(new Set());
      setPhase("ready");
    } else if (result.kind === "unauthenticated") {
      signedOutRef.current();
    } else {
      // An identifier that is nobody's, another brand's, or not even one: the same page that does not exist.
      setPhase(
        result.code === "not_found" || result.code === "validation_failed"
          ? "gone"
          : "unavailable",
      );
    }
  }, [adopt, id, writeMarked]);

  useEffect(() => {
    // The read starts once, at the mount; its answer is the state of the screen.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  // Leaving the page (a link, the tab closed gently) saves what the pause had not yet.
  useEffect(() => {
    const flush = () => void saveRef.current();
    document.addEventListener("visibilitychange", flush);
    return () => {
      document.removeEventListener("visibilitychange", flush);
      clearTimer();
      flush();
    };
  }, [clearTimer]);

  const change = useCallback(
    <Key extends DraftKey>(key: Key, value: CampaignDraft[Key]) => {
      const current = draftRef.current;
      if (current === null) {
        return;
      }
      const next = applyChange(current, key, value);
      draftRef.current = next;
      setDraft(next);
      // Typed in: judged when left. The fields its answer empties are never marked for a neighbour's change.
      typedRef.current.add(key);
      leftRef.current.delete(key);
      const emptied: readonly DraftKey[] = DEPENDENT_KEYS[key] ?? [];
      if (emptied.some((member) => markedRef.current.has(member))) {
        writeMarked(
          new Set(
            [...markedRef.current].filter(
              (member) => !emptied.includes(member),
            ),
          ),
        );
      }
      // An answer is a new try: its own error goes, with those of the fields it makes inapplicable
      // or that were refused for it.
      const settled = new Set<DraftKey>([
        key,
        ...(DEPENDENT_KEYS[key] ?? []),
        ...(RELATED_ERROR_KEYS[key] ?? []),
      ]);
      writeErrors((previous) => {
        const rest: FieldErrors = { ...previous };
        let changed = false;
        for (const member of settled) {
          if (rest[member] !== undefined) {
            delete rest[member];
            changed = true;
          }
        }
        return changed ? rest : previous;
      });
      setLiveRefusal(null);
      // An entry after a refusal to submit is a new try.
      setSubmitState((state) =>
        state === "idle" || state === "done" || state === "submitting"
          ? state
          : "idle",
      );
      clearTimer();
      saveTimer.current = setTimeout(
        () => void saveRef.current(),
        SAVE_DELAY_MS,
      );
    },
    [clearTimer, writeErrors, writeMarked],
  );

  // The missing fields named: all of them once a submission asked (CA3), else those marked when left (F1 of RUG).
  const fieldErrors: FieldErrors =
    campaign === null || draft === null || (!showMissing && marked.size === 0)
      ? errors
      : {
          ...missingShownOf(
            missingErrors(campaign.missingRequired, draft),
            showMissing ? null : marked,
          ),
          ...errors,
        };

  return {
    phase,
    campaign,
    draft,
    fieldErrors,
    save,
    regime,
    liveRefusal,
    submitState,
    missingShown: showMissing,
    invalidShown,
    submit,
    change,
    retryNow: () => void runSave(),
    flush: runSave,
    leaveField,
    leaveStep,
    reload: () => void load(),
    adoptCampaign: adopt,
    refreshCampaign,
  };
}
