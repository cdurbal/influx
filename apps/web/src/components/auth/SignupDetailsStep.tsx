"use client";

// Screen 3, the information (docs/mvp/17 §3.4, §3.5; 05 RG4, RG11 to RG25, RG31, RG32, RG110, RG111, RG115, RG120,
// RG124, D63; E11.5, E11.6). Two variants, never merged: the fields of one door only. A brand is asked neither a
// status nor the 18 years (RUE-P E11-Q15): its body is `advertiserSignupBodySchema`, strict.
// - The meta line says the step, the verified address and « Change » (the door, RUE-P E11-Q18); the sentence under
//   the h1 says that every field is required but the last question: no asterisk.
// - Two groups (« You », « Your commitments »), then the optional question, apart.
// - Terms and consent: two boxes, never pre-checked, separated by a rule; ticking one never ticks the other (RG23).
//   The consent label is the text of CONSENT_WORDING_KEYS[door], and that exact text is sent as proof (RG32).
// - The terms shown in the dialog are the version whose `id` is accepted (RG24).
// - A refused submission shows the summary of what is missing (C20), which takes the focus; each of its links focuses
//   its field, and each field says its own message (C19), tied to it (RUE-P E11-Q21, RUE-B E11-Q20). The summary and
//   the marks follow the typing, nothing is lost (17 §3.5). The checks are those of the contract (signup-form.ts);
//   apps/api decides. No amount, no rate, no percentage anywhere (RG9).
import type { SignupDoor } from "@influx/contracts/auth";
import {
  CONSENT_WORDING_KEYS,
  COMPANY_NAME_MAX_LENGTH,
  DECLARED_STATUSES,
  HEARD_FROM_ANSWERS,
} from "@influx/contracts/signup";
import type { CurrentTermsResponse } from "@influx/contracts/terms";
import { useLocale, useTranslations } from "next-intl";
import {
  useEffect,
  useId,
  useMemo,
  useState,
  type FormEvent,
  type MouseEvent,
} from "react";
import { readCurrentTerms } from "@/components/legal/legal-documents-api";
import { ActionLink } from "@/components/member/ui/ActionLink";
import { Button } from "@/components/member/ui/Button";
import { ChoiceGroup } from "@/components/member/ui/ChoiceGroup";
import { ErrorSummary } from "@/components/member/ui/ErrorSummary";
import { Field } from "@/components/member/ui/Field";
import { FieldMessage } from "@/components/member/ui/FieldMessage";
import { memberControlClasses } from "@/components/member/ui/field-classes";
import { useFieldIds } from "@/components/member/ui/field-ids";
import {
  SEGMENT_FIELDSET_CLASSES,
  SEGMENT_RADIO_CLASSES,
  segmentClasses,
  segmentedTrackClasses,
} from "@/components/member/ui/segmented-control-classes";
import { TextField } from "@/components/member/ui/TextField";
import { CircleCheckIcon } from "@/components/ui/icons";
import { getLocalizedCountryOptions } from "@/content/country-codes";
import { routing } from "@/i18n/routing";
import { legalDocumentPath } from "@/lib/legal-documents";
import {
  COMMITMENT_DIVIDER_CLASSES,
  COMMITMENT_HELP_CLASSES,
  commitmentBoxClasses,
  commitmentRowClasses,
  DETAILS_FORM_CLASSES,
  DETAILS_LEGEND_CLASSES,
  DETAILS_NEXT_CLASSES,
  DETAILS_OPTIONAL_CLASSES,
  detailsGroupClasses,
  FIELD_CLASSES,
  HELP_CLASSES,
  LANGUAGE_HELP_CLASSES,
  LANGUAGE_LEGEND_CLASSES,
  SECONDARY_BUTTON_CLASSES,
  SENTENCE_LINK_CLASSES,
  VERIFIED_META_CLASSES,
  VERIFIED_META_ICON_CLASSES,
} from "./auth-classes";
import { StepTitle } from "./AuthScreen";
import { signUp } from "./member-auth";
import {
  buildSignupBody,
  shownSignupIssues,
  signupResultOf,
  SIGNUP_SUMMARY_ITEMS,
  type AcquisitionInput,
  type SignupDraft,
  type SignupField,
  type SignupFieldIssue,
  type SignupResult,
} from "./signup-form";
import { TermsDialog } from "./TermsDialog";

