"use client";

// "Campagnes" of a creator, the campaign search E08.1 (docs/mvp/17 §5.5 as RUG-00 amends it, D98; 11 RG13 to RG36, RG36
// as D129 amends it; D11, D48, D78; D129 (3), which amends D87 (a); jalons/rug, commit 08), in the style of the brand's
// creator search (M4, CreatorSearchScreen): the criteria are the address's (a reload and the back button read them),
// set in a bar of pills (C30) — the active criteria as chips each retired by its cross, « Mes thématiques » and « Mes
// réseaux » (the creator's own declared values, named on the pill once on, RG31; off on arrival, drawn only when the
// profile declares some), « Pays » (the dialog on its group), « Produit envoyé » (a toggle) — and in the dialog of all
// the criteria (C28, FeedFiltersDialog). The band says the count of open campaigns (RG35), announced at each change,
// and the sort « Trier par » (two sorts, `recent` first, RG33); the grid holds the cards C48 (the whole card the zone of
// its one link, the title an `h2` around it, E08-Q9; the greyed cards of the campaigns whose applications closed within
// the last days, their state in words and no link, RG26); the foot says « Page n sur N » and offers every number
// (ResultsPager, D103; RG36 amended: pages explicit, never an endless scroll), a page chosen taking the focus to the top
// of the results. States: loading (the skeletons of the cards), empty without a criterion (what a creator can do),
// empty under criteria (RG30: their count named, a way to remove them), a page past the last, the grid, unreadable,
// read too soon and refused (a suspended profile). The list, its filtering, its order, its count and its pages are the
// API's: nothing here ranks, filters or counts, and no amount, range or net is shown (CLAUDE.md §2, D48, D78). The page
// is the one a brand reads as "Mes campagnes"; the screen follows the real role (CampaignsScreen).
import type { CampaignPhoto } from "@influx/contracts/campaign";
import type { OpenCampaignsResponse } from "@influx/contracts/open-campaigns";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useOnline } from "@/components/auth/use-online";
import { useMember } from "@/components/member/member-context";
import { useAnnouncer } from "@/components/member/ui/Announcer";
import { Button } from "@/components/member/ui/Button";
import { EmptyState } from "@/components/member/ui/EmptyState";
import { FeedCard } from "@/components/member/ui/FeedCard";
import { FilterBar, type FilterPill } from "@/components/member/ui/FilterBar";
import {
  PhotoNetworks,
  distinctCodes,
  type PhotoNetwork,
} from "@/components/member/PhotoNetworks";
import { Notice } from "@/components/member/ui/Notice";
import { PageHeader } from "@/components/member/ui/PageHeader";
import { Skeleton } from "@/components/member/ui/Skeleton";
import { buttonClasses } from "@/components/member/ui/button-classes";
import {
  FILTER_SELECT_CLASSES,
  FILTER_SELECT_ICON_CLASSES,
  FILTER_SELECT_WRAPPER_CLASSES,
} from "@/components/member/ui/filter-bar-classes";
import { ResultsPager } from "@/components/creator-search/ResultsPager";
import { pillLabelOf } from "@/components/creator-search/creator-search-view";
import { useResultsFocus } from "@/components/creator-search/use-results-focus";
import { cn } from "@/components/ui/class-names";
import {
  ChevronDownIcon,
  MegaphoneIcon,
  SearchIcon,
} from "@/components/ui/icons";
import { Link, useRouter } from "@/i18n/navigation";
import type { AppLocale } from "@/i18n/routing";
import {
  CAMPAIGN_PAGE,
  CAMPAIGNS_PAGE,
  memberPageHref,
  memberPagePath,
} from "@/lib/member-paths";
import {
  FEED_ACTIONS_CLASSES,
  FEED_BAND_CLASSES,
  FEED_BAND_MAIN_CLASSES,
  FEED_CONTEXT_CLASSES,
  FEED_COUNT_CLASSES,
  FEED_FOCUS_TARGET_CLASSES,
  FEED_GRID_CLASSES,
  FEED_INLINE_FIELD_CLASSES,
  FEED_RESULTS_CELL_CLASSES,
  FEED_RESULTS_SECTION_CLASSES,
  FEED_SCREEN_CLASSES,
  FEED_SKELETON_CLASSES,
} from "./campaign-classes";
import { previewLabelsOf } from "./campaign-preview-labels";
import type { PreviewLabels } from "./campaign-preview-view";
import { civilDayOf } from "./campaign-view";
import { feedCardMetaOf } from "./feed-card-meta";
import { FeedFiltersDialog, type FeedDialogFocus } from "./FeedFiltersDialog";
import {
  readOpenCampaignBrandLogo,
  readOpenCampaignPhoto,
} from "./open-campaigns-api";
import {
  feedAddressParamsOf,
  feedCardViewOf,
  feedCriteriaCountOf,
  feedCriteriaOf,
  feedKeyOf,
  feedListOf,
  feedResultKindOf,
  feedValueLabel,
  ownPillOn,
  sortOf,
  toggledOwn,
  toggledProductSent,
  withoutFeedCriterion,
  FEED_SORTS,
  type FeedAddress,
  type FeedCardView,
  type FeedFailure,
  type FeedQuery,
} from "./open-campaigns-view";
import { useCampaignPhotoSources } from "./use-campaign-photo-sources";
import { useFeedSources } from "./use-feed-sources";
import { useOpenCampaigns } from "./use-open-campaigns";

