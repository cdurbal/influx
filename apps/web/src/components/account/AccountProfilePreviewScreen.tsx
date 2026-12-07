"use client";

// The preview page of the profile (17 §2.6; jalons/ruf, commit 09, fix-12, modele-archi.md §7; D97 (4)): one address for
// both roles, the screen follows the real role of the session, never the address (RUBS-5, F0 Q7). A creator's preview
// is « Mon profil » itself now: the address leads there, by `replace` and to a fixed address (nothing of the old one is
// carried over). A brand keeps « Ce que voit un créateur » (06 RG73) until its own preview moves (D97 (5)).
import { useLocale } from "next-intl";
import { useEffect } from "react";
import { BrandPreviewScreen } from "@/components/brand-profile/BrandPreviewScreen";
import { useMember } from "@/components/member/member-context";
import { useRouter } from "@/i18n/navigation";
import type { AppLocale } from "@/i18n/routing";
import { memberPageHref } from "@/lib/member-paths";

/** A creator lands on « Mon profil » (D97 (4)); nothing is drawn meanwhile. */
function CreatorPreviewRedirect() {
  const router = useRouter();
  const locale = useLocale() as AppLocale;
  useEffect(() => {
    router.replace(memberPageHref("accountProfile", locale));
  }, [router, locale]);
  return null;
}

export function AccountProfilePreviewScreen() {
  const { me } = useMember();
  return me.role === "creator" ? (
    <CreatorPreviewRedirect />
  ) : (
    <BrandPreviewScreen />
  );
}
