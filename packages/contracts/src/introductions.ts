// Contract of the members' own introductions (docs/mvp/13 RG14, RG15, RG63, RG67, RG70; 11 RG47, RG51,
// RG76; 03 C(18); 18 T14; D45, D46, D48, D78; jalons/l4b/modele.md §4 and §7, which prevail for every
// name). Shared by apps/api and apps/web. Five routes, a member session, the doors of the base behind:
// - POST /v1/me/contact-requests  a brand asks to meet one to 25 creators by their alias (one door call
//   per alias, one transaction), one of its campaigns attached or none;
// - POST /v1/me/applications      a creator applies to a campaign of its feed, the exact fields of RG47
//   (no price while D78 holds);
// - GET  /v1/me/introductions[/:id]  its own introductions, the projection of the base alone: the
//   other party sees nothing before approval (C(18)), the brand reads the creator's alias, the creator
//   the campaign's title and the brand's name, never a contact detail (D45, D46);
// - POST /v1/me/introductions/:id/withdraw  its initiator withdraws it before the reveal (RG63, RG76).
// The answer of an opening is a state: `submitted` (in the queue), `invited` (an approved introduction
// it joins), `open` (already revealed), `unavailable` (every refusal merged) or `cap_reached` with the
// key of the caller's own cap. An identifier unknown, of another member or invisible, and another role,
// answer as an address that does not exist (404, T14.3, T14.4); a CGU version that is no longer the one
// in force is a 409 on `termsVersionId`. The contact signals of the texts (RG51) are given back to their
// author, never stored nor logged. No amount, price, rate nor net estimate anywhere (D48, D78).
import { z } from "./zod.ts";

/** The issue of `termsVersionId` when the version shown is no longer the one in force (409). */
export const STALE_TERMS_ISSUE = "stale_terms";

/** The issue of a text out of the bounds of the base (11 RG47: motivation 120 to 2 000, concept ≤ 1 000). */
export const INTRODUCTION_TEXT_ISSUE = "invalid_length";

/** The bounds of the base, in characters (code points) once the surrounding spaces are trimmed. */
export const PITCH_MIN_CHARACTERS = 120;
export const PITCH_MAX_CHARACTERS = 2000;
export const CONCEPT_MAX_CHARACTERS = 1000;
/** One request names 1 to 25 creators (modele §7, EC-L4B-2); a submission holds 20 formats at most. */
export const CONTACT_REQUEST_MAX_ALIASES = 25;
export const SUBMISSION_MAX_FORMATS = 20;

/** The caps a member is told it reached: its own, never one that tells of another member (11 RG62). */
export const INTRODUCTION_CAP_KEYS = [
  "application_max_active_per_creator",
  "application_max_new_per_creator_24h",
  "application_max_per_creator_campaign",
  "contact_request_max_active_per_advertiser",
] as const;
export type IntroductionCapKey = (typeof INTRODUCTION_CAP_KEYS)[number];

/** The kinds of direct contact a text may hold (packages/domain CONTACT_SIGNALS). */
export const CONTACT_SIGNAL_KINDS = [
  "email",
  "url",
  "domain",
  "phone",
  "handle",
  "messenger",
] as const;

/** The base trims spaces only (btrim), and counts code points (char_length). */
function charactersOf(text: string): number {
  return [...text.replace(/^ +| +$/g, "")].length;
}

const pitchSchema = z
  .string()
  .max(PITCH_MAX_CHARACTERS * 4)
  .refine(
    (text) => {
      const length = charactersOf(text);
      return length >= PITCH_MIN_CHARACTERS && length <= PITCH_MAX_CHARACTERS;
    },
    { message: INTRODUCTION_TEXT_ISSUE },
  );

const conceptSchema = z
  .string()
  .max(CONCEPT_MAX_CHARACTERS * 4)
  .refine((text) => charactersOf(text) <= CONCEPT_MAX_CHARACTERS, {
    message: INTRODUCTION_TEXT_ISSUE,
  });

/** A (network, format) couple of the reference lists; the base checks it is live and of its network. */
export const submissionFormatSchema = z.strictObject({
  networkCode: z.string().min(1).max(64),
  formatCode: z.string().min(1).max(64),
});
export type SubmissionFormat = z.infer<typeof submissionFormatSchema>;

const formatsSchema = z
  .array(submissionFormatSchema)
  .max(SUBMISSION_MAX_FORMATS)
  .refine(
    (formats) =>
      new Set(formats.map((f) => `${f.networkCode}/${f.formatCode}`)).size ===
      formats.length,
    { message: "duplicate" },
  );

/** The alias of a card, as the client gives it: resolved by the door alone (an unknown one is `unavailable`). */
const creatorAliasSchema = z.string().min(1).max(64);

/**
 * POST /v1/me/contact-requests (13 RG14, RG15; 10 RG52 to RG54): the creators by alias (each once), one
 * of the brand's own published campaigns or none, the brand's motivation, the formats it has in mind
 * (none allowed), and the CGU version shown on the screen where the box was ticked (RG67, RG70).
 */
export const contactRequestBodySchema = z.strictObject({
  creatorAliases: z
    .array(creatorAliasSchema)
    .min(1)
    .max(CONTACT_REQUEST_MAX_ALIASES)
    .refine((aliases) => new Set(aliases).size === aliases.length, {
      message: "duplicate",
    }),
  campaignId: z.uuid().nullable().default(null),
  pitch: pitchSchema,
  formats: formatsSchema.default([]),
  termsVersionId: z.uuid(),
});
export type ContactRequestBody = z.input<typeof contactRequestBodySchema>;
export type ContactRequestPayload = z.output<typeof contactRequestBodySchema>;