/** The six skeletons of a page being read, in the grid of the cards (as the brand's search, 17 §4.4). */
const SKELETON_COUNT = 6;

/** The separator of the values a pill of the creator's own values names. */
const VALUES_JOIN = ", ";

/** The dialog of the criteria: closed, or open (on the group of the pill « Pays » that opened it). */
type DialogState = { open: boolean; focus: FeedDialogFocus | null };

export function CampaignFeedScreen({ query, page }: FeedAddress) {
  const t = useTranslations("campaign");
  const tBrand = useTranslations("brandProfile");
  const tAccount = useTranslations("account");
  const locale = useLocale() as AppLocale;
  const router = useRouter();
  const online = useOnline();
  const announce = useAnnouncer();
  const { signedOut } = useMember();
  const search = useOpenCampaigns({
    address: { query, page },
    onSignedOut: () => signedOut(null),
    // the search was shown: the address takes its criteria, its sort and its page
    onApplied: (next) =>
      router.replace(
        `${memberPageHref(CAMPAIGNS_PAGE, locale)}${feedAddressParamsOf(next.query, next.page)}`,
      ),
  });
  const { state, shown } = search;
  const sources = useFeedSources();
  const [dialog, setDialog] = useState<DialogState>({
    open: false,
    focus: null,
  });
  const labels = useMemo(
    () => previewLabelsOf(t, tBrand, locale),
    [t, tBrand, locale],
  );
  const filters = shown.query.filters;
  const criteriaCount = feedCriteriaCountOf(filters);
  const shownKey = feedKeyOf(shown);
  const { countRef, startRef, expectFocusAt } = useResultsFocus({
    addressKey: shownKey,
    settled: state.phase !== "loading",
  });

  const apply = (
    next: FeedQuery,
    nextPage = 1,
    options: { moveFocus?: boolean } = {},
  ) => {
    const address = { query: next, page: nextPage };
    if (dialog.open || options.moveFocus === true) {
      // the dialog closes with this application: the focus must not fall on <body>; a page chosen at the foot takes it
      // to the top of its results, the button pressed being as far from them as the page is long
      expectFocusAt(feedKeyOf(address), { force: options.moveFocus === true });
    }
    setDialog({ open: false, focus: null });
    search.apply(address);
  };
  const applyFilters = (next: FeedQuery["filters"]) =>
    apply({ ...shown.query, filters: next });

  // The count is announced at each change of the search (E08.1-CA02): the first page, a criterion, a sort; a page chosen
  // at the foot says its own number instead.
  const response = state.phase === "ready" ? state.response : null;
  const queryKey = feedAddressParamsOf(shown.query);
  const told = useRef<string | null>(null);
  useEffect(() => {
    if (response === null) {
      return;
    }
    const previous = told.current;
    told.current = `${queryKey}|${response.page}`;
    if (previous === told.current) {
      return;
    }
    if (previous !== null && previous.startsWith(`${queryKey}|`)) {
      announce(
        t("feed.pageAnnounce", {
          page: response.page,
          total: response.pageCount,
        }),
      );
    } else if (response.total > 0) {
      announce(t("feed.count", { count: response.total }));
    }
  }, [announce, queryKey, response, t]);

  // The pills (C30): the criteria on, each retired by its cross (those a pill names stay on the pill); the creator's own
  // values; « Pays », which opens the dialog on its group; the toggle « Produit envoyé ».
  const own = sources.own;
  const topicsOn = own !== null && ownPillOn(filters, "topics", own.topics);
  const networksOn =
    own !== null && ownPillOn(filters, "networks", own.networks);
  const criteria = feedCriteriaOf(filters, labels, {
    country: (name) => t("feed.criteria.country", { country: name }),
    canApply: t("feed.criteria.canApply"),
    productSent: t("feed.filters.productSent"),
  }).filter(
    (criterion) =>
      criterion.key !== "productSent" &&
      !(criterion.key === "topics" && topicsOn) &&
      !(criterion.key === "networks" && networksOn),
  );
  const ownPill = (
    key: "topics" | "networks",
    values: readonly string[],
    on: boolean,
  ): FilterPill[] => {
    if (values.length === 0) {
      return [];
    }
    const named = values
      .map((code) => feedValueLabel(key, code, labels))
      .join(VALUES_JOIN);
    return [
      {
        id: `own:${key}`,
        label:
          key === "topics"
            ? on
              ? t("feed.filters.myTopicsOn", { values: named })
              : t("feed.filters.myTopics")
            : on
              ? t("feed.filters.myNetworksOn", { values: named })
              : t("feed.filters.myNetworks"),
        active: on,
        onToggle: () => applyFilters(toggledOwn(filters, key, values)),
      },
    ];
  };
  const countries = feedListOf(filters, "audienceCountries").length;
  const pills: FilterPill[] = [
    ...criteria.map((criterion) => ({
      id: criterion.id,
      label: criterion.label,
      active: true,
      onClear: () => applyFilters(withoutFeedCriterion(filters, criterion)),
      clearLabel: t("feed.criteria.remove", { label: criterion.label }),
    })),
    ...ownPill("topics", own?.topics ?? [], topicsOn),
    ...ownPill("networks", own?.networks ?? [], networksOn),
    {
      id: "open:country",
      label: pillLabelOf(t("feed.filters.country"), countries),
      active: countries > 0,
      onOpen: () => setDialog({ open: true, focus: "audienceCountries" }),
      expanded: dialog.open && dialog.focus === "audienceCountries",
    },
    {
      id: "toggle:productSent",
      label: t("feed.filters.productSent"),
      active: filters.productSent === true,
      onToggle: () => applyFilters(toggledProductSent(filters)),
    },
  ];

  // The feed holds no open campaign and no criterion narrows it: the bar and the band have nothing to act on (mockup).
  const bareEmpty =
    response !== null && feedResultKindOf(response, filters) === "empty";

  return (
    <div className={FEED_SCREEN_CLASSES}>
      {online ? null : <Notice tone="warning">{tAccount("offline")}</Notice>}
      <PageHeader title={t("feed.title")} />
      {bareEmpty ? null : (
        <FilterBar
          label={t("feed.filters.title")}
          filtersButton={{
            label: t("feed.filters.open"),
            count: criteriaCount,
            countLabel: t("feed.filters.activeCount", {
              count: criteriaCount,
            }),
            onOpen: () => setDialog({ open: true, focus: null }),
            expanded: dialog.open && dialog.focus === null,
          }}
          pills={pills}
          data-feed-filters=""
        />
      )}
      <FeedFiltersDialog
        open={dialog.open}
        onClose={() => setDialog({ open: false, focus: null })}
        focus={dialog.focus}
        filters={filters}
        references={sources.references}
        labels={labels}
        onApply={applyFilters}
        onReload={sources.reload}
      />
      <section
        aria-label={t("feed.title")}
        className={FEED_RESULTS_SECTION_CLASSES}
      >
        {bareEmpty ? null : (
          <div className={FEED_BAND_CLASSES}>
            <div className={FEED_BAND_MAIN_CLASSES}>
              {response === null ? null : (
                <p
                  ref={countRef}
                  tabIndex={-1}
                  data-feed-count={response.total}
                  className={cn(FEED_COUNT_CLASSES, FEED_FOCUS_TARGET_CLASSES)}
                >
                  {t("feed.count", { count: response.total })}
                </p>
              )}
              <div className={FEED_CONTEXT_CLASSES}>
                <SortControl
                  query={shown.query}
                  onChange={(sort) => {
                    announce(
                      t("feed.sort.announce", { sort: t(`feed.sort.${sort}`) }),
                    );
                    apply({ ...shown.query, sort });
                  }}
                />
              </div>
            </div>
          </div>
        )}
        <div
          ref={startRef}
          tabIndex={-1}
          data-results-start=""
          className={FEED_RESULTS_CELL_CLASSES}
        >
          <FeedBody
            search={search}
            labels={labels}
            criteriaCount={criteriaCount}
            onApply={apply}
            locale={locale}
          />
        </div>
      </section>
    </div>
  );
}

