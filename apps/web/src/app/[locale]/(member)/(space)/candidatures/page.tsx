import type { Metadata } from "next";
import {
  memberPageLocale,
  memberPageMetadata,
} from "@/components/auth/AuthPage";
import { ApplicationsScreen } from "@/components/introductions/ApplicationsScreen";

const PAGE = "creatorApplications";

// "Mes candidatures" (17 §5.7, C8; L4B line 07): a creator's applications and their eight states, behind the session;
// a brand finds a page that does not exist.
export async function generateMetadata({
  params,
}: PageProps<"/[locale]/candidatures">): Promise<Metadata> {
  const { locale } = await params;
  return memberPageMetadata(locale, PAGE);
}

export default async function ApplicationsPage({
  params,
}: PageProps<"/[locale]/candidatures">) {
  const { locale } = await params;
  memberPageLocale(locale, PAGE, "candidatures");
  return <ApplicationsScreen />;
}
