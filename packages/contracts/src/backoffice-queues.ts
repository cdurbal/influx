// Contract of the backoffice queues, queue 1 "profils marque à valider" (docs/mvp/06 RG63 to RG70,
// RG80; 15 RG26 to RG28, RG33, RG34, RG36, C1 to C8; 17b §2; jalons/l2c/file.md A1 to A10, D81;
// l2c-fiche invariants 2, 7, 9, 11 to 14; commit 11). Shared by apps/api and apps/backoffice.
// - The list carries NO coordinate: not the contact person, not an address, not a phone number
//   (D45, D46; invariant 12). The decision view, behind an opening that is journaled (L2BS-7), is
//   the only place where the contact person appears.
// - Every object is closed (strict): a field outside the list refuses the answer (RG80, RG81).
//   Nothing here carries an amount, a rate, a commission or a tariff (D48, D78).
// - Codes and identifiers only in an address and in the register (15 RG121); the texts a screen
//   shows come from its own translation files, except the message of a refusal, which is the very
//   text the brand will receive (apps/api/src/locales/{fr,en}/email.json, file.md A6).
import { z } from "./zod.ts";
import { accountOwnerSchema } from "./backoffice-accounts.ts";
import { uiLocaleSchema } from "./auth.ts";
import {
  brandLogoSchema,
  brandProfileStatusSchema,
  MODERATED_FIELD_CODES,
  moderatedFieldCodeSchema,
  REJECTION_REASON_CODES,
  rejectionReasonCodeSchema,
  type ModeratedFieldCode,
  type RejectionReasonCode,
} from "./brand-profile.ts";
import { campaignBrandViewSchema } from "./campaign-creator-view.ts";
import { creatorSearchFiltersSchema } from "./creator-search.ts";
import { countryCodeSchema } from "./signup.ts";

/** The code of the queue in `backoffice.queues` (0206) and in the register payloads. */
export const BRAND_REVIEW_QUEUE = "profiles_advertiser";
/**
 * Queue 4, « vérifications », is one queue of the database (`verification`, 0221) seen as two
 * views, never a mixed screen (08 RG61, D81): its counters carry the code of each view
 * (l2e/modele.md §6).
 */
export const VERIFICATION_CREATORS_QUEUE = "verification_creators";
export const VERIFICATION_BRANDS_QUEUE = "verification_brands";
/**
 * Queues 5 and 6 (L2F: the contests of a refusal or a withdrawal, 0232; the identifiers changed after a
 * verification, 0233), their codes in `backoffice.queues` and in the register. They join
 * `queueCodeSchema` with their counters (commit 14); the screens that list them come at commit 19 and the
 * dashboard shows them then (`QUEUE_ADDRESS` of apps/backoffice addresses every code of that list); their
 * entries are the contract of `verification.ts`.
 */
export const VERIFICATION_DISPUTES_QUEUE = "verification_disputes";
export const IDENTITY_CHANGE_QUEUE = "identity_change_review";
export const queueCodeSchema = z.enum([
  BRAND_REVIEW_QUEUE,
  VERIFICATION_CREATORS_QUEUE,
  VERIFICATION_BRANDS_QUEUE,
  VERIFICATION_DISPUTES_QUEUE,
  IDENTITY_CHANGE_QUEUE,
]);
export type QueueCode = z.infer<typeof queueCodeSchema>;

/** 15 RG34: the cap of a page, set by the server. */
export const QUEUE_PAGE_SIZE_DEFAULT = 20;
export const QUEUE_PAGE_SIZE_MAX = 50;

export const REVIEW_ENTRY_KINDS = ["submission", "revision"] as const;
export const reviewEntryKindSchema = z.enum(REVIEW_ENTRY_KINDS);
export type ReviewEntryKind = z.infer<typeof reviewEntryKindSchema>;

export const REVIEW_ENTRY_STATES = [
  "open",
  "published",
  "rejected",
  "withdrawn",
] as const;
export const reviewEntryStateSchema = z.enum(REVIEW_ENTRY_STATES);

/** `profiles.moderated_fields` (0207, file.md A4): defined with the brand profile contract, which the record of an account also reads. */
export { MODERATED_FIELD_CODES, moderatedFieldCodeSchema };
export type { ModeratedFieldCode };

/** `profiles.advertiser_rejection_reasons` (0207, 06 RG66, file.md A6): the closed list, defined with the profile contract it also serves. */
export { REJECTION_REASON_CODES, rejectionReasonCodeSchema };
export type { RejectionReasonCode };

/** What a public text may hold that 06 RG19 forbids; the twin of packages/domain (parity tested). */
export const CONTACT_SIGNAL_CODES = [
  "email",
  "url",
  "domain",
  "phone",
  "handle",
  "messenger",
] as const;
export const contactSignalSchema = z.enum(CONTACT_SIGNAL_CODES);

/** The alerts of an entry (06 RG19, RG25, RG70, L2BS-8): informative, never a refusal. */
export const REVIEW_ALERT_CODES = [
  "direct_contact",
  "duplicate_brand",
  "duplicate_domain",
  "unusual_website_domain",
] as const;
export const reviewAlertCodeSchema = z.enum(REVIEW_ALERT_CODES);
export type ReviewAlertCode = z.infer<typeof reviewAlertCodeSchema>;

/** An opaque cursor of the list, issued by the server only. */
export const queueCursorSchema = z.string().regex(/^[A-Za-z0-9_-]{1,300}$/);

const instantSchema = z.iso.datetime();

// ---------------------------------------------------------------------------------------------
// GET /v1/bo/queues/counters (15 RG28, RG32; 17b §2.2)
// ---------------------------------------------------------------------------------------------

