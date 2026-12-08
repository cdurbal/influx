"use client";

// Step 2 of the wizard of a campaign, « Le travail attendu » (E07.2; docs/mvp/17 §4.3, M3; 09 RG34 to RG45; jalons/rug,
// commit 03, modele-po.md E07-Q6, modele-ux.md §2): the deliverables (the networks ticked, then a quantity per format,
// C46 and C21), the usage rights with their duration and territory (asked only when the rights are not « none », RG39:
// an answer that makes them inapplicable empties them in the same save, EC-L3B-07-1, applyChange), the sector
// exclusivity and the time the brand takes to review a content. One label of the layer for the step (« Publié », C14
// `wrap`), described by each field. A format of a network unticked is not sent and stays in the memory of the page
// (E07-Q6, campaign-deliverables.ts); a UGC format goes with any network (RG36). The form of a choice follows the
// number of values the API serves (E07-Q3): radios from four to six. Nothing here asks for a file (RG45). Fields display
// the draft and report a change: the rules are campaign-view.ts's and apps/api.
import { useTranslations } from "next-intl";
import { useAnnouncer } from "@/components/member/ui/Announcer";
import { ChoiceGroup } from "@/components/member/ui/ChoiceGroup";
import { DeliverablesPicker } from "@/components/member/ui/DeliverablesPicker";
import { FieldGrid } from "@/components/member/ui/Field";
import { SingleChoiceField } from "@/components/member/ui/SingleChoiceField";
import { TagPicker } from "@/components/member/ui/TagPicker";
import { CAMPAIGN_CONDITIONAL_CLASSES } from "./campaign-classes";
import {
  deliverableGroupsOf,
  deliverableLinesOf,
  quantityOf,
  UGC_GROUP_ID,
  withQuantity,
  withTicked,
  type DeliverablesMemory,
} from "./campaign-deliverables";
import {
  CAMPAIGN_DELIVERABLE_QUANTITY_MAX,
  CAMPAIGN_DELIVERABLES_MAX,
  CAMPAIGN_NO_USAGE_RIGHTS,
  CAMPAIGN_TERRITORY_SELECTED,
  CAMPAIGN_USAGE_TERRITORIES_MAX,
} from "./campaign-domain";
import {
  useCampaignFieldTexts,
  withoutLayer,
  type CampaignFieldsProps,
} from "./campaign-field-texts";
import { controlIdOf } from "./campaign-view";

/** The deliverables as the page remembers them, and how the screen changes them. */
export type DeliverablesState = {
  memory: DeliverablesMemory;
  setMemory: (memory: DeliverablesMemory) => void;
};

