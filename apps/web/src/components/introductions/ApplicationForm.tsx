"use client";

// The form of the creator's application, C7 (docs/mvp/11 RG47 to RG52; 13 RG67, RG70; 17 §5.6; D48, D78; jalons/l4b
// line 06; maquette mise-en-relation.js, validated in F): the fixed fields of RG47 and nothing else, no price, no net
// (D78). The motivation (120 to 2 000 characters) and its counter, the content idea (1 000 at most), the formats among
// those both the campaign asks for and the profile offers, the boxes never ticked beforehand (the consideration when the
// campaign asks it, the availability over its period, the CGU with their version), the reminder of the profile read
// only (RG48: nothing of it is asked again, CA19). The draft is saved as it is typed and is not an application (RG52);
// a contact detail found in a text is told under it, never blocking (RG51). « Vérifier ma candidature » leads to the
// recap, or to the summary of what is missing. The rules are the base's; the state is use-application.ts.
import { useLocale, useTranslations } from "next-intl";
import { useId, useState } from "react";
import {
  CONCEPT_MAX_CHARACTERS,
  PITCH_MAX_CHARACTERS,
  PITCH_MIN_CHARACTERS,
} from "@influx/contracts/introductions";
import { Button } from "@/components/member/ui/Button";
import { ChoiceGroup } from "@/components/member/ui/ChoiceGroup";
import { ErrorSummary } from "@/components/member/ui/ErrorSummary";
import { FieldMessage } from "@/components/member/ui/FieldMessage";
import { InfoTip } from "@/components/member/ui/InfoTip";
import { Notice } from "@/components/member/ui/Notice";
import { SaveStatus } from "@/components/member/ui/SaveStatus";
import { TextAreaField } from "@/components/member/ui/TextAreaField";
import { countCharacters } from "@/components/member/ui/text-limits";
import {
  memberChoiceInputClasses,
  memberChoiceRowClasses,
} from "@/components/member/ui/field-classes";
import { TEXT_LINK_CLASSES } from "@/components/auth/auth-classes";
import { ErrorNotice } from "@/components/ui/ErrorNotice";
import { InfoIcon } from "@/components/ui/icons";
import { legalDocumentPath } from "@/lib/legal-documents";
import {
  formatKeyOf,
  formatLabelOf,
  type FormProblem,
} from "./application-view";
import {
  ACTION_NOTE_CLASSES,
  ACTION_TIP_ICON_CLASSES,
  APPLICATION_ACTIONS_CLASSES,
  APPLICATION_DRAFT_ROW_CLASSES,
  APPLICATION_MAIN_CLASSES,
  PANEL_CONSENT_CLASSES,
} from "./introductions-classes";
import { termsLabelOf } from "./introductions-view";
import { ProfileReminder } from "./ProfileReminder";
import type { Application, ApplicationStatus } from "./use-application";
import type { ApplicationTexts } from "./use-application-words";

