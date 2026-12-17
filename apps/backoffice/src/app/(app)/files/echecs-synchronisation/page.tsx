import { Suspense } from "react";
import { SyncFailuresScreen } from "@/components/SyncFailuresScreen";

// E21.1, the queue of the synchronisation failures and, apart, its normal cases (05 RG97 to RG103; RUK F0 1).
export default function SyncFailuresPage() {
  return (
    <Suspense>
      <SyncFailuresScreen />
    </Suspense>
  );
}
