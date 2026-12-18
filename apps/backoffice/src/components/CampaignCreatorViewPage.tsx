"use client";

// « Voir ce que voit un créateur », opened from the record of a campaign in a tab of its own (E17-Q03;
// proto-bo-campagne.html, the link of the head; jalons/ruk/modele-archi.md §3, modele-secu.md S4). The band says what
// it is; then the campaign in the order of the reading of a creator: the head and its brand, the notices, the photos
// (those the record has opened, the others a neutral frame « Image non chargée »), the essentials, the campaign, the
// brief, what is expected, the rights and conditions, whom it aims at, the brand. Nothing is called: the values come
// from the record (use-campaign-preview.ts), and without it the page says so, with no way back to the record (a
// logged read). The lines are campaign-creator-page-view.ts.
import { useId, useState } from "react";
import { messages } from "@/messages/fr";
import { RECORD_FRAME_CLASSES } from "./bo-classes";
import {
  creatorCampaignViewOf,
  type CreatorCampaignView,
  type CreatorRow,
} from "./campaign-creator-page-view";
import { usePageCrumb } from "./Shell";
import { Button } from "./ui/Button";
import { ChipList } from "./ui/ChipList";
import { EmptyState } from "./ui/EmptyState";
import { CARD_TITLE } from "./ui/heading-classes";
import { BadgeCheckIcon, EyeOffIcon, ImageOffIcon } from "./ui/icons";
import { LogoPlate } from "./ui/LogoPlate";
import { Notice } from "./ui/Notice";
import { PreviewFrame } from "./ui/PreviewFrame";
import { PropertyList } from "./ui/PropertyList";
import { Section } from "./ui/Section";
import { Skeleton } from "./ui/Skeleton";
import { StatusBadge } from "./ui/StatusBadge";
import { useCampaignView } from "./use-campaign-preview";

const t = messages.campaignRecord.creatorPage;
const p = messages.accountRecord.preview;

const TITLE_CLASSES =
  "font-display text-title-page font-extrabold tracking-heading text-text-primary";
const TEXT_CLASSES = "whitespace-pre-line break-words text-text-primary";
const PHOTOS_CLASSES =
  "grid grid-cols-[repeat(auto-fill,minmax(var(--size-bo-thumb-min),1fr))] gap-2";
const PHOTO_FRAME_CLASSES =
  "relative flex aspect-4/3 flex-col items-center justify-center gap-1 overflow-hidden rounded-card bg-surface-raised p-2 text-center text-xs text-text-tertiary";
const PHOTO_CLASSES = "absolute inset-0 size-full object-cover";

/** The civil day of the reader (`YYYY-MM-DD`), for the days left. */
function civilToday(): string {
  const now = new Date();
  const two = (value: number) => String(value).padStart(2, "0");
  return `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`;
}

export function CampaignCreatorViewPage({
  campaignId,
}: {
  campaignId: string;
}) {
  usePageCrumb(t.crumb);
  const { state, retry } = useCampaignView(campaignId);
  const [today] = useState(civilToday);
  if (state.kind === "ready") {
    const { campaign, brand } = state.answer;
    return (
      <div className={RECORD_FRAME_CLASSES} data-campaign-view="ready">
        <PreviewFrame
          variant="strip"
          label={
            <>
              <b className="font-bold">{t.bannerTitle}</b> {t.banner}
            </>
          }
        >
          <CampaignBody
            view={creatorCampaignViewOf(campaign, brand, today)}
            photos={campaign.photos}
            pictures={state.pictures}
            logo={state.logoUrl}
          />
        </PreviewFrame>
      </div>
    );
  }
  return (
    <div className={RECORD_FRAME_CLASSES} data-campaign-view={state.kind}>
      <h1 tabIndex={-1} className="sr-only">
        {t.crumb}
      </h1>
      {state.kind === "waiting" ? (
        <Skeleton shape="card" label={p.loading} />
      ) : (
        <EmptyState
          kind="closed"
          icon={EyeOffIcon}
          title={p.unavailableTitle}
          body={p.unavailable}
          live
          action={
            <Button variant="secondary" onClick={retry}>
              {p.retry}
            </Button>
          }
        />
      )}
    </div>
  );
}

function Rows({ rows }: { rows: readonly CreatorRow[] }) {
  return (
    <PropertyList
      size="md"
      labelWidth="reading"
      className="max-sm:grid-cols-1"
      items={rows.map((line) => ({
        label: line.label,
        value: line.paragraph ? (
          <span className="whitespace-pre-line">{line.value}</span>
        ) : (
          line.value
        ),
      }))}
    />
  );
}

