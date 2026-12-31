// What the panel of the demographic consents says and offers, decided outside the component (docs/social-apis/04
// RG-CONF04 to RG-CONF10, CL-C1, CL-C2; archives/jalons/sae/modele.md §3; D116): the four switches in a fixed order, the state of
// each in words, the one that cannot be offered, the notice of the data imported in private mode, the effect of the
// country on the search. Pure functions, no browser, no text: a result names a key of `creatorProfile.audience.sharing.*`.
// No demographic value is read or kept here, only whether a dimension is shared and whether the network served it.
import {
  AUDIENCE_SHARING_DIMENSIONS,
  CURRENT_AUDIENCE_SHARING_LABEL_VERSION,
  type AudienceSharingConsent,
  type AudienceSharingConsentsBody,
  type AudienceSharingDimension,
  type SocialProviderPublic,
} from "@influx/contracts/social";

/** The word of a dimension in the keys (`audience.sharing.<word>`). */
export type SharingWord = "country" | "age" | "gender" | "other";

/** How a state is written: shared (`on`), private (`off`), or shared and waiting for the network (`pending`, CL-C1). */
export type SharingState = "on" | "off" | "pending";

/** The neutral reason a switch is unavailable, or the one added to a state that waits (RG-CONF24). */
export type SharingReason = "notOffered" | "permission";

export const SHARING_WORDS: Readonly<
  Record<AudienceSharingDimension, SharingWord>
> = {
  audience_country: "country",
  audience_age: "age",
  audience_gender: "gender",
  audience_other: "other",
};

/** The field of the body that names a dimension: one per switch, never two in one call (SADT-3). */
const BODY_FIELDS = {
  audience_country: "audienceCountry",
  audience_age: "audienceAge",
  audience_gender: "audienceGender",
  audience_other: "audienceOther",
} as const satisfies Record<
  AudienceSharingDimension,
  keyof Omit<AudienceSharingConsentsBody, "labelVersion">
>;

export type SharingRow = {
  dimension: AudienceSharingDimension;
  word: SharingWord;
  shared: boolean;
  state: SharingState;
  /** True when the switch cannot be moved: the network does not offer the dimension and it is private. */
  disabled: boolean;
  reason: SharingReason | null;
};

/** The dimensions that the demographic reading of a provider can serve (capabilities, `audience_other` never). */
function offeredByProvider(
  providers: readonly SocialProviderPublic[],
  networkCode: string,
  dimension: AudienceSharingDimension,
): boolean {
  if (dimension === "audience_other") {
    // stored and never projected: no network serves it at this stage (sad/modele.md §3)
    return false;
  }
  const provider = providers.find((found) => found.networkCode === networkCode);
  if (provider === undefined) {
    // no provider for this network: the audience is the creator's own, typed by hand (D116)
    return true;
  }
  const { demographics } = provider.capabilities;
  if (dimension === "audience_country") {
    return demographics.country;
  }
  return dimension === "audience_age" ? demographics.age : demographics.gender;
}

/** The state in words of one consent (modele §3): private; shared; or shared and waiting for the network's data. */
export function sharingStateOf(consent: AudienceSharingConsent): SharingState {
  if (!consent.isSharedWithBrands) {
    return "off";
  }
  if (!consent.includesOfficialApi) {
    return "on";
  }
  return consent.apiAvailability === "available" ? "on" : "pending";
}

/**
 * The four switches of a line, in the order of the contract. A dimension the network does not offer is unavailable
 * unless it is shared: a creator can always withdraw (RG-CONF08), so a shared switch is never blocked.
 */
export function sharingRowsOf(
  consents: readonly AudienceSharingConsent[],
  providers: readonly SocialProviderPublic[],
  networkCode: string,
): SharingRow[] {
  return AUDIENCE_SHARING_DIMENSIONS.flatMap((dimension) => {
    const consent = consents.find((found) => found.dimension === dimension);
    if (consent === undefined) {
      return [];
    }
    const state = sharingStateOf(consent);
    const offered = offeredByProvider(providers, networkCode, dimension);
    const disabled = !offered && !consent.isSharedWithBrands;
    let reason: SharingReason | null = null;
    if (disabled) {
      reason = "notOffered";
    } else if (
      state === "pending" &&
      consent.apiAvailability === "permission_denied"
    ) {
      reason = "permission";
    }
    return [
      {
        dimension,
        word: SHARING_WORDS[dimension],
        shared: consent.isSharedWithBrands,
        state,
        disabled,
        reason,
      },
    ];
  });
}

/**
 * CL-C2: the data imported in private mode is told while an official reading of the country, the age or the gender
 * exists and none of these three is shared from it. Nothing is ever switched on by the screen (RG-CONF05, D116).
 */
export function isPrivateImportNoticeShown(
  consents: readonly AudienceSharingConsent[],
): boolean {
  const demographic = consents.filter(
    (consent) => consent.dimension !== "audience_other",
  );
  return (
    demographic.some((consent) => consent.apiAvailability !== null) &&
    demographic.every((consent) => !consent.includesOfficialApi)
  );
}

/** RG-CONF09: the effect of a private country on the search is told on the main line only, while it is private. */
export function isF6NoticeShown(
  isPrimary: boolean,
  rows: readonly SharingRow[],
): boolean {
  const country = rows.find((row) => row.dimension === "audience_country");
  return isPrimary && country !== undefined && !country.shared;
}

/** The body of one gesture: the one dimension acted on and the version of the label shown (SADT-3, SADS-5). */
export function sharingBodyOf(
  dimension: AudienceSharingDimension,
  shared: boolean,
): AudienceSharingConsentsBody {
  return {
    [BODY_FIELDS[dimension]]: shared,
    labelVersion: CURRENT_AUDIENCE_SHARING_LABEL_VERSION,
  };
}
