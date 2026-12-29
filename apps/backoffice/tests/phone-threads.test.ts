// L4K-09 (D58, P13; docs/mvp/17b §3.4.e; jalons/l4k/vues-telephone.md §3): the conversations of an agent on a phone, the
// pure parts and the classes, without a browser. Which paths a phone opens (the list, the thread and its two private
// spaces), what a thread shows there (to read and to answer: no gesture, no deposit, no recap proposal, cards of
// documents as titles, a thread the agent does not take part in not read), the links at 44 px, and the thresholds read by
// `small-window.ts` alone.
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { AgentDocumentCard } from "../src/components/AgentDocumentCard";
import type { AgentDocumentEntry } from "../src/components/agent-document-view";
import {
  BACK_LINK_CLASSES,
  CHECK_ROW_CLASSES,
  PHONE_FIELD_CLASSES,
  PHONE_TABS_CLASSES,
  PINNED_CLASSES,
  rowClasses,
} from "../src/components/agent-conversations-classes";
import { phonePathOf, phoneViewOf } from "../src/components/bo-nav";
import { PhoneViewLinks } from "../src/components/PhoneBand";
import { phoneThreadOf } from "../src/components/phone-thread-view";
import { mountDecision } from "../src/lib/small-window";
import { messages } from "../src/messages/fr";

const THREAD = "0b7f3a0e-5a3b-4a52-8a6c-2d4e5f6a7b09";
const HERE = path.dirname(fileURLToPath(import.meta.url));
const source = (file: string): string =>
  readFileSync(path.join(HERE, "..", "src", "components", file), "utf8");

const DOCUMENT: AgentDocumentEntry = {
  kind: "document",
  key: "d1",
  documentId: "5a1b9c0e-1111-4222-8333-444455556666",
  channel: "common",
  state: "pending",
  label: "moodboard",
  title: "Moodboard",
  by: "Déposé par Studio Alpha, 11/03/2026",
  fileName: "Fichier d’origine : brief-v2.png",
  status: null,
  at: "2026-03-11T10:00:00.000Z",
  toCheck: true,
  transmitTo: "la marque",
};

describe("conversations on a phone (L4K-09)", () => {
  it("L4K-T9: opens the list, a thread and its two private spaces on a phone, and nothing near them", () => {
    for (const open of [
      "/conversations",
      `/conversations/${THREAD}`,
      `/conversations/${THREAD}/marque`,
      `/conversations/${THREAD}/createur`,
    ]) {
      expect(phonePathOf(open)).toBe(true);
      expect(phoneViewOf(open)).toBe("conversations");
    }
    for (const other of [
      "/conversations-bis",
      "/comptes",
      "/registre/lectures",
    ]) {
      expect(phonePathOf(other)).toBe(false);
    }
    expect(mountDecision("small", false, false, true)).toBe("mount");
    expect(mountDecision("small", false, false, false)).toBe("wait");
  });

  it("L4K-T9: the links of the band lead to the two views at 44 px, the current one told by aria-current", () => {
    const html = renderToStaticMarkup(
      createElement(PhoneViewLinks, { current: "conversations" }),
    );
    expect(html).toContain('href="/conversations"');
    expect(html).toContain('href="/files/mises-en-relation"');
    expect(html).toContain("Conversations");
    expect(html.match(/aria-current="page"/g)).toHaveLength(1);
    expect(html.match(/min-h-\(--size-touch-target\)/g)).toHaveLength(2);
  });

  it("L4K-T9: a participant reads and answers on a phone, with no gesture, no deposit and no recap proposal", () => {
    const phone = phoneThreadOf("small", { isParticipant: true });
    expect(phone.reading).toBe("spaces");
    expect(phone.gestures).toBe(false);
    expect(phone.attach).toBe(false);
    expect(phone.button).toBe("lg");
  });

  it("L4K-T9: a thread the agent does not take part in is not read on a phone (no door of the reason, no channel)", () => {
    expect(phoneThreadOf("small", { isParticipant: false }).reading).toBe(
      "workstation",
    );
    const body = source("AgentThreadScreen.tsx");
    // the sentence replaces the door of the reason and the spaces, before either is drawn
    const sentence = body.indexOf('phone.reading === "workstation"');
    expect(sentence).toBeGreaterThan(0);
    expect(sentence).toBeLessThan(body.indexOf("<ReadingReasonGate"));
    expect(sentence).toBeLessThan(body.indexOf("<ThreadSpaces"));
    const said = messages.phone.thread;
    expect(said.workstationTitle).toContain("poste de travail");
    expect(said.workstationBody).toContain("Rien n’en a été lu");
  });

  it("L4K-T9: the workstation keeps every gesture and the thresholds do not change (large, unknown)", () => {
    for (const size of ["large", "unknown"] as const) {
      for (const isParticipant of [true, false]) {
        const full = phoneThreadOf(size, { isParticipant });
        expect(full).toEqual({
          gestures: true,
          attach: true,
          reading: "spaces",
          documents: "full",
          button: "md",
        });
      }
    }
  });

  it("L4K-T9: says the absent gestures under the context, in the words of the mockup", () => {
    const absent = messages.phone.thread.absent;
    for (const word of [
      "Pause",
      "clôture",
      "réouverture",
      "archivage",
      "ajout d’un agent",
      "poste de travail",
    ]) {
      expect(absent).toContain(word);
    }
    const body = source("AgentThreadScreen.tsx");
    expect(body).toContain("phone.gestures ? (");
    expect(body).toContain("phone.attach");
  });

  it("L4K-T9: the card of a document is its title on a phone, with no image, no transmission and no refusal", () => {
    const phone = renderToStaticMarkup(
      createElement(AgentDocumentCard, {
        entry: DOCUMENT,
        opened: new Set<string>(),
        onOpen: () => undefined,
        onDecided: () => undefined,
        titleOnly: true,
      }),
    );
    expect(phone).toContain("Moodboard");
    expect(phone).toContain("data-agent-document-titles-only");
    expect(phone).toContain(messages.phone.thread.documentTitleOnly);
    expect(phone).not.toContain("<button");
    expect(phone).not.toContain("data-agent-document-open");
    expect(phone).not.toContain("data-agent-document-transmit");
    expect(phone).not.toContain("brief-v2");
  });

  it("L4K-T9: the rows, the back link, the filter and the tabs are 44 px or more, the writing zone is fixed at the foot, by tokens in a small window alone", () => {
    expect(rowClasses(false)).toContain("bo-small:min-h-(--size-bo-phone-row)");
    expect(BACK_LINK_CLASSES).toContain("bo-small:min-h-(--size-touch-target)");
    expect(CHECK_ROW_CLASSES).toContain("bo-small:min-h-(--size-touch-target)");
    expect(PHONE_TABS_CLASSES).toContain("min-h-(--size-touch-target)");
    expect(PINNED_CLASSES).toContain("bo-small:sticky");
    expect(PINNED_CLASSES).toContain("--spacing-bo-safe-bottom");
    expect(PHONE_FIELD_CLASSES).toContain("max-h-(--size-bo-phone-field)");
    for (const classes of [
      rowClasses(false),
      PHONE_TABS_CLASSES,
      PINNED_CLASSES,
      PHONE_FIELD_CLASSES,
    ]) {
      expect(classes).not.toMatch(/\[\d|\d+px/);
    }
  });
});
