// What a link of what is missing leads to on « Mon profil » of a creator (docs/mvp/17 §5.2; 07 RG4, RG90; jalons/ruf,
// commit 07, fix-12, modele-ux.md §3): the main line of block 3, and the control a missing field focuses once its step
// is drawn. Pure functions, unit-tested (tests/creator-profile-view.test.ts). What is missing is the API's
// `missingRequired`, never recomputed here (RU-33). No amount, rate, net or price (D48, D78).
import type { CreatorNetworkLine } from "@influx/contracts/creator-profile";
import { audienceControlIdOf } from "./creator-audience-view";
import { lineControlIdOf } from "./creator-networks-view";
import { controlIdOf, type RequiredCode } from "./creator-profile-view";
import { checkControlIdOf } from "./network-check-view";

/** The main account, else the first line: the one the optional reach and audience are read on. */
export function mainLineOf(
  lines: readonly CreatorNetworkLine[],
): CreatorNetworkLine | undefined {
  return lines.find((line) => line.isPrimary) ?? lines[0];
}

/**
 * Where a missing field of steps 3 and 4 leads (D100, RG133; D107, RG150): `page`, the page of the main account (else of
 * the first line), its control focused; `list`, the list of the networks; null for every other field, which has no
 * network page.
 */
export function networkDestinationOfMissing(
  code: RequiredCode,
): "page" | "list" | null {
  switch (code) {
    case "handle":
    case "profileUrl":
    case "followers":
    case "figuresDate":
    // RUH-12 (B §7): « obtenez le code d'un de vos réseaux », on the page of the main account
    case "accountVerified":
    // RUH-R6c (D107, RG150): the audience of the main account, on its page of step 4
    case "mainAudienceCountry":
    case "mainAudienceShare":
      return "page";
    case "networkLines":
    case "primaryAccount":
      return "list";
    default:
      return null;
  }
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
    case "accountVerified":
      return mainLineId === null
        ? null
        : byId(checkControlIdOf(mainLineId, "getCode"));
    case "residenceCountry":
    case "primaryAccount":
      return null;
  }
}
