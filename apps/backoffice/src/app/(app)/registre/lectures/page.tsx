import { Suspense } from "react";
import { ReadingLogScreen } from "@/components/ReadingLogScreen";

// The journal of the reads of the conversations and the weekly X4 review (12 RG58 to RG61, RG134; 17b §3.4.d; L4G-09):
// an administrator reads every line and the ranking, an agent his own lines; the API decides.
export default function ReadingLogPage() {
  return (
    <Suspense>
      <ReadingLogScreen />
    </Suspense>
  );
}
