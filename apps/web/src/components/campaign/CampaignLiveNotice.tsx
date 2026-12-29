"use client";

// What the brand reads while it edits a campaign already published or paused (docs/mvp/09 RG7, CA6, CA7; jalons/l4k
// modele §2; L4K-03): the regime BEFORE any sending (the published version stays displayed while INFLUXX reviews; a few
// fields take effect at once), what the last save was served as, and what a save refused. Every sentence says the
// campaign stays visible: a correction never makes it vanish. Words come from the files of translation, the regime
// from the API's answer (campaign-regime.ts); nothing is decided here and no amount is shown (D48, D78).
import { useTranslations } from "next-intl";
import { Notice } from "@/components/member/ui/Notice";
import {
  LIVE_REFUSAL_KEYS,
  servedKeyOf,
  servedRegimeOf,
} from "./campaign-regime";
import type { CampaignState } from "./use-campaign";

export function CampaignLiveNotice({ state }: { state: CampaignState }) {
  const t = useTranslations("campaign.live");
  const served = servedRegimeOf(state.regime);
  const servedKey = servedKeyOf(served);
  return (
    <div className="flex flex-col gap-2" data-live-notice="">
      <p className="text-sm text-text-secondary" data-live-lead="">
        {t("lead")}
      </p>
      <p className="text-sm text-text-secondary" data-live-immediate="">
        {t("immediateList")}
      </p>
      {state.liveRefusal === null ? null : (
        <Notice tone="warning" announce data-live-refusal={state.liveRefusal}>
          {t(`refused.${LIVE_REFUSAL_KEYS[state.liveRefusal]}`)}
        </Notice>
      )}
      {servedKey === null ? null : (
        <Notice tone="success" announce data-live-served={servedKey}>
          {t(`served.${servedKey}` as "served.both", { count: served.pending })}
        </Notice>
      )}
    </div>
  );
}
