// What a member reads before it acts, and the draft of the creator's application (docs/mvp/11 RG46,
// RG47, RG51, RG52, RG63, RG66; 10 RG53; 03 C(18); D45, D46, D48, D78; jalons/l4b/modele.md §2, §3, §6,
// §7). The doors of the base answer, and each answer is checked WHOLE and strict before anything is chosen
// from it. Nothing here writes a queue entry, an introduction nor a counter; nothing here reads an amount.
// - the counters: the caps of the session's member, never P3 nor P4 (modele §2);
// - the state of a pair for the brand: its own acts alone, so that a refusal, a block or the creator's
//   own application are all `available` (modele §6; the fiche's stop if a refusal is revealed);
// - the eligibility of a creator for a campaign: the five conditions of RG46 each with its own reason;
// - the draft: read and saved through the doors of 0418, which answer an unknown campaign as one that
//   does not exist (EC-L4A-02-6), the formats of a save held to the common ground of the campaign's
//   deliverables and the profile's couples (RG47). The contact signals of its texts are given back to
//   their author, never stored nor logged (RG51, C(26)).
import {
  applicationDraftSchema,
  applicationDraftSavedResponseSchema,
  applicationEligibilityResponseSchema,
  counterListResponseSchema,
  pairStateResponseSchema,
  type ApplicationCondition,
  type ApplicationDraft,
  type ApplicationDraftPayload,
  type ApplicationDraftSavedResponse,
  type ApplicationEligibilityResponse,
  type Counter,
  type CounterListResponse,
  type PairStateResponse,
  type SubmissionFormat,
} from "@influx/contracts/introductions";
import * as z from "zod";
import type { Transaction } from "../../db/index.ts";
import { readCreatorPublicProjection } from "../profiles/creator/public-projection.ts";
import {
  isRefusal,
  readOpenCampaignDeliverables,
  type OpenCampaignRefusal,
} from "../search/open-campaigns/open-campaigns.ts";
import { contactSignalsOf } from "./introductions.ts";
import {
  callSaveApplicationDraft,
  deleteApplicationDraft,
  readApplicationDraftRow,
  readOwnCounterRows,
  readOwnIntroductionCards,
  readOwnOfferedFormats,
  readPairStateRow,
} from "./repository.ts";

const counterRowSchema = z.strictObject({
  cap_key: z.enum([
    "application_max_active_per_creator",
    "application_max_new_per_creator_24h",
    "contact_request_max_active_per_advertiser",
  ]),
  used: z.number().int().min(0),
  cap: z.number().int().min(0),
  releases_at: z.iso.datetime().nullable(),
});

function countersOf(
  rows: Awaited<ReturnType<typeof readOwnCounterRows>>,
): Counter[] {
  return rows.map((row) => {
    const parsed = counterRowSchema.parse(row);
    return {
      capKey: parsed.cap_key,
      used: parsed.used,
      cap: parsed.cap,
      releasesAt: parsed.releases_at,
    };
  });
}

/** GET /v1/me/counters: the caps of the member (a creator P1 and P2, a brand P5). */
export async function readOwnCounters(
  tx: Transaction,
): Promise<CounterListResponse> {
  return counterListResponseSchema.parse({
    counters: countersOf(await readOwnCounterRows(tx)),
  });
}

const pairRowSchema = z.strictObject({
  state: z.enum(["brand_unpublished", "open", "requested", "available"]),
  introduction_id: z.uuid().nullable(),
  requested_at: z.iso.datetime().nullable(),
});

/** GET /v1/me/contact-requests/pair/:alias: the state of the pair, from the brand's own acts alone. */
export async function readPairState(
  tx: Transaction,
  creatorAlias: string,
): Promise<PairStateResponse> {
  const row = await readPairStateRow(tx, creatorAlias);
  if (row === null) {
    throw new Error("read_pair_state returned nothing");
  }
  const parsed = pairRowSchema.parse(row);
  switch (parsed.state) {
    case "open":
      return pairStateResponseSchema.parse({
        state: "open",
        introductionId: parsed.introduction_id,
      });
    case "requested":
      return pairStateResponseSchema.parse({
        state: "requested",
        sentAt: parsed.requested_at,
      });
    default:
      return pairStateResponseSchema.parse({ state: parsed.state });
  }
}

/**
 * RG46 point 3 and RG47: the (network, format) couples of the campaign's deliverables that the creator
 * offers. A format of a network is offered on that network; a ugc_* format (no network of its own) on any.
 */
