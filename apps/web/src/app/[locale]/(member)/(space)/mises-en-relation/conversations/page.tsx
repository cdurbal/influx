import type { Metadata } from "next";
import {
  memberPageLocale,
  memberPageMetadata,
} from "@/components/auth/AuthPage";
import { ConversationsScreen } from "@/components/conversations/ConversationsScreen";

const PAGE = "introductionConversations";

// "Conversations" (17 §2.1, §4.7; L4F line 05): the conversations of a member, fr path, behind the session; common to both roles.
export async function generateMetadata({
  params,
}: PageProps<"/[locale]/mises-en-relation/conversations">): Promise<Metadata> {
  const { locale } = await params;
  return memberPageMetadata(locale, PAGE);
}

export default async function ConversationsPage({
  params,
}: PageProps<"/[locale]/mises-en-relation/conversations">) {
  const { locale } = await params;
  memberPageLocale(locale, PAGE, "mises-en-relation/conversations");
  return <ConversationsScreen />;
}