/** The delay of the queue, in clear on the head banner (17b §2.2): data, never a constant (RG38). */
export const queuePolicySchema = z.strictObject({
  decisionMinutes: z.number().int().positive(),
  claimTargetMinutes: z.number().int().positive().nullable(),
  escalateAfterMinutes: z.number().int().nonnegative().nullable(),
  /** The minutes count in business hours (04 §5.6); false: calendar time. */
  businessHours: z.boolean(),
});

/**
 * The permanent counters of a queue (15 RG28): the volume waiting and the age of the oldest entry,
 * those past their deadline, those without a holder. As the list: the entries of the caller's own
 * account and of the accounts the caller holds are not counted (15 RG36).
 */
export const queueCountersSchema = z.strictObject({
  queue: queueCodeSchema,
  pending: z.number().int().nonnegative(),
  oldestCreatedAt: instantSchema.nullable(),
  overdue: z.number().int().nonnegative(),
  unclaimed: z.number().int().nonnegative(),
  /** The empty state of 15 RG32 says how long ago the last entry was handled. */
  lastDecidedAt: instantSchema.nullable(),
  policy: queuePolicySchema,
});
export type QueueCounters = z.infer<typeof queueCountersSchema>;

export const queueCountersResponseSchema = z.strictObject({
  /** The instant of the database: durations are computed from it, never from a client clock. */
  asOf: instantSchema,
  queues: z.array(queueCountersSchema),
});
export type QueueCountersResponse = z.infer<typeof queueCountersResponseSchema>;

// ---------------------------------------------------------------------------------------------
// GET /v1/bo/queues/profiles-advertiser/entries (15 RG26, RG27 C5, RG33, RG34; 17b §2.2)
// ---------------------------------------------------------------------------------------------

/**
 * 15 RG33, as far as queue 1 applies them: the state is always `open` (a queue lists what waits),
 * the holder (free, me, one named agent), the responsible salesperson, the period (the day of the
 * submission), the overdue ones and the presence of an alert; plus the filters of 17b §1.7: the
 * country and the kind (first submission, or modification). Codes, identifiers and instants only.
 * The same filters travel in the query string (GET) or in the body (POST .../search, L2C 18c).
 */
const entriesFilterShape = {
  kind: reviewEntryKindSchema.optional(),
  country: countryCodeSchema.optional(),
  overdue: z.literal("true").optional(),
  holder: z.union([z.enum(["free", "me"]), z.uuid()]).optional(),
  owner: z.union([z.literal("none"), z.uuid()]).optional(),
  from: instantSchema.optional(),
  to: instantSchema.optional(),
  alert: z.literal("true").optional(),
  cursor: queueCursorSchema.optional(),
};

/** A period that ends before it starts is refused, never read as an empty list. */
function periodIsOrdered(filters: { from?: string; to?: string }): boolean {
  return (
    filters.from === undefined ||
    filters.to === undefined ||
    Date.parse(filters.from) <= Date.parse(filters.to)
  );
}

export const entriesQuerySchema = z
  .strictObject({
    ...entriesFilterShape,
    limit: z.coerce
      .number()
      .int()
      .min(1)
      .max(QUEUE_PAGE_SIZE_MAX)
      .default(QUEUE_PAGE_SIZE_DEFAULT),
  })
  .refine(periodIsOrdered, { message: "period_order" });
export type EntriesQuery = z.infer<typeof entriesQuerySchema>;

/**
 * POST .../entries/search (L2C 18c, EC-L2C-16-1): the same page, the same filters, the same cap, in
 * the BODY. The relay carries query values of 64 plain characters only, which neither the period
 * (instants) nor the cursor (about 120 characters) are; a body has no such limit. Nothing is
 * written: it reads, like the GET, and a closed schema refuses any other key.
 */
export const entriesSearchSchema = z
  .strictObject({
    ...entriesFilterShape,
    limit: z
      .number()
      .int()
      .min(1)
      .max(QUEUE_PAGE_SIZE_MAX)
      .default(QUEUE_PAGE_SIZE_DEFAULT),
  })
  .refine(periodIsOrdered, { message: "period_order" });
export type EntriesSearch = z.infer<typeof entriesSearchSchema>;
/** What a caller sends (the page size may be left to its default). */
export type EntriesSearchBody = z.input<typeof entriesSearchSchema>;

/** The lock of an entry (15 RG27 C2): a name, never a technical identifier alone. */
export const entryClaimSchema = z.strictObject({
  /** The holder of a LIVE claim; an expired one is no holder (file.md A9). */
  holder: accountOwnerSchema.nullable(),
  claimedAt: instantSchema.nullable(),
  claimExpiresAt: instantSchema.nullable(),
  heldByCaller: z.boolean(),
});
export type EntryClaim = z.infer<typeof entryClaimSchema>;

/** One line of the list (06 RG63): no coordinate, no e-mail, no contact person. */
export const queueEntryRowSchema = z.strictObject({
  id: z.uuid(),
  accountId: z.uuid(),
  kind: reviewEntryKindSchema,
  createdAt: instantSchema,
  slaDueAt: instantSchema,
  escalateAt: instantSchema.nullable(),
  /** 15 RG27 C5: past its deadline; written in clear by the screen, never by colour alone. */
  overdue: z.boolean(),
  /** The trading name of the profile; the registered name has its own field (EC-L2C-3). */
  brandName: z.string(),
  /**
   * The registered name of the internal block (06 RG46), read by agent and admin only (the column
   * « Raison sociale » of 17b §2.1); null until the brand asked for its badge, which is when the block is
   * asked (RG47). Never the trading name, never served to a member (EC-L2C-3, L2E commit 15).
   */
  legalName: z.string().nullable(),
  countryCode: countryCodeSchema,
  completenessPercent: z.number().int().min(0).max(100).nullable(),
  /** The fields a revision changes (06 RG63); empty for a first submission. */
  modifiedFields: z.array(moderatedFieldCodeSchema),
  owner: accountOwnerSchema.nullable(),
  claim: entryClaimSchema,
  alerts: z.array(reviewAlertCodeSchema),
});
export type QueueEntryRow = z.infer<typeof queueEntryRowSchema>;

