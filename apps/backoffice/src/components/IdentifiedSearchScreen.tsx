"use client";

// The identified creator search of an agent as the mockup draws it (docs/mvp/10 RG71 to RG73, RG76 to RG78, CA56, CA58,
// CA61; 17b §3.3, §4.9; E13.1; proto-bo-recherche.html; jalons/ruk/modele-po.md E13-Q04 to Q08, Q12; modele-archi.md §4;
// modele-ux.md §4; F0 3; RUK-05), on the one engine of the brand's search in its `agent_identified` mode: names,
// handles, exact figures, profiles not published labelled, the pair blocked told by its sentence. The whole working
// area is the identified view (C62): its hat, the `h1` « Créateurs » and its mark, the bar of the criteria, then the
// results and their head. Opened from a campaign (`?campagne=`), the facets are drawn from its brief: the base proposes
// them and journals the proposal, then every search says which proposal it comes from, so that what is kept, removed
// and added is journaled (CA56); « Vider le pré-remplissage » keeps the link (E13-Q08). « Liée à » reads the campaigns
// the base admits at its opening and per search sent, never at a keystroke; a choice opens the search of that
// campaign. One search per state (facets, sort, page), an answer outdated by another query is dropped, and the focus
// comes to the count after a gesture (RUK-T4: one journaled read per search, nothing read without a gesture). The
// rules (which facet is open, the cap of pages, the blocks, the count) are the base's, and it never sends a size of
// page nor reads an amount (RG76, D78). From a campaign, the boxes of the selection and the bar « Proposer » appear once
// the base has told what the campaign admits (its context: caps, reason of a closed gesture); the creators picked stay
// across pages, the panel sends them in one request (L4E-05).
import type { CreatorSearchSort } from "@influx/contracts/creator-search";
import {
  LINKABLE_CAMPAIGN_BRAND_MAX,
  LINKABLE_CAMPAIGN_BRAND_MIN,
  type LinkableCampaign,
} from "@influx/contracts/identified-creator-search";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import type { ProposalContextResponse } from "@influx/contracts/backoffice-proposals";
import { messages } from "@/messages/fr";
import { useMe } from "./Shell";
import {
  readAgents,
  readCampaignPrefill,
  readProposalContext,
  searchIdentifiedCreators,
  searchLinkableCampaigns,
} from "./backoffice-api";
import { SMALL_SECONDARY_CLASSES } from "./bo-classes";
import { ErrorNotice } from "./ErrorNotice";
import { IdentifiedFacets, type AgentsState } from "./IdentifiedFacets";
import { IdentifiedResults, type SearchLoad } from "./IdentifiedResults";
import { ProposalBar } from "./ProposalBar";
import { ProposalPanel } from "./ProposalPanel";
import {
  CONTEXT_ICON_CLASSES,
  CONTEXT_ITEM_CLASSES,
  CONTEXT_LINK_CLASSES,
  INLINE_CONTROL_CLASSES,
  LINKED_FIELD_CLASSES,
  LINKED_FORM_CLASSES,
  LINKED_LIST_CLASSES,
  LINKED_OPTION_CLASSES,
  LINKED_PANEL_CLASSES,
  PAGE_TITLE_CLASSES,
  PAGE_TITLE_MARK_CLASSES,
  RESULTS_CONTEXT_CLASSES,
} from "./identified-search-classes";
import {
  bodyOf,
  campaignOfAddress,
  compatibleHref,
  failureWords,
  filtersOfPrefill,
  FIRST_QUERY,
  IDENTIFIED_SEARCH_HREF,
  linkableWords,
  sortOf,
  sortOptions,
  withoutCriterion,
  type Criterion,
  type Filters,
  type SearchQuery,
} from "./identified-search-view";
import {
  barOf,
  barWhileUnread,
  removedFromSelection,
  toggledSelection,
  withoutPage,
  withPage,
  type Pickable,
  type Picked,
} from "./proposal-view";
import { useAnnouncer } from "./ui/Announcer";
import { ChevronDownIcon, InfoIcon } from "./ui/icons";
import { cn } from "./ui/class-names";
import { IdentifiedView } from "./ui/IdentifiedView";
import { IDENTIFIED_MARK_CLASSES } from "./ui/identified-view-classes";
import { Notice } from "./ui/Notice";

const t = messages.identifiedSearch;

/** The campaign the search comes from, and the proposal the filters were drawn from (CA56). */
type Origin = { campaignId: string; title: string; prefillId: string };

