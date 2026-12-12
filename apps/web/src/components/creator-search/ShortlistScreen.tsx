"use client";

// One of the brand's private lists (E09.2; docs/mvp/10 RG51, RG63, RG65; 17 §4.9; D38, D45; jalons/ruh line 07): its name and
// its campaign edited in place (C55: each a complete `PUT`, the name AND the campaign), its creators as the photo cards of
// the search (C31, one visual, the heart that removes) or, from 768 px, as a comparison table (C54), and for each one the
// brand's own note, saved as it is typed and read by nobody else. « Et ensuite ? » sends the list to the INFLUXX team
// (E09.3, jalons/ruh line 08). The list can be deleted, after two gestures and a sentence that says nothing reaches a
// creator. There is no « tout sélectionner », no export and no action of introduction
// (RG55, RG63). A list of another brand, and an unknown one, are one answer: « cette sélection n'existe pas » (CA49). The
// page of a brand: any other role finds no such page.
import type { ShortlistItem } from "@influx/contracts/shortlists";
import { notFound } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import {
  BACK_ICON_CLASSES,
  BACK_LINK_CLASSES,
} from "@/components/account/account-classes";
import { useOnline } from "@/components/auth/use-online";
import { useMember } from "@/components/member/member-context";
import { ActionLink } from "@/components/member/ui/ActionLink";
import { useAnnouncer } from "@/components/member/ui/Announcer";
import { Button } from "@/components/member/ui/Button";
import {
  ComparisonTable,
  type ComparisonRow,
} from "@/components/member/ui/ComparisonTable";
import { Disclosure } from "@/components/member/ui/Disclosure";
import { EmptyState } from "@/components/member/ui/EmptyState";
import {
  InlineEdit,
  type InlineEditResult,
} from "@/components/member/ui/InlineEdit";
import { InnerPanel } from "@/components/member/ui/InnerPanel";
import { Notice } from "@/components/member/ui/Notice";
import { PageBackContext, PageHeader } from "@/components/member/ui/PageHeader";
import { PageFrame } from "@/components/member/ui/PageFrame";
import { PhotoCard } from "@/components/member/ui/PhotoCard";
import { SegmentedControl } from "@/components/member/ui/SegmentedControl";
import { Skeleton } from "@/components/member/ui/Skeleton";
import { buttonClasses } from "@/components/member/ui/button-classes";
import {
  COMPARISON_SECONDARY_CLASSES,
  COMPARISON_STRONG_CLASSES,
} from "@/components/member/ui/comparison-table-classes";
import { useMinBreakpoint } from "@/components/member/use-min-breakpoint";
import { ErrorNotice } from "@/components/ui/ErrorNotice";
import { ChevronLeftIcon, LockIcon, PlusIcon } from "@/components/ui/icons";
import { Link, useRouter } from "@/i18n/navigation";
import type { AppLocale } from "@/i18n/routing";
import { memberPageHref } from "@/lib/member-paths";
import {
  CARD_ACTION_ROW_CLASSES,
  SEARCH_GRID_CLASSES,
  SEARCH_SKELETON_CLASSES,
  SHORTLIST_MANAGE_CLASSES,
  SHORTLIST_TOOLS_CLASSES,
} from "./creator-search-classes";
import { CARD_SEPARATOR, EMPTY_QUERY } from "./creator-search-view";
import {
  comparisonRowOf,
  itemCardViewOf,
  itemMediaOf,
  type ComparisonRowView,
} from "./shortlist-detail-view";
import { SelectionRequestBlock } from "./SelectionRequestBlock";
import { ShortlistNote } from "./ShortlistNote";
import {
  campaignTitleOf,
  nameProblemOf,
  profileHref,
  SHORTLIST_NAME_MAX,
  searchHref,
  type SelectionFailure,
} from "./shortlists-view";
import { useCardVisuals, type CardVisuals } from "./use-card-visuals";
import { useSearchLabels } from "./use-search-labels";
import { useOriginCampaigns } from "./use-search-sources";
import {
  useShortlistDetail,
  type ShortlistDetail,
} from "./use-shortlist-detail";
import type { SelectionOutcome } from "./use-shortlists";

