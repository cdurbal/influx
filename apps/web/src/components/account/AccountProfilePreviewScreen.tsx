"use client";

// The preview page of the profile (17 §2.6; jalons/ruf, commit 09, modele-archi.md §7): one address for both roles, the
// screen follows the real role of the session, never the address (RUBS-5, F0 Q7): « Ce que voit une marque » for a
// creator (07 RG104), « Ce que voit un créateur » for a brand (06 RG73). Any other role finds no such page.
import { BrandPreviewScreen } from "@/components/brand-profile/BrandPreviewScreen";
import { CreatorPreviewScreen } from "@/components/creator-profile/CreatorPreviewScreen";
import { useMember } from "@/components/member/member-context";

export function AccountProfilePreviewScreen() {
  const { me } = useMember();
  return me.role === "creator" ? (
    <CreatorPreviewScreen />
  ) : (
    <BrandPreviewScreen />
  );
}
