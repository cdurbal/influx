// The members' own introductions, from the answers of the doors of the base to the strict contract
// (docs/mvp/13 RG14, RG15, RG63; 11 RG47, RG51, RG76; 03 C(18); D45, D46, D48, D78; jalons/l4b/modele.md
// §4, §7, §8). Each answer of a door is checked WHOLE and strict before anything is chosen from it: a
// door's answer of another shape fails here (a 500) rather than reach a member. The contact signals of
// the texts are computed here, given back to their author and never stored nor logged (RG51, C(26)):
// the text reaches the base as typed, unchanged.
import {
  applicationResponseSchema,
  contactRequestResponseSchema,
  introductionCardSchema,
  introductionOpeningSchema,
  introductionWithdrawalResponseSchema,
  INTRODUCTION_CAP_KEYS,
  type ApplicationPayload,
  type ApplicationResponse,
  type ContactRequestPayload,
  type ContactRequestResponse,
  type ContactSignalFinding,
  type IntroductionCard,
  type IntroductionOpening,
  type IntroductionWithdrawalResponse,
  type SubmissionFormat,
} from "@influx/contracts/introductions";
import * as z from "zod";
import type { Transaction } from "../../db/index.ts";
import { memberMessageSignals } from "../backoffice/queues/entry-alerts.ts";
import {
  callOpenIntroduction,
  callWithdrawIntroduction,
  deleteApplicationDraft,
  readOwnCampaignRevisedOn,
  readOwnIntroductionCards,
  type DoorFormat,
  type IntroductionCardRow,
} from "./repository.ts";

const doorOpeningSchema = z.discriminatedUnion("state", [
  z.strictObject({
    state: z.enum(["submitted", "invited", "open"]),
    introduction_id: z.uuid(),
  }),
  z.strictObject({ state: z.literal("unavailable") }),
  z.strictObject({
    state: z.literal("cap_reached"),
    cap_key: z.enum(INTRODUCTION_CAP_KEYS),
  }),
]);

const doorWithdrawalSchema = z.strictObject({
  state: z.literal("withdrawn"),
  introduction_id: z.uuid(),
});

const doorSubmissionSchema = z.strictObject({
  kind: z.enum(["brand_contact_request", "creator_application"]),
  pitch: z.string(),
  concept: z.string().nullable(),
  accepts_gift: z.boolean().nullable(),
  available_on_period: z.boolean().nullable(),
  // 0420: whether an application is the creator's attempt (P4), null for a contact request
  counts_as_attempt: z.boolean().nullable(),
  formats: z.array(
    z.strictObject({ network_code: z.string(), format_code: z.string() }),
  ),
});

function doorFormatsOf(formats: readonly SubmissionFormat[]): DoorFormat[] {
  return formats.map((format) => ({
    network_code: format.networkCode,
    format_code: format.formatCode,
  }));
}

function openingOf(answer: unknown): IntroductionOpening {
  const parsed = doorOpeningSchema.parse(answer);
  switch (parsed.state) {
    case "unavailable":
      return { state: "unavailable" };
    case "cap_reached":
      return { state: "cap_reached", capKey: parsed.cap_key };
    default:
      return introductionOpeningSchema.parse({
        state: parsed.state,
        introductionId: parsed.introduction_id,
      });
  }
}

/** RG51: the kinds of direct contact each text holds, its field named, never the text itself. */
export function contactSignalsOf(texts: {
  pitch: string | null;
  concept?: string | null;
}): ContactSignalFinding[] {
  const findings: ContactSignalFinding[] = [];
  for (const field of ["pitch", "concept"] as const) {
    const text = texts[field];
    if (text === undefined || text === null) continue;
    const kinds = memberMessageSignals(text);
    if (kinds.length > 0) {
      findings.push({ field, kinds });
    }
  }
  return findings;
}

/**
 * POST /v1/me/contact-requests: one door call per alias, in the order given, in the one transaction of
 * the request (modele §8); each alias gets its own state, P5 judged at each (13 RG14; 10 RG52).
 */
export async function requestContacts(
  tx: Transaction,
  body: ContactRequestPayload,
): Promise<ContactRequestResponse> {
  const formats = doorFormatsOf(body.formats);
  const campaignId = body.campaignId?.toLowerCase() ?? null;
  const results: ContactRequestResponse["results"] = [];
  for (const creatorAlias of body.creatorAliases) {
    const answer = await callOpenIntroduction(tx, {
      origin: "brand_contact_request",
      termsVersionId: body.termsVersionId.toLowerCase(),
      campaignId,
      creatorAlias,
      pitch: body.pitch,
      concept: null,
      acceptsGift: null,
      availableOnPeriod: null,
      formats,
    });
    results.push({ creatorAlias, result: openingOf(answer) });
  }
  return contactRequestResponseSchema.parse({
    results,
    signals: contactSignalsOf({ pitch: body.pitch }),
  });
}