export function commonFormatsOf(
  deliverables: readonly SubmissionFormat[],
  offered: readonly { networkCode: string | null; formatCode: string }[],
): SubmissionFormat[] {
  const common: SubmissionFormat[] = [];
  const seen = new Set<string>();
  for (const line of deliverables) {
    const key = `${line.networkCode}/${line.formatCode}`;
    if (seen.has(key)) continue;
    const isOffered = offered.some(
      (couple) =>
        couple.formatCode === line.formatCode &&
        (couple.networkCode === null ||
          couple.networkCode === line.networkCode),
    );
    if (isOffered) {
      seen.add(key);
      common.push({
        networkCode: line.networkCode,
        formatCode: line.formatCode,
      });
    }
  }
  return common;
}

/** The states in which an application of the creator still holds its campaign (11 RG62, RG66). */
const HOLDING_STATES: readonly string[] = ["pending", "approved", "open"];

/** Whether an own application is the creator's attempt (0420: not once the brand withdrew it). */
function countsAsAttempt(submission: unknown): boolean {
  return !(
    typeof submission === "object" &&
    submission !== null &&
    "counts_as_attempt" in submission &&
    submission.counts_as_attempt === false
  );
}

/** A condition's details when it has none: a fresh object at each use. */
const noDetail = (): Pick<
  ApplicationCondition,
  "networks" | "capKey" | "releasesAt" | "appliedAt"
> => ({ networks: [], capKey: null, releasesAt: null, appliedAt: null });

function met(code: ApplicationCondition["code"]): ApplicationCondition {
  return { code, met: true, reason: null, ...noDetail() };
}

export type EligibilityOutcome =
  | { kind: "served"; response: ApplicationEligibilityResponse }
  | { kind: "refused"; refusal: OpenCampaignRefusal };

/**
 * GET /v1/me/application-eligibility/:campaignId (11 RG46, RG63, RG66): the five conditions, each with its
 * own reason, the formats the creator may propose and its counters. The campaign is read through the door
 * of the record, which journals and refuses as it does for the page itself (answered after the COMMIT).
 * - 1 the storefront is published; 2 the account is neither suspended nor in deletion: the session refuses
 *   such an account before any route, so the condition is met by every answer this route can give;
 * - 3 a couple in common with the deliverables; 4 the « audience vérifiée » restriction: no campaign
 *   carries one while the option is off (11 CA52), so it is met and names no network;
 * - 5 no cap reached: the application it already holds (RG66), the two attempts of the pair (P4), then
 *   P1 and P2 of its counters; P3 closes the campaign (RG65), which the record already says.
 * The base's door stays the judge of an application; this is the reading that explains it.
 */
export async function readEligibility(
  tx: Transaction,
  campaignId: string,
  creatorAccountId: string,
): Promise<EligibilityOutcome> {
  const campaign = await readOpenCampaignDeliverables(tx, campaignId);
  if (isRefusal(campaign)) {
    return { kind: "refused", refusal: campaign };
  }
  const projection = await readCreatorPublicProjection(tx, creatorAccountId);
  const published = projection?.published === true;
  const common = commonFormatsOf(
    campaign.deliverables,
    await readOwnOfferedFormats(tx),
  );
  const counters = countersOf(await readOwnCounterRows(tx));
  const cards = (await readOwnIntroductionCards(tx, null)).filter(
    (card) =>
      card.side === "creator" &&
      card.origin === "creator_application" &&
      card.campaign_id === campaignId,
  );
  const holding = cards.find((card) => HOLDING_STATES.includes(card.state));
  const reachedCounter = counters.find(
    (counter) =>
      counter.capKey !== "contact_request_max_active_per_advertiser" &&
      counter.used >= counter.cap,
  );

  const caps: ApplicationCondition = (() => {
    const base = {
      code: "caps_available" as const,
      met: false,
      ...noDetail(),
    };
    if (campaign.applicationsClosed) {
      return { ...base, reason: "campaign_closed" };
    }
    if (holding !== undefined) {
      return {
        ...base,
        reason: "already_applied",
        appliedAt: holding.submitted_at,
      };
    }
    // 11 RG66, RG67: a second attempt follows a refusal only; a first attempt withdrawn or expired closes
    // the campaign to its creator (the door answers application_attempt), a refusal's corrigibility is the
    // door's to judge (L4C). 0420 (l4b/modele.md §10): an application whose introduction the brand
    // withdrew is not an attempt (counts_as_attempt false).
    const attempts = cards.filter((card) =>
      countsAsAttempt(card.own_submission),
    );
    const first = attempts[0];
    if (
      attempts.length >= 2 ||
      (first !== undefined && first.state !== "rejected")
    ) {
      return {
        ...base,
        reason: "cap_reached",
        capKey: "application_max_per_creator_campaign",
      };
    }
    if (reachedCounter !== undefined) {
      return {
        ...base,
        reason: "cap_reached",
        capKey: reachedCounter.capKey as
          | "application_max_active_per_creator"
          | "application_max_new_per_creator_24h",
        releasesAt: reachedCounter.releasesAt,
      };
    }
    return met("caps_available");
  })();

  const conditions: ApplicationCondition[] = [
    published
      ? met("profile_published")
      : {
          code: "profile_published",
          met: false,
          reason: "profile_not_published",
          ...noDetail(),
        },
    met("account_active"),
    common.length > 0
      ? met("common_format")
      : {
          code: "common_format",
          met: false,
          reason: "no_common_format",
          ...noDetail(),
        },
    met("verified_audience"),
    caps,
  ];
  return {
    kind: "served",
    response: applicationEligibilityResponseSchema.parse({
      campaignId,
      eligible: conditions.every((condition) => condition.met),
      conditions,
      commonFormats: common,
      counters: counters.filter(
        (counter) =>
          counter.capKey !== "contact_request_max_active_per_advertiser",
      ),
    }),
  };
}

