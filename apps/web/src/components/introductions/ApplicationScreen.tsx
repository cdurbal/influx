"use client";

// The creator's application page, C7 (docs/mvp/09 RG8; 11 RG45 to RG53, RG63, RG65; 13 RG67, RG70; 17 §5.6; D45, D48,
// D78; jalons/l4b line 06; maquette mise-en-relation.js, validated in F): « Candidater · {campagne} », the brand and the
// review by an INFLUXX sales agent in its lead; the form, then the recap, then the success, on this one page (the page of
// the application itself is line 07, EC-L4B-06-3); beside them, from 1 024 px, the counter of the active applications and
// the notice that the brand reads nothing before INFLUXX approves. A campaign that is no longer open says so, a paused or
// closed one read by its applicant says so without a form (RG8), a condition not met says which, with its gesture. No
// amount anywhere (D48, D78). The state is use-application.ts; nothing is decided here.
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useId, useRef, type ReactNode } from "react";
import {
  BACK_ICON_CLASSES,
  BACK_LINK_CLASSES,
} from "@/components/account/account-classes";
import { useOnline } from "@/components/auth/use-online";
import { CAMPAIGN_PAGE_CLASSES } from "@/components/campaign/campaign-classes";
import { useMember } from "@/components/member/member-context";
import { useAnnouncer } from "@/components/member/ui/Announcer";
import { Button } from "@/components/member/ui/Button";
import { EmptyState } from "@/components/member/ui/EmptyState";
import { InfoTip } from "@/components/member/ui/InfoTip";
import { Notice } from "@/components/member/ui/Notice";
import { PageBackContext, PageHeader } from "@/components/member/ui/PageHeader";
import { Skeleton } from "@/components/member/ui/Skeleton";
import { buttonClasses } from "@/components/member/ui/button-classes";
import { ChevronLeftIcon, InfoIcon } from "@/components/ui/icons";
import { Link, useRouter } from "@/i18n/navigation";
import type { AppLocale } from "@/i18n/routing";
import {
  CAMPAIGN_PAGE,
  CAMPAIGNS_PAGE,
  memberPageHref,
  memberPagePath,
} from "@/lib/member-paths";
import {
  activeCounterOf,
  blockersOf,
  campaignFormatsOf,
  periodOf,
} from "./application-view";
import { ApplicationForm } from "./ApplicationForm";
import { ApplicationSummary } from "./ApplicationSummary";
import { ApplyBlockers } from "./ApplyBlockers";
import {
  ACTION_NOTE_CLASSES,
  ACTION_TIP_ICON_CLASSES,
  APPLICATION_ACTIONS_CLASSES,
  APPLICATION_ASIDE_CLASSES,
  APPLICATION_LAYOUT_CLASSES,
  APPLICATION_MAIN_CLASSES,
  SENT_TITLE_CLASSES,
} from "./introductions-classes";
import {
  useApplication,
  type Application,
  type ApplicationSent,
} from "./use-application";
import { useApplicationWords } from "./use-application-words";

export function ApplicationScreen({ id }: { id: string }) {
  const t = useTranslations("introductions.application");
  const tCampaign = useTranslations("campaign");
  const tAccount = useTranslations("account");
  const locale = useLocale() as AppLocale;
  const online = useOnline();
  const router = useRouter();
  const { me, signedOut } = useMember();
  const words = useApplicationWords();
  const app = useApplication({
    campaignId: id,
    termsLocale: me.preferredLanguage,
    onSignedOut: () => signedOut(null),
  });
  const titleRef = useRef<HTMLHeadingElement>(null);
  const recordHref = memberPageHref(CAMPAIGN_PAGE, locale, id);
  const record = app.record.record;

  const back = (
    <Link href={recordHref} className={BACK_LINK_CLASSES}>
      <span className="sr-only">{t("page.backPrefix")} </span>
      <ChevronLeftIcon aria-hidden="true" className={BACK_ICON_CLASSES} />
      {t("page.back")}
    </Link>
  );
  const toCampaign = (
    <Link
      href={recordHref}
      className={buttonClasses("secondary")}
      data-application-to-campaign=""
    >
      {t("page.toCampaign")}
    </Link>
  );

  let title: string = t("apply");
  let lead: ReactNode;
  let body: ReactNode;
  if (app.record.phase === "gone") {
    title = tCampaign("record.gone.title");
    body = (
      <EmptyState
        kind="closed"
        title={tCampaign("record.gone.text")}
        action={
          <Link
            href={memberPageHref(CAMPAIGNS_PAGE, locale)}
            className={buttonClasses("secondary")}
          >
            {tCampaign("record.gone.link")}
          </Link>
        }
      />
    );
  } else if (app.record.phase === "failed") {
    body = (
      <EmptyState
        kind="error"
        title={t("page.failed")}
        action={
          <Button variant="secondary" onClick={app.record.reload}>
            {t("retry")}
          </Button>
        }
      />
    );
  } else if (app.record.phase === "loading" || record === null) {
    body = <Skeleton shape="line" count={4} label={t("page.loading")} />;
  } else {
    const campaignTitle = record.campaign.title ?? t("page.untitled");
    const brandName = record.brand.companyName;
    title = t("page.title", { campaign: campaignTitle });
    lead = t("page.lead", { brand: brandName });
    body = (
      <ApplicationBody
        app={app}
        words={words}
        campaignTitle={campaignTitle}
        brandName={brandName}
        toCampaign={toCampaign}
        profileHref={memberPagePath("accountProfilePreview", locale)}
        onLeave={() => router.push(recordHref)}
      />
    );
  }

  return (
    <PageBackContext value={back}>
      <div className={CAMPAIGN_PAGE_CLASSES} data-application-page="">
        {online ? null : <Notice tone="warning">{tAccount("offline")}</Notice>}
        <PageHeader title={title} titleRef={titleRef} lead={lead} />
        {body}
      </div>
    </PageBackContext>
  );
}

