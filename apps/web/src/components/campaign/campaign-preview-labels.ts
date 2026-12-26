// The words of "what a creator sees" (docs/mvp/09 RG102; jalons/l3b, commit 11): the translators of the
// page in, the `PreviewLabels` of campaign-preview-view.ts out. The labels of the campaign's lists are
// `campaign.*`, those of the vocabulary it shares with the brand profile (sectors, networks, formats,
// topics, exclusivity: one vocabulary, 09 RG25, RG42, RG54) are `brandProfile.*`; a code without a label
// shows as itself (04 R8: the labels are the translation files', never the database's). Countries and
// languages are named by the browser's own tables in the language of the page.
import type { useTranslations } from "next-intl";
import { getLocalizedCountryOptions } from "@/content/country-codes";
import type { BrandPageLabels } from "./brand-page-view";
import {
  BRAND_OPTION_GROUPS,
  type PreviewLabels,
  type PreviewScope,
} from "./campaign-preview-view";
import type { FeedCardLabels } from "./open-campaigns-view";

type CampaignTranslator = ReturnType<typeof useTranslations<"campaign">>;
type BrandTranslator = ReturnType<typeof useTranslations<"brandProfile">>;

/** A civil date (YYYY-MM-DD) is a day, not an instant: it is written in UTC so that no zone moves it. */
function civilDateFormatter(locale: string): (date: string) => string {
  const format = new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeZone: "UTC",
  });
  return (date) => format.format(new Date(`${date}T00:00:00Z`));
}

export function previewLabelsOf(
  t: CampaignTranslator,
  tBrand: BrandTranslator,
  locale: string,
): PreviewLabels {
  const own = (key: string): string | null =>
    t.has(key as Parameters<CampaignTranslator>[0])
      ? t(key as Parameters<CampaignTranslator>[0])
      : null;
  const brand = (key: string): string | null =>
    tBrand.has(key as Parameters<BrandTranslator>[0])
      ? tBrand(key as Parameters<BrandTranslator>[0])
      : null;
  const countries = new Map(
    getLocalizedCountryOptions(locale).map((country) => [
      country.code,
      country.name,
    ]),
  );
  let languages: Intl.DisplayNames | null = null;
  try {
    languages = new Intl.DisplayNames([locale], { type: "language" });
  } catch {
    languages = null;
  }
  const date = civilDateFormatter(locale);
  const rowLabel = (scope: PreviewScope, key: string): string =>
    (scope === "campaign"
      ? own(`preview.rows.${key}`)
      : brand(`fields.${key}.label`)) ?? key;

  return {
    row: rowLabel,
    option: (group, code) =>
      (BRAND_OPTION_GROUPS.has(group)
        ? brand(`${group}.${code}`)
        : own(`${group}.${code}`)) ?? code,
    country: (code) => countries.get(code) ?? code,
    language: (code) => languages?.of(code) ?? code,
    civilDate: date,
    yes: tBrand("field.yes"),
    no: tBrand("field.no"),
    deliverable: (quantity, network, format) =>
      t("preview.deliverable", { quantity, network, format }),
    nature: (kind) => own(`remuneration.${kind}`) ?? kind,
    notice: t("budget.negotiate"),
    badge: (since) =>
      tBrand("badge.label", {
        date: new Intl.DateTimeFormat(locale, { dateStyle: "medium" }).format(
          new Date(since),
        ),
      }),
  };
}

/**
 * The short words of the card of the feed (D131, founder test 2026-12-26, the mockup proto-cartes-campagnes.html):
 * « Instagram : 1 Reel, 2 stories · produit envoyé ». A format or a nature without a short name is null here, and the
 * card writes its full label instead (open-campaigns-view.ts).
 */
export function feedCardLabelsOf(t: CampaignTranslator): FeedCardLabels {
  const has = (key: string) => t.has(key as Parameters<CampaignTranslator>[0]);
  return {
    work: (network, items) => t("feed.card.work", { network, items }),
    format: (code, quantity) => {
      const key = `feed.card.format.${code}`;
      return has(key)
        ? t(key as Parameters<CampaignTranslator>[0], { count: quantity })
        : null;
    },
    formatInFull: (quantity, format) =>
      t("feed.card.formatInFull", { quantity, format }),
    nature: (kind) => {
      const key = `feed.card.nature.${kind}`;
      return has(key) ? t(key as Parameters<CampaignTranslator>[0]) : null;
    },
  };
}

/**
 * The words of the page of a brand (E05b.1; jalons/ruh R4e): those of the record, a list as the language writes it, and
 * the short band of a company size (« 11–50 »), shared by the page a creator reads and by the brand's preview of it.
 */
export function brandPageLabelsOf(
  t: CampaignTranslator,
  tBrand: BrandTranslator,
  locale: string,
): BrandPageLabels {
  const list = new Intl.ListFormat(locale, { type: "conjunction" });
  return {
    ...previewLabelsOf(t, tBrand, locale),
    list: (items) => list.format(items),
    sizeBand: (code) => {
      const key = `brandPage.glance.sizeBand.${code}`;
      return t.has(key as Parameters<CampaignTranslator>[0])
        ? t(key as Parameters<CampaignTranslator>[0])
        : code;
    },
  };
}
