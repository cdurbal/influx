import { Suspense } from "react";
import { CampaignCreatorViewPage } from "@/components/CampaignCreatorViewPage";
import { CampaignRecordScreen } from "@/components/CampaignRecordScreen";
import { CREATOR_VIEW_PARAM } from "@/components/campaign-record-page-view";

// The record of a campaign for an agent, under the accounts (09 RG1, RG8, RG9, RG93, RG94; 17b §3.5 block 4, §3.8;
// L3C-09). The id is the campaign's, checked by apps/api; the client refuses to call with anything but a UUID.
// The screen is keyed by the campaign, so that a link from one record to another starts from a clean state.
// RUK-04 (E17-Q03; jalons/ruk/modele-archi.md §3): with `apercu=vue-createur`, the address is the campaign as a
// creator reads it, answered by its record in another tab: it mounts the preview alone, neither record nor journal.
export default async function CampaignRecordPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ apercu?: string | string[] }>;
}) {
  const { id } = await params;
  const { apercu } = await searchParams;
  if (apercu === CREATOR_VIEW_PARAM) {
    return <CampaignCreatorViewPage key={id} campaignId={id} />;
  }
  return (
    <Suspense>
      <CampaignRecordScreen key={id} id={id} />
    </Suspense>
  );
}