export const entriesResponseSchema = z.strictObject({
  asOf: instantSchema,
  items: z.array(queueEntryRowSchema),
  /** Null at the last page: no infinite scroll (15 RG34, CA18). */
  nextCursor: queueCursorSchema.nullable(),
});
export type EntriesResponse = z.infer<typeof entriesResponseSchema>;

// ---------------------------------------------------------------------------------------------
// POST /v1/bo/queues/profiles-advertiser/entries/:id/open (15 C1, C2; file.md A3, A9, A10)
// ---------------------------------------------------------------------------------------------

export const entryParamsSchema = z.strictObject({ id: z.uuid() });
export type EntryParams = z.infer<typeof entryParamsSchema>;

/** 15 C1, C2: claimed (just taken), held (already the caller's), read_only (a colleague's), closed. */
export const OPEN_OUTCOMES = [
  "claimed",
  "held",
  "read_only",
  "closed",
] as const;
export const openOutcomeSchema = z.enum(OPEN_OUTCOMES);
export type OpenOutcome = z.infer<typeof openOutcomeSchema>;

const logoSchema = z.strictObject({
  id: z.uuid(),
  byteSize: z.number().int().positive().nullable(),
  width: z.number().int().positive().nullable(),
  height: z.number().int().positive().nullable(),
  activatedAt: instantSchema.nullable(),
});

/**
 * The profile as the live row holds it: the last VALIDATED version (06 RG9), whatever the entry.
 * The contact person is here and nowhere else (L2BS-7): the opening that served it is in the register.
 */
export const reviewedProfileSchema = z.strictObject({
  status: brandProfileStatusSchema,
  submittedAt: instantSchema.nullable(),
  firstPublishedAt: instantSchema.nullable(),
  completenessPercent: z.number().int().min(0).max(100).nullable(),
  brandName: z.string(),
  primarySector: z.string().nullable(),
  companySize: z.string().nullable(),
  websiteDomain: z.string().nullable(),
  /** D106: the validated tagline, one line; null without one. */
  tagline: z.string().nullable(),
  presentation: z.string().nullable(),
  exclusivityBand: z.string().nullable(),
  collaborationRhythm: z.string().nullable(),
  offersNonMonetary: z.boolean().nullable(),
  contactRole: z.string().nullable(),
  lists: z.strictObject({
    secondarySectors: z.array(z.string()),
    targetMarkets: z.array(z.string()),
    workingLanguages: z.array(z.string()),
    topics: z.array(z.string()),
    networks: z.array(z.string()),
    formats: z.array(z.string()),
    audienceCountries: z.array(z.string()),
    usageRights: z.array(z.string()),
  }),
  logos: z.strictObject({
    active: logoSchema.nullable(),
    inReview: logoSchema.nullable(),
  }),
  contact: z.strictObject({
    firstName: z.string().nullable(),
    email: z.string().nullable(),
    phone: z.string().nullable(),
    url: z.string().nullable(),
  }),
});
export type ReviewedProfile = z.infer<typeof reviewedProfileSchema>;

/** A value of a moderated field: a text (or its removal), or the logo it points to. */
export const revisionValueSchema = z.discriminatedUnion("kind", [
  z.strictObject({ kind: z.literal("text"), text: z.string().nullable() }),
  z.strictObject({
    kind: z.literal("logo"),
    logoObjectId: z.uuid().nullable(),
  }),
]);
export type RevisionValue = z.infer<typeof revisionValueSchema>;

/** A pending revision: the validated value and the proposed one side by side (06 RG9). */
export const reviewedRevisionSchema = z.strictObject({
  id: z.uuid(),
  fieldCode: moderatedFieldCodeSchema,
  submittedAt: instantSchema,
  validated: revisionValueSchema,
  proposed: revisionValueSchema,
});
export type ReviewedRevision = z.infer<typeof reviewedRevisionSchema>;

const duplicateMatchesSchema = z
  .array(z.strictObject({ accountId: z.uuid(), brandName: z.string() }))
  .min(1);

/**
 * An alert for the moderator (RG19, RG25, RG70, L2BS-8). It names the field and the kind of signal,
 * never the text that matched; a duplicate names the published brand it resembles.
 */
export const reviewAlertSchema = z.discriminatedUnion("code", [
  z.strictObject({
    code: z.literal("direct_contact"),
    // RG19 on the free public texts: the trading name, the tagline (D106) and the presentation
    field: z.enum([
      "advertiser.brand_name",
      "advertiser.tagline",
      "advertiser.presentation",
    ]),
    signals: z.array(contactSignalSchema).min(1),
  }),
  z.strictObject({
    code: z.literal("unusual_website_domain"),
    field: z.literal("advertiser.website_domain"),
  }),
  z.strictObject({
    code: z.literal("duplicate_brand"),
    matches: duplicateMatchesSchema,
  }),
  z.strictObject({
    code: z.literal("duplicate_domain"),
    matches: duplicateMatchesSchema,
  }),
]);
export type ReviewAlert = z.infer<typeof reviewAlertSchema>;

