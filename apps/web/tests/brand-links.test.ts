// The brand of the two error screens leads to the landing of the page's language (L2A-06; feat
// 5e49da1). A journey cannot reach them (an error of a layout or of a page is not made on
// demand), so they are rendered here, in the language the route carries; the legal pages, the page
// not found and the terms barrier are in e2e/landing-navigation.spec.ts.
import { createElement, type ComponentProps } from "react";
import { NextIntlClientProvider } from "next-intl";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import en from "@/locales/en/errors.json";
import fr from "@/locales/fr/errors.json";

const params = vi.hoisted(() => ({
  current: {} as { locale?: string } | null,
}));
vi.mock("next/navigation", () => ({ useParams: () => params.current }));

import GlobalError from "@/app/global-error";
import LocaleError from "@/app/[locale]/error";
import MemberError from "@/app/[locale]/(member)/error";
import MemberNotFound from "@/app/[locale]/(member)/not-found";

/** The attributes of the link whose text is the brand, or null when the brand is no link. */
function brandLink(markup: string, brand: string): { href: string } | null {
  const match = new RegExp(`<a [^>]*href="([^"]*)"[^>]*>${brand}</a>`).exec(
    markup,
  );
  return match?.[1] === undefined ? null : { href: match[1] };
}

const LOCALES = [
  ["fr", fr],
  ["en", en],
] as const;

describe("the brand of the error screens (feat 5e49da1)", () => {
  beforeEach(() => {
    params.current = {};
  });

  for (const [locale, messages] of LOCALES) {
    it(`error.tsx: the brand is a link to /${locale}`, () => {
      params.current = { locale };
      const markup = renderToStaticMarkup(
        createElement(LocaleError, { reset: () => undefined }),
      );
      expect(brandLink(markup, messages.brand)).toEqual({
        href: `/${locale}`,
      });
    });

    it(`global-error.tsx: the brand is a link to /${locale}`, () => {
      params.current = { locale };
      const markup = renderToStaticMarkup(createElement(GlobalError));
      expect(brandLink(markup, messages.brand)).toEqual({
        href: `/${locale}`,
      });
    });
  }

  it("global-error.tsx falls back to French when the route carries no language", () => {
    params.current = null;
    const markup = renderToStaticMarkup(createElement(GlobalError));
    expect(brandLink(markup, fr.brand)).toEqual({ href: "/fr" });
  });
});

// L2AT-3 (WCAG 1.4.1) and RUE-T4 (RUE-B §6): the way home of the error screens is an underlined link, never a text
// button; the member pages draw theirs on the layout of the entry (C50), with no navigation, under the same texts.
/** A text as the static markup writes it: the straight apostrophe escaped. */
function escaped(text: string): string {
  return text.split("'").join("&#x27;");
}

/** The class of the link whose text is given, or null. */
function linkClass(markup: string, text: string): string | null {
  const match = new RegExp(`<a [^>]*class="([^"]*)"[^>]*>${text}</a>`).exec(
    markup,
  );
  return match?.[1] ?? null;
}

describe("the way home of the error screens (L2AT-3, RUE-T4)", () => {
  for (const [locale, messages] of LOCALES) {
    it(`error.tsx, global-error.tsx and the member error in ${locale}: an underlined link home, « Réessayer » a button`, () => {
      params.current = { locale };
      for (const markup of [
        renderToStaticMarkup(
          createElement(LocaleError, { reset: () => undefined }),
        ),
        renderToStaticMarkup(createElement(GlobalError)),
      ]) {
        expect(linkClass(markup, messages.error.home)).toMatch(/\bunderline\b/);
      }
      const member = renderToStaticMarkup(
        createElement(MemberError, { reset: () => undefined }),
      );
      expect(linkClass(member, messages.error.home)).toMatch(/\bunderline\b/);
      expect(member).toMatch(
        new RegExp(`<button[^>]*>.*${messages.error.retry}.*</button>`),
      );
      expect(member).toContain(`>${messages.error.title}</h1>`);
      expect(member).not.toContain("<nav");
    });

    it(`the member 404 in ${locale}: one text for a page absent or not the member's, an underlined link to the account`, () => {
      const markup = renderToStaticMarkup(
        createElement(
          NextIntlClientProvider,
          {
            locale,
            timeZone: "UTC",
            messages: { errors: messages },
          } as ComponentProps<typeof NextIntlClientProvider>,
          createElement(MemberNotFound),
        ),
      );
      const texts = messages.memberNotFound;
      expect(markup).toContain(`>${escaped(texts.title)}</h1>`);
      expect(markup).toContain(escaped(texts.body));
      const home = new RegExp(
        `<a href="/${locale}/(compte|account)" class="([^"]*)">${escaped(texts.home)}</a>`,
      ).exec(markup);
      expect(home?.[2]).toMatch(/\bunderline\b/);
      expect(markup).not.toContain("<nav");
    });
  }
});
