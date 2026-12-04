import type { Metadata } from "next";
import {
  memberPageLocale,
  memberPageMetadata,
} from "@/components/auth/AuthPage";
import { VerificationHubScreen } from "@/components/verification/VerificationHubScreen";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/account/verifications">): Promise<Metadata> {
  const { locale } = await params;
  return memberPageMetadata(locale, "accountVerifications");
}

export default async function VerificationsPage({
  params,
}: PageProps<"/[locale]/account/verifications">) {
  const { locale } = await params;
  memberPageLocale(locale, "accountVerifications", "account/verifications");
  return <VerificationHubScreen />;
}
