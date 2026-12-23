"use client";

// The dialog of all the criteria of a creator's campaign search (docs/mvp/11 RG27, RG29; D129 (3)), on the dialog of the
// platform (C28), as the brand's creator search draws its own (SearchFiltersDialog): C1 topic, C2 network, C3 format
// (boxes, 20 at most each), C4 the target audience country (a tag picker, 249 boxes would be unusable), C6 the nature
// of the consideration and C7 « Campagnes auxquelles je peux candidater », applied together by « Voir les campagnes »
// (a search is one read of the bucket of the account, so a draft never searches on its own; closing without it gives
// the draft up). The pill « Pays » opens the country alone. C5 stays suspended (D78): no amount, band nor currency
// exists here. The codes offered are the active ones the creator's profile serves, the words the front's. The dialog
// holds a draft of the criteria and nothing else: the applied ones are the address's (open-campaigns-view.ts).
import { REMUNERATION_KINDS } from "@influx/contracts/campaign";
import {
  OPEN_CAMPAIGN_FILTER_LIST_MAX,
  type OpenCampaignFilters,
} from "@influx/contracts/open-campaigns";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/member/ui/Button";
import { ChoiceGroup } from "@/components/member/ui/ChoiceGroup";
import { FiltersDialog } from "@/components/member/ui/FiltersDialog";
import { Notice } from "@/components/member/ui/Notice";
import { Skeleton } from "@/components/member/ui/Skeleton";
import { TagPicker } from "@/components/member/ui/TagPicker";
import type { ChoiceOption } from "@/components/member/ui/choice-option";
import type { SourceState } from "@/components/creator-search/use-search-sources";
import { getLocalizedCountryOptions } from "@/content/country-codes";
import type { PreviewLabels } from "./campaign-preview-view";
import {
  feedCriteriaCountOf,
  feedListOf,
  feedValueLabel,
  sameFeedFilters,
  withCanApply,
  withFeedList,
  type FeedListKey,
  type FeedReferences,
} from "./open-campaigns-view";

/** The group a pill opens alone: the country (« Pays »). */
export type FeedDialogFocus = "audienceCountries";

/** The id of the control the focus takes when the pill « Pays » opens the dialog. */
export const FEED_COUNTRY_FIELD_ID = "feed-filter-countries";

const CAN_APPLY_CODE = "canApply";

