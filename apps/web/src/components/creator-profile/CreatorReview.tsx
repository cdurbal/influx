"use client";

// « Vérifier et publier » (E03.6; docs/mvp/17 §5.2; 07 RG4, RG5, RG8, RG89, RG90; jalons/ruf, commit 07, modele-ux.md
// §3), the body of the last screen of the wizard: what is missing after a click (C20, a link per missing field to its
// step, the verified account to « Mes vérifications »), the recap of every value entered (C42), whether the account is
// verified, the switch of the search (RG8) and « Publier mon profil », never disabled (RG4): the API alone says what is
// missing (RU-33). A salesperson reads before publishing; no delay is promised (D94). No amount, rate, net or price.
import type { CreatorProfileResponse } from "@influx/contracts/creator-profile";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useId, useState } from "react";
import { useAnnouncer } from "@/components/member/ui/Announcer";
import { Button } from "@/components/member/ui/Button";
import { ErrorSummary } from "@/components/member/ui/ErrorSummary";
import { Recap } from "@/components/member/ui/Recap";
import { ErrorNotice } from "@/components/ui/ErrorNotice";
import { CircleAlertIcon, CircleCheckIcon } from "@/components/ui/icons";
import type { AppLocale } from "@/i18n/routing";
import { memberPagePath, memberStepPath } from "@/lib/member-paths";
import { PrivateLegend, useAnswerItems } from "./CreatorRecapValue";
import { CreatorVisibility } from "./CreatorVisibility";
import {
  CREATOR_STEPS,
  missingOfStep,
  stepOfRequired,
  type CreatorStep,
} from "./creator-profile-steps";
import type { RequiredCode } from "./creator-profile-view";
import { accountVerifiedOf } from "./creator-publication-view";
import type { RecapAnswer } from "./creator-recap";
import type { CreatorPublicationState } from "./use-creator-publication";

/** Whether the account holds an active « Compte vérifié », and the way to « Mes vérifications » when it does not. */
function AccountTrustLine({ verified }: { verified: boolean }) {
  const t = useTranslations("creatorProfile");
  const locale = useLocale() as AppLocale;
  const Icon = verified ? CircleCheckIcon : CircleAlertIcon;
  return (
    <div className="flex flex-col gap-2" data-trust-verified={verified}>
      <p className="flex items-start gap-2 text-md text-text-primary">
        <Icon
          aria-hidden="true"
          className={
            verified
              ? "mt-1 size-(--size-icon-md) shrink-0 text-feedback-success-icon"
              : "mt-1 size-(--size-icon-md) shrink-0 text-feedback-warning-icon"
          }
        />
        {verified ? t("trust.verified") : t("trust.missing")}
      </p>
      {verified ? null : (
        <a
          href={memberPagePath("accountVerifications", locale)}
          className="inline-flex min-h-(--size-touch-target) items-center self-start text-md text-text-primary underline"
        >
          {t("trust.go")}
        </a>
      )}
    </div>
  );
}

export function CreatorReview({
  profile,
  answers,
  publication,
  onMissingLink,
}: {
  profile: CreatorProfileResponse;
  answers: Record<CreatorStep, RecapAnswer[]>;
  publication: CreatorPublicationState;
  /** A link of what is missing was followed: the screen focuses its control once the step is drawn. */
  onMissingLink: (code: RequiredCode) => void;
}) {
  const t = useTranslations("creatorProfile");
  const locale = useLocale() as AppLocale;
  const announce = useAnnouncer();
  const legendId = useId();
  const itemsOf = useAnswerItems(legendId);
  const missing = profile.missingRequired;
  const sending = publication.submit.kind === "submitting";
  // How many clicks on « Publier » this visit of the screen has made: the summary takes the focus after one.
  const [clicks, setClicks] = useState(0);
  const refused = publication.submit.kind === "missing" && missing.length > 0;
  const title = t("publish.missingTitle", { count: missing.length });
  useEffect(() => {
    if (refused && clicks > 0) {
      announce(`${title}.`);
    }
  }, [refused, clicks, title, announce]);

  return (
    <div data-publication={profile.status} className="flex flex-col gap-6">
      {refused ? (
        <ErrorSummary
          key={clicks}
          data-publish-missing=""
          // The one focus it takes: after a click on « Publier » was refused, never at the first render.
          // eslint-disable-next-line jsx-a11y/no-autofocus
          autoFocus={clicks > 0}
          title={title}
          items={missing.map((code) => {
            const step = stepOfRequired(code);
            const reveal = () => onMissingLink(code);
            return step === null
              ? {
                  fieldId: code,
                  label: t("publish.missingAccount"),
                  href: memberPagePath("accountVerifications", locale),
                }
              : {
                  fieldId: code,
                  label: t("publish.missingItem", {
                    step,
                    missing: t(`required.${code}`),
                  }),
                  href: memberStepPath("accountProfile", locale, step),
                  reveal,
                };
          })}
        />
      ) : null}
      <PrivateLegend id={legendId} />
      <Recap
        editLabel={t("recap.edit")}
        sections={CREATOR_STEPS.map((step) => ({
          id: `step-${step}`,
          title: t("recap.sectionTitle", {
            step,
            title: t(`wizard.steps.${step}.title`),
          }),
          editHref: memberStepPath("accountProfile", locale, step),
          items: itemsOf(answers[step]),
          missing: missingOfStep(step, missing).map((code) =>
            t("recap.toComplete", { missing: t(`required.${code}`) }),
          ),
        }))}
      />
      <div data-section="trust" className="flex flex-col gap-4">
        <AccountTrustLine verified={accountVerifiedOf(missing)} />
        <CreatorVisibility
          isSearchable={profile.isSearchable}
          publication={publication}
          disabled={false}
        />
      </div>
      {publication.submit.kind === "failed" ? (
        <ErrorNotice>{t("publish.failed")}</ErrorNotice>
      ) : null}
      <Button
        className="self-start"
        aria-disabled={sending || undefined}
        onClick={() => {
          if (!sending) {
            setClicks((count) => count + 1);
            publication.publish();
          }
        }}
      >
        {t("publish.action")}
      </Button>
    </div>
  );
}
