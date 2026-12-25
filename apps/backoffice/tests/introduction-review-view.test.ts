// L4C-05 (docs/mvp/11 RG32, RG33; 13 RG32; 17b §2.5, §3.1, I10; archives/jalons/l4c/modele.md §2, §3): the pure parts of the
// decision screen of an introduction, without a browser. The opening is read into the shape the claimed queues share
// (the claim, the deadline of a proposal of INFLUXX that has none, a decided entry that serves no file), the line of
// facts says the claim in the words of the line, the alerts are written from the answer (a contact by type and
// position, never its text), the texts of the members go through untouched, and no amount, no tariff, no contact
// detail is worded anywhere (D46, D48, D78).
import type {
  IntroductionCase,
  OpenIntroductionResponse,
} from "@influx/contracts/backoffice-introductions";
import { describe, expect, it } from "vitest";
import { claimedModeOf } from "../src/components/claimed-entry-view";
import {
  alertLines,
  badgeLines,
  brandLines,
  creatorLines,
  creatorNetworkLine,
  entryTitle,
  foldedPartiesOf,
  historyLines,
  introductionFacts,
  introductionViewOf,
  situationLines,
  writtenOf,
} from "../src/components/introduction-review-view";

const ID = "11111111-1111-4111-8111-111111111111";
const SUB_B = "22222222-2222-4222-8222-222222222222";
const SUB_C = "33333333-3333-4333-8333-333333333333";
const NET = "44444444-4444-4444-8444-444444444444";
const ASOF = "2026-12-23T10:00:00.000Z";

const HISTORY = {
  total: 3,
  open: 1,
  revealed: 1,
  rejected: 1,
  withdrawn: 0,
  expired: 0,
  invited: 2,
  accepted: 1,
  declined: 1,
  rejectedByReason: [{ reasonCode: "other", count: 1 }],
  declinedByReason: [],
};

function caseOf(patch: Partial<IntroductionCase> = {}): IntroductionCase {
  return {
    id: ID,
    reference: "MER-2026-0042",
    origin: "brand_contact_request",
    status: "pending_review",
    createdAt: "2026-12-22T09:00:00.000Z",
    slaDueAt: "2026-12-23T09:00:00.000Z",
    overdue: true,
    decidedAt: null,
    rejectionReasonCode: null,
    owner: null,
    campaign: {
      id: "55555555-5555-4555-8555-555555555555",
      title: "Lancement été",
      reference: "CMP-0007",
      status: "published",
    },
    advertiser: {
      tradingName: "Maison Aurore",
      active: true,
      terms: {
        versionId: "66666666-6666-4666-8666-666666666666",
        versionLabel: "2026-01",
        locale: "fr",
        effectiveFrom: null,
      },
      history: HISTORY,
      contact: { firstName: "Claire", role: "Responsable marque" },
      profile: {
        status: "published",
        completenessPercent: 90,
        primarySector: "beauty",
      },
      badges: [],
    },
    creator: {
      alias: "lumi",
      active: true,
      terms: null,
      history: HISTORY,
      legalFirstName: "Léa",
      legalLastName: "Martin",
      networks: [
        {
          id: NET,
          networkCode: "instagram",
          isPrimary: true,
          handle: "lea.martin",
          pseudonym: null,
          followers: 12_400,
          postsLast30Days: 12,
          avgComments: 85,
          engagementRateBp: 350,
          measuredAt: "2026-06-01T00:00:00.000Z",
          source: "declared",
        },
      ],
      topics: { primary: "beauty", secondary: ["fashion"] },
      availability: { band: "lt_1m", declaredAt: "2026-12-01T00:00:00.000Z" },
      badges: [
        {
          level: "account_verified",
          state: "to_refresh",
          grantedAt: "2026-05-01T00:00:00.000Z",
          networkId: NET,
        },
      ],
    },
    submissions: [],
    alerts: [],
    ...patch,
  };
}

function openOf(
  outcome: OpenIntroductionResponse["outcome"],
  file: IntroductionCase | null = caseOf(),
): OpenIntroductionResponse {
  const holder = { accountId: ID, displayName: "Camille" };
  return {
    asOf: ASOF,
    outcome,
    holder: outcome === "closed" ? null : holder,
    claimedAt: outcome === "closed" ? null : "2026-12-23T09:30:00.000Z",
    claimExpiresAt: outcome === "closed" ? null : "2026-12-23T10:30:00.000Z",
    case: file,
  };
}

const MONEY = /€|\$|\b(?:EUR|USD)\b|[Tt]arif|[Cc]ommission|[Bb]udget/;

