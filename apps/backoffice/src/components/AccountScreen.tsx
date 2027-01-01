"use client";

// The record of a member account (E06.1; proto-bo-fiche-compte.html, states `marque` and `calme`; 05 RG97 to RG100,
// RG107, RG108; 15 RG40 to RG44 amended by D111, §G; 17b §3.5; jalons/ruk/modele-archi.md §2): the head (the name,
// its role and state, its facts, its actions, the logged read), then « À traiter », « Profil », « Campagnes »,
// « Badges », « Activité », and the column of properties: « Compte », « Synchronisation », « Interlocuteur »,
// « Gestes rares » (C61). The reads are use-account-record.ts (one journal line per opening); the words are
// account-record-view.ts. Never a sign-in code, a password, an e-mail content nor an Apollo datum (RG107, RG43).
// RUK-03 (E06.2; state `createur`; modele-archi.md §2 point 03, modele-secu.md §3): the record of a creator has no
// logo; its `h1` is the legal name marked ▮ (C62), the public alias and the primary topic under it, and its logged
// read is the identified line; « Profil », « Réseaux et audience » (C62) and « Portfolio » take the place of
// « Campagnes », and the column has no « Interlocuteur ». The visuals are read at the agent's gesture only
// (use-creator-visuals.ts, RU-42).
// RUK-02 (E06.1-S07, S08, S17, S18, S32, S33; jalons/ruk/modele-ux.md §2): the gestures of the head open their panel
// in the page, never by themselves: « Lancer la vérification » (a target served) the panel under the badges, where
// « Retirer » opens the withdrawal (one panel at a time); « Créer un brouillon de campagne » and « Créer un
// brouillon » the draft inside « Campagnes ». A deleted account offers none of them (E06-Q10). « Annuler » gives the
// focus back to the button that opened the panel.
// RUK-03b (E06-Q05, EC-RUK-03-1; modele-archi.md §3, modele-secu.md S4): « Voir le profil anonyme » opens, in a new tab,
// the layer A the record was served, with the pictures of the visuals it has drawn; the link stands only while the
// view is served, and the record answers its tab without a read.
import { useRef, useState } from "react";
import { messages } from "@/messages/fr";
import { RECORD_FRAME_CLASSES } from "./bo-classes";
import { hasOpeningTarget } from "./account-opening-view";
import {
  accountNoticeOf,
  accountStateOf,
  badgesToRenew,
  isReadOnly,
  recordMetaOf,
  recordTitleOf,
} from "./account-record-view";
import { AccountActivity } from "./AccountActivity";
import { AccountBadgesBlock, type BadgePanel } from "./AccountBadgesBlock";
import {
  BrandCampaignsSection,
  BrandContactGroup,
  BrandProfileSection,
  publicPageHref,
} from "./AccountBrandBlocks";
import { CampaignDraftPanel, type CreatedDraft } from "./AccountCampaignsBlock";
import {
  CreatorNetworksSection,
  CreatorPortfolioSection,
  CreatorProfileSection,
} from "./AccountCreatorBlocks";
import { aliasLineOf, creatorTitleOf } from "./account-creator-view";
import { anonymousProfileHref } from "./account-anonymous-view";
import { AccountDirectExchange } from "./AccountDirectExchange";
import { AccountRareGestures } from "./AccountRareGestures";
import { AccountPropertiesGroup, AccountSyncGroup } from "./AccountSide";
import { AccountSocialBlock } from "./AccountSocialBlock";
import { AccountTodo } from "./AccountTodo";
import Link from "next/link";
import { ErrorNotice } from "./ErrorNotice";
import { usePageCrumb } from "./Shell";
import { recordHref } from "./campaign-record-view";
import { ActionLink } from "./ui/ActionLink";
import { Button } from "./ui/Button";
import { EyeIcon, PlusIcon } from "./ui/icons";
import { IdentifiedMark } from "./ui/IdentifiedView";
import { LogoPlate } from "./ui/LogoPlate";
import { Notice } from "./ui/Notice";
import { RecordLayout } from "./ui/RecordLayout";
import { RoleBadge } from "./ui/RoleBadge";
import { Skeleton } from "./ui/Skeleton";
import { StatusBadge } from "./ui/StatusBadge";
import { useAnonymousProfileSource } from "./use-anonymous-profile";
import { usePublicPageSource } from "./use-brand-preview";
import { useAccountRecord } from "./use-account-record";
import { useCreatorVisuals } from "./use-creator-visuals";

const t = messages.accountRecord;

const LINK_CLASSES =
  "font-semibold text-feedback-success-text underline underline-offset-2";

