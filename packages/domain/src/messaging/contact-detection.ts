// The contact details a message may carry (docs/mvp/12 RG42 to RG50; D30; 18 §6; jalons/l4h/modele.md
// §1). Pure: no network, no database, no clock. The server runs it on the body of a message at the
// sending; the author is warned and the agent is told, nothing is masked, blocked or sanctioned
// (RG48). The output is a type and a range of the text as it was typed, never the text that matched
// (RG46, C(26)): a detection must not become the directory it is meant to prevent.
//
// Six types, those of messaging.detection_type (RG47). An invitation to move the talk elsewhere holds
// no contact detail at all (18 §6.3, cases 20 and 21): it is a family of its own in the corpus and is
// stored as `messaging_link`. The brand of the conversation is not a contact (RG47, 18 §6.4 N2 to
// N4): its website domain and a handle equal to its name are left out, with the hashtag, never read.
//
// Every rule yields candidates with a rank; overlapping candidates keep the best ranked, so that an
// e-mail address is not also a domain and a profile link is a handle, not a web address. A candidate
// of the brand is kept while resolving the overlaps, then dropped: what it covers is not signalled
// under another type either. Each rule is linear in the text (no nested unbounded repetition).
import { locateInNormalised } from "../shared/contact-detection.ts";

/** Raised with every change of a rule: a detection carries the version that produced it (RG45). */
export const MESSAGE_DETECTOR_VERSION = "msg-1";

/** The types of messaging.detection_type (12 RG47), in the order of the data model. */
export const MESSAGE_CONTACT_TYPES = [
  "email",
  "phone",
  "social_handle",
  "messaging_link",
  "iban",
  "url",
] as const;

export type MessageContactType = (typeof MESSAGE_CONTACT_TYPES)[number];

/** Where a contact detail shows: a type and a range of the text as typed, never the text. */
export type MessageContactFinding = {
  readonly type: MessageContactType;
  /** First UTF-16 code unit of the range, in the text as it was received. */
  readonly start: number;
  /** Code unit after the last one of the range. */
  readonly end: number;
};

/**
 * What INFLUXX knows of the brand of the conversation (modele.md §1): the website domain of its
 * profile and the key of its legal name (brandNameKey). Absent when the conversation has no brand.
 */
export type MessageBrandContext = {
  readonly websiteDomain?: string | null;
  readonly nameKey?: string | null;
};

/** Digits a run needs to be a telephone number; above the maximum, E.164, it is something else. */
export const MESSAGE_PHONE_MIN_DIGITS = 8;
export const MESSAGE_PHONE_MAX_DIGITS = 15;

/** The key of a brand name or a handle: lower case, without spaces, dots, underscores or hyphens. */
export function brandNameKey(name: string | null | undefined): string {
  if (name === null || name === undefined) return "";
  return name
    .normalize("NFKC")
    .toLowerCase()
    .replace(/^@\s*/u, "")
    .replace(/[\s._-]+/gu, "");
}

const BEFORE = String.raw`(?<![\p{L}\p{N}_])`;
const AFTER = String.raw`(?![\p{L}\p{N}_])`;

/**
 * No chain starts right after a spelled separator (`a dot b`, `a (dot) b`): it would only repeat the
 * chain that starts before (`a . b` too), and on a long text the retries would cost the square of its length.
 */
const NOT_INSIDE_CHAIN = String.raw`(?<!(?:dot|point|underscore|tiret|bas|dash|hyphen)\s+)(?<![\[({<]\s*(?:dot|point|\.)\s*[\])}>]\s*)(?<!\s\.\s+)`;
/**
 * The look-behinds of NOT_INSIDE_CHAIN read back across a whole run of blanks: tried at every blank of a
 * long run, they would cost the square of its length (L4HT-4). A chain only starts on a character of its
 * first token, so that character is checked first, and the look-behinds run once per run of blanks at most.
 */
const STARTS_ON = (first: string): string => String.raw`(?=${first})`;

