"use client";

// "Campagnes" of a creator, the feed E08.1 (docs/mvp/17 §5.5 as RUG-00 amends it, D98; 11 RG13 to RG26, RG33 to RG36;
// D11, D48, D78, D87; jalons/rug, commit 08, modele-po.md E08-Q2, Q4, modele-ux.md §6): the count of open campaigns
// BEFORE the grid (RG35), announced at each change, the sort named « Trier par » (two sorts, `recent` first, RG33), the
// grid of the cards C48 (the whole card the zone of its one link, the title an `h2` around it, E08-Q9), the greyed
// cards of the campaigns whose applications closed within the last days (RG26: their state in words, no link), and
// « Voir la suite » (RG36: never an endless scroll, the cap of RG21 said when it hides cards, a failure of the next page
// told with « Réessayer »). No line of filters (D87). States: loading (three skeletons of a card), empty (what a creator
// can do), the grid, unreadable and refused (a suspended profile, a read too soon). The list, its order, its count and
// its cap are the API's: nothing here ranks, filters or counts, and no amount, range or net is shown (CLAUDE.md §2, D48,
// D78). The page is the one a brand reads as "Mes campagnes"; the screen follows the real role (CampaignsScreen).
import type { CampaignPhoto } from "@influx/contracts/campaign";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useMemo, useState } from "react";
import { useOnline } from "@/components/auth/use-online";
import { useMember } from "@/components/member/member-context";
import { useAnnouncer } from "@/components/member/ui/Announcer";
import { Button } from "@/components/member/ui/Button";
import { EmptyState } from "@/components/member/ui/EmptyState";
import { FeedCard } from "@/components/member/ui/FeedCard";
import {
  PhotoNetworks,
  distinctCodes,
  type PhotoNetwork,
} from "@/components/member/PhotoNetworks";
import { Notice } from "@/components/member/ui/Notice";
import { PageHeader } from "@/components/member/ui/PageHeader";
import { buttonClasses } from "@/components/member/ui/button-classes";
import { memberControlClasses } from "@/components/member/ui/field-classes";
import { ErrorNotice } from "@/components/ui/ErrorNotice";
import { MegaphoneIcon } from "@/components/ui/icons";
import { Link } from "@/i18n/navigation";
import type { AppLocale } from "@/i18n/routing";
import {
  CAMPAIGN_PAGE,
  memberPageHref,
  memberPagePath,
} from "@/lib/member-paths";
import {
  CAMPAIGN_PAGE_CLASSES,
  FEED_COUNT_CLASSES,
  FEED_LIST_CLASSES,
  FEED_SKELETON_CLASSES,
  FEED_SORT_CLASSES,
  FEED_TOOLBAR_CLASSES,
} from "./campaign-classes";
import { previewLabelsOf } from "./campaign-preview-labels";
import { civilDayOf } from "./campaign-view";
import { feedCardMetaOf } from "./feed-card-meta";
import {
  readOpenCampaignBrandLogo,
  readOpenCampaignPhoto,
} from "./open-campaigns-api";
import {
  feedCardViewOf,
  FEED_SORTS,
  sortOf,
  type FeedCardView,
  type FeedFailure,
} from "./open-campaigns-view";
import { useCampaignPhotoSources } from "./use-campaign-photo-sources";
import { useOpenCampaigns } from "./use-open-campaigns";

/** The three skeletons of the first reading (17 §5.5, « chargement »): the page says it is loading, once. */
const SKELETON_COUNT = 3;

