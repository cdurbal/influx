"use client";

// The results of the identified search as the mockup draws them (docs/mvp/10 RG71, RG76 to RG78; 17b §3.3; E13.1-S11
// to S32; jalons/ruk/modele-po.md E13-Q05, Q07, Q12, Q13; modele-ux.md §4; modele-archi.md §4; RUK-05): the head (the
// exact count, focused after a gesture, then the context the screen gives: « Liée à », « Vider », the sort, « Ce n'est
// pas un score »), the notice of a search without a campaign, then the grid of identified cards (C31), four cards in
// skeleton while a search runs, the empty state with the three most restrictive criteria to take away, the pages
// (« Page n sur m · 20 par page », both directions, the cap said), and the sentence of what is not offered. A card: the
// twin of the members' card (its real name the one link, to the record of the account, a logged read; the verified
// mark), and what the backoffice lays on its photo — the state of a profile not published, « Audience vérifiée », and the
// cover read at the gesture alone (RU-42), never at a search: nothing covers the frame but that (U-T2). Under the name:
// the alias, the handle as a link that opens outside INFLUXX, the state in words, the agent in charge; the headline,
// the topics and the country; the audience; what the brand sees and the exact values on a line each, whole in « Tout
// voir ». A blocked pair says its sentence alone, never a motive nor an author (RG71). A box per card opens the selection of a campaign's
// proposal (L4E-05; never without a campaign, never on a blocked pair), no export, no infinite scroll, no tariff
// (RG76, D78). It only draws: the rules are the database's, and a card shows a real name:
// this module is drawn by IdentifiedSearchScreen alone, inside the identified view (C62; D45, D46).
import type { IdentifiedCreatorSearchResponse } from "@influx/contracts/identified-creator-search";
import {
  useEffect,
  useId,
  useRef,
  type MouseEvent,
  type ReactNode,
} from "react";
import { messages } from "@/messages/fr";
import { SMALL_SECONDARY_CLASSES } from "./bo-classes";
import { ErrorNotice } from "./ErrorNotice";
import {
  CARD_AUDIENCE_CLASSES,
  CARD_BLOCKED_CLASSES,
  CARD_BLOCKED_ICON_CLASSES,
  CARD_BODY_CLASSES,
  CARD_FIGURE_CLASSES,
  CARD_FOLD_CLASSES,
  CARD_HANDLE_CLASSES,
  CARD_HEADLINE_CLASSES,
  CARD_LINE2_CLASSES,
  CARD_SMALL_ICON_CLASSES,
  CARD_TAGS_CLASSES,
  CARD_WHY_CLASSES,
  CARDS_GRID_CLASSES,
  COVER_FRAME_CLASSES,
  COVER_SKELETON_CLASSES,
  COVER_STATE_CLASSES,
  FOOT_NOTE_CLASSES,
  PHOTO_BADGE_ICON_CLASSES,
  RESULTS_COUNT_CLASSES,
  RESULTS_HEAD_CLASSES,
  SKELETON_CARD_CLASSES,
  SKELETON_WIDTHS,
  CARD_CLASSES,
  cardStateClasses,
  PHOTO_STATE_BADGE_PLACE_CLASSES,
} from "./identified-search-classes";
import {
  appliedCountOf,
  cardViewOf,
  countWords,
  emptyHintOf,
  pageCountOf,
  wideningCriteriaOf,
  type CardView,
  type Criterion,
  type Filters,
} from "./identified-search-view";
import {
  PAGE_BOX_ROW_CLASSES,
  PICK_NOTE_CLASSES,
  PICK_ROW_CLASSES,
} from "./proposal-classes";
import {
  isPicked,
  pageBoxState,
  type Pickable,
  type Picked,
} from "./proposal-view";
import { cn } from "./ui/class-names";
import { Disclosure } from "./ui/Disclosure";
import { EmptyState } from "./ui/EmptyState";
import {
  BadgeCheckIcon,
  CircleAlertIcon,
  CloseIcon,
  ExternalLinkIcon,
  SearchIcon,
  TriangleAlertIcon,
} from "./ui/icons";
import {
  memberChoiceInputClasses,
  memberChoiceRowClasses,
} from "./ui/field-classes";
import { IDENTIFIED_MARK_CLASSES } from "./ui/identified-view-classes";
import { Pager } from "./ui/Pager";
import { PhotoCard } from "./ui/PhotoCard";
import { photoBadgeClasses } from "./ui/photo-card-classes";
import { StatusBadge } from "./ui/StatusBadge";
import {
  SKELETON_LINE_CLASSES,
  SKELETON_PHOTO_CLASSES,
} from "./ui/skeleton-classes";
import { ProposalRenew } from "./ProposalRenew";
import { useIdentifiedCovers, type CoverState } from "./use-identified-covers";
import { useListKeys } from "./use-list-keys";
import { useAnnouncer } from "./ui/Announcer";

