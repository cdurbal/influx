"use client";

// « Invitations », the page of the introductions a member is invited to answer (docs/mvp/13 RG66, RG73, RG100; 17 §5.8,
// §7.2; 03 C(18); D45, D46, D48, D74, D78; archives/jalons/l4d line 08): for a brand a page of « Mises en relation », for a
// creator « Mes relations ». One card per invitation, one action, « Examiner », to the acceptance screen of line 07.
// The card names the other party as the API serves it (a brand reads the alias, a creator the brand's name), never an
// e-mail, a phone, an amount, nor a word about what the other party did (RG73). The state is use-invitations.ts;
// nothing is decided here.
import { useLocale, useTranslations } from "next-intl";
import { TEXT_LINK_CLASSES } from "@/components/auth/auth-classes";
import { useMember } from "@/components/member/member-context";
import { ActionLink } from "@/components/member/ui/ActionLink";
import { Button } from "@/components/member/ui/Button";
import { Card } from "@/components/member/ui/Card";
import { EmptyState } from "@/components/member/ui/EmptyState";
import { PageFrame } from "@/components/member/ui/PageFrame";
import { PageHeader } from "@/components/member/ui/PageHeader";
import { Skeleton } from "@/components/member/ui/Skeleton";
import { StatusBadge } from "@/components/member/ui/StatusBadge";
import { buttonClasses } from "@/components/member/ui/button-classes";
import { CARD_TITLE } from "@/components/member/ui/heading-classes";
import { BACK_ICON_CLASSES } from "@/components/account/account-classes";
import { ChevronLeftIcon, InboxIcon } from "@/components/ui/icons";
import { Link } from "@/i18n/navigation";
import type { AppLocale } from "@/i18n/routing";
import {
  CAMPAIGN_PAGE,
  CAMPAIGNS_PAGE,
  memberPageHref,
  memberPagePath,
} from "@/lib/member-paths";
import {
  APPLICATION_ACTIONS_ROW_CLASSES,
  APPLICATION_CARD_CLASSES,
  APPLICATION_CARD_HEAD_CLASSES,
  APPLICATION_CARD_SUBJECT_CLASSES,
  APPLICATION_META_CLASSES,
  APPLICATION_STATE_TEXT_CLASSES,
  APPLICATIONS_LIST_CLASSES,
  REQUESTS_BACK_LINK_CLASSES,
} from "./introductions-classes";
import type { InvitationRow } from "./invitations-view";
import { useInvitations } from "./use-invitations";

export function InvitationsScreen() {
  const t = useTranslations("introductions.invitations");
  const locale = useLocale() as AppLocale;
  const { me } = useMember();
  const memory = useInvitations();
  const isBrand = me.role === "advertiser";

  // A brand reaches the page from its page-menu; a creator's « Mes relations » is the page itself.
  const back = isBrand ? (
    <Link
      href={memberPageHref("advertiserRelations", locale)}
      className={REQUESTS_BACK_LINK_CLASSES}
    >
      <span className="sr-only">{t("backPrefix")} </span>
      <ChevronLeftIcon aria-hidden="true" className={BACK_ICON_CLASSES} />
      {t("back")}
    </Link>
  ) : undefined;

  return (
    <PageFrame variant="narrow" data-invitations="">
      <PageHeader
        title={t(isBrand ? "title" : "titleCreator")}
        above={back}
        lead={t("lead")}
      />
      <Body memory={memory} isBrand={isBrand} />
    </PageFrame>
  );
}

function Body({
  memory,
  isBrand,
}: {
  memory: ReturnType<typeof useInvitations>;
  isBrand: boolean;
}) {
  const t = useTranslations("introductions.invitations");
  const locale = useLocale() as AppLocale;
  const { load } = memory;
  if (load.phase === "loading") {
    return <Skeleton shape="row" count={3} label={t("loading")} />;
  }
  if (load.phase === "failed") {
    return (
      <EmptyState
        kind="error"
        title={t("failed")}
        action={
          <Button variant="secondary" onClick={() => void memory.reload()}>
            {t("retry")}
          </Button>
        }
      />
    );
  }
  if (load.value.length === 0) {
    return (
      <EmptyState
        kind="empty"
        title={t("empty.title")}
        body={t(isBrand ? "empty.bodyBrand" : "empty.bodyCreator")}
        action={
          <ActionLink
            variant="go"
            href={memberPagePath(
              isBrand ? "advertiserCreators" : CAMPAIGNS_PAGE,
              locale,
            )}
          >
            {t(isBrand ? "empty.actionBrand" : "empty.actionCreator")}
          </ActionLink>
        }
      />
    );
  }
  return (
    <ul
      aria-label={t("listLabel")}
      className={APPLICATIONS_LIST_CLASSES}
      data-invitations-list=""
    >
      {load.value.map((row) => (
        <InvitationCard key={row.id} row={row} />
      ))}
    </ul>
  );
}

/** One invitation: the other party and the campaign, the sentence of RG66, and the one action. */
function InvitationCard({ row }: { row: InvitationRow }) {
  const t = useTranslations("introductions.invitations");
  const tBanner = useTranslations("introductions.acceptance.banner");
  const locale = useLocale() as AppLocale;
  const subject =
    row.other === null
      ? t(row.side === "advertiser" ? "creatorErased" : "brandErased")
      : row.side === "advertiser"
        ? t("creator", { alias: row.other })
        : row.other;
  return (
    <Card
      as="li"
      className={APPLICATION_CARD_CLASSES}
      data-invitation-id={row.id}
      data-invitation-banner={row.banner}
    >
      <div className={APPLICATION_CARD_HEAD_CLASSES}>
        <div className={APPLICATION_CARD_SUBJECT_CLASSES}>
          <h3 className={CARD_TITLE}>{subject}</h3>
          <p className={APPLICATION_META_CLASSES}>
            {row.campaignId === null ? (
              t("noCampaign")
            ) : (
              <Link
                href={memberPageHref(CAMPAIGN_PAGE, locale, row.campaignId)}
                className={TEXT_LINK_CLASSES}
              >
                {row.campaignTitle ?? t("untitled")}
              </Link>
            )}
          </p>
        </div>
        <StatusBadge tone="info" icon={InboxIcon} data-invitation-badge="">
          {t("badge")}
        </StatusBadge>
      </div>
      <p className={APPLICATION_STATE_TEXT_CLASSES} data-invitation-text="">
        {tBanner(row.banner)}
      </p>
      <div className={APPLICATION_ACTIONS_ROW_CLASSES}>
        <Link
          href={memberPageHref("introductionInvitation", locale, row.id)}
          aria-label={t("examineLabel", { subject })}
          className={buttonClasses("primary")}
          data-invitation-examine=""
        >
          {t("examine")}
        </Link>
      </div>
    </Card>
  );
}
