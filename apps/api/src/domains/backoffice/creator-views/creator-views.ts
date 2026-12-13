// The read-only previews of the backoffice: what a creator reads of a brand or of a campaign, and what a
// brand reads of a creator (RUD-07; jalons/rud/modele-archi.md §7 E05-Q05, E05b-Q7, E05b-Q13, E06-Q05,
// E17-Q03, §9 RU-24; modele-secu.md S-6, RUD-T07.7, RUD-T07.8). Each is built by THE module that serves
// it to the member, never a copy: brandPublicViewOf() (profiles/brand-public-view.ts) for a brand, the
// public projection (profiles/creator/public-projection.ts) for a creator, the snapshot as it is for a
// campaign. Never the contact person, the website, the status of a storefront nor the key of a line; no
// link to apps/web. Each read rides on the journal of the route that serves it.
import type { RevisionValue } from "@influx/contracts/backoffice-queues";
import {
  campaignSnapshotSchema,
  type CampaignBrandView,
  type CampaignCreatorView,
} from "@influx/contracts/campaign-creator-view";
import {
  creatorProjectionBeforeSchema,
  type CreatorProjectionBefore,
} from "@influx/contracts/creator-projection";
import type { Transaction } from "../../../db/index.ts";
import {
  brandPublicViewOf,
  publishedBrandPublicRowOf,
  type PublishedBrandPublicRow,
} from "../../profiles/brand-public-view.ts";
import { readCreatorPublicProjection } from "../../profiles/creator/public-projection.ts";
import type { EntryView, LogoRow } from "../queues/repository.ts";
import {
  readCurrentSnapshotOf,
  readPublishedBrandPublicRowOf,
} from "./repository.ts";

/** E06-Q05, E17-Q03: the public view of the PUBLISHED profile of a brand, null otherwise. */
export async function brandPublicViewForAgent(
  tx: Transaction,
  accountId: string,
): Promise<CampaignBrandView | null> {
  const row = await readPublishedBrandPublicRowOf(tx, accountId);
  // checked whole and strict, as a door's row is, before the one mapping
  return row === null
    ? null
    : brandPublicViewOf(publishedBrandPublicRowOf(row));
}

/**
 * E06-Q05 (S-6): layer A of a creator as a brand reads it (tab « before »), by THE module of the
 * projection, null unless the storefront is published (a brand reads no other); checked strict, so that
 * neither the status nor the key of a line leaves apps/api (S-6 (3)). Its visuals are identifiers alone
 * (modele-archi.md §7 E06-Q05, EC-RUD-07-4): the record lists no caption (RU-42, RUD-T03.2), the bytes go
 * through the journaled door of 0335.
 */
export async function creatorAnonymousViewForAgent(
  tx: Transaction,
  accountId: string,
): Promise<CreatorProjectionBefore | null> {
  const layerA = await readCreatorPublicProjection(tx, accountId);
  if (layerA === null || !layerA.published) {
    return null;
  }
  const { projection } = layerA;
  return creatorProjectionBeforeSchema.parse({
    ...projection,
    visuals: projection.visuals.map(({ id, order }) => ({
      id,
      order,
      caption: null,
    })),
  });
}

/**
 * E17-Q03: the CURRENT snapshot of a campaign as it is served to the creators, and the public view of its
 * brand; null before the first publication. Its photos are those of the snapshot (D99, 0341), [] for one
 * published before 0341 (EC-RUG-fix-9-5); their bytes go through the journaled door of 0341.
 */
export async function campaignCreatorViewForAgent(
  tx: Transaction,
  campaignId: string,
): Promise<{
  campaign: CampaignCreatorView;
  brand: CampaignBrandView | null;
} | null> {
  const snapshot = await readCurrentSnapshotOf(tx, campaignId);
  if (snapshot === null) {
    return null;
  }
  return {
    campaign: campaignSnapshotSchema.parse(snapshot.payload),
    brand: await brandPublicViewForAgent(tx, snapshot.advertiserAccountId),
  };
}

/** A pending revision as queue 1 reads it (queues/repository.ts). */
type PendingValue = { fieldCode: string; proposed: RevisionValue };

/**
 * E05-Q05, E05b-Q13: the profile of an entry of queue 1 as a creator would read it once published, read
 * only: the live row where each pending revision REPLACES its value (the inverse of `validatedOf` in
 * queues-routes.ts), the badge in force, a logo active or in review (modele-archi.md §7, as written). The
 * contact block is never read into it; the website is dropped by the mapping (RU-23).
 */
export function brandCreatorPreviewOf(
  view: Pick<EntryView, "account" | "profile" | "firstPublishedYear">,
  pending: readonly PendingValue[],
  logos: readonly LogoRow[],
  badgeGrantedAt: string | null,
): CampaignBrandView {
  const { profile } = view;
  const row: PublishedBrandPublicRow = {
    legal_name: profile.brandName,
    country: view.account.countryCode,
    primary_sector_code: profile.primarySector,
    company_size_band: profile.companySize,
    website_domain: profile.websiteDomain,
    presentation: profile.presentation,
    tagline: profile.tagline,
    exclusivity_band: profile.exclusivityBand,
    collaboration_rhythm: profile.collaborationRhythm,
    offers_non_monetary: profile.offersNonMonetary,
    contact_role: profile.contactRole,
    has_logo: logos.some(
      (logo) => logo.state === "active" || logo.state === "in_review",
    ),
    badge_granted_at: badgeGrantedAt,
    // D106: the year of the first publication as the base computes it (null before it)
    first_published_year: view.firstPublishedYear,
    ...profile.lists,
  };
  for (const { fieldCode, proposed } of pending) {
    if (proposed.kind !== "text") {
      // the logo: its presence is read above, active or in review
      continue;
    }
    switch (fieldCode) {
      case "advertiser.brand_name":
        // the trading name is never removed (06 RG2): a removal keeps the validated one
        if (proposed.text !== null) row.legal_name = proposed.text;
        break;
      case "advertiser.presentation":
        row.presentation = proposed.text;
        break;
      case "advertiser.tagline":
        row.tagline = proposed.text;
        break;
      case "advertiser.website_domain":
        row.website_domain = proposed.text;
        break;
      case "advertiser.contact_role":
        row.contact_role = proposed.text;
        break;
      case "advertiser.primary_sector":
        row.primary_sector_code = proposed.text;
        break;
    }
  }
  return brandPublicViewOf(publishedBrandPublicRowOf(row));
}
