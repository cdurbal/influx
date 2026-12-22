import type { Metadata } from "next";
import {
  memberPageLocale,
  memberPageMetadata,
} from "@/components/auth/AuthPage";
import { ApplicationScreen } from "@/components/introductions/ApplicationScreen";

// "Candidater" (17 §5.6, C7; 11 RG45 to RG53; jalons/l4b line 06): the application of a creator to one open campaign,
// English path, behind the session. The identifier is the campaign's; no call of the API on the server.
export async function generateMetadata({
  params,
}: PageProps<"/[locale]/campaigns/[id]/apply">): Promise<Metadata> {
  const { locale } = await params;
  return memberPageMetadata(locale, "creatorApplication");
}

export default async function ApplicationPage({
  params,
}: PageProps<"/[locale]/campaigns/[id]/apply">) {
  const { locale, id } = await params;
  memberPageLocale(locale, "creatorApplication", "campaigns/[id]/apply", id);
  return <ApplicationScreen id={id} />;
}
