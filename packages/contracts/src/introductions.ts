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
  /**
   * The day the campaign of a creator's application was last modified after its publication (09 RG7, Q12; L4K
   * modele §3): the line "Campagne modifiée le …" of C8, the UTC day of the last e-mail campaign_revised of a
   * creator's own application (0454); null on any other card. Never a field, a text or an amount of the campaign.
   */
  campaignRevisedOn: z
    .union([z.iso.date(), z.iso.datetime()])
    .nullable()
    .optional(),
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

// ---------------------------------------------------------------------------------------------------
// L4B line 04: the application draft, the counters, the eligibility and the state of a pair
// (docs/mvp/11 RG46, RG52, RG63; 10 RG53; jalons/l4b/modele.md §2, §3, §6, §7). No amount, rate nor net
// estimate anywhere (D48, D78).
// ---------------------------------------------------------------------------------------------------

/** The caps a member reads the counter of: P1 and P2 of a creator, P5 of a brand; never P3 nor P4. */
export const COUNTER_CAP_KEYS = [
  "application_max_active_per_creator",
  "application_max_new_per_creator_24h",
  "contact_request_max_active_per_advertiser",
] as const;

/** One counter of the member (modele §2): `releasesAt` is set once the 24 h cap is reached. */
export const counterSchema = z.strictObject({
  capKey: z.enum(COUNTER_CAP_KEYS),
  used: z.number().int().min(0),
  cap: z.number().int().min(0),
  releasesAt: z.iso.datetime().nullable(),
});
export type Counter = z.infer<typeof counterSchema>;

/** GET /v1/me/counters, 200. */
export const counterListResponseSchema = z.strictObject({
  counters: z.array(counterSchema),
});
export type CounterListResponse = z.infer<typeof counterListResponseSchema>;

/** GET|PUT|DELETE /v1/me/application-drafts/:campaignId and GET /v1/me/application-eligibility/:campaignId. */
export const campaignParamsSchema = z.strictObject({ campaignId: z.uuid() });
export type CampaignParams = z.infer<typeof campaignParamsSchema>;

/** The issue of a format outside the common ground of the campaign and the profile (11 RG47). */
export const FORMAT_NOT_OFFERED_ISSUE = "not_offered";

/** A draft has no lower bound (11 RG52); the upper bounds are the base's (trimmed, in code points). */
const draftPitchSchema = z
  .string()
  .max(PITCH_MAX_CHARACTERS * 4)
  .refine((text) => charactersOf(text) <= PITCH_MAX_CHARACTERS, {
    message: INTRODUCTION_TEXT_ISSUE,
  });

/**
 * PUT /v1/me/application-drafts/:campaignId: the fields of RG47 as the creator has typed them so far, each
 * one empty or not; the formats are replaced as a whole. No price (D78), no CGU version (a draft accepts
 * nothing).
 */
export const applicationDraftBodySchema = z.strictObject({
  pitch: draftPitchSchema.nullable().default(null),
  concept: conceptSchema.nullable().default(null),
  acceptsGift: z.boolean().nullable().default(null),
  availableOnPeriod: z.boolean().nullable().default(null),
  formats: formatsSchema.default([]),
});
export type ApplicationDraftBody = z.input<typeof applicationDraftBodySchema>;
export type ApplicationDraftPayload = z.output<
  typeof applicationDraftBodySchema
>;

/** The draft of the creator for a campaign (11 RG52): never an introduction, never counted. */
export const applicationDraftSchema = z.strictObject({
  pitch: z.string().nullable(),
  concept: z.string().nullable(),
  acceptsGift: z.boolean().nullable(),
  availableOnPeriod: z.boolean().nullable(),
  formats: z.array(submissionFormatSchema),
  savedAt: z.iso.datetime(),
});
export type ApplicationDraft = z.infer<typeof applicationDraftSchema>;

/** GET /v1/me/application-drafts/:campaignId, 200: the draft, or none yet. */
export const applicationDraftResponseSchema = z.strictObject({
  draft: applicationDraftSchema.nullable(),
});
export type ApplicationDraftResponse = z.infer<
  typeof applicationDraftResponseSchema
>;

/** PUT …, 200: the instant of the save and the contact signals of the texts (RG51), never the texts. */
export const applicationDraftSavedResponseSchema = z.strictObject({
  savedAt: z.iso.datetime(),
  signals: z.array(contactSignalSchema),
});
export type ApplicationDraftSavedResponse = z.infer<
  typeof applicationDraftSavedResponseSchema
>;

/** DELETE …, 200: whether the creator held a draft of its own for the campaign. */
export const applicationDraftDeletedResponseSchema = z.strictObject({
  deleted: z.boolean(),
});
export type ApplicationDraftDeletedResponse = z.infer<
  typeof applicationDraftDeletedResponseSchema
