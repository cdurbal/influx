"use client";

// M4, « Créateurs » of a brand (docs/mvp/10 RG1, RG2, RG6, RG41, RG42, RG44, RG50, RG51 to RG64; 17 §4.4, §7.1; D38,
// D45, D48, D78, D88, D101; jalons/l3f, commit 10; jalons/ruh, lines 02 and 03): the anonymous search. The criteria are
// the address's (a reload, the back button and the request for a selection read them); they are set in a bar of pills
// (C30) and a dialog of all the criteria (C28). The results are photo cards (C31), summed up (P E02-Q8): the alias, the
// title, the topics and the audience country, the band of the main line with its source and date said to a screen
// reader, the dated icon of its badge, one label on the photo, « Proposé car » and, under the card, the note of
// vigilance; three visuals at most, the first read as the card is drawn, the second and third at the first gesture on
// its track (A §3). The heart adds to the active list or takes out of it (S20); the band says the tranche, the campaign,
// the sort and why it is no score (C26); the foot says « Page n sur N » and offers every number (ResultsPager, D103, never a count of results); below 1 024 px a bar « Ma
// sélection » is fixed over the bottom bar (C39). A gesture of application is one search, asked before the address
// follows it (use-creator-search.ts). The nine states (17 §4.4): loading (C09, six cards), below the threshold (C08,
// the same for 0 and for 4), closed (D38, C08, the criteria and the request stay), the brand's profile not published
// (C08), the bucket full and the error (C17 over the results kept), the cap of pages and an unusable campaign (C17),
// the results. The request to the team is reachable in each of them, at each width (RG61). The list, its order, its
// count in a band and the pages are the API's: nothing here ranks, filters or counts, and no number, amount, tariff or
// action of introduction exists on the screen (CLAUDE.md §2, D45, D48, D78). The page of a brand: any other role finds
// no such page (18 T14.3, T14.4).
import type { CreatorSearchCard } from "@influx/contracts/creator-search";
import { notFound } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { useOnline } from "@/components/auth/use-online";
import { useMember } from "@/components/member/member-context";
import { ActionLink } from "@/components/member/ui/ActionLink";
import { useAnnouncer } from "@/components/member/ui/Announcer";
import { Button } from "@/components/member/ui/Button";
import { CounterBadge } from "@/components/member/ui/CounterBadge";
import { Disclosure } from "@/components/member/ui/Disclosure";
import { EmptyState } from "@/components/member/ui/EmptyState";
import { FilterBar, type FilterPill } from "@/components/member/ui/FilterBar";
import { Notice } from "@/components/member/ui/Notice";
import { PageHeader } from "@/components/member/ui/PageHeader";
import { PhotoCard } from "@/components/member/ui/PhotoCard";
import { PHOTO_CARD_NETWORKS_CLASSES } from "@/components/member/ui/photo-card-classes";
import { NetworkLogos } from "@/components/member/NetworkLogos";
import {
  PhotoNetworks,
  distinctCodes,
  type PhotoNetwork,
} from "@/components/member/PhotoNetworks";
import { Skeleton } from "@/components/member/ui/Skeleton";
import { MobileActionBar } from "@/components/member/ui/StickyAside";
import { buttonClasses } from "@/components/member/ui/button-classes";
import {
  FILTER_SELECT_CLASSES,
  FILTER_SELECT_ICON_CLASSES,
  FILTER_SELECT_WRAPPER_CLASSES,
} from "@/components/member/ui/filter-bar-classes";
import { ErrorNotice } from "@/components/ui/ErrorNotice";
import { cn } from "@/components/ui/class-names";
import {
  ChevronDownIcon,
  CircleAlertIcon,
  HeartIcon,
  SearchIcon,
  SparklesIcon,
} from "@/components/ui/icons";
import { Link, useRouter } from "@/i18n/navigation";
import type { AppLocale } from "@/i18n/routing";
import { memberPageHref } from "@/lib/member-paths";
import {
  SEARCH_BAND_CLASSES,
  SEARCH_BAND_MAIN_CLASSES,
  SEARCH_CONTEXT_CLASSES,
  SEARCH_COUNT_CLASSES,
  SEARCH_FOCUS_TARGET_CLASSES,
  SEARCH_HEART_ICON_CLASSES,
  SEARCH_CAMPAIGN_FIELD_CLASSES,
  SEARCH_CAMPAIGN_SELECT_CLASSES,
  SEARCH_CAMPAIGN_WRAPPER_CLASSES,
  SEARCH_INLINE_FIELD_CLASSES,
  SEARCH_REQUEST_HEAD_CLASSES,
  SEARCH_REQUEST_ICON_CLASSES,
  SEARCH_RESULT_CLASSES,
  SEARCH_RESULTS_CELL_CLASSES,
  SEARCH_RESULTS_GRID_CLASSES,
  SEARCH_RESULTS_SECTION_CLASSES,
  SEARCH_RESULTS_SKELETON_CLASSES,
  SEARCH_SCREEN_CLASSES,
  SEARCH_SELECTION_LINK_CLASSES,
  SEARCH_SORT_EXPLAIN_CLASSES,
  SEARCH_SORT_EXPLAIN_TEXT_CLASSES,
  SEARCH_VIGILANCE_CLASSES,
  SEARCH_VIGILANCE_ICON_CLASSES,
  SEARCH_WIDENINGS_CLASSES,
  SELECTION_BAR_ACTIONS_CLASSES,
  SELECTION_BAR_REQUEST_CLASSES,
  SELECTION_BAR_TEXT_CLASSES,
} from "./creator-search-classes";
import {
  CARD_SEPARATOR,
  SEARCH_SORTS,
  addressParamsOf,
  audienceVerifiedOn,
  cardMediaOf,
  criteriaCountOf,
  criteriaOf,
  facetCountOf,
  pillLabelOf,
  queryKeyOf,
  searchCardViewOf,
  toggledAudienceVerified,
  waitOf,
  widenedQuery,
  wideningsOf,
  withoutCriterion,
  EMPTY_QUERY,
  type PillFacet,
  type ResultsScreen,
  type SearchLabels,
  type SearchQuery,
  type SearchScreen,
} from "./creator-search-view";
import { ResultsPager } from "./ResultsPager";
import { SearchFiltersDialog } from "./SearchFiltersDialog";
import {
  profileHref,
  requestHref,
  shortlistHref,
  type SearchPlace,
  type SelectionFailure,
} from "./shortlists-view";
import { useSearchCardVisuals } from "./use-card-visuals";
import { useCreatorSearch } from "./use-creator-search";
import { useResultsFocus } from "./use-results-focus";
import { useShortlists, type Selection } from "./use-shortlists";
import { useSearchLabels } from "./use-search-labels";
import {
  useOriginCampaigns,
  useSearchReferences,
  type OriginCampaign,
  type SourceState,
} from "./use-search-sources";
import { useTrackGesture } from "./use-track-gesture";

