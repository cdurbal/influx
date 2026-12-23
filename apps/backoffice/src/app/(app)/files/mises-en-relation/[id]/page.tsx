import { Suspense } from "react";
import { IntroductionReviewEntryScreen } from "@/components/IntroductionReviewEntryScreen";

// One introduction of queue 8: the screen that takes it in charge and shows its file (11 RG27 to RG37; 15 C1, C2;
// L4C-05). Opening the page opens the entry, which takes it in charge. The id is checked by apps/api; the client
// refuses to call with anything but a UUID. The screen is keyed by the entry, so that the next one starts from a
// clean state.
export default async function IntroductionEntryPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <Suspense>
      <IntroductionReviewEntryScreen key={id} id={id} />
    </Suspense>
  );
}