export function ApplicationForm({
  app,
  words,
  period,
  activeCap,
  profileHref,
  onLeave,
}: {
  app: Application;
  words: ApplicationTexts;
  /** The period of the campaign as the box of availability names it; null when it gives none. */
  period: { start: string; end: string } | null;
  /** The cap of the active applications, said in the tip of the draft; null when it was not served. */
  activeCap: number | null;
  profileHref: string;
  /** « Enregistrer et quitter », once the draft is saved. */
  onLeave: () => void;
}) {
  const t = useTranslations("introductions.application");
  const locale = useLocale();
  const pitchId = useId();
  const conceptId = useId();
  const formatsId = useId();
  const giftId = useId();
  const availableId = useId();
  const consentId = useId();
  const summaryId = useId();
  // each refused press draws the summary again, so that it takes the focus again
  const [presses, setPresses] = useState(0);
  const [leaving, setLeaving] = useState(false);
  const { form, change, problems, draft, terms, status } = app;
  const common =
    app.eligibility.phase === "ready"
      ? app.eligibility.value.commonFormats
      : [];
  const shown = (field: FormProblem["field"]) =>
    presses > 0
      ? problems.find((problem) => problem.field === field)
      : undefined;

  const pitchProblem = shown("pitch");
  const pitchError =
    pitchProblem?.field !== "pitch"
      ? status.kind === "refused" && status.failure === "too_short"
        ? t("errors.pitchShort", {
            min: PITCH_MIN_CHARACTERS,
            count: countCharacters(form.pitch.trim()),
          })
        : null
      : pitchProblem.kind === "empty"
        ? t("errors.pitchEmpty", { min: PITCH_MIN_CHARACTERS })
        : pitchProblem.kind === "too_short"
          ? t("errors.pitchShort", {
              min: PITCH_MIN_CHARACTERS,
              count: pitchProblem.count,
            })
          : t("errors.pitchLong", { max: PITCH_MAX_CHARACTERS });
  const conceptError =
    shown("concept") === undefined
      ? null
      : t("errors.conceptLong", { max: CONCEPT_MAX_CHARACTERS });
  const formatsError =
    shown("formats") !== undefined
      ? t("errors.formats")
      : status.kind === "refused" && status.failure === "formats"
        ? t("errors.formatsChanged")
        : null;
  const giftError = shown("gift") === undefined ? null : t("errors.gift");
  const availableError =
    shown("available") === undefined ? null : t("errors.available");
  const consentError =
    shown("consent") === undefined ? null : t("errors.consent");

  const summaryItems = [
    pitchError === null ? null : { fieldId: pitchId, label: pitchError },
    conceptError === null ? null : { fieldId: conceptId, label: conceptError },
    formatsError === null ? null : { fieldId: formatsId, label: formatsError },
    giftError === null ? null : { fieldId: giftId, label: giftError },
    availableError === null
      ? null
      : { fieldId: availableId, label: availableError },
    consentError === null || terms.phase !== "ready"
      ? null
      : { fieldId: consentId, label: consentError },
  ].filter((item) => item !== null);

  function review() {
    if (app.review().length > 0) {
      setPresses((count) => count + 1);
    }
  }

  async function leave() {
    if (leaving) {
      return;
    }
    setLeaving(true);
    const saved = await app.saveNow();
    setLeaving(false);
    if (saved) {
      onLeave();
    }
  }

  return (
    <div className={APPLICATION_MAIN_CLASSES} data-application-form="">
      <ErrorSummary
        key={presses}
        id={summaryId}
        title={t("errors.summary")}
        items={presses > 0 ? summaryItems : []}
        // Not the DOM attribute: C20 focuses its box when it appears, only after a refused press; each press
        // remounts it (`key`).
        // eslint-disable-next-line jsx-a11y/no-autofocus
        autoFocus
      />
      <ProfileReminder preview={app.preview} words={words} href={profileHref} />
      <TextAreaField
        id={pitchId}
        name="pitch"
        label={t("form.pitch")}
        requiredLabel={t("form.pitchRequired", { min: PITCH_MIN_CHARACTERS })}
        help={t("form.pitchHelp")}
        value={form.pitch}
        onChange={(pitch) => change({ pitch })}
        maxLength={PITCH_MAX_CHARACTERS}
        counterText={(count, max) => t("form.counter", { count, max })}
        rows={8}
        error={pitchError}
        warnings={draft.signals.pitch ? [t("form.signal")] : undefined}
        data-application-pitch=""
      />
      <TextAreaField
        id={conceptId}
        name="concept"
        label={t("form.concept")}
        requiredLabel={t("form.optional")}
        help={t("form.conceptHelp")}
        value={form.concept}
        onChange={(concept) => change({ concept })}
        maxLength={CONCEPT_MAX_CHARACTERS}
        counterText={(count, max) => t("form.counter", { count, max })}
        rows={4}
        error={conceptError}
        warnings={draft.signals.concept ? [t("form.signal")] : undefined}
        data-application-concept=""
      />
      <div className="relative">
        <ChoiceGroup
          type="checkbox"
          id={formatsId}
          label={t("form.formats")}
          requiredLabel={t("form.required")}
          options={common.map((format) => ({
            code: formatKeyOf(format),
            label: formatLabelOf(format, words),
          }))}
          value={form.formats}
          onChange={(formats) => change({ formats })}
          error={formatsError}
          data-application-formats=""
        />
        <InfoTip
          className="absolute top-0 right-0"
          tip={[t("form.formatsTip")]}
        >
          <InfoIcon aria-hidden="true" className={ACTION_TIP_ICON_CLASSES} />
          <span className="sr-only">{t("form.detail")}</span>
        </InfoTip>
      </div>
      {app.giftRequired ? (
        <Box
          id={giftId}
          name="acceptsGift"
          checked={form.acceptsGift}
          onChange={(acceptsGift) => change({ acceptsGift })}
          error={giftError}
          data="gift"
        >
          {t("form.gift")}
        </Box>
      ) : null}
      <Box
        id={availableId}
        name="availableOnPeriod"
        checked={form.available}
        onChange={(available) => change({ available })}
        error={availableError}
        data="available"
      >
        {period === null
          ? t("form.availableOpen")
          : t("form.available", period)}
      </Box>
      {terms.phase === "loading" ? (
        <p className={ACTION_NOTE_CLASSES} data-terms="loading">
          {t("form.termsLoading")}
        </p>
      ) : terms.phase === "failed" ? (
        <Notice
          tone="warning"
          action={
            <Button variant="secondary" size="sm" onClick={app.reloadTerms}>
              {t("retry")}
            </Button>
          }
        >
          <span data-terms="failed">{t("form.termsFailed")}</span>
        </Notice>
      ) : (
        <div className={PANEL_CONSENT_CLASSES}>
          <Box
            id={consentId}
            name="consent"
            checked={form.accepted}
            onChange={(accepted) => change({ accepted })}
            error={consentError}
            data="consent"
          >
            {t("form.consent", termsLabelOf(terms.value, locale))}
          </Box>
          <a
            href={legalDocumentPath("terms_of_service", terms.value.locale)}
            target="_blank"
            rel="noopener noreferrer"
            className={TEXT_LINK_CLASSES}
          >
            {t("form.readTerms")}
            <span className="sr-only"> {t("form.newTab")}</span>
          </a>
        </div>
      )}
      <FormAnswer status={status} />
      <div className={APPLICATION_ACTIONS_CLASSES}>
        <Button onClick={review} data-application-review="">
          {t("form.review")}
        </Button>
        <Button
          variant="text"
          busy={leaving}
          onClick={() => void leave()}
          data-application-leave=""
        >
          {t("form.saveAndLeave")}
        </Button>
      </div>
      <DraftLine app={app} words={words} activeCap={activeCap} />
    </div>
  );
}

