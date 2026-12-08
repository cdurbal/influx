"use client";

// Step 3 of the wizard of a campaign, « Pour qui » (E07.3; docs/mvp/17 §4.3, M3; 09 RG46 to RG54; jalons/rug, commit 03,
// modele-ux.md §2): the countries, the languages and the topics aimed at, three lists of tags (C23, a choice then its
// tag, the cap said before it is reached), then, in the fold « Facultatif », the size, the age bands and the gender
// split wished. One label of the layer for the step (« Publié », C14 `wrap`), described by each field. Everything here
// describes the AUDIENCE aimed at, never the creator as a person (RG47, RG48): no label, no help reads as a criterion
// about the creator. Sizes are bands, no number; no age band under 18 exists (RG51); the gender split has no default
// sent, « no preference » being no answer (RG52). The targeting filters nothing at the MVP (RG53). Fields display the
// draft and report a change: the rules are campaign-view.ts's and apps/api.
import { CAMPAIGN_LIST_LIMITS } from "@influx/contracts/campaign";
import { useTranslations } from "next-intl";
import { Button } from "@/components/member/ui/Button";
import { ChoiceGroup } from "@/components/member/ui/ChoiceGroup";
import { Disclosure } from "@/components/member/ui/Disclosure";
import { TagPicker } from "@/components/member/ui/TagPicker";
import {
  CAMPAIGN_AUDIENCE_COUNTRIES_MAX,
  CAMPAIGN_TOPICS_MAX,
} from "./campaign-domain";
import {
  useCampaignFieldTexts,
  withoutLayer,
  type CampaignFieldsProps,
} from "./campaign-field-texts";
import { controlIdOf, type DraftKey } from "./campaign-view";

/** What the fold of the step holds, one each in its count (E07.3-S04): the sizes, the age bands, the gender split. */
export const AUDIENCE_FOLD_KEYS = [
  "audienceBands",
  "audienceAgeBands",
  "audienceGender",
] as const satisfies readonly DraftKey[];

/** The code of the « no preference » choice of the gender split: no answer, sent as nothing (RG52, E07.3-CA03). */
const NO_PREFERENCE = "";

