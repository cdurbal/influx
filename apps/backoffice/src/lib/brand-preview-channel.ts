// The one channel between the decision screen of a brand profile and the tab of its submitted version (E05b.2;
// RUJ-05b; docs/mvp/jalons/ruj/modele-archi.md §5, modele-secu.md §5), and the only reader of `BroadcastChannel`
// in the backoffice (held by tests/guards.test.ts). The tab asks for one entry, the decision screen of that entry
// answers with what it already holds: nothing is read again from apps/api, so nothing is claimed, extended or
// journaled. An answer holds what a creator would read, the submitted domain and the logo's picture, never the
// contact person, the review token, a reason nor the typed work: a message with any other key is refused.
// Nothing is stored on either side.
import {
  campaignBrandViewSchema,
  type CampaignBrandView,
} from "@influx/contracts/campaign-creator-view";

const CHANNEL_NAME = "influx-bo-brand-preview";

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

const ANSWER_KEYS = "asOf,entryId,kind,logo,preview,websiteDomain";

function recordOf(data: unknown): Record<string, unknown> | null {
  return typeof data === "object" && data !== null
    ? (data as Record<string, unknown>)
    : null;
}

export function isBrandPreviewRequest(data: unknown, entryId: string): boolean {
  const message = recordOf(data);
  return message?.kind === "request" && message.entryId === entryId;
}

/** The answer for this entry, checked as a whole; null for anything else. */
export function brandPreviewAnswerOf(
  data: unknown,
  entryId: string,
): BrandPreviewAnswer | null {
  const message = recordOf(data);
  if (
    message === null ||
    message.kind !== "answer" ||
    message.entryId !== entryId ||
    Object.keys(message).sort().join() !== ANSWER_KEYS
  ) {
    return null;
  }
  const { asOf, websiteDomain, logo } = message;
  const preview = campaignBrandViewSchema.safeParse(message.preview);
  if (
    !preview.success ||
    typeof asOf !== "string" ||
    Number.isNaN(Date.parse(asOf)) ||
    !(websiteDomain === null || typeof websiteDomain === "string") ||
    !(logo === null || (logo instanceof Blob && logo.type.startsWith("image/")))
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
}

/** The side of the decision screen: answers the requests for its own entry while it is mounted. */
export function serveBrandPreview(
  entryId: string,
  read: () => BrandPreviewAnswer | null,
): () => void {
  const channel = new BroadcastChannel(CHANNEL_NAME);
  channel.onmessage = (event: MessageEvent<unknown>) => {
    if (!isBrandPreviewRequest(event.data, entryId)) {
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
export function requestBrandPreview(
  entryId: string,
  onAnswer: (answer: BrandPreviewAnswer) => void,
): () => void {
  const channel = new BroadcastChannel(CHANNEL_NAME);
  channel.onmessage = (event: MessageEvent<unknown>) => {
    const answer = brandPreviewAnswerOf(event.data, entryId);
    if (answer !== null) {
      channel.close();
      onAnswer(answer);
    }
  };
  channel.postMessage({ kind: "request", entryId });
  return () => channel.close();
}
