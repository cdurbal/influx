import type { Metadata } from "next";
import {
  memberPageLocale,
  memberPageMetadata,
} from "@/components/auth/AuthPage";
import { RequestsScreen } from "@/components/introductions/RequestsScreen";

const PAGE = "advertiserRequests";

// "Demandes" (17 §4.6, M6; L4B line 08): the requests a brand opened and where they stand, French path, behind the session; a creator finds a page that does not exist.
export async function generateMetadata({
  params,
}: PageProps<"/[locale]/mises-en-relation/demandes">): Promise<Metadata> {
  const { locale } = await params;
  return memberPageMetadata(locale, PAGE);
}

export default async function RequestsPage({
  params,
}: PageProps<"/[locale]/mises-en-relation/demandes">) {
  const { locale } = await params;
  memberPageLocale(locale, PAGE, "mises-en-relation/demandes");
  return <RequestsScreen />;
}