/** A refusal reason with the message the brand will receive, in the brand's language (file.md A6). */
export const reviewReasonSchema = z.strictObject({
  code: rejectionReasonCodeSchema,
  position: z.number().int().positive(),
  requiresMemberMessage: z.boolean(),
  /** The text of the e-mail for this reason: what the agent sees is what is sent (RG66, C6). */
  message: z.string(),
  nextStep: z.string(),
});
export type ReviewReason = z.infer<typeof reviewReasonSchema>;

/** The last forced release of the claim (15 C4, file.md A8): the holder is told at his next opening. */
export const forcedReleaseSchema = z.strictObject({
  releasedAt: instantSchema,
  releasedBy: accountOwnerSchema.nullable(),
  holder: accountOwnerSchema.nullable(),
  holderIsCaller: z.boolean(),
  reasonCode: z.string(),
});

/** The decision of a closed entry (06 RG65, RG68, C8); the internal comment is for agents only. */
export const entryDecisionSchema = z.strictObject({
  decidedAt: instantSchema,
  decidedBy: accountOwnerSchema.nullable(),
  /** Decided after its deadline (15 C8): marked, never blocked. */
  late: z.boolean(),
  rejectionReasonCode: rejectionReasonCodeSchema.nullable(),
  memberMessage: z.string().nullable(),
  internalComment: z.string().nullable(),
});

export const openedEntrySchema = z.strictObject({
  id: z.uuid(),
  kind: reviewEntryKindSchema,
  state: reviewEntryStateSchema,
  createdAt: instantSchema,
  slaDueAt: instantSchema,
  escalateAt: instantSchema.nullable(),
  overdue: z.boolean(),
  claim: entryClaimSchema,
  lastForcedRelease: forcedReleaseSchema.nullable(),
  decision: entryDecisionSchema.nullable(),
});

/**
 * The decision view. `reviewToken` is the version of the profile the agent examines (file.md A3,
 * L2BS-1): returned with a claim only, sent back with the decision; a stale one refuses it.
 */
export const openEntryResponseSchema = z.strictObject({
  asOf: instantSchema,
  outcome: openOutcomeSchema,
  reviewToken: z
    .string()
    .regex(/^[0-9a-f]{64}$/)
    .nullable(),
  entry: openedEntrySchema,
  account: z.strictObject({
    id: z.uuid(),
    countryCode: countryCodeSchema,
    preferredLanguage: uiLocaleSchema,
    owner: accountOwnerSchema.nullable(),
  }),
  profile: reviewedProfileSchema,
  revisions: z.array(reviewedRevisionSchema),
  alerts: z.array(reviewAlertSchema),
  reasons: z.array(reviewReasonSchema),
  /**
   * RUD-07 (E05-Q05, E05b-Q7, E05b-Q13): what a creator would read of the profile once the entry is
   * published, read only: the live profile where each pending revision replaces its value, the badge in
   * force, a logo active or in review. The public view itself (`campaignBrandViewSchema`): never the
   * contact person nor the website.
   */
  creatorPreview: campaignBrandViewSchema,
});
export type OpenEntryResponse = z.infer<typeof openEntryResponseSchema>;

/**
 * GET …/entries/:id/logo?logo=<id> (commit 18b; founder's decision of 2026-11-05; 0213;
 * stockage.md §4): the logo is named by the id the decision view served (`profile.logos`), so that
 * the reader gets the object he was shown, never another one that became active meanwhile
 * (EC-L2C-18a-2). A query, not a second path identifier: a route model keeps one `:id`
 * (route-models.ts).
 */
export const entryLogoQuerySchema = z.strictObject({ logo: z.uuid() });
export type EntryLogoQuery = z.infer<typeof entryLogoQuerySchema>;

/**
 * The logo as the member route serves it (type, sides, base64 bounded), with its state. Never a key,
 * an address of Storage or a token (stockage.md §4).
 */
export const entryLogoResponseSchema = z.strictObject({
  state: z.enum(["active", "in_review"]),
  logo: brandLogoSchema,
});
export type EntryLogoResponse = z.infer<typeof entryLogoResponseSchema>;

// ---------------------------------------------------------------------------------------------
// The decisions on an entry (commit 12): publish, reject, release, extend, force-release
// (06 RG6, RG65, RG66; 15 RG27 C3, C4, C6, C8; file.md A3, A6, A8, A9, A10; 17b §2.4, §2.6)
// ---------------------------------------------------------------------------------------------

/** `backoffice.claim_release_reasons` (0210, file.md A8): why an administrator lifts a claim. */
export const CLAIM_RELEASE_REASON_CODES = [
  "holder_absent",
  "overdue_entry",
  "wrong_claim",
] as const;
export const claimReleaseReasonCodeSchema = z.enum(CLAIM_RELEASE_REASON_CODES);
export type ClaimReleaseReasonCode = z.infer<
  typeof claimReleaseReasonCodeSchema
>;

/** The bounds the database holds (0210): a refusal message to the brand, an internal comment. */
export const MEMBER_MESSAGE_MIN_LENGTH = 20;
export const MEMBER_MESSAGE_MAX_LENGTH = 500;
export const INTERNAL_COMMENT_MAX_LENGTH = 1000;

/** The version of the profile the agent examined (L2BS-1): the one the opening returned, as is. */
const reviewTokenSchema = z.string().regex(/^[0-9a-f]{64}$/);
/** Facultative, for agents only: never shown to the brand, never in an e-mail or the register. */
const internalCommentSchema = z
  .string()
  .min(1)
  .max(INTERNAL_COMMENT_MAX_LENGTH);