/** How an application is made: `moveFocus`, the gesture of the foot of the results, which takes its focus to the top. */
type ApplyOptions = { moveFocus?: boolean };

/** The time a track is still before the visual it shows is told (RUH R3b; `scrollend` is not everywhere). */
const TRACK_STOP_MS = 150;

/** The six skeletons of a page being read (17 §4.4, « chargement »; F0 Q4). */
const SKELETON_COUNT = 6;

/** The page of a brand; any other role finds a page that does not exist (18 T14.3, T14.4). */
export function CreatorSearchScreen({
  query,
  page,
  listId,
}: {
  query: SearchQuery;
  page: number;
  listId: string | null;
}) {
  const { me } = useMember();
  if (me.role !== "advertiser") {
    notFound();
  }
  return <CreatorSearchView query={query} page={page} listId={listId} />;
}

/** The request for a selection (RG61), carrying the criteria and the campaign (reprise): a button of a state. */
function RequestButton({ place }: { place: SearchPlace }) {
  const t = useTranslations("creatorSearch");
  const locale = useLocale();
  return (
    <Link
      href={requestHref(locale, place)}
      className={buttonClasses("primary")}
    >
      {t("request.link")}
    </Link>
  );
}

/** The dialog of the criteria: closed, or open (on the group of the pill that opened it, E02-Q11). */
type DialogState = { open: boolean; facet: PillFacet | null };

/** Where « Ma sélection » leads (A §1, B Q10): the active list, or « Mes sélections » when the brand has none. */
function selectionHrefOf(selection: Selection, locale: AppLocale): string {
  return selection.activeId === null
    ? memberPageHref("advertiserShortlists", locale)
    : shortlistHref(locale, selection.activeId);
}

