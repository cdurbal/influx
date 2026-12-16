import { Suspense } from "react";
import { BrandReviewEntryScreen } from "@/components/BrandReviewEntryScreen";
import { BrandSubmittedPage } from "@/components/BrandSubmittedPage";

// One entry of queue 1, "Profils marque à valider": the decision screen (17b §2.4 to §2.6; 06 RG6;
// jalons/l2c/file.md A10). Opening the page opens the entry, which takes it in charge. The id is
// checked by apps/api; the client refuses to call with anything but a UUID. The screen is keyed by
// the entry, so that the chain of 17b §2.6 starts the next one from a clean state.
// E05b.2 (RUJ-05b): with a `version` parameter, whatever its value, the address is the submitted version of the
// brand page, which opens and claims nothing; the decision screen is mounted by the bare address alone.
export default async function BrandReviewEntryPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ version?: string | string[] }>;
}) {
  const { id } = await params;
  if ((await searchParams).version !== undefined) {
    return <BrandSubmittedPage key={id} entryId={id} />;
  }
  return (
    <Suspense>
      <BrandReviewEntryScreen key={id} id={id} />
    </Suspense>
  );
}
