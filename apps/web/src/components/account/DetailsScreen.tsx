"use client";

// "Mes informations" (docs/mvp/17 §6.1; 05 RG15, RG22, RG58; RUE-A §2; E20a E20.2): the fields of the account,
// saved by themselves after a pause, one call for a burst of changes (use-details-save.ts), then the address, which
// is a journey of its own (EmailChange). The country, the language and — for a creator — the declared status are
// the form; the trading name of a brand is read here and changed in its profile (E20-Q1), and a brand sends no
// status (E20-Q2, RG22). Each change feeds the CRM (lead.updated): the screen does not say it in jargon, it links to
// the privacy policy.
import { useLocale, useTranslations } from "next-intl";
import { useId, useMemo } from "react";
import { ActionLink } from "@/components/member/ui/ActionLink";
import { ChoiceGroup } from "@/components/member/ui/ChoiceGroup";
import { Field, FieldGrid } from "@/components/member/ui/Field";
import { memberControlClasses } from "@/components/member/ui/field-classes";
import { describedByOf, useFieldIds } from "@/components/member/ui/field-ids";
import { PageHeader } from "@/components/member/ui/PageHeader";
import { SaveStatus } from "@/components/member/ui/SaveStatus";
import { Section } from "@/components/member/ui/Section";
import {
  SEGMENT_FIELDSET_CLASSES,
  SEGMENT_RADIO_CLASSES,
  segmentClasses,
  segmentedTrackClasses,
} from "@/components/member/ui/segmented-control-classes";
import { getLocalizedCountryOptions } from "@/content/country-codes";
import { Link } from "@/i18n/navigation";
import { LEGAL_DOCUMENT_SLUGS } from "@/lib/legal-documents";
import { memberPagePath } from "@/lib/member-paths";
import {
  ACCOUNT_LEGEND_CLASSES,
  ACCOUNT_SECTION_CLASSES,
  INLINE_LINK_CLASSES,
  PENDING_NAME_CLASSES,
  STACK_CLASSES,
} from "./account-classes";
import { formatTime } from "./account-view";
import type { AccountContext } from "./AccountShell";
import { EmailChange } from "./EmailChange";
import { useDetailsSave } from "./use-details-save";

const LANGUAGES = ["fr", "en"] as const;
const STATUSES = ["individual", "business"] as const;

export function DetailsScreen({
  me,
  online,
  refresh,
  notices,
}: AccountContext) {
  const t = useTranslations("account.details");
  const tAccount = useTranslations("account");
  const locale = useLocale();
  const languageName = useId();
  const companyIds = useFieldIds();
  const countryIds = useFieldIds();
  const countries = useMemo(() => getLocalizedCountryOptions(locale), [locale]);
  const { draft, status, countryRefused, change, flush, retry } =
    useDetailsSave({
      me,
      online,
      refresh,
      recoveredMessage: t("autosave.recovered"),
    });

  const privacyHref = `/${LEGAL_DOCUMENT_SLUGS.privacy_policy[locale]}`;
  const countryError = countryRefused ? t("messages.countryUnavailable") : null;

  return (
    <>
      <PageHeader
        titleSize="section"
        title={t("title")}
        actions={
          <SaveStatus
            state={status.state}
            savedAt={
              status.savedAt === null
                ? undefined
                : formatTime(status.savedAt, locale)
            }
            idleText={t("autosave.idle")}
            savingText={t("saving")}
            savedText={(time) => t("autosave.saved", { time })}
            failedText={t("autosave.failed")}
            retryLabel={tAccount("retry")}
            onRetry={retry}
          />
        }
        lead={
          <>
            {t("lead")}{" "}
            <Link href={privacyHref} className={INLINE_LINK_CLASSES}>
              {t("privacy")}
            </Link>
          </>
        }
      />
      {notices}
      <Section
        variant="account"
        title={t("group.account")}
        className={ACCOUNT_SECTION_CLASSES}
      >
        {me.role === "advertiser" ? (
          <div className={STACK_CLASSES}>
            <Field
              ids={companyIds}
              kind="single"
              label={t("company.label")}
              help={t("company.help")}
            >
              <input
                id={companyIds.control}
                type="text"
                readOnly
                autoComplete="organization"
                value={me.companyName ?? ""}
                aria-describedby={describedByOf(companyIds.help)}
                className={memberControlClasses(false)}
              />
            </Field>
            {me.companyNamePending === undefined ? null : (
              <p className={PENDING_NAME_CLASSES}>
                {t("company.pending", { name: me.companyNamePending })}
              </p>
            )}
            <ActionLink
              variant="go"
              dense
              href={memberPagePath("accountProfile", locale)}
              className="self-start"
            >
              {t("company.edit")}
            </ActionLink>
          </div>
        ) : null}
        <FieldGrid columns={2}>
          <Field
            ids={countryIds}
            kind="single"
            label={t("country.label")}
            help={t("country.help")}
            error={countryError}
          >
            <select
              id={countryIds.control}
              autoComplete="country"
              value={draft.countryCode}
              aria-invalid={countryError === null ? undefined : true}
              aria-describedby={describedByOf(
                countryIds.help,
                countryError !== null && countryIds.error,
              )}
              onChange={(event) => change("countryCode", event.target.value)}
              onBlur={flush}
              className={memberControlClasses(countryError !== null)}
            >
              {countries.map((country) => (
                <option key={country.code} value={country.code}>
                  {country.name}
                </option>
              ))}
            </select>
          </Field>
          {/* C22 (E20.2-S08): a choice of two segments, each written in its own language. */}
          <fieldset className={SEGMENT_FIELDSET_CLASSES}>
            <legend className={ACCOUNT_LEGEND_CLASSES}>
              {t("language.label")}
            </legend>
            <span className={segmentedTrackClasses("radio")}>
              {LANGUAGES.map((language) => (
                <label
                  key={language}
                  lang={language}
                  className={segmentClasses(
                    "radio",
                    draft.preferredLanguage === language,
                  )}
                >
                  <input
                    type="radio"
                    name={languageName}
                    value={language}
                    checked={draft.preferredLanguage === language}
                    onChange={() => change("preferredLanguage", language)}
                    className={SEGMENT_RADIO_CLASSES}
                  />
                  {t(`language.${language}`)}
                </label>
              ))}
            </span>
          </fieldset>
        </FieldGrid>
        {me.role === "creator" ? (
          <ChoiceGroup
            type="radio"
            name="declaredStatus"
            label={t("status.legend")}
            value={draft.declaredStatus}
            onChange={(code) =>
              change(
                "declaredStatus",
                STATUSES.find((status) => status === code) ?? "individual",
              )
            }
            options={STATUSES.map((value) => ({
              code: value,
              label: t(`status.${value}`),
            }))}
          />
        ) : null}
      </Section>
      <EmailChange me={me} online={online} onCompleted={refresh} />
    </>
  );
}
