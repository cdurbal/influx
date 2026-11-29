"use client";

// The results of the identified search (docs/mvp/10 RG71, RG76, RG77; 17b §3.3; jalons/l3g/modele.md §1, §8; L3G-12;
// 22-refonte-ux-ui/02b C31, jalons/ruc/modele-archi.md §5 E7): the exact count, the sort, one identified card per
// creator (the real name as its one link, to the record of the account, a logged read; the alias and the agent in
// charge; the handles as links that open outside INFLUX; the state in words, the audience, the badges, the explanation
// and the exact values folded), the states (loading, none, refused), the pages. The facets applied and their dialog are
// IdentifiedFacets'. No box to tick (the multiple selection comes with « Proposer », Lot 4, Q3), no export, no
// infinite scroll, no tariff (D78). A card blocked with the brand of the campaign says its sentence, never the motive
// nor the author (RG71). It only draws: the rules are the database's. A card shows a real name: this module is drawn
// by IdentifiedSearchScreen alone, inside the identified view (C62; D45, D46).
import type { IdentifiedCreatorSearchResponse } from "@influx/contracts/identified-creator-search";
import { useEffect, useRef } from "react";
import { messages } from "@/messages/fr";
import { HELP_CLASSES } from "./auth-classes";
import {
  BLOCK_TITLE,
  LINK_CLASSES,
  SELECT_CLASSES,
  SMALL_SECONDARY_CLASSES,
} from "./bo-classes";
import { ErrorNotice } from "./ErrorNotice";
import { Disclosure } from "./ui/Disclosure";
import { BanIcon, ExternalLinkIcon, TriangleAlertIcon } from "./ui/icons";
import { PhotoCard } from "./ui/PhotoCard";
import {
  emptyHintOf,
  sortOf,
  sortOptions,
  wideningOf,
  rowViewOf,
  type Criterion,
  type Filters,
  type RowView,
} from "./identified-search-view";
import type { CreatorSearchSort } from "@influx/contracts/creator-search";

const t = messages.identifiedSearch;

export type SearchLoad =
  | { kind: "loading" }
  | { kind: "ok"; response: IdentifiedCreatorSearchResponse }
  | { kind: "error"; text: string };

function Handles({ view }: { view: RowView }) {
  return (
    <ul className="flex flex-col gap-1">
      {view.handles.map((handle, at) => (
        <li key={`${handle.network}-${at}`} className="text-sm">
          <span className="text-text-secondary">{handle.network} </span>
          {handle.text === null ? (
            <span className="text-text-secondary">{t.row.noHandle}</span>
          ) : handle.href === null ? (
            <span>{handle.text}</span>
          ) : (
            <a
              href={handle.href}
              target="_blank"
              rel="noopener noreferrer"
              className={`${LINK_CLASSES} inline-flex items-center gap-1`}
            >
              {handle.text}
              <ExternalLinkIcon
                aria-hidden="true"
                className="size-(--size-icon-sm) shrink-0"
              />
              <span className="sr-only">{t.row.opensOutside}</span>
            </a>
          )}
        </li>
      ))}
    </ul>
  );
}

function StateCell({ view }: { view: RowView }) {
  return (
    <div className="flex flex-col gap-1 text-sm">
      <span className="inline-flex items-center gap-1">
        {view.unpublished ? (
          <TriangleAlertIcon
            aria-hidden="true"
            className="size-(--size-icon-sm) shrink-0 text-feedback-warning-icon"
          />
        ) : null}
        <span className={view.unpublished ? "text-feedback-warning-text" : ""}>
          {view.unpublished ? `${t.unpublished} · ${view.state}` : view.state}
        </span>
      </span>
      {view.blocked ? (
        <span className="inline-flex items-center gap-1 text-feedback-error-text">
          <BanIcon
            aria-hidden="true"
            className="size-(--size-icon-sm) shrink-0 text-feedback-error-icon"
          />
          <span>{t.row.blockedState}</span>
        </span>
      ) : null}
    </div>
  );
}