describe("the opening, read into the shape of the claimed queues", () => {
  it("decides when the claim is the caller's, binds nothing but the holder's mark", () => {
    const view = introductionViewOf(openOf("claimed"), ID);
    expect(claimedModeOf(view)).toBe("deciding");
    expect(view.reviewToken).toBe(ID);
    expect(view.entry.state).toBe("open");
    expect(view.entry.claim.heldByCaller).toBe(true);
    expect(entryTitle(view)).toBe("MER-2026-0042");
  });

  it("reads, with the colleague named, when the claim is another agent's", () => {
    const view = introductionViewOf(openOf("read_only"), ID);
    expect(claimedModeOf(view)).toBe("readOnly");
    expect(view.reviewToken).toBeNull();
    expect(view.entry.claim.heldByCaller).toBe(false);
  });

  it("is closed, with no file and no title, once the introduction is decided", () => {
    const view = introductionViewOf(openOf("closed", null), ID);
    expect(claimedModeOf(view)).toBe("closed");
    expect(view.case).toBeNull();
    expect(view.entry.id).toBe(ID);
    expect(entryTitle(view)).toBe("");
    expect(introductionFacts(view).every((fact) => fact.late !== true)).toBe(
      true,
    );
  });

  it("carries the state of an INFLUXX proposal a closed opening came with, and none otherwise (L4E-07)", () => {
    const proposal = {
      status: "approved" as const,
      revealed: false,
      withdrawal: null,
    };
    const closed = { ...openOf("closed", null), proposal };
    expect(introductionViewOf(closed, ID).proposal).toEqual(proposal);
    expect(introductionViewOf(openOf("closed", null), ID).proposal).toBeNull();
  });

  it("is closed when the file shows a decided status", () => {
    const view = introductionViewOf(
      openOf("read_only", caseOf({ status: "approved" })),
      ID,
    );
    expect(claimedModeOf(view)).toBe("closed");
  });

  it("holds the creation instant for the deadline of a proposal of INFLUXX, and says it has none", () => {
    const file = caseOf({
      origin: "influx_proposal",
      slaDueAt: null,
      overdue: false,
    });
    const view = introductionViewOf(openOf("claimed", file), ID);
    expect(view.hasDeadline).toBe(false);
    expect(view.entry.slaDueAt).toBe(file.createdAt);
    const words = introductionFacts(view)
      .map((fact) => fact.text)
      .join(" ");
    expect(words).toContain("Sans échéance");
    expect(words).not.toContain("Hors délai");
    expect(
      situationLines(view).find((line) => line.label === "Échéance")?.value,
    ).toContain("Sans échéance");
  });
});

describe("the party that starts folded under 1 280 px (17b §3.1)", () => {
  it("folds the brand for a candidature: it is the creator who is examined", () => {
    expect(foldedPartiesOf("creator_application")).toEqual({
      brand: true,
      creator: false,
    });
  });

  it("folds the creator for a contact request: it is the brand who is examined", () => {
    expect(foldedPartiesOf("brand_contact_request")).toEqual({
      brand: false,
      creator: true,
    });
  });

  it("folds neither for a proposal of INFLUXX", () => {
    expect(foldedPartiesOf("influx_proposal")).toEqual({
      brand: false,
      creator: false,
    });
  });
});

describe("the line of facts", () => {
  it("says the opening is the caller's claim, and the lateness once", () => {
    const view = introductionViewOf(openOf("claimed"), ID);
    const facts = introductionFacts(view);
    expect(facts.map((fact) => fact.text).join(" ")).toMatch(
      /Vous avez pris cette entrée en charge à \d{2} h \d{2}/,
    );
    expect(facts.filter((fact) => fact.late === true)).toHaveLength(1);
  });

  it("names the colleague and the hour of the claim when another agent holds it", () => {
    const view = introductionViewOf(openOf("read_only"), ID);
    const words = introductionFacts(view)
      .map((fact) => fact.text)
      .join(" ");
    expect(words).toMatch(
      /Déjà prise en charge par Camille depuis \d{2} h \d{2}/,
    );
    expect(words).not.toContain("Vous avez pris");
  });
});

describe("the two parties", () => {
  it("words the brand by its first name and role, never an address", () => {
    const lines = brandLines(caseOf().advertiser);
    const text = lines.map((line) => `${line.label} ${line.value}`).join(" ");
    expect(text).toContain("Maison Aurore");
    expect(text).toContain("Claire, Responsable marque");
    expect(text).not.toMatch(/@|https?:|\+\d/);
    expect(text).not.toMatch(MONEY);
  });

  it("words the creator identified: real name, topics, availability, badge by network, exact figures", () => {
    const file = caseOf();
    const lines = creatorLines(file.creator);
    expect(lines.find((line) => line.label === "Nom réel")?.value).toBe(
      "Léa Martin",
    );
    expect(
      lines.find((line) => line.label === "Disponibilité")?.value,
    ).toContain("moins d’un mois");
    const badges = badgeLines(file.creator.badges, file.creator.networks);
    expect(badges[0]).toContain("Instagram");
    expect(badges[0]).toContain("à réexaminer");
    const line = creatorNetworkLine(file.creator.networks[0]!);
    expect(line).toContain("12");
    expect(line).not.toMatch(/€|tarif/i);
  });

  it("counts the history and lists the typed reasons, in numbers only", () => {
    const history = historyLines(HISTORY);
    expect(history.counts).toHaveLength(8);
    expect(history.counts.every((line) => /^\d+$/.test(line.value))).toBe(true);
    expect(history.rejected).toEqual([{ label: "Autre", value: "1" }]);
    expect(history.declined).toEqual([]);
  });
});