function CreatorSearchView({
  query,
  page,
  listId,
}: {
  query: SearchQuery;
  page: number;
  listId: string | null;
}) {
  const t = useTranslations("creatorSearch");
  const tAccount = useTranslations("account");
  const locale = useLocale();
  const router = useRouter();
  const online = useOnline();
  const announce = useAnnouncer();
  const { signedOut } = useMember();
  const labels = useSearchLabels();
  const onSignedOut = () => signedOut(null);
  const {
    screen,
    retry,
    apply: search,
    current,
  } = useCreatorSearch({
    query,
    page,
    onSignedOut,
    // the search was answered: the address takes its criteria (the list of the brand is not a criterion)
    onApplied: (applied, appliedPage) =>
      router.replace(
        `${memberPageHref("advertiserCreators", locale)}${addressParamsOf(applied, appliedPage, listId)}`,
      ),
  });
  const selection = useShortlists({ preferredId: listId, onSignedOut });
  const shownQuery = current.query;
  const place: SearchPlace = { query: shownQuery, page: current.page, listId };
  const references = useSearchReferences();
  const campaigns = useOriginCampaigns();
  const [dialog, setDialog] = useState<DialogState>({
    open: false,
    facet: null,
  });

  const shown = shownResultsOf(screen);
  const addressKey = `${queryKeyOf(query)}|${page}`;
  const { countRef, startRef, expectFocusAt } = useResultsFocus({
    addressKey,
    settled: screen.kind !== "loading",
  });

  // A new tranche is said once by the region of the page (CA27): on an answer to another address, never as it opens.
  const band = shown?.countBand ?? null;
  const told = useRef<string | null>(null);
  useEffect(() => {
    if (band === null || screen.kind !== "results") {
      return;
    }
    // the key is the criteria's, not the page's: a page chosen at the foot says its own number below
    const key = `${queryKeyOf(query)}|${band}`;
    if (told.current !== null && told.current !== key) {
      announce(t(`bands.${band}`));
    }
    told.current = key;
  }, [announce, band, query, screen.kind, t]);

  // A page chosen at the foot is said once it is shown (ux-recette-3 §3): « Page 2 sur 5 affichée », never at the first
  // page of a search, nor when the criteria change.
  const shownPage = screen.kind === "results" ? screen.page : null;
  const shownPageCount = screen.kind === "results" ? screen.pageCount : null;
  const toldPage = useRef<string | null>(null);
  useEffect(() => {
    if (shownPage === null || shownPageCount === null) {
      return;
    }
    const criteriaKey = queryKeyOf(query);
    const previous = toldPage.current;
    toldPage.current = `${criteriaKey}|${shownPage}`;
    if (
      previous !== null &&
      previous !== toldPage.current &&
      previous.startsWith(`${criteriaKey}|`)
    ) {
      announce(
        t("results.pageAnnounce", { page: shownPage, total: shownPageCount }),
      );
    }
  }, [announce, query, shownPage, shownPageCount, t]);

  const apply = (
    next: SearchQuery,
    nextPage = 1,
    options: ApplyOptions = {},
  ) => {
    if (dialog.open || options.moveFocus === true) {
      // the dialog closes with this application: the focus must not fall on <body> (L3FU-2); a page chosen at the foot
      // takes it to the top of its results, the button pressed being as far from them as the page is long
      expectFocusAt(`${queryKeyOf(next)}|${nextPage}`, {
        force: options.moveFocus === true,
      });
    }
    setDialog({ open: false, facet: null });
    search(next, nextPage);
  };
  const openDialog = (facet: PillFacet | null) =>
    setDialog({ open: true, facet });
  const criteria = useMemo(
    () => criteriaOf(shownQuery.filters, labels),
    [shownQuery.filters, labels],
  );
  const criteriaCount = criteriaCountOf(shownQuery.filters);

  // The pills (C30): the criteria on, each retired by its cross; the three that open the dialog on their group; the
  // toggle « Audience vérifiée », pressed when the badge is among the criteria (its cross is the toggle itself).
  const pills: FilterPill[] = [
    ...criteria
      .filter(
        (criterion) =>
          criterion.id !== "F17:audience_verified" ||
          !audienceVerifiedOn(shownQuery.filters),
      )
      .map((criterion) => ({
        id: criterion.id,
        label: criterion.label,
        active: true,
        onClear: () => apply(withoutCriterion(shownQuery, criterion)),
        clearLabel: t("criteria.remove", { label: criterion.label }),
      })),
    ...(
      [
        ["F1", t("filters.topic")],
        ["F3", t("facets.F3")],
        ["F4", t("facets.F4")],
      ] as const
    ).map(([facet, name]) => {
      // on from one value applied, « Thématique · 2 » (ux-recette-3 §5); the chips of its values stay
      const applied = facetCountOf(shownQuery.filters, facet);
      return {
        id: `open:${facet}`,
        label: pillLabelOf(name, applied),
        active: applied > 0,
        onOpen: () => openDialog(facet),
        expanded: dialog.open && dialog.facet === facet,
      };
    }),
    {
      id: "toggle:audience_verified",
      label: t("filters.badge.audience_verified"),
      active: audienceVerifiedOn(shownQuery.filters),
      onToggle: () =>
        apply({
          ...shownQuery,
          filters: toggledAudienceVerified(shownQuery.filters),
        }),
    },
  ];

  const count = selection.active?.count ?? 0;
  const countLabel = String(count);

  return (
    <div className={SEARCH_SCREEN_CLASSES}>
      {online ? null : <Notice tone="warning">{tAccount("offline")}</Notice>}
      <PageHeader
        title={t("page.title")}
        actions={
          <ActionLink
            variant="go"
            chevron={false}
            href={`/${locale}${requestHref(locale, place)}`}
            className={SEARCH_REQUEST_HEAD_CLASSES}
          >
            <SparklesIcon
              aria-hidden="true"
              className={SEARCH_REQUEST_ICON_CLASSES}
            />
            {t("request.link")}
          </ActionLink>
        }
      />
      <FilterBar
        label={t("filters.title")}
        filtersButton={{
          label: t("filters.open"),
          count: criteriaCount,
          countLabel: String(criteriaCount),
          onOpen: () => openDialog(null),
          expanded: dialog.open && dialog.facet === null,
        }}
        pills={pills}
      />
      <SearchFiltersDialog
        open={dialog.open}
        onClose={() => setDialog({ open: false, facet: null })}
        focusFacet={dialog.facet}
        filters={shownQuery.filters}
        references={references.state}
        labels={labels}
        onApply={(filters) => apply({ ...shownQuery, filters })}
        onClear={() => apply({ ...shownQuery, filters: {} })}
        onReload={references.reload}
      />
      <section
        aria-label={t("results.title")}
        className={SEARCH_RESULTS_SECTION_CLASSES}
      >
        <div className={SEARCH_BAND_CLASSES}>
          <div className={SEARCH_BAND_MAIN_CLASSES}>
            {shown === null ? null : (
              <p
                ref={countRef}
                tabIndex={-1}
                data-count-band={shown.countBand}
                className={cn(
                  SEARCH_COUNT_CLASSES,
                  SEARCH_FOCUS_TARGET_CLASSES,
                )}
              >
                {t(`bands.${shown.countBand}`)}
              </p>
            )}
            <div className={SEARCH_CONTEXT_CLASSES}>
              <CampaignControl
                query={shownQuery}
                campaigns={campaigns.state}
                labels={labels}
                onChange={apply}
              />
              <SortControl
                query={shownQuery}
                labels={labels}
                onChange={apply}
              />
            </div>
          </div>
          <Link
            href={selectionHrefOf(selection, locale)}
            data-selection-link=""
            className={SEARCH_SELECTION_LINK_CLASSES}
          >
            <HeartIcon
              aria-hidden="true"
              className={SEARCH_HEART_ICON_CLASSES}
            />
            {t("selectionBar.title")}
            {selection.state.phase === "ready" ? (
              <CounterBadge count={count} label={countLabel} />
            ) : null}
          </Link>
        </div>
        {selection.state.phase === "failed" ? (
          <Notice
            tone="warning"
            action={
              <Button variant="secondary" size="sm" onClick={selection.reload}>
                {t("panel.retry")}
              </Button>
            }
          >
            <span data-selection-failure="unreadable">{t("panel.failed")}</span>
          </Notice>
        ) : null}
        <div
          ref={startRef}
          tabIndex={-1}
          data-results-start=""
          className={SEARCH_RESULTS_CELL_CLASSES}
        >
          <Body
            screen={screen}
            query={shownQuery}
            place={place}
            labels={labels}
            selection={selection}
            onApply={apply}
            onRetry={retry}
            onSignedOut={onSignedOut}
          />
        </div>
      </section>
      <MobileActionBar
        label={t("selectionBar.title")}
        data-action-bar=""
        data-selection-bar={selection.state.phase}
        text={
          <span className={SELECTION_BAR_TEXT_CLASSES}>
            <HeartIcon
              aria-hidden="true"
              className={SEARCH_HEART_ICON_CLASSES}
            />
            {t("selectionBar.title")}
            {selection.state.phase === "ready" ? (
              <CounterBadge count={count} label={countLabel} />
            ) : null}
          </span>
        }
        action={
          <span className={SELECTION_BAR_ACTIONS_CLASSES}>
            <ActionLink
              href={`/${locale}${requestHref(locale, place)}`}
              dense
              className={SELECTION_BAR_REQUEST_CLASSES}
            >
              {t("request.linkShort")}
            </ActionLink>
            <Link
              href={selectionHrefOf(selection, locale)}
              data-shortlists-link=""
              className={buttonClasses("secondary")}
            >
              {t("selectionBar.see")}
            </Link>
          </span>
        }
      />
    </div>
  );
}

