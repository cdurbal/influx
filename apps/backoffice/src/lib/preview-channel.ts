// The one channel between a screen of the backoffice and the tab of its preview, and the only reader of
// `BroadcastChannel` in the backoffice (held by tests/guards.test.ts): E05b.2, the submitted version of a brand page
// opened from its decision screen (RUJ-05b; docs/mvp/jalons/ruj/modele-archi.md §5, modele-secu.md §5), and, since
// RUK-01, the public page of a brand opened from its record (E06-Q05; jalons/ruk/modele-archi.md §3, modele-secu.md
// S4). One name per sort, the name of E05b.2 kept. The tab asks for one object, the screen of that object answers with
// what it already holds: nothing is read again from apps/api, so nothing is claimed, extended or journaled. An answer
// holds what a creator would read and the picture of the logo, never the contact person, the identified view, an
// internal block, a review token, a reason, a comment nor the typed work: a message with any other key, for another
// object or whose view fails its schema is refused. Nothing is stored on either side; the channel closes with them.
import {
  campaignBrandViewSchema,
  type CampaignBrandView,
} from "@influx/contracts/campaign-creator-view";

/** One sort of preview: its channel, the key that names its object, the keys of its answer, its parser. */
type PreviewSort<Answer> = {
  name: string;
  idKey: string;
  answerKeys: string;
  parse: (message: Record<string, unknown>) => Answer | null;
};

function recordOf(data: unknown): Record<string, unknown> | null {
  return typeof data === "object" && data !== null
    ? (data as Record<string, unknown>)
    : null;
}

/** A picture of an image the screen already holds, or none. */
function isLogo(logo: unknown): logo is Blob | null {
  return (
    logo === null || (logo instanceof Blob && logo.type.startsWith("image/"))
  );
}

function isRequest<Answer>(
  sort: PreviewSort<Answer>,
  data: unknown,
  id: string,
): boolean {
  const message = recordOf(data);
  return message?.kind === "request" && message[sort.idKey] === id;
}

function answerOf<Answer>(
  sort: PreviewSort<Answer>,
  data: unknown,
  id: string,
): Answer | null {
  const message = recordOf(data);
  if (
    message === null ||
    message.kind !== "answer" ||
    message[sort.idKey] !== id ||
    Object.keys(message).sort().join() !== sort.answerKeys
  ) {
    return null;
  }
  return sort.parse(message);
}

/** The side of the screen: answers the requests for its own object while it is mounted. */
function serve<Answer>(
  sort: PreviewSort<Answer>,
  id: string,
  read: () => Answer | null,
): () => void {
  const channel = new BroadcastChannel(sort.name);
  channel.onmessage = (event: MessageEvent<unknown>) => {
    if (!isRequest(sort, event.data, id)) {
      return;
    }
    const answer = read();
    if (answer !== null) {
      channel.postMessage(answer);
    }
  };
  return () => channel.close();
}

/** The side of the tab: asks once, and hears the first answer that holds. */
function request<Answer>(
  sort: PreviewSort<Answer>,
  id: string,
  onAnswer: (answer: Answer) => void,
): () => void {
  const channel = new BroadcastChannel(sort.name);
  channel.onmessage = (event: MessageEvent<unknown>) => {
    const answer = answerOf(sort, event.data, id);
    if (answer !== null) {
      channel.close();
      onAnswer(answer);
    }
  };
  channel.postMessage({ kind: "request", [sort.idKey]: id });
  return () => channel.close();
}

// --- E05b.2: the submitted version of a brand page, from the decision screen of its entry ----------------------

export type BrandPreviewAnswer = {
  kind: "answer";
  entryId: string;
  /** The database instant of the opening the values come from. */
  asOf: string;
  preview: CampaignBrandView;
  /** The submitted website domain: internal, read by agents alone. */
  websiteDomain: string | null;
  /** The picture of the logo the decision screen has read; null without one. */
  logo: Blob | null;
};

const SUBMITTED: PreviewSort<BrandPreviewAnswer> = {
  name: "influx-bo-brand-preview",
  idKey: "entryId",
  answerKeys: "asOf,entryId,kind,logo,preview,websiteDomain",
  parse: (message) => {
    const { asOf, websiteDomain, logo, entryId } = message;
    const preview = campaignBrandViewSchema.safeParse(message.preview);
    if (
      !preview.success ||
      typeof entryId !== "string" ||
      typeof asOf !== "string" ||
      Number.isNaN(Date.parse(asOf)) ||
      !(websiteDomain === null || typeof websiteDomain === "string") ||
      !isLogo(logo)
    ) {
      return null;
    }
    return {
      kind: "answer",
      entryId,
      asOf,
      preview: preview.data,
      websiteDomain,
      logo,
    };
  },
};

export function isBrandPreviewRequest(data: unknown, entryId: string): boolean {
  return isRequest(SUBMITTED, data, entryId);
}

/** The answer for this entry, checked as a whole; null for anything else. */
export function brandPreviewAnswerOf(
  data: unknown,
  entryId: string,
): BrandPreviewAnswer | null {
  return answerOf(SUBMITTED, data, entryId);
}

export function serveBrandPreview(
  entryId: string,
  read: () => BrandPreviewAnswer | null,
): () => void {
  return serve(SUBMITTED, entryId, read);
}

export function requestBrandPreview(
  entryId: string,
  onAnswer: (answer: BrandPreviewAnswer) => void,
): () => void {
  return request(SUBMITTED, entryId, onAnswer);
}

// --- RUK-01: the public page of a brand, from the record of its account (E06-Q05) -------------------------------

export type PublicPageAnswer = {
  kind: "answer";
  accountId: string;
  /** The public view of the published profile, as the record was served it (`brand.publicView`). */
  preview: CampaignBrandView;
  /** The picture of the active logo the record holds; null without one. */
  logo: Blob | null;
};

const PUBLIC_PAGE: PreviewSort<PublicPageAnswer> = {
  name: "influx-bo-brand-public-page",
  idKey: "accountId",
  answerKeys: "accountId,kind,logo,preview",
  parse: (message) => {
    const { logo, accountId } = message;
    const preview = campaignBrandViewSchema.safeParse(message.preview);
    if (!preview.success || typeof accountId !== "string" || !isLogo(logo)) {
      return null;
    }
    return { kind: "answer", accountId, preview: preview.data, logo };
  },
};

/** The answer for this account, checked as a whole; null for anything else. */
export function publicPageAnswerOf(
  data: unknown,
  accountId: string,
): PublicPageAnswer | null {
  return answerOf(PUBLIC_PAGE, data, accountId);
}

export function servePublicPage(
  accountId: string,
  read: () => PublicPageAnswer | null,
): () => void {
  return serve(PUBLIC_PAGE, accountId, read);
}

export function requestPublicPage(
  accountId: string,
  onAnswer: (answer: PublicPageAnswer) => void,
): () => void {
  return request(PUBLIC_PAGE, accountId, onAnswer);
}
