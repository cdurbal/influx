"use client";

// The body of the anonymous profile (E02b.1-S10 to S34; jalons/ruh lines 04, 05 and 09), ONE drawing for two pages:
// the profile a brand opens from its search, and « Ce que voit une marque » on the creator's « Mon profil » (E15.1,
// F0 Q6, A §5: the same components, the same rules of visibility, E15.1-CA07). It draws an `AnonymousProfileView`
// (shortlists-view.ts) and nothing else: who the creator is and the key figures of the main line (C35), « Proposé car »
// (C36) and the note of vigilance, the presentation cut at four lines, each listed line with its badges (their dates in
// a tip, jalons/ruh R1) and its figures, the audience of the main line in bars (C37), the editorial line and the offer
// (C38, C07).
// What only the creator's preview adds comes through optional slots, empty on a brand's page (S-3): the sentence that
// announces the reasons as an example (E15.1-S14), the « Modifier » of each section (D97 (4)), and what an introduction
// reveals (the handle and the address as text, never a link, E15-Q4; the exact figures and shares, marked as revealed),
// which `profileViewOf` never writes. No amount (D48, D78), no logic: the view decides what is said.
import { useTranslations } from "next-intl";
import {
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { Button } from "@/components/member/ui/Button";
import { ChipList } from "@/components/member/ui/ChipList";
import { InfoTip } from "@/components/member/ui/InfoTip";
import { KeyFigures } from "@/components/member/ui/KeyFigures";
import { LayerBadge } from "@/components/member/ui/LayerBadge";
import { NetworkIcon } from "@/components/member/ui/NetworkIcon";
import {
  passThroughOf,
  type PassThroughProps,
} from "@/components/member/ui/pass-through";
import { PropertyList } from "@/components/member/ui/PropertyList";
import { RangeBar } from "@/components/member/ui/RangeBar";
import { ReasonList } from "@/components/member/ui/ReasonList";
import { Section } from "@/components/member/ui/Section";
import { sectionClasses } from "@/components/member/ui/section-classes";
import { VerifiedBadge } from "@/components/member/ui/VerifiedBadge";
import { cn } from "@/components/ui/class-names";
import {
  BabyIcon,
  BadgeCheckIcon,
  BriefcaseIcon,
  BrushIcon,
  CalendarCheckIcon,
  CarIcon,
  CircleAlertIcon,
  ClapperboardIcon,
  CpuIcon,
  DramaIcon,
  DumbbellIcon,
  GamepadIcon,
  GlobeIcon,
  GraduationCapIcon,
  HeartPulseIcon,
  ImagesIcon,
  InfoIcon,
  ListChecksIcon,
  MapPinIcon,
  MusicIcon,
  PawPrintIcon,
  PlaneIcon,
  ShieldCheckIcon,
  ShirtIcon,
  SofaIcon,
  StarIcon,
  TrendingUpIcon,
  UsersIcon,
  UtensilsIcon,
} from "@/components/ui/icons";
import {
  PROFILE_AUDIENCE_GROUP_CLASSES,
  PROFILE_AUDIENCE_GROUPS_CLASSES,
  PROFILE_AUDIENCE_TITLE_CLASSES,
  PROFILE_BIO_CLAMP_CLASSES,
  PROFILE_BIO_CLASSES,
  PROFILE_LINE_ICON_CLASSES,
  PROFILE_NAME_ROW_CLASSES,
  PROFILE_NETWORK_CLASSES,
  PROFILE_NETWORK_HEAD_CLASSES,
  PROFILE_NETWORK_NAME_CLASSES,
  PROFILE_NETWORKS_CLASSES,
  PROFILE_NOT_A_SCORE_CLASSES,
  PROFILE_NOTE_CLASSES,
  PROFILE_OFFER_GRID_CLASSES,
  PROFILE_OFFER_GROUP_CLASSES,
  PROFILE_PASTILLE_CLASSES,
  PROFILE_PRIMARY_CLASSES,
  PROFILE_PRIMARY_ICON_CLASSES,
  PROFILE_REVEALED_CLASSES,
  PROFILE_REVEALED_MARK_CLASSES,
  PROFILE_VERIFIED_CLASSES,
  PROFILE_VERIFIED_ICON_CLASSES,
  PROFILE_VIGILANCE_CLASSES,
  PROFILE_VIGILANCE_ICON_CLASSES,
  PROFILE_WHO_BODY_CLASSES,
  PROFILE_WHO_CLASSES,
  PROFILE_WHO_NAME_CLASSES,
  PROFILE_WHO_TEXT_CLASSES,
  profileKeyFiguresClasses,
} from "./creator-search-classes";
import { CARD_SEPARATOR } from "./creator-search-view";
import type {
  AnonymousProfileView,
  OpenedProfile,
  ProfileReason,
} from "./shortlists-view";

/** The « Modifier » of a section of the creator's own preview (D97 (4)); none on a brand's page. */
export type ProfileBodyEdit = Partial<
  Record<"editorial" | "networks" | "audience" | "offer", ReactNode>
>;

export type ProfileBodyProps = {
  view: AnonymousProfileView;
  /** The code of the note of vigilance, as the API served it (`data-vigilance`). */
  vigilance: OpenedProfile["vigilance"];
  /** The sentence under « Réseaux » (frozen, RU-30): the brand's, or the preview's (E15.1-S16). */
  networksNote: string;
  /** Above the reasons: what says they are an example (E15.1-S14); none on a brand's page. */
  reasonsIntro?: ReactNode;
  edit?: ProfileBodyEdit;
};

/** The sections of the body, in the order of E02b §3; a section not served is not drawn, unless it carries a « Modifier ». */
export function ProfileBody({
  view,
  vigilance,
  networksNote,
  reasonsIntro,
  edit = {},
}: ProfileBodyProps) {
  return (
    <>
      <SummarySection view={view} edit={edit.editorial} />
      <ReasonsSection view={view} vigilance={vigilance} intro={reasonsIntro} />
      <PresentationSection bio={view.card.bio} />
      <NetworksSection view={view} note={networksNote} edit={edit.networks} />
      <AudienceSection view={view} edit={edit.audience} />
      <OfferSection view={view} edit={edit.offer} />
    </>
  );
}

/** What an introduction reveals, in words beside the lock (`layer.revealed`, never the green alone, RG85). */
function RevealedMark() {
  const t = useTranslations("creatorProfile");
  return (
    <span className={PROFILE_REVEALED_MARK_CLASSES}>
      <LayerBadge layer="revealed" label={t("layer.revealed")} />
    </span>
  );
}

/**
 * « Profil {alias} » under the title of E02b (S03) and of E15 (S08), and beside it the icon « Profil vérifié » of the
 * mockup (D102; jalons/ruh R1, founder 2026-12-11): the icon and its name read, the dated badge it rests on (08 RG4) in
 * its tip, never a `title`.
 */
export function ProfileName({
  view,
}: {
  view: Pick<AnonymousProfileView, "name" | "verified">;
}) {
  const t = useTranslations("creatorSearch");
  return (
    <p className={PROFILE_NAME_ROW_CLASSES}>
      <span>{view.name}</span>
      {view.verified === null ? null : (
        <InfoTip
          data-profile-verified=""
          tip={[view.verified]}
          className={PROFILE_VERIFIED_CLASSES}
        >
          <BadgeCheckIcon
            aria-hidden="true"
            className={PROFILE_VERIFIED_ICON_CLASSES}
          />
          <span className="sr-only">{t("profile.verified")}</span>
        </InfoTip>
      )}
    </p>
  );
}

/**
 * S17, the line of who (C33), as the mockup draws it (jalons/ruh R1): the pastille of the two first characters of the
 * alias, `aria-hidden`, text alone, one look for every profile (S2 §4); beside it « Profil {alias} », then the month of
 * the first publication as served, in a `time` of its month (S2 SA-4, never a day), and the date of the figures of the
 * main line.
 */
function WhoLine({ view }: { view: AnonymousProfileView }) {
  const { since, figuresUpdated } = view;
  return (
    <div className={PROFILE_WHO_CLASSES}>
      <span aria-hidden="true" className={PROFILE_PASTILLE_CLASSES}>
        {view.pastille}
      </span>
      <div className={PROFILE_WHO_BODY_CLASSES}>
        <p className={PROFILE_WHO_NAME_CLASSES}>{view.name}</p>
        {since === null && figuresUpdated === null ? null : (
          <p className={PROFILE_WHO_TEXT_CLASSES}>
            {since === null ? null : (
              <time dateTime={since.month}>{since.text}</time>
            )}
            {since === null || figuresUpdated === null ? null : CARD_SEPARATOR}
            {figuresUpdated === null ? null : (
              <span data-figures-updated="">{figuresUpdated}</span>
            )}
          </p>
        )}
      </div>
    </div>
  );
}

/** S10 to S17: who the creator is, the key figures of the main line, the line of who. */
function SummarySection({
  view,
  edit,
}: {
  view: AnonymousProfileView;
  edit: ReactNode;
}) {
  const { headline, keyFigures } = view;
  return (
    <Section
      variant="reading"
      divider={false}
      data-summary=""
      title={
        headline === null ? (
          view.name
        ) : (
          <>
            {headline.before}
            {headline.region === null ? null : (
              <span data-field="residenceRegion">{headline.region}</span>
            )}
            {headline.after}
          </>
        )
      }
      description={view.summary ?? undefined}
      actions={edit}
    >
      {keyFigures === null ? null : (
        <div
          role="group"
          aria-label={keyFigures.label}
          data-key-figures-of="main"
          data-revealed={keyFigures.revealed === true ? "figures" : undefined}
          className={profileKeyFiguresClasses(keyFigures.items.length)}
        >
          <KeyFigures variant="figures" items={keyFigures.items} />
        </div>
      )}
      {keyFigures?.revealed === true ? <RevealedMark /> : null}
      <WhoLine view={view} />
    </Section>
  );
}

/** The icon of a reason (C36): what it is about; the shield of the mockup for a badge (jalons/ruh R1). */
const REASON_ICONS: Record<ProfileReason["code"], typeof MapPinIcon> = {
  topic_match: ListChecksIcon,
  primary_topic: ListChecksIcon,
  network_match: UsersIcon,
  audience_country_match: MapPinIcon,
  campaign_audience_country: MapPinIcon,
  main_audience: MapPinIcon,
  language_match: GlobeIcon,
  format_match: ImagesIcon,
  campaign_format: ImagesIcon,
  audience_verified: ShieldCheckIcon,
  account_verified: ShieldCheckIcon,
  figures_fresh: TrendingUpIcon,
  available: CalendarCheckIcon,
};

/**
 * The icon of a reason of topic, the topic's own (founder, 2026-12-11: auto-moto a car, cuisine a knife and a fork),
 * one for each code of the closed list (`reference.topic`); a code it does not know keeps the icon of a criterion.
 */
const TOPIC_ICONS: Readonly<Record<string, typeof MapPinIcon>> = {
  beauty: BrushIcon,
  fashion: ShirtIcon,
  food: UtensilsIcon,
  travel: PlaneIcon,
  sport_fitness: DumbbellIcon,
  wellness: HeartPulseIcon,
  family: BabyIcon,
  home: SofaIcon,
  gaming: GamepadIcon,
  tech: CpuIcon,
  entertainment: DramaIcon,
  music: MusicIcon,
  culture: ClapperboardIcon,
  education: GraduationCapIcon,
  business_finance: BriefcaseIcon,
  automotive: CarIcon,
  pets: PawPrintIcon,
};

function reasonIconOf(reason: ProfileReason): typeof MapPinIcon {
  const { topic } = reason;
  if (topic !== null && Object.hasOwn(TOPIC_ICONS, topic)) {
    return TOPIC_ICONS[topic] ?? REASON_ICONS[reason.code];
  }
  return REASON_ICONS[reason.code];
}

/** A section whose `h2` is read off screen (S18, S20): « Proposé car », « Présentation ». */
function HiddenTitleSection({
  title,
  children,
  ...rest
}: {
  title: string;
  children: ReactNode;
} & PassThroughProps) {
  const titleId = useId();
  return (
    <section
      {...passThroughOf(rest)}
      aria-labelledby={titleId}
      className={sectionClasses("reading", true)}
    >
      <h2 id={titleId} className="sr-only">
        {title}
      </h2>
      {children}
    </section>
  );
}

/**
 * S18, S19 (C36): « Proposé car » in the order of the API (RG41), each reason its icon, its words and its precision;
 * the note of vigilance after the last reason (RG42, B Q7); once, « ce n'est pas un score » (CA12). Without a reason
 * (the preview below two, jalons/ruh M §7), no section.
 */
function ReasonsSection({
  view,
  vigilance,
  intro,
}: {
  view: AnonymousProfileView;
  vigilance: OpenedProfile["vigilance"];
  intro: ReactNode;
}) {
  const t = useTranslations("creatorSearch");
  if (view.reasonItems.length === 0) {
    return null;
  }
  return (
    <HiddenTitleSection title={t("reasons.title")} data-reasons="">
      {intro}
      <ReasonList
        items={view.reasonItems.map((reason) => ({
          icon: reasonIconOf(reason),
          title: reason.text,
          // C36 as delivered writes a sentence under each fact: none for a reason E02b §4 gives no precision
          body: reason.detail ?? "",
        }))}
      />
      {view.vigilance === null ? null : (
        <p data-vigilance={vigilance} className={PROFILE_VIGILANCE_CLASSES}>
          <CircleAlertIcon
            aria-hidden="true"
            className={PROFILE_VIGILANCE_ICON_CLASSES}
          />
          <span className="font-semibold">
            {t("reasons.vigilance", { text: view.vigilance })}
          </span>
        </p>
      )}
      <p className={PROFILE_NOT_A_SCORE_CLASSES}>
        <InfoIcon aria-hidden="true" className={PROFILE_LINE_ICON_CLASSES} />
        <span>{t("profile.notAScore")}</span>
      </p>
    </HiddenTitleSection>
  );
}

/**
 * S20, S21: the presentation, whole in the first paint; measured once laid out, cut at four lines with « Lire la
 * suite » only when it overflows them, measured again when the window changes; no height animated (E02b §5, CA13).
 */
function PresentationSection({ bio }: { bio: string | null }) {
  const t = useTranslations("creatorSearch");
  const paragraph = useRef<HTMLParagraphElement>(null);
  const [open, setOpen] = useState(false);
  const [overflows, setOverflows] = useState(false);
  const bioId = useId();
  useLayoutEffect(() => {
    const element = paragraph.current;
    if (element === null || open) {
      return;
    }
    const measure = () =>
      setOverflows(element.scrollHeight > element.clientHeight + 1);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [open, bio]);
  if (bio === null) {
    return null;
  }
  return (
    <HiddenTitleSection title={t("profile.presentation")} data-presentation="">
      <p
        ref={paragraph}
        id={bioId}
        data-field="bio"
        className={cn(PROFILE_BIO_CLASSES, !open && PROFILE_BIO_CLAMP_CLASSES)}
      >
        {bio}
      </p>
      {overflows || open ? (
        <Button
          variant="secondary"
          aria-expanded={open}
          aria-controls={bioId}
          className="self-start"
          data-read-more=""
          onClick={() => setOpen((value) => !value)}
        >
          {open ? t("profile.readLess") : t("profile.readMore")}
        </Button>
      ) : null}
    </HiddenTitleSection>
  );
}

/**
 * S22 to S24: « Réseaux » and its sentence (frozen, RU-30: what a brand sees and when), each listed line as the mockup
 * draws it (jalons/ruh R1, founder 2026-12-11): its logo and its name, the star of the main account (its name read),
 * its badges in two words, their dated words (08 RG4), the help of RG7 or the sentence of RG10 in their tip, its three
 * figures as short bands (D61, RG113). The preview's tab « après » adds the handle and the address as text, the exact
 * figures and their source and date (S17, S18, RG49).
 */
function NetworksSection({
  view,
  note,
  edit,
}: {
  view: AnonymousProfileView;
  note: string;
  edit: ReactNode;
}) {
  const tProfile = useTranslations("creatorProfile");
  if (view.networks.length === 0 && edit === undefined) {
    return null;
  }
  return (
    <Section
      variant="reading"
      title={tProfile("preview.sections.networks")}
      description={note}
      actions={edit}
      data-networks=""
    >
      {view.networks.length === 0 ? null : (
        <ul className={PROFILE_NETWORKS_CLASSES}>
          {view.networks.map((network) => (
            <li
              key={network.code}
              data-network={network.code}
              className={PROFILE_NETWORK_CLASSES}
            >
              <div className={PROFILE_NETWORK_HEAD_CLASSES}>
                <h3 className={PROFILE_NETWORK_NAME_CLASSES}>
                  <NetworkIcon code={network.code} />
                  {network.name}
                </h3>
                {network.primary ? (
                  <span
                    role="img"
                    aria-label={tProfile("networks.primary.label")}
                    data-primary=""
                    className={PROFILE_PRIMARY_CLASSES}
                  >
                    <StarIcon
                      aria-hidden="true"
                      className={PROFILE_PRIMARY_ICON_CLASSES}
                    />
                  </span>
                ) : null}
                {network.badges.map((badge) => (
                  <InfoTip
                    key={badge.level}
                    tip={badge.tip}
                    data-badge={badge.level}
                  >
                    <VerifiedBadge text={badge.text} />
                  </InfoTip>
                ))}
              </div>
              {network.revealed === undefined ||
              network.revealed.identity.length === 0 ? null : (
                <div
                  data-revealed="identity"
                  className={PROFILE_REVEALED_CLASSES}
                >
                  <RevealedMark />
                  <PropertyList items={network.revealed.identity} />
                </div>
              )}
              {network.figures.length === 0 ? null : network.revealed
                  ?.figures === true ? (
                <div
                  data-revealed="figures"
                  className={PROFILE_REVEALED_CLASSES}
                >
                  <RevealedMark />
                  <KeyFigures variant="network" items={network.figures} />
                </div>
              ) : (
                <KeyFigures variant="network" items={network.figures} />
              )}
              {network.revealed === undefined ? null : (
                <p data-figures-source="" className={PROFILE_NOTE_CLASSES}>
                  {network.source}
                </p>
              )}
              {network.revealed?.observedNote == null ? null : (
                <p data-observed="" className={PROFILE_NOTE_CLASSES}>
                  {network.revealed.observedNote}
                </p>
              )}
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
}

/**
 * S25 to S29: the audience of the main line, its network named, bars of the bands served (C37), the gender. The
 * preview's tab « après » draws the exact shares instead, from 0 to the value served, with their source and date (S19).
 */
function AudienceSection({
  view,
  edit,
}: {
  view: AnonymousProfileView;
  edit: ReactNode;
}) {
  const t = useTranslations("creatorSearch");
  const tProfile = useTranslations("creatorProfile");
  const { audience } = view;
  if (audience === null && edit === undefined) {
    return null;
  }
  return (
    <Section
      variant="reading"
      title={tProfile("preview.sections.audience")}
      description={
        audience === null || audience.network === null
          ? undefined
          : [t("profile.audience.network"), audience.network].join(" · ")
      }
      actions={edit}
      data-audience=""
    >
      {audience === null ? null : (
        <div
          data-revealed={
            audience.revealedNote === undefined ? undefined : "shares"
          }
          className={PROFILE_AUDIENCE_GROUPS_CLASSES}
        >
          {audience.revealedNote === undefined ? null : <RevealedMark />}
          {audience.countries.length === 0 &&
          audience.mainCountry === null ? null : (
            <div className={PROFILE_AUDIENCE_GROUP_CLASSES}>
              <h3 className={PROFILE_AUDIENCE_TITLE_CLASSES}>
                {t("profile.audience.countries")}
              </h3>
              {audience.countries.length === 0 ? null : (
                <RangeBar items={audience.countries} data-range="countries" />
              )}
              {audience.mainCountry === null ? null : (
                <p className="text-sm">{audience.mainCountry}</p>
              )}
            </div>
          )}
          {audience.ages.length === 0 ? null : (
            <div className={PROFILE_AUDIENCE_GROUP_CLASSES}>
              <h3 className={PROFILE_AUDIENCE_TITLE_CLASSES}>
                {t("profile.audience.ages")}
              </h3>
              <RangeBar items={audience.ages} data-range="ages" />
            </div>
          )}
          {audience.gender === null ? null : (
            <p className="text-sm text-text-secondary">{audience.gender}</p>
          )}
          {audience.revealedNote === undefined ? null : (
            <p className={PROFILE_NOTE_CLASSES}>{audience.revealedNote}</p>
          )}
        </div>
      )}
    </Section>
  );
}

/**
 * S30 to S34: « Ligne éditoriale et offre », the other topics, the tones and the formats as chips (C38), the terms as
 * rows (C07) with the exclusivity and the counterpart (E02b-Q10); a group not served is not drawn. Never a price.
 */
function OfferSection({
  view,
  edit,
}: {
  view: AnonymousProfileView;
  edit: ReactNode;
}) {
  const t = useTranslations("creatorSearch");
  const { offer } = view;
  if (offer === null && edit === undefined) {
    return null;
  }
  return (
    <Section
      variant="reading"
      title={t("profile.editorial")}
      actions={edit}
      data-offer=""
    >
      {offer === null ? null : (
        <div className={PROFILE_OFFER_GRID_CLASSES}>
          {(
            [
              ["topics", offer.topics],
              ["tone", offer.tones],
              ["formats", offer.formats],
            ] as const
          ).map(([key, items]) =>
            items.length === 0 ? null : (
              <div key={key} className={PROFILE_OFFER_GROUP_CLASSES}>
                <h3 className={PROFILE_AUDIENCE_TITLE_CLASSES}>
                  {t(`profile.${key}`)}
                </h3>
                <ChipList items={items} label={t(`profile.${key}`)} />
              </div>
            ),
          )}
          {offer.conditions.length === 0 ? null : (
            <div className={PROFILE_OFFER_GROUP_CLASSES}>
              <h3 className={PROFILE_AUDIENCE_TITLE_CLASSES}>
                {t("profile.conditions")}
              </h3>
              <PropertyList
                items={offer.conditions.map((row) => ({
                  label: row.label,
                  value: row.value,
                }))}
              />
            </div>
          )}
        </div>
      )}
    </Section>
  );
}
