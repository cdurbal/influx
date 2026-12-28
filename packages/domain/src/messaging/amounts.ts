// The amount rule of the messaging (12 RG162, RG166; jalons/l4j/modele.md §5, AMOUNT_RULE_VERSION amt-1).
//
// One rule, applied by apps/api (the agent's send, the refusal of a recap) and by the base
// (messaging.extract_amounts(), 0450): AMOUNT_PATTERN below is copied VERBATIM into the migration, and both sides
// play the shared corpus fixtures/message-amount-corpus.json (L4J-T3). An amount is a number attached to a
// currency marker, before or after it, one space allowed between them:
//   - markers: € EUR euro(s); $ US$ USD dollar(s); £ GBP; CHF; C$ CA$ CAD; A$ AUD; every code of
//     reference.currencies in capitals; eur usd gbp chf in lowercase; "euro" and "dollar" in any case;
//   - the number: 1 to 3 digits then groups of 3 with ONE constant separator (space, no-break space, narrow
//     no-break space, thin space, . , ' ’), or digits alone; an optional decimal part of 1 or 2 digits after . or
//     , that differs from the separator; ASCII digits; no digit before it, nor a digit and a separator: the
//     whole run of digits and separators is the number, or there is none (« 4550.555 € » finds nothing);
//   - an optional k (or K) after the number is worth 1000; no letter after a marker made of letters (nor
//     before a prefixed one).
// The token is `<ISO code>:<integer>[.<decimals>]`, leading zeros and trailing decimal zeros dropped, so that
// « 4 550 € » and « 4550 EUR » are equal (12 CA90); a rounded amount, an amount in words or without a currency
// finds nothing (RG166). An integer of more than 12 digits is not an amount. At most 50 distinct tokens, in the
// order of their first appearance.
//
// Why one regular expression played by two engines gives one answer: JavaScript takes the first alternative
// that matches at the leftmost start, PostgreSQL the longest one. The pattern is written so that at most one
// match exists at a given start (a number is maximal on both sides, each grouping separator has its own
// alternative, a marker made of letters is bounded), so the two choices coincide. Pure, no I/O.

export const AMOUNT_RULE_VERSION = "amt-1";

/** The most tokens one text yields (modele §5). */
export const AMOUNT_TOKEN_LIMIT = 50;

/** The longest integer part, in digits, of an amount (modele §5). */
export const AMOUNT_INTEGER_DIGITS_MAX = 12;

/** The codes of reference.currencies (0003), each a marker in capitals; a db-test compares the two lists. */
export const AMOUNT_ISO_CURRENCIES: readonly string[] = [
  "AED",
  "AFN",
  "ALL",
  "AMD",
  "AOA",
  "ARS",
  "AUD",
  "AWG",
  "AZN",
  "BAM",
  "BBD",
  "BDT",
  "BHD",
  "BIF",
  "BMD",
  "BND",
  "BOB",
  "BRL",
  "BSD",
  "BTN",
  "BWP",
  "BYN",
  "BZD",
  "CAD",
  "CDF",
  "CHF",
  "CLP",
  "CNY",
  "COP",
  "CRC",
  "CUP",
  "CVE",
  "CZK",
  "DJF",
  "DKK",
  "DOP",
  "DZD",
  "EGP",
  "ERN",
  "ETB",
  "EUR",
  "FJD",
  "FKP",
  "GBP",
  "GEL",
  "GHS",
  "GIP",
  "GMD",
  "GNF",
  "GTQ",
  "GYD",
  "HKD",
  "HNL",
  "HTG",
  "HUF",
  "IDR",
  "ILS",
  "INR",
  "IQD",
  "IRR",
  "ISK",
  "JMD",
  "JOD",
  "JPY",
  "KES",
  "KGS",
  "KHR",
  "KMF",
  "KPW",
  "KRW",
  "KWD",
  "KYD",
  "KZT",
  "LAK",
  "LBP",
  "LKR",
  "LRD",
  "LSL",
  "LYD",
  "MAD",
  "MDL",
  "MGA",
  "MKD",
  "MMK",
  "MNT",
  "MOP",
  "MRU",
  "MUR",
  "MVR",
  "MWK",
  "MXN",
  "MYR",
  "MZN",
  "NAD",
  "NGN",
  "NIO",
  "NOK",
  "NPR",
  "NZD",
  "OMR",
  "PAB",
  "PEN",
  "PGK",
  "PHP",
  "PKR",
  "PLN",
  "PYG",
  "QAR",
  "RON",
  "RSD",
  "RUB",
  "RWF",
  "SAR",
  "SBD",
  "SCR",
  "SDG",
  "SEK",
  "SGD",
  "SHP",
  "SLE",
  "SOS",
  "SRD",
  "SSP",
  "STN",
  "SVC",
  "SYP",
  "SZL",
  "THB",
  "TJS",
  "TMT",
  "TND",
  "TOP",
  "TRY",
  "TTD",
  "TWD",
  "TZS",
  "UAH",
  "UGX",
  "USD",
  "UYU",
  "UZS",
  "VED",
  "VES",
  "VND",
  "VUV",
  "WST",
  "XAF",
  "XCD",
  "XCG",
  "XOF",
  "XPF",
  "YER",
  "ZAR",
  "ZMW",
  "ZWG",
];

