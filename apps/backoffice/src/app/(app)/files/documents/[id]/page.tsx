import { Suspense } from "react";
import { DocumentsEntryScreen } from "@/components/DocumentsEntryScreen";

// One document of queue 11: the screen that takes it in charge and decides it (12 RG65 to RG75; 15 C1 to C3; 17b §2.4
// to §2.8; L4I-06). Opening the page opens the entry, which takes it in charge. The id is checked by apps/api; the
// client refuses to call with anything but a UUID. The screen is keyed by the document, so that the next one starts
// from a clean state.
export default async function DocumentEntryPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <Suspense>
      <DocumentsEntryScreen key={id} id={id} />
    </Suspense>
  );
}
