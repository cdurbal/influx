// L4K-T5 (docs/mvp/17 M1, C1, §6.5; jalons/l4k/vues-telephone.md §4; 18 L4K-T5): what awaits an answer, as the two homes
// and the bell of the header say it. The view (which kinds a surface lists, in which order, where each leads, what the bell
// counts), then the bell and its menu rendered on the server in French and in English: the accessible name that says the
// count in words (the digits are never the only carrier), « 9+ », nothing at zero or while unread, the links to the
// screens of state, no message text, no name, no amount, never a centre of notifications.
import { createElement, type ComponentProps, type ReactElement } from "react";
import { NextIntlClientProvider } from "next-intl";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import {
  ATTENTION_KINDS,
  attentionResponseSchema,
  type AttentionItem,
} from "@influx/contracts/introductions";
import en from "@/locales/en/member.json";
import fr from "@/locales/fr/member.json";

vi.mock("@/i18n/navigation", () => ({
  Link: ({ href, children, ...rest }: { href: string; children?: unknown }) =>
    createElement("a", { href, ...rest }, children as string),
}));

import { AttentionBell, BellMenuBody } from "@/components/member/AttentionBell";
import {
  attentionLinesOf,
  attentionLinesOfState,
  bellCountOf,
  type AttentionState,
} from "@/components/member/attention-view";

const ALL: readonly AttentionItem[] = [
  { kind: "revisions_rejected", count: 1 },
  { kind: "campaigns_rejected", count: 2 },
  { kind: "unread_conversations", count: 4 },
  { kind: "introductions_to_accept", count: 3 },
];

const ready = (items: readonly AttentionItem[]): AttentionState => ({
  kind: "ready",
  attention: attentionResponseSchema.parse({
    items,
    total: items.reduce((sum, item) => sum + item.count, 0),
  }),
});

function render(locale: "fr" | "en", element: ReactElement): string {
  return renderToStaticMarkup(
    createElement(
      NextIntlClientProvider,
      {
        locale,
        messages: { member: locale === "fr" ? fr : en },
        timeZone: "UTC",
      } as ComponentProps<typeof NextIntlClientProvider>,
      element,
    ),
  );
}

const bell = (locale: "fr" | "en", state: AttentionState) =>
  render(
    locale,
    createElement(AttentionBell, { state, onRetry: () => undefined }),
  );

const menu = (locale: "fr" | "en", state: AttentionState) =>
  render(
    locale,
    createElement(BellMenuBody, {
      state,
      onRetry: () => undefined,
      onTake: () => undefined,
    }),
  );

describe("L4K-T5: the lines of a surface (attention-view)", () => {
  it("lists the kinds in the order of B, whatever the order served, the zeros left out", () => {
    const lines = attentionLinesOf(
      [...ALL, { kind: "unread_conversations", count: 0 } as AttentionItem],
      "bell",
    );
    expect(lines.map((line) => line.kind)).toEqual([...ATTENTION_KINDS]);
    expect(lines.map((line) => line.count)).toEqual([3, 4, 2, 1]);
  });

  it("leaves the refused campaigns to the brand's home, which draws them with their title and reason", () => {
    const home = attentionLinesOf(ALL, "brandHome").map((line) => line.kind);
    expect(home).toEqual([
      "introductions_to_accept",
      "unread_conversations",
      "revisions_rejected",
    ]);
    expect(attentionLinesOf(ALL, "bell").map((line) => line.kind)).toContain(
      "campaigns_rejected",
    );
  });

  it("sends each kind to a screen of state that exists, never to a second inventory", () => {
    const pages = Object.fromEntries(
      attentionLinesOf(ALL, "bell").map((line) => [line.kind, line.page]),
    );
    expect(pages).toEqual({
      introductions_to_accept: "introductionInvitations",
      unread_conversations: "introductionConversations",
      campaigns_rejected: "advertiserCampaigns",
      revisions_rejected: "advertiserCampaigns",
    });
  });

  it("gives a creator's home its two kinds and no block at zero", () => {
    expect(
      attentionLinesOf(
        [{ kind: "introductions_to_accept", count: 1 }],
        "creatorHome",
      ),
    ).toHaveLength(1);
    expect(attentionLinesOfState(ready([]), "creatorHome")).toEqual([]);
    expect(attentionLinesOfState(ready([]), "brandHome")).toEqual([]);
  });

  it("lists nothing while the source is read or when it could not be, and the bell then counts nothing", () => {
    for (const state of [
      { kind: "loading" },
      { kind: "unavailable" },
    ] as const) {
      expect(attentionLinesOfState(state, "bell")).toEqual([]);
      expect(bellCountOf(state)).toBe(0);
    }
    expect(bellCountOf(ready(ALL))).toBe(10);
  });
});

