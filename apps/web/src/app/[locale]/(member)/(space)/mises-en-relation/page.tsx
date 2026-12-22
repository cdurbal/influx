import type { Metadata } from "next";
import {
  memberPageLocale,
  memberPageMetadata,
} from "@/components/auth/AuthPage";
import { RelationsHub } from "@/components/introductions/RelationsHub";

const PAGE = "advertiserRelations";

// "Mises en relation" (17 §2.1, §4.6; D74; L4B line 08): the page-menu of a brand, French path, behind the session; a creator finds a page that does not exist.
export async function generateMetadata({
  params,
}: PageProps<"/[locale]/mises-en-relation">): Promise<Metadata> {
  const { locale } = await params;
  return memberPageMetadata(locale, PAGE);
}

export default async function RelationsPage({
  params,
}: PageProps<"/[locale]/mises-en-relation">) {
  const { locale } = await params;
  memberPageLocale(locale, PAGE, "mises-en-relation");
  return <RelationsHub />;
}
