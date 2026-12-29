"use client";

// The five blocks of the decision screen of an introduction (docs/mvp/11 RG32, RG33; 13 RG32; 17b §2.5, §3.1, I10;
// archives/jalons/l4c/modele.md §2, §3; l4c-fiche invariants 8, 10; L4C-05), in the order of RG32: ① the introduction, ② the
// brand, ③ the creator (the identified view: real name, exact figures), ④ what the members wrote, ⑤ the alerts
// (the decision is the column of the frame, beside it). Each block is a `section` named by its heading. From
// 1 024 to 1 280 px the two parties fold into an accordion (a button that says what it does, `aria-expanded`), so
// that the whole file and the alerts stay in reach. The texts of the members are text nodes in a frame of their
// own, `dir="auto"`, every line break kept, long words broken, NEVER cut and never read as HTML nor modified (the
// bidirectional controls are kept, the frame being `dir="auto"`: the text is served raw). No amount, no tariff, no
// range, no contact detail anywhere (D46, D48, D78). It only draws: the words are `introduction-review-view.ts`.
import { useId, useState, type ReactNode } from "react";
import { messages } from "@/messages/fr";
import { cn, HELP_CLASSES } from "./auth-classes";
import {
  alertLines,
  badgeLines,
  brandBadges,
  brandLines,
  creatorHandleWords,
  creatorLines,
  creatorNetworkLine,
  foldedPartiesOf,
  historyLines,
  situationLines,
  writtenOf,
  type HistoryLine,
  type IntroductionReviewView,
  type Line,
} from "./introduction-review-view";
import type {
  IntroductionBrand,
  IntroductionCase,
} from "@influx/contracts/backoffice-introductions";
import { SMALL_SECONDARY_CLASSES } from "./bo-classes";
import { phoneBrandLines, phoneCreatorLines } from "./phone-view";
import { ChipList } from "./ui/ChipList";
import { ChevronDownIcon, InfoIcon, TriangleAlertIcon } from "./ui/icons";
import { IdentifiedView } from "./ui/IdentifiedView";
import { PropertyList } from "./ui/PropertyList";
import { Section } from "./ui/Section";

const t = messages.introductionReview;

/** A text a member wrote, in a frame of its own: nothing is cut, nothing is read as markup (invariant 10). */
const RAW_TEXT_CLASSES = cn(
  "rounded-md border-(length:--border-width-thin) border-border-default bg-surface-page p-3",
  "text-sm break-words whitespace-pre-wrap text-text-primary",
);

const ICON_CLASSES = "mt-0.5 size-(--size-icon-sm) shrink-0";

// --- The accordion of the two parties -------------------------------------------------------------------------

/**
 * A block that folds under 1 280 px (`xl`, the variant of the workstation, 17b §3.1): folded or open at first as the
 * view says (`foldedPartiesOf`, by origin); from 1 280 px everything is open whatever the state; the toggle
 * exists only where it folds, and the folding is drawn by the stylesheet alone (no width is read in JavaScript, G-10).
 */
function FoldingSection({
  title,
  block,
  initiallyFolded,
  children,
}: {
  title: string;
  block: string;
  initiallyFolded: boolean;
  children: ReactNode;
}) {
  const [folded, setFolded] = useState(initiallyFolded);
  const bodyId = useId();
  return (
    <Section
      variant="bo"
      title={title}
      data-review-block={block}
      actions={
        <button
          type="button"
          aria-expanded={!folded}
          aria-controls={bodyId}
          data-fold-toggle=""
          onClick={() => setFolded(!folded)}
          className={cn(SMALL_SECONDARY_CLASSES, "xl:hidden")}
        >
          {folded ? t.accordion.open : t.accordion.close}
          <span className="sr-only"> {title}</span>
          <ChevronDownIcon
            aria-hidden="true"
            className={cn(
              "ml-1 size-(--size-icon-sm) shrink-0",
              folded ? null : "rotate-180",
            )}
          />
        </button>
      }
    >
      <div
        id={bodyId}
        data-fold-body=""
        className={cn("flex flex-col gap-4", folded ? "max-xl:hidden" : null)}
      >
        {children}
      </div>
    </Section>
  );
}

