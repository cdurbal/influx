"use client";

// The dossier of a request of queue 9, block by block in the order of the frame (RUJ-07; E05.9-S02 to S04; E05c §2;
// modele-ux.md §6; docs/mvp/10 RG61, RG84; 15 C1, RG36; 17b I13; jalons/l3g/modele.md §5; l3g-fiche invariants 11,
// 12; L3G-13): the request (brand, campaign of origin, dates, the selection it joined by alias, RUH-10), the criteria
// the brand entered, its message as plain text; once closed, how it ended, in the column. The message is a text node
// in a frame of its own, `dir="auto"`, every line break kept, long words broken, never cut: a hidden control
// character cannot reorder what is around it (L3FS-7: the server neutralizes them, `plainText` does it again). No
// amount, no tariff, no creator's name, no export (D48, D78).
import Link from "next/link";
import { messages } from "@/messages/fr";
import { cn, HELP_CLASSES } from "./auth-classes";
import { LINK_CLASSES } from "./bo-classes";
import { ClosedSummary } from "./DossierParts";
import {
  compatibleHref,
  IDENTIFIED_SEARCH_HREF,
} from "./identified-search-view";
import {
  closureWords,
  criteriaTexts,
  joinedCreatorsOf,
  plainText,
  type TeamSelectionView,
} from "./team-selection-view";
import { ChipList } from "./ui/ChipList";
import { PropertyList } from "./ui/PropertyList";
import { Section } from "./ui/Section";
import { formatDateTime } from "./view-model";

const t = messages.teamSelectionReview;

/** The message in a frame of its own (as the brief of a campaign): plain text, line breaks kept, never cut. */
const MESSAGE_CLASSES = cn(
  "rounded-md border-(length:--border-width-thin) border-border-default bg-surface-page p-3",
  "text-sm break-words whitespace-pre-wrap text-text-primary",
);

function requestProperties(view: TeamSelectionView) {
  const { request } = view;
  const brand =
    request.brandName === null || request.brandName.trim() === ""
      ? messages.teamSelectionQueue.unknownBrand
      : plainText(request.brandName);
  const campaign =
    request.campaign === null
      ? t.noCampaign
      : request.campaign.title === null
        ? t.untitledCampaign
        : plainText(request.campaign.title);
  return [
    { label: t.brand, value: brand },
    { label: t.campaign, value: campaign },
    { label: t.createdAt, value: formatDateTime(request.createdAt) },
    { label: t.deadline, value: formatDateTime(request.slaDueAt) },
  ];
}

/** The selection the brand joined: its creators by alias, each linked to its record; nothing when none was joined. */
function JoinedSelection({ view }: { view: TeamSelectionView }) {
  const creators = joinedCreatorsOf(view.request);
  if (creators === null) {
    return null;
  }
  return (
    <Section variant="bo" as="h3" title={t.sections.joined}>
      {creators.length === 0 ? (
        <p data-selection-joined-empty className="text-sm text-text-primary">
          {t.joinedEmpty}
        </p>
      ) : (
        <ul data-selection-joined className="flex flex-col gap-1 text-sm">
          {creators.map((creator) => (
            <li key={creator.accountId}>
              <Link href={creator.href} className={LINK_CLASSES}>
                {creator.label}
              </Link>
            </li>
          ))}
        </ul>
      )}
      <p className={HELP_CLASSES}>{t.joinedHelp}</p>
    </Section>
  );
}

/** « Demande de la marque » (E05.9-S02): who asked, from which campaign, when; the way on to the search. */
export function RequestSection({ view }: { view: TeamSelectionView }) {
  const { request } = view;
  return (
    <Section
      variant="bo"
      title={t.sections.request}
      data-review-block="request"
    >
      <PropertyList items={requestProperties(view)} />
      <p className="text-sm">
        <Link
          href={
            request.campaign === null
              ? IDENTIFIED_SEARCH_HREF
              : compatibleHref(request.campaign.id)
          }
          className={LINK_CLASSES}
        >
          {request.campaign === null ? t.searchFree : t.searchCompatible}
        </Link>
      </p>
      <JoinedSelection view={view} />
    </Section>
  );
}

/** « Critères saisis par la marque » (E05.9-S03): one chip each, none says so. */
export function CriteriaSection({ view }: { view: TeamSelectionView }) {
  const criteria = criteriaTexts(view.request);
  return (
    <Section
      variant="bo"
      title={t.sections.criteria}
      data-review-block="criteria"
    >
      {criteria.length === 0 ? (
        <p className="text-sm text-text-primary">{t.criteriaNone}</p>
      ) : (
        <ChipList
          items={criteria}
          label={t.sections.criteria}
          data-selection-criteria=""
        />
      )}
      <p className={HELP_CLASSES}>{t.criteriaHelp}</p>
    </Section>
  );
}

/** « Message de la marque » (E05.9-S04): plain text, `dir="auto"`, bidirectional controls removed (L3FS-7). */
export function MessageSection({ view }: { view: TeamSelectionView }) {
  const { message } = view.request;
  return (
    <Section
      variant="bo"
      title={t.sections.message}
      data-review-block="message"
    >
      {message === null || plainText(message).trim() === "" ? (
        <p className="text-sm text-text-primary">{t.messageNone}</p>
      ) : (
        <p data-selection-message dir="auto" className={MESSAGE_CLASSES}>
          {plainText(message)}
        </p>
      )}
      <p className={HELP_CLASSES}>{t.messageHelp}</p>
    </Section>
  );
}

/** How a closed request ended, in the column: when, by whom, the reason, and the comment of « Autre ». */
export function ClosureBlock({ view }: { view: TeamSelectionView }) {
  const { closure } = view.request;
  if (closure === null) {
    return null;
  }
  const words = closureWords(closure);
  return (
    <div data-selection-closure="">
      <ClosedSummary
        lines={[words.line]}
        message={null}
        comment={
          words.note === null
            ? null
            : { label: t.closed.note, text: words.note, auto: true }
        }
      />
    </div>
  );
}
