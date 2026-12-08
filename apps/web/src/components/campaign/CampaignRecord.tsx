"use client";

// The record of a campaign a brand no longer writes (E18.1; docs/mvp/09 RG3, RG8 to RG10, RG72, RG83, RG90, RG102, D48,
// D78; 17 §4.9; jalons/rug, commit 07, modele-po.md E18-Q3, Q6, Q7, Q9, Q10, Q12, modele-archi.md §4, §5, modele-ux.md
// §5, modele-secu.md §1, §4, S-3), in the layout of a reading (C40): the head with its state in words (a sentence, or the
// notice of a review or of a refusal), then the essentials, the brief, what is expected, the rights and conditions,
// whom it aims at, the budget under the layer of what is never published, and the history (C53); beside it the box of
// the follow-up (C39: the days or the state, the commercial INFLUX without a name, the gestures of the cycle), and, under
// 1 024 px, its bar and its « Suivi » at the foot of the page. The cycle is the screen's before RUG: pause, resume,
// close, one call each, the closing confirmed by a box ticked and said final (E18-Q10, Q11); « Reprendre » only for a
// pause of the brand (E18-Q7). What the preview shows and this record does not is read at the preview, one gesture away
// (E18-Q6). Nothing is decided here (the state is the API's) and no amount, rate, net or price is written
// (CLAUDE.md §2, D48, D78); no commercial is named (RU-37), no contact of anyone is shown.
import type { CampaignResponse } from "@influx/contracts/campaign";
import { useTranslations } from "next-intl";
import {
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ComponentType,
  type ReactNode,
} from "react";
import { useAnnouncer } from "@/components/member/ui/Announcer";
import { Button } from "@/components/member/ui/Button";
import { Disclosure } from "@/components/member/ui/Disclosure";
import { FieldMessage } from "@/components/member/ui/FieldMessage";
import { InternalZone } from "@/components/member/ui/InternalZone";
import { KeyFigures } from "@/components/member/ui/KeyFigures";
import { LogoPlate } from "@/components/member/ui/LogoPlate";
import { Notice } from "@/components/member/ui/Notice";
import { PropertyList } from "@/components/member/ui/PropertyList";
import { ReadingLayout } from "@/components/member/ui/ReadingLayout";
import { Section } from "@/components/member/ui/Section";
import { MobileActionBar } from "@/components/member/ui/StickyAside";
import { StatusBadge } from "@/components/member/ui/StatusBadge";
import { Timeline } from "@/components/member/ui/Timeline";
import { buttonClasses } from "@/components/member/ui/button-classes";
import {
  memberChoiceInputClasses,
  memberChoiceRowClasses,
} from "@/components/member/ui/field-classes";
import {
  sectionClasses,
  sectionTitleClasses,
} from "@/components/member/ui/section-classes";
import { cn } from "@/components/ui/class-names";
import { ErrorNotice } from "@/components/ui/ErrorNotice";
import {
  CalendarIcon,
  CircleCheckIcon,
  ClockIcon,
  HandIcon,
  HourglassIcon,
  ImagesIcon,
  TriangleAlertIcon,
} from "@/components/ui/icons";
import { Link } from "@/i18n/navigation";
import type { AppLocale } from "@/i18n/routing";
import {
  CAMPAIGN_PAGE,
  memberPageHref,
  memberPagePath,
  memberStepPath,
} from "@/lib/member-paths";
import {
  RECORD_ALERT_CLASSES,
  RECORD_ASIDE_CLASSES,
  RECORD_ASIDE_FIGURE_CLASSES,
  RECORD_BAR_RESERVE_CLASSES,
  RECORD_BULLETS_CLASSES,
  RECORD_BUTTON_BLOCK_CLASSES,
  RECORD_CAPTION_CLASSES,
  RECORD_FOLLOW_CLASSES,
  RECORD_GESTURE_BODY_CLASSES,
  RECORD_GESTURE_TEXT_CLASSES,
  RECORD_GESTURES_CLASSES,
  RECORD_HEAD_CLASSES,
  RECORD_LABEL_CLASSES,
  RECORD_NOTICE_BODY_CLASSES,
  RECORD_PAGE_CLASSES,
  RECORD_SENTENCE_CLASSES,
  RECORD_STATE_LINE_CLASSES,
  RECORD_TITLE_CLASSES,
  RECORD_WHO_CLASSES,
} from "./campaign-classes";
import { campaignOptionsOf, bandOptionsOf } from "./campaign-options";
import {
  campaignHistoryOf,
  campaignRecordSectionsOf,
  civilDateText,
  historyGroupsOf,
  instantDateText,
  instantTimeText,
  recordAsideOf,
  recordBarOf,
  recordFixOf,
  recordGesturesOf,
  recordMetaOf,
  recordSentenceOf,
  type RecordAside,
  type RecordEssential,
} from "./campaign-record-view";
import {
  civilDayOf,
  STATUS_TONES,
  type LifecycleAction,
} from "./campaign-view";
import {
  useCampaignPassage,
  type CampaignPassage,
} from "./use-campaign-passage";
type Translate = ReturnType<typeof useTranslations<"campaign">>;