export function FeedFiltersDialog({
  open,
  onClose,
  focus,
  filters,
  references,
  labels,
  onApply,
  onReload,
}: {
  open: boolean;
  /** The cross, `Échap` and the backdrop: the draft is given up, nothing is searched. */
  onClose: () => void;
  /** The group of the pill that opened the dialog, alone; null for « Filtres », every group. */
  focus: FeedDialogFocus | null;
  /** The criteria applied: the draft starts from them at each opening. */
  filters: OpenCampaignFilters;
  references: SourceState<FeedReferences>;
  labels: PreviewLabels;
  onApply: (filters: OpenCampaignFilters) => void;
  onReload: () => void;
}) {
  const t = useTranslations("campaign");
  const locale = useLocale();
  const [draft, setDraft] = useState<OpenCampaignFilters>(filters);
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setDraft(filters);
    }
  }
  // The pill « Pays » aims at its group: its control takes the focus once the dialog has shown itself (this effect runs
  // after the one of the dialog, which has put the focus on its title).
  useEffect(() => {
    if (open && focus !== null) {
      document.getElementById(FEED_COUNTRY_FIELD_ID)?.focus();
    }
  }, [open, focus]);

  const ready = references.phase === "ready" ? references.value : null;
  const options = useMemo(() => {
    const coded = (
      key: FeedListKey,
      codes: readonly string[],
    ): ChoiceOption[] =>
      codes.map((code) => ({
        code,
        label: feedValueLabel(key, code, labels),
      }));
    return {
      topics: coded("topics", ready?.topics ?? []),
      networks: coded("networks", ready?.networks ?? []),
      formats: coded("formats", ready?.formats ?? []),
      natures: coded("remunerationKinds", REMUNERATION_KINDS),
      countries: getLocalizedCountryOptions(locale).map((country) => ({
        code: country.code,
        label: country.name,
      })),
    };
  }, [ready, labels, locale]);

  const capTexts = (key: FeedListKey) => ({
    max: OPEN_CAMPAIGN_FILTER_LIST_MAX,
    limitText: t("feed.filters.listLimit", {
      max: OPEN_CAMPAIGN_FILTER_LIST_MAX,
    }),
    countText: t("feed.filters.pickerCount", {
      count: feedListOf(draft, key).length,
      max: OPEN_CAMPAIGN_FILTER_LIST_MAX,
    }),
    limitReachedText: t("feed.filters.pickerLimitReached"),
  });

  /** A group of codes of the reference lists: four lines while they load, nothing when they failed (said above). */
  const referenceGroup = (
    key: "topics" | "networks" | "formats",
    title: string,
    choices: readonly ChoiceOption[],
  ) => {
    if (references.phase === "loading") {
      return <Skeleton key={key} shape="line" count={4} label={title} />;
    }
    if (references.phase === "failed") {
      return null;
    }
    if (choices.length === 0) {
      return (
        <p key={key} className="text-sm text-text-secondary">
          {t("feed.filters.noChoices")}
        </p>
      );
    }
    return (
      <ChoiceGroup
        key={key}
        type="checkbox"
        label={title}
        options={choices}
        value={feedListOf(draft, key)}
        onChange={(codes) =>
          setDraft((previous) => withFeedList(previous, key, codes))
        }
        {...capTexts(key)}
      />
    );
  };

  const referencesNotice =
    references.phase === "failed" ? (
      <Notice key="references" tone="warning">
        <p>{t("feed.filters.referencesFailed")}</p>
        <Button variant="text" onClick={onReload}>
          {t("feed.filters.referencesRetry")}
        </Button>
      </Notice>
    ) : null;

  const countries = (
    <TagPicker
      key="audienceCountries"
      id={FEED_COUNTRY_FIELD_ID}
      name="audienceCountries"
      label={t("feed.filters.countries")}
      options={options.countries}
      value={feedListOf(draft, "audienceCountries")}
      max={OPEN_CAMPAIGN_FILTER_LIST_MAX}
      limitText={t("feed.filters.listLimit", {
        max: OPEN_CAMPAIGN_FILTER_LIST_MAX,
      })}
      countText={t("feed.filters.pickerCount", {
        count: feedListOf(draft, "audienceCountries").length,
        max: OPEN_CAMPAIGN_FILTER_LIST_MAX,
      })}
      limitReachedText={t("feed.filters.pickerLimitReached")}
      addLabel={t("feed.filters.addCountry")}
      listLabel={t("feed.filters.pickerSelected")}
      removeLabel={(label) => t("feed.filters.pickerRemove", { label })}
      removedText={(label) => t("feed.filters.pickerRemoved", { label })}
      onChange={(codes) =>
        setDraft((previous) =>
          withFeedList(previous, "audienceCountries", codes),
        )
      }
      className="w-full max-w-(--container-field-sm)"
    />
  );

  const groups = [
    referencesNotice,
    referenceGroup("topics", t("feed.filters.topics"), options.topics),
    referenceGroup("networks", t("feed.filters.networks"), options.networks),
    referenceGroup("formats", t("feed.filters.formats"), options.formats),
    countries,
    <ChoiceGroup
      key="remunerationKinds"
      type="checkbox"
      label={t("feed.filters.natures")}
      options={options.natures}
      value={feedListOf(draft, "remunerationKinds")}
      onChange={(codes) =>
        setDraft((previous) =>
          withFeedList(previous, "remunerationKinds", codes),
        )
      }
    />,
    <ChoiceGroup
      key="canApply"
      type="checkbox"
      label={t("feed.filters.canApplyGroup")}
      options={[
        {
          code: CAN_APPLY_CODE,
          label: t("feed.filters.canApply"),
          help: t("feed.filters.canApplyHelp"),
        },
      ]}
      value={draft.canApply === true ? [CAN_APPLY_CODE] : []}
      onChange={(codes) =>
        setDraft((previous) =>
          withCanApply(previous, codes.includes(CAN_APPLY_CODE)),
        )
      }
    />,
  ].filter((group) => group !== null);

  const countryCount = (value: OpenCampaignFilters) =>
    feedListOf(value, "audienceCountries").length;

  // « Voir les campagnes » applies the draft; a draft unchanged closes without a search (a search is a read of the
  // bucket). « Effacer » of the pill « Pays » takes the countries away, applies and closes; « Tout effacer » every
  // criterion, « Produit envoyé » included (it is counted on the button « Filtres »).
  return (
    <FiltersDialog
      open={open}
      onClose={onClose}
      title={
        focus === null ? t("feed.filters.open") : t("feed.filters.country")
      }
      groups={focus === null ? groups : [countries]}
      activeCount={
        focus === null
          ? Math.max(feedCriteriaCountOf(draft), feedCriteriaCountOf(filters))
          : Math.max(countryCount(draft), countryCount(filters))
      }
      onApply={() =>
        sameFeedFilters(draft, filters) ? onClose() : onApply(draft)
      }
      onClear={() =>
        onApply(
          focus === null ? {} : withFeedList(filters, "audienceCountries", []),
        )
      }
      applyLabel={t("feed.filters.apply")}
      clearLabel={
        focus === null ? t("feed.filters.clear") : t("feed.filters.clearGroup")
      }
      closeLabel={t("feed.filters.close")}
    />
  );
}
