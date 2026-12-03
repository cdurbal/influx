// The 404 raised in a member page (02 §21.2; 17 §6.7; RUE-B §6, RUE-P): on the layout of the entry (C50, no card, no
// navigation) inside the KEO container of ./layout.tsx. One text and one status for a page that does not exist and one
// that is not the member's: it never says which (no oracle of existence). Nothing of the request is shown. The way back
// is the page-menu of the account, the one page of both spaces (a visitor is sent from there to the sign-in page). An
// unknown address still answers the vitrine's 404 through ../[...rest], whose texts (`notFound.*`) do not change.
import { hasLocale, useLocale, useTranslations } from "next-intl";
import {
  ENTRY_LEAD_CLASSES,
  ENTRY_TITLE_CLASSES,
  ENTRY_TOP_CLASSES,
  TEXT_LINK_CLASSES,
} from "@/components/auth/auth-classes";
import { AuthLayout } from "@/components/member/ui/AuthLayout";
import { routing, type AppLocale } from "@/i18n/routing";
import { memberPagePath } from "@/lib/member-paths";

export default function MemberNotFound() {
  const t = useTranslations("errors");
  const current = useLocale();
  const locale: AppLocale = hasLocale(routing.locales, current)
    ? current
    : routing.defaultLocale;
  return (
    <AuthLayout
      width="form"
      card={false}
      brand={{ label: t("brand"), href: `/${locale}` }}
    >
      <div className={ENTRY_TOP_CLASSES}>
        <h1 className={ENTRY_TITLE_CLASSES}>{t("memberNotFound.title")}</h1>
        <p className={ENTRY_LEAD_CLASSES}>{t("memberNotFound.body")}</p>
      </div>
      <a
        href={memberPagePath("accountHub", locale)}
        className={TEXT_LINK_CLASSES}
      >
        {t("memberNotFound.home")}
      </a>
    </AuthLayout>
  );
}