// The pieces of the pattern, in the syntax common to JavaScript (flags gu) and PostgreSQL (ARE): \uXXXX for
// every character outside printable ASCII, [0-9] for a digit, no back-reference, no lazy quantifier.
const SPACE = String.raw`[\u0020\u00a0\u202f\u2009]`;
const RUN = String.raw`[.,'\u2019\u0020\u00a0\u202f\u2009]`;
const GROUPINGS: readonly (readonly [separator: string, decimal: string])[] = [
  [String.raw`\u0020`, "[.,]"],
  [String.raw`\u00a0`, "[.,]"],
  [String.raw`\u202f`, "[.,]"],
  [String.raw`\u2009`, "[.,]"],
  ["'", "[.,]"],
  [String.raw`\u2019`, "[.,]"],
  [String.raw`\.`, ","],
  [",", String.raw`\.`],
];
const NUMBER =
  `(?<![0-9])(?<![0-9]${RUN})(?:` +
  GROUPINGS.map(
    ([separator, decimal]) =>
      `[0-9]{1,3}(?:${separator}[0-9]{3})+(?:${decimal}[0-9]{1,2})?`,
  ).join("|") +
  `|[0-9]+(?:[.,][0-9]{1,2})?)(?![0-9])(?!${RUN}[0-9])`;
const SYMBOL = String.raw`\u20ac|\$|\u00a3`;
const LETTER_SYMBOL = String.raw`US\$|CA\$|C\$|A\$`;
const WORD =
  "[Ee][Uu][Rr][Oo][Ss]?|[Dd][Oo][Ll][Ll][Aa][Rr][Ss]?|eur|usd|gbp|chf|" +
  AMOUNT_ISO_CURRENCIES.join("|");
// groups 1 to 3: a marker before the number; 4 to 6: a marker after it
const PREFIXED =
  `(${SYMBOL}|(?<![A-Za-z])(?:${LETTER_SYMBOL}|${WORD}))${SPACE}?(${NUMBER})` +
  `(?:${SPACE}?([kK])(?![A-Za-z]))?`;
const SUFFIXED =
  `(${NUMBER})(?:${SPACE}?([kK]))?${SPACE}?` +
  `(${SYMBOL}|${LETTER_SYMBOL}|(?:${WORD})(?![A-Za-z]))`;

/** The pattern of amt-1, the very text of messaging.extract_amounts() (0450). */
export const AMOUNT_PATTERN = `${PREFIXED}|${SUFFIXED}`;

const AMOUNT_REGEX = new RegExp(AMOUNT_PATTERN, "gu");

/** The ISO code a marker stands for. */
function currencyOf(marker: string): string {
  switch (marker) {
    case "\u20ac":
    case "eur":
      return "EUR";
    case "$":
    case "US$":
    case "usd":
      return "USD";
    case "\u00a3":
    case "gbp":
      return "GBP";
    case "chf":
      return "CHF";
    case "C$":
    case "CA$":
      return "CAD";
    case "A$":
      return "AUD";
    default:
      break;
  }
  const lower = marker.toLowerCase();
  if (lower === "euro" || lower === "euros") return "EUR";
  if (lower === "dollar" || lower === "dollars") return "USD";
  return marker;
}

/** The token of one match, or null for an integer of more than 12 digits. */
function tokenOf(
  marker: string,
  number: string,
  thousand: boolean,
): string | null {
  const decimal = /[.,]([0-9]{1,2})$/.exec(number)?.[1] ?? "";
  const integerText =
    decimal === ""
      ? number
      : number.slice(0, number.length - decimal.length - 1);
  const digits = integerText.replace(/[^0-9]/g, "");
  if (digits.length > AMOUNT_INTEGER_DIGITS_MAX) return null;
  const integer =
    (thousand ? digits + decimal.padEnd(3, "0") : digits).replace(/^0+/, "") ||
    "0";
  const fraction = thousand ? "" : decimal.replace(/0+$/, "");
  return `${currencyOf(marker)}:${integer}${fraction === "" ? "" : `.${fraction}`}`;
}

/**
 * The amounts of a text, as tokens (`EUR:4550`, `EUR:4550.5`), distinct, in the order of their first appearance,
 * at most 50. The same text gives the same list as messaging.extract_amounts() in base.
 */
export function extractAmounts(text: string | null | undefined): string[] {
  const tokens: string[] = [];
  if (!text) return tokens;
  for (const match of text.matchAll(AMOUNT_REGEX)) {
    const marker = match[1] ?? match[6] ?? "";
    const number = match[2] ?? match[4] ?? "";
    const thousand = (match[3] ?? match[5]) !== undefined;
    const token = tokenOf(marker, number, thousand);
    if (token === null || tokens.includes(token)) continue;
    tokens.push(token);
    if (tokens.length >= AMOUNT_TOKEN_LIMIT) break;
  }
  return tokens;
}
