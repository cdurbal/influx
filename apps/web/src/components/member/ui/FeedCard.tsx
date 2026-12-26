import { useId, type ReactNode } from "react";
import { cn } from "@/components/ui/class-names";
import {
  BadgeCheckIcon,
  ClockIcon,
  SparklesIcon,
  TriangleAlertIcon,
} from "@/components/ui/icons";
import {
  FEED_CARD_BADGE_ICON_CLASSES,
  FEED_CARD_CLOSED_PHOTO_CLASSES,
  FEED_CARD_DEFAULT_GROUND_CLASSES,
  FEED_CARD_DOTS_CLASSES,
  FEED_CARD_LINE_LOGO_CLASSES,
  FEED_CARD_LINK_CLASSES,
  FEED_CARD_META_CLASSES,
  FEED_CARD_PHOTO_LOGO_CLASSES,
  feedCardBadgeClasses,
  feedCardBrandClasses,
  feedCardDueClasses,
  feedCardDueIconClasses,
  feedCardGlowEndClasses,
  feedCardGlowStartClasses,
  feedCardTitleClasses,
  type FeedPhotoSeries,
} from "./feed-card-classes";
import {
  PHOTO_CARD_BODY_CLASSES,
  PHOTO_CARD_CLASSES,
  PHOTO_CARD_CORNER_CLASSES,
  PHOTO_CARD_HEAD_CLASSES,
  PHOTO_CARD_IMAGE_CLASSES,
  PHOTO_CARD_PHOTO_CLASSES,
  PHOTO_CARD_STILL_CLASSES,
  PHOTO_CARD_VERIFIED_CLASSES,
  PHOTO_CARD_VERIFIED_ICON_CLASSES,
} from "./photo-card-classes";
import { LogoPlate } from "./LogoPlate";
import { passThroughOf, type PassThroughProps } from "./pass-through";

export type FeedCardProps = {
  /** The page of the campaign: the one link of the card, its title. */
  href: string;
  /**
   * The first photo of the campaign, a `data:` source (D99): the head of the card, 4 / 3, decorative (the title says
   * what the card is about). Absent, the ground of a campaign without a photo, its logo in front (D131 (4)).
   */
  photo?: string;
  /** The campaign has a photo that is still being read: the plain ground of the photo, never the stand-in. */
  photoPending?: boolean;
  /** The two series of the ground without a photo, chosen per campaign by the screen (D131 (4)). */
  hues: { start: FeedPhotoSeries; end: FeedPhotoSeries };
  /**
   * The badge top left of the photo, its words already written (D131 (3)): the days left when they are few (it repeats
   * the deadline, so a screen reader skips it), or « Nouvelle ». A closed card writes `closed` there instead.
   */
  badge?: { kind: "closingSoon" | "new"; label: string };
  /**
   * What is laid bottom right of the photo, inert (the networks the campaign asks for), given whole by the screen,
   * which names it for a screen reader.
   */
  corner?: ReactNode;
  /** The name of the brand. */
  brand: string;
  /** The logo of the brand, a URL or a `data:` source; absent, its initials on the plate. */
  logo?: string;
  /** What stands for a missing logo: the initials (by default), or the dashes of a brand not yet shown (E07.6). */
  logoMissing?: "initials" | "dashed";
  /**
   * The dated badge of the brand (« Vérifié · Instagram · 12 novembre 2026 »), or its sentence written whole by the
   * screen (« Marque vérifiée le … », 06 RG53): drawn as the verified mark of C31, its words read by a screen reader and
   * shown on hover (D131 (2)), never a tick alone (D88).
   */
  verified?:
    { label: string; network: string; date: string } | { text: string };
  title: string;
  /** The level of the title when the card stands under a heading of its page (E07.6: `h3`); a paragraph otherwise. */
  titleLevel?: "h2" | "h3";
  /**
   * The deadline of the applications as a delay, already written (« Candidatures : plus que <b>2 jours</b> »), or as a
   * date; absent, no line (a draft without a deadline yet, a closed card).
   */
  due?: { label: ReactNode; soon?: boolean };
  /**
   * The lines of meta (D131, founder test 2026-12-26, the mockup proto-cartes-campagnes.html): what is asked in short
   * words with the short nature of the consideration (« Instagram : 1 Reel, 2 stories · produit envoyé »), then the
   * countries and the topics (« Belgique · Cuisine et gastronomie »). No notice and never an amount (D78).
   */
  meta: readonly ReactNode[];
  /** The applications are closed: the badge of the photo says so in these words and the card opens nothing (RG26). */
  closed?: string;
  className?: string;
};

/** The words of the verified mark: the sentence whole, or « Vérifié · réseau · date ». */
function verifiedTextOf(verified: NonNullable<FeedCardProps["verified"]>) {
  return "text" in verified
    ? verified.text
    : [verified.label, verified.network, verified.date].join(" · ");
}

/**
 * The ground of a campaign without a photo (D131 (4), ground A): the gradient, the two glows of its series, the dots,
 * and the logo of the brand in front on its light plate, its initials without a logo. Decorative: the brand is written
 * under the photo.
 */
function DefaultGround({
  hues,
  brand,
  logo,
  logoMissing,
  className,
}: Pick<FeedCardProps, "hues" | "brand" | "logo" | "logoMissing"> & {
  className: string;
}) {
  return (
    <div
      aria-hidden="true"
      data-feed-ground=""
      data-hues={`${hues.start}-${hues.end}`}
      className={cn(className, FEED_CARD_DEFAULT_GROUND_CLASSES)}
    >
      <span className={feedCardGlowStartClasses(hues.start)} />
      <span className={feedCardGlowEndClasses(hues.end)} />
      <span className={FEED_CARD_DOTS_CLASSES} />
      <span className={FEED_CARD_PHOTO_LOGO_CLASSES}>
        <LogoPlate
          src={logo}
          name={brand}
          size={64}
          shape="plate"
          missing={logoMissing}
        />
      </span>
    </div>
  );
}

