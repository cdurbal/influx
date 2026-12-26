// The words of the card of the feed C48 (D131, founder test 2026-12-26, the mockup proto-cartes-campagnes.html), as the
// card writes them from the translation files, for the journeys that read a card: never a copy of a sentence.
import { createTranslator } from "next-intl";
import enBrandProfile from "@/locales/en/brand-profile.json" with { type: "json" };
import enCampaign from "@/locales/en/campaign.json" with { type: "json" };
import frBrandProfile from "@/locales/fr/brand-profile.json" with { type: "json" };
import frCampaign from "@/locales/fr/campaign.json" with { type: "json" };

/**
 * The two lines of meta of the whole campaign the journeys seed (2 Reels on Instagram, paid, France, beauty): what is
 * asked in short words (« Instagram : 2 Reels · rémunéré »), then the country and the topic with no word before them
 * (« France · Beauté »).
 */
export function seededCardMeta(language: "fr" | "en"): [string, string] {
  const t = createTranslator({
    locale: language,
    messages: { campaign: language === "fr" ? frCampaign : enCampaign },
    namespace: "campaign.feed.card",
  });
  const brandWords = language === "fr" ? frBrandProfile : enBrandProfile;
  const country = new Intl.DisplayNames([language], { type: "region" }).of(
    "FR",
  );
  return [
    `${t("work", {
      network: brandWords.reference.network.instagram,
      items: t("format.instagram_reel", { count: 2 }),
    })} · ${t("nature.cash")}`,
    `${country} · ${brandWords.reference.topic.beauty}`,
  ];
}
