// The warning before sending (docs/mvp/12 RG42 to RG44, RG50; 17 §4.7; jalons/l4h/modele.md §2), as pure functions
// outside the components (CLAUDE.md §5). The API says what it found, as ranges of the draft as it was sent (UTF-16
// units, never the text) and a token that proves the warning; this file reads that answer, cuts the draft into
// plain and marked passages, and names the kinds found. It decides nothing: whether a body is flagged is the API's.
import {
  CONTACT_WARNING_DETECTION_PATH_PREFIX,
  CONTACT_WARNING_ISSUE,
  CONTACT_WARNING_TOKEN_PATH,
} from "@influx/contracts/conversations";
import type { RelayResult } from "@influx/web-platform/relay-client";
import type { Say } from "./thread-view";

/** One passage the detector found: its kind and its range in the draft (UTF-16 units, end excluded). */
export type ContactPassage = {
  type: string;
  start: number;
  end: number;
};

/** What the 409 holds: the passages, and the token to send back with the same text to send it anyway. */
export type ContactWarning = {
  passages: readonly ContactPassage[];
  token: string;
};

const PASSAGE_PATTERN = /^([a-z][a-z_]{0,31}):(\d{1,6}):(\d{1,6})$/;

/** The kinds the sentences know, in the order of the data model; any other falls back to a general phrase. */
const KNOWN_TYPES = [
  "email",
  "phone",
  "social_handle",
  "messaging_link",
  "iban",
  "url",
] as const;

/**
 * The warning of a failed send, or null when it is any other refusal: a conflict that carries `contact_warning`,
 * at least one well-formed passage and the token. A malformed answer is no warning (the send then fails as any other).
 */
export function warningOf(
  failed: Extract<RelayResult<unknown>, { kind: "failed" }>,
): ContactWarning | null {
  if (
    failed.code !== "conflict" ||
    !(failed.issues ?? []).includes(CONTACT_WARNING_ISSUE)
  ) {
    return null;
  }
  const passages: ContactPassage[] = [];
  let token: string | null = null;
  for (const detail of failed.details ?? []) {
    if (detail.path === CONTACT_WARNING_TOKEN_PATH) {
      token = detail.issue;
    } else if (detail.path.startsWith(CONTACT_WARNING_DETECTION_PATH_PREFIX)) {
      const match = PASSAGE_PATTERN.exec(detail.issue);
      const start = Number(match?.[2]);
      const end = Number(match?.[3]);
      if (match?.[1] !== undefined && end > start) {
        passages.push({ type: match[1], start, end });
      }
    }
  }
  return token === null || passages.length === 0
    ? null
    : { passages: passages.sort((a, b) => a.start - b.start), token };
}

/** A piece of the draft: its text, and whether it is a passage to look at. */
export type DraftSegment = { text: string; marked: boolean };

/**
 * The draft in order, cut at the passages: ranges beyond the text are cut to it, overlapping or touching ranges are
 * one passage. Nothing is added or removed: the segments joined are the text.
 */
export function segmentsOf(
  text: string,
  passages: readonly ContactPassage[],
): DraftSegment[] {
  const ranges: Array<[number, number]> = [];
  for (const passage of [...passages].sort((a, b) => a.start - b.start)) {
    const start = Math.min(passage.start, text.length);
    const end = Math.min(passage.end, text.length);
    if (end <= start) {
      continue;
    }
    const last = ranges[ranges.length - 1];
    if (last !== undefined && start <= last[1]) {
      last[1] = Math.max(last[1], end);
    } else {
      ranges.push([start, end]);
    }
  }
  const segments: DraftSegment[] = [];
  let at = 0;
  for (const [start, end] of ranges) {
    if (start > at) {
      segments.push({ text: text.slice(at, start), marked: false });
    }
    segments.push({ text: text.slice(start, end), marked: true });
    at = end;
  }
  if (at < text.length) {
    segments.push({ text: text.slice(at), marked: false });
  }
  return segments;
}

/** The kinds found, each once, in the order of the data model (what the sentence names). */
export function typesOf(passages: readonly ContactPassage[]): string[] {
  const found = new Set(passages.map((passage) => passage.type));
  const known = KNOWN_TYPES.filter((type) => found.has(type));
  const others = [...found].filter(
    (type) => !(KNOWN_TYPES as readonly string[]).includes(type),
  );
  return [...known, ...(others.length > 0 ? ["other"] : [])];
}

/** « ce qui ressemble à un numéro de téléphone et une adresse e-mail » (RG43): the kinds as words, joined by `list`. */
export function warningIntroOf(
  warning: ContactWarning,
  say: Say,
  list: (items: readonly string[]) => string,
): string {
  const kinds = list(
    typesOf(warning.passages).map((type) => say(`warning.types.${type}`)),
  );
  return say("warning.intro", { kinds });
}

/** The sentence proper to links (RG43, amended by L4HU-J6), shown before the rule when `url` is among the kinds found. */
export function warningUrlNoteOf(
  warning: ContactWarning,
  say: Say,
): string | null {
  return warning.passages.some((passage) => passage.type === "url")
    ? say("warning.urlNote")
    : null;
}

/**
 * What the screen reader is told when the warning appears: two sentences, the title and the introduction with its
 * kinds (« Avant d'envoyer. Votre message contient … »). Never the draft, which is read on demand in its own group.
 */
export function warningAnnouncementOf(
  warning: ContactWarning,
  say: Say,
  list: (items: readonly string[]) => string,
): string {
  return `${say("warning.title")}. ${warningIntroOf(warning, say, list)}`;
}