function CampaignBody({
  view,
  photos,
  pictures,
  logo,
}: {
  view: CreatorCampaignView;
  photos: readonly { id: string; position: number }[];
  pictures: ReadonlyMap<string, string>;
  logo: string | undefined;
}) {
  const photosId = useId();
  const { brand } = view;
  return (
    <>
      <header className="flex flex-col gap-3" data-creator-section="head">
        {brand === null ? null : (
          <div className="flex flex-wrap items-center gap-3">
            <LogoPlate name={brand.name} src={logo} size={56} shape="plate" />
            <div className="flex flex-col gap-1">
              <p className="flex flex-wrap items-center gap-2 font-semibold text-text-primary">
                {brand.name}
                {brand.verified ? (
                  <StatusBadge tone="verified" icon={BadgeCheckIcon}>
                    {t.brandBadge}
                  </StatusBadge>
                ) : null}
              </p>
              <p className="text-sm text-text-secondary">{brand.meta}</p>
            </div>
          </div>
        )}
        <h1 tabIndex={-1} className={TITLE_CLASSES}>
          {view.title}
        </h1>
      </header>
      {view.notices.map((notice) => (
        <Notice
          key={notice}
          tone={notice === "usageRights" ? "warning" : "info"}
        >
          {t.notices[notice]}
        </Notice>
      ))}
      {photos.length === 0 ? null : (
        <ul
          id={photosId}
          aria-label={t.photosLabel}
          className={PHOTOS_CLASSES}
          data-creator-section="photos"
        >
          {photos.map((photo) => {
            const url = pictures.get(photo.id);
            const name = t.photoName(photo.position);
            return (
              <li
                key={photo.id}
                className={PHOTO_FRAME_CLASSES}
                data-creator-photo={url === undefined ? "missing" : "held"}
              >
                {url === undefined ? (
                  <>
                    <ImageOffIcon
                      aria-hidden="true"
                      className="size-(--size-icon-md)"
                    />
                    <span className="sr-only">{name}</span>
                    <span>{t.imageMissing}</span>
                  </>
                ) : (
                  // eslint-disable-next-line @next/next/no-img-element -- a blob: URL of a photo the record read
                  <img src={url} alt={name} className={PHOTO_CLASSES} />
                )}
              </li>
            );
          })}
        </ul>
      )}
      {view.essentials.length === 0 ? null : (
        <Section
          variant="reading"
          title={t.essentials}
          data-creator-section="essentials"
        >
          <PropertyList
            size="md"
            labelWidth="reading"
            className="max-sm:grid-cols-1"
            items={view.essentials.map((cell) => ({
              label: cell.label,
              value: cell.value,
              sub: cell.sub,
            }))}
          />
        </Section>
      )}
      {view.about.length === 0 ? null : (
        <Section variant="reading" title={t.about} data-creator-section="about">
          <Rows rows={view.about} />
        </Section>
      )}
      {view.brief === null ? null : (
        <Section variant="reading" title={t.brief} data-creator-section="brief">
          <p className={TEXT_CLASSES}>{view.brief}</p>
        </Section>
      )}
      {view.expected.length === 0 ? null : (
        <Section
          variant="reading"
          title={t.expected}
          data-creator-section="expected"
        >
          {view.expected.map((group) => (
            <div key={group.key} className="flex flex-col gap-2">
              <h3 className={CARD_TITLE}>{group.label}</h3>
              <ul className="flex flex-col gap-1 break-words text-text-primary">
                {group.items.map((item, at) => (
                  <li key={`${at}:${item}`}>{item}</li>
                ))}
              </ul>
            </div>
          ))}
        </Section>
      )}
      {view.conditions.length === 0 ? null : (
        <Section
          variant="reading"
          title={t.conditions}
          data-creator-section="conditions"
        >
          <Rows rows={view.conditions} />
        </Section>
      )}
      {view.who.length === 0 ? null : (
        <Section variant="reading" title={t.who} data-creator-section="who">
          <Rows rows={view.who} />
        </Section>
      )}
      {brand === null ? null : (
        <Section
          variant="reading"
          title={t.brandSection}
          data-creator-section="brand"
        >
          {brand.tagline === null ? null : (
            <p className="font-semibold text-text-primary">{brand.tagline}</p>
          )}
          {brand.presentation === null ? null : (
            <p className={TEXT_CLASSES}>{brand.presentation}</p>
          )}
          {brand.glance.length + brand.work.length === 0 ? null : (
            <PropertyList
              size="md"
              labelWidth="reading"
              className="max-sm:grid-cols-1"
              items={[...brand.glance, ...brand.work].map((line) => ({
                label: line.label,
                value: line.value,
              }))}
            />
          )}
          {brand.looking.map((group) => (
            <div key={group.key} className="flex flex-col gap-2">
              <h3 className={CARD_TITLE}>{group.title}</h3>
              <ChipList items={group.items} label={group.title} />
            </div>
          ))}
        </Section>
      )}
    </>
  );
}
