"use client";

// The page-menu of "mon compte" (docs/mvp/17 §6.0; D74; E20a E20.1): the page of the "Compte" entry. One row per
// page of the rubric, in the order of accountPagesOf(), each a label and a sentence with a chevron, no icon
// (E20-Q5); the label's link is stretched over the row (C06 `hub`). A list in <main>, never a <nav>: the shell's is
// the one navigation landmark. It shows links only, so the blocking terms screen lets it through
// (TERMS_EXEMPT_PAGES); a link to a page that is not exempted leads, as before, to that screen. Under 1 024 px the
// address of the account and « Se déconnecter » sit here, the column of the shell holding them from there (E20-Q4).
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { useMember } from "@/components/member/member-context";
import { Button } from "@/components/member/ui/Button";
import { PageFrame } from "@/components/member/ui/PageFrame";
import { PageHeader } from "@/components/member/ui/PageHeader";
import { RowList } from "@/components/member/ui/RowList";
import { LogOutIcon } from "@/components/ui/icons";
import {
  accountLabelKeyOf,
  accountPagesOf,
  memberPagePath,
} from "@/lib/member-paths";

export function AccountHub() {
  const t = useTranslations("account");
  const tAuth = useTranslations("auth");
  const tShell = useTranslations("member.shell");
  const locale = useLocale();
  const { me, signOut } = useMember();
  const [signingOut, setSigningOut] = useState(false);

  async function leave() {
    if (signingOut) {
      return;
    }
    setSigningOut(true);
    try {
      await signOut();
    } finally {
      setSigningOut(false);
    }
  }

  return (
    <PageFrame variant="narrow">
      <PageHeader
        titleSize="section"
        title={t("hub.title")}
        meta={tAuth("home.signedInAs", { email: me.email })}
      />
      <RowList
        variant="hub"
        label={t("hub.title")}
        items={accountPagesOf(me.role).map((page) => {
          const key = accountLabelKeyOf(page, me.role);
          return {
            id: page,
            href: memberPagePath(page, locale),
            title: t(`nav.${key}`),
            sub: t(`hub.items.${key}`),
          };
        })}
      />
      <Button
        variant="secondary"
        icon={
          <LogOutIcon aria-hidden="true" className="size-(--size-icon-sm)" />
        }
        busy={signingOut}
        busyLabel={tAuth("logout.busy")}
        onClick={() => void leave()}
        className="self-start lg:hidden"
      >
        {tShell("footer.signOut")}
      </Button>
    </PageFrame>
  );
}