const ESSENTIAL_ICONS: Readonly<
  Record<
    RecordEssential["id"],
    ComponentType<{ className?: string; "aria-hidden"?: "true" }>
  >
> = {
  applications: ClockIcon,
  publication: CalendarIcon,
  work: ImagesIcon,
  counterpart: HandIcon,
};

const STATE_ICONS = {
  published: CircleCheckIcon,
  paused: ClockIcon,
  pending_review: HourglassIcon,
  rejected: TriangleAlertIcon,
} as const;

const ASIDE_LABEL_KEY = "brandRecord.follow.title";

export function CampaignRecord({
  campaign,
  locale,
  back,
  onChanged,
  onStale,
}: {
  campaign: CampaignResponse;
  locale: AppLocale;
  back: ReactNode;
  /** The campaign a passage answered: the new state of the screen. */
  onChanged: (campaign: CampaignResponse) => void;
  /** A passage the state no longer allows: the screen reads the campaign again. */
  onStale: () => Promise<void>;
}) {
  const t = useTranslations("campaign");
  const tBrand = useTranslations("brandProfile");
  const formatLabel = (code: string): string => {
    const key = `reference.format.${code}` as Parameters<typeof tBrand>[0];
    return tBrand.has(key) ? tBrand(key) : code;
  };
  const announce = useAnnouncer();
  const passage = useCampaignPassage({ campaign, onChanged, onStale });
  const today = civilDayOf(new Date());
  const essentialsId = useId();

  const options = useMemo(
    () => campaignOptionsOf(t, tBrand, locale, campaign.references),
    [t, tBrand, locale, campaign.references],
  );
  const sections = campaignRecordSectionsOf({
    t,
    locale,
    campaign,
    options,
    bands: bandOptionsOf(t, campaign.references, campaign.currency),
    formatLabel,
    today,
  });
  const meta = recordMetaOf(campaign);
  const sentence = recordSentenceOf(campaign);
  const gestures = recordGesturesOf(campaign);
  const fix = recordFixOf(campaign);
  const aside = recordAsideOf(campaign, today);
  const bar = recordBarOf(campaign, today);
  const history = historyGroupsOf(campaignHistoryOf(campaign), locale);

  // The gesture asked of the cycle is told once, at the head: its words are announced and take the focus, the button
  // that was pressed being gone once the state changed (17 §2.2, E18.1-CA14).
  const outcomeRef = useRef<HTMLDivElement>(null);
  const told = passage.outcome.kind;
  useEffect(() => {
    if (told !== "none") {
      outcomeRef.current?.focus();
    }
  }, [told, passage.outcome]);
  useEffect(() => {
    if (passage.outcome.kind === "done") {
      announce(t(`lifecycle.done.${passage.outcome.action}`));
    }
  }, [passage.outcome, announce, t]);

  const previewHref = memberPagePath(
    "advertiserCampaignPreview",
    locale,
    campaign.id,
  );
  const fixHref =
    fix === null
      ? null
      : memberStepPath(CAMPAIGN_PAGE, locale, fix.to, campaign.id);
  const title =
    campaign.title === null || campaign.title.trim() === ""
      ? t("wizard.untitled")
      : campaign.title;
  const StateIcon =
    campaign.status in STATE_ICONS
      ? STATE_ICONS[campaign.status as keyof typeof STATE_ICONS]
      : undefined;

  const metaText =
    meta === null
      ? null
      : meta.kind === "sentOn"
        ? t("brandRecord.sentOn", {
            date: instantDateText(meta.at, locale),
            time: instantTimeText(meta.at, locale),
          })
        : t(`brandRecord.${meta.kind}`, {
            date: instantDateText(meta.at, locale),
          });

  const previewButton = (
    <Link
      href={previewHref}
      className={cn(buttonClasses("secondary"), RECORD_BUTTON_BLOCK_CLASSES)}
      data-record-preview-link=""
    >
      {t("preview.link")}
    </Link>
  );
  const commercial = (
    <div className={RECORD_WHO_CLASSES} data-record-commercial="">
      <LogoPlate name="INFLUX" size={40} shape="round" aria-hidden="true" />
      <p className="font-display text-md font-bold">
        {t("brandRecord.follow.who")}
      </p>
    </div>
  );

  const main = (
    <>
      <section
        aria-labelledby={essentialsId}
        className={sectionClasses("reading", false)}
        data-record-section="essentials"
      >
        <h2 id={essentialsId} className="sr-only">
          {t("record.essentials")}
        </h2>
        <KeyFigures
          variant="essentials"
          items={sections.essentials.map((cell) => ({
            label: cell.label,
            value: cell.value,
            sub: cell.sub,
            icon: ESSENTIAL_ICONS[cell.id],
          }))}
          data-record-essentials=""
        />
      </section>
      {sections.brief === null ? null : (
        <Section
          variant="reading"
          title={t("record.brief.title")}
          data-record-section="brief"
        >
          <BriefText text={sections.brief} />
        </Section>
      )}
      {sections.expected.keyMessages.length === 0 &&
      sections.expected.restrictions.length === 0 ? null : (
        <Section
          variant="reading"
          title={t("record.expected.title")}
          data-record-section="expected"
        >
          <Bullets
            label={t("fields.keyMessages.label")}
            items={sections.expected.keyMessages}
          />
          <Bullets
            label={t("fields.restrictions.label")}
            items={sections.expected.restrictions}
          />
        </Section>
      )}
      {sections.conditions.length === 0 ? null : (
        <Section
          variant="reading"
          title={t("record.conditions.title")}
          data-record-section="conditions"
        >
          <PropertyList
            size="md"
            labelWidth="reading"
            className="max-sm:grid-cols-1"
            items={sections.conditions.map(({ label, value }) => ({
              label,
              value,
            }))}
          />
        </Section>
      )}
      {sections.who.length === 0 ? null : (
        <Section
          variant="reading"
          title={t("form.steps.3.title")}
          data-record-section="who"
        >
          <PropertyList
            size="md"
            labelWidth="reading"
            className="max-sm:grid-cols-1"
            items={sections.who.map(({ label, value }) => ({ label, value }))}
          />
        </Section>
      )}
      {sections.internal.length === 0 ? null : (
        <Section
          variant="reading"
          title={t("form.steps.4.title")}
          data-record-section="budget"
        >
          <InternalZone title={t("layer.internal")} data-record-internal="">
            <p className="text-sm text-text-secondary">
              {t("form.internalNotice")}
            </p>
            <PropertyList
              size="md"
              labelWidth="reading"
              className="max-sm:grid-cols-1"
              items={sections.internal.map(({ label, value }) => ({
                label,
                value,
              }))}
            />
            {sections.internalBand ? (
              <p className="text-sm text-text-secondary">
                {t("budget.bandBrand")}
              </p>
            ) : null}
          </InternalZone>
        </Section>
      )}
      <Section
        variant="reading"
        title={t("brandRecord.history.title")}
        data-record-section="history"
      >
        <Timeline
          groups={history.map((group) => ({
            day: group.day,
            items: group.items.map((line) => ({
              time: line.time,
              at: line.at,
              text: t(`brandRecord.history.${line.kind}`),
            })),
          }))}
        />
      </Section>
    </>
  );

  const asideBody = (
    <div className={RECORD_ASIDE_CLASSES} data-record-aside="">
      <AsideFigure t={t} campaign={campaign} aside={aside} locale={locale} />
      {commercial}
      {campaign.status === "published" || campaign.status === "paused" ? (
        <p className="text-sm" data-record-negotiate="">
          {t("brandRecord.follow.text")}
        </p>
      ) : null}
      {campaign.status === "rejected" ? null : previewButton}
      {campaign.status === "published" || campaign.status === "paused" ? (
        <Link
          href={memberPageHref("advertiserCreators", locale)}
          className={cn(
            buttonClasses("secondary"),
            RECORD_BUTTON_BLOCK_CLASSES,
          )}
        >
          {t("brandRecord.search")}
        </Link>
      ) : null}
      <Gestures campaign={campaign} passage={passage} short={false} />
    </div>
  );

  return (
    <div
      className={cn(
        RECORD_PAGE_CLASSES,
        bar === null ? undefined : RECORD_BAR_RESERVE_CLASSES,
      )}
      data-campaign-record-brand={campaign.status}
    >
      <div>{back}</div>
      <header className={RECORD_HEAD_CLASSES}>
        <h1 tabIndex={-1} className={RECORD_TITLE_CLASSES}>
          {title}
        </h1>
        <p className={RECORD_STATE_LINE_CLASSES}>
          <StatusBadge tone={STATUS_TONES[campaign.status]} icon={StateIcon}>
            {t(`status.label.${campaign.status}`)}
          </StatusBadge>
          {metaText === null ? null : (
            <span data-record-meta="">{metaText}</span>
          )}
        </p>
        {sentence === null ? null : (
          <p
            className={RECORD_SENTENCE_CLASSES}
            data-record-sentence={sentence}
          >
            {t(`lifecycle.${sentence}`)}
          </p>
        )}
        {campaign.status === "pending_review" ? (
          <Notice tone="info" announce={false} data-record-notice="pending">
            {t("brandRecord.pending")}
          </Notice>
        ) : null}
        {campaign.status === "rejected" ? (
          <Notice tone="warning" announce={false} data-record-notice="rejected">
            <div className={RECORD_NOTICE_BODY_CLASSES}>
              {campaign.refusal === null ? (
                <p>{t("status.rejectedNoReason")}</p>
              ) : (
                <>
                  <p>
                    <b>{t("brandRecord.rejectedLead")}</b>{" "}
                    <span data-record-reason="">
                      {t(`rejection.${campaign.refusal.reasonCode}`)}
                    </span>
                  </p>
                  {campaign.refusal.memberMessage === null ? null : (
                    <p>{campaign.refusal.memberMessage}</p>
                  )}
                  {fix === null ? (
                    <p>{t(`refusal.${campaign.refusal.followUp}`)}</p>
                  ) : null}
                </>
              )}
              {fixHref === null ? null : (
                <Link
                  href={fixHref}
                  className={buttonClasses("primary")}
                  data-record-fix=""
                >
                  {t("brandRecord.fix")}
                </Link>
              )}
            </div>
          </Notice>
        ) : null}
        {passage.outcome.kind === "none" ? null : (
          <div
            ref={outcomeRef}
            tabIndex={-1}
            data-record-outcome={passage.outcome.kind}
          >
            {passage.outcome.kind === "done" ? (
              <Notice tone="success" announce={false}>
                <p>{t(`lifecycle.done.${passage.outcome.action}`)}</p>
              </Notice>
            ) : (
              <ErrorNotice>
                <p>{t(`lifecycle.failed.${passage.outcome.key}`)}</p>
              </ErrorNotice>
            )}
          </div>
        )}
      </header>
      <ReadingLayout
        main={main}
        aside={asideBody}
        asideLabel={t(ASIDE_LABEL_KEY)}
      />
      {bar === null ? null : (
        <MobileActionBar
          label={t(ASIDE_LABEL_KEY)}
          text={
            <span className="font-display font-bold">
              {bar.kind === "manage" && bar.days.kind === "left"
                ? t("brandRecord.bar.days", { days: bar.days.days })
                : t(`status.label.${campaign.status}`)}
            </span>
          }
          action={
            bar.kind === "fix" && fixHref !== null ? (
              <Link
                href={fixHref}
                className={buttonClasses("primary", "bar")}
                data-record-bar-action="fix"
              >
                {t("brandRecord.fixShort")}
              </Link>
            ) : (
              <a
                href="#record-follow"
                className={buttonClasses("secondary", "bar")}
                data-record-bar-action={bar.kind}
              >
                {bar.kind === "resume"
                  ? t("lifecycle.resume")
                  : t("brandRecord.bar.manage")}
              </a>
            )
          }
        />
      )}
      {campaign.status === "rejected" ? null : (
        <section
          id="record-follow"
          aria-labelledby="record-follow-title"
          className={RECORD_FOLLOW_CLASSES}
          data-record-follow=""
        >
          <h2
            id="record-follow-title"
            className={sectionTitleClasses("account")}
          >
            {t("brandRecord.follow.title")}
          </h2>
          {commercial}
          {previewButton}
          {gestures.pause || gestures.resume || gestures.close ? (
            <Gestures campaign={campaign} passage={passage} short />
          ) : null}
        </section>
      )}
    </div>
  );
}

