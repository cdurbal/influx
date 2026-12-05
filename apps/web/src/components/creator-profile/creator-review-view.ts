// What the review before publishing and « Mon profil » of a creator say (docs/mvp/17 §5.2; 07 RG4, RG50, RG87, RG90;
// jalons/ruf, commit 07, modele-po.md E03-Q22, modele-ux.md §3): the state of the line of each step, and the control a
// missing field leads to. Pure functions, unit-tested (tests/creator-profile-view.test.ts). What is missing is the
// API's `missingRequired`, never recomputed here (RU-33); « à enrichir » names the first optional field left empty,
// never an internal one. No amount, rate, net or price (D48, D78).
import type {
  CreatorNetworkLine,
  CreatorProfileResponse,
} from "@influx/contracts/creator-profile";
import { audienceControlIdOf } from "./creator-audience-view";
import { areFiguresStale, lineControlIdOf } from "./creator-networks-view";
import { missingOfStep, type CreatorStep } from "./creator-profile-steps";
import { controlIdOf, type RequiredCode } from "./creator-profile-view";

/** The optional fields a line may suggest, as keys of `creatorProfile.lines.enrichField`. */
export type EnrichField =
  | "secondaryTopics"
  | "tones"
  | "travelScope"
  | "reach"
  | "otherCountries"
  | "ages"
  | "genders"
  | "usageRights"
  | "maxExclusivity";

/** What the line of a step says: the first of these that holds (modele-ux.md §3); null while it cannot be told. */
export type ProfileLineState =
  | { kind: "toComplete" }
  | { kind: "stale"; networkCode: string; measuredAt: string }
  | { kind: "enrich"; field: EnrichField }
  | { kind: "complete" }
  | null;

type LineProfile = Pick<
  CreatorProfileResponse,
  | "missingRequired"
  | "secondaryTopics"
  | "tones"
  | "travelScope"
  | "usageRights"
  | "maxExclusivity"
>;

/** The main account, else the first line: the one the optional reach and audience are read on. */
export function mainLineOf(
  lines: readonly CreatorNetworkLine[],
): CreatorNetworkLine | undefined {
  return lines.find((line) => line.isPrimary) ?? lines[0];
}

/** The first optional field of a step left empty (modele-po.md E03-Q22), or null. */
function enrichOf(
  step: CreatorStep,
  profile: LineProfile,
  main: CreatorNetworkLine | undefined,
): EnrichField | null {
  const candidates: [EnrichField, boolean][] = [];
  if (step === 2) {
    candidates.push(
      ["secondaryTopics", profile.secondaryTopics.length === 0],
      ["tones", profile.tones.length === 0],
      ["travelScope", profile.travelScope === null],
    );
  } else if (step === 3 && main !== undefined) {
    candidates.push(["reach", main.avgReachPerPost === null]);
  } else if (step === 4 && main !== undefined) {
    candidates.push(
      ["otherCountries", main.audience.otherCountries.length === 0],
      ["ages", main.audience.ages.length === 0],
      ["genders", main.audience.genders.length === 0],
    );
  } else if (step === 5) {
    candidates.push(
      ["usageRights", profile.usageRights.length === 0],
      ["maxExclusivity", profile.maxExclusivity === null],
    );
  }
  return candidates.find(([, empty]) => empty)?.[0] ?? null;
}

/**
 * The state of the line of a step: something missing, figures past their 90 days (step 3, RG50), an optional field
 * left empty, else complete. `lines` is null while the networks are not read: steps 3 and 4 then say only what is
 * missing.
 */
export function profileLineStateOf(
  step: CreatorStep,
  profile: LineProfile,
  lines: readonly CreatorNetworkLine[] | null,
  now: Date,
): ProfileLineState {
  if (missingOfStep(step, profile.missingRequired).length > 0) {
    return { kind: "toComplete" };
  }
  if ((step === 3 || step === 4) && lines === null) {
    return null;
  }
  const held = lines ?? [];
  const main = mainLineOf(held);
  if (step === 3) {
    const stale = [...(main === undefined ? [] : [main]), ...held].find(
      (line) => areFiguresStale(line.figuresMeasuredAt, now),
    );
    if (stale !== undefined && stale.figuresMeasuredAt !== null) {
      return {
        kind: "stale",
        networkCode: stale.networkCode,
        measuredAt: stale.figuresMeasuredAt,
      };
    }
  }
  const field = enrichOf(step, profile, main);
  return field === null ? { kind: "complete" } : { kind: "enrich", field };
}

/**
 * The selector of the control a missing field leads to, once its step is drawn; null when the step has none to focus
 * (a value of the account, the star of the main account): the focus stays on the title of the step.
 */
export function controlOfMissing(
  code: RequiredCode,
  mainLineId: string | null,
): string | null {
  const byId = (id: string) => `#${id}`;
  switch (code) {
    case "headline":
    case "bio":
    case "primaryTopic":
    case "publicationLanguages":
    case "formats":
    case "availability":
      return byId(controlIdOf(code));
    case "networkLines":
      return "#creator-network-add";
    case "handle":
    case "profileUrl":
      return mainLineId === null
        ? null
        : byId(lineControlIdOf(mainLineId, code));
    case "followers":
    case "figuresDate":
      return mainLineId === null
        ? null
        : byId(lineControlIdOf(mainLineId, "followers"));
    case "mainAudienceCountry":
      return mainLineId === null
        ? null
        : byId(audienceControlIdOf(mainLineId, "mainCode"));
    case "mainAudienceShare":
      return mainLineId === null
        ? null
        : byId(audienceControlIdOf(mainLineId, "mainShare"));
    case "portfolio":
      return "[data-portfolio-drop]";
    case "residenceCountry":
    case "primaryAccount":
    case "accountVerified":
      return null;
  }
}