/** The results a screen shows: its own, or those a refusal leaves readable (17 §4.4, « plafond atteint »). */
function shownResultsOf(screen: SearchScreen): ResultsScreen | null {
  switch (screen.kind) {
    case "results":
      return screen;
    case "rate_limited":
    case "page_cap":
    case "failed":
      return screen.kept;
    default:
      return null;
  }
}

/** « Liée à » (S13, RG37): the campaign the search is linked to, a compact list; a change is a new search. */
function CampaignControl({
  query,
  campaigns,
  labels,
  onChange,
}: {
  query: SearchQuery;
  campaigns: SourceState<OriginCampaign[]>;
  labels: SearchLabels;
  onChange: (query: SearchQuery) => void;
}) {
  const t = labels.text;
  const helpId = useId();
  const options = campaigns.phase === "ready" ? campaigns.value : [];
  const current = query.campaignId;
  const known = current === null || options.some((item) => item.id === current);
  return (
    <>
      <label className={SEARCH_CAMPAIGN_FIELD_CLASSES}>
        {t("campaign.linkedShort")}
        <span className={SEARCH_CAMPAIGN_WRAPPER_CLASSES}>
          <select
            name="campaign"
            aria-label={t("campaign.label")}
            aria-describedby={campaigns.phase === "failed" ? helpId : undefined}
            value={current ?? ""}
            onChange={(event) =>
              onChange({
                ...query,
                campaignId:
                  event.target.value === "" ? null : event.target.value,
              })
            }
            className={SEARCH_CAMPAIGN_SELECT_CLASSES}
          >
            <option value="">{t("campaign.none")}</option>
            {known || current === null ? null : (
              <option value={current}>{t("campaign.current")}</option>
            )}
            {options.map((item) => (
              <option key={item.id} value={item.id}>
                {item.title ?? t("campaign.untitled")}
              </option>
            ))}
          </select>
          <ChevronDownIcon
            aria-hidden="true"
            className={FILTER_SELECT_ICON_CLASSES}
          />
        </span>
      </label>
      {campaigns.phase === "failed" ? (
        <span id={helpId}>{t("campaign.failed")}</span>
      ) : null}
    </>
  );
}

