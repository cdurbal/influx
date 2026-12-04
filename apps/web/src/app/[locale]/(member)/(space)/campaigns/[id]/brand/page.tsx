import type { Metadata } from "next";
import {
  memberPageLocale,
  memberPageMetadata,
} from "@/components/auth/AuthPage";
import { BrandPageScreen } from "@/components/campaign/BrandPageScreen";

// "Page de la marque" (17 §5.6; E05b.1; RUI-05): the published brand of an open campaign as a creator reads it,
// English path, behind the session. The identifier is the campaign's; no call of the API on the server.
export async function generateMetadata({
  params,
}: PageProps<"/[locale]/campaigns/[id]/brand">): Promise<Metadata> {
  const { locale } = await params;
  return memberPageMetadata(locale, "creatorBrandPage");
}

export default async function BrandPage({
  params,
}: PageProps<"/[locale]/campaigns/[id]/brand">) {
  const { locale, id } = await params;
  memberPageLocale(locale, "creatorBrandPage", "campaigns/[id]/brand", id);
  return <BrandPageScreen id={id} />;
}