>;

/** The five conditions of 11 RG46, in this order, each served with its own reason. */
export const APPLICATION_CONDITION_CODES = [
  "profile_published",
  "account_active",
  "common_format",
  "verified_audience",
  "caps_available",
] as const;
export type ApplicationConditionCode =
  (typeof APPLICATION_CONDITION_CODES)[number];

/** What a condition not met says, one reason per condition (the screen writes the message). */
export const APPLICATION_CONDITION_REASONS = [
  "profile_not_published",
  "account_not_active",
  "no_common_format",
  "verified_audience_required",
  "already_applied",
  "cap_reached",
  "campaign_closed",
] as const;

export const APPLICATION_CAP_KEYS = [
  "application_max_active_per_creator",
  "application_max_new_per_creator_24h",
  "application_max_per_creator_campaign",
] as const;

/**
 * One condition: met, or the reason it is not; `networks` names the networks a verified-audience
 * restriction asks for, `capKey` and `releasesAt` the cap that is reached, `appliedAt` the date of the
 * application the creator already holds on this campaign (11 RG66).
 */
export const applicationConditionSchema = z.strictObject({
  code: z.enum(APPLICATION_CONDITION_CODES),
  met: z.boolean(),
  reason: z.enum(APPLICATION_CONDITION_REASONS).nullable(),
  networks: z.array(z.string()),
  capKey: z.enum(APPLICATION_CAP_KEYS).nullable(),
  releasesAt: z.iso.datetime().nullable(),
  appliedAt: z.iso.datetime().nullable(),
});
export type ApplicationCondition = z.infer<typeof applicationConditionSchema>;

/**
 * GET /v1/me/application-eligibility/:campaignId, 200 (11 RG46, RG63, RG66): the five conditions, the
 * formats the creator may propose (the campaign's deliverables ∩ the profile's couples) and its counters.
 */
export const applicationEligibilityResponseSchema = z.strictObject({
  campaignId: z.uuid(),
  eligible: z.boolean(),
  conditions: z.array(applicationConditionSchema).length(5),
  commonFormats: z.array(submissionFormatSchema),
  counters: z.array(counterSchema),
});
export type ApplicationEligibilityResponse = z.infer<
  typeof applicationEligibilityResponseSchema
>;

/** GET /v1/me/contact-requests/pair/:alias: the alias of a card, resolved by the base alone. */
export const pairParamsSchema = z.strictObject({ alias: creatorAliasSchema });
export type PairParams = z.infer<typeof pairParamsSchema>;

/**
 * The state of a pair for the brand (10 RG53; modele §6), from its own acts alone: its storefront not
 * published, an introduction revealed (its id), its own request still active (its date), or none. A refusal,
 * a block, the creator's own application and an unknown alias are all `available`.
 */
export const pairStateResponseSchema = z.discriminatedUnion("state", [
  z.strictObject({ state: z.literal("brand_unpublished") }),
  z.strictObject({ state: z.literal("open"), introductionId: z.uuid() }),
  z.strictObject({
    state: z.literal("requested"),
    sentAt: z.iso.datetime(),
  }),
  z.strictObject({ state: z.literal("available") }),
]);
export type PairStateResponse = z.infer<typeof pairStateResponseSchema>;

// ---------------------------------------------------------------------------------------------------
// L4D line 06: the invitation, its acceptance and its decline (docs/mvp/13 RG61, RG68 to RG70, RG73,
// RG88, RG89; 17 §7.2; D128; archives/jalons/l4d/modele.md §1, §2, §7). A party of an approved introduction not
// revealed reads its invitation, accepts it (box ticked and CGU version in force, both checked again by
// the base) or declines it with a reason of list B (`other` = « I'd rather not say », no comment). No
// amount, price, rate nor contact detail anywhere (D46, D48, D78).

/** The issue of `id` when the introduction no longer permits the act (its state moved on): 409. */
export const INTRODUCTION_UNAVAILABLE_ISSUE = "introduction_unavailable";

/** The issue of `confirmed` when the box was not ticked (RG70): the base checks it again. */
export const ACCEPTANCE_NOT_CONFIRMED_ISSUE = "acceptance_not_confirmed";

/** The issue of `reasonCode` when the base refuses the reason (unknown, or not of the caller's side). */
export const DECLINE_REASON_INVALID_ISSUE = "decline_reason_invalid";

/** The authors of the reason of an invitation: the initiator's own text, quoted (line F, option b). */
export const INVITATION_REASON_AUTHORS = [
  "advertiser",
  "creator",
  "influx",
] as const;

