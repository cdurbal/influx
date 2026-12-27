// L4H-08 (docs/mvp/12 RG42 to RG44, RG50; 17 §4.7; jalons/l4h/modele.md §2): the warning before sending as pure
// functions. The API's 409 is read into passages and a token (a malformed one is no warning); the draft is cut at the
// passages without losing a character; the kinds are named once each; the sentences exist in both languages and carry
// the rule of RG43 word for word, never a word of sanction.
import { createTranslator } from "next-intl";
import { describe, expect, it } from "vitest";
import {
  segmentsOf,
  typesOf,
  warningAnnouncementOf,
  warningIntroOf,
  warningOf,
  warningUrlNoteOf,
} from "@/components/conversations/contact-warning-view";
import type { Say } from "@/components/conversations/thread-view";
import en from "@/locales/en/conversations.json";
import fr from "@/locales/fr/conversations.json";

const LOCALES = { fr, en } as const;
function sayOf(locale: "fr" | "en"): Say {
  const t = createTranslator({
    locale,
    messages: { conversations: LOCALES[locale] },
    namespace: "conversations.thread",
  });
  return (key, values) => t(key as Parameters<typeof t>[0], values);
}
const FR = sayOf("fr");
const EN = sayOf("en");
const list = (items: readonly string[]) => items.join(" et ");

function failed(over: {
  code?: string;
  issues?: string[];
  details?: Array<{ path: string; issue: string }>;
}) {
  return { kind: "failed" as const, ...over };
}

describe("warningOf", () => {
  it("reads the passages in order of position, and the token", () => {
    const warning = warningOf(
      failed({
        code: "conflict",
        issues: ["contact_warning"],
        details: [
          { path: "detections.1", issue: "email:30:50" },
          { path: "detections.0", issue: "phone:5:20" },
          { path: "warningToken", issue: "v1.1.abc" },
        ],
      }),
    );
    expect(warning).toEqual({
      token: "v1.1.abc",
      passages: [
        { type: "phone", start: 5, end: 20 },
        { type: "email", start: 30, end: 50 },
      ],
    });
  });

  it("is no warning for another refusal, a missing token, no passage or a malformed passage", () => {
    const details = [
      { path: "detections.0", issue: "phone:5:20" },
      { path: "warningToken", issue: "v1.1.abc" },
    ];
    expect(
      warningOf(
        failed({ code: "conflict", issues: ["pair_blocked"], details }),
      ),
    ).toBeNull();
    expect(
      warningOf(
        failed({
          code: "validation_failed",
          issues: ["contact_warning"],
          details,
        }),
      ),
    ).toBeNull();
    expect(
      warningOf(
        failed({
          code: "conflict",
          issues: ["contact_warning"],
          details: details.slice(0, 1),
        }),
      ),
    ).toBeNull();
    expect(
      warningOf(
        failed({
          code: "conflict",
          issues: ["contact_warning"],
          details: details.slice(1),
        }),
      ),
    ).toBeNull();
    expect(
      warningOf(
        failed({
          code: "conflict",
          issues: ["contact_warning"],
          details: [
            { path: "detections.0", issue: "phone:20:5" },
            { path: "detections.1", issue: "not a passage" },
            details[1]!,
          ],
        }),
      ),
    ).toBeNull();
    expect(warningOf(failed({ code: "conflict" }))).toBeNull();
  });
});

describe("segmentsOf", () => {
  const text = "Call me on 0601020304 or write to me";
  it("cuts the draft at the passages and loses nothing", () => {
    const segments = segmentsOf(text, [{ type: "phone", start: 11, end: 21 }]);
    expect(segments).toEqual([
      { text: "Call me on ", marked: false },
      { text: "0601020304", marked: true },
      { text: " or write to me", marked: false },
    ]);
    expect(segments.map((s) => s.text).join("")).toBe(text);
  });

  it("joins overlapping and touching passages, cuts one beyond the text, and is whole without any", () => {
    const joined = segmentsOf(text, [
      { type: "phone", start: 11, end: 16 },
      { type: "phone", start: 14, end: 21 },
      { type: "email", start: 21, end: 24 },
    ]);
    expect(joined.filter((s) => s.marked).map((s) => s.text)).toEqual([
      "0601020304 or",
    ]);
    const beyond = segmentsOf("abc", [{ type: "url", start: 1, end: 99 }]);
    expect(beyond).toEqual([
      { text: "a", marked: false },
      { text: "bc", marked: true },
    ]);
    expect(segmentsOf("abc", [{ type: "url", start: 50, end: 99 }])).toEqual([
      { text: "abc", marked: false },
    ]);
    expect(segmentsOf("abc", [])).toEqual([{ text: "abc", marked: false }]);
    expect(segmentsOf("", [])).toEqual([]);
  });

  it("starts and ends on a passage", () => {
    expect(segmentsOf("abcd", [{ type: "iban", start: 0, end: 4 }])).toEqual([
      { text: "abcd", marked: true },
    ]);
  });
});

