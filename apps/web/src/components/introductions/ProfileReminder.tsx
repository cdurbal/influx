"use client";

// The reminder of the profile joined to the application (docs/mvp/11 RG48; 07 RG104; 17 §5.6; jalons/l4b line 06):
// read only, from the preview the API serves (« avant », what a brand reads), never a field (CA19: nothing of the
// profile is asked again). The alias, the main topic and the country, each listed line with its audience band and
// « Compte vérifié »; the way to the full preview. No price, no rate (D78).
import { useTranslations } from "next-intl";
import type { CreatorPreviewResponse } from "@influx/contracts/creator-projection";
import { ActionLink } from "@/components/member/ui/ActionLink";
import { Card } from "@/components/member/ui/Card";
import { ChipList } from "@/components/member/ui/ChipList";
import { Skeleton } from "@/components/member/ui/Skeleton";
import { profileReminderOf } from "./application-view";
import {
  ACTION_NOTE_CLASSES,
  PANEL_FIELD_CLASSES,
  PANEL_SECTION_TITLE_CLASSES,
} from "./introductions-classes";
import type { Load } from "./introductions-view";
import type { ApplicationTexts } from "./use-application-words";

export function ProfileReminder({
  preview,
  words,
  href,
}: {
  preview: Load<CreatorPreviewResponse>;
  words: ApplicationTexts;
  href: string;
}) {
  const t = useTranslations("introductions.application.profile");
  let body;
  if (preview.phase === "loading") {
    body = <Skeleton shape="line" count={2} label={t("loading")} />;
  } else if (preview.phase === "failed") {
    body = <p className={ACTION_NOTE_CLASSES}>{t("failed")}</p>;
  } else {
    const reminder = profileReminderOf(preview.value, words);
    body = (
      <>
        <p data-profile-reminder-alias="">
          <strong>{reminder.alias}</strong>
          {reminder.facts.length === 0
            ? null
            : ` · ${reminder.facts.join(" · ")}`}
        </p>
        {reminder.networks.length === 0 ? null : (
          <ChipList
            label={t("title")}
            items={reminder.networks.map((network) =>
              network.verified
                ? `${network.label} · ${t("verified")}`
                : network.label,
            )}
          />
        )}
      </>
    );
  }
  return (
    <Card variant="compact" data-profile-reminder="">
      <div className={PANEL_FIELD_CLASSES}>
        <p className={PANEL_SECTION_TITLE_CLASSES}>{t("title")}</p>
        {body}
        <p className={ACTION_NOTE_CLASSES}>{t("note")}</p>
        <ActionLink variant="go" href={href} dense>
          {t("see")}
        </ActionLink>
      </div>
    </Card>
  );
}
