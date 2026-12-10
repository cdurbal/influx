"use client";

// « Mes sélections » (E09.1; docs/mvp/10 RG51, RG63; 17 §4.9; D38, D45; jalons/ruh line 06): the brand's private lists, the
// second page of « Créateurs » (D74). A row (C06) per list: the pile of its first visuals (C45), its name, its campaign,
// how many creators it holds and when the last one was added; a list is made in a panel (C05) that « Nouvelle sélection »
// opens, and one is opened by its row. There is no « tout sélectionner » and no export (RG63). The lists, their counts, their
// dates and their visuals are the base's: the visuals come with the lists (one read of the lists, the images read once
// each, RG66), never one read per list. The page of a brand: any other role finds no such page (18 T14.3, T14.4).
import { notFound } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useId, useMemo, useState, type ReactNode } from "react";
import {
  BACK_ICON_CLASSES,
  BACK_LINK_CLASSES,
} from "@/components/account/account-classes";
import { useOnline } from "@/components/auth/use-online";
import { useMember } from "@/components/member/member-context";
import { useAnnouncer } from "@/components/member/ui/Announcer";
import { Button } from "@/components/member/ui/Button";
import { EmptyState } from "@/components/member/ui/EmptyState";
import { InnerPanel } from "@/components/member/ui/InnerPanel";
import { Notice } from "@/components/member/ui/Notice";
import { PageBackContext, PageHeader } from "@/components/member/ui/PageHeader";
import { PageFrame } from "@/components/member/ui/PageFrame";
import { PortfolioGrid } from "@/components/member/ui/PortfolioGrid";
import { RowList } from "@/components/member/ui/RowList";
import { Skeleton } from "@/components/member/ui/Skeleton";
import { buttonClasses } from "@/components/member/ui/button-classes";
import { ErrorNotice } from "@/components/ui/ErrorNotice";
import {
  ChevronLeftIcon,
  HeartIcon,
  LockIcon,
  PlusIcon,
} from "@/components/ui/icons";
import { Link } from "@/i18n/navigation";
import type { AppLocale } from "@/i18n/routing";
import { memberPageHref, memberPagePath } from "@/lib/member-paths";
import { LIST_FRESH_CLASSES } from "./creator-search-classes";
import { ShortlistForm } from "./ShortlistForm";
import { lastAddedOf, listThumbsOf, listVisualRefsOf } from "./shortlists-view";
import { useVisualImages } from "./use-card-visuals";
import {
  useOriginCampaigns,
  type OriginCampaign,
  type SourceState,
} from "./use-search-sources";
import { useShortlists, type SelectionOutcome } from "./use-shortlists";

/** The sentence under the title: a lock, then what a list is (S03, frozen by RU-30). */
const LEAD_CLASSES = "inline-flex items-start gap-2 text-sm";
const LEAD_ICON_CLASSES = "mt-0.5 size-(--size-icon-sm) shrink-0";
/** The separator of the sub line of a row, between its facts. */
const SUB_SEPARATOR = " · ";

/** The page of a brand; any other role finds a page that does not exist (18 T14.3, T14.4). */
export function ShortlistsScreen() {
  const { me } = useMember();
  if (me.role !== "advertiser") {
    notFound();
  }
  return <ShortlistsView />;
}

/** The facts of a row after its title, one after the other, a dot between them that a screen reader skips. */
function Facts({ facts }: { facts: readonly ReactNode[] }) {
  return (
    <>
      {facts.map((fact, index) => (
        <span key={index}>
          {index === 0 ? null : <span aria-hidden="true">{SUB_SEPARATOR}</span>}
          {fact}
        </span>
      ))}
    </>
  );
}

