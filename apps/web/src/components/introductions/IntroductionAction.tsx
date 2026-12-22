"use client";

// The block « Mise en relation » of the anonymous profile (docs/mvp/10 RG52 to RG55; 17 §4.4, §4.5; D45, D46, D48,
// D78; jalons/l4b line 05; maquette mise-en-relation.js M5, validated in F): « Demander une mise en relation » and
// its variants, as the API serves the state of the pair and the P5 counter (line 04): available, the brand's profile
// not yet published, already requested (the day), the cap of active requests reached, the introduction open. Never a
// button whose next step does not exist yet (RG55): the list « Demandes » and the conversation come with their own
// lines. No amount (D48, D78), no rule: the variant is read (introductions-view.ts).
import { useLocale, useTranslations } from "next-intl";
import { useId } from "react";
import { TEXT_LINK_CLASSES } from "@/components/auth/auth-classes";
import { Button } from "@/components/member/ui/Button";
import { InfoTip } from "@/components/member/ui/InfoTip";
import { Notice } from "@/components/member/ui/Notice";
import { Skeleton } from "@/components/member/ui/Skeleton";
import { StatusBadge } from "@/components/member/ui/StatusBadge";
import { CARD_TITLE } from "@/components/member/ui/heading-classes";
import { cn } from "@/components/ui/class-names";
import { HandshakeIcon, InfoIcon } from "@/components/ui/icons";
import { Link } from "@/i18n/navigation";
import { memberPageHref } from "@/lib/member-paths";
import {
  ACTION_BLOCK_CLASSES,
  ACTION_NOTE_CLASSES,
  ACTION_NOTE_ROW_CLASSES,
  ACTION_TIP_ICON_CLASSES,
} from "./introductions-classes";
import { dayTextOf } from "./introductions-view";
import type { IntroductionRequest } from "./use-introduction-request";

export function IntroductionAction({
  request,
  className,
}: {
  request: IntroductionRequest;
  className?: string;
}) {
  const t = useTranslations("introductions");
  const titleId = useId();
  return (
    <section
      aria-labelledby={titleId}
      data-introduction-action={request.action.kind}
      className={cn(ACTION_BLOCK_CLASSES, className)}
    >
      <h2 id={titleId} className={CARD_TITLE}>
        {t("action.title")}
      </h2>
      <ActionState request={request} />
    </section>
  );
}

function ActionState({ request }: { request: IntroductionRequest }) {
  const t = useTranslations("introductions");
  const locale = useLocale();
  const whyId = useId();
  const { action } = request;
  // the button of a variant that cannot request: unavailable, told by the sentence under it
  const held = (variant: "primary" | "secondary") => (
    <Button
      variant={variant}
      block
      aria-disabled
      aria-describedby={whyId}
      data-request-introduction=""
    >
      {t("action.request")}
    </Button>
  );
  switch (action.kind) {
    case "loading":
      return <Skeleton shape="line" count={2} label={t("action.loading")} />;
    case "failed":
      return (
        <Notice
          tone="warning"
          action={
            <Button variant="secondary" size="sm" onClick={request.reload}>
              {t("action.retry")}
            </Button>
          }
        >
          <span data-state="failed">{t("action.failed")}</span>
        </Notice>
      );
    case "available":
      return (
        <>
          <Button
            block
            size="lg"
            onClick={request.openPanel}
            data-request-introduction=""
          >
            {t("action.request")}
          </Button>
          <p className={ACTION_NOTE_ROW_CLASSES}>
            <span>{t("action.available")}</span>
            <InfoTip tip={[t("action.availableTip")]}>
              <InfoIcon
                aria-hidden="true"
                className={ACTION_TIP_ICON_CLASSES}
              />
              <span className="sr-only">{t("action.detail")}</span>
            </InfoTip>
          </p>
        </>
      );
    case "unpublished":
      return (
        <>
          {held("primary")}
          <Notice tone="warning" announce={false} id={whyId}>
            {t("action.unpublished")}{" "}
            <Link
              href={memberPageHref("accountProfile", locale)}
              className={TEXT_LINK_CLASSES}
            >
              {t("action.unpublishedAction")}
            </Link>
          </Notice>
        </>
      );
    case "requested":
      return (
        <>
          {held("secondary")}
          <Notice tone="info" announce={false} id={whyId}>
            {t("action.requested", { date: dayTextOf(action.sentAt, locale) })}
          </Notice>
        </>
      );
    case "capped":
      return (
        <>
          {held("primary")}
          <Notice tone="warning" announce={false} id={whyId}>
            {t("action.capped", { cap: action.cap })}
          </Notice>
        </>
      );
    case "open":
      return (
        <>
          <StatusBadge tone="success" icon={HandshakeIcon}>
            {t("action.open")}
          </StatusBadge>
          <p className={ACTION_NOTE_CLASSES}>{t("action.openNote")}</p>
        </>
      );
  }
}
