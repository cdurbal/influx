// The decision screen of queue 1 in words, checks and keys (docs/mvp/06 RG6, RG9, RG19, RG65, RG66; 15
// RG27 C1 to C8, RG114 to RG116; 17b §2.4 to §2.6, §4.3; jalons/l2c/file.md A3, A6, A8, A9; L2C-17):
// pure functions of src/components/queue-review-view.ts and queue-review-facts.ts, without a browser.
// The server decides who holds the entry, which version a decision binds and which message is
// acceptable; these only word, check the bounds the contract holds, and say what a refusal means.
import type {
  OpenEntryResponse,
  ReviewReason,
} from "@influx/contracts/backoffice-queues";
import type { RelayResult } from "@influx/web-platform/relay-client";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
  alertLine,
  changesBetween,
  humanCode,
  languageName,
  logoLine,
  profileFacts,
  revisionRows,
} from "../src/components/queue-review-facts";
import {
  clockOffset,
  closedLines,
  decisionNotice,
  EMPTY_DRAFT,
  expiryOf,
  headFacts,
  messagePreview,
  modeOf,
  openFailure,
  publishCheck,
  refusalOf,
  rejectCheck,
  isShowShortcut,
  reviewReleaseStepOf,
  reviewShortcutOf,
  withClaimExpiry,
} from "../src/components/queue-review-view";
import {
  accountLine,
  checkRows,
  conditionsBlock,
  contactProps,
  historyItems,
  knowBlock,
  questionsOf,
} from "../src/components/decision-summary";
import { CheckBlock, ConditionsBlock } from "../src/components/ReviewBlocks";
import { formatTime } from "../src/components/view-model";
import { messages } from "../src/messages/fr";

const t = messages.queueReview;
const AS_OF = "2026-11-04T10:00:00.000Z";
const ME = "7f1c3c1e-2d0b-4a52-9c5e-0d3b8f7a1b22";
const OTHER = "0a9b8c7d-1e2f-4a3b-8c4d-5e6f7a8b9c0d";
const TOKEN = "a".repeat(64);
const minutes = (count: number) =>
  new Date(Date.parse(AS_OF) + count * 60_000).toISOString();

const REASONS: ReviewReason[] = [
  {
    code: "presentation_insufficient",
    position: 2,
    requiresMemberMessage: false,
    message: "Votre présentation ne permet pas de comprendre votre activité.",
    nextStep: "Complétez-la.",
  },
  {
    code: "other",
    position: 8,
    requiresMemberMessage: true,
    message: "Le message de l’équipe INFLUXX :",
    nextStep: "Corrigez.",
  },
];