// --- Small parts ---------------------------------------------------------------------------------------------

function Properties({ lines }: { lines: readonly Line[] }) {
  return (
    <PropertyList
      items={lines.map((line) => ({
        label: line.label,
        value: line.value,
        empty: line.empty,
      }))}
    />
  );
}

function CountLines({
  title,
  lines,
}: {
  title: string;
  lines: readonly HistoryLine[];
}) {
  if (lines.length === 0) {
    return null;
  }
  return (
    <>
      <p className="text-sm font-bold text-text-primary">{title}</p>
      <PropertyList items={[...lines]} />
    </>
  );
}

/** The history of a party since its account opened, in counts and typed reasons (never a sector, RG84). */
function History({ history }: { history: IntroductionBrand["history"] }) {
  const lines = historyLines(history);
  return (
    <Section variant="bo" as="h3" title={t.history.title} divider={false}>
      <PropertyList items={lines.counts} />
      <CountLines title={t.history.rejectedBy} lines={lines.rejected} />
      <CountLines title={t.history.declinedBy} lines={lines.declined} />
      <p className={HELP_CLASSES}>{t.history.since}</p>
    </Section>
  );
}

function BadgeList({ badges }: { badges: readonly string[] }) {
  return (
    <div data-party-badges="" className="flex flex-col gap-2">
      <p className="text-sm font-bold text-text-primary">{t.creator.badges}</p>
      {badges.length === 0 ? (
        <p className="text-sm text-text-primary">{t.creator.noBadge}</p>
      ) : (
        <ChipList items={[...badges]} label={t.creator.badges} />
      )}
    </div>
  );
}

// --- ① The introduction --------------------------------------------------------------------------------------

export function SituationSection({ view }: { view: IntroductionReviewView }) {
  return (
    <Section
      variant="bo"
      title={t.sections.situation}
      data-review-block="situation"
    >
      <Properties lines={situationLines(view)} />
    </Section>
  );
}

// --- ② The brand ----------------------------------------------------------------------------------------------

export function BrandSection({
  file,
  phone = false,
}: {
  file: IntroductionCase;
  /** On a phone (D58): the trading name and the history, no contact; the identity is read at the workstation. */
  phone?: boolean;
}) {
  const { advertiser } = file;
  return (
    <FoldingSection
      title={t.sections.brand}
      block="brand"
      initiallyFolded={foldedPartiesOf(file.origin).brand}
    >
      <Properties
        lines={phone ? phoneBrandLines(advertiser) : brandLines(advertiser)}
      />
      {phone ? (
        <p className={HELP_CLASSES}>{messages.phone.parties.brandBlock}</p>
      ) : null}
      <BadgeList badges={brandBadges(advertiser)} />
      <History history={advertiser.history} />
    </FoldingSection>
  );
}

// --- ③ The creator, identified --------------------------------------------------------------------------------

export function CreatorSection({
  file,
  phone = false,
}: {
  file: IntroductionCase;
  /** On a phone (D58): the alias, the badges and the history; no real name, pseudonym, link nor exact figure. */
  phone?: boolean;
}) {
  const { creator } = file;
  return (
    <FoldingSection
      title={t.sections.creator}
      block="creator"
      initiallyFolded={foldedPartiesOf(file.origin).creator}
    >
      {phone ? (
        <>
          <Properties lines={phoneCreatorLines(creator)} />
          <BadgeList badges={badgeLines(creator.badges, creator.networks)} />
          <p className={HELP_CLASSES}>{messages.phone.parties.creatorBlock}</p>
        </>
      ) : (
        <IdentifiedView
          variant="block"
          label={t.creator.identifiedLabel}
          hat={t.creator.hat}
          lead={t.creator.lead}
        >
          <Properties lines={creatorLines(creator)} />
          <BadgeList badges={badgeLines(creator.badges, creator.networks)} />
          <p className="text-sm font-bold text-text-primary">
            {t.creator.networks}
          </p>
          {creator.networks.length === 0 ? (
            <p className="text-sm text-text-primary">{t.creator.noNetwork}</p>
          ) : (
            <ul
              data-creator-networks=""
              className="flex flex-col gap-2 text-sm"
            >
              {creator.networks.map((network) => {
                const handle = creatorHandleWords(network);
                return (
                  <li key={network.id} className="text-text-primary">
                    {handle === null ? null : (
                      <span className="font-bold">
                        {t.creator.handlePrefix(handle)}
                      </span>
                    )}
                    {creatorNetworkLine(network)}
                  </li>
                );
              })}
            </ul>
          )}
        </IdentifiedView>
      )}
      <History history={creator.history} />
    </FoldingSection>
  );
}

