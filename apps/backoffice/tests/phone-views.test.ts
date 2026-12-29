// L4K-08 (D58, P13; docs/mvp/17b §1.7; jalons/l4k/vues-telephone.md §1, §2): queue 8 on a phone, the pure parts and the
// classes, without a browser. Which paths a phone opens (queue 8 and its entries, nothing else, RU-20 unchanged for
// the rest), what a row and the entry say (the trading name and the alias, the deadline in words, never a registered name,
// a contact, a real name, a link nor an amount, D46, D48, D78), the links of the views at 44 px, and the thresholds read
// by `small-window.ts` alone (G-10).
import type {
  IntroductionCase,
  IntroductionQueueRow,
} from "@influx/contracts/backoffice-introductions";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { phonePathOf, phoneViewOf } from "../src/components/bo-nav";
import { listRowOf } from "../src/components/introduction-queue-view";
import { PhoneViewLinks } from "../src/components/PhoneBand";
import {
  PHONE_BAR_CLASSES,
  PHONE_ROW_CLASSES,
  PHONE_SHEET_ACTIONS_CLASSES,
  phoneLinkClasses,
} from "../src/components/phone-classes";
import {
  phoneBrandLines,
  phoneCreatorLines,
  phoneRevealLines,
  phoneRowLabel,
  phoneRowOf,
  revealAfterRefusal,
} from "../src/components/phone-view";
import { SMALL_ACTION_CLASSES } from "../src/components/ui/small-screen-guard-classes";
import { mountDecision } from "../src/lib/small-window";
import { messages } from "../src/messages/fr";

const ASOF = "2026-12-23T10:00:00.000Z";
const ENTRY = "0b7f3a0e-5a3b-4a52-8a6c-2d4e5f6a7b01";

function queueRow(over: Partial<IntroductionQueueRow> = {}) {
  return listRowOf({
    id: ENTRY,
    reference: "MER-2026-000118",
    origin: "brand_contact_request",
    tradingName: "Maison Lune",
    creatorAlias: "luna.studio",
    campaign: { title: "Été 2027", reference: "CAM-2026-000042" },
    createdAt: "2026-12-22T08:00:00.000Z",
    slaDueAt: "2026-12-23T12:05:00.000Z",
    overdue: false,
    claim: { holder: null, claimExpiresAt: null, heldByCaller: false },
    ...over,
  });
}

const HISTORY = {
  total: 0,
  open: 0,
  revealed: 0,
  rejected: 0,
  withdrawn: 0,
  expired: 0,
  invited: 0,
  accepted: 0,
  declined: 0,
  rejectedByReason: [],
  declinedByReason: [],
};

function caseOf(): IntroductionCase {
  return {
    id: ENTRY,
    reference: "MER-2026-000118",
    origin: "brand_contact_request",
    status: "pending_review",
    createdAt: "2026-12-22T09:00:00.000Z",
    slaDueAt: "2026-12-23T09:00:00.000Z",
    overdue: false,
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
      terms: null,
      history: HISTORY,
      contact: { firstName: "Claire", role: "Responsable marque" },
      profile: null,
      badges: [],
    },
    creator: {
      alias: "lumi",
      active: true,
      terms: null,
      history: HISTORY,
      legalFirstName: "Léa",
      legalLastName: "Martin",
      networks: [],
      topics: { primary: null, secondary: [] },
      availability: { band: null, declaredAt: null },
      badges: [],
    },
    submissions: [],
    alerts: [],
  };
}