export function CampaignFeedScreen() {
  const t = useTranslations("campaign");
  const tBrand = useTranslations("brandProfile");
  const tAccount = useTranslations("account");
  const locale = useLocale() as AppLocale;
  const online = useOnline();
  const announce = useAnnouncer();
  const { signedOut } = useMember();
  const feed = useOpenCampaigns({ onSignedOut: () => signedOut(null) });
  const { state } = feed;
  const labels = useMemo(
    () => previewLabelsOf(t, tBrand, locale),
    [t, tBrand, locale],
  );
  const cards = useMemo(() => {
    if (state.phase !== "ready") {
      return [];
    }
    const today = civilDayOf(new Date());
    return state.items.map((card) => ({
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
  }, [state, labels, t]);

  // The count is announced at each change (E08.1-CA02): after the first page, a sort, a page added.
  const total = state.phase === "ready" ? state.total : null;
  useEffect(() => {
    if (total !== null && total > 0) {
      announce(t("feed.count", { count: total }));
    }
  }, [total, state.sort, announce, t]);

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
      default:
        return t("feed.unavailable");
    }
  };

  let body;
  if (state.phase === "loading") {
    body = (
      <div aria-busy="true" data-feed-loading="">
        <span className="sr-only">{t("feed.loading")}</span>
        <div aria-hidden="true" className={FEED_LIST_CLASSES}>
          {Array.from({ length: SKELETON_COUNT }, (_, index) => (
            <div key={index} className={FEED_SKELETON_CLASSES} />
          ))}
        </div>
      </div>
    );
  } else if (state.phase === "failed") {
    body = (
      <EmptyState
        kind="error"
        title={failureText(state.failure, state.retryAfterSeconds)}
        action={
          state.failure === "forbidden" ? undefined : (
            <Button variant="secondary" onClick={() => feed.load(state.sort)}>
              {t("feed.retry")}
            </Button>
          )
        }
      />
    );
  } else if (state.items.length === 0) {
    body = (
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
  } else {
    const { more } = state;
    body = (
      <>
        <ul aria-label={t("feed.title")} className={FEED_LIST_CLASSES}>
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
        {state.capReached ? (
          <Notice tone="info" announce={false}>
            {t("feed.capReached", {
              count: state.items.length,
              total: state.total,
            })}
          </Notice>
        ) : null}
        {more.kind === "failed" ? (
          <ErrorNotice>
            {more.failure === "rate_limited"
              ? failureText(more.failure, more.retryAfterSeconds)
              : t("feed.moreFailed")}
          </ErrorNotice>
        ) : null}
        {state.nextPage === null ? null : (
          <Button
            variant="secondary"
            className="self-start"
            aria-disabled={more.kind === "loading" || undefined}
            onClick={() => feed.more()}
          >
            {more.kind === "loading"
              ? t("feed.moreLoading")
              : more.kind === "failed"
                ? t("feed.retry")
                : t("feed.more")}
          </Button>
        )}
      </>
    );
  }

  const sortControl = (
    <div className={FEED_SORT_CLASSES}>
      <label htmlFor="feed-sort" className="sr-only">
        {t("feed.sort.label")}
      </label>
      <select
        id="feed-sort"
        name="feedSort"
        value={state.sort}
        onChange={(event) => {
          const sort = sortOf(event.target.value);
          announce(t("feed.sort.announce", { sort: t(`feed.sort.${sort}`) }));
          feed.load(sort);
        }}
        className={memberControlClasses(false)}
      >
        {FEED_SORTS.map((sort) => (
          // The short words are shown, the whole ones name the choice (E08-Q2).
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
    </div>
  );

  const empty = state.phase === "ready" && state.items.length === 0;
  return (
    <div className={CAMPAIGN_PAGE_CLASSES}>
      {online ? null : <Notice tone="warning">{tAccount("offline")}</Notice>}
      <PageHeader
        title={t("feed.title")}
        actions={
          empty ? undefined : (
            <div className={FEED_TOOLBAR_CLASSES}>
              {state.phase === "ready" ? (
                <p data-feed-count={state.total} className={FEED_COUNT_CLASSES}>
                  {t("feed.count", { count: state.total })}
                </p>
              ) : null}
              {sortControl}
            </div>
          )
        }
      />
      {body}
    </div>
  );
}

/**
 * One card C48 of the feed: the logo of its brand read once through its own route (the name stands without it, its
 * initials on the plate), the dated badge in words (S-2), the delay or the greyed state (RG26).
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
  // A greyed card opens nothing and keeps its plain shape: its photo is not asked (RG26).
  const [photo] = useCampaignPhotoSources(
    view.closed ? undefined : photos,
    (photoId) => readOpenCampaignPhoto(id, photoId),
    () => signedOut(null),
  );
  const { due } = view;
  return (
    <FeedCard
      photo={photo}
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
                ? t("feed.card.daysLeftSoon", { days: due.days })
                : t("feed.card.daysLeft", { days: due.days }),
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