/** « Trier par » (RG33), named on the screen: the short words shown, the whole ones naming the choice (E08-Q2). */
function SortControl({
  query,
  onChange,
}: {
  query: FeedQuery;
  onChange: (sort: FeedQuery["sort"]) => void;
}) {
  const t = useTranslations("campaign");
  return (
    <label className={FEED_INLINE_FIELD_CLASSES}>
      {t("feed.sort.label")}
      <span className={FILTER_SELECT_WRAPPER_CLASSES}>
        <select
          id="feed-sort"
          name="feedSort"
          aria-label={t("feed.sort.label")}
          value={query.sort}
          onChange={(event) => onChange(sortOf(event.target.value))}
          className={FILTER_SELECT_CLASSES}
        >
          {FEED_SORTS.map((sort) => (
            <option
              key={sort}
              value={sort}
              aria-label={
                sort === "deadline" ? t("feed.sort.deadline") : undefined
              }
            >
              {sort === "deadline"
                ? t("feed.sort.deadlineShort")
                : t(`feed.sort.${sort}`)}
            </option>
          ))}
        </select>
        <ChevronDownIcon
          aria-hidden="true"
          className={FILTER_SELECT_ICON_CLASSES}
        />
      </span>
    </label>
  );
}

/** What the zone of the results shows, from the state of the search (17 §5.5 and RG30). */
function FeedBody({
  search,
  labels,
  criteriaCount,
  onApply,
  locale,
}: {
  search: ReturnType<typeof useOpenCampaigns>;
  labels: PreviewLabels;
  criteriaCount: number;
  onApply: (
    query: FeedQuery,
    page?: number,
    options?: { moveFocus?: boolean },
  ) => void;
  locale: AppLocale;
}) {
  const t = useTranslations("campaign");
  const { state, shown, retry } = search;
  const clearFilters = () => onApply({ ...shown.query, filters: {} });

  const failureText = (
    failure: FeedFailure,
    retryAfterSeconds: number | null,
  ): string => {
    switch (failure) {
      case "forbidden":
        return t("feed.forbidden");
      case "rate_limited":
        return retryAfterSeconds === null
          ? t("feed.rateLimited")
          : t("feed.rateLimitedWait", { seconds: retryAfterSeconds });
      case "page_cap":
        return t("feed.capReached");
      default:
        return t("feed.unavailable");
    }
  };

  if (state.phase === "loading") {
    return (
      <Skeleton
        shape="card"
        count={SKELETON_COUNT}
        label={t("feed.loading")}
        data-feed-loading=""
        className={FEED_SKELETON_CLASSES}
      />
    );
  }
  if (state.phase === "failed") {
    if (state.failure === "page_cap") {
      return (
        <Notice
          tone="info"
          action={
            <Button variant="secondary" onClick={() => onApply(shown.query, 1)}>
              {t("feed.backToFirst")}
            </Button>
          }
        >
          <span data-state="page_cap">{t("feed.capReached")}</span>
        </Notice>
      );
    }
    return (
      <EmptyState
        kind="error"
        title={failureText(state.failure, state.retryAfterSeconds)}
        action={
          state.failure === "forbidden" ? undefined : (
            <div className={FEED_ACTIONS_CLASSES}>
              <Button variant="secondary" onClick={retry}>
                {t("feed.retry")}
              </Button>
              {/* a criterion the API refused (a code no longer known) is retried in vain: it can be taken away */}
              {criteriaCount > 0 ? (
                <Button variant="text" onClick={clearFilters}>
                  {t("feed.empty.clearFilters")}
                </Button>
              ) : null}
            </div>
          )
        }
        data-state={state.failure}
      />
    );
  }

  const { response } = state;
  switch (feedResultKindOf(response, shown.query.filters)) {
    case "empty":
      return (
        <EmptyState
          kind="empty"
          icon={MegaphoneIcon}
          title={t("feed.empty.title")}
          body={t("feed.empty.text")}
          action={
            <Link
              href={memberPageHref("accountProfile", locale)}
              className={buttonClasses("secondary")}
            >
              {t("feed.empty.profileLink")}
            </Link>
          }
          data-feed-empty=""
        />
      );
    case "empty_filtered":
      // RG30: the criteria named by their count, never « no campaign exists »; each chip retires one, this all
      return (
        <EmptyState
          kind="filtered"
          icon={SearchIcon}
          title={t("feed.empty.filtered", { count: criteriaCount })}
          action={
            <Button variant="secondary" onClick={clearFilters}>
              {t("feed.empty.clearFilters")}
            </Button>
          }
          live
          data-feed-empty="filtered"
        />
      );
    case "past_the_end":
      return (
        <EmptyState
          kind="empty"
          title={t("feed.endOfResults")}
          action={
            <Button variant="secondary" onClick={() => onApply(shown.query, 1)}>
              {t("feed.backToFirst")}
            </Button>
          }
          data-state="end_of_results"
        />
      );
    case "cards":
      return (
        <FeedResults
          response={response}
          labels={labels}
          locale={locale}
          onPage={(n) => onApply(shown.query, n, { moveFocus: true })}
        />
      );
  }
}

