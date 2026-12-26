// RUB-T9 (docs/mvp/archives/jalons/rub/annexe.md; 22-refonte-ux-ui/02b C31, C48, 02c; RUB-B §5): the photo card and the card of
// the feed, in the anatomy of the photo card since D131. Server rendering, no browser: the names a screen reader reads, the one link of each card, the heart that is
// pressed and never green, the verified mark of the photo card in words only (RU-02, D88) and the dated badge elsewhere,
// no amount and no button on the feed card (D78), and the classes that carry the motion, the double ring and the
// forced-colours contour. The swipe, the arrows, the dots that follow and the pixels are the board's (e2e, RUB-T9 and
// RUB-AN2 09a).
import { createElement, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
  NetworkLogos,
  mainNetworkFirst,
} from "@/components/member/NetworkLogos";
import {
  PhotoNetworks,
  distinctCodes,
} from "@/components/member/PhotoNetworks";
import { FeedCard, type FeedCardProps } from "@/components/member/ui/FeedCard";
import {
  PhotoCard,
  type PhotoCardProps,
} from "@/components/member/ui/PhotoCard";
import {
  PHOTO_ARROW_CLASSES,
  PHOTO_CARD_CLASSES,
  PHOTO_CARD_NETWORKS_CLASSES,
  PHOTO_DOTS_CLASSES,
  PHOTO_NETWORK_CLASSES,
  PHOTO_NETWORK_ICON_CLASSES,
  photoBadgeClasses,
  photoDotClasses,
  photoHeartClasses,
  photoHeartIconClasses,
} from "@/components/member/ui/photo-card-classes";
import {
  FEED_CARD_CLOSED_PHOTO_CLASSES,
  FEED_CARD_DOTS_CLASSES,
  feedCardBadgeClasses,
  feedCardGlowEndClasses,
  feedCardGlowStartClasses,
} from "@/components/member/ui/feed-card-classes";

const html = (element: ReactElement) => renderToStaticMarkup(element);
const noop = () => undefined;

const MEDIA = [
  { src: "/one.jpg", alt: "Visual 1 of 3: a kitchen" },
  { src: "/two.jpg", alt: "Visual 2 of 3: a dish" },
  { src: "/three.jpg", alt: "Visual 3 of 3: a market" },
];

const CAROUSEL = {
  label: "Visuals of the portfolio of Profile 93JMS4",
  previous: "Previous visual",
  next: "Next visual",
};

function photoCard(props: Partial<PhotoCardProps> = {}) {
  return html(
    createElement(PhotoCard, {
      variant: "search",
      carousel: CAROUSEL,
      href: "#profile",
      media: MEDIA,
      name: "Profile 93JMS4",
      lines: ["Seasonal plant cooking", "Cooking · Family · Belgium"],
      saveLabel: "My selection: Profile 93JMS4",
      onToggleSave: noop,
      ...props,
    } as PhotoCardProps),
  );
}

function feedCard(props: Partial<FeedCardProps> = {}) {
  return html(
    createElement(FeedCard, {
      href: "#campaign",
      hues: { start: 1, end: 2 },
      brand: "Example Farms",
      title: "Seasonal baskets: three winter recipes",
      due: { label: "Applications: 9 days" },
      meta: ["Instagram: 1 Reel · product sent", "Belgium · Cooking"],
      ...props,
    }),
  );
}