export function AccountScreen({ id }: { id: string }) {
  const read = useAccountRecord(id);
  const visuals = useCreatorVisuals(id);
  const [now] = useState(() => new Date());
  const [panel, setPanel] = useState<BadgePanel>(null);
  const [draftOpen, setDraftOpen] = useState(false);
  const [writeOpen, setWriteOpen] = useState(false);
  const [created, setCreated] = useState<CreatedDraft | null>(null);
  /** The button that opened the panel under the badges, and that of the section that opens the draft. */
  const panelOpener = useRef<HTMLElement | null>(null);
  const draftOpener = useRef<HTMLButtonElement | null>(null);
  const createdLink = useRef<HTMLAnchorElement | null>(null);
  const detail = read.record.kind === "ok" ? read.record.data : null;
  const creatorTitle =
    detail?.account.role === "creator" ? creatorTitleOf(detail.creator) : null;
  usePageCrumb(
    detail === null ? null : (creatorTitle?.text ?? recordTitleOf(detail)),
  );
  usePublicPageSource(
    id,
    detail?.brand?.publicView ?? null,
    read.logo?.blob ?? null,
  );
  useAnonymousProfileSource(
    id,
    detail?.creator?.anonymousView ?? null,
    visuals.imageOf,
  );

  if (read.record.kind === "loading") {
    return (
      <div
        className={RECORD_FRAME_CLASSES}
        aria-busy="true"
        data-account-record="loading"
      >
        <h1 tabIndex={-1} className="sr-only">
          {messages.account.title}
        </h1>
        <Skeleton shape="card" count={3} label={t.loading} />
      </div>
    );
  }
  if (read.record.kind === "error" || detail === null) {
    return (
      <div className={RECORD_FRAME_CLASSES} data-account-record="error">
        <h1 className="font-display text-title-page font-extrabold tracking-heading text-text-primary">
          {messages.account.title}
        </h1>
        <ErrorNotice>
          {read.record.kind === "error"
            ? read.record.message
            : messages.account.error}
        </ErrorNotice>
      </div>
    );
  }

  const { account } = detail;
  const brand = account.role === "advertiser";
  const title = creatorTitle?.text ?? recordTitleOf(detail);
  const aliasLine = brand ? null : aliasLineOf(detail.creator);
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
  const launchable =
    !readOnly &&
    hasOpeningTarget(read.openings?.kind === "ok" ? read.openings.data : null);
  const drafting = brand && !readOnly;
  // « Écrire à ce membre »: any member account that is not read-only; the base refuses an account that is not active
  const writing = !readOnly;
  const publicPage = brand && detail.brand?.publicView != null;
  const anonymousProfile = !brand && detail.creator?.anonymousView != null;

  function openPanel(next: BadgePanel, opener: HTMLElement) {
    panelOpener.current = opener;
    setPanel(next);
  }

  function closePanel(refocus: boolean) {
    setPanel(null);
    if (refocus) {
      panelOpener.current?.focus();
    }
  }

  function toggleDraft() {
    setCreated(null);
    setDraftOpen(!draftOpen);
  }

  return (
    <div className={RECORD_FRAME_CLASSES} data-account-record={account.role}>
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
              <span>
                {title}
                {creatorTitle?.legal === true ? (
                  <IdentifiedMark
                    label={messages.queueReview.parenthesized(
                      messages.accountCreator.legalMarkLabel,
                    )}
                  />
                ) : null}
              </span>
              <RoleBadge
                role={account.role}
                label={messages.roles[account.role]}
              />
              <StatusBadge tone={state.tone}>{state.label}</StatusBadge>
            </span>
          ),
          alias:
            aliasLine === null ? undefined : (
              <>
                {messages.accountCreator.aliasLabel}{" "}
                <b className="font-bold">{aliasLine.alias}</b>
                {aliasLine.topic === null ? null : ` · ${aliasLine.topic}`}
              </>
            ),
          meta: (
            <>
              {meta.map((part, at) => (
                <span key={part}>{at === 0 ? part : `· ${part}`}</span>
              ))}
            </>
          ),
          actions:
            launchable ||
            drafting ||
            writing ||
            publicPage ||
            anonymousProfile ? (
              <>
                {launchable ? (
                  <Button
                    type="button"
                    aria-expanded={panel?.kind === "launch"}
                    onClick={(event) =>
                      panel?.kind === "launch"
                        ? closePanel(false)
                        : openPanel({ kind: "launch" }, event.currentTarget)
                    }
                  >
                    {messages.accountOpening.launch}
                  </Button>
                ) : null}
                {drafting ? (
                  <Button
                    type="button"
                    variant="secondary"
                    icon={<PlusIcon className="size-(--size-icon-sm)" />}
                    aria-expanded={draftOpen}
                    onClick={toggleDraft}
                  >
                    {t.draft.open}
                  </Button>
                ) : null}
                {writing ? (
                  <Button
                    type="button"
                    variant="secondary"
                    aria-expanded={writeOpen}
                    data-account-write=""
                    onClick={() => setWriteOpen(!writeOpen)}
                  >
                    {messages.accountDirect.open}
                  </Button>
                ) : null}
                {publicPage ? (
                  <ActionLink
                    variant="go"
                    dense
                    href={publicPageHref(account.id)}
                    external={t.newTab}
                  >
                    {t.publicPage}
                  </ActionLink>
                ) : null}
                {anonymousProfile ? (
                  <ActionLink
                    variant="go"
                    dense
                    href={anonymousProfileHref(account.id)}
                    external={t.newTab}
                  >
                    {messages.anonymousProfile.link}
                  </ActionLink>
                ) : null}
              </>
            ) : undefined,
          logged: (
            <span role="status" className="inline-flex items-center gap-2">
              <EyeIcon
                aria-hidden="true"
                className="size-(--size-icon-sm) shrink-0"
              />
              {brand
                ? messages.account.journaled
                : messages.accountCreator.journaled}
            </span>
          ),
          loggedTone: brand ? "plain" : "identified",
        }}
        main={
          <>
            {notice === null ? null : (
              <Notice tone={notice.tone} announce={false}>
                {notice.text}
              </Notice>
            )}
            {writing && writeOpen ? (
              <AccountDirectExchange
                accountId={account.id}
                role={account.role}
                onCancel={() => setWriteOpen(false)}
              />
            ) : null}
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
                    actions={
                      drafting ? (
                        <Button
                          ref={draftOpener}
                          type="button"
                          variant="text"
                          icon={<PlusIcon className="size-(--size-icon-sm)" />}
                          aria-expanded={draftOpen}
                          onClick={toggleDraft}
                        >
                          {t.draft.openShort}
                        </Button>
                      ) : undefined
                    }
                  >
                    {drafting && draftOpen ? (
                      <CampaignDraftPanel
                        accountId={account.id}
                        onCancel={() => {
                          setDraftOpen(false);
                          draftOpener.current?.focus();
                        }}
                        onCreated={(next) => {
                          setDraftOpen(false);
                          setCreated(next);
                          read.reloadCampaigns();
                          // the keyboard lands on the way to the new draft once its sentence is drawn
                          requestAnimationFrame(() =>
                            createdLink.current?.focus(),
                          );
                        }}
                      />
                    ) : null}
                    {created === null ? null : (
                      <Notice tone="success">
                        {messages.campaignRecord.create.done(created.title)}{" "}
                        <Link
                          ref={createdLink}
                          href={recordHref(created.campaignId)}
                          className={LINK_CLASSES}
                        >
                          {messages.campaignRecord.create.open}
                        </Link>
                      </Notice>
                    )}
                  </BrandCampaignsSection>
                )}
              </>
            ) : (
              <>
                <CreatorProfileSection creator={detail.creator} now={now} />
                {detail.creator === null ? null : (
                  <>
                    <CreatorNetworksSection
                      creator={detail.creator}
                      now={now}
                    />
                    {read.social === null ? null : (
                      <AccountSocialBlock
                        social={read.social}
                        declared={detail.creator.networks}
                        holdsCreator={callerIsOwner}
                        readOnly={readOnly}
                        onReload={read.reloadSocial}
                      />
                    )}
                    <CreatorPortfolioSection
                      accountId={account.id}
                      creator={detail.creator}
                      visuals={visuals}
                    />
                  </>
                )}
              </>
            )}
            <AccountBadgesBlock
              accountId={account.id}
              readOnly={readOnly}
              load={read.badges}
              openings={read.openings}
              panel={panel}
              onPanel={openPanel}
              onClose={closePanel}
              onChanged={read.reloadBadges}
              onOpened={read.reloadOpenings}
            />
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
            <AccountPropertiesGroup
              detail={detail}
              callerIsOwner={callerIsOwner}
            />
            <AccountSyncGroup
              detail={detail}
              now={now}
              onReplayed={read.reload}
            />
            {brand && detail.brand !== null ? (
              <BrandContactGroup brand={detail.brand} />
            ) : null}
            <AccountRareGestures detail={detail} onCorrected={read.reload} />
          </>
        }
      />
    </div>
  );
}
