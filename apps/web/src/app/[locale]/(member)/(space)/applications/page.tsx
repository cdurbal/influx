import type { Metadata } from "next";
import {
  memberPageLocale,
  memberPageMetadata,
} from "@/components/auth/AuthPage";
import { ApplicationsScreen } from "@/components/introductions/ApplicationsScreen";

const PAGE = "creatorApplications";

// "My applications" (17 §5.7, C8; L4B line 07): the English path of « Mes candidatures », the same screen.
export async function generateMetadata({
  params,
}: PageProps<"/[locale]/applications">): Promise<Metadata> {
  const { locale } = await params;
  return memberPageMetadata(locale, PAGE);
}

export default async function ApplicationsPage({
  params,
}: PageProps<"/[locale]/applications">) {
  const { locale } = await params;
  memberPageLocale(locale, PAGE, "applications");
  return <ApplicationsScreen />;
}