/** `POST …/entries/:id/publish` (06 RG6, RG65): a human decision, bound to the version examined. */
export const publishEntryRequestSchema = z.strictObject({
  reviewToken: reviewTokenSchema,
  internalComment: internalCommentSchema.optional(),
});
export type PublishEntryRequest = z.infer<typeof publishEntryRequestSchema>;

/**
 * `POST …/entries/:id/reject` (06 RG65, RG66; 15 C6): a typed reason of the closed list, never a
 * refusal without one. `memberMessage` is the agent's own text, for the reason `other` only
 * (20 to 500 characters): the database says which reasons ask for it, and refuses the others.
 */
export const rejectEntryRequestSchema = z.strictObject({
  reviewToken: reviewTokenSchema,
  reasonCode: rejectionReasonCodeSchema,
  memberMessage: z
    .string()
    .min(MEMBER_MESSAGE_MIN_LENGTH)
    .max(MEMBER_MESSAGE_MAX_LENGTH)
    .optional(),
  internalComment: internalCommentSchema.optional(),
});
export type RejectEntryRequest = z.infer<typeof rejectEntryRequestSchema>;

/** `POST …/entries/:id/force-release` (15 C4, admin only): a typed reason, no free text. */
export const forceReleaseRequestSchema = z.strictObject({
  reasonCode: claimReleaseReasonCodeSchema,
});
export type ForceReleaseRequest = z.infer<typeof forceReleaseRequestSchema>;

/**
 * The entry to open next (17b §2.6): the one with the oldest deadline that nobody holds, among the
 * ones the caller may treat (RG36). An identifier and its list label: the screen opens it by the opening
 * route, which claims it and is journaled; null when the queue holds nothing to open.
 * RUD-03 (E05-Q03; modele-archi.md §3): `label` is the label of its line in the list of the queue (the
 * trading name of a brand, the alias of a creator, the title of a campaign), read in the transaction of
 * the decision; never a handle nor a legal name. Always written by apps/api; optional in the schema so
 * that a `{ entryId }` stays a valid value for its consumers (EC-RUD-03-2).
 */
export const nextEntrySchema = z
  .strictObject({
    entryId: z.uuid(),
    label: z.string().nullable().optional(),
  })
  .nullable();

/** 15 C8: `late` marks a decision made after its deadline, which is never blocked. */
export const publishEntryResponseSchema = z.strictObject({
  decidedAt: instantSchema,
  late: z.boolean(),
  /** The first publication of this account (06 RG78): `profile.completed` goes to the leads. */
  firstPublication: z.boolean(),
  next: nextEntrySchema,
});
export type PublishEntryResponse = z.infer<typeof publishEntryResponseSchema>;

export const rejectEntryResponseSchema = z.strictObject({
  decidedAt: instantSchema,
  late: z.boolean(),
  next: nextEntrySchema,
});
export type RejectEntryResponse = z.infer<typeof rejectEntryResponseSchema>;

/** `POST …/entries/:id/release` (15 C3, "je rends la main"). */
export const releaseEntryResponseSchema = z.strictObject({
  released: z.literal(true),
});
export type ReleaseEntryResponse = z.infer<typeof releaseEntryResponseSchema>;

/** `POST …/entries/:id/extend` (file.md A9): the new expiry of the caller's claim. */
export const extendEntryResponseSchema = z.strictObject({
  claimExpiresAt: instantSchema,
});
export type ExtendEntryResponse = z.infer<typeof extendEntryResponseSchema>;

/** `POST …/entries/:id/force-release`: the claim is lifted; the dispossessed holder is named. */
export const forceReleaseResponseSchema = z.strictObject({
  released: z.literal(true),
  holder: accountOwnerSchema.nullable(),
});
export type ForceReleaseResponse = z.infer<typeof forceReleaseResponseSchema>;

/**
 * The refusals of a decision, as the `issue` of the details of the error envelope (409 unless
 * said): the claim is held by someone else (`claim` / `held_by_other`, the name in the detail
 * `claim.holder`), the caller holds no live claim (`claim_not_held`: expired, given back, never
 * taken), his claim was lifted by an administrator (`claim_lifted`: open the entry again, the
 * notice is there, A8), the entry is closed, the profile changed since it was opened (`stale_token`:
 * read again, L2BS-1), the profile is not in a state this entry decides (`profile_state`), a
 * required field is missing (path = the field, 06 RG15). A 400 for a value the database refuses
 * (`reasonCode`, `memberMessage`, `internalComment`).
 */
export const DECISION_CONFLICT_ISSUES = [
  "held_by_other",
  "claim_not_held",
  "claim_lifted",
  "entry_closed",
  "stale_token",
  "profile_state",
  "required_field_missing",
] as const;

// ---------------------------------------------------------------------------------------------
// Queue 9, « sélection par l'équipe INFLUXX » (`team_selection`): docs/mvp/10 RG61, RG84; 15 RG26 to RG28,
// RG33, RG34, RG36, C1 to C3, AL23; 17b §2, I13; jalons/l3g/modele.md §5, §8; l3g-fiche invariants 8, 11, 12,
// 14; 0325, 0330.
// - The brand's message and the criteria it entered are read by the agents and the administrators alone
//   (D46): the message is plain text, whose bidirectional controls and control characters the server
//   neutralizes before serving it (L3FS-7). Nothing here carries an amount, a tariff nor a creator (D48,
//   D78), and a request of a brand the caller HOLDS is neither listed, counted nor opened (15 RG36).
// - `team_selection` is not in `queueCodeSchema`: the dashboard of apps/backoffice addresses every code of
//   that list (QUEUE_ADDRESS); its counters have their own schema, served with its list.
// ---------------------------------------------------------------------------------------------