describe("RUB-T9: the photo card (C31)", () => {
  it("is an article named by its alias, the one link of the card, stretched over it", () => {
    const markup = photoCard();
    const id = /<article aria-labelledby="([^"]+)"/.exec(markup)?.[1];
    expect(id).toBeDefined();
    expect(markup.match(/<a /g)).toHaveLength(1);
    expect(markup).toMatch(
      new RegExp(
        `<a id="${id}" href="#profile" class="[^"]*after:inset-0[^"]*">Profile 93JMS4</a>`,
      ),
    );
    expect(markup).toContain('data-photo-card="search"');
  });

  it("puts the visuals of a search in a focusable named region with one slide each, the text of a picture saying what it shows, two named arrows (the previous one hidden at the start) and inert dots, one current", () => {
    const markup = photoCard();
    expect(markup).toMatch(
      /<div role="region" aria-label="Visuals of the portfolio of Profile 93JMS4" tabindex="0" data-photo-track=""/,
    );
    for (const { src, alt } of MEDIA) {
      expect(markup).toContain(`<img src="${src}" alt="${alt}"`);
    }
    expect(markup).toMatch(
      /<button type="button" aria-label="Previous visual" disabled="" data-photo-arrow="previous"/,
    );
    expect(markup).toMatch(
      /<button type="button" aria-label="Next visual" data-photo-arrow="next"/,
    );
    const dots =
      /<div aria-hidden="true" data-photo-dots=""[^>]*>(.*?)<\/div>/.exec(
        markup,
      )?.[1];
    expect(dots?.match(/<span/g)).toHaveLength(3);
    expect(dots?.match(/data-current=""/g)).toHaveLength(1);
  });

  it("presses a heart named by the screen, filled in primary text once saved with its transparent contour, never green, and that does not pop at its first drawing", () => {
    const idle = photoCard();
    expect(idle).toMatch(
      /<button type="button" aria-pressed="false" aria-label="My selection: Profile 93JMS4" data-photo-heart=""/,
    );
    const saved = photoCard({
      saved: true,
      saveLabel: "My selection: Profile 93JMS4",
    });
    expect(saved).toMatch(
      /<button type="button" aria-pressed="true" aria-label="My selection: Profile 93JMS4"/,
    );
    expect(saved).not.toContain("data-pop");
    expect(photoHeartIconClasses(false, false)).toContain(
      "fill-(--effect-photo-scrim-soft)",
    );
    expect(photoHeartIconClasses(true, false)).toContain("fill-text-primary");
    expect(photoHeartIconClasses(true, true)).toContain("animate-pop");
    expect(photoHeartClasses(true)).toContain("outline-transparent");
    expect(photoHeartClasses(false)).not.toContain("outline-transparent");
    for (const classes of [
      photoHeartClasses(true),
      photoHeartIconClasses(true, true),
    ]) {
      expect(classes).not.toMatch(/brand|action-primary|success|green/);
    }
  });

  it("holds a heart whose request runs, and ties a refusal written in words to it", () => {
    expect(photoCard({ saving: true })).toMatch(
      /<button type="button" aria-pressed="false" aria-label="[^"]+" aria-disabled="true"/,
    );
    const refused = photoCard({ refusal: "My selection is full." });
    const id = /aria-describedby="([^"]+)"/.exec(refused)?.[1];
    expect(id).toBeDefined();
    expect(refused).toMatch(
      new RegExp(
        `<p id="${id}" data-photo-refusal=""[^>]*>My selection is full.</p>`,
      ),
    );
  });

  it("writes the verified mark as the blue icon and its words for a screen reader, beside the alias and never inside its link (RU-02, D88)", () => {
    const markup = photoCard({
      verified: { label: "Verified · Instagram", date: "12 November 2026" },
    });
    expect(markup).toMatch(
      /<\/a><span data-photo-verified="" class="[^"]*text-verified-text[^"]*"><svg[^>]*aria-hidden="true"[^>]*>.*?<\/svg><span class="sr-only">Verified · Instagram 12 November 2026<\/span><\/span>/,
    );
    expect(photoCard()).not.toContain("data-photo-verified");
  });

  it("shows the first visual alone in a selection, without a track, arrows or dots, then its note; a card that leaves is inert", () => {
    const markup = photoCard({
      variant: "shortlist",
      carousel: undefined,
      saved: true,
      note: createElement("p", null, "NOTE"),
    } as Partial<PhotoCardProps>);
    expect(markup).toContain('data-photo-card="shortlist"');
    expect(markup).not.toContain("data-photo-track");
    expect(markup).not.toContain("data-photo-arrow");
    expect(markup).not.toContain("data-photo-dots");
    expect(markup.match(/<img /g)).toHaveLength(1);
    expect(markup).toContain('alt="Visual 1 of 3: a kitchen"');
    expect(markup).toContain("<p>NOTE</p>");
    expect(markup).not.toContain('data-leaving=""');
    const leaving = photoCard({ leaving: true });
    expect(leaving).toMatch(/<article[^>]*data-leaving=""[^>]*inert=""/);
  });

  it("draws the ground of the photo without a visual, and names a visual whose source is missing", () => {
    const none = photoCard({ media: [] });
    expect(none).not.toContain("<img");
    expect(none).not.toContain("data-photo-track");
    expect(none).toMatch(/<div aria-hidden="true" class="[^"]*aspect-photo/);
    const pending = photoCard({ media: [{ alt: "Visual 1 of 1: a dish" }] });
    expect(pending).toMatch(
      /<div role="img" aria-label="Visual 1 of 1: a dish"/,
    );
  });

  it("carries its motion in its classes: the leave by opacity and scale, the dots by width and colour, the arrows by opacity and hidden without hover, the double ring on the controls", () => {
    expect(PHOTO_CARD_CLASSES).toContain("transition-[opacity,scale]");
    expect(PHOTO_CARD_CLASSES).toContain("data-leaving:opacity-0");
    expect(PHOTO_CARD_CLASSES).toContain(
      "motion-safe:data-leaving:scale-(--scale-leave)",
    );
    expect(photoDotClasses(true)).toContain("w-4 bg-text-primary");
    expect(photoDotClasses(false)).toContain(
      "w-(--size-segment-bar) bg-text-secondary",
    );
    expect(photoDotClasses(false)).toContain(
      "transition-[width,background-color]",
    );
    expect(PHOTO_DOTS_CLASSES).toContain("filter-(--effect-photo-shadow)");
    expect(PHOTO_ARROW_CLASSES).toContain("transition-opacity");
    // the real hover of the pointer, never a media query (RUH R3h)
    expect(PHOTO_ARROW_CLASSES).toContain("[:hover>&]:opacity-100");
    expect(PHOTO_ARROW_CLASSES).not.toContain("@media");
    for (const classes of [PHOTO_ARROW_CLASSES, photoHeartClasses(false)]) {
      expect(classes).toContain("var(--color-surface-page)");
      expect(classes).toContain("focus-visible:outline-focus-ring");
    }
    expect(photoBadgeClasses("dark")).toContain(
      "bg-(--effect-photo-scrim-strong)",
    );
    expect(photoBadgeClasses("light")).toContain("bg-surface-inverse");
    for (const classes of [PHOTO_CARD_CLASSES, PHOTO_ARROW_CLASSES]) {
      expect(classes).not.toContain("transition-all");
    }
  });

  // RUB-09b: the build writes `relative` after `absolute`, so a class string that holds both leaves the element in
  // the flow: the arrows of 09a stood under the photo.
  it("keeps the arrows laid on the photo: absolute, never relative, their zone of 44 px kept", () => {
    const classes = PHOTO_ARROW_CLASSES.split(" ");
    expect(classes).toContain("absolute");
    expect(classes).not.toContain("relative");
    expect(classes).toContain("before:min-h-(--size-touch-target)");
  });
});