// --- E-mail: plain, or written to dodge a filter (`[at]`, `arobase`, `dot`, `point`, spaces). ---
const E_TOKEN = String.raw`[\p{L}\p{N}_%+\-]+`;
/** `@` touching both sides or spaced on both (`a @ b`): `follow @name` is a handle, not an address. */
const E_AT = String.raw`(?:@|\s+@\s+|\s*[\[({<]\s*(?:at|a|@|arobase)\s*[\])}>]\s*|\s+arobase\s+)`;
/** A bare `at` is English: it stands for `@` only before a host with a spelled dot (checked after). */
const E_WORD_AT = String.raw`\s+at\s+`;
const E_DOT = String.raw`(?:\.|\s+\.\s+|\s*[\[({<]\s*(?:dot|point|\.)\s*[\])}>]\s*|\s+(?:dot|point)\s+)`;
const E_JOIN = String.raw`(?:\s+(?:underscore|tiret\s+bas|tiret|dash|hyphen)\s+)`;
const E_HOST = String.raw`${E_TOKEN}(?:${E_DOT}${E_TOKEN})*${E_DOT}\p{L}{2,24}(?![\p{L}\p{N}_\-]|\.[\p{L}\p{N}])`;
/** A following ` at host.tld` means this host was the local part of the real address. */
const emailPattern = (at: string): RegExp =>
  new RegExp(
    String.raw`${STARTS_ON(String.raw`[\p{L}\p{N}_%+\-]`)}(?<![\p{L}\p{N}_%+\-.@])${NOT_INSIDE_CHAIN}${E_TOKEN}(?:(?:${E_DOT}|${E_JOIN})${E_TOKEN})*${at}${E_HOST}(?!\s+(?:at|arobase)\s+${E_HOST})`,
    "giu",
  );
const EMAIL = emailPattern(E_AT);
const WORD_AT_EMAIL = emailPattern(E_WORD_AT);
const SPELLED_DOT = /\s(?:dot|point)\s|[[({<]\s*(?:dot|point|\.)\s*[\])}>]/iu;

// --- Web addresses, classified by their host. ---
const LABEL = String.raw`[\p{L}\p{N}](?:[\p{L}\p{N}\-]{0,61}[\p{L}\p{N}])?`;
const URL_RE = new RegExp(
  String.raw`(?<![\p{L}\p{N}@._\-/:])(?:(?:https?|ftp)://|www\.)?${LABEL}(?:\.${LABEL})*\.(?:\p{Ll}{2,24}|\p{Lu}{2,24})(?::\d{2,5})?(?![\p{L}\p{N}@_\-])(?:[/?#][^\s<>"]*)?`,
  "gu",
);
const MESSENGER_SCHEME =
  /(?<![\p{L}\p{N}])(?:whatsapp|tg|viber|sgnl|signal|skype|fb-messenger):\/\/?[^\s<>"]+/giu;
const SPELLED_URL_DOT = String.raw`(?:\s*[\[({<]\s*(?:dot|point|\.)\s*[\])}>]\s*|\s+(?:dot|point)\s+)`;
/** A spelled dot is an ordinary word: only before a common suffix does it make an address. */
const SPELLED_URL = new RegExp(
  String.raw`${STARTS_ON(String.raw`[\p{L}\p{N}]`)}(?<![\p{L}\p{N}_.@\-])${NOT_INSIDE_CHAIN}${LABEL}(?:(?:\.|${SPELLED_URL_DOT})${LABEL})*${SPELLED_URL_DOT}(?:com|net|org|fr|io|co|uk|be|ch|eu|biz|app|shop|tv)${AFTER}`,
  "giu",
);
const TRAILING_PUNCTUATION = /[.,;:!?)\]}»"'’…]+$/u;
const MESSAGING_HOSTS = [
  "wa.me",
  "whatsapp.com",
  "t.me",
  "telegram.me",
  "telegram.dog",
  "m.me",
  "discord.gg",
  "discord.com",
  "discordapp.com",
  "signal.me",
  "signal.group",
  "line.me",
];
const SOCIAL_HOSTS = [
  "instagram.com",
  "instagr.am",
  "tiktok.com",
  "youtube.com",
  "twitter.com",
  "x.com",
  "facebook.com",
  "fb.com",
  "linkedin.com",
  "snapchat.com",
  "twitch.tv",
  "pinterest.com",
  "threads.net",
  "bsky.app",
];
/** A file name looks like a domain (`brief.pdf`): these suffixes, without a scheme or a path, are files. */
const FILE_SUFFIXES = new Set([
  "pdf",
  "png",
  "jpg",
  "jpeg",
  "gif",
  "webp",
  "heic",
  "svg",
  "psd",
  "mp3",
  "mp4",
  "wav",
  "avi",
  "mkv",
  "doc",
  "docx",
  "xls",
  "xlsx",
  "ppt",
  "pptx",
  "txt",
  "csv",
]);

