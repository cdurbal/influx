"use client";

// The page /campagnes/[id] (docs/mvp/17 §4.3, §5.6; jalons/l3d, commit 05): one address for both roles, the screen
// follows the real role, never the address (the pattern of CampaignsScreen): the wizard of a brand's campaign (RUG-02),
// the record of an open campaign for a creator (L3D, C6). The API answers "no such page" to the role it does not serve,
// for each of its routes (T14); the form still finds no page for a role that is neither. The step is the address's,
// read by the wizard itself (RUG-A §1).
import { useMember } from "@/components/member/member-context";
import { CampaignFormScreen } from "./CampaignFormScreen";
import { CampaignRecordScreen } from "./CampaignRecordScreen";

export function CampaignPageScreen({ id }: { id: string }) {
  const { me } = useMember();
  return me.role === "creator" ? (
    <CampaignRecordScreen id={id} />
  ) : (
    <CampaignFormScreen id={id} />
  );
}
