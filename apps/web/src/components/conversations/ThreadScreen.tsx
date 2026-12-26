"use client";

// The page of a thread in one of the two spaces of a member (docs/mvp/17 §4.7; 20 §7; jalons/l4f/modele.md §8): the
// address the list opens and the e-mails link to, one per space (RG135). Line 05 serves the address and its way back;
// the thread itself (header, banner, bubbles, composer) is line 06 and the ones after it.
import { useLocale, useTranslations } from "next-intl";
import { BACK_ICON_CLASSES } from "@/components/account/account-classes";
import { PageFrame } from "@/components/member/ui/PageFrame";
import { PageHeader } from "@/components/member/ui/PageHeader";
import { REQUESTS_BACK_LINK_CLASSES } from "@/components/introductions/introductions-classes";
import { ChevronLeftIcon } from "@/components/ui/icons";
import { Link } from "@/i18n/navigation";
import type { AppLocale } from "@/i18n/routing";
import { memberPageHref } from "@/lib/member-paths";
import type { ConversationSpace } from "./conversations-view";

export function ThreadScreen({ space }: { space: ConversationSpace }) {
  const t = useTranslations("conversations.thread");
  const locale = useLocale() as AppLocale;
  const back = (
    <Link
      href={memberPageHref("introductionConversations", locale)}
      className={REQUESTS_BACK_LINK_CLASSES}
    >
      <span className="sr-only">{t("backPrefix")} </span>
      <ChevronLeftIcon aria-hidden="true" className={BACK_ICON_CLASSES} />
      {t("back")}
    </Link>
  );
  return (
    <PageFrame variant="narrow" data-conversation-thread={space}>
      <PageHeader
        title={t(space === "private" ? "titlePrivate" : "title")}
        above={back}
        lead={t("pending")}
      />
    </PageFrame>
  );
}
