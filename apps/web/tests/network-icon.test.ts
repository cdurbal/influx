// The mark of a network beside its name (RUF-fix-13; jalons/ruf/modele-icones.md): nine glyphs of Simple Icons, the globe
// for LinkedIn and for any code that has none, decorative everywhere, never a title, a link or an injected markup.
// Server rendering, no browser.
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { NetworkIcon } from "@/components/member/ui/NetworkIcon";
import { networkGlyph } from "@/components/member/ui/network-glyphs";

const GLYPHS = [
  "instagram",
  "tiktok",
  "youtube",
  "facebook",
  "x",
  "snapchat",
  "twitch",
  "pinterest",
  "threads",
] as const;
const NO_GLYPH = ["linkedin", "unknown-network", "", "__proto__", "toString"];

const markup = (code: string) =>
  renderToStaticMarkup(createElement(NetworkIcon, { code }));

describe("RUF-fix-13: the icon of a network", () => {
  it.each(GLYPHS)(
    "draws the glyph of %s, decorative, in the colour of the text",
    (code) => {
      const glyph = networkGlyph(code);
      expect(glyph).not.toBeNull();
      const html = markup(code);
      expect(html).toContain(`<path d="${glyph}"`);
      expect(html).toContain('viewBox="0 0 24 24"');
      expect(html).toContain('fill="currentColor"');
      expect(html).toContain('aria-hidden="true"');
      expect(html).toContain('focusable="false"');
      expect(html).toContain("size-(--size-icon-md)");
      expect(html).not.toMatch(/<title|<a[ >]|<img|href=/);
    },
  );

  it.each(NO_GLYPH)("falls back to the globe, decorative, for %j", (code) => {
    expect(networkGlyph(code)).toBeNull();
    const html = markup(code);
    expect(html).toContain("lucide-globe");
    expect(html).toContain('aria-hidden="true"');
    expect(html).toContain('focusable="false"');
    expect(html).toContain("size-(--size-icon-md)");
    expect(html).not.toMatch(/<title|<a[ >]|<img|href=/);
  });

  it("gives a different drawing to each of the nine networks", () => {
    expect(new Set(GLYPHS.map((code) => networkGlyph(code))).size).toBe(9);
  });
});
