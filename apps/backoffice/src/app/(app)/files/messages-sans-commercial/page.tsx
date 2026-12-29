import { Suspense } from "react";
import { DirectQueueScreen } from "@/components/DirectQueueScreen";

// The queue « Messages sans commercial » (12 RG147 to RG152; 15 file 16; l4j/modele.md §2, §8; L4J-09).
export default function DirectQueuePage() {
  return (
    <Suspense>
      <DirectQueueScreen />
    </Suspense>
  );
}