function view(
  patch: {
    outcome?: OpenEntryResponse["outcome"];
    token?: string | null;
    state?: OpenEntryResponse["entry"]["state"];
    claim?: Partial<OpenEntryResponse["entry"]["claim"]>;
    overdue?: boolean;
    presentation?: string | null;
    tagline?: string | null;
    revisions?: OpenEntryResponse["revisions"];
  } = {},
): OpenEntryResponse {
  return {
    asOf: AS_OF,
    outcome: patch.outcome ?? "claimed",
    reviewToken: patch.token === undefined ? TOKEN : patch.token,
    entry: {
      id: OTHER,
      kind: patch.revisions === undefined ? "submission" : "revision",
      state: patch.state ?? "open",
      createdAt: minutes(-480),
      slaDueAt: minutes(patch.overdue === true ? -192 : 120),
      escalateAt: null,
      overdue: patch.overdue === true,
      claim: {
        holder: { accountId: ME, displayName: "Lou" },
        claimedAt: minutes(-5),
        claimExpiresAt: minutes(25),
        heldByCaller: true,
        ...patch.claim,
      },
      lastForcedRelease: null,
      decision: null,
    },
    account: {
      id: ME,
      countryCode: "FR",
      preferredLanguage: "fr",
      owner: null,
    },
    profile: {
      status: "pending_review",
      submittedAt: AS_OF,
      firstPublishedAt: null,
      completenessPercent: 80,
      brandName: "Maison Test",
      primarySector: "sports_leisure",
      companySize: "11_50",
      websiteDomain: "maison.example",
      tagline: patch.tagline === undefined ? null : patch.tagline,
      presentation:
        patch.presentation === undefined ? "Du matériel." : patch.presentation,
      exclusivityBand: null,
      collaborationRhythm: null,
      offersNonMonetary: null,
      contactRole: "marketing",
      lists: {
        secondarySectors: [],
        targetMarkets: ["FR", "BE"],
        workingLanguages: ["fr"],
        topics: ["fashion"],
        networks: ["instagram"],
        formats: [],
        audienceCountries: [],
        usageRights: [],
      },
      logos: {
        active: {
          id: ME,
          byteSize: 20_480,
          width: 400,
          height: 300,
          activatedAt: AS_OF,
        },
        inReview: null,
      },
      contact: { firstName: "Contact", email: null, phone: null, url: null },
    },
    revisions: patch.revisions ?? [],
    alerts: [],
    reasons: REASONS,
    creatorPreview: {
      companyName: "Maison Test",
      tagline: null,
      hasLogo: true,
      primarySector: "sports_leisure",
      secondarySectors: [],
      companySize: "11_50",
      country: "FR",
      targetMarkets: ["FR", "BE"],
      workingLanguages: ["fr"],
      presentation: "Du matériel.",
      topics: ["fashion"],
      networks: ["instagram"],
      formats: [],
      audienceCountries: [],
      usageRights: [],
      exclusivityBand: null,
      collaborationRhythm: null,
      offersNonMonetary: null,
      contactRole: "marketing",
      badge: null,
      firstPublishedYear: null,
    },
  };
}

type Failed = Exclude<RelayResult<unknown>, { kind: "ok" }>;
const failed = (code: string, issues: string[] = []): Failed => ({
  kind: "failed",
  code,
  issues,
});

describe("E05.1-T03: the mode and the line of facts (17b §2.4; E05.1-S05)", () => {
  it("decides when the claim is the caller's and a token came back", () => {
    expect(modeOf(view())).toBe("deciding");
    expect(modeOf(view({ outcome: "held" }))).toBe("deciding");
    expect(headFacts(view()).at(-1)?.text).toMatch(
      /^· prise en charge par vous à /,
    );
  });

  it("reads, with the holder's name and one sentence, when a colleague holds it: information, not an error", () => {
    const read = view({
      outcome: "read_only",
      token: null,
      claim: {
        holder: { accountId: OTHER, displayName: "Marie" },
        heldByCaller: false,
      },
    });
    expect(modeOf(read)).toBe("readOnly");
    expect(headFacts(read).at(-1)?.text).toMatch(
      /^· En cours — Marie, depuis /,
    );
  });

  it("never decides without a token, and a closed entry names no holder", () => {
    expect(modeOf(view({ token: null }))).toBe("readOnly");
    const closed = view({ outcome: "closed", token: null, state: "published" });
    expect(modeOf(closed)).toBe("closed");
    expect(headFacts(closed).map((fact) => fact.text)).toHaveLength(2);
    expect(closedLines(closed)[0]).toBe(t.closed.published);
  });

  it("says the delay in words, from the instant of the database", () => {
    const late = headFacts(view({ overdue: true })).find(
      (fact) => fact.late === true,
    );
    expect(late?.text).toBe(t.head.late("3 h 12"));
    expect(headFacts(view()).some((fact) => fact.late === true)).toBe(false);
  });
});