const t = messages.identifiedSearch;

export type SearchLoad =
  | { kind: "loading" }
  | { kind: "ok"; response: IdentifiedCreatorSearchResponse }
  | { kind: "error"; text: string };

const IDLE_COVER: CoverState = { kind: "idle" };

/** The glyph of a logged read after « Voir le visuel » (17b §4.8): a sign, the name of the button says it. */
const MARK_GLYPH = " ▮";

/** The links of the names of the cards: the records of accounts, the one link of each card. */
const CARD_NAME_LINKS = 'a[href^="/inscrits/"]';
/** The entry of a card: ‹j› and ‹k› start from it when the focus is on its frame or on a control of the cover (RUKU-2). */
const CARD_HOLDER = "[data-creator-row]";

/** The selection of a campaign's proposal, when the screen offers one: the boxes, and what they do. */
export type PickControls = {
  /** The cap of one send: the base's, read in the context of the proposal. */
  cap: number;
  selection: readonly Picked[];
  onToggle: (pick: Picked) => void;
  /** « Tout » of the page: on or off for the creators of the page shown, never those of the other pages. */
  onPage: (cards: readonly Pickable[], on: boolean) => void;
  /** L4E-07 (RG64): the card of a refusal offers « Autoriser » to an administrator; it refreshes the search once done. */
  admin: boolean;
  onAuthorised: (alias: string) => void;
};

/** The id of the sentence that tells why a creator cannot be ticked (a blocked pair, a refusal). */
function pickNoteId(accountId: string): string {
  return `pick-note-${accountId}`;
}

/** The icon of a state that is not « Publié »: its word is always written beside it (E13.1-CA07). */
function StateIcon({ tone }: { tone: CardView["stateTone"] }) {
  if (tone === "published") {
    return null;
  }
  const Icon = tone === "error" ? CircleAlertIcon : TriangleAlertIcon;
  return <Icon aria-hidden="true" className={CARD_SMALL_ICON_CLASSES} />;
}