// D131 (founder, 2026-12-25; the mockup proto-cartes-campagnes.html, ground A): the card of the feed takes the anatomy of
// the photo card C31. Replaces the framed card of RUB-T9 (its border, its lift on hover, the dated badge written whole
// under the brand, the photo with 8 px corners at the head of a padded card).
describe("RUB-T9, D131: the card of the feed (C48) in the anatomy of the photo card (C31)", () => {
  const VERIFIED = {
    label: "Verified",
    network: "Instagram",
    date: "3 November 2026",
  };

  it("is an article of C31 named by its title, its one link stretched over it; no frame, no lift, no heart, no button, no amount", () => {
    const markup = feedCard({ logo: "/logo.jpg", verified: VERIFIED });
    const id = /<article aria-labelledby="([^"]+)"/.exec(markup)?.[1];
    expect(id).toBeDefined();
    expect(markup).toMatch(
      new RegExp(
        `<p id="${id}" class="[^"]*line-clamp-2[^"]*"><a href="#campaign" class="[^"]*after:inset-0[^"]*">Seasonal baskets: three winter recipes</a></p>`,
      ),
    );
    expect(markup).toContain(`class="${PHOTO_CARD_CLASSES}"`);
    expect(markup.match(/<a /g)).toHaveLength(1);
    expect(markup).not.toContain("<button");
    expect(markup).not.toContain("data-photo-heart");
    expect(markup).not.toMatch(/[€$£]|\bEUR\b/);
    expect(markup).not.toMatch(/\bborder-border-default\b|translate-lift/);
  });

  it("keeps its title a heading where the screen asks for one, in the display family of every KEO title (TK3.1)", () => {
    for (const level of ["h2", "h3"] as const) {
      const markup = feedCard({ titleLevel: level });
      expect(markup).toMatch(
        new RegExp(
          `<${level} id="[^"]+" class="[^"]*\\bfont-display\\b[^"]*\\btext-sm\\b[^"]*"><a href="#campaign"`,
        ),
      );
    }
  });

  // Replaced assertion (D131, founder test 2026-12-26, the mockup's `.pc__brand`): the brand on one line, cut by an
  // ellipsis, its whole name on hover (was: wrapping whole, RUG-fix-1).
  it("writes the brand line of C31: the small plate hidden, the brand in bold on one line with its whole name on hover, the verified mark pushed right with its words for a screen reader and on hover (D88)", () => {
    const markup = feedCard({ logo: "/logo.jpg", verified: VERIFIED });
    expect(markup).toMatch(
      /<div data-feed-head="" class="flex items-center gap-2"><span aria-hidden="true" class="[^"]*\[&amp;&gt;span\]:size-\(--size-icon-md\)[^"]*"><span class="[^"]*"><img src="\/logo.jpg"/,
    );
    expect(markup).toMatch(
      /<span data-feed-brand="" title="Example Farms" class="min-w-0 truncate font-display font-bold[^"]*">Example Farms<\/span><span data-feed-verified="" title="Verified · Instagram · 3 November 2026" class="ml-auto shrink-0 text-verified-text"><svg[^>]*lucide-badge-check[^>]*aria-hidden="true"[^>]*>.*?<\/svg><span class="sr-only">Verified · Instagram · 3 November 2026<\/span><\/span>/,
    );
    expect(
      feedCard({ verified: { text: "Brand verified on 3 November 2026" } }),
    ).toContain(
      '<span class="sr-only">Brand verified on 3 November 2026</span>',
    );
    expect(feedCard()).not.toContain("data-feed-verified");
  });

  it("writes the meta, then the deadline by its icon and its words, the alert icon and the warning colour when it is close (never the colour alone)", () => {
    const soon = feedCard({
      due: { label: "Applications: only 2 days left", soon: true },
    });
    expect(soon).toMatch(
      /<p data-feed-meta=""[^>]*>Instagram: 1 Reel · product sent<\/p><p data-feed-meta=""[^>]*>Belgium · Cooking<\/p><p data-feed-due="soon" class="[^"]*text-feedback-warning-text[^"]*"><svg[^>]*lucide-triangle-alert[^>]*>/,
    );
    expect(feedCard()).toMatch(
      /<p data-feed-due="" class="[^"]*text-text-primary[^"]*"><svg[^>]*lucide-clock[^>]*text-text-secondary/,
    );
    expect(feedCard({ due: undefined })).not.toContain("data-feed-due");
  });

  it("heads with the first photo of the campaign, decorative, 4 / 3 with the corners of a card, and the networks bottom right of it", () => {
    const networks = createElement(PhotoNetworks, {
      networks: [
        { code: "tiktok", name: "TikTok" },
        { code: "instagram", name: "Instagram" },
      ],
      label: "Requested networks",
    });
    const markup = feedCard({
      photo: "data:image/webp;base64,AAAA",
      corner: networks,
    });
    expect(markup).toMatch(
      /<div data-feed-photo-frame="" class="relative rounded-card bg-surface-raised"><div class="aspect-photo overflow-hidden rounded-card"><img src="data:image\/webp;base64,AAAA" alt="" data-feed-photo="" class="size-full object-cover"\/><\/div>/,
    );
    expect(markup).toMatch(
      /<div data-feed-corner="" class="[^"]*bottom-3 right-3[^"]*"><ul aria-label="Requested networks" data-photo-networks=""/,
    );
    expect(markup).not.toContain("data-feed-ground");
    expect(markup.match(/<a /g)).toHaveLength(1);
    // the ground of a photo listed but not read yet: plain, without the stand-in nor its logo
    const pending = feedCard({ photoPending: true, logo: "/logo.jpg" });
    expect(pending).toMatch(
      /<div data-feed-photo-frame=""[^>]*><div aria-hidden="true" class="aspect-photo overflow-hidden rounded-card"><\/div>/,
    );
    expect(pending).not.toContain("data-feed-ground");
    expect(distinctCodes(["tiktok", "instagram", "tiktok"])).toEqual([
      "tiktok",
      "instagram",
    ]);
  });

  it("stands in for a missing photo with ground A: hidden, the glows of its two series, the dots, the logo in front at 72 px, or the initials without a logo (D131 (4))", () => {
    const markup = feedCard({
      logo: "/logo.jpg",
      hues: { start: 3, end: 1 },
    });
    const ground =
      /<div aria-hidden="true" data-feed-ground="" data-hues="3-1" class="([^"]*)">(.*?)<\/div><\/div><div class="flex flex-col/.exec(
        markup,
      );
    expect(ground).not.toBeNull();
    expect(ground?.[1]).toContain("aspect-photo");
    expect(ground?.[1]).toContain("bg-photo-default-ground");
    expect(ground?.[2]).toContain(`class="${feedCardGlowStartClasses(3)}"`);
    expect(ground?.[2]).toContain(`class="${feedCardGlowEndClasses(1)}"`);
    expect(ground?.[2]).toContain(`class="${FEED_CARD_DOTS_CLASSES}"`);
    expect(ground?.[2]).toMatch(
      /<span class="relative \[&amp;&gt;span\]:size-\(--size-logo-photo\)[^"]*"><span class="[^"]*bg-logo-plate[^"]*"><img src="\/logo.jpg"/,
    );
    expect(feedCardGlowStartClasses(3)).toContain(
      "bg-photo-default-glow-start-3",
    );
    expect(feedCardGlowEndClasses(1)).toContain("bg-photo-default-glow-end-1");
    expect(FEED_CARD_DOTS_CLASSES).toContain(
      "bg-size-[var(--size-photo-dots)_var(--size-photo-dots)]",
    );
    // without a logo, the initials of the brand on the plate, twice (the photo and the line), both hidden
    const initials = feedCard();
    expect(initials.match(/>EF</g)).toHaveLength(2);
    expect(initials).not.toContain("<img");
    // a brand not yet shown (E07.6): its dashes, never initials
    const dashed = feedCard({ brand: "Your brand", logoMissing: "dashed" });
    expect(dashed).toContain("border-dashed");
    expect(dashed).not.toContain(">YB<");
  });

  it("badges the photo: the days left in the light pill with a clock, hidden from a screen reader (the deadline says it); « New » in the dark one with sparkles, read; none by default", () => {
    const closing = feedCard({
      badge: { kind: "closingSoon", label: "2 days left" },
    });
    expect(closing).toMatch(
      /<span aria-hidden="true" data-feed-badge="closingSoon" class="[^"]*bg-surface-inverse[^"]*gap-2"><svg[^>]*lucide-clock[^>]*>.*?<\/svg>2 days left<\/span>/,
    );
    const fresh = feedCard({ badge: { kind: "new", label: "New" } });
    expect(fresh).toMatch(
      /<span data-feed-badge="new" class="[^"]*bg-\(--effect-photo-scrim-strong\)[^"]*"><svg[^>]*lucide-sparkles[^>]*>.*?<\/svg>New<\/span>/,
    );
    expect(feedCard()).not.toContain("data-feed-badge");
    expect(feedCardBadgeClasses("light")).toBe(
      `${photoBadgeClasses("light")} gap-2`,
    );
  });

  it("greys a closed card: its state on the dark badge of its photo, the photo greyed and dimmed, its texts in secondary text, no link and no deadline (RG26)", () => {
    const closed = feedCard({
      closed: "Applications closed",
      badge: { kind: "new", label: "New" },
    });
    expect(closed).toContain('data-closed=""');
    expect(closed).not.toContain("<a ");
    expect(closed).not.toContain("data-feed-due");
    expect(closed).toMatch(
      /<span data-feed-badge="closed" class="[^"]*bg-\(--effect-photo-scrim-strong\)[^"]*">Applications closed<\/span>/,
    );
    expect(closed).not.toContain('data-feed-badge="new"');
    expect(closed).toMatch(
      /data-feed-ground="" data-hues="1-2" class="[^"]*opacity-55 grayscale/,
    );
    expect(closed).toMatch(
      /<p id="[^"]+" class="[^"]*text-text-secondary[^"]*">Seasonal baskets: three winter recipes<\/p>/,
    );
    expect(FEED_CARD_CLOSED_PHOTO_CLASSES).toBe("opacity-55 grayscale");
  });
});