describe("the delay of the claim (15 C3, file.md A9)", () => {
  const offset = clockOffset(AS_OF, Date.parse(AS_OF) + 7_000);

  it("keeps the browser clock out of it: the offset corrects it", () => {
    expect(offset).toBe(-7_000);
  });

  it("reminds three minutes before it falls, then says it fell", () => {
    const at = (claimIn: number, clock = Date.parse(AS_OF) + 7_000) =>
      expiryOf(
        view({ claim: { claimExpiresAt: minutes(claimIn) } }),
        clock,
        offset,
      );
    expect(at(25)).toEqual({ kind: "ok" });
    expect(at(3)).toEqual({ kind: "soon", minutes: 3 });
    expect(at(2.5)).toEqual({ kind: "soon", minutes: 3 });
    expect(at(0.2)).toEqual({ kind: "soon", minutes: 1 });
    expect(at(-1)).toEqual({ kind: "expired" });
  });

  it("is silent for a colleague's claim and for an extension: the new expiry replaces the old", () => {
    const read = view({ outcome: "read_only", token: null });
    expect(expiryOf(read, Date.parse(AS_OF), 0)).toEqual({ kind: "none" });
    const extended = withClaimExpiry(
      view({ claim: { claimExpiresAt: minutes(2) } }),
      minutes(32),
    );
    expect(expiryOf(extended, Date.parse(AS_OF), 0)).toEqual({ kind: "ok" });
  });
});

describe("E05.1-T07: the refusal and its message (06 RG66, 15 C6, RG116)", () => {
  it("refuses a refusal without a reason of the list, with the sentence", () => {
    const none = rejectCheck(EMPTY_DRAFT, REASONS, TOKEN);
    expect(none).toEqual({
      ok: false,
      field: "reason",
      error: t.decision.reasonRequired,
    });
    const unknown = rejectCheck(
      { ...EMPTY_DRAFT, reasonCode: "illicit_content" },
      REASONS,
      TOKEN,
    );
    expect(unknown.ok).toBe(false);
  });

  it("sends the reason alone, with the version read, and the comment only when it holds something", () => {
    const draft = {
      ...EMPTY_DRAFT,
      reasonCode: "presentation_insufficient" as const,
    };
    expect(rejectCheck(draft, REASONS, TOKEN)).toEqual({
      ok: true,
      body: { reviewToken: TOKEN, reasonCode: "presentation_insufficient" },
    });
    expect(
      rejectCheck(
        {
          ...draft,
          internalComment: "  vu au téléphone  ",
          memberMessage: "ignoré par la base",
        },
        REASONS,
        TOKEN,
      ),
    ).toEqual({
      ok: true,
      body: {
        reviewToken: TOKEN,
        reasonCode: "presentation_insufficient",
        internalComment: "vu au téléphone",
      },
    });
  });

  it("asks the agent's own text for « Autre », 20 to 500 characters, trimmed", () => {
    const draft = { ...EMPTY_DRAFT, reasonCode: "other" as const };
    expect(rejectCheck(draft, REASONS, TOKEN)).toMatchObject({
      ok: false,
      field: "memberMessage",
      error: t.decision.otherTooShort,
    });
    expect(
      rejectCheck(
        { ...draft, memberMessage: `  ${"a".repeat(19)}  ` },
        REASONS,
        TOKEN,
      ),
    ).toMatchObject({ ok: false, field: "memberMessage" });
    expect(
      rejectCheck({ ...draft, memberMessage: "a".repeat(501) }, REASONS, TOKEN),
    ).toMatchObject({ ok: false, error: t.decision.otherTooLong });
    const sent = rejectCheck(
      { ...draft, memberMessage: ` ${"a".repeat(20)} ` },
      REASONS,
      TOKEN,
    );
    expect(sent).toMatchObject({
      ok: true,
      body: { reasonCode: "other", memberMessage: "a".repeat(20) },
    });
  });

  it("bounds the internal comment, for the publication too", () => {
    const long = { ...EMPTY_DRAFT, internalComment: "c".repeat(1001) };
    expect(publishCheck(long, TOKEN)).toMatchObject({
      ok: false,
      field: "internalComment",
    });
    expect(publishCheck(EMPTY_DRAFT, TOKEN)).toEqual({
      ok: true,
      body: { reviewToken: TOKEN },
    });
    expect(
      publishCheck({ ...EMPTY_DRAFT, internalComment: "ok" }, TOKEN),
    ).toEqual({
      ok: true,
      body: { reviewToken: TOKEN, internalComment: "ok" },
    });
  });

  it("E05.1-CA18: shows what the brand will read: the sentence of the reason, the agent's text for « Autre », what to do", () => {
    const other = REASONS[1];
    if (other === undefined) throw new Error("fixture");
    expect(
      messagePreview(other, {
        ...EMPTY_DRAFT,
        reasonCode: "other",
        memberMessage: " Dites-nous ce que vous vendez. ",
      }),
    ).toEqual({
      paragraphs: [
        "Le message de l’équipe INFLUXX :",
        "Dites-nous ce que vous vendez.",
      ],
      nextStep: "Corrigez.",
    });
    const plain = REASONS[0];
    if (plain === undefined) throw new Error("fixture");
    expect(
      messagePreview(plain, {
        ...EMPTY_DRAFT,
        memberMessage: "pas pour ce motif",
      }).paragraphs,
    ).toEqual([plain.message]);
  });
});

