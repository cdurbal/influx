// The delegated link of the member pages (RUE-A §1, G1 and G3; RUBT-7; RUE-S: the origin of the link), as plain
// functions: one case per reason to leave a click to the browser, and the push that keeps its query.
import { describe, expect, it } from "vitest";
import {
  clientNavigationOf,
  UNPREFIXED_LINK_MARK,
  unprefixedPathOf,
  type LinkAnchor,
  type LinkClick,
} from "@/components/member/client-links";
import { LINK_REPORT_VARIABLE, linkReportConfig } from "@/config/link-report";

const LOCALES = ["fr", "en"] as const;
const CURRENT = new URL("https://influxx-app.com/fr/compte/informations?tab=1");

const CLICK: LinkClick = {
  button: 0,
  metaKey: false,
  ctrlKey: false,
  shiftKey: false,
  altKey: false,
  defaultPrevented: false,
};

function anchor(href: string, rest: Partial<LinkAnchor> = {}): LinkAnchor {
  return { href, target: "", download: false, ...rest };
}

function navigationOf(
  link: LinkAnchor | null,
  click: Partial<LinkClick> = {},
  current: URL = CURRENT,
): string | null {
  return clientNavigationOf({ ...CLICK, ...click }, link, current, LOCALES);
}

describe("clientNavigationOf: the clicks the router takes (G1)", () => {
  it("pushes the path of an internal link, as the element resolves it", () => {
    expect(navigationOf(anchor("https://influxx-app.com/fr/marque"))).toBe(
      "/fr/marque",
    );
    expect(navigationOf(anchor("https://influxx-app.com/en/creator"))).toBe(
      "/en/creator",
    );
  });

  it("pushes the query and the anchor with the path, and nothing but the path (no origin)", () => {
    expect(
      navigationOf(
        anchor("https://influxx-app.com/fr/createurs?q=a%20b&page=2#results"),
      ),
    ).toBe("/fr/createurs?q=a%20b&page=2#results");
  });

  it("pushes a relative address as it resolves against the current page", () => {
    expect(navigationOf(anchor("/fr/compte/sessions"))).toBe(
      "/fr/compte/sessions",
    );
  });

  it("pushes the same page again when no anchor is asked, query kept or changed", () => {
    expect(
      navigationOf(anchor("https://influxx-app.com/fr/compte/informations")),
    ).toBe("/fr/compte/informations");
    expect(
      navigationOf(
        anchor("https://influxx-app.com/fr/compte/informations?tab=2#top"),
      ),
    ).toBe("/fr/compte/informations?tab=2#top");
  });

  it("takes a target of the window, empty or _self", () => {
    expect(
      navigationOf(anchor("https://influxx-app.com/fr/marque", { target: "" })),
    ).toBe("/fr/marque");
    expect(
      navigationOf(
        anchor("https://influxx-app.com/fr/marque", { target: "_self" }),
      ),
    ).toBe("/fr/marque");
  });
});

describe("clientNavigationOf: what stays the browser's, one reason per case (G1)", () => {
  const internal = anchor("https://influxx-app.com/fr/marque");

  it("leaves a click that is on no anchor", () => {
    expect(navigationOf(null)).toBeNull();
  });

  it.each([1, 2])("leaves the button %i (middle, right)", (button) => {
    expect(navigationOf(internal, { button })).toBeNull();
  });

  it.each(["metaKey", "ctrlKey", "shiftKey", "altKey"] as const)(
    "leaves a click with %s (a tab, a window, a download)",
    (key) => {
      expect(navigationOf(internal, { [key]: true })).toBeNull();
    },
  );

  it("leaves a click a handler already took (defaultPrevented: the Link of next-intl, a Button unavailable)", () => {
    expect(navigationOf(internal, { defaultPrevented: true })).toBeNull();
  });

  it.each(["_blank", "_top", "_parent", "frame-name"])(
    "leaves the target %s",
    (target) => {
      expect(
        navigationOf(anchor("https://influxx-app.com/fr/marque", { target })),
      ).toBeNull();
    },
  );

  it("leaves a download", () => {
    expect(
      navigationOf(
        anchor("https://influxx-app.com/fr/compte/donnees", { download: true }),
      ),
    ).toBeNull();
  });

  it("leaves another origin, another port and another scheme of the same host", () => {
    expect(navigationOf(anchor("https://other.example/fr/marque"))).toBeNull();
    expect(
      navigationOf(anchor("https://influxx-app.com:8443/fr/marque")),
    ).toBeNull();
    expect(navigationOf(anchor("http://influxx-app.com/fr/marque"))).toBeNull();
  });

  it("leaves the same page with an anchor, which the browser scrolls to", () => {
    expect(
      navigationOf(
        anchor("https://influxx-app.com/fr/compte/informations?tab=1#contact"),
      ),
    ).toBeNull();
  });

  it("leaves a path without the prefix of a language, the bare prefix and a language that is not open", () => {
    expect(navigationOf(anchor("https://influxx-app.com/marque"))).toBeNull();
    expect(navigationOf(anchor("https://influxx-app.com/fr"))).toBeNull();
    expect(navigationOf(anchor("https://influxx-app.com/fr/"))).toBeNull();
    expect(navigationOf(anchor("/en?a=1"))).toBeNull();
    expect(
      navigationOf(anchor("https://influxx-app.com/frx/marque")),
    ).toBeNull();
    expect(
      navigationOf(anchor("https://influxx-app.com/de/marque")),
    ).toBeNull();
    expect(navigationOf(anchor("https://influxx-app.com/"))).toBeNull();
  });

  it("leaves a protocol-relative address and its backslash twin, raw or resolved (RUE-S: no open redirect)", () => {
    for (const href of [
      "//other.example/fr/marque",
      "/\\other.example/fr/marque",
      "https://other.example/fr/marque",
      "\\\\other.example/fr/marque",
    ]) {
      expect(navigationOf(anchor(href)), href).toBeNull();
    }
  });

  it("compares the origin of the resolved address, never a prefix of the string (RUE-S)", () => {
    for (const href of [
      "https://influxx-app.com.other.test/fr/marque",
      "https://influxx-app.com@other.test/fr/marque",
      "https://influxx-app.com:443@other.test/fr/marque",
    ]) {
      expect(navigationOf(anchor(href)), href).toBeNull();
    }
  });

  it.each([
    "javascript:alert(1)",
    "JavaScript:void(0)",
    "data:text/html,<p>x</p>",
    "blob:https://influxx-app.com/1b2c",
    "mailto:team@influxx-app.com",
    "tel:+33100000000",
    "ftp://influxx-app.com/fr/marque",
  ])("leaves the scheme of %s", (href) => {
    expect(navigationOf(anchor(href))).toBeNull();
  });

  it("leaves an address that does not parse", () => {
    expect(navigationOf(anchor("http://"))).toBeNull();
    expect(navigationOf(anchor("https://[::1"))).toBeNull();
  });
});