// D129 (1) and (2), founder 2026-12-23: the logos of the networks right after the alias, and the chips on a photo on
// the soft scrim, their glyph shadowed.
describe("D129: the logos of the networks beside the alias, the chips on a photo", () => {
  const NETWORKS = [
    { code: "instagram", name: "Instagram" },
    { code: "tiktok", name: "TikTok" },
  ];

  it("writes a named list of glyphs, each decorative with its name for a screen reader, in spans that a paragraph may hold", () => {
    const markup = html(
      createElement(NetworkLogos, {
        networks: NETWORKS,
        label: "Declared networks",
      }),
    );
    expect(markup).toMatch(
      /^<span role="list" aria-label="Declared networks" data-network-logos="named"/,
    );
    expect(markup.match(/role="listitem"/g)).toHaveLength(2);
    expect(markup).toMatch(
      /<span role="listitem" data-network-logo="instagram"[^>]*><svg[^>]*aria-hidden="true"[^>]*>.*?<\/svg><span class="sr-only">Instagram<\/span><\/span>/,
    );
    expect(markup).not.toMatch(/<ul|<li/);
    expect(markup).toContain("text-text-secondary");
    expect(markup).toContain("size-(--size-icon-sm)");
  });

  it("hides from a screen reader a row that repeats a named list, without roles nor names, and draws nothing without a network", () => {
    const markup = html(createElement(NetworkLogos, { networks: NETWORKS }));
    expect(markup).toMatch(
      /^<span aria-hidden="true" data-network-logos="decorative"/,
    );
    expect(markup).not.toContain("role=");
    expect(markup).not.toContain("sr-only");
    expect(markup.match(/data-network-logo="/g)).toHaveLength(2);
    expect(html(createElement(NetworkLogos, { networks: [] }))).toBe("");
  });

  it("orders the networks of a profile with the main one first, then the others as served, each once", () => {
    expect(
      mainNetworkFirst([
        { code: "youtube", name: "YouTube", primary: false },
        { code: "tiktok", name: "TikTok", primary: true },
        { code: "instagram", name: "Instagram", primary: false },
        { code: "youtube", name: "YouTube", primary: false },
      ]),
    ).toEqual([
      { code: "tiktok", name: "TikTok" },
      { code: "youtube", name: "YouTube" },
      { code: "instagram", name: "Instagram" },
    ]);
    expect(mainNetworkFirst([])).toEqual([]);
  });

  it("lays the logos right after the alias of the card, outside its link, the verified mark pushed to the right, the alias never shrunk", () => {
    const markup = photoCard({
      afterName: createElement(NetworkLogos, {
        networks: NETWORKS,
        className: PHOTO_CARD_NETWORKS_CLASSES,
      }),
      verified: { label: "Verified · Instagram" },
    });
    expect(markup).toMatch(
      /Profile 93JMS4<\/a><span aria-hidden="true" data-network-logos="decorative" class="[^"]*overflow-hidden[^"]*">.*?<\/span><span data-photo-verified="" class="[^"]*ml-auto[^"]*"/,
    );
    // the one link of the card, still stretched over it, on one line
    expect(markup.match(/<a /g)).toHaveLength(1);
    expect(markup).toMatch(
      /<a id="[^"]+" href="#profile" class="[^"]*after:inset-0[^"]*shrink-0 whitespace-nowrap[^"]*">/,
    );
    expect(PHOTO_CARD_NETWORKS_CLASSES).toContain("h-(--size-icon-sm)");
    expect(PHOTO_CARD_NETWORKS_CLASSES).toContain("flex-wrap");
  });

  it("fills the chips on a photo with the soft scrim, their glyph with the shadow of a glyph on a photo (D129 (2))", () => {
    expect(PHOTO_NETWORK_CLASSES).toContain("bg-(--effect-photo-scrim-soft)");
    expect(PHOTO_NETWORK_CLASSES).not.toContain("scrim-strong");
    expect(PHOTO_NETWORK_ICON_CLASSES).toContain(
      "filter-(--effect-photo-shadow)",
    );
  });
});
