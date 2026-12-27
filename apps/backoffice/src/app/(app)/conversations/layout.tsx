import type { ReactNode } from "react";
import { AgentConversationsFrame } from "@/components/AgentConversationsScreen";

// « Conversations » of an agent (17b §3.4; L4G-07): the list stays across the threads, so it lives in the layout; the
// page next to it is the placeholder or the thread.
export default function ConversationsLayout({
  children,
}: {
  children: ReactNode;
}) {
  return <AgentConversationsFrame>{children}</AgentConversationsFrame>;
}
