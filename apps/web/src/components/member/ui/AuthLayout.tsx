import type { ReactNode } from "react";
import { BrandLogo } from "@/components/ui/BrandLogo";
import {
  AUTH_BARE_CLASSES,
  AUTH_BRAND_CLASSES,
  AUTH_CARD_CLASSES,
  AUTH_HEADER_CLASSES,
  AUTH_LANGUAGE_CLASSES,
  AUTH_LAYOUT_CLASSES,
  AUTH_MAIN_CLASSES,
  authColumnClasses,
  type AuthLayoutWidth,
} from "./auth-layout-classes";
import { Notice } from "./Notice";
import { passThroughOf, type PassThroughProps } from "./pass-through";

/** The page of a language the page offers, written in that language. */
export type AuthLanguageLink = {
  /** The name of the language, in that language ("English"). */
  label: string;
  href: string;
  /** The code of the language, for `lang` and `hreflang`. */
  lang: string;
};

export type AuthLayoutProps = {
  /** `form` (28 rem) for an address, a code, a notice; `wide` (36 rem) for the choice of door and the details. */
  width: AuthLayoutWidth;
  /** The content in a card from 640 px (the default); false for the bare content (the doors, the loading line). */
  card?: boolean;
  /** The name of the product and where it leads. */
  brand: { label: string; href: string };
  /** The other languages of the page, one link each (the pill of the shell, a link since it changes the address); none: no switch. */
  langSwitch?: readonly AuthLanguageLink[] | null;
  /** The text of the offline notice, already translated; absent when the browser is online. */
  offline?: string;
  /** What sits under the card, outside it: the line « Already registered? Sign in » and its twin. */
  below?: ReactNode;
  children?: ReactNode;
};

/**
 * C50, the layout of a page of the entry (the doors, the address, the code, the details, the notices): a page
 * apart, with no navigation of the space: the brand and the language in its head, one column centred below, its
 * card from 640 px, the offline notice above it. Everything it says is given already translated. It draws the
 * frame only: the head of a screen (its meta line, its `h1`) is the screen's own.
 */
export function AuthLayout({
  width,
  card = true,
  brand,
  langSwitch,
  offline,
  below,
  children,
  ...rest
}: AuthLayoutProps & PassThroughProps) {
  return (
    <div {...passThroughOf(rest)} className={AUTH_LAYOUT_CLASSES}>
      <header className={AUTH_HEADER_CLASSES}>
        <a href={brand.href} className={AUTH_BRAND_CLASSES}>
          <BrandLogo label={brand.label} priority />
        </a>
        {langSwitch?.map((link) => (
          <a
            key={link.lang}
            href={link.href}
            lang={link.lang}
            hrefLang={link.lang}
            className={AUTH_LANGUAGE_CLASSES}
          >
            {link.label}
          </a>
        ))}
      </header>
      <main id="main" className={AUTH_MAIN_CLASSES}>
        <div className={authColumnClasses(width)}>
          {offline === undefined ? null : (
            <Notice tone="warning">{offline}</Notice>
          )}
          <div className={card ? AUTH_CARD_CLASSES : AUTH_BARE_CLASSES}>
            {children}
          </div>
          {below}
        </div>
      </main>
    </div>
  );
}