/**
 * « Tri » (S14, RG44), named on the screen, and why it is no score (S15, B Q15): a fold (C26) whose text is the
 * description of the list (17 §4.4, CA10), under the band when open.
 */
function SortControl({
  query,
  labels,
  onChange,
}: {
  query: SearchQuery;
  labels: SearchLabels;
  onChange: (query: SearchQuery) => void;
}) {
  const t = labels.text;
  const sortHelpId = useId();
  return (
    <>
      <label className={SEARCH_INLINE_FIELD_CLASSES}>
        {t("sort.label")}
        <span className={FILTER_SELECT_WRAPPER_CLASSES}>
          <select
            name="sort"
            aria-label={t("sort.label")}
            value={query.sort}
            aria-describedby={sortHelpId}
            onChange={(event) =>
              onChange({
                ...query,
                sort:
                  SEARCH_SORTS.find((sort) => sort === event.target.value) ??
                  EMPTY_QUERY.sort,
              })
            }
            className={FILTER_SELECT_CLASSES}
          >
            {SEARCH_SORTS.map((sort) => (
              <option key={sort} value={sort}>
                {t(`sort.${sort}`)}
              </option>
            ))}
          </select>
          <ChevronDownIcon
            aria-hidden="true"
            className={FILTER_SELECT_ICON_CLASSES}
          />
        </span>
      </label>
      <Disclosure
        variant="fold"
        summary={t("sort.notAScore")}
        data-sort-explain=""
        className={SEARCH_SORT_EXPLAIN_CLASSES}
      >
        <p id={sortHelpId} className={SEARCH_SORT_EXPLAIN_TEXT_CLASSES}>
          {t("sort.explain")}
        </p>
      </Disclosure>
    </>
  );
}

