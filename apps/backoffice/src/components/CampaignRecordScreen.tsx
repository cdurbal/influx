"use client";

// The record of a campaign for an agent (E17.1; proto-bo-campagne.html; docs/mvp/09 RG1, RG3, RG8, RG9, RG83, RG93,
// RG94, CA60; 15 RG36; 17b §3.5 block 4, §3.8; jalons/ruk/modele-archi.md §4; C61): the head, then what waits on the
// campaign, what it says in four groups and its history, and beside them its properties and the gestures. Its
// opening is journaled by apps/api (`campaign.record_read`) and the screen says so. One read at the opening and
// after an act, without leaving the screen: what is drawn is always what the base holds. It only draws: the rules
// are the database's and apps/api's, the words are campaign-record-page-view.ts and campaign-record-view.ts.
import type { CampaignRecordResponse } from "@influx/contracts/campaign-review";
import Link from "next/link";
import { messages } from "@/messages/fr";
import { RECORD_FRAME_CLASSES } from "./bo-classes";
import { sentenceInstant } from "./account-record-view";
import {
  badgeOf,
  brandNameOf,
  creatorViewHref,
  headingOf,
  metaOf,
  type CampaignBadge,
} from "./campaign-record-page-view";
import { accountHref } from "./campaign-record-view";
import { CampaignRecordActions } from "./CampaignRecordActions";
import {
  CampaignAlerts,
  CampaignCalendar,
  CampaignHistory,
  CampaignOffer,
  CampaignProperties,
  CampaignTodoSection,
  CampaignWho,
  CampaignWork,
} from "./CampaignRecordBlocks";
import { ErrorNotice } from "./ErrorNotice";
import { compatibleHref, isCompatibleOffered } from "./identified-search-view";
import { notPublishedWords } from "./proposal-view";
import { usePageCrumb } from "./Shell";
import { ActionLink } from "./ui/ActionLink";
import { Button } from "./ui/Button";
import { buttonClasses } from "./ui/button-classes";
import {
  CircleCheckIcon,
  CircleXIcon,
  ClockIcon,
  EyeIcon,
  HourglassIcon,
  PencilIcon,
  SearchIcon,
} from "./ui/icons";
import { LogoPlate } from "./ui/LogoPlate";
import { RecordLayout } from "./ui/RecordLayout";
import { Skeleton } from "./ui/Skeleton";
import { StatusBadge } from "./ui/StatusBadge";
import { useCampaignViewSource } from "./use-campaign-preview";
import { useCampaignRecord } from "./use-campaign-record";

const t = messages.campaignRecord;

const BADGE_ICONS: Readonly<
  Record<CampaignBadge["icon"], typeof EyeIcon | undefined>
> = {
  draft: PencilIcon,
  validation: HourglassIcon,
  published: CircleCheckIcon,
  paused: ClockIcon,
  rejected: CircleXIcon,
  none: undefined,
};

const PROPOSE_REASON_ID = "campaign-propose-reason";

const HEADING_CLASSES =
  "font-display text-title-page font-extrabold tracking-heading text-text-primary";

export function CampaignRecordScreen({ id }: { id: string }) {
  const { load, reload, logo, holdPhoto, photoOf } = useCampaignRecord(id);
  const record = load.kind === "ok" ? load.record : null;
  usePageCrumb(
    record === null ? null : headingOf(record),
    record === null ? null : brandNameOf(record),
    record === null ? null : accountHref(record.brand.accountId),
  );
  useCampaignViewSource(
    id,
    record?.creatorView ?? null,
    logo?.blob ?? null,
    photoOf,
  );

  if (load.kind === "loading") {
    return (
      <div
        className={RECORD_FRAME_CLASSES}
        aria-busy="true"
        data-campaign-record="loading"
      >
        <h1 tabIndex={-1} className="sr-only">
          {t.heading}
        </h1>
        <Skeleton shape="card" count={3} label={t.loading} />
      </div>
    );
  }
  if (load.kind === "error") {
    return (
      <div className={RECORD_FRAME_CLASSES} data-campaign-record="error">
        <h1 tabIndex={-1} className={HEADING_CLASSES}>
          {t.heading}
        </h1>
        <ErrorNotice>{load.message}</ErrorNotice>
        <Button variant="secondary" className="self-start" onClick={reload}>
          {t.retry}
        </Button>
      </div>
    );
  }
  return (
    <div
      className={RECORD_FRAME_CLASSES}
      data-campaign-record={load.record.cycle.status}
    >
      <RecordLayout
        sideLabel={t.sideLabel}
        header={headerOf(load.record, logo?.url)}
        main={
          <>
            <CampaignTodoSection record={load.record} />
            <CampaignAlerts record={load.record} />
            <CampaignOffer record={load.record} onPhoto={holdPhoto} />
            <CampaignWork record={load.record} />
            <CampaignWho record={load.record} />
            <CampaignCalendar record={load.record} />
            <CampaignHistory record={load.record} />
          </>
        }
        side={
          <>
            <CampaignProperties record={load.record} />
            <CampaignRecordActions record={load.record} onChanged={reload} />
          </>
        }
      />
    </div>
  );
}