// --- ④ What the members wrote ---------------------------------------------------------------------------------

function SubmissionBlock({
  submission,
}: {
  submission: IntroductionCase["submissions"][number];
}) {
  const headingId = useId();
  const written = writtenOf(submission);
  return (
    <article
      aria-labelledby={headingId}
      data-submission={submission.side}
      className="flex flex-col gap-2"
    >
      <h3
        id={headingId}
        className="font-display text-sm font-bold text-text-primary"
      >
        {written.heading}
        {written.attempt === null ? null : ` · ${written.attempt}`}
      </h3>
      <p className={HELP_CLASSES}>{t.written.pitch}</p>
      <p dir="auto" data-written-text="pitch" className={RAW_TEXT_CLASSES}>
        {written.pitch}
      </p>
      {written.concept === null ? null : (
        <>
          <p className={HELP_CLASSES}>{t.written.concept}</p>
          <p
            dir="auto"
            data-written-text="concept"
            className={RAW_TEXT_CLASSES}
          >
            {written.concept}
          </p>
        </>
      )}
      <p className={HELP_CLASSES}>{t.written.formats}</p>
      {written.formats.length === 0 ? (
        <p className="text-sm text-text-primary">{t.written.noFormat}</p>
      ) : (
        <ChipList items={written.formats} label={t.written.formats} />
      )}
      {written.facts.length === 0 ? null : (
        <PropertyList items={written.facts} />
      )}
    </article>
  );
}

export function WrittenSection({ file }: { file: IntroductionCase }) {
  return (
    <Section
      variant="bo"
      title={t.sections.written}
      data-review-block="written"
    >
      {file.submissions.length === 0 ? (
        <p className="text-sm text-text-primary">{t.written.none}</p>
      ) : (
        file.submissions.map((submission) => (
          <SubmissionBlock key={submission.id} submission={submission} />
        ))
      )}
      <p className={HELP_CLASSES}>{t.written.help}</p>
    </Section>
  );
}

// --- ⑤ The alerts ---------------------------------------------------------------------------------------------

export function AlertsSection({ view }: { view: IntroductionReviewView }) {
  const { case: file } = view;
  if (file === null) {
    return null;
  }
  const lines = alertLines(file, view.asOf);
  return (
    <Section variant="bo" title={t.sections.alerts} data-review-block="alerts">
      <p className={HELP_CLASSES}>{t.alerts.intro}</p>
      {lines.length === 0 ? (
        <p
          data-introduction-alerts-none=""
          className="text-sm text-text-primary"
        >
          {t.alerts.none}
        </p>
      ) : (
        <ul data-introduction-alerts="" className="flex flex-col gap-2">
          {lines.map((line) => (
            <li
              key={line.key}
              data-alert={line.code}
              className="flex items-start gap-2 text-sm text-text-primary"
            >
              {line.code === "both_sought" ? (
                <InfoIcon
                  aria-hidden="true"
                  className={cn(ICON_CLASSES, "text-feedback-info-icon")}
                />
              ) : (
                <TriangleAlertIcon
                  aria-hidden="true"
                  className={cn(ICON_CLASSES, "text-feedback-warning-icon")}
                />
              )}
              <span>{line.text}</span>
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
}