export const TEAM_SELECTION_QUEUE = "team_selection";

/** 0330: the six reasons of the closure, the subset of list A (13 RG83) that names no creator. */
export const TEAM_SELECTION_CLOSE_REASONS = [
  "off_brief",
  "motive_insufficient",
  "contact_details_in_text",
  "campaign_closed",
  "duplicate",
  "other",
] as const;
export const teamSelectionCloseReasonSchema = z.enum(
  TEAM_SELECTION_CLOSE_REASONS,
);
export type TeamSelectionCloseReason = z.infer<
  typeof teamSelectionCloseReasonSchema
>;

/**
 * 0432 (l4e/modele.md §5): the reasons a closed request may CARRY: the six above, chosen by the agent at
 * `…/close`, and `proposed`, written by `…/close-with-proposal` alone. The closure of a request already
 * closed is read with this list; the body of `…/close` keeps the six.
 */
export const TEAM_SELECTION_RECORDED_CLOSE_REASONS = [
  ...TEAM_SELECTION_CLOSE_REASONS,
  "proposed",
] as const;
export const teamSelectionRecordedCloseReasonSchema = z.enum(
  TEAM_SELECTION_RECORDED_CLOSE_REASONS,
);

/** The note of a closure `other`: 10 to 500 printable characters, once trimmed (0330). */
export const TEAM_SELECTION_NOTE_MIN_LENGTH = 10;
export const TEAM_SELECTION_NOTE_MAX_LENGTH = 500;

/** The filters of 15 RG33 that queue 9 applies: the overdue ones, the holder, the period, the cursor. */
const teamSelectionFilterShape = {
  overdue: z.literal("true").optional(),
  holder: z.union([z.enum(["free", "me"]), z.uuid()]).optional(),
  from: instantSchema.optional(),
  to: instantSchema.optional(),
  cursor: queueCursorSchema.optional(),
};

export const teamSelectionEntriesQuerySchema = z
  .strictObject({
    ...teamSelectionFilterShape,
    limit: z.coerce
      .number()
      .int()
      .min(1)
      .max(QUEUE_PAGE_SIZE_MAX)
      .default(QUEUE_PAGE_SIZE_DEFAULT),
  })
  .refine(periodIsOrdered, { message: "period_order" });
export type TeamSelectionEntriesQuery = z.infer<
  typeof teamSelectionEntriesQuerySchema
>;

/** POST …/entries/search: the same page and filters in the body (the relay refuses instants in a query). */
export const teamSelectionEntriesSearchSchema = z
  .strictObject({
    ...teamSelectionFilterShape,
    limit: z
      .number()
      .int()
      .min(1)
      .max(QUEUE_PAGE_SIZE_MAX)
      .default(QUEUE_PAGE_SIZE_DEFAULT),
  })
  .refine(periodIsOrdered, { message: "period_order" });
export type TeamSelectionEntriesSearch = z.infer<
  typeof teamSelectionEntriesSearchSchema
>;
export type TeamSelectionEntriesSearchBody = z.input<
  typeof teamSelectionEntriesSearchSchema
>;

/** The permanent counters of queue 9 (15 RG28), as the caller sees it (RG36). */
export const teamSelectionCountersSchema = z.strictObject({
  queue: z.literal(TEAM_SELECTION_QUEUE),
  pending: z.number().int().nonnegative(),
  oldestCreatedAt: instantSchema.nullable(),
  overdue: z.number().int().nonnegative(),
  unclaimed: z.number().int().nonnegative(),
  lastDecidedAt: instantSchema.nullable(),
  policy: queuePolicySchema,
});
export type TeamSelectionCounters = z.infer<typeof teamSelectionCountersSchema>;

/** One line of the list: the brand, the campaign of origin, the deadline and the lock. No message. */
export const teamSelectionEntryRowSchema = z.strictObject({
  id: z.uuid(),
  advertiserAccountId: z.uuid(),
  brandName: z.string().nullable(),
  campaignId: z.uuid().nullable(),
  campaignTitle: z.string().nullable(),
  /** The language of the brand at the deposit (0325). */
  language: z.string().regex(/^[a-z]{2}$/),
  createdAt: instantSchema,
  /** The deadline frozen at the deposit (04 §5.6); AL23 past it. */
  slaDueAt: instantSchema,
  /** 15 RG27 C5: past its deadline; written in clear by the screen, never by colour alone. */
  overdue: z.boolean(),
  owner: accountOwnerSchema.nullable(),
  claim: entryClaimSchema,
});
export type TeamSelectionEntryRow = z.infer<typeof teamSelectionEntryRowSchema>;

export const teamSelectionEntriesResponseSchema = z.strictObject({
  asOf: instantSchema,
  counters: teamSelectionCountersSchema.nullable(),
  items: z.array(teamSelectionEntryRowSchema),
  /** Null at the last page: no infinite scroll (15 RG34, CA18). */
  nextCursor: queueCursorSchema.nullable(),
});
export type TeamSelectionEntriesResponse = z.infer<
  typeof teamSelectionEntriesResponseSchema
>;

/**
 * The request as the agent reads it once he opened it: the criteria the brand entered (the closed entry
 * of the search, never a rate nor a budget), its message as PLAIN text (bidirectional controls and
 * control characters removed by the server, L3FS-7), its campaign of origin, and its closure.
 */