/** What the card holds under its name, above the stretched link only where it has a control of its own. */
function CardBody({ view }: { view: CardView }) {
  const handle = view.mainHandle;
  const others = view.otherHandles;
  return (
    <div className={CARD_BODY_CLASSES}>
      <p className={CARD_LINE2_CLASSES}>
        <span>{view.alias}</span>
        {handle === null || handle.text === null ? null : handle.href ===
          null ? (
          <span>{handle.text}</span>
        ) : (
          <a
            href={handle.href}
            target="_blank"
            rel="noopener noreferrer"
            className={CARD_HANDLE_CLASSES}
          >
            {handle.text}
            <ExternalLinkIcon
              aria-hidden="true"
              className={CARD_SMALL_ICON_CLASSES}
            />
            <span className="sr-only">
              {" "}
              {t.row.opensOutside(handle.network)}
            </span>
          </a>
        )}
        <span className={cardStateClasses(view.stateTone)}>
          <StateIcon tone={view.stateTone} />
          {view.unpublished ? (
            <span className="sr-only">{t.row.unpublishedLead}</span>
          ) : null}
          {view.state}
        </span>
        <span>{t.row.ownerLine(view.owner)}</span>
      </p>
      {view.headline === null ? null : (
        <p className={CARD_HEADLINE_CLASSES}>{view.headline}</p>
      )}
      <p className={CARD_TAGS_CLASSES}>{view.tags}</p>
      <p className={CARD_AUDIENCE_CLASSES}>
        {view.audience === null ? (
          t.row.noAudience
        ) : (
          <>
            {`${view.audience.network} · `}
            <b className={CARD_FIGURE_CLASSES}>{view.audience.followers}</b>
            {` ${t.row.followersWord}`}
            {view.audience.place === null ? "" : ` · ${view.audience.place}`}
          </>
        )}
      </p>
      <p data-scores="" className={CARD_AUDIENCE_CLASSES}>
        {view.scoresLine}
      </p>
      {view.blocked ? (
        <p data-photo-blocked="" className={CARD_BLOCKED_CLASSES}>
          <CloseIcon aria-hidden="true" className={CARD_BLOCKED_ICON_CLASSES} />
          <span>{t.row.blockedPhrase}</span>
        </p>
      ) : (
        <>
          <p className={CARD_WHY_CLASSES}>
            <b>{t.row.brandSees}</b> {view.brandSees}
          </p>
          <p className={CARD_WHY_CLASSES}>
            <b>{t.row.exactValues}</b> {view.exactLine}
          </p>
          <Disclosure
            variant="fold"
            summary={t.row.seeAll}
            className={CARD_FOLD_CLASSES}
          >
            <div className="flex flex-col gap-1 text-text-secondary">
              {others.length === 0 ? null : (
                <ul className="flex flex-col gap-1">
                  {others.map((other, at) => (
                    <li key={`${other.network}-${at}`}>
                      {t.row.networkLead(other.network)}
                      {other.text === null ? (
                        t.row.noHandle
                      ) : other.href === null ? (
                        other.text
                      ) : (
                        <a
                          href={other.href}
                          target="_blank"
                          rel="noopener noreferrer"
                          className={CARD_HANDLE_CLASSES}
                        >
                          {other.text}
                          <ExternalLinkIcon
                            aria-hidden="true"
                            className={CARD_SMALL_ICON_CLASSES}
                          />
                          <span className="sr-only">
                            {" "}
                            {t.row.opensOutside(other.network)}
                          </span>
                        </a>
                      )}
                    </li>
                  ))}
                </ul>
              )}
              <ul
                data-score-details=""
                className="flex flex-col gap-1 tabular-nums"
              >
                {view.scoreDetails.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
              <ul className="flex flex-col gap-1 tabular-nums">
                {[...view.badges, ...view.exact].map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
              {view.vigilance === null ? null : <p>{view.vigilance}</p>}
            </div>
          </Disclosure>
        </>
      )}
    </div>
  );
}

/**
 * The frame of the photo (E13.1-S17, S18; modele-ux.md §4): the badge of the state, and the cover at the gesture alone
 * (« Voir le visuel », a logged read), its skeleton while it is read, its failure with « Réessayer »; nothing without a
 * cover or for a blocked pair (EC-RUK-B-1). It covers the frame, so that the stretched link never does (U-T2). The
 * focus goes to the frame at the gesture, before its button leaves, and stays there while the cover loads and once it
 * is drawn (RUKU-2, as CreatorVisual does for its image); a failure brings it to « Réessayer ». No read at the focus.
 */
function CoverFrame({
  view,
  cover,
  onCover,
}: {
  view: CardView;
  cover: CoverState;
  onCover: () => void;
}) {
  const c = t.row.cover;
  const frame = useRef<HTMLDivElement>(null);
  const retry = useRef<HTMLButtonElement>(null);
  // The focus the gesture gave to the frame goes on to « Réessayer » when the read fails; one the agent took away stays.
  useEffect(() => {
    if (cover.kind === "failed" && document.activeElement === frame.current) {
      retry.current?.focus();
    }
  }, [cover.kind]);
  /** The frame takes the focus before the button that was pressed leaves, so that it never falls to the page. */
  function ask(event: MouseEvent<HTMLButtonElement>) {
    event.currentTarget.closest<HTMLElement>("[data-cover-frame]")?.focus();
    onCover();
  }
  const badge = view.photoBadge;
  const BadgeIcon =
    badge?.tone === "error"
      ? CircleAlertIcon
      : badge?.tone === "warning"
        ? TriangleAlertIcon
        : BadgeCheckIcon;
  return (
    <div
      ref={frame}
      data-cover-frame=""
      tabIndex={-1}
      className={COVER_FRAME_CLASSES}
    >
      {view.cover === null ? null : cover.kind === "idle" ? (
        <button
          type="button"
          aria-label={c.name(view.legalName)}
          onClick={ask}
          className={SMALL_SECONDARY_CLASSES}
        >
          {c.show}
          <span aria-hidden="true" className={IDENTIFIED_MARK_CLASSES}>
            {MARK_GLYPH}
          </span>
        </button>
      ) : cover.kind === "loading" ? (
        <>
          <div
            aria-hidden="true"
            className={cn(SKELETON_PHOTO_CLASSES, COVER_SKELETON_CLASSES)}
          />
          <span role="status" className="sr-only">
            {c.loading}
          </span>
        </>
      ) : cover.kind === "failed" ? (
        <div className={COVER_STATE_CLASSES}>
          <p role="status">{c.failed}</p>
          <button
            ref={retry}
            type="button"
            aria-label={c.retryName(view.legalName)}
            onClick={ask}
            className={SMALL_SECONDARY_CLASSES}
          >
            {c.retry}
          </button>
        </div>
      ) : null}
      {badge === null ? null : badge.tone === "light" ? (
        <span className={cn(photoBadgeClasses("light"), "gap-2")}>
          <BadgeIcon aria-hidden="true" className={PHOTO_BADGE_ICON_CLASSES} />
          {badge.label}
        </span>
      ) : (
        <span className={PHOTO_STATE_BADGE_PLACE_CLASSES}>
          <StatusBadge tone={badge.tone} icon={BadgeIcon}>
            {badge.label}
          </StatusBadge>
        </span>
      )}
    </div>
  );
}

/** A creator as its identified card (C31), and what the backoffice lays on its photo. */
export function CreatorCard({
  view,
  cover = IDLE_COVER,
  onCover = () => undefined,
}: {
  view: CardView;
  cover?: CoverState;
  onCover?: () => void;
}) {
  return (
    <>
      <PhotoCard
        variant="identified"
        href={view.recordHref}
        media={
          cover.kind === "ready"
            ? [{ src: cover.url, alt: t.row.cover.alt(view.legalName) }]
            : []
        }
        name={view.legalName}
        markLabel={t.row.loggedRead}
        verified={view.verified === null ? undefined : { label: view.verified }}
        lines={[]}
        details={<CardBody view={view} />}
        className={CARD_CLASSES}
      />
      <CoverFrame view={view} cover={cover} onCover={onCover} />
    </>
  );
}

/** Four cards in skeleton (E13.1-S32): the photo and three lines of 55, 85 and 65 %. */
function SkeletonCards() {
  return (
    <ul aria-hidden="true" className={CARDS_GRID_CLASSES}>
      {[0, 1, 2, 3].map((at) => (
        <li key={at} className={SKELETON_CARD_CLASSES}>
          <div className={SKELETON_PHOTO_CLASSES} />
          {SKELETON_WIDTHS.map((width) => (
            <div key={width} className={cn(SKELETON_LINE_CLASSES, width)} />
          ))}
        </li>
      ))}
    </ul>
  );
}

export function IdentifiedResults({
  filters,
  load,
  context,
  notice,
  onRemove,
  onPage,
  onRetry,
  takeFocusRequest,
  pick = null,
  bar = null,
  campaignLinked = false,
}: {
  filters: Filters;
  load: SearchLoad;
  /** The context of the head, the screen's: « Liée à », « Vider », the sort, « Ce n'est pas un score ». */
  context: ReactNode;
  /** The notice of a search without a campaign (E13.1-S16), when there is none. */
  notice?: ReactNode;
  onRemove: (criterion: Criterion) => void;
  onPage: (page: number) => void;
  onRetry: () => void;
  /** True once when the agent's last gesture asks the focus to move to the count of the answer (J2). */
  takeFocusRequest: () => boolean;
  /** The boxes of the selection; null without a campaign open to proposals. */
  pick?: PickControls | null;
  /** The bar of the selection, at the foot of the results. */
  bar?: ReactNode;
  /** True when the search is tied to a campaign, even one that is not open to proposals (J8). */
  campaignLinked?: boolean;
}) {
  const announce = useAnnouncer();
  const answer = load.kind === "ok" ? load.response : null;
  const covers = useIdentifiedCovers(answer);
  const countRef = useRef<HTMLHeadingElement>(null);
  // ‹j› and ‹k› from card to card, ‹Entrée› opens the record (E13-Q10): the links of the names, by their address.
  const cardsRef = useRef<HTMLDivElement>(null);
  useListKeys(cardsRef, {
    selector: CARD_NAME_LINKS,
    holder: CARD_HOLDER,
    move: t.keys.move,
    open: t.keys.open,
    // ‹Espace› on a name ticks the card's box, the way the mouse does (J6); an off box says why instead.
    ...(pick === null
      ? {}
      : {
          toggle: (link: HTMLAnchorElement) => {
            const box = link
              .closest(CARD_HOLDER)
              ?.querySelector<HTMLInputElement>('input[type="checkbox"]');
            if (box === null || box === undefined) {
              return;
            }
            if (box.disabled) {
              const note = box
                .getAttribute("aria-describedby")
                ?.split(" ")
                .map((id) => document.getElementById(id)?.textContent ?? "")
                .join(" ")
                .trim();
              if (note) {
                announce(note);
              }
              return;
            }
            box.click();
          },
          toggleHelp: t.keys.toggle,
        }),
  });
  // The count is told once per answer: the focus comes to it after a gesture, never on the first search.
  useEffect(() => {
    if (answer !== null && takeFocusRequest()) {
      countRef.current?.focus();
    }
  }, [answer, takeFocusRequest]);
  const filtered = appliedCountOf(filters) > 0;
  const total =
    load.kind === "ok"
      ? load.response.total
      : load.kind === "loading"
        ? null
        : 0;
  return (
    <section
      aria-label={t.results.label}
      aria-busy={load.kind === "loading"}
      className="flex min-w-0 flex-col gap-5"
    >
      <div className={RESULTS_HEAD_CLASSES}>
        <h2
          ref={countRef}
          tabIndex={-1}
          className={RESULTS_COUNT_CLASSES}
          data-result-count={answer === null ? undefined : answer.total}
        >
          {load.kind === "error"
            ? t.failures.unavailable
            : countWords(total, filtered)}
        </h2>
        {context}
        <p className={FOOT_NOTE_CLASSES}>{t.results.exactNote}</p>
        <p className={FOOT_NOTE_CLASSES}>{t.results.scoresNote}</p>
      </div>
      {notice}
      {load.kind === "loading" ? (
        <>
          <p role="status" className="sr-only">
            {t.results.loading}
          </p>
          <SkeletonCards />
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
      <div ref={cardsRef} className="contents">
        {answer === null ? null : (
          <Answer
            response={answer}
            filters={filters}
            covers={covers}
            onRemove={onRemove}
            onPage={onPage}
            pick={pick}
          />
        )}
      </div>
      {bar}
      {load.kind === "loading" ? null : (
        <p className={FOOT_NOTE_CLASSES}>
          {campaignLinked ? t.results.noExport : t.results.noSelection}
        </p>
      )}
    </section>
  );
}

function Answer({
  response,
  filters,
  covers,
  onRemove,
  onPage,
  pick,
}: {
  response: IdentifiedCreatorSearchResponse;
  filters: Filters;
  covers: ReturnType<typeof useIdentifiedCovers>;
  onRemove: (criterion: Criterion) => void;
  onPage: (page: number) => void;
  pick: PickControls | null;
}) {
  const views = response.rows.map(cardViewOf);
  if (views.length === 0) {
    const hint = emptyHintOf(filters);
    const widening = wideningCriteriaOf(filters);
    return (
      <EmptyState
        kind="filtered"
        icon={SearchIcon}
        title={t.empty.title}
        data-empty-results=""
        body={
          hint === "none" ? (
            t.empty.none
          ) : hint === "removeApplied" ? (
            t.empty.removeApplied
          ) : (
            <div className="flex flex-col gap-2">
              <p>{t.empty.lead}</p>
              <ul className="flex flex-col gap-2">
                {widening.map((criterion) => (
                  <li key={criterion.id} className="flex items-center gap-3">
                    <span>{criterion.text}</span>
                    <button
                      type="button"
                      onClick={() => onRemove(criterion)}
                      aria-label={t.criteria.remove(criterion.text)}
                      className={SMALL_SECONDARY_CLASSES}
                    >
                      {t.criteria.removeShort}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )
        }
      />
    );
  }
  return (
    <>
      {pick === null ? null : <PageBox views={views} pick={pick} />}
      <ul className={CARDS_GRID_CLASSES}>
        {views.map((view) => (
          <li key={view.key} data-creator-row={view.alias} className="min-w-0">
            {pick === null ? null : <PickBox view={view} pick={pick} />}
            <div className="relative">
              <CreatorCard
                view={view}
                cover={
                  view.cover === null ? IDLE_COVER : covers.stateOf(view.cover)
                }
                onCover={() => {
                  if (view.cover !== null) {
                    covers.open(view.accountId, view.cover);
                  }
                }}
              />
            </div>
            {pick === null || view.proposalNote === null ? null : (
              <div className={PICK_NOTE_CLASSES}>
                <p
                  id={pickNoteId(view.accountId)}
                  data-proposal-note={view.proposalNote.kind}
                >
                  {view.proposalNote.text}
                </p>
                {pick.admin && view.proposalNote.kind === "declined" ? (
                  <ProposalRenew
                    alias={view.alias}
                    declinedIntroductionId={
                      view.proposalNote.declinedIntroductionId
                    }
                    onAuthorised={() => pick.onAuthorised(view.alias)}
                  />
                ) : null}
              </div>
            )}
          </li>
        ))}
      </ul>
      {response.capReached ? (
        <p role="status" className="text-sm text-feedback-warning-text">
          {t.results.capReached}
        </p>
      ) : null}
      <Pager
        kind="pages"
        page={response.page}
        hasPrevious={response.page > 1}
        hasNext={response.nextPage !== null}
        onPrevious={() => onPage(response.page - 1)}
        onNext={() =>
          response.nextPage === null ? undefined : onPage(response.nextPage)
        }
        total={t.results.page(response.page, pageCountOf(response.total))}
        label={t.results.pages}
        previousLabel={t.results.previous}
        nextLabel={t.results.next}
      />
    </>
  );
}

/** The box of a card, above its photo and outside it (D111): named « Sélectionner ⟨alias⟩ », off for a pair that cannot be proposed. */
function PickBox({ view, pick }: { view: CardView; pick: PickControls }) {
  const checked = isPicked(pick.selection, view.accountId);
  const off = !view.selectable;
  return (
    <label className={cn(PICK_ROW_CLASSES, memberChoiceRowClasses(off))}>
      <input
        type="checkbox"
        checked={checked}
        disabled={off}
        aria-describedby={off ? pickNoteId(view.accountId) : undefined}
        onChange={() =>
          pick.onToggle({ accountId: view.accountId, alias: view.alias })
        }
        className={memberChoiceInputClasses(off)}
      />
      <span>{t.proposal.card.select(view.alias)}</span>
      {view.blocked ? (
        <span id={pickNoteId(view.accountId)} className="sr-only">
          {t.row.blockedPhrase}
        </span>
      ) : null}
    </label>
  );
}

/** « Tout » of the page shown: indeterminate when only some are ticked; it never reaches another page. */
function PageBox({
  views,
  pick,
}: {
  views: readonly CardView[];
  pick: PickControls;
}) {
  const state = pageBoxState(pick.selection, views);
  const box = useRef<HTMLInputElement>(null);
  const id = useId();
  useEffect(() => {
    if (box.current !== null) {
      box.current.indeterminate = state === "some";
    }
  }, [state]);
  return (
    <div className={PAGE_BOX_ROW_CLASSES}>
      <label
        htmlFor={id}
        className={memberChoiceRowClasses(state === "nothing")}
      >
        <input
          ref={box}
          id={id}
          type="checkbox"
          checked={state === "all"}
          disabled={state === "nothing"}
          onChange={() => pick.onPage(views, state !== "all")}
          className={memberChoiceInputClasses(state === "nothing")}
        />
        <span>{t.proposal.bar.selectPage}</span>
      </label>
    </div>
  );
}