/** POST /v1/me/applications: the creator's application to a campaign of its feed (11 RG47, RG62 to RG67). */
export async function apply(
  tx: Transaction,
  body: ApplicationPayload,
): Promise<ApplicationResponse> {
  const answer = await callOpenIntroduction(tx, {
    origin: "creator_application",
    termsVersionId: body.termsVersionId.toLowerCase(),
    campaignId: body.campaignId.toLowerCase(),
    creatorAlias: null,
    pitch: body.pitch,
    concept: body.concept,
    acceptsGift: body.acceptsGift,
    availableOnPeriod: body.availableOnPeriod,
    formats: doorFormatsOf(body.formats),
  });
  const result = openingOf(answer);
  if (result.state === "submitted" || result.state === "invited") {
    // the draft is spent once the application is filed (modele §7; 11 RG52): it was never counted
    await deleteApplicationDraft(tx, body.campaignId.toLowerCase());
  }
  return applicationResponseSchema.parse({
    result,
    signals: contactSignalsOf({ pitch: body.pitch, concept: body.concept }),
  });
}

/** POST /v1/me/introductions/:id/withdraw: its initiator, before the reveal (13 RG63; 11 RG76). */
export async function withdraw(
  tx: Transaction,
  introductionId: string,
): Promise<IntroductionWithdrawalResponse> {
  const answer = doorWithdrawalSchema.parse(
    await callWithdrawIntroduction(tx, introductionId.toLowerCase()),
  );
  return introductionWithdrawalResponseSchema.parse({
    state: answer.state,
    introductionId: answer.introduction_id,
  });
}

function cardOf(
  row: IntroductionCardRow,
  revisedOn: ReadonlyMap<string, string>,
): IntroductionCard {
  const submission =
    row.own_submission === null
      ? null
      : doorSubmissionSchema.parse(row.own_submission);
  return introductionCardSchema.parse({
    introductionId: row.introduction_id,
    reference: row.reference,
    origin: row.origin,
    campaignId: row.campaign_id,
    side: row.side,
    state: row.state,
    reasonCode: row.reason_code,
    submittedAt: row.submitted_at,
    acceptedAt: row.accepted_at,
    acceptanceCurrent: row.acceptance_current,
    declinedAt: row.declined_at,
    openedAt: row.opened_at,
    ownSubmission:
      submission === null
        ? null
        : {
            kind: submission.kind,
            pitch: submission.pitch,
            concept: submission.concept,
            acceptsGift: submission.accepts_gift,
            availableOnPeriod: submission.available_on_period,
            formats: submission.formats.map((format) => ({
              networkCode: format.network_code,
              formatCode: format.format_code,
            })),
          },
    creatorAlias: row.creator_alias,
    campaignTitle: row.campaign_title,
    brandName: row.brand_name,
    campaignRevisedOn: isOwnApplication(row)
      ? (revisedOn.get(row.introduction_id) ?? null)
      : null,
  });
}

/** A creator's own application: the only card that may carry the line C8 (l4k/modele.md §3, Q12). */
function isOwnApplication(row: IntroductionCardRow): boolean {
  return row.side === "creator" && row.origin === "creator_application";
}

/**
 * The day of C8 of each own application (0454), read only when the session holds one: the door is the
 * creator's alone, and a brand's card never carries the day (Q12; never a field of the campaign).
 */
async function campaignRevisedOnOf(
  tx: Transaction,
  rows: readonly IntroductionCardRow[],
): Promise<ReadonlyMap<string, string>> {
  return rows.some(isOwnApplication)
    ? readOwnCampaignRevisedOn(tx)
    : new Map<string, string>();
}

/** GET /v1/me/introductions: every introduction of the member on its side, by the projection alone. */
export async function readOwnIntroductions(
  tx: Transaction,
): Promise<IntroductionCard[]> {
  const rows = await readOwnIntroductionCards(tx, null);
  const revisedOn = await campaignRevisedOnOf(tx, rows);
  return rows.map((row) => cardOf(row, revisedOn));
}

/** GET /v1/me/introductions/:id: the one (the door raises for an id unknown, foreign or invisible). */
export async function readOwnIntroduction(
  tx: Transaction,
  introductionId: string,
): Promise<IntroductionCard> {
  const [row] = await readOwnIntroductionCards(
    tx,
    introductionId.toLowerCase(),
  );
  if (row === undefined) {
    // the door raises rather than answer nothing; held here all the same (T14.3)
    throw new IntroductionNotVisibleError();
  }
  return cardOf(row, await campaignRevisedOnOf(tx, [row]));
}

/** An introduction the member cannot see: answered as an address that does not exist. */
export class IntroductionNotVisibleError extends Error {
  constructor() {
    super("introduction not visible");
    this.name = "IntroductionNotVisibleError";
  }
}