function Body({
  screen,
  query,
  place,
  labels,
  selection,
  onApply,
  onRetry,
  onSignedOut,
}: {
  screen: SearchScreen;
  query: SearchQuery;
  place: SearchPlace;
  labels: SearchLabels;
  selection: Selection;
  onApply: (query: SearchQuery, page?: number, options?: ApplyOptions) => void;
  onRetry: () => void;
  onSignedOut: () => void;
}) {
  const t = useTranslations("creatorSearch");
  const tBrand = useTranslations("brandProfile");
  const locale = useLocale();
  const results = (kept: ResultsScreen, frozen: boolean) => (
    <Results
      screen={kept}
      query={query}
      place={place}
      labels={labels}
      selection={selection}
      onApply={onApply}
      onSignedOut={onSignedOut}
      frozen={frozen}
    />
  );
  switch (screen.kind) {
    case "loading":
      return (
        <Skeleton
          shape="card"
          count={SKELETON_COUNT}
          label={t("results.loading")}
          data-state="loading"
          className={SEARCH_RESULTS_SKELETON_CLASSES}
        />
      );
    case "closed":
      return (
        <EmptyState
          kind="closed"
          title={t("closed.title")}
          body={t("closed.notice")}
          action={<RequestButton place={place} />}
          data-state="closed"
        />
      );
    case "brand_not_published":
      return (
        <EmptyState
          kind="closed"
          title={tBrand("search.blockedUntilPublished")}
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
      );
    case "too_narrow": {
      const widenings = wideningsOf(query.filters);
      return (
        <EmptyState
          kind="filtered"
          icon={SearchIcon}
          title={t("tooNarrow.title")}
          body={t("tooNarrow.text")}
          action={
            <div className={SEARCH_WIDENINGS_CLASSES}>
              {widenings.map((widening) => (
                <Button
                  key={widening.facet}
                  variant="secondary"
                  data-widen={widening.facet}
                  onClick={() => onApply(widenedQuery(query, widening))}
                >
                  {widening.mode === "loosen"
                    ? t("tooNarrow.loosen")
                    : t("tooNarrow.remove", {
                        facet: t(`facets.${widening.facet}`),
                      })}
                </Button>
              ))}
              <ActionLink
                href={`/${locale}${requestHref(locale, place)}`}
                dense
              >
                {t("request.linkShort")}
              </ActionLink>
            </div>
          }
          data-state="too_narrow"
        />
      );
    }
    case "results":
      return results(screen, false);
    case "rate_limited": {
      const wait = waitOf(screen.retryAfterSeconds);
      return (
        <>
          <Notice tone="warning" action={<RequestButton place={place} />}>
            <p data-state="rate_limited">{t("rateLimited.text")}</p>
            {wait === null ? null : (
              <p>
                {wait.unit === "minutes"
                  ? t("rateLimited.waitMinutes", { count: wait.count })
                  : t("rateLimited.waitHours", { count: wait.count })}
              </p>
            )}
            {screen.kept === null ? null : <p>{t("rateLimited.kept")}</p>}
          </Notice>
          {screen.kept === null ? null : results(screen.kept, true)}
        </>
      );
    }
    case "page_cap":
      return (
        <Notice
          tone="info"
          action={
            <Button variant="secondary" onClick={() => onApply(query, 1)}>
              {t("results.backToFirst")}
            </Button>
          }
        >
          <span data-state="page_cap">{t("pageCap.text")}</span>
        </Notice>
      );
    case "forbidden":
      return (
        <>
          <ErrorNotice>
            <span data-state="forbidden">{t("forbidden.text")}</span>
          </ErrorNotice>
          <Button
            variant="secondary"
            onClick={() => onApply({ ...query, campaignId: null })}
          >
            {t("forbidden.action")}
          </Button>
        </>
      );
    case "failed":
      return (
        <>
          <ErrorNotice>
            <span data-state="failed">{t("failed.text")}</span>
          </ErrorNotice>
          <Button variant="secondary" onClick={onRetry}>
            {t("failed.retry")}
          </Button>
          {screen.kept === null ? null : results(screen.kept, true)}
        </>
      );
  }
}

