import { Suspense } from "react";
import { AccountScreen } from "@/components/AccountScreen";
import { BrandPublicPage } from "@/components/BrandSubmittedPage";
import { CreatorAnonymousPage } from "@/components/CreatorAnonymousPage";

// The record of a member account (17b §3.11, §3.12; 15 RG40 to RG44). The id is checked by
// apps/api; the client refuses to call with anything but a UUID.
// RUK-01 (E06-Q05; jalons/ruk/modele-archi.md §3): with `apercu=page-publique`, the address is the public page of the
// brand, answered by its record in another tab: it mounts the preview alone, neither the record nor its journal.
// RUK-03b: with `apercu=profil-anonyme`, the anonymous profile of a creator, the same way.
export default async function AccountPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ apercu?: string | string[] }>;
}) {
  const { id } = await params;
  const { apercu } = await searchParams;
  if (apercu === "page-publique") {
    return <BrandPublicPage key={id} accountId={id} />;
  }
  if (apercu === "profil-anonyme") {
    return <CreatorAnonymousPage key={id} accountId={id} />;
  }
  return (
    <Suspense>
      <AccountScreen key={id} id={id} />
    </Suspense>
  );
}
