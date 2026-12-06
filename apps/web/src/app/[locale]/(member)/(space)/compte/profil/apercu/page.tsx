import type { Metadata } from "next";
import {
  memberPageLocale,
  memberPageMetadata,
} from "@/components/auth/AuthPage";
import { AccountProfilePreviewScreen } from "@/components/account/AccountProfilePreviewScreen";

// "Ce que voit une marque" / "Ce que voit un créateur" (17 §5.2, C2; 07 RG104; 06 RG73): the member reads his own
// card (a creator) or his own page (a brand) as the platform serves it, French path, behind the session; the screen
// follows the role of the session. Any other role finds no such page.
export async function generateMetadata({
  params,
}: PageProps<"/[locale]/compte/profil/apercu">): Promise<Metadata> {
  const { locale } = await params;
  return memberPageMetadata(locale, "accountProfilePreview");
}

export default async function ProfilePreviewPage({
  params,
}: PageProps<"/[locale]/compte/profil/apercu">) {
  const { locale } = await params;
  memberPageLocale(locale, "accountProfilePreview", "compte/profil/apercu");
  return <AccountProfilePreviewScreen />;
}
