import { Suspense } from "react";
import { ReportsEntryScreen } from "@/components/ReportsEntryScreen";

// One report of queue 10: the screen that takes it in charge and decides it (12 RG84, RG140; 15 C1 to C3; 17b §2.4 to
// §2.8; L4H-09). Opening the page opens the entry, which takes it in charge. The id is checked by apps/api; the client
// refuses to call with anything but a UUID. The screen is keyed by the report, so that the next one starts from a clean
// state.
export default async function ReportEntryPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <Suspense>
      <ReportsEntryScreen key={id} id={id} />
    </Suspense>
  );
}
