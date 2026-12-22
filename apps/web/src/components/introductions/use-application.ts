"use client";

// The memory of the creator's application page (docs/mvp/11 RG45 to RG53, RG63; 13 RG67, RG70; 17 §5.6, C7; D45, D48,
// D78; jalons/l4b line 06), outside the components (CLAUDE.md §5): the record of the campaign, the five conditions and
// the formats in common, the draft, the preview of the profile and the CGU in force, read once at the mount; what is
// typed and ticked; the draft saved 600 ms after the last gesture, one save at a time, what is left sent when the page
// leaves, a failure waiting for « Réessayer »; the three steps (form, recap, sent) and the one `POST` of a press. A
// refusal keeps everything typed. Nothing is decided here: the base admits the campaign, the formats, the CGU version,
// counts the caps and finds the contact details (signals, never blocking).
import type { UiLocale } from "@influx/contracts/auth";
import type { CreatorPreviewResponse } from "@influx/contracts/creator-projection";
import type { ApplicationEligibilityResponse } from "@influx/contracts/introductions";
import type { CurrentTermsResponse } from "@influx/contracts/terms";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  useOpenCampaignRecord,
  type OpenCampaignRecordState,
} from "@/components/campaign/use-open-campaign-record";
import { NOTE_AUTOSAVE_DELAY_MS } from "@/components/creator-search/note-autosave";
import {
  readApplicationDraft,
  readApplicationEligibility,
  readCreatorPreview,
  readTermsInForce,
  saveApplicationDraft,
  sendApplication,
} from "./application-api";
import {
  activeCounterOf,
  applicationBodyOf,
  applicationFailureOf,
  applicationOutcomeOf,
  draftBodyOf,
  draftSignatureOf,
  EMPTY_APPLICATION_FORM,
  formOfDraft,
  formProblemsOf,
  giftRequiredOf,
  isBlankDraft,
  signalFieldsOf,
  type ApplicationFailure,
  type ApplicationForm,
  type FormProblem,
} from "./application-view";
import type { Load } from "./introductions-view";

export type ApplicationStep = "form" | "recap" | "sent";

/** What the door answered: nothing yet, sending, refused, or another state than a new application. */
export type ApplicationStatus =
  | { kind: "idle" }
  | { kind: "sending" }
  | { kind: "refused"; failure: ApplicationFailure }
  | { kind: "capped" }
  | { kind: "invited" }
  | { kind: "already_open" };

/** The application sent: its provisional reference, whether a text holds a contact detail, the counter after it. */
export type ApplicationSent = {
  reference: string;
  signal: boolean;
  counter: { used: number; cap: number } | null;
};

/** The line of the draft (C25): nothing yet, saving, saved at, not saved. */
export type DraftStatus = "idle" | "saving" | "saved" | "failed";

export type ApplicationDraftState = {
  status: DraftStatus;
  savedAt: Date | null;
  /** The day of the draft found at the opening (« Brouillon repris du … »); null when none was. */
  resumedAt: string | null;
  /** The texts the last save found a contact detail in (RG51): told, never blocking. */
  signals: { pitch: boolean; concept: boolean };
};

export type Application = {
  record: OpenCampaignRecordState;
  eligibility: Load<ApplicationEligibilityResponse>;
  preview: Load<CreatorPreviewResponse>;
  terms: Load<CurrentTermsResponse>;
  reloadTerms: () => void;
  /** Reads the conditions, the draft and the profile again (« Réessayer »). */
  reload: () => void;
  /** The draft is read: the form may be drawn (never before, a draft would overwrite what is typed). */
  formReady: boolean;
  form: ApplicationForm;
  change: (patch: Partial<ApplicationForm>) => void;
  giftRequired: boolean;
  problems: FormProblem[];
  draft: ApplicationDraftState;
  retryDraft: () => void;
  /** « Enregistrer et quitter »: sends what is left; resolves once it is saved (true) or refused (false). */
  saveNow: () => Promise<boolean>;
  step: ApplicationStep;
  /** « Vérifier ma candidature »: the recap when nothing stops it, else the problems of the form. */
  review: () => FormProblem[];
  edit: () => void;
  status: ApplicationStatus;
  sent: ApplicationSent | null;
  /** One application per press; nothing leaves from another step than the recap. */
  send: () => Promise<ApplicationStatus | null>;
};

const NO_SIGNALS = { pitch: false, concept: false };

