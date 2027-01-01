// THE public projection of a creator: what a brand sees of him (docs/mvp/07 RG16, RG84, RG85, RG102 to
// RG104, CA4, CA5, CA47; 03 l. 253, 312; jalons/l2g/modele.md point 9; fiche L2G invariants 1, 12, 16).
// ONE module, the only place in apps/api that builds layer A of a creator: the preview of the creator
// (GET /v1/me/creator-profile/preview, tab "before") serves it as it is, and the brand's creator search
// (L3E) serves the same source, never a copy (RG104: the preview is exactly what the API serves). Never
// rebuilt in a browser. Its SQL: profiles.creator_layer_a() (0319), called by projection/repository.ts
// and by the door search.search_creators(), whose card the route shapes as `readLayerA()` does.
//
// Layer A (`readCreatorPublicProjection`) reads the layer-A tables alone: the storefront
// (creator_public_profiles), its lists, creator_public_networks, creator_public_audience, the APPROVED
// visuals of profiles.portfolio_items (id, order, caption) and the level and date of the badges of the
// projected lines. It never reads creator_social_accounts, creator_identities nor identity.accounts, and
// serves neither `public_ref`, `social_account_id`, an account identifier, a handle, a URL, an exact
// figure, the completeness, the status (but `published`) nor the region (RG37, Lot 3). No price, rate,
// net nor currency exists in it (D48, D78, RG103). Each line carries the provenance of its figures and their day
// (04 RG-CONF02; SAD): `declared`, `agent_observed`, or `official_api` / `official_api_stale`, written by the
// database from an official audience badge (0457) and read as they are; only a declared line may be undated. A
// dimension of the audience the creator does not share is absent from the projection (0457), served `null` or
// left out as a value never typed is (RG-CONF11): never told apart.
// - A projected line is a LISTED one (listed_at, modele point 6); a profile never published shows the
//   lines its publication would list, every one of them (0244 lists them all). EC-L2G-09-2.
// - The visuals are the approved ones in the creator's order, numbered 1 to n: the card shows the first
//   three (RG84), none: no image (CA47); a pending visual, a replacement waiting, a refused or withdrawn
//   one is never in it (TM5.5, RG81: the old approved one stays served until the new one is approved).
// - Rights, at Lot 2: the session's own account only. influx_advertiser holds no right on any of these
//   tables (fiche invariant 1, T9.6); the badges are read with the caller's rights (EC-L2G-09-1:
//   `profiles.read_creator_public_badges()` waits for its first reader that is not the owner, Lot 3).
//   Lot 3 (0319): the brand still holds no right on them; the door's owner reads them for its cards.
//
// The "after" tab (`readCreatorPreview`) is the same projection plus the layer I of the projected lines
// (handle, URL, exact figures) and the exact audience of each line (D110 B4; `audienceShares` of the
// main one kept), read from the session of the creator himself (0217 owner policies); what a brand reads
// after an introduction is Lot 4. An exact share is shown only for a dimension the projection of its line
// serves (SAD, 04 RG-CONF08): the consent rule stays in the database, none is computed here.
// D110 (0350, 0351; C3): the OPENED profile and the preview carry the audience of each line in share
// bands (`creatorProfileProjectionSchema`); the card of the search, the selections and the backoffice's
// anonymous view keep the card without it (`searchCardProjectionOf`, `readCreatorPublicProjection`).
// SAH 03 (0465, sah/donnees.md §1, §2): the preview carries `scores` beside its two tabs, the layer A scores of
// his storefront read by profiles.creator_open_scores() (the opened profile's read) and mapped by
// `layerAScoresOf` (score-views.ts), never his own provisional view nor a second mapping.
import { PORTFOLIO_MAX_ITEMS } from "@influx/contracts/creator-portfolio";
import {
  creatorProfileNetworkSchema,
  creatorProfileProjectionSchema,
  creatorProjectionBeforeSchema,
  creatorProjectionNetworkSchema,
  creatorProjectionVisualSchema,
  type CreatorPreviewResponse,
  type CreatorProfileNetwork,
  type CreatorProjectionAudienceShare,
  type CreatorProjectionLineAudience,
  type CreatorProfileProjection,
  type CreatorProjectionBefore,
  type CreatorProjectionIdentifiedNetwork,
  type CreatorProjectionNetwork,
} from "@influx/contracts/creator-projection";
import * as z from "zod";
import type { Transaction } from "../../../db/index.ts";
import { layerAScoresOf } from "../../social/score-views.ts";
import {
  readProjectionLayerA,
  readProjectionLayerI,
  readProjectionLineAudiences,
  readProjectionOpenScores,
  type ProjectedLineRow,
  type ProjectionLayerARow,
} from "./projection/repository.ts";

/** Layer A of one creator, and whether a brand can see it now (07 RG5: published only). */
export type CreatorPublicProjection = {
  published: boolean;
  projection: CreatorProjectionBefore;
};

/** Layer A with its projected lines, their keys kept inside this module. */
type LayerA = CreatorPublicProjection & { lines: ProjectedLineRow[] };

