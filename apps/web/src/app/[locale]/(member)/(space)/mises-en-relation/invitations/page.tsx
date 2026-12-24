import type { Metadata } from "next";
import {
  memberPageLocale,
  memberPageMetadata,
} from "@/components/auth/AuthPage";
import { InvitationsScreen } from "@/components/introductions/InvitationsScreen";

const PAGE = "introductionInvitations";

// "Invitations" (17 §5.8, §7.2; L4D line 08): the introductions a member is invited to answer, fr path, behind the session; common to both roles.
export async function generateMetadata({
  params,
}: PageProps<"/[locale]/mises-en-relation/invitations">): Promise<Metadata> {
  const { locale } = await params;
  return memberPageMetadata(locale, PAGE);
}

export default async function InvitationsPage({
  params,
}: PageProps<"/[locale]/mises-en-relation/invitations">) {
  const { locale } = await params;
  memberPageLocale(locale, PAGE, "mises-en-relation/invitations");
  return <InvitationsScreen />;
}
