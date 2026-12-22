import type { Metadata } from "next";
import {
  memberPageLocale,
  memberPageMetadata,
} from "@/components/auth/AuthPage";
import { RequestsScreen } from "@/components/introductions/RequestsScreen";

const PAGE = "advertiserRequests";

// The English path of "Demandes" (L4B line 08), the same screen.
export async function generateMetadata({
  params,
}: PageProps<"/[locale]/introductions/requests">): Promise<Metadata> {
  const { locale } = await params;
  return memberPageMetadata(locale, PAGE);
}

export default async function RequestsPage({
  params,
}: PageProps<"/[locale]/introductions/requests">) {
  const { locale } = await params;
  memberPageLocale(locale, PAGE, "introductions/requests");
  return <RequestsScreen />;
}