/** The big line of the box and what stands under it (E18.1-S22): the days left in the alert tone under 3 days. */
function AsideFigure({
  t,
  campaign,
  aside,
  locale,
}: {
  t: Translate;
  campaign: CampaignResponse;
  aside: RecordAside;
  locale: AppLocale;
}) {
  const big =
    aside.big.kind === "days"
      ? t("record.daysLeft", { days: aside.big.days })
      : t(`status.label.${campaign.status}`);
  const caption = aside.caption;
  const text =
    caption === null
      ? null
      : caption.kind === "until"
        ? t("brandRecord.aside.caption", {
            date: civilDateText(caption.on, locale),
          })
        : caption.kind === "over"
          ? t("record.closedSince", { date: civilDateText(caption.on, locale) })
          : caption.kind === "since"
            ? t("brandRecord.aside.since", {
                date: instantDateText(caption.at, locale),
              })
            : caption.kind === "review"
              ? t("brandRecord.aside.review")
              : t("brandRecord.aside.toCorrect");
  return (
    <div className="flex flex-col gap-1">
      <p
        className={cn(
          RECORD_ASIDE_FIGURE_CLASSES,
          aside.big.kind === "days" && aside.big.urgent
            ? RECORD_ALERT_CLASSES
            : undefined,
        )}
        data-record-aside-figure=""
      >
        {big}
      </p>
      {text === null ? null : <p className={RECORD_CAPTION_CLASSES}>{text}</p>}
    </div>
  );
}