/** A box never ticked beforehand (RG47, RG70), its message under it. */
function Box({
  id,
  name,
  checked,
  onChange,
  error,
  data,
  children,
}: {
  id: string;
  name: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  error: string | null;
  data: string;
  children: string;
}) {
  const errorId = `${id}-error`;
  return (
    <div className={PANEL_CONSENT_CLASSES}>
      <label className={memberChoiceRowClasses()}>
        <input
          id={id}
          type="checkbox"
          name={name}
          checked={checked}
          onChange={(event) => onChange(event.target.checked)}
          aria-invalid={error === null ? undefined : true}
          aria-describedby={error === null ? undefined : errorId}
          className={memberChoiceInputClasses()}
          data-application-box={data}
        />
        <span>{children}</span>
      </label>
      {error === null ? null : (
        <FieldMessage kind="error" id={errorId}>
          {error}
        </FieldMessage>
      )}
    </div>
  );
}

/** The line of the draft (C25): its state, « Brouillon repris du … », and that it is not an application (RG52). */
function DraftLine({
  app,
  words,
  activeCap,
}: {
  app: Application;
  words: ApplicationTexts;
  activeCap: number | null;
}) {
  const t = useTranslations("introductions.application.draft");
  const { draft } = app;
  return (
    <div className={APPLICATION_DRAFT_ROW_CLASSES} data-application-draft="">
      {draft.status === "idle" && draft.resumedAt !== null ? (
        <span data-draft-resumed="">
          {t("resumed", { date: words.day(draft.resumedAt) })}
        </span>
      ) : (
        <SaveStatus
          state={draft.status}
          savedAt={
            draft.savedAt === null ? undefined : words.time(draft.savedAt)
          }
          onRetry={app.retryDraft}
          idleText={t("idle")}
          savingText={t("saving")}
          savedText={(time) => t("saved", { time })}
          failedText={t("failed")}
          retryLabel={t("retry")}
        />
      )}
      <span data-draft-not-application="">{t("notApplication")}</span>
      <InfoTip
        tip={[
          activeCap === null ? t("tipUncounted") : t("tip", { cap: activeCap }),
        ]}
      >
        <InfoIcon aria-hidden="true" className={ACTION_TIP_ICON_CLASSES} />
        <span className="sr-only">{t("notApplication")}</span>
      </InfoTip>
    </div>
  );
}

/** What the door answered when it did not take the application; what is typed is kept. */
export function FormAnswer({ status }: { status: ApplicationStatus }) {
  const t = useTranslations("introductions.application.errors");
  switch (status.kind) {
    case "refused":
      return status.failure === "too_short" ||
        status.failure === "formats" ? null : (
        <ErrorNotice>
          <span data-application-failure={status.failure}>
            {t(
              status.failure === "stale_terms"
                ? "staleTerms"
                : status.failure === "rate_limited"
                  ? "rateLimited"
                  : status.failure,
            )}
          </span>
        </ErrorNotice>
      );
    case "capped":
      return (
        <Notice tone="warning">
          <span data-application-answer="capped">{t("capped")}</span>
        </Notice>
      );
    case "invited":
      return (
        <Notice tone="info">
          <span data-application-answer="invited">{t("invited")}</span>
        </Notice>
      );
    case "already_open":
      return (
        <Notice tone="info">
          <span data-application-answer="already_open">{t("alreadyOpen")}</span>
        </Notice>
      );
    default:
      return null;
  }
}
