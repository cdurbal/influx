import { useId, type ReactNode } from "react";
import { cn } from "@/components/ui/class-names";
import { ClockIcon, TriangleAlertIcon } from "@/components/ui/icons";
import {
  FEED_CARD_BRAND_CLASSES,
  FEED_CARD_BRAND_CORNER_CLASSES,
  FEED_CARD_CLASSES,
  FEED_CARD_CLOSED_CLASSES,
  FEED_CARD_CORNER_CLASSES,
  FEED_CARD_DUE_ICON_CLASSES,
  FEED_CARD_LINK_CLASSES,
  FEED_CARD_META_CLASSES,
  FEED_CARD_PHOTO_CLASSES,
  FEED_CARD_PHOTO_FRAME_CLASSES,
  FEED_CARD_TITLE_CLASSES,
  feedCardDueClasses,
} from "./feed-card-classes";
import { LogoPlate } from "./LogoPlate";
import { StatusBadge } from "./StatusBadge";
import { VerifiedBadge, type VerifiedBadgeProps } from "./VerifiedBadge";
import { passThroughOf, type PassThroughProps } from "./pass-through";

export type FeedCardProps = {
  /** The page of the campaign: the one link of the card, its title. */
  href: string;
  /**
   * The first photo of the campaign, a `data:` source (D99): at the head of the card, 4 / 3, decorative (the title says
   * what the card is about). Absent, the card is what it was.
   */
  photo?: string;
  /**
   * What is laid bottom right of the photo, inert (the networks the campaign asks for), given whole by the screen,
   * which names it for a screen reader; without a photo, at the end of the line of the brand.
   */
  corner?: ReactNode;
  /** The name of the brand. */
  brand: string;
  /** The logo of the brand, a URL or a `data:` source; absent, its initials on the plate. */
  logo?: string;
  /** What stands for a missing logo: the initials (by default), or the dashes of a brand not yet shown (E07.6). */
  logoMissing?: "initials" | "dashed";
  /**
   * The dated badge of the brand, whole (« Vérifié · Instagram · 12 novembre 2026 »), or its sentence written whole by
   * the screen (« Marque vérifiée le … », 06 RG53): never a tick alone (D88).
   */
  verified?:
    { label: string; network: string; date: string } | { text: string };
  title: string;
  /** The level of the title when the card stands under a heading of its page (E07.6: `h3`); a paragraph otherwise. */
  titleLevel?: "h2" | "h3";
  /**
   * The deadline of the applications as a delay, already written (« Candidatures : plus que 2 jours »), or as a date;
   * absent, no line (a draft without a deadline yet).
   */
  due?: { label: string; soon?: boolean };
  /** The lines of meta: the deliverables, the countries and the topics. Never an amount (D78). */
  meta: readonly ReactNode[];
  /** The applications are closed: the card says so in these words and opens nothing (02c, « close »). */
  closed?: string;
  className?: string;
};

/**
 * The card of the feed of campaigns (C48): the brand, the title as the one link of the card, the deadline, the meta.
 * With the first photo of the campaign above them when it has one (D99). No button and no amount (D78): the card opens
 * the campaign, the rest is negotiated with the agent. A closed card writes its state and links nowhere. It reads no address and no session.
 */
export function FeedCard({
  href,
  photo,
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
  const DueIcon = due?.soon === true ? TriangleAlertIcon : ClockIcon;
  const Title = titleLevel ?? "p";
  const badge: VerifiedBadgeProps | undefined = verified;
  return (
    <article
      {...passThroughOf(rest)}
      aria-labelledby={titleId}
      data-feed-card=""
      data-closed={closed === undefined ? undefined : ""}
      className={cn(
        closed === undefined ? FEED_CARD_CLASSES : FEED_CARD_CLOSED_CLASSES,
        className,
      )}
    >
      {photo === undefined ? null : corner === undefined ? (
        // A `data:` source built by the API's own relay: next/image has nothing to optimise.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={photo}
          alt=""
          data-feed-photo=""
          className={FEED_CARD_PHOTO_CLASSES}
        />
      ) : (
        <div className={FEED_CARD_PHOTO_FRAME_CLASSES}>
          {/* A `data:` source built by the API's own relay: next/image has nothing to optimise. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={photo}
            alt=""
            data-feed-photo=""
            className={FEED_CARD_PHOTO_CLASSES}
          />
          <div data-feed-corner="" className={FEED_CARD_CORNER_CLASSES}>
            {corner}
          </div>
        </div>
      )}
      <div className={FEED_CARD_BRAND_CLASSES}>
        {/* The plate stands for the name written beside it: hidden, so that the brand is read once. */}
        <span aria-hidden="true">
          <LogoPlate
            src={logo}
            name={brand}
            size={32}
            shape="plate"
            missing={logoMissing}
          />
        </span>
        <span data-feed-brand="" className="min-w-0">
          {brand}
        </span>
        {photo !== undefined || corner === undefined ? null : (
          <span data-feed-corner="" className={FEED_CARD_BRAND_CORNER_CLASSES}>
            {corner}
          </span>
        )}
      </div>
      {badge === undefined ? null : (
        <VerifiedBadge {...badge} className="self-start" />
      )}
      <Title id={titleId} className={FEED_CARD_TITLE_CLASSES}>
        {closed === undefined ? (
          <a href={href} className={FEED_CARD_LINK_CLASSES}>
            {title}
          </a>
        ) : (
          title
        )}
      </Title>
      {closed !== undefined ? (
        <StatusBadge tone="neutral" className="self-start">
          {closed}
        </StatusBadge>
      ) : due === undefined ? null : (
        <p
          data-feed-due={due.soon === true ? "soon" : ""}
          className={feedCardDueClasses(due.soon === true)}
        >
          <DueIcon aria-hidden="true" className={FEED_CARD_DUE_ICON_CLASSES} />
          {due.label}
        </p>
      )}
      {meta.map((line, index) => (
        <p key={index} data-feed-meta="" className={FEED_CARD_META_CLASSES}>
          {line}
        </p>
      ))}
    </article>
  );
}
