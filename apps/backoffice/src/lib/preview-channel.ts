// The one channel between a screen of the backoffice and the tab of its preview, and the only reader of
// `BroadcastChannel` in the backoffice (held by tests/guards.test.ts): E05b.2, the submitted version of a brand page
// opened from its decision screen (RUJ-05b; docs/mvp/jalons/ruj/modele-archi.md §5, modele-secu.md §5), and, since
// RUK-01, the public page of a brand opened from its record (E06-Q05; jalons/ruk/modele-archi.md §3, modele-secu.md
// S4). One name per sort, the name of E05b.2 kept. The tab asks for one object, the screen of that object answers with
// what it already holds: nothing is read again from apps/api, so nothing is claimed, extended or journaled. An answer
// holds what a creator would read and the picture of the logo, never the contact person, the identified view, an
// internal block, a review token, a reason, a comment nor the typed work: a message with any other key, for another
// object or whose view fails its schema is refused. Nothing is stored on either side; the channel closes with them.
// RUK-03b (E06-Q05, EC-RUK-03-1; modele-archi.md §3, modele-secu.md S4): the anonymous profile of a creator, answered
// by the record of its account with the layer A it was served (`creator.anonymousView`) and the pictures of the
// visuals that view names and the record already drew at the agent's gesture, never one read for the channel.
// RUK-04 (E17-Q03; modele-archi.md §3, modele-secu.md S4): the campaign as a creator reads it, answered by the
// record of that campaign with the view it was served (`creatorView`), the picture of the active logo of its brand
// and the photos that view names and the record already drew at the agent's gesture. Never the internal block.
import {
  campaignBrandViewSchema,
  campaignCreatorViewSchema,
  type CampaignBrandView,
  type CampaignCreatorView,
} from "@influx/contracts/campaign-creator-view";
import {
  creatorProjectionBeforeSchema,
  type CreatorProjectionBefore,
} from "@influx/contracts/creator-projection";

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

/** A picture the screen already holds, under the id the view names it by. */
export type HeldPicture = { id: string; image: Blob };

/** A picture the screen already holds. */
function isImage(image: unknown): image is Blob {
  return image instanceof Blob && image.type.startsWith("image/");
}

/** A picture of an image the screen already holds, or none. */
function isLogo(logo: unknown): logo is Blob | null {
  return logo === null || isImage(logo);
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

// --- RUK-03b: the anonymous profile of a creator, from the record of its account (E06-Q05) -----------------------

/** The picture of a visual the anonymous view names, drawn by the record at the agent's gesture. */
export type AnonymousProfileVisual = HeldPicture;

export type AnonymousProfileAnswer = {
  kind: "answer";
  accountId: string;
  /** The layer A of the published profile, as the record was served it (`creator.anonymousView`). */
  preview: CreatorProjectionBefore;
  /** The pictures the record holds of the visuals of `preview`, each once; the others are drawn as not loaded. */
  visuals: AnonymousProfileVisual[];
};

/** The held pictures, each of a visual the view names, once, with these keys alone; null for anything else. */
function heldVisualsOf(
  visuals: unknown,
  named: ReadonlySet<string>,
): HeldPicture[] | null {
  if (!Array.isArray(visuals)) {
    return null;
  }
  const held: HeldPicture[] = [];
  for (const candidate of visuals as unknown[]) {
    const visual = recordOf(candidate);
    if (
      visual === null ||
      Object.keys(visual).sort().join() !== "id,image" ||
      typeof visual.id !== "string" ||
      !named.has(visual.id) ||
      held.some((other) => other.id === visual.id) ||
      !isImage(visual.image)
    ) {
      return null;
    }
    held.push({ id: visual.id, image: visual.image });
  }
  return held;
}

const ANONYMOUS_PROFILE: PreviewSort<AnonymousProfileAnswer> = {
  name: "influx-bo-creator-anonymous-profile",
  idKey: "accountId",
  answerKeys: "accountId,kind,preview,visuals",
  parse: (message) => {
    const { accountId } = message;
    const preview = creatorProjectionBeforeSchema.safeParse(message.preview);
    if (!preview.success || typeof accountId !== "string") {
      return null;
    }
    const visuals = heldVisualsOf(
      message.visuals,
      new Set(preview.data.visuals.map((visual) => visual.id)),
    );
    return visuals === null
      ? null
      : { kind: "answer", accountId, preview: preview.data, visuals };
  },
};

/** The answer for this account, checked as a whole; null for anything else. */
export function anonymousProfileAnswerOf(
  data: unknown,
  accountId: string,
): AnonymousProfileAnswer | null {
  return answerOf(ANONYMOUS_PROFILE, data, accountId);
}

export function serveAnonymousProfile(
  accountId: string,
  read: () => AnonymousProfileAnswer | null,
): () => void {
  return serve(ANONYMOUS_PROFILE, accountId, read);
}

export function requestAnonymousProfile(
  accountId: string,
  onAnswer: (answer: AnonymousProfileAnswer) => void,
): () => void {
  return request(ANONYMOUS_PROFILE, accountId, onAnswer);
}

// --- RUK-04: the campaign as a creator reads it, from its record (E17-Q03) ---------------------------------------

export type CampaignViewAnswer = {
  kind: "answer";
  campaignId: string;
  /** The view of the published version, as the record was served it (`creatorView.campaign`). */
  campaign: CampaignCreatorView;
  /** The public view of the brand (`creatorView.brand`); null while its profile is not published. */
  brand: CampaignBrandView | null;
  /** The picture of the active logo the record holds; null without one. */
  logo: Blob | null;
  /** The photos the record holds of those `campaign` names, each once; the others are drawn as not loaded. */
  photos: HeldPicture[];
};

const CAMPAIGN_VIEW: PreviewSort<CampaignViewAnswer> = {
  name: "influx-bo-campaign-creator-view",
  idKey: "campaignId",
  answerKeys: "brand,campaign,campaignId,kind,logo,photos",
  parse: (message) => {
    const { campaignId, logo } = message;
    const campaign = campaignCreatorViewSchema.safeParse(message.campaign);
    const brand = campaignBrandViewSchema.nullable().safeParse(message.brand);
    if (
      !campaign.success ||
      !brand.success ||
      typeof campaignId !== "string" ||
      !isLogo(logo)
    ) {
      return null;
    }
    const photos = heldVisualsOf(
      message.photos,
      new Set(campaign.data.photos.map((photo) => photo.id)),
    );
    return photos === null
      ? null
      : {
          kind: "answer",
          campaignId,
          campaign: campaign.data,
          brand: brand.data,
          logo,
          photos,
        };
  },
};

/** The answer for this campaign, checked as a whole; null for anything else. */
export function campaignViewAnswerOf(
  data: unknown,
  campaignId: string,
): CampaignViewAnswer | null {
  return answerOf(CAMPAIGN_VIEW, data, campaignId);
}

export function serveCampaignView(
  campaignId: string,
  read: () => CampaignViewAnswer | null,
): () => void {
  return serve(CAMPAIGN_VIEW, campaignId, read);
}

export function requestCampaignView(
  campaignId: string,
  onAnswer: (answer: CampaignViewAnswer) => void,
): () => void {
  return request(CAMPAIGN_VIEW, campaignId, onAnswer);
}
