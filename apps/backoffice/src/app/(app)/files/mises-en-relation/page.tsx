import { Suspense } from "react";
import { IntroductionQueueScreen } from "@/components/IntroductionQueueScreen";

// Queue 8, « Mises en relation » (11 RG88; 13 RG27 to RG37, RG107; 17b §2.2; L4C-04). The screen of decision is L4C-05.
export default function IntroductionQueuePage() {
  return (
    <Suspense>
      <IntroductionQueueScreen />
    </Suspense>
  );
}