describe("unprefixedPathOf: what a development build says it leaves to a reload (G3)", () => {
  function unprefixedOf(
    link: LinkAnchor | null,
    click: Partial<LinkClick> = {},
  ): string | null {
    return unprefixedPathOf({ ...CLICK, ...click }, link, CURRENT, LOCALES);
  }

  it("names the path of a plain internal link without a language prefix", () => {
    expect(unprefixedOf(anchor("https://influxx-app.com/marque?a=1#b"))).toBe(
      "/marque",
    );
    expect(unprefixedOf(anchor("/frx"))).toBe("/frx");
    expect(unprefixedOf(anchor("/de"))).toBe("/de");
    expect(unprefixedOf(anchor("/"))).toBe("/");
  });

  it("never names the query nor the anchor of the link, which may carry a personal datum (D60, RUES-1)", () => {
    for (const href of [
      "/marque?email=a%40b.c#x",
      "https://influxx-app.com/marque?email=a%40b.c#x",
    ]) {
      const reported = unprefixedOf(anchor(href));
      expect(reported, href).toBe("/marque");
      expect(reported, href).not.toContain("email");
      expect(reported, href).not.toContain("#");
    }
    // the router still pushes the query and the anchor of a prefixed link
    expect(navigationOf(anchor("/fr/marque?email=a%40b.c#x"))).toBe(
      "/fr/marque?email=a%40b.c#x",
    );
  });

  it("says nothing of the bare prefix of a language, the landing of the vitrine, which the browser loads whole (D73, G3)", () => {
    for (const href of [
      "/fr",
      "/en",
      "/fr/",
      "/en/",
      "/fr?utm=a",
      "https://influxx-app.com/fr",
    ]) {
      expect(unprefixedOf(anchor(href)), href).toBeNull();
      expect(navigationOf(anchor(href)), href).toBeNull();
    }
  });

  it("keeps the exception to the bare prefix: a longer word, a deeper path and another origin are not it", () => {
    expect(unprefixedOf(anchor("/frx/"))).toBe("/frx/");
    expect(unprefixedOf(anchor("/fr-be"))).toBe("/fr-be");
    expect(unprefixedOf(anchor("/fr/../marque"))).toBe("/marque");
    // `//fr` resolves to the host "fr": another origin, which the browser keeps, never the landing.
    expect(navigationOf(anchor("//fr"))).toBeNull();
    expect(unprefixedOf(anchor("//fr"))).toBeNull();
    // a page under the prefix is still the router's
    expect(navigationOf(anchor("/fr/marque"))).toBe("/fr/marque");
  });

  it("says nothing of a prefixed link the router takes", () => {
    expect(
      unprefixedOf(anchor("https://influxx-app.com/fr/marque")),
    ).toBeNull();
  });

  it("says nothing of what the browser was always to keep: another origin, a scheme, a target, a download, a modified click, an anchor on the page", () => {
    expect(unprefixedOf(anchor("https://other.example/marque"))).toBeNull();
    expect(unprefixedOf(anchor("mailto:team@influxx-app.com"))).toBeNull();
    expect(
      unprefixedOf(
        anchor("https://influxx-app.com/marque", { target: "_blank" }),
      ),
    ).toBeNull();
    expect(
      unprefixedOf(
        anchor("https://influxx-app.com/export", { download: true }),
      ),
    ).toBeNull();
    expect(
      unprefixedOf(anchor("https://influxx-app.com/marque"), { ctrlKey: true }),
    ).toBeNull();
    expect(
      unprefixedOf(anchor("https://influxx-app.com/marque"), {
        defaultPrevented: true,
      }),
    ).toBeNull();
    expect(
      unprefixedOf(
        anchor("https://influxx-app.com/fr/compte/informations?tab=1#x"),
      ),
    ).toBeNull();
    expect(unprefixedOf(null)).toBeNull();
  });

  it("marks its message so that the journeys count it", () => {
    expect(UNPREFIXED_LINK_MARK).toBe("[influx:link]");
  });
});

describe("linkReportConfig: the report is on outside production only (G3)", () => {
  it("turns the inlined flag on in development, in staging and when the environment is not named", () => {
    for (const INFLUX_ENV of ["development", "staging", undefined]) {
      expect(linkReportConfig({ INFLUX_ENV }), String(INFLUX_ENV)).toEqual({
        env: { [LINK_REPORT_VARIABLE]: "on" },
      });
    }
  });

  it("adds nothing in production (negative case)", () => {
    expect(linkReportConfig({ INFLUX_ENV: "production" })).toEqual({});
  });
});