/** A label over a list of lines as bullets; nothing when there is none (E18.1-CA09). */
function Bullets({
  label,
  items,
}: {
  label: string;
  items: readonly string[];
}) {
  if (items.length === 0) {
    return null;
  }
  return (
    <div className="flex flex-col gap-2">
      <p className={RECORD_LABEL_CLASSES}>{label}</p>
      <ul className={RECORD_BULLETS_CLASSES}>
        {items.map((item, index) => (
          <li key={`${index}:${item}`} className="wrap-anywhere">
            {item}
          </li>
        ))}
      </ul>
    </div>
  );
}

/**
 * The brief, whole in the first paint; measured once laid out, it is cut at five lines and offers « Lire la suite »
 * only when it overflows them, measured again when the window changes (E18.1-S15, CA08, RUB U-11).
 */
function BriefText({ text }: { text: string }) {
  const t = useTranslations("campaign");
  const paragraph = useRef<HTMLParagraphElement>(null);
  const [open, setOpen] = useState(false);
  const [overflows, setOverflows] = useState(false);
  const id = useId();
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
  }, [open, text]);
  return (
    <>
      <p
        ref={paragraph}
        id={id}
        className={cn("whitespace-pre-line text-md", !open && "line-clamp-5")}
        data-record-brief=""
      >
        {text}
      </p>
      {overflows || open ? (
        <Button
          variant="text"
          aria-expanded={open}
          aria-controls={id}
          className="self-start"
          onClick={() => setOpen((value) => !value)}
        >
          {open ? t("record.brief.less") : t("record.brief.more")}
        </Button>
      ) : null}
    </>
  );
}

