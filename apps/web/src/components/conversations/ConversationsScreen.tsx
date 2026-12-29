"use client";

// « Conversations », the page of the conversations of a member (docs/mvp/12 RG28, RG118, RG135; 17 §2.1, §4.7; 20 §7;
// 03 C(18); D45 to D48, D74, D78; archives/jalons/l4f line 05): for a brand the third page of « Mises en relation », for a creator
// the second one of « Mes relations ». One row per conversation: its reference, its campaign, the other party revealed,
// its state, the unread messages of each space the member sees in digits, its last activity; the link opens the space
// that has news. The order, the numbers and the states are the API's (state in use-conversations.ts, words in
// conversations-view.ts); nothing is sorted, counted or decided here.
import { useLocale, useTranslations } from "next-intl";
import { BACK_ICON_CLASSES } from "@/components/account/account-classes";
import { useMember } from "@/components/member/member-context";
import { ActionLink } from "@/components/member/ui/ActionLink";
import { Button } from "@/components/member/ui/Button";
import { Card } from "@/components/member/ui/Card";
import { EmptyState } from "@/components/member/ui/EmptyState";
import { Notice } from "@/components/member/ui/Notice";
import { PageFrame } from "@/components/member/ui/PageFrame";
import { PageHeader } from "@/components/member/ui/PageHeader";
import { Skeleton } from "@/components/member/ui/Skeleton";
import { StatusBadge } from "@/components/member/ui/StatusBadge";
import { buttonClasses } from "@/components/member/ui/button-classes";
import { CARD_TITLE } from "@/components/member/ui/heading-classes";
import { REQUESTS_BACK_LINK_CLASSES } from "@/components/introductions/introductions-classes";
import { ChevronLeftIcon, PenLineIcon } from "@/components/ui/icons";
import { Link } from "@/i18n/navigation";
import type { AppLocale } from "@/i18n/routing";
import { memberPageHref, memberPagePath } from "@/lib/member-paths";
import {
  CONVERSATION_ACTIONS_CLASSES,
  CONVERSATION_CARD_CLASSES,
  CONVERSATION_HEAD_CLASSES,
  CONVERSATION_META_CLASSES,
  CONVERSATION_SPACE_CLASSES,
  CONVERSATION_SPACES_CLASSES,
  CONVERSATION_SUBJECT_CLASSES,
  CONVERSATION_UNREAD_CLASSES,
  CONVERSATIONS_LIST_CLASSES,
  CONVERSATIONS_NOTE_CLASSES,
} from "./conversations-classes";
import {
  activityText,
  stateToneOf,
  threadPageOf,
  type ConversationRow,
} from "./conversations-view";
import { CONVERSATION_PAGE_SIZE } from "@influx/contracts/conversations";
import { useConversations } from "./use-conversations";
import { DirectOpenDialog } from "./DirectOpenDialog";
import { useDirectOpen } from "./use-direct-open";

export function ConversationsScreen() {
  const t = useTranslations("conversations.list");
  const locale = useLocale() as AppLocale;
  const { me } = useMember();
  const poll = useConversations();
  const direct = useDirectOpen();
  const isBrand = me.role === "advertiser";

  // A brand reaches the page from its page-menu; a creator's « Mes relations » holds it in its column.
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
    <PageFrame variant="narrow" data-conversations="">
      <PageHeader
        title={t(isBrand ? "titleBrand" : "titleCreator")}
        above={back}
        lead={t("lead")}
        actions={
          <Button
            variant="secondary"
            icon={<PenLineIcon aria-hidden="true" />}
            onClick={direct.show}
            data-direct-open=""
          >
            {t("direct.open")}
          </Button>
        }
      />
      <DirectOpenDialog direct={direct} />
      {poll.online ? null : (
        <Notice tone="warning" data-conversations-offline="">
          {t("offline")}
        </Notice>
      )}
      <Body poll={poll} isBrand={isBrand} />
    </PageFrame>
  );
}

function Body({
  poll,
  isBrand,
}: {
  poll: ReturnType<typeof useConversations>;
  isBrand: boolean;
}) {
  const t = useTranslations("conversations.list");
  const locale = useLocale() as AppLocale;
  const { load } = poll;
  if (load.phase === "loading") {
    return <Skeleton shape="row" count={3} label={t("loading")} />;
  }
  if (load.phase === "failed") {
    return (
      <EmptyState
        kind="error"
        title={t("failed")}
        action={
          <Button variant="secondary" onClick={poll.reload}>
            {t("retry")}
          </Button>
        }
      />
    );
  }
  const { rows, more } = load.value;
  if (rows.length === 0) {
    return (
      <EmptyState
        kind="empty"
        title={t("empty.title")}
        body={t(isBrand ? "empty.bodyBrand" : "empty.bodyCreator")}
        action={
          <ActionLink
            variant="go"
            href={memberPagePath("introductionInvitations", locale)}
          >
            {t("empty.action")}
          </ActionLink>
        }
      />
    );
  }
  return (
    <>
      <ul
        aria-label={t("listLabel")}
        className={CONVERSATIONS_LIST_CLASSES}
        data-conversations-list=""
      >
        {rows.map((row) => (
          <ConversationCard key={row.id} row={row} isBrand={isBrand} />
        ))}
      </ul>
      {more ? (
        <p className={CONVERSATIONS_NOTE_CLASSES} data-conversations-cap="">
          {t("capNotice", { count: CONVERSATION_PAGE_SIZE })}
        </p>
      ) : null}
    </>
  );
}