const doorDraftFormatsSchema = z.array(
  z.strictObject({ network_code: z.string(), format_code: z.string() }),
);

function formatsOfDoor(value: unknown): SubmissionFormat[] {
  return doorDraftFormatsSchema.parse(value).map((format) => ({
    networkCode: format.network_code,
    formatCode: format.format_code,
  }));
}

/** GET /v1/me/application-drafts/:campaignId: its draft, null before the first save (11 RG52). */
export async function readDraft(
  tx: Transaction,
  campaignId: string,
): Promise<ApplicationDraft | null> {
  const row = await readApplicationDraftRow(tx, campaignId);
  if (row === null) {
    return null;
  }
  return applicationDraftSchema.parse({
    pitch: row.pitch,
    concept: row.concept,
    acceptsGift: row.accepts_gift,
    availableOnPeriod: row.available_on_period,
    formats: formatsOfDoor(row.formats),
    savedAt: row.saved_at,
  });
}

export type DraftSaveOutcome =
  | { kind: "saved"; response: ApplicationDraftSavedResponse }
  | { kind: "refused"; refusal: OpenCampaignRefusal }
  | { kind: "formats_not_offered" };

const formatKey = (format: SubmissionFormat): string =>
  `${format.networkCode}/${format.formatCode}`;

/**
 * PUT /v1/me/application-drafts/:campaignId: the draft saved as typed, its formats replaced as a whole.
 * The campaign is first judged by the door that reads the draft (an unknown, closed or invisible one is
 * `not_found`, EC-L4A-02-6). A format the draft does not already hold must belong to the common ground of
 * the campaign's deliverables and the profile's couples (RG47): only then is the door of the record read,
 * so that the autosave of a text spends nothing of the creator's bucket of reads (EC-L4B-04-2).
 */
export async function saveDraft(
  tx: Transaction,
  campaignId: string,
  body: ApplicationDraftPayload,
): Promise<DraftSaveOutcome> {
  const held = await readDraft(tx, campaignId);
  const heldKeys = new Set((held?.formats ?? []).map(formatKey));
  const added = body.formats.filter(
    (format) => !heldKeys.has(formatKey(format)),
  );
  if (added.length > 0) {
    const campaign = await readOpenCampaignDeliverables(tx, campaignId);
    if (isRefusal(campaign)) {
      return { kind: "refused", refusal: campaign };
    }
    const allowed = new Set(
      commonFormatsOf(
        campaign.deliverables,
        await readOwnOfferedFormats(tx),
      ).map(formatKey),
    );
    if (added.some((format) => !allowed.has(formatKey(format)))) {
      return { kind: "formats_not_offered" };
    }
  }
  const savedAt = await callSaveApplicationDraft(tx, {
    campaignId,
    pitch: body.pitch,
    concept: body.concept,
    acceptsGift: body.acceptsGift,
    availableOnPeriod: body.availableOnPeriod,
    formats: body.formats.map((format) => ({
      network_code: format.networkCode,
      format_code: format.formatCode,
    })),
  });
  return {
    kind: "saved",
    response: applicationDraftSavedResponseSchema.parse({
      savedAt,
      signals: contactSignalsOf({ pitch: body.pitch, concept: body.concept }),
    }),
  };
}

/** DELETE /v1/me/application-drafts/:campaignId: the creator's own draft, true when it held one. */
export async function discardDraft(
  tx: Transaction,
  campaignId: string,
): Promise<boolean> {
  return deleteApplicationDraft(tx, campaignId);
}