describe("queue 8 on a phone (L4K-08)", () => {
  it("L4K-T8: opens queue 8 and its entries on a phone, and no other page", () => {
    expect(phonePathOf("/files/mises-en-relation")).toBe(true);
    expect(phonePathOf(`/files/mises-en-relation/${ENTRY}`)).toBe(true);
    expect(phoneViewOf(`/files/mises-en-relation/${ENTRY}`)).toBe(
      "introductionQueue",
    );
    for (const other of [
      "/",
      "/comptes",
      "/files",
      "/files/verifications",
      "/files/mises-en-relation-bis",
      "/reglages/equipe",
      "/conversations-bis",
    ]) {
      expect(phonePathOf(other)).toBe(false);
      expect(phoneViewOf(other)).toBeNull();
    }
  });

  it("L4K-T8: lets a phone path mount in a small window, the others keep RU-20 (wait, unmount, keep hidden)", () => {
    expect(mountDecision("small", false, false, true)).toBe("mount");
    expect(mountDecision("small", false, true, true)).toBe("mount");
    expect(mountDecision("unknown", false, false, true)).toBe("wait");
    expect(mountDecision("small", false, false)).toBe("wait");
    expect(mountDecision("small", false, true)).toBe("unmount");
    expect(mountDecision("small", true, true)).toBe("keep-hidden");
    expect(mountDecision("large", false, false)).toBe("mount");
  });

  it("L4K-T8: says a row with the trading name, the reference, the deadline, the origin, the alias and the campaign", () => {
    const row = phoneRowOf(queueRow(), ASOF);
    expect(row.href).toBe(`/files/mises-en-relation/${ENTRY}`);
    expect(row.brand).toBe("Maison Lune");
    expect(row.alias).toBe("luna.studio");
    expect(row.campaign).toBe("Été 2027 · CAM-2026-000042");
    expect(row.origin).toBe("Demande de contact");
    expect(row.due).toEqual({ late: false, text: "dans 2 h 05" });
    expect(row.holder).toBeNull();
    expect(row.title).toBe("Maison Lune · Réf. MER-2026-000118");
    expect(row.source).toBe("Demande de contact · luna.studio");
    expect(row.place).toBe("Été 2027 · CAM-2026-000042");
    expect(row.label).toContain("Maison Lune");
  });

  it("L4K-T8: writes an overdue entry « Hors délai », never the colour alone, and names the holder of a lock", () => {
    const row = phoneRowOf(
      queueRow({
        overdue: true,
        slaDueAt: "2026-12-23T06:48:00.000Z",
        claim: {
          holder: {
            accountId: "6f6a1f0e-0c5e-4a33-9d3e-1d6f3a5b7c01",
            displayName: "Marie D.",
          },
          claimExpiresAt: "2026-12-23T10:30:00.000Z",
          heldByCaller: false,
        },
      }),
      ASOF,
    );
    expect(row.due?.late).toBe(true);
    expect(row.due?.text).toMatch(/^Hors délai : /);
    expect(row.holder).toMatch(/^Pris par Marie D\./);
  });

  it("L4K-fix-2 J5: the name of a row carries what it writes, « Hors délai », the origin, the alias and the lock", () => {
    const row = phoneRowOf(
      queueRow({
        overdue: true,
        slaDueAt: "2026-12-23T06:48:00.000Z",
        claim: {
          holder: {
            accountId: "6f6a1f0e-0c5e-4a33-9d3e-1d6f3a5b7c01",
            displayName: "Marie D.",
          },
          claimExpiresAt: "2026-12-23T10:30:00.000Z",
          heldByCaller: false,
        },
      }),
      ASOF,
    );
    for (const words of [
      row.title,
      row.due?.text ?? "",
      row.source,
      row.origin,
      row.alias,
      row.place,
      row.holder ?? "",
    ]) {
      expect(words).not.toBe("");
      expect(row.label).toContain(words);
    }
    expect(row.label).toContain("Hors délai");
    expect(row.label.indexOf(row.title)).toBeLessThan(
      row.label.indexOf(row.source),
    );
    expect(phoneRowLabel(["a", null, "b"])).toBe("a. b");
    expect(phoneRowLabel([null])).toBe("");
    const free = phoneRowOf(queueRow(), ASOF);
    expect(free.label).not.toContain("Pris par");
    expect(free.label).not.toContain("Hors délai");
  });

  it("L4K-fix-2 J3: a refused reveal keeps its sheet open on a phone and closes its dialog at the workstation", () => {
    expect(revealAfterRefusal(true, "confirm")).toBe("confirm");
    expect(revealAfterRefusal(true, "reauth")).toBe("reauth");
    expect(revealAfterRefusal(true, null)).toBeNull();
    expect(revealAfterRefusal(false, "confirm")).toBeNull();
    expect(revealAfterRefusal(false, "reauth")).toBeNull();
  });

  it("L4K-T8: a row carries no identity, no amount and no rate (D46, D48, D78)", () => {
    const text = JSON.stringify(phoneRowOf(queueRow(), ASOF));
    expect(text).not.toMatch(/@|€|%|\+\d{6}/);
    expect(Object.keys(phoneRowOf(queueRow(), ASOF)).sort()).toEqual(
      [
        "alias",
        "brand",
        "campaign",
        "due",
        "holder",
        "href",
        "id",
        "label",
        "origin",
        "place",
        "reference",
        "source",
        "title",
      ].sort(),
    );
  });

  it("L4K-T8: the entry shows no contact of the brand and no real name of the creator, the reveal recap names no one", () => {
    const file = caseOf();
    const brand = JSON.stringify(phoneBrandLines(file.advertiser));
    const creator = JSON.stringify(phoneCreatorLines(file.creator));
    const reveal = JSON.stringify(phoneRevealLines(file));
    expect(brand).toContain("Maison Aurore");
    expect(brand).not.toContain("Claire");
    expect(creator).toContain("lumi");
    expect(creator).not.toMatch(/Léa|Martin/);
    expect(reveal).toContain("Maison Aurore");
    expect(reveal).toContain("lumi");
    expect(reveal).not.toMatch(/Claire|Léa|Martin/);
  });

  it("L4K-T8: the links of the views are 44 px, tell the current one by aria-current and lead to queue 8 only", () => {
    const html = renderToStaticMarkup(
      createElement(PhoneViewLinks, { current: "introductionQueue" }),
    );
    expect(html).toContain('aria-current="page"');
    expect(html).toContain('href="/files/mises-en-relation"');
    expect(html).toContain("Mises en relation");
    expect(phoneLinkClasses(true)).toContain("min-h-(--size-touch-target)");
    expect(phoneLinkClasses(false)).toContain("min-h-(--size-touch-target)");
    const none = renderToStaticMarkup(
      createElement(PhoneViewLinks, { current: null }),
    );
    expect(none).not.toContain("aria-current");
  });

  it("L4K-T8: the screen « poste de travail » leads to the phone views and its actions are 44 px", () => {
    expect(messages.shell.workstationOnly.body).toContain(
      "la file des mises en relation",
    );
    expect(messages.shell.workstationOnly.body).not.toContain(
      "mise en service",
    );
    expect(SMALL_ACTION_CLASSES).toContain("min-h-(--size-touch-target)");
  });

  it("L4K-T8: the bar, the rows and the buttons of a sheet use tokens, in a small window alone, never a length in JavaScript", () => {
    expect(PHONE_BAR_CLASSES).toContain("bo-small:flex");
    expect(PHONE_BAR_CLASSES).toContain("--spacing-bo-safe-bottom");
    expect(PHONE_ROW_CLASSES).toContain("min-h-(--size-bo-phone-row)");
    expect(PHONE_SHEET_ACTIONS_CLASSES).toContain("flex-col");
    for (const classes of [
      PHONE_BAR_CLASSES,
      PHONE_ROW_CLASSES,
      PHONE_SHEET_ACTIONS_CLASSES,
    ]) {
      expect(classes).not.toMatch(/\[\d|\d+px/);
    }
  });
});
