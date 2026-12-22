import type { Metadata } from "next";
import {
  memberPageLocale,
  memberPageMetadata,
} from "@/components/auth/AuthPage";
import { RelationsHub } from "@/components/introductions/RelationsHub";

const PAGE = "advertiserRelations";

// The English path of the page-menu of "Mises en relation" (L4B line 08), the same screen.
export async function generateMetadata({
  params,
}: PageProps<"/[locale]/introductions">): Promise<Metadata> {
  const { locale } = await params;
  return memberPageMetadata(locale, PAGE);
}

export default async function RelationsPage({
  params,
}: PageProps<"/[locale]/introductions">) {
  const { locale } = await params;
  memberPageLocale(locale, PAGE, "introductions");
  return <RelationsHub />;
}
