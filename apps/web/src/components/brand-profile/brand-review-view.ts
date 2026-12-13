// What « Mon profil de marque » and its notices say (docs/mvp/06 RG7, RG9, RG58; 17 §4.2; jalons/ruf, commit 09,
// modele-po.md E10-Q22, modele-ux.md §2, §3): the state of the line of each step, the fields whose change waits for
// the review, named. Pure functions, unit-tested (tests/brand-review-view.test.ts). What is missing is the API's
// `missingRequired`, never recomputed here (RU-33); « à enrichir » names the first optional field of the step left
// empty (the logo, the usage rights), never an internal one. Since jalons/ruh R7b, the brand's own page while its
// profile waits for the review, from its own profile's public fields alone. No amount, rate, net or price (D48, D78).
import type {
  BrandProfileResponse,
  PendingChange,
  PendingChangeField,
} from "@influx/contracts/brand-profile";
import type { CampaignBrandView } from "@influx/contracts/campaign-creator-view";
import { missingOfStep, type BrandStep } from "./brand-profile-steps";

/** The optional fields a line may suggest, as keys of `brandProfile.lines.enrichField`. */
export type BrandEnrichField = "logo" | "usageRights";

/** What the line of a step says: the first of these that holds; null while it cannot be told (the logo not read). */
export type BrandLineState =
  | { kind: "toComplete" }
  | { kind: "enrich"; field: BrandEnrichField }
  | { kind: "complete" }
  | null;

/**
 * The state of the line of a step: something missing, else the first optional field left empty, else complete.
 * `logoAdded` is null while the logo is not read: step 1 then says only what is missing.
 */
export function brandLineStateOf(
  step: BrandStep,
  profile: Pick<BrandProfileResponse, "missingRequired" | "usageRights">,
  logoAdded: boolean | null,
): BrandLineState {
  if (missingOfStep(step, profile.missingRequired).length > 0) {
    return { kind: "toComplete" };
  }
  if (step === 1) {
    if (logoAdded === null) {
      return null;
    }
    return logoAdded ? { kind: "complete" } : { kind: "enrich", field: "logo" };
  }
  if (step === 2 && profile.usageRights.length === 0) {
    return { kind: "enrich", field: "usageRights" };
  }
  return { kind: "complete" };
}

/** The key of `brandProfile` that names a field whose change waits for the review (06 RG9). */
const LABEL_KEY_OF_PENDING_FIELD: Readonly<Record<PendingChangeField, string>> =
  {
    companyName: "fields.companyName.label",
    logo: "logo.label",
    tagline: "fields.tagline.label",
    presentation: "fields.presentation.label",
    website: "fields.website.label",
    contactRole: "fields.contactRole.label",
    primarySector: "fields.primarySector.label",
  };

export function pendingFieldLabelKeyOf(field: PendingChangeField): string {
  return LABEL_KEY_OF_PENDING_FIELD[field];
}

/** The fields waiting for the review, each once, in the order the API gives them. */
export function pendingFieldsOf(
  changes: readonly PendingChange[],
): PendingChangeField[] {
  return [...new Set(changes.map((change) => change.field))];
}

/**
 * The brand's own page while its profile waits for the review (jalons/ruh R7b, recette 7, founder 2026-12-13): the
 * public fields of its own profile, read by its own route, in the shape of the public view a creator is served once it
 * is published (`campaignBrandViewSchema`, 06 RG74), and nothing else: never the website, the contact person, the
 * sign-in address, the completeness nor the references (D46, RU-23). Before the publication no badge, no year on
 * INFLUXX and no validated logo (its own deposit is read by its own route). Null outside `pending_review`: a draft is
 * not sent, a refused or suspended profile waits for nothing, and the preview keeps its empty state (06 RG73).
 */
export function ownBrandViewOf(
  profile: BrandProfileResponse,
): CampaignBrandView | null {
  if (profile.status !== "pending_review") {
    return null;
  }
  return {
    companyName: profile.companyName,
    tagline: profile.tagline,
    hasLogo: false,
    primarySector: profile.primarySector,
    secondarySectors: [...profile.secondarySectors],
    companySize: profile.companySize,
    country: profile.country,
    targetMarkets: [...profile.targetMarkets],
    workingLanguages: [...profile.workingLanguages],
    presentation: profile.presentation,
    topics: [...profile.topics],
    networks: [...profile.networks],
    formats: [...profile.formats],
    audienceCountries: [...profile.audienceCountries],
    usageRights: [...profile.usageRights],
    exclusivityBand: profile.exclusivityBand,
    collaborationRhythm: profile.collaborationRhythm,
    offersNonMonetary: profile.offersNonMonetary,
    contactRole: profile.contactRole,
    badge: null,
    firstPublishedYear: null,
  };
}