export const teamSelectionRequestSchema = z.strictObject({
  id: z.uuid(),
  advertiserAccountId: z.uuid(),
  brandName: z.string().nullable(),
  campaign: z
    .strictObject({ id: z.uuid(), title: z.string().nullable() })
    .nullable(),
  language: z.string().regex(/^[a-z]{2}$/),
  filters: creatorSearchFiltersSchema,
  message: z.string().nullable(),
  state: z.enum(["open", "closed"]),
  createdAt: instantSchema,
  slaDueAt: instantSchema,
  overdue: z.boolean(),
  closure: z
    .strictObject({
      closedAt: instantSchema,
      closedBy: accountOwnerSchema.nullable(),
      reasonCode: teamSelectionRecordedCloseReasonSchema,
      note: z.string().nullable(),
    })
    .nullable(),
  /**
   * RUD-08, RU-22 (10 RG61.2, RG61.3, CA39.1, CA39.3; 0338): the shortlist the brand joined, its creators
   * frozen at the deposit in the order of the list (newest first), `itemsPerList` at most (1 to 100), read
   * under the one `queue.entry_opened` of the opening; an empty list when every one was hidden; null when
   * none was joined. The alias only: a creator opens by its record, journaled (15 RG40).
   */
  joinedSelection: z
    .strictObject({
      creators: z
        .array(
          z.strictObject({
            accountId: z.uuid(),
            alias: z.string().nullable(),
          }),
        )
        .max(100),
    })
    .nullable(),
});
export type TeamSelectionRequest = z.infer<typeof teamSelectionRequestSchema>;

/**
 * POST …/entries/:id/open (15 C1, C2): opening is claiming. `claimed` (just taken), `held` (already the
 * caller's), `read_only` (a colleague's, named), `closed`. The claim is the live one, null when none.
 */
export const openTeamSelectionResponseSchema = z.strictObject({
  asOf: instantSchema,
  outcome: openOutcomeSchema,
  holder: accountOwnerSchema.nullable(),
  claimedAt: instantSchema.nullable(),
  claimExpiresAt: instantSchema.nullable(),
  request: teamSelectionRequestSchema,
});
export type OpenTeamSelectionResponse = z.infer<
  typeof openTeamSelectionResponseSchema
>;

/**
 * POST …/entries/:id/close (17b I13): a reason of the closed list, never a closure without one; the note
 * for `other` alone, 10 to 500 characters once trimmed (the database holds the same bounds, 0330).
 */
export const closeTeamSelectionRequestSchema = z
  .strictObject({
    reasonCode: teamSelectionCloseReasonSchema,
    note: z
      .string()
      .trim()
      .min(TEAM_SELECTION_NOTE_MIN_LENGTH)
      .max(TEAM_SELECTION_NOTE_MAX_LENGTH)
      .refine((note) => !note.includes(String.fromCharCode(0)), {
        message: "nul_character",
      })
      .optional(),
  })
  .superRefine((body, context) => {
    if (body.reasonCode === "other" && body.note === undefined) {
      context.addIssue({
        code: "custom",
        path: ["note"],
        message: "note_required",
      });
    }
    if (body.reasonCode !== "other" && body.note !== undefined) {
      context.addIssue({
        code: "custom",
        path: ["note"],
        message: "note_not_allowed",
      });
    }
  });
export type CloseTeamSelectionRequest = z.infer<
  typeof closeTeamSelectionRequestSchema
>;

/**
 * POST …/entries/:id/close-with-proposal (L4E, l4e/modele.md §5, §6): the batch an INFLUXX proposal of the
 * caller opened on the campaign of the request since the request was filed; no reason, no note (`proposed`).
 */
export const closeWithProposalRequestSchema = z.strictObject({
  proposalBatchId: z.uuid(),
});
export type CloseWithProposalRequest = z.infer<
  typeof closeWithProposalRequestSchema
>;

/** The closure answers with the request to open next (17b §2.6), never opened for the caller here. */
export const closeTeamSelectionResponseSchema = z.strictObject({
  closedAt: instantSchema,
  next: nextEntrySchema,
});
export type CloseTeamSelectionResponse = z.infer<
  typeof closeTeamSelectionResponseSchema
>;

// ---------------------------------------------------------------------------------------------
// GET /v1/bo/queues/overview and GET /v1/bo/queues/attention (RUD-01; jalons/rud/modele-archi.md
// §0.1, §1 E04-Q01, E04-Q02; modele-secu.md; 03 §3.7 C(43); 15 RG28, RG34, RG36)
// - The reads across the queues carry their OWN enum: `queueCodeSchema` types a map of a component
//   (QUEUE_ADDRESS), widening it would touch the screens (modele-archi §0.1).
// - Filtered by role, with the very list functions and policies of each queue (RG36: an account the
//   caller holds is masked; queue 7 hides an entry from its first examiner, 0312); the dual control is
//   null for an agent (CA63). Numbers, codes, instants and the label a list already serves: no read of
//   a record, no journal line (03 C(43)).
// ---------------------------------------------------------------------------------------------

/**
 * The nine queues, in the order of the rail. The literals of queues 2, 3 and 7 are those of
 * CREATOR_REVIEW_QUEUE, PORTFOLIO_REVIEW_QUEUE (creator-queues.ts) and CAMPAIGN_REVIEW_QUEUE
 * (campaign-review.ts), which import this file and cannot be imported by it.
 */
