import type { Metadata } from "next";
import {
  memberPageLocale,
  memberPageMetadata,
} from "@/components/auth/AuthPage";
import { AcceptanceScreen } from "@/components/introductions/AcceptanceScreen";

const PAGE = "introductionInvitation";

// The English path of "Invitation" (archives/jalons/l4d line 07), the same screen.
export async function generateMetadata({
  params,
}: PageProps<"/[locale]/introductions/invitations/[id]">): Promise<Metadata> {
  const { locale } = await params;
  return memberPageMetadata(locale, PAGE);
}

export default async function InvitationPage({
  params,
}: PageProps<"/[locale]/introductions/invitations/[id]">) {
  const { locale, id } = await params;
  memberPageLocale(locale, PAGE, "introductions/invitations/[id]", id);
  return <AcceptanceScreen id={id} />;
}