/** The cards of a page, the cap said when it hides cards (RG21), and « Page n sur N » (ResultsPager, D103). */
function FeedResults({
  response,
  labels,
  locale,
  onPage,
}: {
  response: OpenCampaignsResponse;
  labels: PreviewLabels;
  locale: AppLocale;
  onPage: (page: number) => void;
}) {
  const t = useTranslations("campaign");
  const cards = useMemo(() => {
    const today = civilDayOf(new Date());
    return response.items.map((card) => ({
      view: feedCardViewOf(
        card,
        labels,
        (countries) => t("feed.card.countries", { countries }),
        today,
      ),
      // the first photo of the campaign alone (D99): the card of the API carries no more
      photos: card.campaign.photos,
      networks: distinctCodes(
        card.campaign.deliverables.map((line) => line.networkCode),
      ).map((code) => ({
        code,
        name: labels.option("reference.network", code),
      })),
    }));
  }, [response, labels, t]);
  return (
    <>
      <ul aria-label={t("feed.title")} className={FEED_GRID_CLASSES}>
        {cards.map(({ view, photos, networks }) => (
          <li key={view.id} className="flex">
            <OpenCampaignCard
              view={view}
              photos={photos}
              networks={networks}
              locale={locale}
            />
          </li>
        ))}
      </ul>
      {response.capReached ? (
        <Notice tone="info" announce={false}>
          {t("feed.capReached")}
        </Notice>
      ) : null}
      <ResultsPager
        page={response.page}
        pageCount={response.pageCount}
        onGo={onPage}
      />
    </>
  );
}

