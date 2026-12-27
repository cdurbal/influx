import { Suspense } from "react";
import { ReportsQueueScreen } from "@/components/ReportsQueueScreen";

// Queue 10, « Signalements » (12 RG79 to RG85, RG140; 15 file 10, RG26 to RG28; 17b §2.7; L4H-09).
export default function ReportsQueuePage() {
  return (
    <Suspense>
      <ReportsQueueScreen />
    </Suspense>
  );
}