// --- Social handles: `@name`, or a name after the network it lives on. ---
const AT_HANDLE =
  /(?<![\p{L}\p{N}_.@/\\])@[\p{L}\p{N}_](?:[\p{L}\p{N}_.]{0,62}[\p{L}\p{N}_])?/gu;
const NETWORK_WORD = String.raw`insta(?:gram)?|ig|tik\s?tok|snap(?:chat)?|twitter|youtube|yt|twitch|threads|facebook|fb|pinterest|linkedin|pseudo|handle|username|user\s?name`;
const H_JOIN = String.raw`(?:[_.]+|\s*[\[(]\s*(?:point|dot|\.)\s*[\])]\s*|\s+(?:underscore|tiret\s+(?:du\s+)?bas)\s+)`;
/** `insta : marie_cuisine`, `IG, c'est marie underscore cuisine`: the name needs a separator inside. */
const NAMED_HANDLE = new RegExp(
  String.raw`${BEFORE}(?:${NETWORK_WORD})${AFTER}[\s:：=,\-–→>]*(?:(?:c['’]est|it['’]s|is|est)[\s:：]+)?(?<handle>(?:@\s*)?[\p{L}\p{N}]+(?:${H_JOIN}[\p{L}\p{N}]+)+)${AFTER}`,
  "giud",
);

