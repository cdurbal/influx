// The submitted version of a brand page (E05b.2; RUJ-05b; docs/mvp/jalons/ruj/modele-archi.md §5): the address of
// its tab, what the decision screen hands it, and the page itself, group by group in the order of the page a
// creator reads (apps/web, `brandBodyOf`) without the facts compared with a creator, the campaigns nor the box
// (E05b-Q7). The values are `creatorPreview` alone, plus the submitted website domain, marked internal. Pure
// functions: nothing is decided here, and no contact detail nor identifier of an account goes through.
import type { OpenEntryResponse } from "@influx/contracts/backoffice-queues";
import type { CampaignBrandView } from "@influx/contracts/campaign-creator-view";
import { messages } from "@/messages/fr";
import type { BrandPreviewAnswer } from "@/lib/brand-preview-channel";
import { wordsWithAnd } from "./decision-summary";
import { humanCode, languageName } from "./queue-review-facts";
import { REVIEW_LIST } from "./queue-view-model";
import { countryName, formatDate } from "./view-model";

const t = messages.queueReview.preview;
const words = messages.identifiedSearch;

/** The address of the tab: the entry's own, with the version asked. The bare address alone claims. */
export function submittedVersionHref(entryId: string): string {
  return `${REVIEW_LIST}/${entryId}?version=soumise`;
}

/** The website as submitted: the revision's when the field is revised, the live one otherwise. */
export function submittedDomainOf(view: OpenEntryResponse): string | null {
  const revision = view.revisions.find(
    (candidate) => candidate.fieldCode === "advertiser.website_domain",
  );
  if (revision === undefined) {
    return view.profile.websiteDomain;
  }
  return revision.proposed.kind === "text" ? revision.proposed.text : null;
}

/** What the decision screen answers to its tab: nothing of the dossier beside these values. */
export function previewAnswerOf(
  view: OpenEntryResponse,
  logo: Blob | null,
): BrandPreviewAnswer {
  return {
    kind: "answer",
    entryId: view.entry.id,
    asOf: view.asOf,
    preview: view.creatorPreview,
    websiteDomain: submittedDomainOf(view),
    logo: view.creatorPreview.hasLogo ? logo : null,
  };
}

export type SubmittedGlanceCell = {
  label: string;
  value: string;
  verified?: boolean;
};

export type SubmittedGroup = { key: string; title: string; items: string[] };

export type SubmittedLine = {
  key: string;
  label: string;
  value: string;
  /** The website: read by agents alone, never on the page of a creator (RU-23). */
  internal: boolean;
};

export type SubmittedPageView = {
  name: string;
  verified: boolean;
  meta: string;
  tagline: string | null;
  presentation: string | null;
  glance: SubmittedGlanceCell[];
  looking: SubmittedGroup[];
  work: SubmittedLine[];
};

function labelOf(
  table: Readonly<Record<string, string>>,
  code: string,
): string {
  return table[code] ?? humanCode(code);
}

// the words a creator reads: the preview's own where they differ from the dossier's
const SECTORS = { ...words.sectors, ...t.sectors };
const TOPICS = { ...words.topics, ...t.topics };
const FORMATS = { ...words.formats, ...t.formats };

function capitalized(word: string): string {
  return word.charAt(0).toUpperCase() + word.slice(1);
}

function filled(text: string | null): string | null {
  return text === null || text.trim() === "" ? null : text;
}

function glanceOf(preview: CampaignBrandView): SubmittedGlanceCell[] {
  const cells: SubmittedGlanceCell[] = [];
  if (preview.badge !== null) {
    // the date of the badge is read, not drawn, as on the page of a creator
    cells.push({
      label: t.verifiedBy,
      value: formatDate(preview.badge.since),
      verified: true,
    });
  }
  if (preview.companySize !== null) {
    cells.push({
      label: t.people,
      value: labelOf(t.sizeBands, preview.companySize),
    });
  }
  if (preview.firstPublishedYear !== null) {
    cells.push({ label: t.since, value: String(preview.firstPublishedYear) });
  }
  return cells;
}

function lookingOf(preview: CampaignBrandView): SubmittedGroup[] {
  return [
    {
      key: "topics",
      title: t.looking.topics,
      items: preview.topics.map((code) => labelOf(TOPICS, code)),
    },
    {
      key: "networksFormats",
      title: t.looking.networksFormats,
      items: [
        ...preview.networks.map((code) =>
          labelOf(messages.verificationQueue.networks, code),
        ),
        ...preview.formats.map((code) => labelOf(FORMATS, code)),
      ],
    },
    {
      key: "audienceCountries",
      title: t.looking.audienceCountries,
      items: preview.audienceCountries.map(countryName),
    },
    {
      key: "workingLanguages",
      title: t.looking.workingLanguages,
      items: preview.workingLanguages.map((code) =>
        capitalized(languageName(code)),
      ),
    },
  ].filter((group) => group.items.length > 0);
}

function workOf(
  preview: CampaignBrandView,
  websiteDomain: string | null,
): SubmittedLine[] {
  const lines: [string, string, string | null, boolean][] = [
    [
      "collaborationRhythm",
      t.work.collaborationRhythm,
      preview.collaborationRhythm === null
        ? null
        : labelOf(t.rhythms, preview.collaborationRhythm),
      false,
    ],
    [
      "usageRights",
      t.work.usageRights,
      preview.usageRights.length === 0
        ? null
        : wordsWithAnd(
            preview.usageRights.map((code) => labelOf(t.usageRights, code)),
          ),
      false,
    ],
    [
      "exclusivity",
      t.work.exclusivity,
      preview.exclusivityBand === null
        ? null
        : labelOf(t.exclusivities, preview.exclusivityBand),
      false,
    ],
    [
      "nonMonetary",
      t.work.nonMonetary,
      preview.offersNonMonetary === null
        ? null
        : preview.offersNonMonetary
          ? t.yes
          : t.no,
      false,
    ],
    ["website", t.work.website, filled(websiteDomain), true],
  ];
  return lines.flatMap(([key, label, value, internal]) =>
    value === null ? [] : [{ key, label, value, internal }],
  );
}

export function submittedPageOf(
  preview: CampaignBrandView,
  websiteDomain: string | null,
): SubmittedPageView {
  const country = countryName(preview.country);
  return {
    name: preview.companyName,
    verified: preview.badge !== null,
    meta:
      preview.primarySector === null
        ? country
        : `${labelOf(SECTORS, preview.primarySector)}${messages.queueReview.separator}${country}`,
    tagline: filled(preview.tagline),
    presentation: filled(preview.presentation),
    glance: glanceOf(preview),
    looking: lookingOf(preview),
    work: workOf(preview, websiteDomain),
  };
}