/** Where the origin stands: no campaign, its brief being read, drawn, or refused (the search is then free). */
type OriginState =
  | { kind: "none" }
  | { kind: "reading" }
  | { kind: "drawn"; origin: Origin }
  | { kind: "unknown" }
  | { kind: "failed" };

/** What the base said the campaign admits for a proposal: not read yet, read, or not readable (the gesture stays off). */
type ContextState =
  | { kind: "idle" }
  | { kind: "ok"; context: ProposalContextResponse }
  | { kind: "failed" };

/** The answer of one query: kept with the query it answers, so that another query reads as « loading » (use-ops-read). */
type Settled = {
  to: SearchQuery;
  load: Exclude<SearchLoad, { kind: "loading" }>;
};

/** The campaign of the address starts a search of its own: another campaign remounts the screen, nothing is carried over. */
export function IdentifiedSearchScreen() {
  const parameters = useSearchParams();
  const wanted = campaignOfAddress(parameters.get("campagne"));
  // L4E-06: the request of queue 9 the search was opened from (`&demande=`); it means nothing without a campaign.
  const request =
    wanted === null ? null : campaignOfAddress(parameters.get("demande"));
  return (
    <IdentifiedSearch
      key={`${wanted ?? "free"}:${request ?? ""}`}
      wanted={wanted}
      request={request}
    />
  );
}