// --- Telephone numbers: digit runs, or numbers spelled out (`zéro six, douze…`). ---
const PHONE_RUN =
  /(?<![\p{L}\p{N}+])(?:\+[ \t\u00a0]*|\([ \t]*)?\d(?:[ \t\u00a0\u202f.\-–()/·•]{0,3}\d)*/gu;
const DATE_SHAPE = /^\d{1,4}[./-]\d{1,2}[./-]\d{1,4}$/u;
const YEAR_RANGE = /^(?:19|20)\d{2}\s*[-/–]\s*(?:19|20)\d{2}$/u;
const THOUSANDS = /^\d{1,3}(?:[ \u00a0\u202f.,]\d{3})+$/u;
/** A reference, a company or tax number, an order: the number that follows is not a telephone. */
const REFERENCE_BEFORE =
  /(?<!\p{L})(?:r[ée]f(?:[ée]rence)?|reference|commande|order|invoice|facture|siret|siren|tva|vat|n°|no\.|tracking|suivi|colis|sku|ean|isbn|code|dossier|contrat|contract)[\s.:#°=-]*$/iu;
const NUMBER_WORD = String.raw`zéro|zero|un|deux|trois|quatre|cinq|six|sept|huit|neuf|dix|onze|douze|treize|quatorze|quinze|seize|vingts?|trente|quarante|cinquante|soixante|cents?|one|two|three|four|five|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred`;
const NUMBER_TOKEN = new RegExp(
  String.raw`${BEFORE}(?:\d+|(?:${NUMBER_WORD})(?:-(?:et-)?(?:${NUMBER_WORD}))*)${AFTER}`,
  "giu",
);
const NUMBER_GAP = /^(?:[\s,;.\-–·]{1,4}|\s+et\s+)$/iu;
const WORD_VALUE: Readonly<Record<string, number>> = {
  zéro: 0,
  zero: 0,
  un: 1,
  one: 1,
  deux: 2,
  two: 2,
  trois: 3,
  three: 3,
  quatre: 4,
  four: 4,
  cinq: 5,
  five: 5,
  six: 6,
  sept: 7,
  seven: 7,
  huit: 8,
  eight: 8,
  neuf: 9,
  nine: 9,
  dix: 10,
  ten: 10,
  onze: 11,
  eleven: 11,
  douze: 12,
  twelve: 12,
  treize: 13,
  thirteen: 13,
  quatorze: 14,
  fourteen: 14,
  quinze: 15,
  fifteen: 15,
  seize: 16,
  sixteen: 16,
  seventeen: 17,
  eighteen: 18,
  nineteen: 19,
  vingt: 20,
  vingts: 20,
  twenty: 20,
  trente: 30,
  thirty: 30,
  quarante: 40,
  forty: 40,
  cinquante: 50,
  fifty: 50,
  soixante: 60,
  sixty: 60,
  seventy: 70,
  eighty: 80,
  ninety: 90,
};

// --- Bank details. ---
const IBAN =
  /(?<![\p{L}\p{N}])[a-z]{2}\d{2}(?:[ \-.]?[a-z0-9]{4}){2,7}(?:[ \-.]?[a-z0-9]{1,3})?(?![\p{L}\p{N}])/giu;
const BANK_NUMBER = new RegExp(
  String.raw`${BEFORE}(?:rib|iban|bic|swift|compte\s+bancaire|bank\s+account|account\s+(?:number|no\.?)|sort\s+code)${AFTER}[\s:：#°.=-]*(?:(?:est|is|c['’]est)\s*[:：]?\s*)?(?<number>\d(?:[ \-.]{0,2}\d){9,33})(?![\p{L}\p{N}])`,
  "giud",
);

// --- An invitation to move the talk elsewhere (stored as `messaging_link`). ---
const CHANNEL = String.raw`(?:whats\s?app|telegram|signal|snap(?:chat)?|discord|messenger|insta(?:gram)?|wechat|viber|skype|e-?mail|mail|courriel|sms|texto|t[ée]l[ée]phone|t[ée]l|phone|dms?|mp|priv[ée]|message\s+priv[ée]|text)${AFTER}`;
const FR_VERB = String.raw`basculer|bascule|basculons|basculez|passer|passe|passons|passez|continuer|continue|continuons|continuez|discuter|discute|discutons|discutez|parler|parle|parlons|parlez|échanger|échange|échangeons|échangez|écrire|écris|écrivez|écrivons|appeler|appelle|appelez|contacter|contacte|contactez|ajouter|ajoute|ajoutez|rejoindre|rejoins|rejoignez|envoyer|envoie|envoyez|joindre|joins|joignez`;
const CHANNEL_SWITCHES: readonly RegExp[] = [
  // « on peut basculer sur WhatsApp », « écris-moi en MP », « on continue par mail »
  String.raw`${BEFORE}(?:${FR_VERB})(?:-(?:moi|nous|toi|vous))?(?:\s+[\p{L}'’]+){0,3}?\s+(?:sur|par|via|en)\s+(?:le\s+|la\s+|l['’]|un\s+|une\s+|mon\s+|ma\s+)?${CHANNEL}`,
  // « je te donne mon numéro », « envoie-moi ton numéro »
  String.raw`${BEFORE}(?:je\s+(?:te|vous)\s+(?:donne|envoie|passe|file|laisse|transmets|communique)|(?:donne|envoie|passe|file|laisse|transmets|communique|donnez|envoyez|passez|laissez|transmettez|communiquez)-(?:moi|nous))\s+(?:mon|ma|mes|ton|ta|tes|votre|vos)\s+(?:num[ée]ro|num|06|07|portable|t[ée]l[ée]phone|t[ée]l|e-?mail|mail|adresse(?:\s+(?:e-?mail|mail|perso))?|whats\s?app|snap|insta|contact|coordonn[ée]es)${AFTER}`,
  // « hors plateforme », « sans passer par INFLUXX »
  String.raw`${BEFORE}(?:hors(?:\s+de)?(?:\s+la)?[\s-]+plate-?forme|en\s+dehors\s+(?:de\s+la\s+plate-?forme|d['’]influxx|de\s+l['’]appli(?:cation)?)|sans\s+passer\s+par\s+(?:la\s+plate-?forme|influxx|l['’]appli(?:cation)?))${AFTER}`,
  // "can we move to WhatsApp", "let's continue over email"
  String.raw`${BEFORE}(?:let['’]?s|we\s+can|can\s+we|could\s+we|shall\s+we|we\s+could|we\s+should)\s+(?:continue|chat|talk|move|switch|go|carry\s+on|speak|take\s+(?:this|it))(?:\s+[\p{L}'’]+){0,2}?\s+(?:on|over|via|to|by)\s+(?:the\s+|my\s+)?${CHANNEL}`,
  // "DM me on Insta", "text me on WhatsApp"
  String.raw`${BEFORE}(?:dm|text|call|ping|message|email|e-mail|whatsapp|add|contact|reach|hit)\s+me(?:\s+up)?\s+(?:on|via|at|over|through)\s+(?:the\s+|my\s+)?${CHANNEL}`,
  // "take this off-platform"
  String.raw`${BEFORE}(?:(?:take|move|keep)\s+(?:this|it|things|the\s+chat)\s+)?(?:off[\s-]?platform|outside\s+(?:the\s+platform|influxx|this\s+app)|off\s+influxx)${AFTER}`,
  // "I'll send you everything by email"
  String.raw`${BEFORE}(?:i['’]?ll|i\s+will|let\s+me|i\s+can|we['’]?ll|we\s+will)\s+(?:send|email|e-mail|text|mail|forward|give)\s+you(?:\s+[\p{L}'’]+){0,3}?\s+(?:by|via|over|on|through)\s+(?:the\s+|my\s+)?${CHANNEL}`,
  // "give me your number", "here's my email"
  String.raw`${BEFORE}(?:(?:give|send|drop|share|text)\s+me\s+your|here['’]?s\s+my|this\s+is\s+my)\s+(?:personal\s+|private\s+|phone\s+|cell\s+|mobile\s+)?(?:number|digits|e-?mail(?:\s+address)?|whats\s?app|cell|mobile)${AFTER}`,
].map((source) => new RegExp(source, "giu"));

/** The rank of a rule: a lower rank wins an overlap. */
const RANK = {
  bank: 0,
  email: 1,
  knownLink: 2,
  schemeUrl: 3,
  namedHandle: 4,
  bareUrl: 5,
  phone: 6,
  atHandle: 7,
  channelSwitch: 8,
} as const;

type Candidate = {
  readonly type: MessageContactType;
  readonly start: number;
  readonly end: number;
  readonly rank: number;
  /** The brand's own domain or handle: it shadows what it covers, then is not signalled. */
  readonly brand: boolean;
};

type Brand = { readonly domain: string; readonly keys: ReadonlySet<string> };

function brandOf(context: MessageBrandContext | undefined): Brand {
  const domain = (context?.websiteDomain ?? "")
    .normalize("NFKC")
    .trim()
    .toLowerCase()
    .replace(/^[a-z][a-z0-9+.-]*:\/\//u, "")
    .replace(/[/?#].*$/u, "")
    .replace(/^www\./u, "")
    .replace(/\.$/u, "");
  const keys = new Set(
    [brandNameKey(context?.nameKey), brandNameKey(domain.split(".")[0])].filter(
      (key) => key.length > 0,
    ),
  );
  return { domain, keys };
}

function hostMatches(host: string, domains: readonly string[]): boolean {
  return domains.some(
    (domain) => host === domain || host.endsWith(`.${domain}`),
  );
}

function isBrandHost(host: string, brand: Brand): boolean {
  return brand.domain.length > 0 && hostMatches(host, [brand.domain]);
}

function digitCount(run: string): number {
  return (run.match(/\d/gu) ?? []).length;
}

function letterCount(run: string): number {
  return (run.match(/\p{L}/gu) ?? []).length;
}

/** Digits a spelled number stands for: `trente-quatre` is two, `zéro` one, `soixante-dix-huit` two. */
function spelledDigits(token: string): number {
  if (/^\d+$/u.test(token)) return token.length;
  let value = 0;
  for (const part of token.toLowerCase().split("-")) {
    if (part === "et") continue;
    if (part === "cent" || part === "cents" || part === "hundred") {
      value = Math.max(value, 1) * 100;
    } else if ((part === "vingt" || part === "vingts") && value % 100 === 4) {
      value += 76;
    } else {
      value += WORD_VALUE[part] ?? 0;
    }
  }
  return String(value).length;
}

function urlCandidates(
  text: string,
  brand: Brand,
  add: (c: Candidate) => void,
): void {
  for (const match of text.matchAll(URL_RE)) {
    const raw = match[0].replace(TRAILING_PUNCTUATION, "");
    const start = match.index;
    const end = start + raw.length;
    const lower = raw.toLowerCase();
    const strong = /^(?:(?:https?|ftp):\/\/|www\.)/u.test(lower);
    const host = lower
      .replace(/^(?:https?|ftp):\/\//u, "")
      .replace(/[/?#:].*$/u, "");
    const path = lower
      .slice(lower.indexOf(host) + host.length)
      .replace(/^:\d+/u, "");
    const hasPath = /^[/?#].*[\p{L}\p{N}]/u.test(path);
    if (hostMatches(host, MESSAGING_HOSTS)) {
      add({
        type: "messaging_link",
        start,
        end,
        rank: RANK.knownLink,
        brand: false,
      });
      continue;
    }
    if (hostMatches(host, SOCIAL_HOSTS) && hasPath) {
      const firstSegment =
        path.replace(/^[/?#]+/u, "").split(/[/?#]/u)[0] ?? "";
      add({
        type: "social_handle",
        start,
        end,
        rank: RANK.knownLink,
        brand: brand.keys.has(brandNameKey(firstSegment)),
      });
      continue;
    }
    const labels = host.replace(/^www\./u, "").split(".");
    const suffix = labels[labels.length - 1] ?? "";
    if ((labels[0] ?? "").length < 2) continue;
    if (!strong && !hasPath && FILE_SUFFIXES.has(suffix)) continue;
    add({
      type: "url",
      start,
      end,
      rank: strong ? RANK.schemeUrl : RANK.bareUrl,
      brand: isBrandHost(host.replace(/^www\./u, ""), brand),
    });
  }
  for (const match of text.matchAll(MESSENGER_SCHEME)) {
    const raw = match[0].replace(TRAILING_PUNCTUATION, "");
    add({
      type: "messaging_link",
      start: match.index,
      end: match.index + raw.length,
      rank: RANK.knownLink,
      brand: false,
    });
  }
  for (const match of text.matchAll(SPELLED_URL)) {
    const host = match[0]
      .toLowerCase()
      .replace(new RegExp(SPELLED_URL_DOT, "giu"), ".");
    add({
      type: "url",
      start: match.index,
      end: match.index + match[0].length,
      rank: RANK.bareUrl,
      brand: isBrandHost(host, brand),
    });
  }
}

function phoneCandidates(text: string, add: (c: Candidate) => void): void {
  for (const match of text.matchAll(PHONE_RUN)) {
    const run = match[0];
    const digits = digitCount(run);
    if (digits < MESSAGE_PHONE_MIN_DIGITS || digits > MESSAGE_PHONE_MAX_DIGITS)
      continue;
    const bare = run.replace(/^\(\s*/u, "");
    if (DATE_SHAPE.test(bare) || YEAR_RANGE.test(bare)) continue;
    if (!run.startsWith("+") && THOUSANDS.test(bare)) continue;
    const before = text.slice(Math.max(0, match.index - 30), match.index);
    if (REFERENCE_BEFORE.test(before)) continue;
    add({
      type: "phone",
      start: match.index,
      end: match.index + run.length,
      rank: RANK.phone,
      brand: false,
    });
  }
  // A run of number words, digits allowed among them, with at least one word.
  const tokens = [...text.matchAll(NUMBER_TOKEN)];
  let first = 0;
  while (first < tokens.length) {
    let last = first;
    while (last + 1 < tokens.length) {
      const current = tokens[last];
      const next = tokens[last + 1];
      if (current === undefined || next === undefined) break;
      const gap = text.slice(current.index + current[0].length, next.index);
      if (!NUMBER_GAP.test(gap)) break;
      last += 1;
    }
    const run = tokens.slice(first, last + 1);
    const hasWord = run.some((token) => /\p{L}/u.test(token[0]));
    const digits = run.reduce((sum, token) => sum + spelledDigits(token[0]), 0);
    const head = run[0];
    const tail = run[run.length - 1];
    if (
      hasWord &&
      head !== undefined &&
      tail !== undefined &&
      digits >= MESSAGE_PHONE_MIN_DIGITS &&
      digits <= MESSAGE_PHONE_MAX_DIGITS
    ) {
      add({
        type: "phone",
        start: head.index,
        end: tail.index + tail[0].length,
        rank: RANK.phone,
        brand: false,
      });
    }
    first = last + 1;
  }
}

function handleCandidates(
  text: string,
  brand: Brand,
  add: (c: Candidate) => void,
): void {
  for (const match of text.matchAll(AT_HANDLE)) {
    if (letterCount(match[0]) === 0) continue;
    add({
      type: "social_handle",
      start: match.index,
      end: match.index + match[0].length,
      rank: RANK.atHandle,
      brand: brand.keys.has(brandNameKey(match[0])),
    });
  }
  for (const match of text.matchAll(NAMED_HANDLE)) {
    const range = match.indices?.groups?.["handle"];
    const handle = match.groups?.["handle"];
    if (range === undefined || handle === undefined || letterCount(handle) < 3)
      continue;
    add({
      type: "social_handle",
      start: range[0],
      end: range[1],
      rank: RANK.namedHandle,
      brand: brand.keys.has(brandNameKey(handle)),
    });
  }
}

function candidatesOf(text: string, brand: Brand): Candidate[] {
  const found: Candidate[] = [];
  const add = (candidate: Candidate): void => {
    if (candidate.end > candidate.start) found.push(candidate);
  };
  for (const match of text.matchAll(IBAN)) {
    const alnum = match[0].replace(/[ \-.]/gu, "");
    if (alnum.length < 15 || alnum.length > 34 || digitCount(alnum) < 10)
      continue;
    add({
      type: "iban",
      start: match.index,
      end: match.index + match[0].length,
      rank: RANK.bank,
      brand: false,
    });
  }
  for (const match of text.matchAll(BANK_NUMBER)) {
    const range = match.indices?.groups?.["number"];
    if (range === undefined) continue;
    add({
      type: "iban",
      start: range[0],
      end: range[1],
      rank: RANK.bank,
      brand: false,
    });
  }
  const emails = [
    ...text.matchAll(EMAIL),
    ...[...text.matchAll(WORD_AT_EMAIL)].filter((match) =>
      SPELLED_DOT.test(match[0]),
    ),
  ];
  for (const match of emails) {
    add({
      type: "email",
      start: match.index,
      end: match.index + match[0].length,
      rank: RANK.email,
      brand: false,
    });
  }
  urlCandidates(text, brand, add);
  handleCandidates(text, brand, add);
  phoneCandidates(text, add);
  for (const pattern of CHANNEL_SWITCHES) {
    for (const match of text.matchAll(pattern)) {
      add({
        type: "messaging_link",
        start: match.index,
        end: match.index + match[0].length,
        rank: RANK.channelSwitch,
        brand: false,
      });
    }
  }
  return found;
}

/** The best ranked candidates that do not overlap, in the order of the text, the brand's left out. */
function resolve(candidates: readonly Candidate[]): Candidate[] {
  const ordered = [...candidates].sort(
    (a, b) =>
      a.rank - b.rank ||
      b.end - b.start - (a.end - a.start) ||
      a.start - b.start,
  );
  const kept: Candidate[] = [];
  for (const candidate of ordered) {
    if (
      kept.every(
        (other) => candidate.end <= other.start || candidate.start >= other.end,
      )
    ) {
      kept.push(candidate);
    }
  }
  return kept
    .filter((candidate) => !candidate.brand)
    .sort(
      (a, b) =>
        a.start - b.start ||
        a.end - b.end ||
        MESSAGE_CONTACT_TYPES.indexOf(a.type) -
          MESSAGE_CONTACT_TYPES.indexOf(b.type),
    );
}

/**
 * The contact details of a message body (12 RG47), in the order of the text: a type and a range of
 * the text as received, never the text. `brand` is the brand of the conversation, whose domain and
 * name are not contacts (18 §6.4 N2 to N4). An empty text has none.
 */
export function detectMessageContacts(
  text: string | null | undefined,
  brand?: MessageBrandContext,
): readonly MessageContactFinding[] {
  const context = brandOf(brand);
  const types: MessageContactType[] = [];
  const ranges = locateInNormalised(text, (normalised) =>
    resolve(candidatesOf(normalised, context)).map((candidate) => {
      types.push(candidate.type);
      return [candidate.start, candidate.end] as const;
    }),
  );
  return ranges
    .map((range, index): MessageContactFinding => ({
      type: types[index] ?? "url",
      start: range.start,
      end: range.end,
    }))
    .sort(
      (a, b) =>
        a.start - b.start ||
        a.end - b.end ||
        MESSAGE_CONTACT_TYPES.indexOf(a.type) -
          MESSAGE_CONTACT_TYPES.indexOf(b.type),
    );
}