function ApplicationBody({
  app,
  words,
  campaignTitle,
  brandName,
  toCampaign,
  profileHref,
  onLeave,
}: {
  app: Application;
  words: ReturnType<typeof useApplicationWords>;
  campaignTitle: string;
  brandName: string;
  toCampaign: ReactNode;
  profileHref: string;
  onLeave: () => void;
}) {
  const t = useTranslations("introductions.application");
  const blockersId = useId();
  const record = app.record.record;
  if (record === null) {
    return null;
  }
  if (app.step === "sent" && app.sent !== null) {
    return <ApplicationSentView sent={app.sent} />;
  }
  if (record.applicationsClosed === true) {
    const state = record.paused === true ? "paused" : "closed";
    return (
      <div className={APPLICATION_MAIN_CLASSES}>
        <Notice tone="info" announce={false}>
          <span data-apply-state={state}>{t(state)}</span>
        </Notice>
        <div>{toCampaign}</div>
      </div>
    );
  }
  if (app.eligibility.phase === "failed") {
    return (
      <EmptyState
        kind="error"
        title={t("failed")}
        action={
          <Button variant="secondary" onClick={app.reload}>
            {t("retry")}
          </Button>
        }
      />
    );
  }
  if (app.eligibility.phase === "loading" || !app.formReady) {
    return <Skeleton shape="line" count={4} label={t("page.loading")} />;
  }
  const eligibility = app.eligibility.value;
  const counter = activeCounterOf(eligibility.counters);
  const blockers = blockersOf(eligibility);
  if (blockers.length > 0) {
    return (
      <div className={APPLICATION_MAIN_CLASSES} data-application-blocked="">
        <p className="text-md">{t("page.blocked")}</p>
        <ApplyBlockers
          id={blockersId}
          blockers={blockers}
          campaignFormats={campaignFormatsOf(record.campaign.deliverables)}
          words={words}
        />
        <div>{toCampaign}</div>
      </div>
    );
  }

  const aside = (
    <aside className={APPLICATION_ASIDE_CLASSES} data-application-aside="">
      {counter === null ? null : (
        <p className={ACTION_NOTE_CLASSES} data-apply-counter="">
          {app.step === "recap"
            ? t("recap.counter", { cap: counter.cap, next: counter.used + 1 })
            : t("counter", { used: counter.used, cap: counter.cap })}
        </p>
      )}
      <Notice tone="info" announce={false}>
        {t("submit.notice")}
      </Notice>
    </aside>
  );
  return (
    <div className={APPLICATION_LAYOUT_CLASSES}>
      {app.step === "recap" ? (
        <ApplicationSummary
          app={app}
          words={words}
          campaignTitle={campaignTitle}
          brandName={brandName}
        />
      ) : (
        <ApplicationForm
          app={app}
          words={words}
          period={periodOf(record.campaign, words.civilDate)}
          activeCap={counter === null ? null : counter.cap}
          profileHref={profileHref}
          onLeave={onLeave}
        />
      )}
      {aside}
    </div>
  );
}

/** The success (17 §5.6): `application.status.sent`, the provisional reference; its title takes the focus. */
function ApplicationSentView({ sent }: { sent: ApplicationSent }) {
  const t = useTranslations("introductions.application");
  const locale = useLocale() as AppLocale;
  const announce = useAnnouncer();
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    title.current?.focus();
    announce(t("sent.announce", { reference: sent.reference }));
  }, [announce, sent.reference, t]);
  return (
    <div className={APPLICATION_MAIN_CLASSES} data-application-sent="">
      <h2 ref={title} tabIndex={-1} className={SENT_TITLE_CLASSES}>
        {t("sent.title")}
      </h2>
      <Notice tone="success" announce={false}>
        <span data-application-status="sent">
          {sent.counter === null
            ? t("status.sentUncounted")
            : t("status.sent", {
                used: sent.counter.used,
                cap: sent.counter.cap,
              })}
        </span>{" "}
        <span data-application-reference={sent.reference}>
          {t("sent.reference", { reference: sent.reference })}
        </span>{" "}
        <InfoTip tip={[t("sent.referenceTip")]}>
          <InfoIcon aria-hidden="true" className={ACTION_TIP_ICON_CLASSES} />
          <span className="sr-only">{t("form.detail")}</span>
        </InfoTip>
      </Notice>
      {sent.signal ? (
        <Notice tone="warning" announce={false}>
          <span data-application-signal="">{t("sent.signal")}</span>
        </Notice>
      ) : null}
      <div className={APPLICATION_ACTIONS_CLASSES}>
        <Link
          href={memberPageHref("creatorApplications", locale)}
          className={buttonClasses("primary")}
          data-application-to-applications=""
        >
          {t("sent.toApplications")}
        </Link>
        <Link
          href={memberPageHref(CAMPAIGNS_PAGE, locale)}
          className={buttonClasses("secondary")}
          data-application-back=""
        >
          {t("sent.back")}
        </Link>
      </div>
    </div>
  );
}
