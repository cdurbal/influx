"use client";

// The recap before the application leaves (docs/mvp/11 RG47, RG51, RG53, RG63; 17 §5.6, C7; D45, D48, D78; jalons/l4b
// line 06; maquette mise-en-relation.js, validated in F): « Rien n'est encore envoyé », what the creator wrote and
// chose, the remuneration as « Précisée par votre commercial, commission incluse » and never an amount, a rate or a net
// (CA28, D48, D78), the reminder that INFLUXX reviews it before the brand reads it, a contact detail found in a text
// told without blocking (RG51), and what the application will weigh on the counter (RG63). « Envoyer ma candidature »
// is the one `POST`; « Modifier » leads back to the form, nothing lost.
import { useTranslations } from "next-intl";
import { useEffect, useRef } from "react";
import { Button } from "@/components/member/ui/Button";
import { Notice } from "@/components/member/ui/Notice";
import { PropertyList } from "@/components/member/ui/PropertyList";
import { formatLabelOf, formatsOfKeys } from "./application-view";
import {
  ACTION_NOTE_CLASSES,
  APPLICATION_ACTIONS_CLASSES,
  APPLICATION_MAIN_CLASSES,
  SENT_TITLE_CLASSES,
} from "./introductions-classes";
import { FormAnswer } from "./ApplicationForm";
import type { Application } from "./use-application";
import type { ApplicationTexts } from "./use-application-words";

export function ApplicationSummary({
  app,
  words,
  campaignTitle,
  brandName,
}: {
  app: Application;
  words: ApplicationTexts;
  campaignTitle: string;
  brandName: string;
}) {
  const t = useTranslations("introductions.application.recap");
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    title.current?.focus();
  }, []);
  const { form, status, draft } = app;
  const common =
    app.eligibility.phase === "ready"
      ? app.eligibility.value.commonFormats
      : [];
  const formats = formatsOfKeys(form.formats, common).map((format) =>
    formatLabelOf(format, words),
  );
  const concept = form.concept.trim();
  const sending = status.kind === "sending";
  const signal = draft.signals.pitch || draft.signals.concept;

  return (
    <div className={APPLICATION_MAIN_CLASSES} data-application-recap="">
      <div>
        <h2
          ref={title}
          tabIndex={-1}
          className={SENT_TITLE_CLASSES}
          data-application-recap-title=""
        >
          {t("title")}
        </h2>
        <p className={ACTION_NOTE_CLASSES}>{t("lead")}</p>
      </div>
      <PropertyList
        size="md"
        items={[
          {
            label: t("campaign"),
            value: t("campaignValue", {
              title: campaignTitle,
              brand: brandName,
            }),
          },
          { label: t("formats"), value: words.list(formats) },
          { label: t("pitch"), value: form.pitch.trim() },
          {
            label: t("concept"),
            value: concept === "" ? t("conceptEmpty") : concept,
            empty: concept === "",
          },
          ...(app.giftRequired
            ? [{ label: t("gift"), value: t("giftValue") }]
            : []),
          { label: t("availability"), value: t("availabilityValue") },
          { label: t("remuneration"), value: t("remunerationValue") },
        ]}
        data-application-recap-list=""
      />
      <Notice tone="info" announce={false}>
        <span data-application-recap-validation="">{t("validation")}</span>
      </Notice>
      {signal ? (
        <Notice tone="warning" announce={false}>
          <span data-application-recap-signal="">{t("contact")}</span>
        </Notice>
      ) : null}
      <FormAnswer status={status} />
      <div className={APPLICATION_ACTIONS_CLASSES}>
        <Button
          busy={sending}
          busyLabel={t("sending")}
          onClick={() => void app.send()}
          data-application-send=""
        >
          {t("send")}
        </Button>
        <Button
          variant="secondary"
          aria-disabled={sending ? true : undefined}
          onClick={sending ? undefined : app.edit}
          data-application-edit=""
        >
          {t("edit")}
        </Button>
      </div>
    </div>
  );
}
