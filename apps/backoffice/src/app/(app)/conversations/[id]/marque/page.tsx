import { Suspense } from "react";
import { AgentThreadScreen } from "@/components/AgentThreadScreen";

// One thread of an agent in three spaces (17b §3.4.b; L4G-07). The id is checked by apps/api; the client refuses to call
// with anything but a UUID. The screen is keyed by the thread, so that the next one starts from a clean state.
export default async function ConversationPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <Suspense>
      <AgentThreadScreen key={id} id={id} space={"advertiser_private"} />
    </Suspense>
  );
}