/** The sentence under the title: a lock, then what the list is (S06, frozen by RU-30). */
const LEAD_CLASSES = "inline-flex items-start gap-2 text-sm";
const LEAD_ICON_CLASSES = "mt-(--size-nudge) size-(--size-icon-sm) shrink-0";
/** How long a card takes to fade out before the list forgets it (200 ms, `--duration-base`; instant under reduced motion). */
const LEAVE_MS = 200;

type ListView = "cards" | "table";

/** The page of a brand; any other role finds a page that does not exist (18 T14.3, T14.4). */
export function ShortlistScreen({ id }: { id: string }) {
  const { me } = useMember();
  if (me.role !== "advertiser") {
    notFound();
  }
  return <ShortlistView id={id} />;
}

function ShortlistView({ id }: { id: string }) {
  const t = useTranslations("creatorSearch");
  const tAccount = useTranslations("account");
  const locale = useLocale() as AppLocale;
  const online = useOnline();
  const router = useRouter();
  const announce = useAnnouncer();
  const { signedOut } = useMember();
  const onSignedOut = () => signedOut(null);
  const detail = useShortlistDetail({ id, onSignedOut });
  const campaigns = useOriginCampaigns();
  const { state } = detail;
  const back = (
    <Link
      href={memberPageHref("advertiserShortlists", locale)}
      className={BACK_LINK_CLASSES}
    >
      <span className="sr-only">{tAccount("hub.backPrefix")} </span>
      <ChevronLeftIcon aria-hidden="true" className={BACK_ICON_CLASSES} />
      {t("list.back")}
    </Link>
  );

  // the name and the campaign: each gesture sends the whole list (RG51), the other value as it stands
  async function saveName(value: string): Promise<InlineEditResult> {
    if (state.phase !== "ready") {
      return { ok: false, error: t("shortlist.refusal.unavailable") };
    }
    const outcome = await detail.rename(value.trim(), state.list.campaignId);
    return answerOf(outcome, t("list.announce.renamed"));
  }
  async function saveCampaign(value: string): Promise<InlineEditResult> {
    if (state.phase !== "ready") {
      return { ok: false, error: t("shortlist.refusal.unavailable") };
    }
    const outcome = await detail.rename(
      state.list.name,
      value === "" ? null : value,
    );
    return answerOf(outcome, t("list.announce.campaignSaved"));
  }
  function answerOf(outcome: SelectionOutcome, said: string): InlineEditResult {
    if (outcome.kind === "ok") {
      announce(said);
      return { ok: true };
    }
    const error = t(`shortlist.refusal.${outcome.failure}`);
    announce(error);
    return { ok: false, error };
  }
  function nameProblemText(value: string): string | null {
    const problem = nameProblemOf(value);
    if (problem === null) {
      return null;
    }
    const text = t(`lists.problem.${problem}`);
    announce(text);
    return text;
  }

  const ready = state.phase === "ready" ? state : null;
  const campaignOptions =
    ready === null
      ? []
      : [
          { value: "", label: t("campaign.none") },
          ...(ready.list.campaignId === null ||
          (campaigns.state.phase === "ready" &&
            campaigns.state.value.some(
              (item) => item.id === ready.list.campaignId,
            ))
            ? []
            : [{ value: ready.list.campaignId, label: t("campaign.current") }]),
          ...(campaigns.state.phase === "ready"
            ? campaigns.state.value.map((item) => ({
                value: item.id,
                label: item.title ?? t("campaign.untitled"),
              }))
            : []),
        ];
  return (
    <PageBackContext value={back}>
      <PageFrame variant="wide" data-shortlist-page="">
        {online ? null : <Notice tone="warning">{tAccount("offline")}</Notice>}
        <PageHeader
          title={ready === null ? t("list.title") : ready.list.name}
          badges={
            ready === null ? undefined : (
              <InlineEdit
                field={{ kind: "text", maxLength: SHORTLIST_NAME_MAX }}
                value={ready.list.name}
                label={t("lists.form.name")}
                editLabel={t("list.rename")}
                saveLabel={t("list.edit.save")}
                cancelLabel={t("list.delete.cancel")}
                validate={nameProblemText}
                onSave={saveName}
                data-edit="name"
              />
            )
          }
          lead={
            ready === null ? undefined : (
              <span className={LEAD_CLASSES}>
                <LockIcon aria-hidden="true" className={LEAD_ICON_CLASSES} />
                <span>{t("list.summary", { count: ready.list.count })}</span>
              </span>
            )
          }
          meta={
            ready === null ? undefined : (
              <InlineEdit
                field={{ kind: "select", options: campaignOptions }}
                value={ready.list.campaignId ?? ""}
                label={t("list.edit.campaign")}
                editLabel={t("list.changeCampaign")}
                saveLabel={t("list.edit.save")}
                cancelLabel={t("list.delete.cancel")}
                reading={(pencil) => (
                  <>
                    <span data-list-campaign="">
                      {ready.list.campaignId === null
                        ? t("lists.noCampaign")
                        : t("lists.campaign", {
                            title: campaignTitleOf(
                              ready.list.campaignId,
                              campaigns.state,
                              t("lists.campaignOther"),
                              t("campaign.untitled"),
                            ),
                          })}
                    </span>
                    {pencil}
                  </>
                )}
                onSave={saveCampaign}
                data-edit="campaign"
              />
            )
          }
        />
        {state.phase === "loading" ? (
          <Skeleton
            shape="card"
            count={6}
            label={t("lists.loading")}
            className={SEARCH_SKELETON_CLASSES}
            data-state="loading"
          />
        ) : null}
        {state.phase === "failed" ? (
          <div className="flex flex-col gap-4">
            <ErrorNotice>
              <span data-state="failed">{t("lists.failed")}</span>
            </ErrorNotice>
            <div>
              <Button variant="secondary" onClick={detail.reload}>
                {t("failed.retry")}
              </Button>
            </div>
          </div>
        ) : null}
        {state.phase === "gone" ? (
          <EmptyState
            kind="empty"
            title={t("list.gone")}
            action={
              <Link
                href={memberPageHref("advertiserShortlists", locale)}
                className={buttonClasses("secondary")}
              >
                {t("list.back")}
              </Link>
            }
            data-state="gone"
          />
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
        {ready === null ? null : (
          <>
            <Creators
              listId={id}
              items={ready.items}
              detail={detail}
              onSignedOut={onSignedOut}
            />
            <SelectionRequestBlock
              list={ready.list}
              creatorCount={ready.items.length}
              campaigns={campaigns.state}
              onSignedOut={onSignedOut}
            />
            <DeleteList
              onDelete={async () => {
                const outcome = await detail.deleteList();
                if (outcome.kind === "ok") {
                  announce(t("list.announce.deleted"));
                  router.push(memberPageHref("advertiserShortlists", locale));
                }
                return outcome;
              }}
            />
          </>
        )}
      </PageFrame>
    </PageBackContext>
  );
}

/** A pause of the length of the fade of a card, none when the member asked for less motion. */
function leavePause(): Promise<void> {
  const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  return new Promise((resolve) => setTimeout(resolve, still ? 0 : LEAVE_MS));
}

/** The creators of the list: its cards or its table, or the state of a list that holds none (E09.2-S07 to S17). */
function Creators({
  listId,
  items,
  detail,
  onSignedOut,
}: {
  listId: string;
  items: readonly ShortlistItem[];
  detail: ShortlistDetail;
  onSignedOut: () => void;
}) {
  const t = useTranslations("creatorSearch");
  const locale = useLocale() as AppLocale;
  const announce = useAnnouncer();
  const labels = useSearchLabels();
  const wide = useMinBreakpoint("md");
  const [view, setView] = useState<ListView>("cards");
  const figuresBase = useId();
  const cards = useMemo(
    () => items.map((item) => ({ creator: item.creator })),
    [items],
  );
  const visuals = useCardVisuals(cards, onSignedOut);
  const place = { query: EMPTY_QUERY, page: 1, listId };
  const addLink = searchHref(locale, place);
  const profileOf = (alias: string) =>
    `/${locale}${profileHref(alias, locale, place)}`;

  if (items.length === 0) {
    return (
      <EmptyState
        kind="empty"
        title={t("list.empty")}
        action={
          <Link
            href={addLink}
            className={buttonClasses("primary")}
            data-add-from-search=""
          >
            {t("list.addFromSearch")}
          </Link>
        }
        data-state="no_items"
      />
    );
  }

  /** The card goes after the answer; the focus passes to the next card, else to the way back to the search (CA06). */
  async function remove(
    alias: string,
    leave: (alias: string) => Promise<void>,
  ): Promise<SelectionOutcome> {
    const index = items.findIndex((item) => item.creator.alias === alias);
    const next = items[index + 1] ?? items[index - 1];
    const outcome = await detail.remove(alias, leave);
    if (outcome.kind === "ok") {
      announce(t("list.announce.removed", { alias }));
      requestAnimationFrame(() => {
        const target =
          next === undefined
            ? document.querySelector<HTMLElement>("[data-add-from-search]")
            : document.querySelector<HTMLElement>(
                `[data-shortlist-item="${CSS.escape(next.creator.alias)}"] [data-photo-heart]`,
              );
        target?.focus();
      });
    }
    return outcome;
  }

  const showTable = wide && view === "table";
  const rows: ComparisonRow[] = showTable
    ? items.map((item) => {
        const row = comparisonRowOf(
          item,
          labels,
          visuals.images,
          visuals.failed,
        );
        return tableRowOf(
          row,
          profileOf(row.alias),
          `${figuresBase}-${row.alias}`,
        );
      })
    : [];
  return (
    <>
      <div className={SHORTLIST_TOOLS_CLASSES}>
        <ActionLink href={addLink} data-add-from-search="">
          <PlusIcon
            aria-hidden="true"
            className="inline size-(--size-icon-sm) align-text-bottom"
          />{" "}
          {t("list.addFromSearch")}
        </ActionLink>
        {wide ? (
          <SegmentedControl
            kind="radio"
            label={t("list.view.label")}
            options={[
              { value: "cards", label: t("list.view.cards") },
              { value: "table", label: t("list.view.table") },
            ]}
            value={view}
            onChange={(value) => setView(value === "table" ? "table" : "cards")}
            data-list-view=""
          />
        ) : null}
      </div>
      {showTable ? (
        <ComparisonTable
          label={t("list.table.caption")}
          caption={t("list.table.caption")}
          columns={[
            { id: "creator", label: t("list.table.creator") },
            { id: "network", label: t("list.table.mainNetwork") },
            { id: "followers", label: t("list.table.followers") },
            { id: "rhythm", label: t("list.table.rhythm") },
            { id: "comments", label: t("list.table.comments") },
            { id: "country", label: t("list.table.country") },
            { id: "topic", label: t("list.table.topic") },
            { id: "note", label: t("list.table.note") },
          ]}
          rows={rows}
          notServedLabel={t("list.table.notServed")}
        />
      ) : (
        <ul aria-label={t("list.members")} className={SEARCH_GRID_CLASSES}>
          {items.map((item) => (
            <li
              key={item.creator.alias}
              data-shortlist-item={item.creator.alias}
            >
              <ItemCard
                item={item}
                href={profileOf(item.creator.alias)}
                visuals={visuals}
                detail={detail}
                onRemove={remove}
              />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

/** A row of the table: the cells say what the list serves, the dates of the figures once, in the followers' cell (RG49). */
function tableRowOf(
  row: ComparisonRowView,
  href: string,
  figuresId: string,
): ComparisonRow {
  const describedBy = row.followers === null ? undefined : figuresId;
  return {
    id: row.alias,
    lead: { href, name: row.name, picture: row.picture },
    cells: [
      {
        content:
          row.network === null ? null : (
            <>
              <span className={COMPARISON_STRONG_CLASSES}>
                {row.network.name}
              </span>
              {row.network.badge === null ? null : (
                <span className={`block ${COMPARISON_SECONDARY_CLASSES}`}>
                  {row.network.badge}
                </span>
              )}
            </>
          ),
      },
      {
        content:
          row.followers === null ? null : (
            <>
              <span className={COMPARISON_STRONG_CLASSES}>
                {row.followers.band}
              </span>
              <span
                id={figuresId}
                className={`block ${COMPARISON_SECONDARY_CLASSES}`}
              >
                {row.followers.figures}
              </span>
            </>
          ),
      },
      { content: row.rhythm, describedBy },
      { content: row.comments, describedBy },
      { content: row.country },
      { content: row.topic },
      { content: row.note, wraps: true },
    ],
  };
}

/**
 * One creator of the list (C31 `shortlist`): the first visual alone, the heart that takes it out of the list (nothing
 * reaches the creator, D45), its note under it. The card fades out once the API answered; a refusal is said under it.
 */
function ItemCard({
  item,
  href,
  visuals,
  detail,
  onRemove,
}: {
  item: ShortlistItem;
  href: string;
  visuals: CardVisuals;
  detail: ShortlistDetail;
  onRemove: (
    alias: string,
    leave: (alias: string) => Promise<void>,
  ) => Promise<SelectionOutcome>;
}) {
  const t = useTranslations("creatorSearch");
  const announce = useAnnouncer();
  const labels = useSearchLabels();
  const { alias } = item.creator;
  const view = useMemo(() => itemCardViewOf(item, labels), [item, labels]);
  const media = itemMediaOf(item, visuals.images, visuals.failed);
  const [phase, setPhase] = useState<"idle" | "busy" | "leaving">("idle");
  const [failure, setFailure] = useState<SelectionFailure | null>(null);

  async function press() {
    if (phase !== "idle") {
      return;
    }
    setPhase("busy");
    setFailure(null);
    const outcome = await onRemove(alias, async () => {
      setPhase("leaving");
      await leavePause();
    });
    if (outcome.kind === "refused") {
      setPhase("idle");
      setFailure(outcome.failure);
      announce(t(`shortlist.refusal.${outcome.failure}`));
    }
  }

  const lines = [
    view.headline,
    view.context,
    view.network === null ? null : (
      <>
        {view.network.text}
        <span className="sr-only">
          {CARD_SEPARATOR}
          {view.network.figures}
        </span>
      </>
    ),
  ].filter((line) => line !== null);
  return (
    <PhotoCard
      variant="shortlist"
      href={href}
      media={media}
      badge={
        view.label === null
          ? undefined
          : { label: view.label.text, tone: view.label.tone }
      }
      name={view.name}
      verified={
        view.verifiedName === null ? undefined : { label: view.verifiedName }
      }
      lines={lines}
      saved
      onToggleSave={() => void press()}
      saveLabel={t("card.selectionName", { alias })}
      saving={phase === "busy"}
      leaving={phase === "leaving"}
      refusal={failure === null ? undefined : t(`shortlist.refusal.${failure}`)}
      note={
        <ShortlistNote
          alias={alias}
          note={item.note}
          save={detail.note}
          discard={phase === "leaving"}
        />
      }
      data-remove-item={alias}
    />
  );
}

/** « Gérer la sélection »: a fold, then a button, then a sentence and two choices; deleting tells no creator (D45). */
function DeleteList({
  onDelete,
}: {
  onDelete: () => Promise<SelectionOutcome>;
}) {
  const t = useTranslations("creatorSearch");
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<SelectionFailure | null>(null);
  const cancel = useRef<HTMLButtonElement | null>(null);
  const opener = useRef<HTMLButtonElement | null>(null);
  const backToOpener = useRef(false);

  // the focus goes to « Annuler » when the confirmation opens, and back to the button when it folds
  useEffect(() => {
    if (asking) {
      cancel.current?.focus();
    } else if (backToOpener.current) {
      backToOpener.current = false;
      opener.current?.focus();
    }
  }, [asking]);

  async function confirm() {
    if (busy) {
      return;
    }
    setBusy(true);
    setFailure(null);
    const outcome = await onDelete();
    setBusy(false);
    if (outcome.kind === "refused") {
      setFailure(outcome.failure);
    }
  }

  return (
    <div className={SHORTLIST_MANAGE_CLASSES}>
      <Disclosure
        variant="danger"
        summary={t("list.manage")}
        data-delete-zone=""
      >
        {asking ? (
          <InnerPanel>
            <p data-delete-confirm="" className="text-md text-text-primary">
              {t("list.delete.confirm")}
            </p>
            <div className={CARD_ACTION_ROW_CLASSES}>
              <Button
                variant="danger"
                aria-disabled={busy}
                data-delete-confirmed=""
                onClick={() => void confirm()}
              >
                {t("list.delete.yes")}
              </Button>
              <Button
                ref={cancel}
                variant="secondary"
                onClick={() => {
                  backToOpener.current = true;
                  setAsking(false);
                }}
              >
                {t("list.delete.cancel")}
              </Button>
            </div>
          </InnerPanel>
        ) : (
          <div>
            <Button
              ref={opener}
              variant="secondary"
              data-delete-list=""
              onClick={() => setAsking(true)}
            >
              {t("list.delete.action")}
            </Button>
          </div>
        )}
        {failure === null ? null : (
          <ErrorNotice>
            <span data-selection-failure={failure}>
              {t(`shortlist.refusal.${failure}`)}
            </span>
          </ErrorNotice>
        )}
      </Disclosure>
    </div>
  );
}
