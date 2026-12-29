// The words of queue 8 on a phone (D58, P13; docs/mvp/17b §1.7, §3.1; jalons/l4k/vues-telephone.md §1, §2). Pure functions,
// outside the components. A phone shows no identity: of the brand, its trading name; of the creator, the alias; never a
// registered name, a contact, a real name, a pseudonym, a link nor an exact figure (the screen is a mask, the server
// the authority, P13). No amount, no rate (D48, D78). It decides nothing: the base and apps/api do.
import type {
  IntroductionBrand,
  IntroductionCase,
  IntroductionCreator,
} from "@influx/contracts/backoffice-introductions";
import { messages } from "@/messages/fr";
import type { RevealStep } from "./IntroductionReviewDecision";
import {
  brandWords,
  campaignWords,
  creatorWords,
  INTRODUCTION_LIST,
  originWords,
  referenceWords,
  type IntroductionListRow,
} from "./introduction-queue-view";
import {
  brandLines,
  creatorLines,
  type Line,
} from "./introduction-review-view";
import { dueShort, lockShort } from "./queue-view-model";
import { plainText } from "./team-selection-view";

const t = messages.phone;
const review = messages.introductionReview;

/** A line of the list of queue 8 on a phone: what a row says, in the order of the mockup, and where it leads. */
export type PhoneRow = {
  id: string;
  href: string;
  /** The name of the link: what the row writes, in its order (deadline « Hors délai » included), so a screen reader hears it all. */
  label: string;
  brand: string;
  reference: string;
  /** The deadline in words, the entries past it written « Hors délai » (never the colour alone); null: none. */
  due: { late: boolean; text: string } | null;
  origin: string;
  alias: string;
  campaign: string;
  /** The holder of the lock, « Pris par … »; null when the entry is free. */
  holder: string | null;
  /** The three lines a row draws, already composed: « Maison Lune · MER-… », « Origine · alias », « Campagne · Pris par … ». */
  title: string;
  source: string;
  place: string;
};

const JOINER = " · ";

/** The name of a row: its visible words, in the order they are drawn, joined by a full stop (J5, label in name, WCAG 2.5.3). */
export function phoneRowLabel(parts: ReadonlyArray<string | null>): string {
  return parts.filter((part): part is string => part !== null).join(". ");
}

/** The sheet of a reveal after the server refused: on a phone it stays open, so the error is read where the agent looks (J3). */
export function revealAfterRefusal(
  phone: boolean,
  step: RevealStep | null,
): RevealStep | null {
  return phone ? step : null;
}

export function phoneRowOf(row: IntroductionListRow, asOf: string): PhoneRow {
  const due = row.hasDeadline ? dueShort(row, asOf) : null;
  const lock = lockShort(row);
  const title = [brandWords(row), referenceWords(row)].join(JOINER);
  const source = [originWords(row.origin), creatorWords(row)].join(JOINER);
  const place = [
    campaignWords(row),
    ...(lock === null ? [] : [t.queue.holder(lock)]),
  ].join(JOINER);
  return {
    id: row.id,
    href: `${INTRODUCTION_LIST}/${row.id}`,
    label: phoneRowLabel([
      title,
      due === null ? null : due.late ? t.queue.overdue(due.text) : due.text,
      source,
      place,
    ]),
    brand: brandWords(row),
    reference: referenceWords(row),
    due:
      due === null
        ? null
        : {
            late: due.late,
            text: due.late ? t.queue.overdue(due.text) : due.text,
          },
    origin: originWords(row.origin),
    alias: creatorWords(row),
    campaign: campaignWords(row),
    holder: lock === null ? null : t.queue.holder(lock),
    title,
    source,
    place,
  };
}

/** The brand as a phone reads it: the lines of the workstation without the contact. */
export function phoneBrandLines(brand: IntroductionBrand): Line[] {
  return brandLines(brand).filter(
    (line) => line.label !== review.brand.contact,
  );
}

/** The creator as a phone reads it: the lines of the workstation without the real name. */
export function phoneCreatorLines(creator: IntroductionCreator): Line[] {
  return creatorLines(creator).filter(
    (line) => line.label !== review.creator.realName,
  );
}

/** The recap of a reveal on a phone (EC-L4K-B-1): the trading name, the alias, the campaign and the effects, no name. */
export function phoneRevealLines(file: IntroductionCase): Line[] {
  const r = messages.phone.reveal;
  const reveal = review.decision.reveal;
  const brand =
    file.advertiser.tradingName === null ||
    plainText(file.advertiser.tradingName).trim() === ""
      ? review.brand.unknownName
      : plainText(file.advertiser.tradingName);
  const alias =
    file.creator.alias === null || plainText(file.creator.alias).trim() === ""
      ? review.creator.noAlias
      : plainText(file.creator.alias);
  const campaign =
    file.campaign === null
      ? reveal.noCampaign
      : reveal.campaignLine(
          file.campaign.title === null
            ? review.situation.untitledCampaign
            : plainText(file.campaign.title),
          file.campaign.reference === null
            ? null
            : plainText(file.campaign.reference),
        );
  return [
    { label: r.brand, value: brand },
    { label: r.creator, value: alias },
    { label: r.campaign, value: campaign },
    { label: r.effects, value: reveal.effectLines.join(" ") },
  ];
}