describe("what a refused call means (commit 12 routes)", () => {
  it("reads the entry again on a lost claim, a lifted claim, a stale version, a closed entry, a colleague's claim", () => {
    const cases: [string, string][] = [
      ["held_by_other", "heldByOther"],
      ["claim_lifted", "lifted"],
      ["claim_not_held", "notHeld"],
      ["stale_token", "stale"],
      ["entry_closed", "closed"],
      ["profile_state", "profileState"],
    ];
    for (const [issue, why] of cases) {
      expect(refusalOf(failed("conflict", [issue]))).toEqual({
        kind: "reopen",
        why,
      });
    }
  });

  it("finds the issue even when the holder's name rode along as another word", () => {
    expect(refusalOf(failed("conflict", ["held_by_other", "alice"]))).toEqual({
      kind: "reopen",
      why: "heldByOther",
    });
  });

  it("says a missing required field and a direct contact as sentences, the second on the message field", () => {
    expect(refusalOf(failed("conflict", ["required_field_missing"]))).toEqual({
      kind: "text",
      text: t.decision.requiredMissing,
      field: null,
    });
    expect(refusalOf(failed("validation_failed", ["direct_contact"]))).toEqual({
      kind: "text",
      text: t.decision.otherDirectContact,
      field: "memberMessage",
    });
    expect(
      refusalOf(failed("validation_failed", ["invalid_reason"])),
    ).toMatchObject({ field: "reason" });
  });

  it("names the conflict of interest, signs out on 401, and falls back to the common sentences", () => {
    expect(
      refusalOf(failed("forbidden", ["conflict_of_interest"])),
    ).toMatchObject({
      text: t.errors.conflictOfInterest,
    });
    expect(refusalOf({ kind: "unauthenticated" })).toEqual({
      kind: "signedOut",
    });
    expect(refusalOf(failed("internal_error"))).toEqual({
      kind: "text",
      text: messages.failure.unavailable,
      field: null,
    });
    expect(refusalOf({ kind: "failed" })).toMatchObject({ kind: "text" });
  });

  it("says why an entry could not be opened, with a retry for the failure only", () => {
    expect(openFailure(failed("not_found"))).toEqual({
      text: t.errors.notFound,
      retry: false,
    });
    expect(openFailure(failed("forbidden", ["conflict_of_interest"]))).toEqual({
      text: t.errors.conflictOfInterest,
      retry: false,
    });
    expect(openFailure(failed("forbidden"))).toEqual({
      text: t.errors.forbidden,
      retry: false,
    });
    expect(openFailure({ kind: "failed" })).toEqual({
      text: t.errors.unavailable,
      retry: true,
    });
    expect(openFailure({ kind: "unauthenticated" })).toBe("signedOut");
  });
});

