import type { Metadata } from "next";
import {
  memberPageLocale,
  memberPageMetadata,
} from "@/components/auth/AuthPage";
import { CreatorHome } from "@/components/creator-profile/CreatorHome";

// Home of the creator space, French path, behind the session (GET /v1/me; 05 RG71; 17 §2.6).
export async function generateMetadata({
  params,
}: PageProps<"/[locale]/createur">): Promise<Metadata> {
  const { locale } = await params;
  return memberPageMetadata(locale, "creatorHome");
}

export default async function CreatorHomePage({
  params,
}: PageProps<"/[locale]/createur">) {
  const { locale } = await params;
  memberPageLocale(locale, "creatorHome", "createur");
  return <CreatorHome />;
}