/** A line as layer A serves it: its key dropped. */
function layerAOf(
  line: ProjectedLineRow,
): CreatorProjectionBefore["networks"][number] {
  const { lineKey, ...network } = line;
  void lineKey;
  return network;
}

/** Layer A as its one SQL source returns it (profiles.creator_layer_a), its status and lines apart. */
type LayerAFields = Omit<ProjectionLayerARow, "status" | "lines">;

/** Layer A with lines of the given shape: the card's (no audience) or the opened profile's (D110). */
type ProjectionWith<Network> = Omit<CreatorProjectionBefore, "networks"> & {
  networks: Network[];
};

/** The provenance of a line's figures and their day, as layer A serves them (04 RG-CONF02). */
type DatedLine = Pick<
  CreatorProjectionNetwork,
  "figuresSource" | "figuresMeasuredAt"
>;

/**
 * Every line served carries its source and its date (04 RG-CONF02, fiche SAD invariant 9): only a declared line
 * may be undated (the CHECK of creator_public_networks). Another answer fails here (a 500), never served.
 */
function assertDatedProvenance(networks: readonly DatedLine[]): void {
  for (const network of networks) {
    if (
      network.figuresSource !== "declared" &&
      network.figuresMeasuredAt === null
    ) {
      throw new Error(
        `layer A: an undated line of source ${network.figuresSource}`,
      );
    }
  }
}

/**
 * THE mapping of layer A (07 RG104): the preview of the creator, the card of the brand's search (L3E) and
 * the opened profile (D110) all pass through it, so that what a brand is served is exactly what the preview
 * shows; generic on the line alone, so that the mapping of the rest is written once.
 */
function projectionOf<Network extends DatedLine>(
  row: LayerAFields,
  networks: Network[],
): ProjectionWith<Network> {
  assertDatedProvenance(networks);
  return {
    alias: row.alias,
    headline: row.headline,
    bio: row.bio,
    primaryTopic: row.primary_topic,
    secondaryTopics: row.secondary_topics,
    tones: row.tones,
    publicationLanguages: row.publication_languages,
    residenceCountry: row.residence_country,
    travelScope: row.travel_scope,
    collaborationExperience: row.collaboration_experience,
    mainAudienceCountry: row.main_audience_country,
    mainAudienceShareBand: row.main_audience_share_band,
    audienceGenderBand: row.audience_gender_band,
    audienceBands: row.audience_bands,
    formats: row.formats,
    usageRights: row.usage_rights,
    deliveryLead: row.delivery_lead,
    maxExclusivity: row.max_exclusivity,
    acceptsNonMonetary: row.accepts_non_monetary,
    availability: row.availability,
    firstPublishedMonth: row.first_published_month,
    networks,
    // 1 to n among the approved ones: no gap tells a brand that a visual waits or was refused
    visuals: row.visuals.map((visual, index) => ({
      id: visual.id,
      order: index + 1,
      caption: visual.caption,
    })),
  };
}

async function readLayerA(
  tx: Transaction,
  accountId: string,
): Promise<LayerA | null> {
  const row = await readProjectionLayerA(tx, accountId);
  if (row === null) {
    return null;
  }
  return {
    published: row.status === "published",
    lines: row.lines,
    projection: projectionOf(row, row.lines.map(layerAOf)),
  };
}

const S = creatorProjectionBeforeSchema.shape;

/**
 * The creator of a card of search.search_creators() (0320, modele §2): profiles.creator_layer_a()
 * without its status nor the key of a line, checked WHOLE and strict (a key more, a key less: a 500,
 * never served), then shaped by `projectionOf()` as the preview is.
 */
const searchCardLayerASchema = z.strictObject({
  alias: S.alias,
  headline: S.headline,
  bio: S.bio,
  primary_topic: S.primaryTopic,
  residence_country: S.residenceCountry,
  travel_scope: S.travelScope,
  collaboration_experience: S.collaborationExperience,
  main_audience_country: S.mainAudienceCountry,
  main_audience_share_band: S.mainAudienceShareBand,
  audience_gender_band: S.audienceGenderBand,
  delivery_lead: S.deliveryLead,
  max_exclusivity: S.maxExclusivity,
  accepts_non_monetary: S.acceptsNonMonetary,
  availability: S.availability,
  first_published_month: S.firstPublishedMonth,
  secondary_topics: S.secondaryTopics,
  tones: S.tones,
  publication_languages: S.publicationLanguages,
  formats: S.formats,
  usage_rights: S.usageRights,
  audience_bands: S.audienceBands,
  lines: z.array(creatorProjectionNetworkSchema),
  visuals: z
    .array(
      z.strictObject({
        id: z.uuid(),
        caption: creatorProjectionVisualSchema.shape.caption,
      }),
    )
    .max(PORTFOLIO_MAX_ITEMS),
});

/**
 * Layer A of a creator as the brand's search serves it (07 RG104; l3e/modele.md §2): the door's own
 * read of the one SQL source, through the one mapping of this module, checked by the contract.
 */