describe("the keyboard (15 RG114, RG115, RG116)", () => {
  const key = (
    name: string,
    target: { tagName: string; isContentEditable: boolean } | null = null,
    extra = {},
  ) =>
    reviewShortcutOf({
      key: name,
      ctrlKey: false,
      metaKey: false,
      altKey: false,
      target,
      ...extra,
    });

  it("E05.1-CA16: maps v, r, l and ? to the gestures that open a panel or give the entry back, never to a decision", () => {
    expect(key("v")).toBe("publish");
    expect(key("r")).toBe("reject");
    expect(key("l")).toBe("release");
    expect(key("?")).toBe("help");
    expect(key("x")).toBeNull();
  });

  it("E05.1-CA17: leaves the letters to a field, but Échap works inside one: it closes the panel and loses nothing", () => {
    const field = { tagName: "TEXTAREA", isContentEditable: false };
    expect(key("r", field)).toBeNull();
    expect(key("Escape", field)).toBe("escape");
    expect(key("v", null, { ctrlKey: true })).toBeNull();
    expect(key("Escape", null, { ctrlKey: true })).toBeNull();
  });
});

describe("the key that shows a visual (L2GU-21)", () => {
  const press = (
    key: string,
    target: { tagName: string; isContentEditable: boolean } | null = null,
    extra = {},
  ) =>
    isShowShortcut({
      key,
      ctrlKey: false,
      metaKey: false,
      altKey: false,
      target,
      ...extra,
    });

  it("is ‹i› alone, taken from nobody typing and from no modified key, and is no gesture of the decision keys", () => {
    expect(press("i")).toBe(true);
    expect(press("v")).toBe(false);
    expect(press("i", { tagName: "TEXTAREA", isContentEditable: false })).toBe(
      false,
    );
    expect(press("i", { tagName: "DIV", isContentEditable: true })).toBe(false);
    expect(press("i", null, { ctrlKey: true })).toBe(false);
    expect(
      reviewShortcutOf({
        key: "i",
        ctrlKey: false,
        metaKey: false,
        altKey: false,
        target: null,
      }),
    ).toBeNull();
  });
});

describe("the exit (17b §2.6)", () => {
  it("writes what was decided, with the reason of a refusal and the mark of a late decision", () => {
    expect(
      decisionNotice("published", "Maison Test", null, false, AS_OF),
    ).toEqual([t.decision.publishedNotice(formatTime(AS_OF))]);
    const lines = decisionNotice(
      "rejected",
      "Maison Test",
      "duplicate_brand",
      true,
      AS_OF,
    );
    expect(lines[0]).toContain("doublon d’une marque déjà inscrite");
    expect(lines[1]).toBe(t.decision.lateMark);
  });
});

