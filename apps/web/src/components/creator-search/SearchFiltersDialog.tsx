"use client";

// The dialog of all the criteria of M4 (docs/mvp/10 RG6, RG11, RG12, RG17; 22-refonte-ux-ui/ecrans/E02 §3 S36 to S45;
// jalons/ruh A §2, M §1, P E02-Q2, E02-Q11, E02-Q12), on the dialog of the platform (C28): the seven facets open at
// the pilot (F12 is suspended while D78 holds), applied together by « Voir les résultats » (a search is one page of
// the bucket of the account, so a draft never searches on its own; closing without it gives the draft up). There is
// NO free text: a line, visible at the opening, says why (RG6). A facet the base closed never appears; the codes
// offered are the active ones of the reference lists, the words the front's. The countries of F6 are chosen in a
// tag picker, 20 at most (D105: 249 boxes would be unusable); the share of its audience is asked once one is chosen (M §1). The
// publication languages of F8 too: every active language the base serves (`publicationLanguages`, D105), never the two
// working languages of the brand. The dialog holds a draft of the criteria and nothing else: the applied ones
// are the address's (creator-search-view.ts).
import type { BrandProfileReferences } from "@influx/contracts/brand-profile";
import type { CreatorSearchFilters } from "@influx/contracts/creator-search";
import { useLocale } from "next-intl";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Button } from "@/components/member/ui/Button";
import {
  ChoiceGroup,
  type ChoiceGroupOption,
} from "@/components/member/ui/ChoiceGroup";
import { FiltersDialog } from "@/components/member/ui/FiltersDialog";
import { Notice } from "@/components/member/ui/Notice";
import { Skeleton } from "@/components/member/ui/Skeleton";
import { TagPicker } from "@/components/member/ui/TagPicker";
import type { ChoiceOption } from "@/components/member/ui/choice-option";
import { languageOptionsOf } from "@/components/creator-profile/creator-profile-options";
import { getLocalizedCountryOptions } from "@/content/country-codes";
import {
  AUDIENCE_BAND_CODES,
  BADGE_CODES,
  SHARE_BAND_CODES,
  COUNTRIES_MAX,
  LANGUAGES_MAX,
  countriesOf,
  criteriaCountOf,
  criterionValueLabel,
  facetCountOf,
  filterGroupIdOf,
  listOf,
  sameFilters,
  withCountries,
  withList,
  withoutFacet,
  type ListFacet,
  type PillFacet,
  type SearchLabels,
} from "./creator-search-view";
import type { SourceState } from "./use-search-sources";