describe("the texts of the members", () => {
  it("go through untouched: raw, uncut, markup and bidirectional controls kept", () => {
    const pitch = `<b>Bonjour</b> & merci\n\n‮texte‬ ${"long ".repeat(800)}`;
    const concept = "  Idée : <script>x</script>\n  ligne 2  ";
    const written = writtenOf({
      id: SUB_B,
      side: "advertiser",
      kind: "brand_contact_request",
      attemptNo: null,
      pitch,
      concept,
      acceptsGift: true,
      availableOnPeriod: null,
      createdAt: "2026-12-22T09:00:00.000Z",
      formats: [{ networkCode: "instagram", formatCode: "reel" }],
    });
    expect(written.pitch).toBe(pitch);
    expect(written.concept).toBe(concept);
    expect(written.attempt).toBeNull();
    expect(written.heading).toContain("Motif de la marque");
    expect(written.facts).toEqual([
      { label: "Accepte un envoi de produit", value: "Oui" },
    ]);
    expect(written.formats[0]).toContain("Instagram");
  });

  it("number the attempt of an application", () => {
    const written = writtenOf({
      id: SUB_C,
      side: "creator",
      kind: "creator_application",
      attemptNo: 2,
      pitch: "Candidature",
      concept: null,
      acceptsGift: null,
      availableOnPeriod: true,
      createdAt: "2026-12-22T10:00:00.000Z",
      formats: [],
    });
    expect(written.attempt).toBe("tentative 2");
    expect(written.heading).toContain("Candidature du créateur");
    expect(written.facts).toEqual([
      { label: "Disponible sur la période", value: "Oui" },
    ]);
  });
});

describe("the alerts", () => {
  const file = caseOf({
    submissions: [
      {
        id: SUB_B,
        side: "advertiser",
        kind: "brand_contact_request",
        attemptNo: null,
        pitch: "Écrivez-moi sur nom@exemple.fr",
        concept: null,
        acceptsGift: null,
        availableOnPeriod: null,
        createdAt: "2026-12-22T09:00:00.000Z",
        formats: [],
      },
    ],
    alerts: [
      {
        code: "direct_contact",
        submissionId: SUB_B,
        field: "pitch",
        findings: [
          { signal: "email", start: 17, end: 30 },
          { signal: "url", start: 40, end: 52 },
        ],
      },
      { code: "both_sought" },
      { code: "party_suspended", side: "creator" },
      {
        code: "stale_figures",
        networkId: NET,
        measuredAt: "2026-06-01T00:00:00.000Z",
      },
      { code: "campaign_closed", status: "closed" },
    ],
  });

  it("word every alert of the API, in written words, none by a colour or a count alone", () => {
    const lines = alertLines(file, ASOF);
    expect(lines.map((line) => line.code)).toEqual([
      "direct_contact",
      "both_sought",
      "party_suspended",
      "stale_figures",
      "campaign_closed",
    ]);
    expect(lines.every((line) => line.text.length > 10)).toBe(true);
    expect(new Set(lines.map((line) => line.key)).size).toBe(5);
  });

  it("point at a contact by type and position, never by its text", () => {
    const [contact] = alertLines(file, ASOF);
    expect(contact?.text).toContain("adresse e-mail, lien");
    expect(contact?.text).toContain("18–30, 41–52");
    expect(contact?.text).not.toContain("nom@exemple.fr");
  });

  it("say that both parties looked for each other, and the days of stale figures", () => {
    const lines = alertLines(file, ASOF);
    expect(lines[1]?.text).toBe(
      "Les deux parties se sont cherchées — la marque a demandé ce créateur et le créateur a candidaté à cette campagne. Valider révélera immédiatement les deux identités.",
    );
    expect(lines[3]?.text).toContain("Instagram");
    expect(lines[3]?.text).toContain("205 jours");
  });

  it("say nothing of money", () => {
    for (const line of alertLines(file, ASOF)) {
      expect(line.text).not.toMatch(MONEY);
    }
  });
});