/**
 * POST /v1/me/applications (11 RG47, exactly these fields, the price suspended while D78 holds): the
 * campaign, the motivation, the concept if any, whether the creator accepts the gift, its availability
 * over the period (a box that must be ticked), one format at least, and the CGU version shown.
 */
export const applicationBodySchema = z.strictObject({
  campaignId: z.uuid(),
  pitch: pitchSchema,
  concept: conceptSchema.nullable().default(null),
  acceptsGift: z.boolean(),
  availableOnPeriod: z.literal(true),
  formats: formatsSchema.min(1),
  termsVersionId: z.uuid(),
});
export type ApplicationBody = z.input<typeof applicationBodySchema>;
export type ApplicationPayload = z.output<typeof applicationBodySchema>;

/** A text of the author holding a direct contact (RG51): its field and the kinds, never the text. */
export const contactSignalSchema = z.strictObject({
  field: z.enum(["pitch", "concept"]),
  kinds: z.array(z.enum(CONTACT_SIGNAL_KINDS)).min(1),
});
export type ContactSignalFinding = z.infer<typeof contactSignalSchema>;

/** The answer of the door for one opening: a state, the introduction it is in, or the cap reached. */
export const introductionOpeningSchema = z.discriminatedUnion("state", [
  z.strictObject({
    state: z.enum(["submitted", "invited", "open"]),
    introductionId: z.uuid(),
  }),
  z.strictObject({ state: z.literal("unavailable") }),
  z.strictObject({
    state: z.literal("cap_reached"),
    capKey: z.enum(INTRODUCTION_CAP_KEYS),
  }),
]);
export type IntroductionOpening = z.infer<typeof introductionOpeningSchema>;

/** POST /v1/me/contact-requests, 200: one result per alias, in the order given, and the signals of the pitch. */
export const contactRequestResponseSchema = z.strictObject({
  results: z.array(
    z.strictObject({
      creatorAlias: creatorAliasSchema,
      result: introductionOpeningSchema,
    }),
  ),
  signals: z.array(contactSignalSchema),
});
export type ContactRequestResponse = z.infer<
  typeof contactRequestResponseSchema
>;

/** POST /v1/me/applications, 200: the state of the application and the signals of its texts. */
export const applicationResponseSchema = z.strictObject({
  result: introductionOpeningSchema,
  signals: z.array(contactSignalSchema),
});
export type ApplicationResponse = z.infer<typeof applicationResponseSchema>;

/** GET|POST /v1/me/introductions/:id…: an identifier the client holds (its own, or a guess). */
export const introductionParamsSchema = z.strictObject({ id: z.uuid() });
export type IntroductionParams = z.infer<typeof introductionParamsSchema>;

/** The states a member reads (0408: the queue's mechanics are never shown, RG101). */
export const MEMBER_INTRODUCTION_STATES = [
  "pending",
  "approved",
  "open",
  "rejected",
  "not_opened",
  "withdrawn",
  "withdrawn_by_influx",
  "closed",
] as const;

export const INTRODUCTION_ORIGINS = [
  "brand_contact_request",
  "creator_application",
  "influx_proposal",
] as const;

/** The member's own submission in it, as it wrote it (no amount, D78). */
export const ownSubmissionSchema = z.strictObject({
  kind: z.enum(["brand_contact_request", "creator_application"]),
  pitch: z.string(),
  concept: z.string().nullable(),
  acceptsGift: z.boolean().nullable(),
  availableOnPeriod: z.boolean().nullable(),
  formats: z.array(submissionFormatSchema),
});

/**
 * One of the member's introductions, as the projection of the base gives it (0408, 0419;
 * l4b/modele.md §4): the reference once revealed, the origin to its initiator or once approved, the dates
 * of its own acts, its own submission; the brand reads the creator's alias, the creator the brand's name;
 * both the campaign's title. Each label is NULL on the other side and once erased.
 */
export const introductionCardSchema = z.strictObject({
  introductionId: z.uuid(),
  reference: z.string().nullable(),
  origin: z.enum(INTRODUCTION_ORIGINS).nullable(),
  campaignId: z.uuid().nullable(),
  side: z.enum(["advertiser", "creator"]),
  state: z.enum(MEMBER_INTRODUCTION_STATES),
  reasonCode: z.string().nullable(),
  submittedAt: z.iso.datetime().nullable(),
  acceptedAt: z.iso.datetime().nullable(),
  acceptanceCurrent: z.boolean(),
  declinedAt: z.iso.datetime().nullable(),
  openedAt: z.iso.datetime().nullable(),
  ownSubmission: ownSubmissionSchema.nullable(),
  creatorAlias: z.string().nullable(),
  campaignTitle: z.string().nullable(),
  brandName: z.string().nullable(),
});
export type IntroductionCard = z.infer<typeof introductionCardSchema>;

/** GET /v1/me/introductions, 200: every introduction of the member on its side. */
export const introductionListResponseSchema = z.strictObject({
  introductions: z.array(introductionCardSchema),
});
export type IntroductionListResponse = z.infer<
  typeof introductionListResponseSchema
>;

/** GET /v1/me/introductions/:id, 200: the one introduction. */
export const introductionResponseSchema = z.strictObject({
  introduction: introductionCardSchema,
});
export type IntroductionResponse = z.infer<typeof introductionResponseSchema>;

/** POST /v1/me/introductions/:id/withdraw, 200: withdrawn; nothing goes to the other party (RG63). */
export const introductionWithdrawalResponseSchema = z.strictObject({
  state: z.literal("withdrawn"),
  introductionId: z.uuid(),
});
export type IntroductionWithdrawalResponse = z.infer<
  typeof introductionWithdrawalResponseSchema
>;
