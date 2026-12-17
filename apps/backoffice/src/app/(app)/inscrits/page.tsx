import { redirect } from "next/navigation";
import { Suspense } from "react";
import { AccountsScreen } from "@/components/AccountsScreen";
import { hrefOfSection } from "@/components/bo-nav";

// The registered members and their synchronisation (17b §3.11; 05 RG97 to RG100). The address of the failures filtered
// here before E21.1 leads to their queue, without carrying any filter over (RUK F0 1).
export default async function AccountsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  if ((await searchParams).syncState === "failed") {
    redirect(hrefOfSection("syncFailures"));
  }
  return (
    <Suspense>
      <AccountsScreen />
    </Suspense>
  );
}