describe("what the agent reads (06 RG9, RG19; L2BS-1)", () => {
  it("words a code of a reference list and the characteristics of a logo, never its bytes", () => {
    expect(humanCode("sports_leisure")).toBe("Sports leisure");
    expect(
      logoLine({
        byteSize: 20_480,
        width: 400,
        height: 300,
        activatedAt: null,
      }),
    ).toBe("400 × 300 px · 20 Ko");
    expect(
      logoLine({
        byteSize: null,
        width: null,
        height: null,
        activatedAt: null,
      }),
    ).toBe("caractéristiques indisponibles");
  });

  it("names any language, not French and English only (D105): the message, else Intl in French, else the code readable", () => {
    expect(languageName("de")).toBe("allemand");
    expect(languageName("fr")).toBe(messages.languages.fr);
    expect(languageName("en")).toBe(messages.languages.en);
    // a code the runtime cannot name stays readable, never an empty value
    expect(languageName("zzz_unknown")).toBe("Zzz unknown");
  });

  it("writes the profile as validated: countries by name, a band without a headcount, the unset said", () => {
    const facts = new Map(
      profileFacts(view({ presentation: null })).map((f) => [f.key, f.value]),
    );
    expect(facts.get("targetMarkets")).toBe("France, Belgique");
    expect(facts.get("companySize")).toBe("11 à 50 personnes");
    expect(facts.get("presentation")).toBe(t.unset);
    expect(facts.get("formats")).toBe(t.none);
    expect(facts.get("brandName")).toBe("Maison Test");
  });

  it("writes the tagline as one line just before the presentation, its field named (D106)", () => {
    const facts = profileFacts(
      view({ tagline: "Du matériel pour la montagne." }),
    );
    const keys = facts.map((f) => f.key);
    expect(keys.indexOf("tagline")).toBe(keys.indexOf("presentation") - 1);
    expect(facts.find((f) => f.key === "tagline")).toEqual({
      key: "tagline",
      label: "Accroche",
      value: "Du matériel pour la montagne.",
      multiline: false,
      field: "advertiser.tagline",
    });
    expect(
      new Map(profileFacts(view()).map((f) => [f.key, f.value])).get("tagline"),
    ).toBe(t.unset);
    const [row] = revisionRows([
      {
        id: ME,
        fieldCode: "advertiser.tagline",
        submittedAt: AS_OF,
        validated: { kind: "text", text: null },
        proposed: { kind: "text", text: "Une phrase." },
      },
    ]);
    expect(row).toMatchObject({
      label: "Accroche",
      validated: t.written.emptyValue,
      proposed: "Une phrase.",
      multiline: false,
    });
    expect(
      alertLine({
        code: "direct_contact",
        field: "advertiser.tagline",
        signals: ["email"],
      }),
    ).toBe("Coordonnée possible dans « Accroche » (adresse e-mail).");
  });

  it("puts the validated value next to the proposed one, a removal and a logo said as such", () => {
    const rows = revisionRows([
      {
        id: ME,
        fieldCode: "advertiser.presentation",
        submittedAt: AS_OF,
        validated: { kind: "text", text: "Avant" },
        proposed: { kind: "text", text: "Après" },
      },
      {
        id: OTHER,
        fieldCode: "advertiser.website_domain",
        submittedAt: AS_OF,
        validated: { kind: "text", text: "a.example" },
        proposed: { kind: "text", text: null },
      },
      {
        id: "11111111-1111-4111-8111-111111111111",
        fieldCode: "advertiser.logo",
        submittedAt: AS_OF,
        validated: { kind: "logo", logoObjectId: ME },
        proposed: { kind: "logo", logoObjectId: OTHER },
      },
    ]);
    expect(rows[0]).toMatchObject({
      validated: "Avant",
      proposed: "Après",
      multiline: true,
    });
    expect(rows[1]?.proposed).toBe(t.written.removed);
    expect(rows[2]).toMatchObject({
      validated: t.written.logoCurrent,
      proposed: t.written.logoNew,
    });
  });

  it("words the alerts by field and kind, never by the text found", () => {
    expect(
      alertLine({
        code: "direct_contact",
        field: "advertiser.presentation",
        signals: ["email", "phone"],
      }),
    ).toBe(
      "Coordonnée possible dans « Présentation » (adresse e-mail, numéro de téléphone).",
    );
    expect(
      alertLine({
        code: "duplicate_brand",
        matches: [{ accountId: ME, brandName: "Maison Test" }],
      }),
    ).toContain("Maison Test");
    expect(
      alertLine({
        code: "unusual_website_domain",
        field: "advertiser.website_domain",
      }),
    ).toBe(t.alerts.unusual_website_domain);
  });

  it("tells what changed between two readings, and nothing when nothing did (modifié après examen)", () => {
    const before = view();
    expect(changesBetween(before, view()).labels).toEqual([]);
    const after = changesBetween(
      before,
      view({ presentation: "Un tout autre texte." }),
    );
    expect(after.labels).toEqual([t.facts.presentation]);
    expect(after.keys.has("presentation")).toBe(true);
    expect(after.keys.has("brandName")).toBe(false);
  });
});