export const OVERVIEW_QUEUE_CODES = [
  BRAND_REVIEW_QUEUE,
  "profiles_creator",
  "portfolio_moderation",
  VERIFICATION_CREATORS_QUEUE,
  VERIFICATION_BRANDS_QUEUE,
  VERIFICATION_DISPUTES_QUEUE,
  IDENTITY_CHANGE_QUEUE,
  "campaigns",
  TEAM_SELECTION_QUEUE,
  // L4C 02 (l4c/modele.md §1): queue 8, INTRODUCTIONS_QUEUE of backoffice-introductions.ts (which imports
  // this file); appended, so the ranks of the other queues do not move until the rail places it (L4C 04)
  "introductions",
] as const;
export const overviewQueueCodeSchema = z.enum(OVERVIEW_QUEUE_CODES);
export type OverviewQueueCode = z.infer<typeof overviewQueueCodeSchema>;

/** The counters of one queue, the fields of `queueCountersSchema` (15 RG28), as the caller sees it. */
export const overviewQueueSchema = z.strictObject({
  queue: overviewQueueCodeSchema,
  pending: z.number().int().nonnegative(),
  oldestCreatedAt: instantSchema.nullable(),
  overdue: z.number().int().nonnegative(),
  unclaimed: z.number().int().nonnegative(),
  lastDecidedAt: instantSchema.nullable(),
  policy: queuePolicySchema,
});
export type OverviewQueue = z.infer<typeof overviewQueueSchema>;

export const queueOverviewResponseSchema = z.strictObject({
  /** The instant of the database: one for every number of the answer. */
  asOf: instantSchema,
  queues: z.array(overviewQueueSchema),
  /**
   * The pairs (member account, destination) in failure, the rule of the list of accounts: no live
   * line, the last state `failed` (05 RG100: a normal case is never counted here, nor added up).
   */
  syncFailures: z.strictObject({
    brevo: z.number().int().nonnegative(),
    apollo: z.number().int().nonnegative(),
    oldestAt: instantSchema.nullable(),
  }),
  /** The actions awaiting a second validation; null for an agent (adminOnly, CA63), never refused. */
  dualControl: z
    .strictObject({
      pending: z.number().int().nonnegative(),
      oldestRequestedAt: instantSchema.nullable(),
    })
    .nullable(),
  /** Summed by apps/api over the lines served to the role only: a failure counts once per pair. */
  totals: z.strictObject({
    pending: z.number().int().nonnegative(),
    overdue: z.number().int().nonnegative(),
  }),
});
export type QueueOverviewResponse = z.infer<typeof queueOverviewResponseSchema>;

/** 15 RG34: each block of « À traiter » is cut at this many lines, `more` saying it was. */
export const ATTENTION_BLOCK_SIZE = 20;

/**
 * One entry to handle: its queue, its id, the label its list already serves (the trading name of a
 * brand, the alias of a creator, the title of a campaign; never a handle nor a registered name), its
 * frozen deadline (D81) and, when the caller holds it, the instant of his claim.
 */
export const attentionItemSchema = z.strictObject({
  queue: overviewQueueCodeSchema,
  entryId: z.uuid(),
  label: z.string().nullable(),
  slaDueAt: instantSchema,
  claimedAt: instantSchema.nullable(),
});
export type AttentionItem = z.infer<typeof attentionItemSchema>;

export const attentionBlockSchema = z.strictObject({
  items: z.array(attentionItemSchema).max(ATTENTION_BLOCK_SIZE),
  more: z.boolean(),
});
export type AttentionBlock = z.infer<typeof attentionBlockSchema>;

export const queueAttentionResponseSchema = z.strictObject({
  asOf: instantSchema,
  /** The open entries past their deadline, the oldest deadline first. */
  overdue: attentionBlockSchema,
  /** The live claims of the caller alone, the most recent first. */
  claims: attentionBlockSchema,
});
export type QueueAttentionResponse = z.infer<
  typeof queueAttentionResponseSchema
>;

// ---------------------------------------------------------------------------------------------
// GET /v1/bo/accounts/:id/entries (RUD-02; jalons/rud/modele-archi.md §2 E06-Q01; modele-secu.md
// S-10, RUD-T02; 03 §3.7 C(43); 15 RG34, RG36)
// - « À traiter » of an account record: the open entries of this account in every queue of its role
//   (brand: 1, 4 brands, 7, 9; creator: 2, 3, 4 creators, 5, 6), through the very list function of each
//   queue (its conditions, its policies: queue 7 hides an entry from its first examiner, 0312).
// - An account the caller holds: `heldByCaller` true and no entry (RG36).
// - Codes, instants and the first name of a holder: no read of a record, no journal line (C(43)).
// ---------------------------------------------------------------------------------------------

/** 15 RG34: the entries of one account are cut at this many, the oldest deadline first. */
export const ACCOUNT_ENTRIES_MAX = 20;

export const accountEntrySchema = z.strictObject({
  queue: overviewQueueCodeSchema,
  entryId: z.uuid(),
  /** The entry into the queue (the submission of a verification request or a contest). */
  createdAt: instantSchema,
  slaDueAt: instantSchema,
  overdue: z.boolean(),
  /** The live claim of the entry, by first name; null when nobody holds it. */
  holder: accountOwnerSchema.nullable(),
  /** The caller holds the live claim of this entry. */
  heldByCaller: z.boolean(),
});
export type AccountEntry = z.infer<typeof accountEntrySchema>;

export const accountEntriesResponseSchema = z.strictObject({
  asOf: instantSchema,
  /** The caller is the responsible salesperson of the account: its entries are masked (RG36). */
  heldByCaller: z.boolean(),
  items: z.array(accountEntrySchema).max(ACCOUNT_ENTRIES_MAX),
  /** More open entries exist than `items` holds; no total (RG34). */
  more: z.boolean(),
});
export type AccountEntriesResponse = z.infer<
  typeof accountEntriesResponseSchema
>;