function ShortlistsView() {
  const t = useTranslations("creatorSearch");
  const tAccount = useTranslations("account");
  const locale = useLocale() as AppLocale;
  const online = useOnline();
  const announce = useAnnouncer();
  const { signedOut } = useMember();
  const campaigns = useOriginCampaigns();
  const onSignedOut = () => signedOut(null);
  const selection = useShortlists({
    preferredId: null,
    readMembers: false,
    onSignedOut,
  });
  const { state } = selection;
  // the pictures of the piles: the identifiers the lists came with, each read once (RG66), never one read per list
  const refs = useMemo(
    () => (state.phase === "ready" ? listVisualRefsOf(state.lists) : []),
    [state],
  );
  const visuals = useVisualImages(refs, onSignedOut);
  const [now] = useState(() => new Date());
  const [creating, setCreating] = useState(false);
  const [freshId, setFreshId] = useState<string | null>(null);
  const buttonId = useId();
  const formId = useId();
  const nameId = useId();

  function focusLater(find: () => HTMLElement | null) {
    // the field, the button or the row is drawn by the next render
    requestAnimationFrame(() => find()?.focus());
  }

  function toggle() {
    if (creating) {
      close();
      return;
    }
    setCreating(true);
    focusLater(() => document.getElementById(nameId));
  }

  function close() {
    setCreating(false);
    focusLater(() => document.getElementById(buttonId));
  }

  async function create(
    name: string,
    campaignId: string | null,
  ): Promise<SelectionOutcome> {
    const outcome = await selection.create(name, campaignId);
    if (outcome.kind === "ok" && outcome.listId !== null) {
      const { listId } = outcome;
      setCreating(false);
      setFreshId(listId);
      announce(t("lists.form.created", { name }));
      focusLater(() =>
        document.querySelector<HTMLElement>(
          `[data-shortlist-rows] a[href$="/${listId}"]`,
        ),
      );
    }
    return outcome;
  }

  const back = (
    <Link
      href={memberPageHref("advertiserCreators", locale)}
      className={BACK_LINK_CLASSES}
    >
      <span className="sr-only">{tAccount("hub.backPrefix")} </span>
      <ChevronLeftIcon aria-hidden="true" className={BACK_ICON_CLASSES} />
      {t("selectionRequest.back")}
    </Link>
  );
  return (
    <PageBackContext value={back}>
      <PageFrame variant="narrow" data-shortlists="">
        {online ? null : <Notice tone="warning">{tAccount("offline")}</Notice>}
        <PageHeader
          title={t("lists.title")}
          lead={
            <span className={LEAD_CLASSES}>
              <LockIcon aria-hidden="true" className={LEAD_ICON_CLASSES} />
              {t("lists.private")}
            </span>
          }
          actions={
            state.phase === "ready" ? (
              <Button
                id={buttonId}
                variant="secondary"
                icon={
                  <PlusIcon
                    aria-hidden="true"
                    className="size-(--size-icon-md)"
                  />
                }
                aria-expanded={creating}
                aria-controls={formId}
                data-new-shortlist=""
                onClick={toggle}
              >
                {t("lists.form.title")}
              </Button>
            ) : null
          }
        />
        {state.phase === "loading" ? (
          <Skeleton
            shape="row"
            count={3}
            label={t("lists.loading")}
            data-state="loading"
          />
        ) : null}
        {state.phase === "failed" ? (
          <div className="flex flex-col gap-4">
            <ErrorNotice>
              <span data-state="failed">{t("lists.failed")}</span>
            </ErrorNotice>
            <div>
              <Button variant="secondary" onClick={selection.reload}>
                {t("failed.retry")}
              </Button>
            </div>
          </div>
        ) : null}
        {state.phase === "closed" ? (
          <EmptyState
            kind="closed"
            title={t("closed.title")}
            body={t("lists.closed")}
            action={
              <Link
                href={memberPageHref("advertiserSelectionRequest", locale)}
                className={buttonClasses("secondary")}
              >
                {t("request.link")}
              </Link>
            }
            data-state="closed"
          />
        ) : null}
        {state.phase === "brand_not_published" ? (
          <EmptyState
            kind="closed"
            title={t("lists.notPublished")}
            action={
              <Link
                href={memberPageHref("accountProfile", locale)}
                className={buttonClasses("secondary")}
              >
                {t("notPublished.action")}
              </Link>
            }
            data-state="brand_not_published"
          />
        ) : null}
        {state.phase === "ready" ? (
          <>
            {creating ? (
              <InnerPanel
                id={formId}
                title={t("lists.form.title")}
                className="animate-rise-in"
                data-new-shortlist-panel=""
              >
                <ShortlistForm
                  initialName=""
                  initialCampaignId={null}
                  campaigns={campaigns.state}
                  submitLabel={t("lists.form.create")}
                  savedText={null}
                  clearOnSuccess
                  onSubmit={create}
                  nameId={nameId}
                  cancel={{ label: t("list.delete.cancel"), onCancel: close }}
                />
              </InnerPanel>
            ) : null}
            {state.lists.length === 0 ? (
              <EmptyState
                kind="empty"
                icon={HeartIcon}
                title={t("lists.emptyState.title")}
                body={t("lists.emptyState.text")}
                action={
                  <Link
                    href={memberPageHref("advertiserCreators", locale)}
                    className={buttonClasses("primary")}
                  >
                    {t("lists.toSearch")}
                  </Link>
                }
                data-state="no_lists"
              />
            ) : (
              <RowList
                variant="lists"
                label={t("lists.title")}
                data-shortlist-rows=""
                className={freshId === null ? undefined : LIST_FRESH_CLASSES}
                items={state.lists.map((list) => {
                  const campaign =
                    list.campaignId === null
                      ? t("lists.noCampaign")
                      : t("lists.campaign", {
                          title: campaignTitleOf(
                            list.campaignId,
                            campaigns.state,
                            t("lists.campaignOther"),
                            t("campaign.untitled"),
                          ),
                        });
                  const added = lastAddedOf(list.lastAddedAt, now, locale);
                  return {
                    id: list.id,
                    href: memberPagePath(
                      "advertiserShortlist",
                      locale,
                      list.id,
                    ),
                    title: list.name,
                    media: (
                      <PortfolioGrid
                        variant="stack"
                        items={listThumbsOf(
                          list,
                          visuals.images,
                          visuals.failed,
                        )}
                      />
                    ),
                    sub: (
                      <Facts
                        facts={[
                          campaign,
                          t("lists.count", { count: list.count }),
                          ...(added === null
                            ? []
                            : [t("lists.lastAdded", added)]),
                        ]}
                      />
                    ),
                  };
                })}
              />
            )}
          </>
        ) : null}
      </PageFrame>
    </PageBackContext>
  );
}

/** The title of the campaign a list is attached to; « une de vos campagnes » when it is not among the brand's. */
function campaignTitleOf(
  campaignId: string,
  campaigns: SourceState<OriginCampaign[]>,
  other: string,
  untitled: string,
): string {
  if (campaigns.phase !== "ready") {
    return other;
  }
  const found = campaigns.value.find((campaign) => campaign.id === campaignId);
  return found === undefined ? other : (found.title ?? untitled);
}