/** What a card holds under its lines: every content of a creator, whole, nothing cut without a way to read it. */
function CreatorDetails({ view }: { view: RowView }) {
  return (
    <>
      <Handles view={view} />
      <StateCell view={view} />
      <div className="tabular-nums">
        {view.audience.map((line) => (
          <p key={line} className="text-text-primary">
            {line}
          </p>
        ))}
      </div>
      {view.badges.length === 0 ? (
        <p>{t.row.noBadge}</p>
      ) : (
        <ul className="flex flex-col gap-1">
          {view.badges.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      )}
      <p>{t.row.why(view.why)}</p>
      {view.vigilance === null ? null : <p>{view.vigilance}</p>}
      <Disclosure variant="fold" summary={t.row.exactValues}>
        <ul className="flex flex-col gap-1 tabular-nums">
          {view.exact.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      </Disclosure>
    </>
  );
}

/**
 * A creator as its identified card (C31). No visual is served to the agent yet: the ground of the photo stands alone,
 * so no picture, no address of a file and no text of an image carries who it is.
 */
export function CreatorCard({ view }: { view: RowView }) {
  return (
    <PhotoCard
      variant="identified"
      href={view.recordHref}
      media={[]}
      name={view.legalName}
      markLabel={t.row.loggedRead}
      lines={[view.alias, view.ownerLine]}
      blocked={view.blocked ? t.row.blockedPhrase : undefined}
      details={<CreatorDetails view={view} />}
    />
  );
}

function Skeleton() {
  return (
    <div aria-hidden="true" className="flex flex-col gap-1">
      {[0, 1, 2, 3].map((at) => (
        <div
          key={at}
          className="h-(--spacing-bo-row-h) rounded-md bg-surface-card"
        />
      ))}
    </div>
  );
}

export function IdentifiedResults({
  filters,
  sort,
  load,
  onRemove,
  onSort,
  onPage,
  onRetry,
  takeFocusRequest,
}: {
  filters: Filters;
  sort: CreatorSearchSort;
  load: SearchLoad;
  onRemove: (criterion: Criterion) => void;
  onSort: (sort: CreatorSearchSort) => void;
  onPage: (page: number) => void;
  onRetry: () => void;
  /** True once when the agent's last gesture asks the focus to move to the count of the answer (J2). */
  takeFocusRequest: () => boolean;
}) {
  return (
    <section
      aria-label={t.results.label}
      aria-busy={load.kind === "loading"}
      className="flex min-w-0 flex-col gap-3"
    >
      {load.kind === "loading" ? (
        <>
          <p role="status" className={HELP_CLASSES}>
            {t.results.loading}
          </p>
          <Skeleton />
        </>
      ) : null}
      {load.kind === "error" ? (
        <div className="flex flex-col gap-2">
          <ErrorNotice>
            <p className="font-semibold">{t.failures.unavailable}</p>
            <p>{load.text}</p>
            <p>{t.failures.keptNote}</p>
          </ErrorNotice>
          <button
            type="button"
            onClick={onRetry}
            className={`${SMALL_SECONDARY_CLASSES} self-start`}
          >
            {t.failures.retry}
          </button>
        </div>
      ) : null}
      {load.kind === "ok" ? (
        <Page
          response={load.response}
          filters={filters}
          sort={sort}
          onRemove={onRemove}
          onSort={onSort}
          onPage={onPage}
          takeFocusRequest={takeFocusRequest}
        />
      ) : null}
    </section>
  );
}

function Page({
  response,
  filters,
  sort,
  onRemove,
  onSort,
  onPage,
  takeFocusRequest,
}: {
  response: IdentifiedCreatorSearchResponse;
  filters: Filters;
  sort: CreatorSearchSort;
  onRemove: (criterion: Criterion) => void;
  onSort: (sort: CreatorSearchSort) => void;
  onPage: (page: number) => void;
  takeFocusRequest: () => boolean;
}) {
  const views = response.rows.map(rowViewOf);
  const widening = wideningOf(filters);
  const hint = emptyHintOf(filters);
  const countRef = useRef<HTMLHeadingElement>(null);
  // The page is drawn once per answer: the focus comes to its count after a gesture, never on the first search.
  useEffect(() => {
    if (takeFocusRequest()) {
      countRef.current?.focus();
    }
  }, [takeFocusRequest]);
  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-col">
          <h2
            ref={countRef}
            tabIndex={-1}
            className={BLOCK_TITLE}
            data-result-count={response.total}
          >
            {t.results.count(response.total)}
            <span className="ml-2 font-regular text-text-secondary">
              {t.results.sortedBy(t.sorts[sort] ?? sort)}
            </span>
          </h2>
          <p className={HELP_CLASSES}>{t.results.exactNote}</p>
        </div>
        <label className="flex items-center gap-2 text-sm font-semibold text-text-primary">
          {t.sortLabel}
          <select
            value={sort}
            onChange={(event) => onSort(sortOf(event.target.value))}
            className={SELECT_CLASSES}
          >
            {sortOptions().map((option) => (
              <option key={option.code} value={option.code}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
      </div>
      {views.length === 0 ? (
        <div className="flex flex-col gap-2" data-empty-results>
          <p className="font-semibold text-text-primary">{t.empty.title}</p>
          {hint === "none" ? (
            <p className={HELP_CLASSES}>{t.empty.none}</p>
          ) : hint === "removeApplied" ? (
            <p className={HELP_CLASSES}>{t.empty.removeApplied}</p>
          ) : (
            <>
              <p className={HELP_CLASSES}>{t.empty.lead}</p>
              <ul className="flex flex-wrap gap-2">
                {widening.map((item) => (
                  <li key={item.facet}>
                    <button
                      type="button"
                      onClick={() =>
                        onRemove({
                          facet: item.facet,
                          value: null,
                          id: item.facet,
                          text: item.label,
                        })
                      }
                      aria-label={t.criteria.remove(item.label)}
                      className={SMALL_SECONDARY_CLASSES}
                    >
                      {t.empty.removeFacet(item.label)}
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      ) : (
        <ul className="grid grid-cols-(--grid-photo-cards) gap-x-5 gap-y-6">
          {views.map((view) => (
            <li
              key={view.key}
              data-creator-row={view.alias}
              className="min-w-0"
            >
              <CreatorCard view={view} />
            </li>
          ))}
        </ul>
      )}
      {response.capReached ? (
        <p role="status" className="text-sm text-feedback-warning-text">
          {t.results.capReached}
        </p>
      ) : null}
      <nav
        aria-label={t.results.pages}
        className="flex flex-wrap items-center gap-3"
      >
        <button
          type="button"
          disabled={response.page <= 1}
          onClick={() => onPage(response.page - 1)}
          className={SMALL_SECONDARY_CLASSES}
        >
          {t.results.previous}
        </button>
        <span className="text-sm text-text-secondary">
          {t.results.page(response.page)}
        </span>
        <button
          type="button"
          disabled={response.nextPage === null}
          onClick={() =>
            response.nextPage === null ? undefined : onPage(response.nextPage)
          }
          className={SMALL_SECONDARY_CLASSES}
        >
          {t.results.next}
        </button>
      </nav>
      <p className={HELP_CLASSES}>{t.results.noSelection}</p>
    </>
  );
}