/**
 * One card C48 of the feed, in the anatomy of the photo card C31 (D131): the logo of its brand read once through its own
 * route (the name stands without it, its initials on the plate), the dated badge in words (S-2), the badge of the photo
 * (the days left when few, else « Nouvelle »), the delay or the greyed state (RG26).
 */
function OpenCampaignCard({
  view,
  photos,
  networks,
  locale,
}: {
  view: FeedCardView;
  /** The first photo of the campaign, `[]` without one (D99). */
  photos: readonly CampaignPhoto[];
  /** The networks asked for by the campaign's deliverables, each once. */
  networks: readonly PhotoNetwork[];
  locale: AppLocale;
}) {
  const t = useTranslations("campaign");
  const { signedOut } = useMember();
  const [logo, setLogo] = useState<string | undefined>(undefined);
  const { id, card } = view;
  useEffect(() => {
    if (!card.hasLogo) {
      return;
    }
    let current = true;
    void readOpenCampaignBrandLogo(id).then((result) => {
      if (current && result.kind === "ok" && result.data.logo !== null) {
        const { contentType, data } = result.data.logo;
        setLogo(`data:${contentType};base64,${data}`);
      }
    });
    return () => {
      current = false;
    };
  }, [id, card.hasLogo]);
  // A greyed card opens nothing: its photo is not asked (RG26), its ground stands in with the logo of its brand (D131).
  const [photo] = useCampaignPhotoSources(
    view.closed ? undefined : photos,
    (photoId) => readOpenCampaignPhoto(id, photoId),
    () => signedOut(null),
  );
  const { due, photoBadge } = view;
  const strong = (chunks: ReactNode) => <b>{chunks}</b>;
  return (
    <FeedCard
      photo={photo}
      // a listed photo not read yet keeps the plain ground: the stand-in would flash before it (D131 (4))
      photoPending={!view.closed && photos.length > 0 && photo === undefined}
      hues={view.photoHues}
      badge={
        photoBadge === null
          ? undefined
          : {
              kind: photoBadge.kind,
              label:
                photoBadge.kind === "closingSoon"
                  ? t("feed.card.badge.closingSoon", { days: photoBadge.days })
                  : t("feed.card.badge.new"),
            }
      }
      corner={
        <PhotoNetworks networks={networks} label={t("feed.card.networks")} />
      }
      href={memberPagePath(CAMPAIGN_PAGE, locale, id)}
      brand={card.brandName ?? ""}
      logo={logo}
      verified={card.badge === null ? undefined : { text: card.badge }}
      title={card.title ?? t("list.untitled")}
      titleLevel="h2"
      due={
        due === null
          ? card.deadline === null
            ? undefined
            : { label: t("feed.card.deadline", { date: card.deadline }) }
          : {
              label: due.soon
                ? t.rich("feed.card.daysLeftSoon", {
                    days: due.days,
                    b: strong,
                  })
                : t.rich("feed.card.daysLeft", { days: due.days, b: strong }),
              soon: due.soon,
            }
      }
      meta={feedCardMetaOf(card)}
      closed={view.closed ? t("feed.closed") : undefined}
      className="w-full"
      data-feed-id={id}
    />
  );
}