type TermsState =
  | { kind: "loading" }
  | { kind: "ready"; terms: CurrentTermsResponse }
  | { kind: "unavailable" };

/** A refusal of the service, said at the top of the form, the answers kept. */
type FormMessage = "countryBlocked" | "unavailable" | null;

/** The outcomes the parent handles: a session opened, or no way forward from this screen. */
export type SignupExit = Extract<
  SignupResult,
  { kind: "signedUp" | "accountUnavailable" | "sessionLost" }
>;

export function SignupDetailsStep({
  door,
  email,
  draft,
  onDraftChange,
  acquisition,
  online,
  onChangeDoor,
  onExit,
}: {
  door: SignupDoor;
  email: string;
  draft: SignupDraft;
  onDraftChange: (draft: SignupDraft) => void;
  acquisition: () => AcquisitionInput | undefined;
  online: boolean;
  onChangeDoor: () => void;
  onExit: (exit: SignupExit) => void;
}) {
  const t = useTranslations("auth");
  const locale = useLocale();
  const base = useId();
  // The ids of the controls, by which the links of the summary focus them (stable: the summary names them).
  const ids: Record<SignupField, string> = {
    companyName: `${base}-company`,
    countryCode: `${base}-country`,
    declaredStatus: `${base}-status`,
    adultAttested: `${base}-adult`,
    termsAccepted: `${base}-terms`,
    marketingConsent: `${base}-consent`,
  };
  const country = useFieldIds(ids.countryCode);
  const heardFrom = useFieldIds(`${base}-heard-from`);
  const languageHelpId = `${base}-language-help`;
  const languageName = `${base}-language`;
  const messages = {
    adult: `${base}-adult-error`,
    terms: `${base}-terms-error`,
    consent: `${base}-consent-error`,
    service: `${base}-service`,
  };
  // The number of refused submissions: none yet, nothing is marked; each one brings the summary back to the focus.
  const [refusals, setRefusals] = useState(0);
  const [formMessage, setFormMessage] = useState<FormMessage>(null);
  const [termsOutdated, setTermsOutdated] = useState(false);
  const [busy, setBusy] = useState(false);
  const [terms, setTerms] = useState<TermsState>({ kind: "loading" });
  // Bumped to read the version in force again (retry, or terms_outdated).
  const [termsAttempt, setTermsAttempt] = useState(0);
  const [termsOpen, setTermsOpen] = useState(false);
  const countries = useMemo(() => getLocalizedCountryOptions(locale), [locale]);

  useEffect(() => {
    let active = true;
    void readCurrentTerms("terms_of_service", locale).then((result) => {
      if (active) {
        setTerms(
          result.kind === "ok"
            ? { kind: "ready", terms: result.data }
            : { kind: "unavailable" },
        );
      }
    });
    return () => {
      active = false;
    };
  }, [locale, termsAttempt]);

  function reloadTerms() {
    setTerms({ kind: "loading" });
    setTermsAttempt((count) => count + 1);
  }

  function update(changes: Partial<SignupDraft>) {
    onDraftChange({ ...draft, ...changes });
  }

  const issues = shownSignupIssues(door, draft, refusals > 0);

  function errorOf(field: SignupField): SignupFieldIssue | null {
    return issues.find((issue) => issue.field === field) ?? null;
  }

  function fieldMessage(issue: SignupFieldIssue): string {
    switch (issue.field) {
      case "companyName":
        return t(`signup.company.errors.${issue.error}`);
      case "countryCode":
        return t("signup.country.errors.required");
      case "declaredStatus":
        return t("signup.status.errors.required");
      case "adultAttested":
        return t("signup.adult.errors.required");
      case "termsAccepted":
        return t("signup.terms.errors.required");
      case "marketingConsent":
        return t("signup.consent.errors.required");
    }
  }

  function messageOf(field: SignupField): string | null {
    const issue = errorOf(field);
    return issue === null ? null : fieldMessage(issue);
  }

  function focusField(field: SignupField) {
    document.getElementById(ids[field])?.focus();
  }

  function openTerms(event: MouseEvent<HTMLAnchorElement>) {
    // Without script, the link opens the page of the terms; with it, the dialog keeps everything typed (RG111).
    event.preventDefault();
    setTermsOpen(true);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || !online) {
      return; // 05 RG110: a double submission has no effect; offline, the banner explains.
    }
    setFormMessage(null);
    if (shownSignupIssues(door, draft, true).length > 0) {
      // E11.5 §5: the summary appears (or comes back) and takes the focus; its title is read.
      setRefusals((count) => count + 1);
      return;
    }
    if (terms.kind !== "ready") {
      setFormMessage("unavailable");
      return;
    }
    const body = buildSignupBody(door, draft, {
      termsVersionId: terms.terms.id,
      consentWording: t(CONSENT_WORDING_KEYS[door]),
      displayLocale: locale,
      acquisition: acquisition(),
    });
    if (body === null) {
      setFormMessage("unavailable");
      return;
    }
    setBusy(true);
    try {
      const result = signupResultOf(await signUp(body));
      switch (result.kind) {
        case "countryBlocked":
          // 05 RG8: a neutral message, nothing created; the country stays editable.
          setFormMessage("countryBlocked");
          focusField("countryCode");
          return;
        case "termsOutdated":
          // 05 RG25: a newer version is in force; it must be read and accepted again.
          update({ termsAccepted: false });
          setTermsOutdated(true);
          reloadTerms();
          focusField("termsAccepted");
          return;
        case "unavailable":
          setFormMessage("unavailable");
          return;
        default:
          onExit(result);
      }
    } finally {
      setBusy(false);
    }
  }

  const companyError = messageOf("companyName");
  const countryError = messageOf("countryCode");
  const statusError = messageOf("declaredStatus");
  const adultError = messageOf("adultAttested");
  const consentError = messageOf("marketingConsent");
  const termsMessage =
    errorOf("termsAccepted") !== null
      ? t("signup.terms.errors.required")
      : termsOutdated
        ? t("signup.terms.errors.outdated")
        : null;

  return (
    <>
      <StepTitle
        step={3}
        context={
          <span className={VERIFIED_META_CLASSES}>
            <CircleCheckIcon
              aria-hidden="true"
              className={VERIFIED_META_ICON_CLASSES}
            />
            <span>{t("signup.verifiedMeta", { email })}</span>
          </span>
        }
        action={
          <ActionLink dense onClick={onChangeDoor}>
            {t("step1.roleChange")}
          </ActionLink>
        }
        lead={t("signup.requiredNote")}
      >
        {t(`signup.title.${door}`)}
      </StepTitle>
      <form noValidate onSubmit={submit} className={DETAILS_FORM_CLASSES}>
        <ErrorSummary
          key={refusals}
          // Not the DOM attribute: C20 focuses its box when it appears, which is only after a refused submission
          // (E11.5 §5, RUE-P E11-Q21), never at the first render of the page; each refusal remounts it (`key`).
          // eslint-disable-next-line jsx-a11y/no-autofocus
          autoFocus
          title={t("signup.summary.title", { count: issues.length })}
          items={issues.map((issue) => ({
            fieldId: ids[issue.field],
            label: t(
              `signup.summary.item.${SIGNUP_SUMMARY_ITEMS[issue.field]}`,
            ),
            reason: "",
          }))}
        />
        {formMessage === null ? null : (
          <div role="alert">
            <FieldMessage kind="error" id={messages.service}>
              {t(`signup.errors.${formMessage}`)}
            </FieldMessage>
          </div>
        )}

        <fieldset className={detailsGroupClasses(true)}>
          <legend className={DETAILS_LEGEND_CLASSES}>
            {t("signup.group.you")}
          </legend>
          {door === "advertiser" ? (
            <TextField
              id={ids.companyName}
              name="companyName"
              label={t("signup.company.label")}
              value={draft.companyName}
              onChange={(value) => update({ companyName: value })}
              maxLength={COMPANY_NAME_MAX_LENGTH}
              autoComplete="organization"
              aria-required="true"
              error={companyError}
            />
          ) : null}

          <Field
            ids={country}
            kind="single"
            label={t(`signup.country.label.${door}`)}
            help={t("signup.country.help")}
            error={countryError}
            width="md"
          >
            <select
              id={country.control}
              required
              autoComplete="country"
              value={draft.countryCode}
              aria-invalid={countryError !== null ? true : undefined}
              aria-describedby={
                [
                  country.help,
                  countryError !== null && country.error,
                  formMessage === "countryBlocked" && messages.service,
                ]
                  .filter(Boolean)
                  .join(" ") || undefined
              }
              onChange={(event) => update({ countryCode: event.target.value })}
              className={memberControlClasses(countryError !== null)}
            >
              <option value="">{t("signup.country.emptyOption")}</option>
              {countries.map((option) => (
                <option key={option.code} value={option.code}>
                  {option.name}
                </option>
              ))}
            </select>
          </Field>

          {/* C22 (E11.5-S08): a choice of two segments, each written in its own language. */}
          <fieldset
            className={SEGMENT_FIELDSET_CLASSES}
            aria-describedby={languageHelpId}
          >
            <legend className={LANGUAGE_LEGEND_CLASSES}>
              {t("signup.language.legend")}
            </legend>
            <p id={languageHelpId} className={LANGUAGE_HELP_CLASSES}>
              {t("signup.language.help")}
            </p>
            <span className={segmentedTrackClasses("radio")}>
              {routing.locales.map((option) => (
                <label
                  key={option}
                  lang={option}
                  className={segmentClasses(
                    "radio",
                    draft.preferredLanguage === option,
                  )}
                >
                  <input
                    type="radio"
                    name={languageName}
                    value={option}
                    checked={draft.preferredLanguage === option}
                    onChange={() => update({ preferredLanguage: option })}
                    className={SEGMENT_RADIO_CLASSES}
                  />
                  {t(`language.${option}`)}
                </label>
              ))}
            </span>
          </fieldset>

          {door === "creator" ? (
            <ChoiceGroup
              type="radio"
              id={ids.declaredStatus}
              name="declaredStatus"
              label={t("signup.status.legend")}
              value={draft.declaredStatus === "" ? null : draft.declaredStatus}
              onChange={(code) => {
                const status = DECLARED_STATUSES.find(
                  (option) => option === code,
                );
                update({ declaredStatus: status ?? "" });
              }}
              options={DECLARED_STATUSES.map((status) => ({
                code: status,
                label: t(`signup.status.${status}`),
              }))}
              aria-required="true"
              error={statusError}
            />
          ) : null}
        </fieldset>

        <fieldset className={detailsGroupClasses(false)}>
          <legend className={DETAILS_LEGEND_CLASSES}>
            {t("signup.group.commitments")}
          </legend>
          {door === "creator" ? (
            <div className={FIELD_CLASSES}>
              <label className={commitmentRowClasses(adultError !== null)}>
                <input
                  id={ids.adultAttested}
                  type="checkbox"
                  required
                  checked={draft.adultAttested}
                  aria-invalid={adultError !== null ? true : undefined}
                  aria-describedby={
                    adultError !== null ? messages.adult : undefined
                  }
                  onChange={(event) =>
                    update({ adultAttested: event.target.checked })
                  }
                  className={commitmentBoxClasses(adultError !== null)}
                />
                <span>
                  {t("signup.adult.label")}
                  <span className={COMMITMENT_HELP_CLASSES}>
                    {t("signup.adult.help")}
                  </span>
                </span>
              </label>
              {adultError === null ? null : (
                <FieldMessage kind="error" id={messages.adult}>
                  {adultError}
                </FieldMessage>
              )}
            </div>
          ) : null}

          <div className={FIELD_CLASSES}>
            <label className={commitmentRowClasses(termsMessage !== null)}>
              <input
                id={ids.termsAccepted}
                type="checkbox"
                required
                checked={draft.termsAccepted}
                aria-invalid={termsMessage !== null ? true : undefined}
                aria-describedby={
                  termsMessage !== null ? messages.terms : undefined
                }
                onChange={(event) =>
                  update({ termsAccepted: event.target.checked })
                }
                className={commitmentBoxClasses(termsMessage !== null)}
              />
              <span>
                {t("signup.terms.label")}
                {terms.kind === "ready" ? (
                  <>
                    {" "}
                    <a
                      href={legalDocumentPath("terms_of_service", locale)}
                      aria-haspopup="dialog"
                      onClick={openTerms}
                      className={SENTENCE_LINK_CLASSES}
                    >
                      {t("signup.terms.read")}
                    </a>
                  </>
                ) : null}
              </span>
            </label>
            {terms.kind === "loading" ? (
              <p role="status" className={HELP_CLASSES}>
                {t("signup.terms.loading")}
              </p>
            ) : terms.kind === "unavailable" ? (
              <div className="flex flex-col items-start gap-2">
                <FieldMessage kind="error">
                  {t("signup.terms.unavailable")}
                </FieldMessage>
                <button
                  type="button"
                  onClick={reloadTerms}
                  className={SECONDARY_BUTTON_CLASSES}
                >
                  {t("signup.terms.retry")}
                </button>
              </div>
            ) : null}
            {termsMessage === null ? null : (
              <FieldMessage kind="error" id={messages.terms}>
                {termsMessage}
              </FieldMessage>
            )}
          </div>

          <hr className={COMMITMENT_DIVIDER_CLASSES} />

          <div className={FIELD_CLASSES}>
            <label className={commitmentRowClasses(consentError !== null)}>
              <input
                id={ids.marketingConsent}
                type="checkbox"
                required
                checked={draft.marketingConsent}
                aria-invalid={consentError !== null ? true : undefined}
                aria-describedby={
                  consentError !== null ? messages.consent : undefined
                }
                onChange={(event) =>
                  update({ marketingConsent: event.target.checked })
                }
                className={commitmentBoxClasses(consentError !== null)}
              />
              {/* RG32: this exact text is the one sent as proof; nothing is added inside it. */}
              <span>{t(CONSENT_WORDING_KEYS[door])}</span>
            </label>
            {consentError === null ? null : (
              <FieldMessage kind="error" id={messages.consent}>
                {consentError}
              </FieldMessage>
            )}
          </div>
        </fieldset>

        <Field
          ids={heardFrom}
          kind="single"
          label={t("signup.heardFrom.label")}
          width="md"
          className={DETAILS_OPTIONAL_CLASSES}
        >
          <select
            id={heardFrom.control}
            value={draft.heardFrom}
            onChange={(event) => {
              const answer = HEARD_FROM_ANSWERS.find(
                (option) => option === event.target.value,
              );
              update({ heardFrom: answer ?? "" });
            }}
            className={memberControlClasses(false)}
          >
            <option value="">{t("signup.heardFrom.emptyOption")}</option>
            {HEARD_FROM_ANSWERS.map((answer) => (
              <option key={answer} value={answer}>
                {t(`signup.heardFrom.options.${answer}`)}
              </option>
            ))}
          </select>
        </Field>

        <Button
          type="submit"
          block
          busy={busy}
          busyLabel={t("signup.submitBusy")}
          aria-disabled={!online ? true : undefined}
        >
          {t("signup.submit")}
        </Button>
        <p className={DETAILS_NEXT_CLASSES}>{t("signup.next")}</p>
      </form>
      {terms.kind === "ready" ? (
        <TermsDialog
          terms={terms.terms}
          open={termsOpen}
          onClose={() => setTermsOpen(false)}
        />
      ) : null}
    </>
  );
}