const BUSY_KEYS = {
  pause: "pausing",
  resume: "resuming",
  close: "closing",
} as const satisfies Record<LifecycleAction, string>;

/**
 * The gestures of the cycle, folded: each says what it does before it does it, in the box (`short` false) or in the
 * « Suivi » of a phone (shorter words). A pause that is not the brand's says its sentence in the place of « Reprendre ».
 * The closing is final and says so (the same words at every width), asks its box ticked, and tells what is missing
 * under the box, the focus going to it (E18-Q10, Q11); « Annuler » folds it back and gives the focus to its summary.
 */
function Gestures({
  campaign,
  passage,
  short,
}: {
  campaign: CampaignResponse;
  passage: CampaignPassage;
  short: boolean;
}) {
  const t = useTranslations("campaign");
  const gestures = recordGesturesOf(campaign);
  const closeId = useId();
  const checkId = useId();
  const messageId = useId();
  const check = useRef<HTMLInputElement>(null);
  const [confirmed, setConfirmed] = useState(false);
  const [missing, setMissing] = useState(false);
  const busy = passage.busy !== null;

  function closeFold() {
    const details = document.getElementById(closeId);
    if (details instanceof HTMLDetailsElement) {
      details.open = false;
      setConfirmed(false);
      setMissing(false);
      // the summary that opened the question is back: the focus goes with it
      requestAnimationFrame(() => details.querySelector("summary")?.focus());
    }
  }

  function confirmClosing() {
    if (busy) {
      return;
    }
    if (!confirmed) {
      setMissing(true);
      check.current?.focus();
      return;
    }
    void passage.pass("close");
  }

  const button = (action: "pause" | "resume", label: string) => (
    <Button
      variant="secondary"
      aria-disabled={busy || undefined}
      onClick={() => void passage.pass(action)}
      data-record-gesture={action}
    >
      {passage.busy === action ? t(`lifecycle.${BUSY_KEYS[action]}`) : label}
    </Button>
  );

  return (
    <div
      className="flex flex-col gap-3"
      data-record-gestures={short ? "follow" : "aside"}
    >
      {gestures.heldPause ? (
        <p className="text-sm text-text-secondary" data-record-held="">
          {t("status.paused")}
        </p>
      ) : null}
      {gestures.pause || gestures.resume || gestures.close ? (
        <div className={RECORD_GESTURES_CLASSES}>
          {gestures.pause ? (
            <Disclosure variant="rare" summary={t("lifecycle.pause")}>
              <div className={RECORD_GESTURE_BODY_CLASSES}>
                <p className={RECORD_GESTURE_TEXT_CLASSES}>
                  {short
                    ? t("brandRecord.pauseTextShort")
                    : t("brandRecord.pauseText")}
                </p>
                {button("pause", t("lifecycle.pause"))}
              </div>
            </Disclosure>
          ) : null}
          {gestures.resume ? (
            <Disclosure variant="rare" summary={t("lifecycle.resume")}>
              <div className={RECORD_GESTURE_BODY_CLASSES}>
                {short ? null : (
                  <p className={RECORD_GESTURE_TEXT_CLASSES}>
                    {t("brandRecord.resumeText")}
                  </p>
                )}
                {button("resume", t("brandRecord.resumeButton"))}
              </div>
            </Disclosure>
          ) : null}
          {gestures.close ? (
            <Disclosure
              variant="rare"
              id={closeId}
              summary={t("lifecycle.close")}
            >
              <div className={RECORD_GESTURE_BODY_CLASSES}>
                <Notice tone="warning" announce={false}>
                  <p>{t("lifecycle.closeWarning")}</p>
                </Notice>
                <div className="flex flex-col gap-1">
                  <label className={memberChoiceRowClasses()} htmlFor={checkId}>
                    <input
                      ref={check}
                      id={checkId}
                      type="checkbox"
                      checked={confirmed}
                      aria-invalid={missing && !confirmed ? true : undefined}
                      aria-describedby={
                        missing && !confirmed ? messageId : undefined
                      }
                      onChange={(event) => {
                        setConfirmed(event.target.checked);
                        if (event.target.checked) {
                          setMissing(false);
                        }
                      }}
                      className={memberChoiceInputClasses()}
                    />
                    <span>{t("brandRecord.closeCheck")}</span>
                  </label>
                  {missing && !confirmed ? (
                    <FieldMessage kind="error" id={messageId}>
                      {t("brandRecord.closeCheckRequired")}
                    </FieldMessage>
                  ) : null}
                </div>
                <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:items-center">
                  <Button
                    variant="danger"
                    aria-disabled={busy || undefined}
                    onClick={confirmClosing}
                    data-record-gesture="close"
                  >
                    {passage.busy === "close"
                      ? t("lifecycle.closing")
                      : t("lifecycle.closeConfirm")}
                  </Button>
                  <Button variant="text" onClick={closeFold}>
                    {t("lifecycle.cancel")}
                  </Button>
                </div>
              </div>
            </Disclosure>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
