"use client";

// The one global switch « visible dans la recherche » with its consequence written (docs/mvp/07 RG8; jalons/ruf,
// commit 07, modele-ux.md §3): on the review before publishing (E03.6) and on the line « Visibilité dans la
// recherche » of « Mon profil » (E03.7). It answers at any time but for a suspended profile or one with no storefront.
// The texts are frozen (RU-30). It displays and reports; the flow is use-creator-publication.ts.
import { useTranslations } from "next-intl";
import { useEffect, useId } from "react";
import { useAnnouncer } from "@/components/member/ui/Announcer";
import {
  memberChoiceInputClasses,
  memberChoiceRowClasses,
  MEMBER_FIELD_HELP_CLASSES,
} from "@/components/member/ui/field-classes";
import { ErrorNotice } from "@/components/ui/ErrorNotice";
import type { CreatorPublicationState } from "./use-creator-publication";

export function CreatorVisibility({
  isSearchable,
  publication,
  disabled,
}: {
  isSearchable: boolean;
  publication: CreatorPublicationState;
  disabled: boolean;
}) {
  const t = useTranslations("creatorProfile");
  const announce = useAnnouncer();
  const consequenceId = useId();
  const { visibility } = publication;
  const saving = visibility.kind === "saving";
  // The value being saved shows at once; the answer of the API confirms it (or the screen goes back).
  const shown = visibility.kind === "saving" ? visibility.value : isSearchable;
  const consequence = shown ? t("visibility.on") : t("visibility.off");
  // L2GU-6: the new consequence is told once the API has stored the value.
  const saved = visibility.kind === "saved";
  const told = `${consequence} ${t("visibility.saved")}`;
  useEffect(() => {
    if (saved) {
      announce(told);
    }
  }, [saved, told, announce]);
  return (
    <div className="flex flex-col gap-1" data-visibility="">
      <label className={memberChoiceRowClasses(disabled)}>
        <input
          type="checkbox"
          role="switch"
          name="is-searchable"
          className={memberChoiceInputClasses(disabled)}
          checked={shown}
          disabled={disabled}
          aria-describedby={consequenceId}
          // L2GU-6: `aria-disabled`, never `disabled`, while saving: the switch keeps its focus.
          aria-disabled={saving || undefined}
          onChange={(event) => {
            if (!saving) {
              publication.setSearchable(event.target.checked);
            }
          }}
        />
        <span className="font-semibold text-text-primary">
          {t("visibility.label")}
        </span>
      </label>
      <p id={consequenceId} className={MEMBER_FIELD_HELP_CLASSES}>
        {consequence}
      </p>
      {saving || saved ? (
        <p className={MEMBER_FIELD_HELP_CLASSES}>
          {saving ? t("save.saving") : t("visibility.saved")}
        </p>
      ) : null}
      {visibility.kind === "failed" ? (
        <ErrorNotice>{t("visibility.failed")}</ErrorNotice>
      ) : null}
    </div>
  );
}