/**
 * The cards of a page, the way to the pages (ResultsPager: « Page n sur N », D103), and the cap said when it
 * hides cards (RG63: pages explicit, never infinite). `frozen`: the results left readable under a refusal, no foot.
 */
function Results({
  screen,
  query,
  place,
  labels,
  selection,
  onApply,
  onSignedOut,
  frozen,
}: {
  screen: ResultsScreen;
  query: SearchQuery;
  place: SearchPlace;
  labels: SearchLabels;
  selection: Selection;
  onApply: (query: SearchQuery, page?: number, options?: ApplyOptions) => void;
  onSignedOut: () => void;
  frozen: boolean;
}) {
  const t = useTranslations("creatorSearch");
  const visuals = useSearchCardVisuals(screen.cards, onSignedOut);
  const audienceFocus = audienceVerifiedOn(query.filters);
  if (screen.cards.length === 0) {
    return (
      <EmptyState
        kind="empty"
        title={t("results.endOfResults")}
        action={
          <Button variant="secondary" onClick={() => onApply(query, 1)}>
            {t("results.backToFirst")}
          </Button>
        }
        data-state="end_of_results"
      />
    );
  }
  return (
    <>
      <ul
        aria-label={t("results.title")}
        className={SEARCH_RESULTS_GRID_CLASSES}
      >
        {screen.cards.map((card) => (
          <li key={card.creator.alias} data-search-card={card.creator.alias}>
            <ResultCard
              card={card}
              labels={labels}
              visuals={visuals}
              selection={selection}
              place={place}
              audienceFocus={audienceFocus}
            />
          </li>
        ))}
      </ul>
      {screen.capReached ? (
        <Notice tone="info" announce={false}>
          {t("results.capReached")}
        </Notice>
      ) : null}
      {frozen ? null : (
        <ResultsPager
          page={screen.page}
          pageCount={screen.pageCount}
          onGo={(n) => onApply(query, n, { moveFocus: true })}
        />
      )}
    </>
  );
}

/**
 * The networks a creator declares, laid on the photo of the card: the main line first, then the others in the order
 * served, each once. Codes of the answer alone, written by the words of the card.
 */
function networksOfCard(
  card: CreatorSearchCard,
  labels: SearchLabels,
): PhotoNetwork[] {
  const { networks } = card.creator;
  return distinctCodes(
    [
      ...networks.filter((line) => line.isPrimary),
      ...networks.filter((line) => !line.isPrimary),
    ].map((line) => line.networkCode),
  ).map((code) => ({
    code,
    name: labels.card.network(code),
  }));
}

/**
 * One result (C31 `search`): the photo card, its heart on the active list, then the note of vigilance under it (B Q5).
 * The heart changes nothing before the API answered; then the counters follow and the region says it; a refusal is
 * said under the card and by the region, the heart as it was (S20). Nothing reaches the creator (RG51, D45).
 */