export function SearchFiltersDialog({
  open,
  onClose,
  focusFacet,
  filters,
  references,
  labels,
  onApply,
  onClear,
  onReload,
}: {
  open: boolean;
  /** The cross, `Échap` and the backdrop: the draft is given up, nothing is searched. */
  onClose: () => void;
  /** The facet whose pill opened the dialog: its group takes the focus (E02-Q11); else the title. */
  focusFacet: PillFacet | null;
  /** The criteria applied: the draft starts from them at each opening. */
  filters: CreatorSearchFilters;
  references: SourceState<BrandProfileReferences>;
  labels: SearchLabels;
  onApply: (filters: CreatorSearchFilters) => void;
  onClear: () => void;
  onReload: () => void;
}) {
  const locale = useLocale();
  const t = labels.text;
  const [draft, setDraft] = useState<CreatorSearchFilters>(filters);
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setDraft(filters);
    }
  }
  const ready = references.phase === "ready" ? references.value : null;
  // The pill that opened the dialog aims at one group: its first control takes the focus once the dialog has shown
  // itself (this effect runs after the one of the dialog, which has put the focus on its title).
  useEffect(() => {
    if (open && focusFacet !== null) {
      document.getElementById(filterGroupIdOf(focusFacet))?.focus();
    }
  }, [open, focusFacet]);

  const options = useMemo(() => {
    const coded = (
      facet: "F1" | "F3" | "F11" | "F4",
      codes: readonly string[],
    ): ChoiceOption[] =>
      codes.map((code) => ({
        code,
        label: criterionValueLabel(facet, code, labels),
      }));
    return {
      topics: coded("F1", ready?.topics ?? []),
      networks: coded("F3", ready?.networks ?? []),
      // every publication language served, named in the language of the page and sorted (D105)
      languages: languageOptionsOf(locale, ready?.publicationLanguages ?? []),
      formats: coded("F11", ready?.formats ?? []),
      audienceBands: coded("F4", AUDIENCE_BAND_CODES),
      // the audience badge says what it checks (RUH R3c, ux-recette-3 §6)
      badges: BADGE_CODES.map((code) => ({
        code,
        label: t(`filters.badge.${code}`),
        ...(code === "audience_verified"
          ? { help: t("filters.badgeHelp.audience_verified") }
          : {}),
      })),
      countries: getLocalizedCountryOptions(locale).map((country) => ({
        code: country.code,
        label: country.name,
      })),
      shares: SHARE_BAND_CODES.map((code) => ({
        code,
        label: labels.card.has(`preview.share.${code}`)
          ? labels.card.text(`preview.share.${code}`)
          : code,
      })),
    };
  }, [ready, labels, locale, t]);

  const listGroup = (
    facet: Exclude<ListFacet, "F6s">,
    title: string,
    choices: readonly ChoiceGroupOption[],
  ) => (
    <ChoiceGroup
      key={facet}
      type="checkbox"
      id={
        facet === "F1" || facet === "F3" || facet === "F4"
          ? filterGroupIdOf(facet)
          : undefined
      }
      label={title}
      options={choices}
      value={listOf(draft, facet)}
      onChange={(codes) =>
        setDraft((previous) => withList(previous, facet, codes))
      }
      // the group of a pill, alone in its dialog, says that several choices are possible and how many are made
      {...(focusFacet === facet
        ? {
            limitText: t("filters.multiHint"),
            countText: t("filters.chosenCount", {
              count: listOf(draft, facet).length,
            }),
          }
        : {})}
    />
  );
  /** The group of a pill alone: four lines while its list loads, a sentence when the list holds no choice. */
  const pillGroup = (
    facet: PillFacet,
    title: string,
    choices: readonly ChoiceGroupOption[],
    fromReferences: boolean,
  ) => {
    if (fromReferences && references.phase === "loading") {
      return <Skeleton key={facet} shape="line" count={4} label={title} />;
    }
    if (fromReferences && references.phase === "failed") {
      return null;
    }
    if (choices.length === 0) {
      return (
        <p key={facet} className="text-sm text-text-secondary">
          {t("filters.noChoices")}
        </p>
      );
    }
    return listGroup(facet, title, choices);
  };

  const explain = (
    <div key="explain" className="flex flex-col gap-3">
      <p className="text-sm text-text-secondary">{t("page.explain")}</p>
      {references.phase === "failed" ? (
        <Notice tone="warning">
          <p>{t("filters.referencesFailed")}</p>
          <Button variant="text" onClick={onReload}>
            {t("filters.referencesRetry")}
          </Button>
        </Notice>
      ) : null}
    </div>
  );
  // A pill of a facet opens that group alone, in boxes, several choices possible (RUH R3b, R3d, ux-recette-3 §5), under
  // the name of the pill; « Filtres » opens them all. The explanation of RG6 stays: it is a line, never a criterion.
  const single: Record<PillFacet, { title: string; group: ReactNode }> = {
    F1: {
      title: t("filters.topic"),
      group: pillGroup("F1", t("facets.F1"), options.topics, true),
    },
    F3: {
      title: t("facets.F3"),
      group: pillGroup("F3", t("facets.F3"), options.networks, true),
    },
    F4: {
      title: t("facets.F4"),
      group: pillGroup("F4", t("facets.F4"), options.audienceBands, false),
    },
  };
  const only = focusFacet === null ? null : single[focusFacet];

  const groups = [
    explain,
    listGroup("F1", t("facets.F1"), options.topics),
    listGroup("F3", t("facets.F3"), options.networks),
    listGroup("F4", t("facets.F4"), options.audienceBands),
    <div key="F6" className="flex flex-wrap items-start gap-x-6 gap-y-4">
      <TagPicker
        name="F6"
        label={t("facets.F6")}
        options={options.countries}
        value={countriesOf(draft)}
        max={COUNTRIES_MAX}
        limitText={t("filters.pickerLimit", { max: COUNTRIES_MAX })}
        countText={t("filters.pickerCount", {
          count: countriesOf(draft).length,
          max: COUNTRIES_MAX,
        })}
        limitReachedText={t("filters.pickerLimitReached")}
        addLabel={t("filters.addCountry")}
        listLabel={t("filters.pickerSelected")}
        removeLabel={(label) => t("filters.pickerRemove", { label })}
        removedText={(label) => t("filters.pickerRemoved", { label })}
        onChange={(codes) =>
          setDraft((previous) => withCountries(previous, codes))
        }
        className="w-full max-w-(--container-field-sm)"
      />
      {draft.F6 === undefined ? null : (
        <ChoiceGroup
          type="checkbox"
          label={t("facets.F6s")}
          options={options.shares}
          value={draft.F6.shareBands ?? []}
          onChange={(codes) =>
            setDraft((previous) => withList(previous, "F6s", codes))
          }
          className="w-full max-w-(--container-field-sm)"
        />
      )}
    </div>,
    <TagPicker
      key="F8"
      name="F8"
      label={t("facets.F8")}
      options={options.languages}
      value={listOf(draft, "F8")}
      max={LANGUAGES_MAX}
      limitText={t("filters.pickerLimit", { max: LANGUAGES_MAX })}
      countText={t("filters.pickerCount", {
        count: listOf(draft, "F8").length,
        max: LANGUAGES_MAX,
      })}
      limitReachedText={t("filters.pickerLimitReached")}
      addLabel={t("filters.addLanguage")}
      listLabel={t("filters.pickerSelected")}
      removeLabel={(label) => t("filters.pickerRemove", { label })}
      removedText={(label) => t("filters.pickerRemoved", { label })}
      onChange={(codes) =>
        setDraft((previous) => withList(previous, "F8", codes))
      }
      className="w-full max-w-(--container-field-sm)"
    />,
    listGroup("F11", t("facets.F11"), options.formats),
    listGroup("F17", t("facets.F17"), options.badges),
  ];

  // « Voir les résultats » applies the draft; a draft unchanged closes without a search (a search is a page of the
  // bucket). « Effacer » of a pill takes its facet away, applies and closes; « Tout effacer » of « Filtres » every one.
  return (
    <FiltersDialog
      open={open}
      onClose={onClose}
      title={only === null ? t("filters.open") : only.title}
      groups={only === null ? groups : [explain, only.group]}
      activeCount={
        focusFacet === null
          ? Math.max(criteriaCountOf(draft), criteriaCountOf(filters))
          : Math.max(
              facetCountOf(draft, focusFacet),
              facetCountOf(filters, focusFacet),
            )
      }
      onApply={() => (sameFilters(draft, filters) ? onClose() : onApply(draft))}
      onClear={
        focusFacet === null
          ? onClear
          : () => onApply(withoutFacet(filters, focusFacet))
      }
      applyLabel={t("filters.apply")}
      clearLabel={
        focusFacet === null ? t("filters.clear") : t("filters.clearFacet")
      }
      closeLabel={t("filters.closeDialog")}
    />
  );
}