export function useApplication(options: {
  campaignId: string;
  /** The language the base judges the acceptance in: the account's. */
  termsLocale: UiLocale;
  onSignedOut: () => void;
}): Application {
  const { campaignId, termsLocale } = options;
  const signedOut = useRef(options.onSignedOut);
  useEffect(() => {
    signedOut.current = options.onSignedOut;
  }, [options.onSignedOut]);
  const record = useOpenCampaignRecord(campaignId, {
    onSignedOut: () => signedOut.current(),
  });
  const [eligibility, setEligibility] = useState<
    Load<ApplicationEligibilityResponse>
  >({ phase: "loading" });
  const [preview, setPreview] = useState<Load<CreatorPreviewResponse>>({
    phase: "loading",
  });
  const [terms, setTerms] = useState<Load<CurrentTermsResponse>>({
    phase: "loading",
  });
  const [formReady, setFormReady] = useState(false);
  const [form, setForm] = useState<ApplicationForm>(EMPTY_APPLICATION_FORM);
  const [draft, setDraft] = useState<ApplicationDraftState>({
    status: "idle",
    savedAt: null,
    resumedAt: null,
    signals: NO_SIGNALS,
  });
  const [step, setStep] = useState<ApplicationStep>("form");
  const [status, setStatus] = useState<ApplicationStatus>({ kind: "idle" });
  const [sent, setSent] = useState<ApplicationSent | null>(null);

  const common = useMemo(
    () =>
      eligibility.phase === "ready" ? eligibility.value.commonFormats : [],
    [eligibility],
  );
  const giftRequired =
    record.record === null
      ? false
      : giftRequiredOf(record.record.campaign.remunerationKind);

  // the draft: what the base holds (its signature), what is typed now, a save in flight, a refusal waiting
  const latest = useRef({ form, common });
  const confirmed = useRef<string | null>(null);
  const saving = useRef(false);
  const draftFailed = useRef(false);
  const stopped = useRef(false);
  const sending = useRef(false);
  useEffect(() => {
    latest.current = { form, common };
  });

  /** False when the session ended (the shell then shows « signed out »): the answer is not used. */
  const answer = useCallback((result: { kind: string }): boolean => {
    if (result.kind === "unauthenticated") {
      signedOut.current();
      return false;
    }
    return true;
  }, []);

  const readTerms = useCallback(() => {
    setTerms({ phase: "loading" });
    void readTermsInForce(termsLocale).then((result) => {
      if (!answer(result)) {
        return;
      }
      setTerms(
        result.kind === "ok"
          ? { phase: "ready", value: result.data }
          : { phase: "failed" },
      );
    });
  }, [answer, termsLocale]);

  const readConditions = useCallback(async () => {
    const result = await readApplicationEligibility(campaignId);
    if (!answer(result)) {
      return null;
    }
    const next: Load<ApplicationEligibilityResponse> =
      result.kind === "ok"
        ? { phase: "ready", value: result.data }
        : { phase: "failed" };
    setEligibility(next);
    return next;
  }, [answer, campaignId]);

  const load = useCallback(async () => {
    setEligibility({ phase: "loading" });
    setPreview({ phase: "loading" });
    setFormReady(false);
    void readCreatorPreview().then((result) => {
      if (!answer(result)) {
        return;
      }
      setPreview(
        result.kind === "ok"
          ? { phase: "ready", value: result.data }
          : { phase: "failed" },
      );
    });
    const [conditions, saved] = await Promise.all([
      readConditions(),
      readApplicationDraft(campaignId),
    ]);
    if (conditions === null || !answer(saved)) {
      return;
    }
    const formats =
      conditions.phase === "ready" ? conditions.value.commonFormats : [];
    const found = saved.kind === "ok" ? saved.data.draft : null;
    const restored = formOfDraft(found, formats);
    confirmed.current =
      found === null ? null : draftSignatureOf(draftBodyOf(restored, formats));
    setForm(restored);
    setDraft({
      status: "idle",
      savedAt: null,
      resumedAt: found === null ? null : found.savedAt,
      signals: NO_SIGNALS,
    });
    setFormReady(true);
  }, [answer, campaignId, readConditions]);

  useEffect(() => {
    // The reads start once, at the mount; their answers are the state of the page.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
    readTerms();
  }, [load, readTerms]);

  /** Sends the draft as it stands when it differs from the one the base holds; one save at a time. */
  const saveDraft = useCallback(async (): Promise<boolean> => {
    for (;;) {
      if (stopped.current) {
        return true;
      }
      if (saving.current) {
        return false;
      }
      const body = draftBodyOf(latest.current.form, latest.current.common);
      const signature = draftSignatureOf(body);
      if (
        signature === confirmed.current ||
        (confirmed.current === null && isBlankDraft(body))
      ) {
        return true;
      }
      saving.current = true;
      draftFailed.current = false;
      setDraft((current) => ({ ...current, status: "saving" }));
      const result = await saveApplicationDraft(campaignId, body);
      saving.current = false;
      if (result.kind === "unauthenticated") {
        signedOut.current();
        return false;
      }
      if (result.kind === "failed") {
        draftFailed.current = true;
        setDraft((current) => ({ ...current, status: "failed" }));
        return false;
      }
      confirmed.current = signature;
      setDraft((current) => ({
        ...current,
        status: "saved",
        savedAt: new Date(result.data.savedAt),
        signals: signalFieldsOf(result.data.signals),
      }));
      // typed again while it was in flight: the loop sends the last text at once
    }
  }, [campaignId]);

  // a pause of 600 ms after the last gesture saves the draft (a refusal waits for « Réessayer » or a new gesture)
  useEffect(() => {
    if (!formReady || step === "sent" || draftFailed.current) {
      return;
    }
    const timer = setTimeout(() => void saveDraft(), NOTE_AUTOSAVE_DELAY_MS);
    return () => clearTimeout(timer);
  }, [form, formReady, step, saveDraft]);

  // the page leaves: what is typed is saved, never dropped
  useEffect(() => {
    return () => {
      void saveDraft();
    };
  }, [saveDraft]);

  const change = useCallback((patch: Partial<ApplicationForm>) => {
    // a new gesture is a new chance: the refusal of before no longer stands for this text
    draftFailed.current = false;
    setForm((current) => ({ ...current, ...patch }));
    setStatus((current) =>
      current.kind === "refused" ? { kind: "idle" } : current,
    );
  }, []);

  const problems = formProblemsOf(form, { common, giftRequired });

  const review = useCallback((): FormProblem[] => {
    if (problems.length === 0) {
      setStep("recap");
      void saveDraft();
    }
    return problems;
  }, [problems, saveDraft]);

  const send = useCallback(async (): Promise<ApplicationStatus | null> => {
    if (
      sending.current ||
      step !== "recap" ||
      problems.length > 0 ||
      terms.phase !== "ready"
    ) {
      return null;
    }
    sending.current = true;
    setStatus({ kind: "sending" });
    const result = await sendApplication(
      applicationBodyOf(campaignId, form, {
        common,
        giftRequired,
        termsVersionId: terms.value.id,
      }),
    );
    sending.current = false;
    if (result.kind === "unauthenticated") {
      signedOut.current();
      setStatus({ kind: "idle" });
      return null;
    }
    let next: ApplicationStatus;
    if (result.kind === "failed") {
      const failure = applicationFailureOf(result);
      next = { kind: "refused", failure };
      if (failure === "stale_terms") {
        // a new version is in force: it is read again and the box is ticked again for it (RG70)
        setForm((current) => ({ ...current, accepted: false }));
        readTerms();
        setStep("form");
      } else if (failure === "too_short" || failure === "formats") {
        setStep("form");
        void readConditions();
      }
    } else {
      const outcome = applicationOutcomeOf(result.data);
      switch (outcome.kind) {
        case "sent": {
          // the base purged the draft: nothing is saved again from this page
          stopped.current = true;
          const after = await readConditions();
          setSent({
            reference: outcome.reference,
            signal: outcome.signal,
            counter:
              after !== null && after.phase === "ready"
                ? activeCounterOf(after.value.counters)
                : null,
          });
          setStep("sent");
          next = { kind: "idle" };
          break;
        }
        case "capped":
          void readConditions();
          next = { kind: "capped" };
          break;
        case "unavailable":
          next = { kind: "refused", failure: "unavailable" };
          break;
        default:
          next = outcome;
      }
    }
    setStatus(next);
    return next;
  }, [
    campaignId,
    common,
    form,
    giftRequired,
    problems.length,
    readConditions,
    readTerms,
    step,
    terms,
  ]);

  return {
    record,
    eligibility,
    preview,
    terms,
    reloadTerms: readTerms,
    reload: () => void load(),
    formReady,
    form,
    change,
    giftRequired,
    problems,
    draft,
    retryDraft: () => {
      draftFailed.current = false;
      void saveDraft();
    },
    saveNow: saveDraft,
    step,
    review,
    edit: () => {
      setStatus({ kind: "idle" });
      setStep("form");
    },
    status,
    sent,
    send,
  };
}