function IdentifiedSearch({
  wanted,
  request,
}: {
  wanted: string | null;
  request: string | null;
}) {
  const router = useRouter();
  const announce = useAnnouncer();
  const me = useMe();
  const [originState, setOriginState] = useState<OriginState>(
    wanted === null ? { kind: "none" } : { kind: "reading" },
  );
  const [query, setQuery] = useState<SearchQuery | null>(
    wanted === null ? FIRST_QUERY : null,
  );
  const [settled, setSettled] = useState<Settled | null>(null);
  // « Vider le pré-remplissage » was pressed: the link to the campaign stays, the facets are gone (E13-Q08).
  const [prefillCleared, setPrefillCleared] = useState(false);
  // The team, for « Responsable » (G8): read at the first opening of the dialog, then kept.
  const [agents, setAgents] = useState<AgentsState>({ kind: "idle" });
  // The proposal: what the campaign admits, the creators picked (across pages), the panel (kept mounted, shut by `Échap`).
  const [proposalContext, setProposalContext] = useState<ContextState>({
    kind: "idle",
  });
  const [contextReads, setContextReads] = useState(0);
  const [selection, setSelection] = useState<Picked[]>([]);
  const [panelOpen, setPanelOpen] = useState(false);
  const launch = useRef<HTMLButtonElement>(null);
  // A change the agent made asks for the focus on the count once its answer is drawn (J2, WCAG 2.4.3).
  const focusRequest = useRef(false);

  // The brief of the campaign of the address: read once, proposed filters become the first search.
  useEffect(() => {
    if (wanted === null) {
      return;
    }
    let active = true;
    void readCampaignPrefill(wanted).then((result) => {
      if (!active) {
        return;
      }
      if (result.kind === "unauthenticated") {
        router.replace("/");
        return;
      }
      if (result.kind === "ok") {
        const { prefillId, campaign, filters } = result.data;
        setOriginState({
          kind: "drawn",
          origin: {
            campaignId: campaign.id,
            title: campaign.title,
            prefillId,
          },
        });
        setQuery({
          ...FIRST_QUERY,
          filters: filtersOfPrefill(filters),
          campaignId: campaign.id,
          prefillId,
        });
        return;
      }
      setOriginState({
        kind: result.code === "not_found" ? "unknown" : "failed",
      });
      setQuery(FIRST_QUERY);
    });
    return () => {
      active = false;
    };
  }, [wanted, router]);

  // What the campaign admits for a proposal (caps, reason of a closed gesture): read when it is drawn and after a send.
  const originCampaignId =
    originState.kind === "drawn" ? originState.origin.campaignId : null;
  useEffect(() => {
    if (originCampaignId === null) {
      return;
    }
    let active = true;
    void readProposalContext(originCampaignId).then((result) => {
      if (!active) {
        return;
      }
      if (result.kind === "unauthenticated") {
        router.replace("/");
        return;
      }
      setProposalContext(
        result.kind === "ok"
          ? { kind: "ok", context: result.data }
          : { kind: "failed" },
      );
    });
    return () => {
      active = false;
    };
  }, [originCampaignId, contextReads, router]);

  // One search per query: the answer is dropped when the query changed meanwhile.
  useEffect(() => {
    if (query === null) {
      return;
    }
    let active = true;
    void searchIdentifiedCreators(bodyOf(query)).then((result) => {
      if (!active) {
        return;
      }
      if (result.kind === "unauthenticated") {
        router.replace("/");
        return;
      }
      setSettled({
        to: query,
        load:
          result.kind === "ok"
            ? { kind: "ok", response: result.data }
            : {
                kind: "error",
                text: failureWords(
                  result.code,
                  result.issues,
                  result.retryAfterSeconds,
                ),
              },
      });
    });
    return () => {
      active = false;
    };
  }, [query, router]);

  const load: SearchLoad =
    query === null || settled === null || settled.to !== query
      ? { kind: "loading" }
      : settled.load;
  const current = query ?? FIRST_QUERY;

  const run = (next: SearchQuery) => {
    focusRequest.current = true;
    setQuery(next);
  };
  const takeFocusRequest = useCallback(() => {
    const wanted = focusRequest.current;
    focusRequest.current = false;
    return wanted;
  }, []);
  const apply = (next: Partial<SearchQuery>) => run({ ...current, ...next });
  const applyFilters = (filters: Filters) => apply({ filters, page: 1 });
  const removeCriterion = (criterion: Criterion) =>
    applyFilters(withoutCriterion(current.filters, criterion));
  const clearPrefill = () => {
    setPrefillCleared(true);
    run({ ...current, filters: {}, page: 1 });
    announce(t.origin.cleared);
  };
  const readTeam = () => {
    if (agents.kind !== "idle") {
      return;
    }
    setAgents({ kind: "loading" });
    void readAgents().then((result) => {
      if (result.kind === "unauthenticated") {
        router.replace("/");
        return;
      }
      setAgents(
        result.kind === "ok"
          ? { kind: "ok", agents: result.data.agents }
          : { kind: "failed" },
      );
    });
  };

  const drawn = originState.kind === "drawn" ? originState.origin : null;
  const proposable =
    proposalContext.kind === "ok" &&
    proposalContext.context.disabledReason === null
      ? proposalContext.context
      : null;
  const cap = proposable === null ? 0 : proposable.caps.perBatch;
  const toggle = (pick: Picked) => {
    const next = toggledSelection(selection, pick, cap);
    if (
      next.length === selection.length &&
      !selection.some((p) => p.accountId === pick.accountId)
    ) {
      announce(t.proposal.bar.capReached(cap));
      return;
    }
    setSelection(next);
    announce(t.proposal.bar.count(next.length));
  };
  const pickPage = (cards: readonly Pickable[], on: boolean) => {
    if (on) {
      const next = withPage(selection, cards, cap);
      setSelection(next.selection);
      announce(
        next.cut
          ? t.proposal.bar.capCut(cap)
          : t.proposal.bar.count(next.selection.length),
      );
      return;
    }
    const next = withoutPage(selection, cards);
    setSelection(next);
    announce(t.proposal.bar.count(next.length));
  };
  const bar =
    drawn === null
      ? null
      : proposalContext.kind === "ok"
        ? barOf(proposalContext.context, selection)
        : barWhileUnread(
            drawn.title,
            selection.length,
            proposalContext.kind === "failed" ? "failed" : "reading",
          );
  return (
    <IdentifiedView
      variant="zone"
      label={t.frame.label}
      hat={t.frame.mark}
      lead={t.frame.lead}
      note={t.frame.warning}
    >
      <h1 tabIndex={-1} className={PAGE_TITLE_CLASSES}>
        {t.title}
        <span
          aria-hidden="true"
          className={cn(IDENTIFIED_MARK_CLASSES, PAGE_TITLE_MARK_CLASSES)}
        />
      </h1>
      {originState.kind === "unknown" ? (
        <ErrorNotice>{t.origin.unknown}</ErrorNotice>
      ) : null}
      {originState.kind === "failed" ? (
        <ErrorNotice>{t.origin.failed}</ErrorNotice>
      ) : null}
      <IdentifiedFacets
        applied={current.filters}
        onApply={applyFilters}
        onRemove={removeCriterion}
        agents={agents}
        onOpen={readTeam}
        campaignLinked={drawn !== null}
      />
      <IdentifiedResults
        filters={current.filters}
        load={load}
        context={
          <div data-prefill-line="" className={RESULTS_CONTEXT_CLASSES}>
            {originState.kind === "reading" ? (
              <p role="status">{t.origin.loading}</p>
            ) : (
              <LinkedCampaign linked={drawn} />
            )}
            {drawn !== null && !prefillCleared ? (
              <button
                type="button"
                onClick={clearPrefill}
                className={CONTEXT_LINK_CLASSES}
              >
                {t.origin.clear}
              </button>
            ) : null}
            <SortSelect
              sort={current.sort}
              onSort={(sort: CreatorSearchSort) => apply({ sort, page: 1 })}
            />
            <span className={CONTEXT_ITEM_CLASSES}>
              <InfoIcon aria-hidden="true" className={CONTEXT_ICON_CLASSES} />
              {t.results.notScore}
            </span>
          </div>
        }
        notice={
          drawn === null && originState.kind !== "reading" ? (
            <Notice tone="warning" announce={false} data-origin-notice="">
              {t.origin.none}
            </Notice>
          ) : undefined
        }
        onRemove={removeCriterion}
        onPage={(page: number) => apply({ page })}
        onRetry={() => run({ ...current })}
        takeFocusRequest={takeFocusRequest}
        campaignLinked={drawn !== null}
        pick={
          proposable === null
            ? null
            : {
                cap,
                selection,
                onToggle: toggle,
                onPage: pickPage,
                admin: me.role === "admin",
                onAuthorised: (alias: string) => {
                  announce(messages.proposalAct.renewal.done(alias));
                  run({ ...current });
                },
              }
        }
        bar={
          bar === null ? null : (
            <ProposalBar
              view={bar}
              launchRef={launch}
              onLaunch={() => {
                if (bar.offReason === null) {
                  setPanelOpen(true);
                }
              }}
            />
          )
        }
      />
      {proposalContext.kind === "ok" ? (
        <ProposalPanel
          context={proposalContext.context}
          selection={selection}
          open={panelOpen}
          opener={launch}
          queueRequestId={request}
          onClose={() => setPanelOpen(false)}
          onRemove={(accountId) => {
            const next = removedFromSelection(selection, accountId);
            setSelection(next);
            announce(
              next.length === 0
                ? t.proposal.bar.none
                : t.proposal.bar.count(next.length),
            );
          }}
          onClearSelection={() => {
            setSelection([]);
            announce(t.proposal.bar.none);
          }}
          onDone={(kept) => {
            setPanelOpen(false);
            // the creators left out for a replayable cause stay ticked, and the screen says so (EC-L4E-U-2)
            setSelection(kept);
            if (kept.length > 0) {
              announce(t.proposal.report.stayTicked(kept.length));
            }
            setContextReads((count) => count + 1);
          }}
          onUnauthenticated={() => router.replace("/")}
        />
      ) : null}
    </IdentifiedView>
  );
}