/** List B of matching.decline_reasons (0401): every code of either side, `other` without a comment. */
export const DECLINE_REASON_CODES = [
  "not_available",
  "not_relevant",
  "terms_not_suitable",
  "pre_existing_relationship",
  "no_longer_interested",
  "other",
] as const;
export type DeclineReasonCode = (typeof DECLINE_REASON_CODES)[number];

/** A deliverable of the invitation's campaign: its three keys alone (no amount, D78). */
export const invitationDeliverableSchema = z.strictObject({
  networkCode: z.string(),
  formatCode: z.string(),
  quantity: z.number().int().positive(),
});

/** The CGU version in force in the caller's language, the one its acceptance must name (RG68). */
export const invitationTermsSchema = z.strictObject({
  versionId: z.uuid(),
  label: z.string(),
  effectiveFrom: z.iso.datetime(),
});

/**
 * The invitation of matching.read_invitation() (0426; l4d/modele.md §1): the reference, the owner agent's
 * first name, the campaign (title, deliverables, period; no amount), the other party in its state of
 * visibility (the brand reads the creator's alias and public line, the creator the brand's name, sector
 * and size), the initiator's text quoted and attributed, the deadline, the CGU version in force. Never
 * an account of the other party nor a contact field, even null. Each label is null once erased.
 */
export const invitationSchema = z.strictObject({
  introductionId: z.uuid(),
  reference: z.string().nullable(),
  origin: z.enum(INTRODUCTION_ORIGINS),
  side: z.enum(["advertiser", "creator"]),
  ownerFirstName: z.string().nullable(),
  campaignTitle: z.string().nullable(),
  campaignDeliverables: z.array(invitationDeliverableSchema),
  campaignStartsOn: z.iso.date().nullable(),
  campaignEndsOn: z.iso.date().nullable(),
  creatorAlias: z.string().nullable(),
  creatorHeadline: z.string().nullable(),
  brandName: z.string().nullable(),
  brandSectorCode: z.string().nullable(),
  brandSizeBand: z.string().nullable(),
  reasonText: z.string().nullable(),
  reasonAuthor: z.enum(INVITATION_REASON_AUTHORS).nullable(),
  expiresAt: z.iso.datetime().nullable(),
  terms: invitationTermsSchema.nullable(),
});
export type Invitation = z.infer<typeof invitationSchema>;

/** GET /v1/me/introductions/:id/invitation, 200. */
export const invitationResponseSchema = z.strictObject({
  invitation: invitationSchema,
});
export type InvitationResponse = z.infer<typeof invitationResponseSchema>;

/**
 * POST /v1/me/introductions/:id/acceptance: the box ticked (RG70, never by default) and the CGU version
 * the screen showed (RG68); a version no longer in force is a 409 on `termsVersionId`. 200: the
 * introduction as it now stands (`introductionResponseSchema`), `open` once both parties accepted.
 */
export const acceptanceBodySchema = z.strictObject({
  confirmed: z.literal(true),
  termsVersionId: z.uuid(),
});
export type AcceptanceBody = z.input<typeof acceptanceBodySchema>;
export type AcceptancePayload = z.output<typeof acceptanceBodySchema>;

/**
 * POST /v1/me/introductions/:id/decline: a reason of list B, mandatory (RG89, D128.3), no comment.
 * 200: the introduction as it now stands (`introductionResponseSchema`); the other party learns of it
 * only by a neutral notice, and only if it had accepted (RG88).
 */
export const declineBodySchema = z.strictObject({
  reasonCode: z.enum(DECLINE_REASON_CODES),
});
export type DeclineBody = z.input<typeof declineBodySchema>;
export type DeclinePayload = z.output<typeof declineBodySchema>;

// L4K line 04: what awaits an answer, one source for the homes and the bell (l4k/modele.md §4; 17 M1, C1, §6.5).
/**
 * The kinds of element that wait for a gesture of the account, and nothing else: no message text (12 RG90, RG155), no
 * alias nor name (D45), no amount, no view counter (06 RG77), nothing that waits for INFLUXX.
 */
export const ATTENTION_KINDS = [
  "introductions_to_accept",
  "unread_conversations",
  "campaigns_rejected",
  "revisions_rejected",
] as const;
export type AttentionKind = (typeof ATTENTION_KINDS)[number];

/** One kind and how many elements of it wait; a kind with none is absent. */
export const attentionItemSchema = z.strictObject({
  kind: z.enum(ATTENTION_KINDS),
  count: z.number().int().min(1),
});
export type AttentionItem = z.infer<typeof attentionItemSchema>;

/** GET /v1/me/attention, 200: the items in the order of the kinds, zeros omitted, and their total (the bell's count). */
export const attentionResponseSchema = z.strictObject({
  items: z.array(attentionItemSchema),
  total: z.number().int().min(0),
});
export type AttentionResponse = z.infer<typeof attentionResponseSchema>;