function ResultCard({
  card,
  labels,
  visuals,
  selection,
  place,
  audienceFocus,
}: {
  card: CreatorSearchCard;
  labels: SearchLabels;
  visuals: ReturnType<typeof useSearchCardVisuals>;
  selection: Selection;
  place: SearchPlace;
  /** The pill « Audience vérifiée » pressed: the card says the line holding the audience badge (ux-recette-3 §6). */
  audienceFocus: boolean;
}) {
  const t = labels.text;
  const locale = useLocale();
  const announce = useAnnouncer();
  const holder = useRef<HTMLDivElement | null>(null);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<SelectionFailure | null>(null);
  const [index, setIndex] = useState(0);
  const { alias } = card.creator;
  const view = useMemo(
    () => searchCardViewOf(card, labels, audienceFocus),
    [audienceFocus, card, labels],
  );
  const media = cardMediaOf(card, visuals.images, visuals.failed);
  const networks = networksOfCard(card, labels);
  const { open } = visuals;
  const gesture = useMemo(
    () => ({ onFirstGesture: () => open(alias), onIndex: setIndex }),
    [alias, open],
  );
  useTrackGesture(holder, gesture);
  // The position is told once the track has stopped, after a gesture only (RUH R3b, ux-recette-3 §2 (c)): the label of
  // the track changes, but a screen reader does not read a label again. A visual that disappeared brings the rank back
  // to the last one.
  const rank = Math.min(index + 1, Math.max(media.length, 1));
  const told = useRef(1);
  useEffect(() => {
    if (rank === told.current) {
      return;
    }
    const timer = window.setTimeout(() => {
      told.current = rank;
      announce(t("card.visualPosition", { n: rank, total: media.length }));
    }, TRACK_STOP_MS);
    return () => window.clearTimeout(timer);
  }, [announce, media.length, rank, t]);
  const held = selection.aliases?.includes(alias) ?? false;
  // the list is read once before a gesture is allowed: adding to a list not yet known would be blind
  const waiting =
    selection.state.phase !== "ready" ||
    (selection.activeId !== null && selection.aliases === null);

  async function press() {
    if (busy || waiting) {
      return;
    }
    setBusy(true);
    setFailure(null);
    const name = selection.active?.name ?? t("shortlist.defaultName");
    const outcome = held
      ? await selection.drop(alias)
      : await selection.add(alias, t("shortlist.defaultName"));
    setBusy(false);
    if (outcome.kind === "refused") {
      setFailure(outcome.failure);
      announce(t(`shortlist.refusal.${outcome.failure}`));
      return;
    }
    announce(
      t(held ? "announce.removed" : "announce.added", {
        alias,
        name,
        count: outcome.count ?? 0,
      }),
    );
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
    <div
      ref={holder}
      data-add-to-selection={alias}
      data-held={held ? "yes" : "no"}
      data-selection-failure={failure ?? undefined}
      className={SEARCH_RESULT_CLASSES}
    >
      <PhotoCard
        variant="search"
        href={`/${locale}${profileHref(alias, locale, place)}`}
        media={media}
        carousel={{
          label: t("card.visual", {
            n: rank,
            total: media.length,
            alias,
          }),
          previous: t("card.previousVisual"),
          next: t("card.nextVisual"),
        }}
        badge={
          view.label === null
            ? undefined
            : { label: view.label.text, tone: view.label.tone }
        }
        name={view.name}
        // the same networks as the corner, which is their named list: hidden from a screen reader here (D129 (1))
        afterName={
          <NetworkLogos
            networks={networks}
            className={PHOTO_CARD_NETWORKS_CLASSES}
          />
        }
        corner={
          <PhotoNetworks networks={networks} label={t("card.networks")} />
        }
        verified={
          view.verifiedName === null ? undefined : { label: view.verifiedName }
        }
        lines={lines}
        why={
          <span data-reasons="">
            <b>{t("reasons.title")}</b> {view.reasons.join(CARD_SEPARATOR)}
          </span>
        }
        saved={held}
        onToggleSave={() => void press()}
        // a constant name: `aria-pressed` alone says whether the creator is in the selection (WCAG 4.1.2)
        saveLabel={t("card.selectionName", { alias })}
        saving={busy || waiting}
        refusal={
          failure === null ? undefined : t(`shortlist.refusal.${failure}`)
        }
      />
      {view.vigilance === null ? null : (
        <p data-vigilance={card.vigilance} className={SEARCH_VIGILANCE_CLASSES}>
          <CircleAlertIcon
            aria-hidden="true"
            className={SEARCH_VIGILANCE_ICON_CLASSES}
          />
          <span>{t("reasons.vigilance", { text: view.vigilance })}</span>
        </p>
      )}
    </div>
  );
}
