import { Suspense } from "react";
import { EventAlertsScreen } from "@/components/EventAlertsScreen";

// The event alerts: AL9, AL11, the blocks laid in a thread, the audit chain (15 RG64, RG69; l4h/modele.md §4, §8; L4H-10).
export default function EventAlertsPage() {
  return (
    <Suspense>
      <EventAlertsScreen />
    </Suspense>
  );
}
