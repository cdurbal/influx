import type { Metadata } from "next";
import {
  memberPageLocale,
  memberPageMetadata,
} from "@/components/auth/AuthPage";
import { ThreadScreen } from "@/components/conversations/ThreadScreen";

const PAGE = "introductionConversation";

// A conversation, its common space (17 §4.7; L4F line 05 serves the address, line 06 the thread), fr path, behind the session; common to both roles.
export async function generateMetadata({
  params,
}: PageProps<"/[locale]/mises-en-relation/conversations/[id]">): Promise<Metadata> {
  const { locale } = await params;
  return memberPageMetadata(locale, PAGE);
}

export default async function ConversationPage({
  params,
}: PageProps<"/[locale]/mises-en-relation/conversations/[id]">) {
  const { locale, id } = await params;
  memberPageLocale(locale, PAGE, "mises-en-relation/conversations/[id]", id);
  return <ThreadScreen space="common" id={id} />;
}