export function CampaignAudienceFields({
  draft,
  errors,
  options,
  change,
  stepLayerId,
}: CampaignFieldsProps & {
  /** The id of the label of the layer of the step, which describes each public field (E07-Q12). */
  stepLayerId: string;
}) {
  const t = useTranslations("campaign");
  const tBrand = useTranslations("brandProfile");
  const texts = useCampaignFieldTexts(errors, draft);
  // The label of the step tells the layer: no field draws its own (E07.1-CA12).
  const step = { "aria-describedby": stepLayerId, layerShown: false };
  const free = tBrand("field.limitFree");
  const chosen = (count: number) => tBrand("field.chosen", { count });
  const picker = {
    limitReachedText: tBrand("field.limitReached"),
    listLabel: tBrand("field.selected"),
    removeLabel: (label: string) => tBrand("field.remove", { label }),
    removedText: (label: string) => tBrand("field.removed", { label }),
  };
  // A field of the fold in error opens it: never hidden (RUF).
  const foldForced = AUDIENCE_FOLD_KEYS.some(
    (key) => errors[key] !== undefined,
  );
  return (
    <>
      <TagPicker
        id={controlIdOf("audienceCountries")}
        name="audienceCountries"
        options={options.countries}
        value={draft.audienceCountries}
        max={CAMPAIGN_AUDIENCE_COUNTRIES_MAX}
        limitText={`${t("fields.audienceCountries.help")} ${tBrand(
          "field.limit",
          { max: CAMPAIGN_AUDIENCE_COUNTRIES_MAX },
        )}`}
        countText={tBrand("field.count", {
          count: draft.audienceCountries.length,
          max: CAMPAIGN_AUDIENCE_COUNTRIES_MAX,
        })}
        addLabel={t("fields.audienceCountries.add")}
        onChange={(codes) => change("audienceCountries", codes)}
        {...picker}
        {...step}
        {...withoutLayer(
          texts(
            "audienceCountries",
            "public",
            t("fields.audienceCountries.label"),
          ),
        )}
      />
      <TagPicker
        id={controlIdOf("audienceLanguages")}
        name="audienceLanguages"
        options={options.languages}
        value={draft.audienceLanguages}
        max={CAMPAIGN_LIST_LIMITS.audienceLanguages}
        limitText={free}
        countText={chosen(draft.audienceLanguages.length)}
        addLabel={t("fields.audienceLanguages.add")}
        onChange={(codes) => change("audienceLanguages", codes)}
        {...picker}
        {...step}
        {...withoutLayer(
          texts(
            "audienceLanguages",
            "public",
            t("fields.audienceLanguages.label"),
          ),
        )}
      />
      <TagPicker
        id={controlIdOf("audienceTopics")}
        name="audienceTopics"
        options={options.topics}
        value={draft.audienceTopics}
        max={CAMPAIGN_TOPICS_MAX}
        limitText={tBrand("field.limit", { max: CAMPAIGN_TOPICS_MAX })}
        countText={tBrand("field.count", {
          count: draft.audienceTopics.length,
          max: CAMPAIGN_TOPICS_MAX,
        })}
        addLabel={t("fields.audienceTopics.add")}
        onChange={(codes) => change("audienceTopics", codes)}
        {...picker}
        {...step}
        {...withoutLayer(
          texts("audienceTopics", "public", t("fields.audienceTopics.label")),
        )}
      />
      <Disclosure
        variant="optional"
        summary={t("wizard.fold", { count: AUDIENCE_FOLD_KEYS.length })}
        forceOpen={foldForced}
        data-fold=""
      >
        <div className="flex flex-col gap-5">
          <ChoiceGroup
            type="checkbox"
            id={controlIdOf("audienceBands")}
            options={options.audienceBands}
            value={draft.audienceBands}
            max={CAMPAIGN_LIST_LIMITS.audienceBands}
            limitText={`${t("fields.audienceBands.help")} ${free}`}
            countText={chosen(draft.audienceBands.length)}
            limitReachedText={tBrand("field.limitReached")}
            onChange={(codes) => change("audienceBands", codes)}
            {...step}
            {...texts(
              "audienceBands",
              "public",
              t("fields.audienceBands.label"),
            )}
          />
          <ChoiceGroup
            type="checkbox"
            id={controlIdOf("audienceAgeBands")}
            options={options.audienceAgeBands}
            value={draft.audienceAgeBands}
            max={CAMPAIGN_LIST_LIMITS.audienceAgeBands}
            limitText={`${t("fields.audienceAgeBands.help")} ${free}`}
            countText={chosen(draft.audienceAgeBands.length)}
            limitReachedText={tBrand("field.limitReached")}
            onChange={(codes) => change("audienceAgeBands", codes)}
            {...step}
            {...texts(
              "audienceAgeBands",
              "public",
              t("fields.audienceAgeBands.label"),
            )}
          />
          <ChoiceGroup
            type="radio"
            id={controlIdOf("audienceGender")}
            name="audienceGender"
            options={[
              { code: NO_PREFERENCE, label: t("field.indifferent") },
              ...options.audienceGenders,
            ]}
            value={draft.audienceGender ?? NO_PREFERENCE}
            onChange={(code) =>
              change("audienceGender", code === NO_PREFERENCE ? null : code)
            }
            {...step}
            {...texts(
              "audienceGender",
              "public",
              t("fields.audienceGender.label"),
              t("fields.audienceGender.help"),
            )}
          />
          {draft.audienceGender === null ? null : (
            // No answer is "no preference" (RG52): the choice is taken back, never defaulted.
            <Button
              variant="text"
              className="self-start"
              onClick={() => change("audienceGender", null)}
            >
              {t("field.clearChoice")}
            </Button>
          )}
        </div>
      </Disclosure>
    </>
  );
}