/** One conversation: the reference, the other party, the campaign, the state, the two spaces, the link. */
function ConversationCard({
  row,
  isBrand,
}: {
  row: ConversationRow;
  isBrand: boolean;
}) {
  const t = useTranslations("conversations.list");
  const locale = useLocale() as AppLocale;
  if (row.kind === "direct") {
    return <DirectCard row={row} />;
  }
  const reference = row.reference ?? "";
  const other =
    row.otherParty === null
      ? t(isBrand ? "creatorErased" : "brandErased")
      : t(isBrand ? "withCreator" : "withBrand", { name: row.otherParty });
  return (
    <Card
      as="li"
      className={CONVERSATION_CARD_CLASSES}
      data-conversation-id={row.id}
      data-conversation-opens={row.opens}
    >
      <div className={CONVERSATION_HEAD_CLASSES}>
        <div className={CONVERSATION_SUBJECT_CLASSES}>
          <h3 className={CARD_TITLE} data-conversation-reference="">
            {reference}
          </h3>
          <p className={CONVERSATION_META_CLASSES}>{other}</p>
          <p className={CONVERSATION_META_CLASSES}>
            {row.campaignTitle ?? t("untitled")}
          </p>
        </div>
        <StatusBadge tone={stateToneOf(row.state)} data-conversation-state="">
          {t(`state.${row.state}`)}
        </StatusBadge>
      </div>
      <div
        role="group"
        aria-label={t("spaces.label")}
        className={CONVERSATION_SPACES_CLASSES}
      >
        <Space
          space="common"
          name={t("spaces.common")}
          unread={row.unreadCommon}
        />
        <Space
          space="private"
          name={t("spaces.private")}
          unread={row.unreadPrivate}
        />
      </div>
      <p className={CONVERSATION_META_CLASSES} data-conversation-activity="">
        {t("lastActivity", { date: activityText(row.lastActivityAt, locale) })}
      </p>
      <div className={CONVERSATION_ACTIONS_CLASSES}>
        <Link
          href={memberPageHref(threadPageOf(row.opens), locale, row.id)}
          aria-label={t(
            row.opens === "private" ? "open.labelPrivate" : "open.labelCommon",
            { reference },
          )}
          className={buttonClasses("primary")}
          data-conversation-open={row.opens}
        >
          {t(row.opens === "private" ? "open.private" : "open.common")}
        </Link>
      </div>
    </Card>
  );
}

/** A space and its unread messages, in words and in digits: the number is the API's. */
function Space({
  space,
  name,
  unread,
}: {
  space: "common" | "private";
  name: string;
  unread: number;
}) {
  const t = useTranslations("conversations.list.spaces");
  return (
    <p className={CONVERSATION_SPACE_CLASSES} data-conversation-space={space}>
      <span>{name}</span>
      <span
        className={unread > 0 ? CONVERSATION_UNREAD_CLASSES : undefined}
        data-conversation-unread={unread}
      >
        {t("unread", { count: unread })}
      </span>
    </p>
  );
}

/**
 * A direct exchange with INFLUXX (L4J, 12 RG147, RG150): its subject, « Hors campagne », « INFLUXX vous répond ici »,
 * its one space and its unread number. No reference, no campaign, no other party, no agent named (RG149).
 */
function DirectCard({ row }: { row: ConversationRow }) {
  const t = useTranslations("conversations.list");
  const locale = useLocale() as AppLocale;
  const subject = row.subject ?? t("direct.untitled");
  return (
    <Card
      as="li"
      className={CONVERSATION_CARD_CLASSES}
      data-conversation-id={row.id}
      data-conversation-kind="direct"
      data-conversation-opens="private"
    >
      <div className={CONVERSATION_HEAD_CLASSES}>
        <div className={CONVERSATION_SUBJECT_CLASSES}>
          <p className={CONVERSATION_META_CLASSES} data-conversation-outside="">
            {t("direct.outsideCampaign")}
          </p>
          <h3 className={CARD_TITLE} data-conversation-subject="">
            {subject}
          </h3>
          <p className={CONVERSATION_META_CLASSES}>{t("direct.answersHere")}</p>
        </div>
        <StatusBadge tone={stateToneOf(row.state)} data-conversation-state="">
          {t(`state.${row.state}`)}
        </StatusBadge>
      </div>
      <div
        role="group"
        aria-label={t("spaces.label")}
        className={CONVERSATION_SPACES_CLASSES}
      >
        <Space
          space="private"
          name={t("direct.space")}
          unread={row.unreadPrivate}
        />
      </div>
      <p className={CONVERSATION_META_CLASSES} data-conversation-activity="">
        {t("lastActivity", { date: activityText(row.lastActivityAt, locale) })}
      </p>
      <div className={CONVERSATION_ACTIONS_CLASSES}>
        <Link
          href={memberPageHref(
            "introductionConversationPrivate",
            locale,
            row.id,
          )}
          aria-label={t("direct.openLabel", { subject })}
          className={buttonClasses("primary")}
          data-conversation-open="private"
        >
          {t("direct.openAction")}
        </Link>
      </div>
    </Card>
  );
}
