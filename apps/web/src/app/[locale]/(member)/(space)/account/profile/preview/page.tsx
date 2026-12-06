import type { Metadata } from "next";
import {
  memberPageLocale,
  memberPageMetadata,
} from "@/components/auth/AuthPage";
import { AccountProfilePreviewScreen } from "@/components/account/AccountProfilePreviewScreen";

// "What a brand sees" / "What a creator sees" (17 §5.2, C2; 07 RG104; 06 RG73): the member reads his own card (a
// creator) or his own page (a brand) as the platform serves it, English path, behind the session; the screen follows
// the role of the session. Any other role finds no such page.
export async function generateMetadata({
  params,
}: PageProps<"/[locale]/account/profile/preview">): Promise<Metadata> {
  const { locale } = await params;
  return memberPageMetadata(locale, "accountProfilePreview");
}

export default async function ProfilePreviewPage({
  params,
}: PageProps<"/[locale]/account/profile/preview">) {
  const { locale } = await params;
  memberPageLocale(locale, "accountProfilePreview", "account/profile/preview");
  return <AccountProfilePreviewScreen />;
}