/** « Tri » in line (E13.1-S14): the four orders of the engine, never a score. */
function SortSelect({
  sort,
  onSort,
}: {
  sort: CreatorSearchSort;
  onSort: (sort: CreatorSearchSort) => void;
}) {
  const id = useId();
  return (
    <span className={CONTEXT_ITEM_CLASSES}>
      <label htmlFor={id}>{t.sortLabel}</label>
      <span className="relative inline-flex items-center">
        <select
          id={id}
          value={sort}
          onChange={(event) => onSort(sortOf(event.target.value))}
          className={`${INLINE_CONTROL_CLASSES} appearance-none pr-6`}
        >
          {sortOptions().map((option) => (
            <option key={option.code} value={option.code}>
              {option.label}
            </option>
          ))}
        </select>
        <ChevronDownIcon
          aria-hidden="true"
          className={`${CONTEXT_ICON_CLASSES} pointer-events-none absolute right-1`}
        />
      </span>
    </span>
  );
}

/** What « Liée à » has read of the admitted campaigns: nothing yet, a page being read, the pages read, a failure. */
type LinkableState =
  | { kind: "idle" }
  | { kind: "loading"; items: readonly LinkableCampaign[] }
  | {
      kind: "ok";
      items: readonly LinkableCampaign[];
      nextCursor: string | null;
    }
  | { kind: "failed"; items: readonly LinkableCampaign[] };

/**
 * « Liée à » (E13.1-S12; RUD-04 E13-Q02; modele-archi.md §4): the campaign the search is linked to, in line as the
 * mockup draws it; it opens the campaigns the base admits, read at the opening and per search by brand sent (never at
 * a keystroke), page by page. A campaign opens its own search (`?campagne=`, its brief read again); « aucune
 * campagne » the free one. Each read is a list without a journal line; the campaign chosen is judged by the base.
 */
