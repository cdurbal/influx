import { Suspense } from "react";
import { DocumentsQueueScreen } from "@/components/DocumentsQueueScreen";

// Queue 11, « Documents à contrôler » (12 RG65 to RG75; 15 file 11, RG26 to RG28; 17b §2.8; L4I-06).
export default function DocumentsQueuePage() {
  return (
    <Suspense>
      <DocumentsQueueScreen />
    </Suspense>
  );
}