export function CampaignWorkFields({
  references,
  draft,
  errors,
  options,
  change,
  stepLayerId,
  deliverables,
}: CampaignFieldsProps & {
  /** The id of the label of the layer of the step, which describes each public field (E07-Q12). */
  stepLayerId: string;
  deliverables: DeliverablesState;
}) {
  const t = useTranslations("campaign");
  const tBrand = useTranslations("brandProfile");
  const announce = useAnnouncer();
  const texts = useCampaignFieldTexts(errors, draft);
  // The label of the step tells the layer: no field draws its own (E07.1-CA12).
  const step = { "aria-describedby": stepLayerId, layerShown: false };
  const { memory, setMemory } = deliverables;
  const formats = references.formats;
  const networkCodes = references.networks;
  const labelOfNetwork = (code: string) =>
    options.networks.find((option) => option.code === code)?.label ?? code;
  const labelOfFormat = (code: string) => {
    const key = `reference.format.${code}` as Parameters<typeof tBrand>[0];
    return tBrand.has(key) ? tBrand(key) : code;
  };
  const groups = deliverableGroupsOf(memory, networkCodes, formats).map(
    (group) => ({
      id: group.id,
      name:
        group.id === UGC_GROUP_ID
          ? t("fields.deliverables.ugcGroup")
          : labelOfNetwork(group.id),
      formats: group.formats.map((code) => ({
        code,
        label: labelOfFormat(code),
        quantity: quantityOf(memory, group.id, code),
      })),
    }),
  );
  // What is sent follows what the page remembers: the formats of the networks ticked, the quantities above zero.
  const remember = (next: DeliverablesMemory) => {
    setMemory(next);
    change("deliverables", deliverableLinesOf(next, networkCodes, formats));
  };
  const tickNetworks = (codes: string[]) => {
    const removed = memory.ticked.find((code) => !codes.includes(code));
    remember(withTicked(memory, codes));
    if (removed !== undefined) {
      announce(
        t("fields.deliverables.hiddenKept", {
          network: labelOfNetwork(removed),
        }),
      );
    }
  };
  const rightsGranted =
    draft.usageRights !== null &&
    draft.usageRights !== CAMPAIGN_NO_USAGE_RIGHTS;
  const selectedCountries =
    draft.usageRightsTerritoryScope === CAMPAIGN_TERRITORY_SELECTED;
  const deliverablesTexts = texts(
    "deliverables",
    "public",
    t("fields.deliverables.label"),
    t("fields.deliverables.help"),
  );
  return (
    <>
      <div className="flex flex-col gap-4" data-deliverables="">
        <ChoiceGroup
          type="checkbox"
          id={controlIdOf("deliverables")}
          options={options.networks}
          value={memory.ticked}
          onChange={tickNetworks}
          {...step}
          {...deliverablesTexts}
        />
        <DeliverablesPicker
          id={`${controlIdOf("deliverables")}-formats`}
          mode="quantity"
          label={t("field.format")}
          labelHidden
          help={tBrand("field.limit", { max: CAMPAIGN_DELIVERABLES_MAX })}
          networks={groups}
          max={CAMPAIGN_DELIVERABLES_MAX}
          maxQuantity={CAMPAIGN_DELIVERABLE_QUANTITY_MAX}
          limitReachedText={t("field.limitReached")}
          emptyText={t("fields.deliverables.noNetwork")}
          lessLabel={(format) => t("field.quantityLess", { format })}
          moreLabel={(format) => t("field.quantityMore", { format })}
          onChange={(groupId, code, quantity) =>
            remember(
              withQuantity(memory, groupId, code, quantity, networkCodes),
            )
          }
          aria-describedby={stepLayerId}
        />
      </div>

      <ChoiceGroup
        type="radio"
        id={controlIdOf("usageRights")}
        name="usageRights"
        options={options.usageRights.map((option) => ({
          code: option.code,
          label: shortRightLabelOf(t, option.code, option.label),
          help: option.label,
        }))}
        value={draft.usageRights}
        onChange={(code) => change("usageRights", code)}
        {...step}
        {...texts("usageRights", "public", t("fields.usageRights.label"))}
      />
      {rightsGranted ? (
        <div className={CAMPAIGN_CONDITIONAL_CLASSES} data-rights-more="">
          <FieldGrid columns={2}>
            <SingleChoiceField
              id={controlIdOf("usageRightsDuration")}
              name="usageRightsDuration"
              options={options.usageDurations}
              value={draft.usageRightsDuration}
              placeholder={t("field.choose")}
              onChange={(code) => change("usageRightsDuration", code)}
              {...step}
              {...texts(
                "usageRightsDuration",
                "public",
                t("fields.usageRightsDuration.label"),
              )}
            />
            <SingleChoiceField
              id={controlIdOf("usageRightsTerritoryScope")}
              name="usageRightsTerritoryScope"
              options={options.usageTerritories}
              value={draft.usageRightsTerritoryScope}
              placeholder={t("field.choose")}
              onChange={(code) => change("usageRightsTerritoryScope", code)}
              {...step}
              {...texts(
                "usageRightsTerritoryScope",
                "public",
                t("fields.usageRightsTerritoryScope.label"),
              )}
            />
          </FieldGrid>
          {selectedCountries ? (
            <TagPicker
              id={controlIdOf("usageRightsTerritories")}
              name="usageRightsTerritories"
              options={options.countries}
              value={draft.usageRightsTerritories}
              max={CAMPAIGN_USAGE_TERRITORIES_MAX}
              limitText={tBrand("field.limit", {
                max: CAMPAIGN_USAGE_TERRITORIES_MAX,
              })}
              countText={tBrand("field.count", {
                count: draft.usageRightsTerritories.length,
                max: CAMPAIGN_USAGE_TERRITORIES_MAX,
              })}
              limitReachedText={tBrand("field.limitReached")}
              addLabel={t("fields.usageRightsTerritories.add")}
              listLabel={tBrand("field.selected")}
              removeLabel={(label) => tBrand("field.remove", { label })}
              removedText={(label) => tBrand("field.removed", { label })}
              onChange={(codes) => change("usageRightsTerritories", codes)}
              {...step}
              {...withoutLayer(
                texts(
                  "usageRightsTerritories",
                  "public",
                  t("fields.usageRightsTerritories.label"),
                ),
              )}
            />
          ) : null}
        </div>
      ) : null}

      <FieldGrid columns={2}>
        <ChoiceGroup
          type="radio"
          id={controlIdOf("exclusivity")}
          name="exclusivity"
          options={options.exclusivities}
          value={draft.exclusivity}
          onChange={(code) => change("exclusivity", code)}
          {...step}
          {...texts("exclusivity", "public", t("fields.exclusivity.label"))}
        />
        <SingleChoiceField
          id={controlIdOf("contentReviewDelay")}
          name="contentReviewDelay"
          options={options.reviewDelays}
          value={draft.contentReviewDelay}
          placeholder={t("field.choose")}
          onChange={(code) => change("contentReviewDelay", code)}
          {...step}
          {...texts(
            "contentReviewDelay",
            "public",
            t("fields.contentReviewDelay.label"),
            t("fields.contentReviewDelay.help"),
          )}
        />
      </FieldGrid>
    </>
  );
}

type CampaignTranslator = ReturnType<typeof useTranslations<"campaign">>;

/** The short label of a usage right (E07-Q3), the long sentence of the list when a code has none. */
function shortRightLabelOf(
  t: CampaignTranslator,
  code: string,
  long: string,
): string {
  const key = `usage_right_short.${code}` as Parameters<CampaignTranslator>[0];
  return t.has(key) ? t(key) : long;
}