/**
 * The head: the brand's logo, the title and the state, the line of facts, the way to the compatible creators and
 * to what a creator reads, then the logged read. The sentence of the search stays beside its button: what the
 * opening journals is said before the gesture.
 */
function headerOf(record: CampaignRecordResponse, logoUrl: string | undefined) {
  const badge = badgeOf(record.cycle.status);
  const brand = brandNameOf(record);
  const compatible = isCompatibleOffered(record.cycle.status);
  const c = messages.identifiedSearch.compatible;
  const facts = metaOf(record).map((part) => `· ${part}`);
  // « Proposer des créateurs » (RG51, RG52): the search of the campaign when it is published; otherwise the gesture
  // stays, off, with its reason written beside it (never absent without a word).
  const publishedNow = record.cycle.status === "published";
  const proposeReason = publishedNow
    ? null
    : notPublishedWords(record.cycle.status);
  return {
    logo: <LogoPlate name={brand} src={logoUrl} size={56} shape="plate" />,
    title: (
      <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <span className="break-words">{headingOf(record)}</span>
        <StatusBadge tone={badge.tone} icon={BADGE_ICONS[badge.icon]}>
          {badge.label}
        </StatusBadge>
      </span>
    ),
    meta: (
      <>
        <Link
          href={accountHref(record.brand.accountId)}
          className="text-text-primary underline underline-offset-(--offset-link)"
        >
          {brand}
        </Link>
        {facts.map((part) => (
          <span key={part}>{part}</span>
        ))}
      </>
    ),
    actions: (
      <>
        {publishedNow ? (
          <Link
            href={compatibleHref(record.id)}
            data-campaign-propose=""
            className={buttonClasses("primary")}
          >
            <SearchIcon aria-hidden="true" className="size-(--size-icon-sm)" />
            {t.propose}
          </Link>
        ) : (
          <Button data-campaign-propose="" disabledReason={PROPOSE_REASON_ID}>
            <SearchIcon aria-hidden="true" className="size-(--size-icon-sm)" />
            {t.propose}
          </Button>
        )}
        {compatible && !publishedNow ? (
          <Link
            href={compatibleHref(record.id)}
            className={buttonClasses("secondary")}
          >
            <SearchIcon aria-hidden="true" className="size-(--size-icon-sm)" />
            {c.title}
          </Link>
        ) : null}
        {record.creatorView === null ? null : (
          <ActionLink
            variant="go"
            dense
            href={creatorViewHref(record.id)}
            external={messages.accountRecord.newTab}
          >
            {t.creatorViewLink}
          </ActionLink>
        )}
      </>
    ),
    logged: (
      <span className="flex flex-col gap-1">
        <span role="status" className="flex items-center gap-1">
          <EyeIcon aria-hidden="true" className="size-(--size-icon-sm)" />
          {t.journaled(sentenceInstant(record.asOf, new Date(record.asOf)))}
        </span>
        {proposeReason === null ? null : (
          <span id={PROPOSE_REASON_ID} data-campaign-propose-reason="">
            {proposeReason}
          </span>
        )}
        {compatible ? <span>{c.lead}</span> : null}
      </span>
    ),
  };
}
