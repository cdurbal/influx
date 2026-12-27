import { Suspense } from "react";
import { DetectionsQueueScreen } from "@/components/DetectionsQueueScreen";

// The detections of a contact to classify (12 RG47, RG50; 15 AL9; l4h/modele.md §3, §8; L4H-10).
export default function DetectionsQueuePage() {
  return (
    <Suspense>
      <DetectionsQueueScreen />
    </Suspense>
  );
}