function LinkedCampaign({ linked }: { linked: Origin | null }) {
  const l = t.linked;
  const router = useRouter();
  const panelId = useId();
  const brandId = useId();
  const [open, setOpen] = useState(false);
  const [brand, setBrand] = useState("");
  const [state, setState] = useState<LinkableState>({ kind: "idle" });
  const button = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);

  // `Échap` on « Liée à » or inside its panel closes it and gives the focus back to « Liée à ».
  useEffect(() => {
    if (!open) {
      return;
    }
    function onKey(event: KeyboardEvent) {
      if (
        event.key === "Escape" &&
        (document.activeElement === button.current ||
          panel.current?.contains(document.activeElement) === true)
      ) {
        event.preventDefault();
        setOpen(false);
        button.current?.focus();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const read = (sentBrand: string, cursor: string | null) => {
    const kept = cursor === null || state.kind === "idle" ? [] : state.items;
    setState({ kind: "loading", items: kept });
    const trimmed = sentBrand.trim();
    void searchLinkableCampaigns({
      ...(trimmed.length >= LINKABLE_CAMPAIGN_BRAND_MIN
        ? { brand: trimmed }
        : {}),
      ...(cursor === null ? {} : { cursor }),
    }).then((result) => {
      if (result.kind === "unauthenticated") {
        router.replace("/");
        return;
      }
      setState(
        result.kind === "ok"
          ? {
              kind: "ok",
              items: [...kept, ...result.data.items],
              nextCursor: result.data.nextCursor,
            }
          : { kind: "failed", items: kept },
      );
    });
  };
  const close = () => {
    setOpen(false);
    button.current?.focus();
  };
  const value = linked === null ? l.none : linked.title;
  const items = state.kind === "idle" ? [] : state.items;
  return (
    <>
      <span className={CONTEXT_ITEM_CLASSES}>
        <span aria-hidden="true">{l.label}</span>
        <button
          ref={button}
          type="button"
          aria-expanded={open}
          aria-controls={panelId}
          aria-label={l.name(value)}
          onClick={() => {
            if (open) {
              close();
              return;
            }
            setOpen(true);
            if (state.kind === "idle") {
              read(brand, null);
            }
          }}
          className={INLINE_CONTROL_CLASSES}
        >
          {value}
          <ChevronDownIcon
            aria-hidden="true"
            className={CONTEXT_ICON_CLASSES}
          />
        </button>
      </span>
      {open ? (
        <div
          id={panelId}
          role="group"
          aria-label={l.panel}
          ref={panel}
          className={LINKED_PANEL_CLASSES}
        >
          <form
            role="search"
            className={LINKED_FORM_CLASSES}
            onSubmit={(event) => {
              event.preventDefault();
              read(brand, null);
            }}
          >
            <span className="flex flex-col gap-1">
              <label htmlFor={brandId} className="text-sm font-semibold">
                {l.brand}
              </label>
              <input
                id={brandId}
                type="search"
                value={brand}
                maxLength={LINKABLE_CAMPAIGN_BRAND_MAX}
                onChange={(event) => setBrand(event.currentTarget.value)}
                className={LINKED_FIELD_CLASSES}
              />
            </span>
            <button type="submit" className={SMALL_SECONDARY_CLASSES}>
              {l.search}
            </button>
          </form>
          <ul className={LINKED_LIST_CLASSES}>
            <li>
              <button
                type="button"
                aria-current={linked === null ? "true" : undefined}
                onClick={() => {
                  if (linked === null) {
                    close();
                  } else {
                    router.push(IDENTIFIED_SEARCH_HREF);
                  }
                }}
                className={LINKED_OPTION_CLASSES}
              >
                {l.none}
              </button>
            </li>
            {items.map((campaign) => {
              const chosen = linked?.campaignId === campaign.campaignId;
              return (
                <li key={campaign.campaignId}>
                  <button
                    type="button"
                    aria-current={chosen ? "true" : undefined}
                    onClick={() => {
                      if (chosen) {
                        close();
                      } else {
                        router.push(compatibleHref(campaign.campaignId));
                      }
                    }}
                    className={LINKED_OPTION_CLASSES}
                  >
                    {linkableWords(campaign)}
                  </button>
                </li>
              );
            })}
          </ul>
          {state.kind === "loading" ? <p role="status">{l.loading}</p> : null}
          {state.kind === "failed" ? <p role="status">{l.failed}</p> : null}
          {state.kind === "ok" && items.length === 0 ? (
            <p role="status">{l.empty}</p>
          ) : null}
          <div className="flex flex-wrap gap-2">
            {state.kind === "ok" && state.nextCursor !== null ? (
              <button
                type="button"
                onClick={() => read(brand, state.nextCursor)}
                className={SMALL_SECONDARY_CLASSES}
              >
                {l.more}
              </button>
            ) : null}
            <button
              type="button"
              onClick={close}
              className={SMALL_SECONDARY_CLASSES}
            >
              {l.close}
            </button>
          </div>
        </div>
      ) : null}
    </>
  );
}
