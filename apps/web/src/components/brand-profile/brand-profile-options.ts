// The choices of the lists of "mon profil de marque", labelled in the language of the page
// (docs/mvp/06 RG26: the labels come from the translation files, never from the database). The codes
// still active come from the API (`references`); a code without a label shows as itself, which the
// parity test between the base and brand-profile.json keeps from happening (L2B commit 10). The sectors
// are sorted in the language of the page (E10.1-CA10; no group of regulated sectors, the profile is not
// served it: ruf/modele-archi.md §8), and a format belongs to the network its code begins with (C46).
import {
  COLLABORATION_RHYTHMS,
  COMPANY_SIZE_BANDS,
  CONTACT_ROLES,
  EXCLUSIVITY_BANDS,
  type BrandProfileReferences,
} from "@influx/contracts/brand-profile";
import type { useTranslations } from "next-intl";
import type { ChoiceOption } from "@/components/member/ui/choice-option";
import { getLocalizedCountryOptions } from "@/content/country-codes";

type Translator = ReturnType<typeof useTranslations<"brandProfile">>;

function labelled(
  t: Translator,
  group: string,
  codes: readonly string[],
): ChoiceOption[] {
  return codes.map((code) => {
    const key = `${group}.${code}` as Parameters<Translator>[0];
    return { code, label: t.has(key) ? t(key) : code };
  });
}

export type ProfileOptions = {
  sectors: ChoiceOption[];
  topics: ChoiceOption[];
  networks: ChoiceOption[];
  formats: ChoiceOption[];
  usageRights: ChoiceOption[];
  countries: ChoiceOption[];
  languages: ChoiceOption[];
  companySizes: ChoiceOption[];
  exclusivities: ChoiceOption[];
  rhythms: ChoiceOption[];
  contactRoles: ChoiceOption[];
};

export function profileOptionsOf(
  t: Translator,
  locale: string,
  references: BrandProfileReferences,
): ProfileOptions {
  const active = new Set(references.countries);
  const collator = new Intl.Collator(locale, { sensitivity: "base" });
  return {
    sectors: labelled(t, "reference.sector", references.sectors).sort(
      (first, second) => collator.compare(first.label, second.label),
    ),
    topics: labelled(t, "reference.topic", references.topics),
    networks: labelled(t, "reference.network", references.networks),
    formats: labelled(t, "reference.format", references.formats),
    // `none` is no right: it is the empty list (L2-amend), never a box to tick.
    usageRights: labelled(
      t,
      "reference.usage_right",
      references.usageRights.filter((code) => code !== "none"),
    ),
    countries: getLocalizedCountryOptions(locale)
      .filter((country) => active.has(country.code))
      .map((country) => ({ code: country.code, label: country.name })),
    languages: labelled(t, "workingLanguage", references.languages),
    companySizes: labelled(t, "companySize", COMPANY_SIZE_BANDS),
    exclusivities: labelled(t, "exclusivity", EXCLUSIVITY_BANDS),
    rhythms: labelled(t, "rhythm", COLLABORATION_RHYTHMS),
    contactRoles: labelled(t, "contactRole", CONTACT_ROLES),
  };
}

/**
 * The network of a format (ruf/modele-archi.md §4; P E10-Q6): the longest code of `references.networks` the code of the
 * format begins with, followed by `_` (the database holds the same rule, `formats_network_prefix`, 0201); null for a
 * format of no network (UGC, content delivered to the brand). No field of the API carries it.
 */
export function networkOfFormat(
  format: string,
  networks: readonly string[],
): string | null {
  let found: string | null = null;
  for (const network of networks) {
    if (
      format.startsWith(`${network}_`) &&
      (found === null || network.length > found.length)
    ) {
      found = network;
    }
  }
  return found;
}

/**
 * The formats of a list that the brand can see, and so that the autosave may send (P E10-Q6, RU-32): those of a network
 * ticked, and those of no network (UGC). The formats of a network unticked stay in the draft, hidden, never sent.
 */
export function visibleFormats(
  formats: readonly string[],
  ticked: readonly string[],
  networks: readonly string[],
): string[] {
  return formats.filter((format) => {
    const network = networkOfFormat(format, networks);
    return network === null || ticked.includes(network);
  });
}

/** One group of formats of C46: a network ticked, or the UGC group (`network` null). */
export type FormatGroup = {
  network: string | null;
  formats: ChoiceOption[];
};

/**
 * The groups C46 shows (E10.2-S03, P E10-Q6): one per network ticked, in the order of the networks, then the UGC group,
 * shown as soon as a network is ticked or a UGC format is chosen. A network without a format of its own has no group.
 */
export function formatGroupsOf(
  formats: readonly ChoiceOption[],
  networks: readonly ChoiceOption[],
  ticked: readonly string[],
  chosen: readonly string[],
): FormatGroup[] {
  const codes = networks.map((network) => network.code);
  const groups: FormatGroup[] = networks
    .filter((network) => ticked.includes(network.code))
    .map((network) => ({
      network: network.code,
      formats: formats.filter(
        (format) => networkOfFormat(format.code, codes) === network.code,
      ),
    }))
    .filter((group) => group.formats.length > 0);
  const ugc = formats.filter(
    (format) => networkOfFormat(format.code, codes) === null,
  );
  const ugcChosen = ugc.some((format) => chosen.includes(format.code));
  if (ugc.length > 0 && (groups.length > 0 || ugcChosen)) {
    groups.push({ network: null, formats: ugc });
  }
  return groups;
}
