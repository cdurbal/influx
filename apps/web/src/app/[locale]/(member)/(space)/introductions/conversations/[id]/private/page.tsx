import type { Metadata } from "next";
import {
  memberPageLocale,
  memberPageMetadata,
} from "@/components/auth/AuthPage";
import { ThreadScreen } from "@/components/conversations/ThreadScreen";

const PAGE = "introductionConversationPrivate";

// A conversation, its private space (17 §4.7; L4F line 05 serves the address, line 06 the thread), en path, behind the session; common to both roles.
export async function generateMetadata({
  params,
}: PageProps<"/[locale]/introductions/conversations/[id]/private">): Promise<Metadata> {
  const { locale } = await params;
  return memberPageMetadata(locale, PAGE);
}

export default async function ConversationPage({
  params,
}: PageProps<"/[locale]/introductions/conversations/[id]/private">) {
  const { locale, id } = await params;
  memberPageLocale(
    locale,
    PAGE,
    "introductions/conversations/[id]/private",
    id,
  );
  return <ThreadScreen space="private" id={id} />;
}
