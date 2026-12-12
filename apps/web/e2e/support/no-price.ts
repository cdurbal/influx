// The one list of words and signs that no screen of a member may show of a price (docs/mvp/17 §7.3; D48, D78;
// jalons/ruh invariant 7, RUH-T7): no amount, no tariff, no budget, no rate, no net, French and English. The six
// screens of RUH (search, anonymous profile, « Mes sélections », « Ma sélection » in cards and in a table, the request
// for a selection, « Ce que voit une marque ») read it on their rendered text. The frozen sentence « Costs are
// negotiated with your INFLUXX account manager » holds none of these words, and « engagement rate » is a figure of
// the creator, not a price: `rate` alone is not in the list.
import { expect } from "@playwright/test";

/** The signs of a currency, wherever they stand. */
const CURRENCY_SIGNS: readonly string[] = ["€", "$", "£"];

/** The words, French then English, whole and in the plural (`tarifs`, `fees`); `EUR` is the code of the euro. */
const PRICE_WORDS: readonly string[] = [
  "eur",
  "commission",
  "budget",
  "tarif",
  "prix",
  "price",
  "pricing",
  "fee",
  "rate card",
];

const PRICE_PATTERN = new RegExp(`\\b(?:${PRICE_WORDS.join("|")})s?\\b`, "gi");

/** What a text holds of a price: the signs and the words found, in the order they stand (none: an empty list). */
export function priceTracesOf(text: string): string[] {
  const signs = CURRENCY_SIGNS.filter((sign) => text.includes(sign));
  const words = [...text.matchAll(PRICE_PATTERN)].map((found) => found[0]);
  return [...signs, ...words];
}

/** The rendered text of a screen holds no price (D48, D78): the label says which screen read it. */
export function expectNoPrice(text: string, screen: string): void {
  expect(
    priceTracesOf(text),
    `${screen}: a price on a screen of a member`,
  ).toEqual([]);
}