describe("L4K-T5: the bell of the header", () => {
  it("says the count in words in its name, the digits drawn beside it, closed and without a live region", () => {
    const markup = bell(
      "fr",
      ready([{ kind: "unread_conversations", count: 3 }]),
    );
    expect(markup).toContain(
      'aria-label="Ce qui attend votre réponse : 3 éléments"',
    );
    expect(markup).toContain('aria-expanded="false"');
    expect(markup).toContain(">3</span>");
    expect(markup).not.toContain("aria-live");
    expect(markup).not.toContain('role="status"');
    const english = bell(
      "en",
      ready([{ kind: "unread_conversations", count: 1 }]),
    );
    expect(english).toContain('aria-label="Awaiting your reply: 1 item"');
  });

  it("is exact up to 9 then « 9+ », the name keeping the exact number", () => {
    const nine = bell(
      "fr",
      ready([{ kind: "unread_conversations", count: 9 }]),
    );
    expect(nine).toContain(">9</span>");
    const many = bell(
      "fr",
      ready([{ kind: "unread_conversations", count: 12 }]),
    );
    expect(many).toContain(">9+</span>");
    expect(many).toContain("12 éléments");
  });

  it("draws no count at zero, while unread and when unreadable: the name says « rien » or no number at all", () => {
    const zero = bell("fr", ready([]));
    expect(zero).toContain('aria-label="Ce qui attend votre réponse : rien"');
    expect(bell("en", ready([]))).toContain(
      'aria-label="Awaiting your reply: nothing"',
    );
    for (const state of [
      { kind: "loading" },
      { kind: "unavailable" },
    ] as const) {
      const markup = bell("fr", state);
      expect(markup).toContain('aria-label="Ce qui attend votre réponse"');
      expect(markup).not.toMatch(/>\d\+?<\/span>/);
    }
    expect(zero).not.toMatch(/>\d\+?<\/span>/);
  });

  it("keeps the hit zone to the touch target and the icon out of the reading", () => {
    const markup = bell("fr", ready([]));
    expect(markup).toContain("size-(--size-touch-target)");
    expect(markup).toMatch(/<svg[^>]*aria-hidden="true"/);
  });
});

describe("L4K-T5: the menu of the bell lists the same lines and nothing else", () => {
  it("lists every kind with its sentence, its count and its gesture, in both languages, each a link of the space", () => {
    const state = ready(ALL);
    const french = menu("fr", state);
    expect(french).toContain("À traiter");
    expect(french).toContain("3 mises en relation à accepter");
    expect(french).toContain("4 conversations avec des messages non lus");
    expect(french).toContain("2 campagnes refusées à corriger");
    expect(french).toContain(
      "1 modification refusée, l&#x27;ancienne version reste en ligne",
    );
    expect(french).toContain("Corriger");
    expect(french).toMatch(/href="\/mises-en-relation\/invitations"/);
    expect(french).toMatch(/href="\/mises-en-relation\/conversations"/);
    expect(french).toMatch(/href="\/campagnes"/);
    const english = menu("en", state);
    expect(english).toContain("To do");
    expect(english).toContain("3 introductions to accept");
    expect(english).toContain("4 conversations with unread messages");
    expect(english).toContain("2 rejected campaigns to correct");
    expect(english).toContain("1 change declined, the old version stays live");
    expect(english).toContain("Open");
    expect(english).toMatch(/href="\/introductions\/invitations"/);
  });

  it("says « nothing awaits your reply » at zero, and the failure with « Réessayer » when unreadable", () => {
    expect(menu("fr", ready([]))).toContain(
      "Rien n&#x27;attend votre réponse.",
    );
    expect(menu("en", ready([]))).toContain("Nothing awaits your reply.");
    const failed = menu("fr", { kind: "unavailable" });
    expect(failed).toContain(
      "Impossible de charger ce qui attend votre réponse",
    );
    expect(failed).toContain("Réessayer");
    expect(menu("en", { kind: "unavailable" })).toContain("Try again");
    expect(menu("fr", { kind: "loading" })).toContain(
      "Chargement de ce qui attend votre réponse",
    );
  });

  it("carries no amount, rate, net nor percentage, and no centre of notifications (history, preferences)", () => {
    for (const locale of ["fr", "en"] as const) {
      const markup = menu(locale, ready(ALL));
      expect(markup).not.toMatch(/%|€|\$|\b(EUR|USD|GBP)\b|net estim/i);
      expect(markup).not.toMatch(
        /historique|préférences|history|preferences|notifications/i,
      );
    }
    const words = JSON.stringify([fr.attention, en.attention]);
    expect(words).not.toMatch(/%|€|\$/);
  });

  it("has the same keys in French and in English, one sentence per kind served", () => {
    expect(Object.keys(fr.attention.kind).sort()).toEqual(
      [...ATTENTION_KINDS].sort(),
    );
    expect(Object.keys(en.attention.kind).sort()).toEqual(
      Object.keys(fr.attention.kind).sort(),
    );
    expect(Object.keys(en.attention).sort()).toEqual(
      Object.keys(fr.attention).sort(),
    );
    expect(Object.keys(en.shell.space).sort()).toEqual(
      Object.keys(fr.shell.space).sort(),
    );
  });
});
