"use client";

// The record of a member account (E06.1; proto-bo-fiche-compte.html, states `marque` and `calme`; 05 RG97 to RG100,
// RG107, RG108; 15 RG40 to RG44 amended by D111, §G; 17b §3.5; jalons/ruk/modele-archi.md §2): the head (the name,
// its role and state, its facts, its actions, the logged read), then « À traiter », « Profil », « Campagnes »,
// « Badges », « Activité », and the column of properties: « Compte », « Synchronisation », « Interlocuteur »,
// « Gestes rares » (C61). The reads are use-account-record.ts (one journal line per opening); the words are
// account-record-view.ts. The record of a creator keeps its blocks as they were until RUK-03. Never a sign-in code, a
// password, an e-mail content nor an Apollo datum (RG107, RG43).
import { useState } from "react";
import { messages } from "@/messages/fr";
import {
  accountNoticeOf,
  accountStateOf,
  badgesToRenew,
  isReadOnly,
  recordMetaOf,
  recordTitleOf,
} from "./account-record-view";
import { AccountActivity } from "./AccountActivity";
import { AccountBadgesBlock } from "./AccountBadgesBlock";
import {
  BrandCampaignsSection,
  BrandContactGroup,
  BrandProfileSection,
  publicPageHref,
} from "./AccountBrandBlocks";
import { AccountCampaignsBlock } from "./AccountCampaignsBlock";
import { AccountCreatorBlocks } from "./AccountCreatorBlocks";
import { AccountOpeningBlock } from "./AccountOpeningBlock";
import { AccountRareGestures } from "./AccountRareGestures";
import { AccountPropertiesGroup, AccountSyncGroup } from "./AccountSide";
import { AccountTodo } from "./AccountTodo";
import { ErrorNotice } from "./ErrorNotice";
import { usePageCrumb } from "./Shell";
import { ActionLink } from "./ui/ActionLink";
import { EyeIcon } from "./ui/icons";
import { LogoPlate } from "./ui/LogoPlate";
import { Notice } from "./ui/Notice";
import { PageFrame } from "./ui/PageFrame";
import { RecordLayout } from "./ui/RecordLayout";
import { RoleBadge } from "./ui/RoleBadge";
import { Skeleton } from "./ui/Skeleton";
import { StatusBadge } from "./ui/StatusBadge";
import { usePublicPageSource } from "./use-brand-preview";
import { useAccountRecord } from "./use-account-record";

const t = messages.accountRecord;

const OVERLINE_CLASSES =
  "font-display text-xs font-bold uppercase tracking-overline text-text-tertiary";

export function AccountScreen({ id }: { id: string }) {
  const read = useAccountRecord(id);
  const [now] = useState(() => new Date());
  const detail = read.record.kind === "ok" ? read.record.data : null;
  usePageCrumb(detail === null ? null : recordTitleOf(detail));
  usePublicPageSource(
    id,
    detail?.brand?.publicView ?? null,
    read.logo?.blob ?? null,
  );

  if (read.record.kind === "loading") {
    return (
      <PageFrame variant="bo" aria-busy="true" data-account-record="loading">
        <h1 tabIndex={-1} className="sr-only">
          {messages.account.title}
        </h1>
        <Skeleton shape="card" count={3} label={t.loading} />
      </PageFrame>
    );
  }
  if (read.record.kind === "error" || detail === null) {
    return (
      <PageFrame variant="bo" data-account-record="error">
        <h1 className="font-display text-title-page font-extrabold tracking-heading text-text-primary">
          {messages.account.title}
        </h1>
        <ErrorNotice>
          {read.record.kind === "error"
            ? read.record.message
            : messages.account.error}
        </ErrorNotice>
      </PageFrame>
    );
  }

  const { account } = detail;
  const brand = account.role === "advertiser";
  const title = recordTitleOf(detail);
  const state = accountStateOf(account);
  const notice = accountNoticeOf(account);
  const readOnly = isReadOnly(account);
  const entries = read.entries;
  const callerIsOwner = entries.kind === "ok" && entries.data.heldByCaller;
  const toRenew =
    read.badges.kind === "ok"
      ? badgesToRenew(read.badges.data.badges, now)
      : null;
  const meta = recordMetaOf(detail, callerIsOwner, now);

  return (
    <PageFrame variant="bo" data-account-record={account.role}>
      <RecordLayout
        sideLabel={t.sideLabel}
        header={{
          logo: brand ? (
            <LogoPlate
              name={title}
              src={read.logo?.url}
              size={56}
              shape="plate"
            />
          ) : undefined,
          title: (
            <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <span>{title}</span>
              <RoleBadge
                role={account.role}
                label={messages.roles[account.role]}
              />
              <StatusBadge tone={state.tone}>{state.label}</StatusBadge>
            </span>
          ),
          meta: (
            <>
              {meta.map((part, at) => (
                <span key={part}>{at === 0 ? part : `· ${part}`}</span>
              ))}
            </>
          ),
          actions:
            brand && detail.brand?.publicView != null ? (
              <ActionLink
                variant="go"
                dense
                href={publicPageHref(account.id)}
                external={t.newTab}
              >
                {t.publicPage}
              </ActionLink>
            ) : undefined,
          logged: (
            <span role="status" className="inline-flex items-center gap-2">
              <EyeIcon
                aria-hidden="true"
                className="size-(--size-icon-sm) shrink-0"
              />
              {messages.account.journaled}
            </span>
          ),
        }}
        main={
          <>
            {notice === null ? null : (
              <Notice tone={notice.tone} announce={false}>
                {notice.text}
              </Notice>
            )}
            <AccountTodo entries={entries} toRenew={toRenew} now={now} />
            {brand ? (
              <>
                <BrandProfileSection
                  accountId={account.id}
                  brand={detail.brand}
                  now={now}
                />
                {read.campaigns === null ? null : (
                  <BrandCampaignsSection
                    account={account}
                    campaigns={read.campaigns}
                    now={now}
                  />
                )}
                {readOnly ? null : (
                  <AccountCampaignsBlock
                    accountId={account.id}
                    onCreated={read.reloadCampaigns}
                  />
                )}
              </>
            ) : (
              <AccountCreatorBlocks
                accountId={account.id}
                creator={detail.creator}
              />
            )}
            <AccountBadgesBlock
              accountId={account.id}
              load={read.badges}
              onChanged={read.reloadBadges}
            />
            {readOnly ? null : (
              <AccountOpeningBlock accountId={account.id} role={account.role} />
            )}
            <AccountActivity
              role={account.role}
              events={read.events}
              nextBefore={read.nextBefore}
              moreBusy={read.moreBusy}
              onMore={read.more}
              now={now}
            />
          </>
        }
        side={
          <>
            <AccountPropertiesGroup detail={detail} />
            <AccountSyncGroup
              detail={detail}
              now={now}
              onReplayed={read.reload}
            />
            {brand && detail.brand !== null ? (
              <BrandContactGroup brand={detail.brand} />
            ) : null}
            <div className="flex flex-col gap-3" data-record-group="rare">
              <p className={OVERLINE_CLASSES}>{t.rare}</p>
              <AccountRareGestures detail={detail} onCorrected={read.reload} />
            </div>
          </>
        }
      />
    </PageFrame>
  );
}