/**
 * The card of the feed of campaigns (C48), in the anatomy of the photo card C31 (D131): the photo of the campaign, or the
 * ground of a campaign without one with the logo of its brand in front; the badge top left, the networks bottom right;
 * then, under the photo, the brand with its small logo and its verified mark, the title as the one link of the card,
 * stretched over it, what is asked, the countries and the topics, the deadline. No heart, no button and no amount
 * (D78): the card opens the campaign, the rest is negotiated with the agent. A closed card writes its state on its
 * greyed photo and links nowhere. It reads no address and no session.
 */
export function FeedCard({
  href,
  photo,
  photoPending = false,
  hues,
  badge,
  corner,
  brand,
  logo,
  logoMissing,
  verified,
  title,
  titleLevel,
  due,
  meta,
  closed,
  className,
  ...rest
}: FeedCardProps & PassThroughProps) {
  const titleId = useId();
  const Title = titleLevel ?? "p";
  const isClosed = closed !== undefined;
  const soon = due?.soon === true;
  const DueIcon = soon ? TriangleAlertIcon : ClockIcon;
  const BadgeIcon =
    badge?.kind === "closingSoon"
      ? ClockIcon
      : badge?.kind === "new"
        ? SparklesIcon
        : undefined;
  const verifiedText =
    verified === undefined ? undefined : verifiedTextOf(verified);
  const stillClasses = cn(
    PHOTO_CARD_STILL_CLASSES,
    isClosed && FEED_CARD_CLOSED_PHOTO_CLASSES,
  );
  return (
    <article
      {...passThroughOf(rest)}
      aria-labelledby={titleId}
      data-feed-card=""
      data-closed={isClosed ? "" : undefined}
      className={cn(PHOTO_CARD_CLASSES, className)}
    >
      <div data-feed-photo-frame="" className={PHOTO_CARD_PHOTO_CLASSES}>
        {photo !== undefined ? (
          <div className={stillClasses}>
            {/* A `data:` source built by the API's own relay: next/image has nothing to optimise. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={photo}
              alt=""
              data-feed-photo=""
              className={PHOTO_CARD_IMAGE_CLASSES}
            />
          </div>
        ) : photoPending ? (
          <div aria-hidden="true" className={stillClasses} />
        ) : (
          <DefaultGround
            hues={hues}
            brand={brand}
            logo={logo}
            logoMissing={logoMissing}
            className={stillClasses}
          />
        )}
        {isClosed ? (
          <span
            data-feed-badge="closed"
            className={feedCardBadgeClasses("dark")}
          >
            {closed}
          </span>
        ) : badge === undefined ? null : (
          <span
            // the days left repeat the deadline under the title: read once
            aria-hidden={badge.kind === "closingSoon" ? true : undefined}
            data-feed-badge={badge.kind}
            className={feedCardBadgeClasses(
              badge.kind === "closingSoon" ? "light" : "dark",
            )}
          >
            {BadgeIcon === undefined ? null : (
              <BadgeIcon
                aria-hidden="true"
                className={FEED_CARD_BADGE_ICON_CLASSES}
              />
            )}
            {badge.label}
          </span>
        )}
        {corner === undefined ? null : (
          <div data-feed-corner="" className={PHOTO_CARD_CORNER_CLASSES}>
            {corner}
          </div>
        )}
      </div>
      <div className={PHOTO_CARD_BODY_CLASSES}>
        <div data-feed-head="" className={PHOTO_CARD_HEAD_CLASSES}>
          {/* The plate stands for the name written beside it: hidden, so that the brand is read once. */}
          <span aria-hidden="true" className={FEED_CARD_LINE_LOGO_CLASSES}>
            <LogoPlate
              src={logo}
              name={brand}
              size={32}
              shape="plate"
              missing={logoMissing}
            />
          </span>
          {/* One line, cut by an ellipsis (D131): the whole name on hover. */}
          <span
            data-feed-brand=""
            title={brand}
            className={feedCardBrandClasses(isClosed)}
          >
            {brand}
          </span>
          {verifiedText === undefined ? null : (
            <span
              data-feed-verified=""
              title={verifiedText}
              className={PHOTO_CARD_VERIFIED_CLASSES}
            >
              <BadgeCheckIcon
                aria-hidden="true"
                className={PHOTO_CARD_VERIFIED_ICON_CLASSES}
              />
              <span className="sr-only">{verifiedText}</span>
            </span>
          )}
        </div>
        <Title id={titleId} className={feedCardTitleClasses(isClosed)}>
          {isClosed ? (
            title
          ) : (
            <a href={href} className={FEED_CARD_LINK_CLASSES}>
              {title}
            </a>
          )}
        </Title>
        {meta.map((line, index) => (
          <p key={index} data-feed-meta="" className={FEED_CARD_META_CLASSES}>
            {line}
          </p>
        ))}
        {isClosed || due === undefined ? null : (
          <p
            data-feed-due={soon ? "soon" : ""}
            className={feedCardDueClasses(soon)}
          >
            <DueIcon
              aria-hidden="true"
              className={feedCardDueIconClasses(soon)}
            />
            <span>{due.label}</span>
          </p>
        )}
      </div>
    </article>
  );
}