describe("typesOf", () => {
  it("names each kind once, in the order of the data model, and any unknown one as « other » once", () => {
    expect(
      typesOf([
        { type: "url", start: 0, end: 1 },
        { type: "phone", start: 2, end: 3 },
        { type: "phone", start: 4, end: 5 },
        { type: "mystery", start: 6, end: 7 },
        { type: "weird", start: 8, end: 9 },
      ]),
    ).toEqual(["phone", "url", "other"]);
  });
});

describe("the sentences", () => {
  const warning = {
    token: "t",
    passages: [
      { type: "phone", start: 0, end: 3 },
      { type: "email", start: 5, end: 9 },
    ],
  };
  it("name the kinds in both languages", () => {
    expect(warningIntroOf(warning, FR, list)).toBe(
      "Votre message contient ce qui ressemble à une adresse e-mail et un numéro de téléphone.",
    );
    expect(warningIntroOf(warning, EN, list)).toMatch(
      /an? e-?mail address et a phone number/i,
    );
  });

  it("keep the rule of RG43 word for word, two actions, and no word of sanction", () => {
    expect(FR("warning.rule")).toBe(
      "Les échanges se passent ici. En dehors, INFLUXX ne peut plus vous accompagner ni intervenir en cas de problème.",
    );
    expect(FR("warning.amend")).toBe("Modifier mon message");
    expect(FR("warning.sendAnyway")).toBe("Envoyer quand même");
    for (const say of [FR, EN]) {
      const all = [
        say("warning.title"),
        say("warning.rule"),
        say("warning.amend"),
        say("warning.sendAnyway"),
        say("warning.draftLabel"),
      ].join(" ");
      expect(all).not.toMatch(
        /sanction|suspen|interdit|banni|penalt|ban(ned)?\b|forbidden|violat|infraction/i,
      );
    }
  });

  it("say links are not clickable, first, when url is among the kinds, alone or not", () => {
    const withUrl = {
      token: "t",
      passages: [
        { type: "phone", start: 0, end: 3 },
        { type: "url", start: 5, end: 9 },
      ],
    };
    expect(warningUrlNoteOf(withUrl, FR)).toBe(
      "Les liens ne sont pas cliquables ici : l'autre personne devra le copier.",
    );
    expect(warningUrlNoteOf(withUrl, EN)).toBe(
      "Links are not clickable here: the other person will have to copy it.",
    );
    expect(
      warningUrlNoteOf({ token: "t", passages: [withUrl.passages[1]!] }, FR),
    ).not.toBeNull();
  });

  it("say nothing about links for the other kinds", () => {
    expect(warningUrlNoteOf(warning, FR)).toBeNull();
    expect(warningUrlNoteOf(warning, EN)).toBeNull();
  });

  it("announce two sentences, the title and the introduction, and never the draft", () => {
    const draft = "Appelez-moi au 06 12 34 56 78 ce soir";
    const announced = warningAnnouncementOf(warning, FR, list);
    expect(announced).toBe(
      "Avant d'envoyer. Votre message contient ce qui ressemble à une adresse e-mail et un numéro de téléphone.",
    );
    expect(announced.split(/(?<=\.)\s/)).toHaveLength(2);
    expect(announced).not.toContain("06 12");
    expect(announced).not.toContain(draft);
    expect(warningAnnouncementOf(warning, EN, list)).toMatch(
      /^[^.]+\. [^.]+\.$/,
    );
  });
});