export function searchCardProjectionOf(
  value: unknown,
): CreatorProjectionBefore {
  const row = searchCardLayerASchema.parse(value);
  return creatorProjectionBeforeSchema.parse(projectionOf(row, row.lines));
}

/**
 * The creator of search.open_creator_profile() (0351, D110): the card, each line with its audience in share
 * bands (null when nothing of it is served), checked WHOLE and strict as the card is, then shaped by the same
 * `projectionOf()`.
 */
const searchProfileLayerASchema = searchCardLayerASchema.extend({
  lines: z.array(creatorProfileNetworkSchema),
});

/** The opened profile as the brand's door serves it (D110 amends 10 RG50): never the card of the search. */
export function searchProfileProjectionOf(
  value: unknown,
): CreatorProfileProjection {
  const row = searchProfileLayerASchema.parse(value);
  return creatorProfileProjectionSchema.parse(projectionOf(row, row.lines));
}

/**
 * Layer A of the creator `accountId` (07 RG102 « avant »), or null when he holds no storefront. The
 * search of Lot 3 calls this function as it is.
 */
export async function readCreatorPublicProjection(
  tx: Transaction,
  accountId: string,
): Promise<CreatorPublicProjection | null> {
  const layerA = await readLayerA(tx, accountId);
  return layerA === null
    ? null
    : { published: layerA.published, projection: layerA.projection };
}

/**
 * The exact shares of a line, kept for the dimensions its projected audience holds: a dimension the
 * projection no longer serves (not shared, 0457) is not shown.
 */
function sharesOfServedDimensions(
  shares: readonly CreatorProjectionAudienceShare[],
  audience: CreatorProjectionLineAudience | null,
): CreatorProjectionAudienceShare[] {
  if (audience === null) {
    return [];
  }
  const served: Record<CreatorProjectionAudienceShare["dimension"], boolean> = {
    country:
      audience.mainCountry !== null ||
      audience.bands.some((band) => band.dimension === "country"),
    age: audience.bands.some((band) => band.dimension === "age"),
    gender: audience.genderBand !== null,
  };
  return shares.filter((share) => served[share.dimension]);
}

/**
 * The two tabs of the preview of the session's own account (07 RG104): "before" is the opened profile as a
 * brand would be served it (each line with its audience in share bands, D110); "after" adds the layer I of
 * the same lines and the exact audience of each one (B4), `audienceShares` keeping the main one's. Null when
 * the account holds no storefront.
 */
export async function readCreatorPreview(
  tx: Transaction,
  accountId: string,
): Promise<CreatorPreviewResponse | null> {
  const layerA = await readLayerA(tx, accountId);
  if (layerA === null) {
    return null;
  }
  // the audience of each projected line, joined by its key as the door joins it (0351)
  const audiences = await readProjectionLineAudiences(tx, accountId);
  const profileLines: { lineKey: string; network: CreatorProfileNetwork }[] =
    layerA.lines.map((projected) => ({
      lineKey: projected.lineKey,
      network: {
        ...layerAOf(projected),
        audience: audiences[projected.lineKey] ?? null,
      },
    }));
  const before = creatorProfileProjectionSchema.parse({
    ...layerA.projection,
    networks: profileLines.map(({ network }) => network),
  });
  // every line of the account; only the projected ones are kept
  const layerI = new Map(
    (await readProjectionLayerI(tx, accountId)).map((line) => [
      line.lineKey,
      line,
    ]),
  );
  const networks: CreatorProjectionIdentifiedNetwork[] = profileLines.map(
    ({ lineKey, network }) => {
      const line = layerI.get(lineKey);
      // 08 RG19, RG40: an observed or official line shows no declared value as its exact figure (EC-L2G-09-3,
      // extended by SAD to official_api and official_api_stale)
      const declared = network.figuresSource === "declared";
      return {
        ...network,
        handle: line?.handle ?? null,
        profileUrl: line?.profileUrl ?? null,
        followersCount: declared ? (line?.followersCount ?? null) : null,
        postsLast30Days: declared ? (line?.postsLast30Days ?? null) : null,
        avgCommentsPerPost: declared
          ? (line?.avgCommentsPerPost ?? null)
          : null,
        avgReachPerPost: declared ? (line?.avgReachPerPost ?? null) : null,
        // D110 B4: the exact shares of this line, as for the main one (the rule of the figures is unchanged)
        audienceShares: sharesOfServedDimensions(
          line?.shares ?? [],
          network.audience,
        ),
      };
    },
  );
  const main = networks.find((network) => network.isPrimary);
  return {
    published: layerA.published,
    before,
    after: {
      ...before,
      networks,
      audienceShares: main?.audienceShares ?? [],
    },
    // SAH 03 (sah/donnees.md §1, §2; SAFS-2): the layer A scores of his own storefront, the read of the
    // opened profile and its one mapping, one key for both tabs (never his own provisional view)
    scores: layerAScoresOf(await readProjectionOpenScores(tx, accountId)),
  };
}