// RUJ-05 (E05.1-T03, T07; proto-bo-decision.html; jalons/ruj/modele-po.md §3, §4, §6): the head, « À savoir »,
// « À contrôler », the conditions, the account, the contact and the events, worded from what the opening serves.
describe("E05.1-T03, E05.1-T07, RUJ-05 the decision on a brand profile, block by block", () => {
  const REVISED: OpenEntryResponse["revisions"] = [
    {
      id: ME,
      fieldCode: "advertiser.tagline",
      submittedAt: AS_OF,
      validated: { kind: "text", text: null },
      proposed: { kind: "text", text: "Une phrase." },
    },
    {
      id: OTHER,
      fieldCode: "advertiser.website_domain",
      submittedAt: AS_OF,
      validated: { kind: "text", text: "a.example" },
      proposed: { kind: "text", text: "b.example" },
    },
  ];

  it("E05.1-CA04: writes the facts of the head: the kind, the filing, the deadline, the lateness once and who holds it", () => {
    const facts = headFacts(view()).map((fact) => fact.text);
    expect(facts[0]).toBe(t.head.kinds.submission);
    expect(facts[1]).toMatch(/^· déposée le \d{2}\/\d{2} à /);
    expect(facts[2]).toBe(`· ${t.head.due(formatTime(minutes(120)))}`);
    expect(facts[3]).toBe(`· ${t.head.byMe(formatTime(minutes(-5)))}`);
    const late = headFacts(view({ overdue: true }));
    expect(late.filter((fact) => fact.late === true)).toHaveLength(1);
    expect(late.find((fact) => fact.late === true)?.text).toMatch(
      /^Hors délai depuis /,
    );
    const read = headFacts(
      view({
        outcome: "read_only",
        token: null,
        claim: {
          holder: { accountId: OTHER, displayName: "Marie" },
          heldByCaller: false,
        },
      }),
    ).map((fact) => fact.text);
    expect(read.at(-1)).toBe(
      `· ${t.banner.byOther("Marie", formatTime(minutes(-5)))}`,
    );
    const closed = headFacts(view({ state: "published", token: null }));
    expect(closed.some((fact) => fact.text.includes("échéance"))).toBe(false);
  });

  it("E05.1-CA06: says a first submission, or the fields a revision changes joined by « et »", () => {
    expect(knowBlock(view()).kind).toBe(t.know.submission);
    expect(knowBlock(view({ revisions: REVISED })).kind).toBe(
      t.know.revision(2, "l’accroche et le site web"),
    );
  });

  it("E05.1-CA07: checks the name, the logo, the presentation and the sector, with the questions served only, never « Autre »", () => {
    const rows = checkRows(view(), null);
    expect(rows.map((row) => row.field)).toEqual([
      "advertiser.brand_name",
      "advertiser.logo",
      "advertiser.presentation",
      "advertiser.primary_sector",
    ]);
    const presentation = rows[2];
    expect(presentation?.meta).toContain("12 caractères · langue du compte");
    expect(presentation?.questions).toEqual([
      t.check.questions.presentation_insufficient,
    ]);
    expect(rows[0]?.questions).toEqual([]);
    expect(rows[1]?.logo).toEqual({ id: ME, state: "active" });
    // RUJ-05 fix: the sector and the themes in French, by the labels of the reference lists, never their codes
    expect(rows[3]?.value).toBe("Sport et loisirs");
    expect(rows[3]?.near).toBe(t.check.near("Mode"));
    expect(rows.every((row) => !row.changed && row.before === null)).toBe(true);
    expect(questionsOf("advertiser.contact_role", REASONS)).toEqual([]);
  });

  it("E05.1-CA10: adds a revised tagline and website among the checks, the website internal and out of the conditions", () => {
    const rows = checkRows(view({ revisions: REVISED }), null);
    const tagline = rows.find((row) => row.field === "advertiser.tagline");
    expect(tagline).toMatchObject({
      value: "Une phrase.",
      changed: true,
      before: t.written.emptyValue,
    });
    expect(
      rows.find((row) => row.field === "advertiser.website_domain"),
    ).toMatchObject({
      value: "b.example",
      before: "a.example",
      internal: true,
    });
    expect(
      conditionsBlock(view({ revisions: REVISED }), null).props.map(
        (prop) => prop.key,
      ),
    ).toEqual(["companySize"]);
  });

  it("E05.1-CA11: names what is not filled on one line, and keeps the website internal among the conditions", () => {
    const { props, unset } = conditionsBlock(view(), null);
    expect(props.map((prop) => [prop.key, prop.internal])).toEqual([
      ["companySize", false],
      ["websiteDomain", true],
    ]);
    expect(unset).toBe(
      t.unsetList(
        "secteurs secondaires, exclusivité, rythme de collaboration, contreparties non monétaires, droits d’usage",
      ),
    );
  });

  it("E05.1-CA13: writes the account on one line, the contact lines served only, and the events oldest first", () => {
    const line = accountLine(view());
    expect(line).toContain(t.account.completeness(80));
    expect(line).toContain("fonction de l’interlocuteur : ");
    expect(
      accountLine(
        view({
          revisions: [
            ...REVISED,
            { ...REVISED[0]!, fieldCode: "advertiser.contact_role" },
          ],
        }),
      ),
    ).not.toContain("fonction de l’interlocuteur");
    expect(contactProps(view().profile.contact)).toEqual([
      { key: "firstName", label: t.contact.firstName, value: "Contact" },
    ]);
    expect(historyItems(view()).map((item) => item.text)).toEqual([
      t.history.filed,
      t.history.taken("Lou"),
    ]);
  });

  it("marks « Alerte » on the line of the field an alert names, a likeness on the name, a used domain on the site", () => {
    const badge = messages.creatorReview.alerts.badge;
    const matches = [{ accountId: ME, brandName: "Autre Maison" }];
    const alerted = (alerts: OpenEntryResponse["alerts"]) => {
      const opened = { ...view(), alerts };
      return [
        ...checkRows(opened, null).flatMap((row) =>
          row.alerted ? [row.field] : [],
        ),
        ...conditionsBlock(opened, null).props.flatMap((prop) =>
          prop.alerted === true ? [prop.key] : [],
        ),
      ];
    };
    expect(alerted([])).toEqual([]);
    expect(
      alerted([
        {
          code: "direct_contact",
          field: "advertiser.presentation",
          signals: ["email"],
        },
      ]),
    ).toEqual(["advertiser.presentation"]);
    expect(alerted([{ code: "duplicate_brand", matches }])).toEqual([
      "advertiser.brand_name",
    ]);
    expect(alerted([{ code: "duplicate_domain", matches }])).toEqual([
      "websiteDomain",
    ]);

    // drawn once on each of the two blocks, and nowhere without an alert
    const drawn = (alerts: OpenEntryResponse["alerts"]) => {
      const opened = { ...view(), alerts };
      return [
        renderToStaticMarkup(
          createElement(CheckBlock, {
            view: opened,
            changes: null,
            logo: { kind: "loading" },
          }),
        ),
        renderToStaticMarkup(
          createElement(ConditionsBlock, { view: opened, changes: null }),
        ),
      ].map((markup) => markup.split(`>${badge}<`).length - 1);
    };
    expect(drawn([])).toEqual([0, 0]);
    expect(
      drawn([
        { code: "duplicate_brand", matches },
        {
          code: "unusual_website_domain",
          field: "advertiser.website_domain",
        },
      ]),
    ).toEqual([1, 1]);
  });

  it("asks before giving the entry back only when something was typed", () => {
    expect(reviewReleaseStepOf(EMPTY_DRAFT)).toBe("release");
    expect(reviewReleaseStepOf({ ...EMPTY_DRAFT, internalComment: "  " })).toBe(
      "release",
    );
    expect(reviewReleaseStepOf({ ...EMPTY_DRAFT, internalComment: "vu" })).toBe(
      "confirm",
    );
    expect(reviewReleaseStepOf({ ...EMPTY_DRAFT, reasonCode: "other" })).toBe(
      "confirm",
    );
  });
});
