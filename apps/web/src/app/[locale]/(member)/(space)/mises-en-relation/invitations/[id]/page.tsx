import type { Metadata } from "next";
import {
  memberPageLocale,
  memberPageMetadata,
} from "@/components/auth/AuthPage";
import { AcceptanceScreen } from "@/components/introductions/AcceptanceScreen";

const PAGE = "introductionInvitation";

// "Invitation" (17 §7.2; 13 RG66 to RG73; archives/jalons/l4d line 07): the acceptance screen of one introduction, French path,
// behind the session, for both roles. The identifier is the introduction's; no call of the API on the server.
export async function generateMetadata({
  params,
}: PageProps<"/[locale]/mises-en-relation/invitations/[id]">): Promise<Metadata> {
  const { locale } = await params;
  return memberPageMetadata(locale, PAGE);
}

export default async function InvitationPage({
  params,
}: PageProps<"/[locale]/mises-en-relation/invitations/[id]">) {
  const { locale, id } = await params;
  memberPageLocale(locale, PAGE, "mises-en-relation/invitations/[id]", id);
  return <AcceptanceScreen id={id} />;
}
