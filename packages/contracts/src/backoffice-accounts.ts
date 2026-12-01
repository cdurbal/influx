// Contract of the read API of the backoffice v0 on member accounts (docs/mvp/05 §K RG97 to RG100,
// RG105, RG107; 15 RG34, RG40, RG49, RG50; 03 §3.1 "compte — lister et consulter" L · J, §3.5 C(33);
// 17b §1.5, §3.11; 21 §J8 commit 5). Shared by apps/api and apps/backoffice.
// - Only member accounts (advertiser, creator): an internal account is never listed, and its id
//   answers exactly like an unknown one (15 RG39: the internal record is another record; 18 T14.3).
// - The list carries NO address (RG97 lists none) and no registered name: the list is not the
//   directory (03 C(17)). Its public name alone since RUD-01 (03 C(44)), null on a search by address
//   (S-2). The address is on the record, whose opening is journaled (RG40).
// - Pagination by cursor, capped by the server; no "everything" page (15 RG34, 02 §9.2).
// - The synchronisation state is a closed code per destination, translated by the screen (RG99,
//   D36 open): never the provider's message, never a raw error code, never an Apollo datum (RG107).
// Nothing here carries an amount, a rate or a commission (05 RG9).
import { z } from "./zod.ts";
import { signupDoorSchema, uiLocaleSchema, MAX_EMAIL_LENGTH } from "./auth.ts";
import {
  brandLogoSchema,
  brandProfileStatusSchema,
  moderatedFieldCodeSchema,
  rejectionReasonCodeSchema,
} from "./brand-profile.ts";
import {
  consentSourceSchema,
  DATA_REQUEST_OUTCOMES,
  DATA_REQUEST_STATUSES,
  dataRequestTypeSchema,
} from "./account.ts";
import { campaignStatusSchema } from "./campaign.ts";
import { campaignBrandViewSchema } from "./campaign-creator-view.ts";
import { PORTFOLIO_MAX_ITEMS } from "./creator-portfolio.ts";
import { creatorProjectionBeforeSchema } from "./creator-projection.ts";
import {
  CREATOR_FIGURES_SOURCES,
  CREATOR_MODERATED_FIELDS,
  creatorProfileStatusSchema,
  creatorRejectionReasonCodeSchema,
} from "./creator-profile.ts";
import {
  countryCodeSchema,
  declaredStatusSchema,
  heardFromSchema,
} from "./signup.ts";

/** 15 RG34: the server's cap on a page; the screen shows 20 lines (17b §3.x tables). */
export const ACCOUNTS_PAGE_SIZE_DEFAULT = 20;
export const ACCOUNTS_PAGE_SIZE_MAX = 50;

/** 05 RG98: below three characters, a partial search is a sweep, not a search. */
export const PARTIAL_SEARCH_MIN_LENGTH = 3;

/** 05 RG98, EC-J8-25: the partial searches allowed per internal account (0133, constant there). */
export const PARTIAL_SEARCH_LIMIT = 20;
export const PARTIAL_SEARCH_WINDOW_SECONDS = 900;

/** EC-31: the history page of an account record (0132 read_subject_history accepts 1 to 200). */
export const ACCOUNT_HISTORY_PAGE_SIZE = 50;

/** 05 RG105: the main countries of the day shown by name, the others summed. */
export const COUNTERS_TOP_COUNTRIES = 5;

export const ACCOUNT_STATUSES = ["active", "suspended", "deleted"] as const;
export const accountStatusSchema = z.enum(ACCOUNT_STATUSES);
export type AccountStatus = z.infer<typeof accountStatusSchema>;

export const EMAIL_STATUSES = [
  "unknown",
  "deliverable",
  "undeliverable",
] as const;
export const emailStatusSchema = z.enum(EMAIL_STATUSES);

/** The two contact destinations of a lead (05 RG75): Brevo and Apollo. */
export const SYNC_DESTINATIONS = ["brevo", "apollo"] as const;
export const syncDestinationSchema = z.enum(SYNC_DESTINATIONS);
export type SyncDestination = z.infer<typeof syncDestinationSchema>;

/**
 * The state of a contact at one destination: synced; pending (a line waits, `retryAt` when a new
 * attempt is scheduled); not_attempted (no attempt recorded, e.g. a dry run of staging); skipped
 * (a normal case, RG100); failed (to handle, RG101).
 */
export const SYNC_STATES = [
  "synced",
  "pending",
  "not_attempted",
  "skipped",
  "failed",
] as const;
export const syncStateSchema = z.enum(SYNC_STATES);
export type SyncState = z.infer<typeof syncStateSchema>;

/** 05 RG99 "Nature", RG100: a normal case is never counted, nor shown, as a failure. */
export const SYNC_NATURES = [
  "success",
  "in_progress",
  "normal_case",
  "failure",
  "incident",
] as const;
export const syncNatureSchema = z.enum(SYNC_NATURES);
export type SyncNature = z.infer<typeof syncNatureSchema>;

/**
 * 05 RG99: the cause shown in clear, a closed list translated by the screen. The raw codes of the
 * worker map onto it in apps/api (domains/backoffice/sync-causes.ts); an unknown code becomes
 * other_normal_case or other_failure, never itself.
 */
export const SYNC_CAUSES = [
  // success, in progress
  "synced",
  "waiting",
  "retry_scheduled",
  "not_attempted",
  // normal cases (skipped)
  "no_consent",
  "out_of_apollo_scope_individual",
  "out_of_apollo_scope",
  "country_excluded",
  "country_not_validated",
  "prospection_opposed",
  "email_not_verified",
  "company_not_identified",
  "account_not_active",
  "non_production",
  "configuration_missing",
  "other_normal_case",
  // failures
  "address_refused",
  "quota_exceeded",
  "service_unavailable",
  "data_refused_by_check",
  "provider_response_invalid",
  "other_failure",
  // incident
  "access_key_refused",
] as const;
export const syncCauseSchema = z.enum(SYNC_CAUSES);
export type SyncCause = z.infer<typeof syncCauseSchema>;

/**
 * 05 RG160 point 4, RG164: the setting a configuration failure names, a closed list of names and
 * never a value. The screen words it ("liste Brevo des créateurs").
 */
export const SYNC_SETTINGS = [
  "brevo_list_advertisers",
  "brevo_list_creators",
  "brevo_template",
  "apollo_settings",
  "apollo_credentials",
] as const;
export const syncSettingSchema = z.enum(SYNC_SETTINGS);
export type SyncSetting = z.infer<typeof syncSettingSchema>;

export const syncStatusSchema = z.strictObject({
  state: syncStateSchema,
  nature: syncNatureSchema,
  cause: syncCauseSchema,
  /** Set only for the cause configuration_missing (RG160): the setting at fault, never its value. */
  setting: syncSettingSchema.nullable(),
  /** RG99 "nouvelle tentative prévue à HH:MM": set for a pending line that already failed once. */
  retryAt: z.iso.datetime().nullable(),
  lastAttemptAt: z.iso.datetime().nullable(),
});
export type SyncStatus = z.infer<typeof syncStatusSchema>;

/** 05 RG97 "consentement (valeur, date, source)": the latest marketing e-mail consent. */
export const accountConsentSchema = z.strictObject({
  granted: z.boolean(),
  occurredAt: z.iso.datetime(),
  source: consentSourceSchema,
});
export type AccountConsent = z.infer<typeof accountConsentSchema>;

/** 05 RG97, RG120, D55: the acquisition source, written once at sign-up. */
export const signupSourceSchema = z.strictObject({
  viaInvitation: z.boolean(),
  utmSource: z.string().nullable(),
  utmMedium: z.string().nullable(),
  utmCampaign: z.string().nullable(),
  referrerDomain: z.string().nullable(),
  heardFrom: heardFromSchema.nullable(),
});
export type SignupSource = z.infer<typeof signupSourceSchema>;

/** The responsible salesperson (D54): an internal account and its display name (first name). */
export const accountOwnerSchema = z.strictObject({
  accountId: z.uuid(),
  displayName: z.string().nullable(),
});

/**
 * One line of the list (05 RG97). No address. Its public name only (RUD-01, E16-Q06, F0 4-ii; 03
 * C(44)): null on every line of an answer searched by address, exact or partial (S-2).
 */
export const accountRowSchema = z.strictObject({
  id: z.uuid(),
  createdAt: z.iso.datetime(),
  role: signupDoorSchema,
  status: accountStatusSchema,
  countryCode: countryCodeSchema,
  preferredLanguage: uiLocaleSchema,
  declaredStatus: declaredStatusSchema,
  source: signupSourceSchema,
  consent: accountConsentSchema.nullable(),
  sync: z.strictObject({
    brevo: syncStatusSchema,
    apollo: syncStatusSchema,
  }),
  owner: accountOwnerSchema.nullable(),
  lastSeenAt: z.iso.datetime().nullable(),
  /**
   * The trading name of a brand (`advertiser_profiles.legal_name`, never the registered name of its
   * internal block, S-7) or the alias of a creator; null without a profile, and on every line of an
   * answer filtered by `email` or `q` (S-2: the alias of a known address is read on the journaled
   * record, RG40). Never the address nor its domain.
   */
  publicName: z.string().nullable(),
});
export type AccountRow = z.infer<typeof accountRowSchema>;

/** An opaque cursor of the list, issued by the server only. */
export const accountsCursorSchema = z.string().regex(/^[A-Za-z0-9_-]{1,200}$/);

export const CONSENT_FILTERS = ["granted", "withdrawn"] as const;

/** The filters of RG97 (15 RG33), shared by the list and the search. Codes and instants only. */
const accountFilterShape = {
  role: signupDoorSchema.optional(),
  country: countryCodeSchema.optional(),
  language: uiLocaleSchema.optional(),
  declaredStatus: declaredStatusSchema.optional(),
  syncDestination: syncDestinationSchema.optional(),
  syncState: syncStateSchema.optional(),
  consent: z.enum(CONSENT_FILTERS).optional(),
  from: z.iso.datetime().optional(),
  to: z.iso.datetime().optional(),
  cursor: accountsCursorSchema.optional(),
};

type FilterRefinable = {
  from?: string | undefined;
  to?: string | undefined;
  syncDestination?: string | undefined;
  syncState?: string | undefined;
};

const periodInOrder = (query: FilterRefinable): boolean =>
  query.from === undefined ||
  query.to === undefined ||
  Date.parse(query.from) <= Date.parse(query.to);

/** A `syncState` without `syncDestination` matches either destination; never the reverse. */
const destinationWithState = (query: FilterRefinable): boolean =>
  query.syncDestination === undefined || query.syncState !== undefined;

const pageSizeSchema = z
  .number()
  .int()
  .min(1)
  .max(ACCOUNTS_PAGE_SIZE_MAX)
  .default(ACCOUNTS_PAGE_SIZE_DEFAULT);

/**
 * GET /v1/bo/accounts (05 RG97): the list and its filters, NO search term. J8S-7 (EC-J8-58): an
 * address or a fragment of one never travels in a URL, where the access logs, the history and the
 * proxies keep it; the search is POST /v1/bo/accounts/search, the term in the body. A term in the
 * query string is refused (400), never ignored.
 */
export const accountsQuerySchema = z
  .strictObject({
    ...accountFilterShape,
    limit: z.coerce
      .number()
      .int()
      .min(1)
      .max(ACCOUNTS_PAGE_SIZE_MAX)
      .default(ACCOUNTS_PAGE_SIZE_DEFAULT),
  })
  .refine(periodInOrder, { message: "period_order" })
  .refine(destinationWithState, { message: "destination_without_state" });
export type AccountsQuery = z.infer<typeof accountsQuerySchema>;

/**
 * POST /v1/bo/accounts/search (05 RG97, RG98; J8S-7): the filters of the list and AT MOST one term,
 * all in the body. `email` is the exact address (free); `q` a fragment of it (rate-limited and
 * journaled by its length, never its text): never both. The answer is the list's. The screen lists
 * through this route: an instant of the period (`:`, `.`) is no plain character of the relay's
 * query string (EC-62), and a body carries the filters, the term and the cursor alike.
 */
export const accountsSearchSchema = z
  .strictObject({
    ...accountFilterShape,
    limit: pageSizeSchema,
    email: z
      .string()
      .trim()
      .toLowerCase()
      .max(MAX_EMAIL_LENGTH)
      .pipe(z.email())
      .optional(),
    q: z
      .string()
      .trim()
      .toLowerCase()
      .min(PARTIAL_SEARCH_MIN_LENGTH)
      .max(MAX_EMAIL_LENGTH)
      .regex(/^[^\p{Cc}\s]*$/u)
      .optional(),
  })
  .refine((body) => body.email === undefined || body.q === undefined, {
    message: "exact_or_partial",
  })
  .refine(periodInOrder, { message: "period_order" })
  .refine(destinationWithState, { message: "destination_without_state" });
export type AccountsSearch = z.infer<typeof accountsSearchSchema>;
/** What a caller sends (the page size may be left to its default). */
export type AccountsSearchBody = z.input<typeof accountsSearchSchema>;

export const SEARCH_KINDS = ["none", "exact", "partial"] as const;

export const accountsResponseSchema = z.strictObject({
  items: z.array(accountRowSchema),
  /** Absent at the last page. */
  nextCursor: accountsCursorSchema.nullable(),
  /** The screen says when a search was journaled (17b §1.5). */
  search: z.enum(SEARCH_KINDS),
});
export type AccountsResponse = z.infer<typeof accountsResponseSchema>;

export const accountParamsSchema = z.strictObject({
  id: z.uuid(),
});
export type AccountParams = z.infer<typeof accountParamsSchema>;

export const accountQuerySchema = z.strictObject({
  /** EC-31: the next page of the history, before this register sequence. */
  historyBefore: z.coerce.number().int().min(1).optional(),
});
export type AccountQuery = z.infer<typeof accountQuerySchema>;

export const ACTOR_TYPES = [
  "member",
  "agent",
  "admin",
  "system",
  "service",
] as const;

/**
 * One line of the history of the account (EC-31, 15 RG41 block 10): the register holds codes and
 * identifiers only (05 RG107). Its payload is flattened to key / value pairs, a nested value
 * written as JSON: the response has no free-form object (21 J1-J N2).
 */
export const historyEventSchema = z.strictObject({
  seq: z.number().int().positive(),
  occurredAt: z.iso.datetime(),
  eventType: z.string(),
  actorType: z.enum(ACTOR_TYPES),
  actorAccountId: z.uuid().nullable(),
  /**
   * RUD-02 (E06-Q03): the first name of an internal actor (`agent`, `admin`), read in the transaction
   * that journals the page (`history.account_read`); null for any other actor. Never a member's name.
   */
  actorDisplayName: z.string().nullable(),
  details: z.array(
    z.strictObject({ key: z.string(), value: z.string().nullable() }),
  ),
});
export type HistoryEvent = z.infer<typeof historyEventSchema>;

/** 15 RG49: every responsible salesperson, never overwritten. */
export const ownershipEntrySchema = z.strictObject({
  agentAccountId: z.uuid(),
  agentDisplayName: z.string().nullable(),
  assignedAt: z.iso.datetime(),
  unassignedAt: z.iso.datetime().nullable(),
  reasonCode: z.string(),
});

/**
 * A "mes données" request of the member (15 §G, J8 commit 8): what the admin executes from the
 * record, under 2V + R. `execution` is null until an admin approved it, or, for an erasure the
 * member deposited from the space, until the fresh code authorised it (D72: `authorisedBy`
 * member_fresh_code, no approver, shown read-only); `executed` once the worker ran it (E-5); the
 * closing waits for Brevo (15 RG79). `export` is the access export, never its content (only the
 * member downloads it).
 */
export const accountDataRequestSchema = z.strictObject({
  id: z.uuid(),
  type: dataRequestTypeSchema,
  receivedAt: z.iso.datetime(),
  dueAt: z.iso.datetime(),
  status: z.enum(DATA_REQUEST_STATUSES),
  completedAt: z.iso.datetime().nullable(),
  outcome: z.enum(DATA_REQUEST_OUTCOMES).nullable(),
  execution: z
    .strictObject({
      authorisedBy: z.enum(["admin_dual_control", "member_fresh_code"]),
      /** The instant of the authorisation: the admin's approval, or the member's fresh code. */
      approvedAt: z.iso.datetime(),
      /** The approving admin; null when the member authorised it (D72). */
      approvedBy: z.uuid().nullable(),
      executedAt: z.iso.datetime().nullable(),
      /** Erasure: the Supabase Auth user deleted (null for an access request). */
      authUserDeletedAt: z.iso.datetime().nullable(),
    })
    .nullable(),
  export: z
    .strictObject({
      publishedAt: z.iso.datetime(),
      expiresAt: z.iso.datetime(),
      downloads: z.number().int().nonnegative(),
      purgedAt: z.iso.datetime().nullable(),
    })
    .nullable(),
});
export type AccountDataRequest = z.infer<typeof accountDataRequestSchema>;

/** L2C-18: the decisions of the profile shown on the record, the most recent first, capped by the server. */
export const ACCOUNT_BRAND_DECISIONS_MAX = 20;

/**
 * One closed decision of queue 1 on the profile (06 RG65, 15 RG41 block 3): who, when, and for a
 * refusal the reason by its code. Neither the message sent to the brand nor the internal comment:
 * the record says so (15 RG123), they are read on the entry.
 */
export const accountBrandDecisionSchema = z.strictObject({
  outcome: z.enum(["published", "rejected"]),
  decidedAt: z.iso.datetime(),
  decidedBy: accountOwnerSchema.nullable(),
  /** The decision came after the deadline (15 C8). */
  late: z.boolean(),
  reasonCode: rejectionReasonCodeSchema.nullable(),
});
export type AccountBrandDecision = z.infer<typeof accountBrandDecisionSchema>;

/**
 * L2C-18 (15 RG41 blocks 2 and 3; 17b §3.5): what the record of a BRAND account adds. The contact
 * person is read here and in the decision view only (D45, D46, L2BS-7): the opening of the record is
 * journaled by the history read of the same transaction (`history.account_read`, RG40), so the read
 * of these coordinates writes no line of its own. Codes and values only: the screen words them.
 * No raw count of changes: the fields are named (06 RG9), "champs modifiés depuis la validation".
 */
export const accountBrandSchema = z.strictObject({
  contact: z.strictObject({
    firstName: z.string().nullable(),
    /** The role of the contact person, a code of a closed list (a moderated field). */
    role: z.string().nullable(),
    email: z.string().nullable(),
    phone: z.string().nullable(),
    url: z.string().nullable(),
  }),
  profile: z.strictObject({
    status: brandProfileStatusSchema,
    completenessPercent: z.number().int().min(0).max(100).nullable(),
    /** RUD-02 (`R06b` §5): the code of the main sector of the live profile, worded by the screen. */
    primarySector: z.string().nullable(),
    /** The moderated fields waiting for a decision since the last validation (06 RG9). */
    changedFields: z.array(moderatedFieldCodeSchema),
    decisions: z
      .array(accountBrandDecisionSchema)
      .max(ACCOUNT_BRAND_DECISIONS_MAX),
    /** More decisions exist than `decisions` holds (the register has them all). */
    hasMoreDecisions: z.boolean(),
  }),
  /**
   * RUD-07 (E06-Q05): what a creator reads of the brand, read only: the public view of the PUBLISHED
   * profile (the one mapping a creator is served), null otherwise; never the contact nor the website.
   */
  publicView: campaignBrandViewSchema.nullable(),
});
export type AccountBrand = z.infer<typeof accountBrandSchema>;

/** RUD-03 (E06-Q04): the three dimensions of the exact audience of a line (07 RG56 to RG61). */
export const AUDIENCE_SHARE_DIMENSIONS = ["country", "age", "gender"] as const;

/**
 * The shares of a line, bounded by the schema (S-8): five countries at most (0217, slots 0 to 4), the age
 * bands of `reference.age_bands` (four today, eight left as room) and three genders: sixteen.
 */
export const ACCOUNT_CREATOR_AUDIENCE_SHARES_MAX = 16;

/**
 * One exact share of the audience of a line (layer I, read by an agent under the journal of the opening):
 * a country (ISO code), an age band or a gender of the AUDIENCE (07 RG61), never of the creator. The share
 * of the main country may wait for its value (EC-L2D-04-4): null.
 */
export const accountCreatorAudienceShareSchema = z.strictObject({
  dimension: z.enum(AUDIENCE_SHARE_DIMENSIONS),
  code: z.string().regex(/^[A-Za-z0-9_]{1,30}$/),
  sharePercent: z.number().int().min(0).max(100).nullable(),
});
export type AccountCreatorAudienceShare = z.infer<
  typeof accountCreatorAudienceShareSchema
>;

/**
 * L2G-17 (07 RG71, RG119; 17b §3.6 blocks 2 to 4; jalons/l2g/modele.md §1 point 13): one network line of a
 * CREATOR record, with the EXACT figures the creator declared or an agent observed, their date and their
 * source (10 RG71: never a band in place of a figure; a figure absent is null, never zero).
 * RUD-03 (E06-Q04, F0 4-i; modele-secu.md S-8; 15 RG40, RG42): the handle, the pseudonym and the exact
 * audience shares of the line, read in the transaction of the opening and covered by its one journal line
 * (`history.account_read`); never the profile URL, a contact, an address nor a caption.
 */
export const accountCreatorNetworkSchema = z.strictObject({
  id: z.uuid(),
  /** A code of `reference.networks`, worded by the screen. */
  networkCode: z.string().regex(/^[a-z][a-z0-9_]{0,30}$/),
  isPrimary: z.boolean(),
  /** A line added to a profile already published, which no decision has listed yet (modele point 6). */
  awaitingValidation: z.boolean(),
  followers: z.number().int().nonnegative().nullable(),
  postsLast30Days: z.number().int().nonnegative().nullable(),
  avgComments: z.number().int().nonnegative().nullable(),
  /** Basis points (350 = 3.50 %), as stored. */
  engagementRateBp: z.number().int().min(0).max(10000).nullable(),
  measuredAt: z.iso.datetime().nullable(),
  source: z.enum(CREATOR_FIGURES_SOURCES),
  /** The handle the creator declared for the line (07 RG44), null when not given. */
  handle: z.string().nullable(),
  /** The pseudonym of the line (07 RG30), null when not given. */
  pseudonym: z.string().nullable(),
  /** Countries (main first), then age bands, then genders; ordered by the server. */
  audienceShares: z
    .array(accountCreatorAudienceShareSchema)
    .max(ACCOUNT_CREATOR_AUDIENCE_SHARES_MAX),
});
export type AccountCreatorNetwork = z.infer<typeof accountCreatorNetworkSchema>;

/** RUD-03: the decisions of the creator profile shown on the record, the most recent first. */
export const ACCOUNT_CREATOR_DECISIONS_MAX = ACCOUNT_BRAND_DECISIONS_MAX;

/** Three secondary topics at most (07 RG26, 0216 `creator_topics_slot`). */
export const ACCOUNT_CREATOR_SECONDARY_TOPICS_MAX = 3;

/**
 * One closed decision of queue 2 on the creator profile (07 RG5, RG10): who, when, late or not, and for a
 * refusal its reason by code. Neither the message sent to the creator nor the internal comment.
 */
export const accountCreatorDecisionSchema = z.strictObject({
  outcome: z.enum(["published", "rejected"]),
  decidedAt: z.iso.datetime(),
  decidedBy: accountOwnerSchema.nullable(),
  late: z.boolean(),
  reasonCode: creatorRejectionReasonCodeSchema.nullable(),
});
export type AccountCreatorDecision = z.infer<
  typeof accountCreatorDecisionSchema
>;

/**
 * RUD-03 (RU-42, E06-Q13; modele-secu.md S-1): an approved visual of the portfolio, listed WITHOUT its bytes,
 * its caption nor its key. Its bytes leave only at the agent's gesture, by
 * GET /v1/bo/creators/:id/visuals/:visualId, one `profiles.visual_read` line per visual.
 */
export const accountCreatorVisualSchema = z.strictObject({
  id: z.uuid(),
  /** Its place in the portfolio, 1 to 8 (EC-L2G-02-5). */
  order: z.number().int().min(1).max(PORTFOLIO_MAX_ITEMS),
  width: z.number().int().positive(),
  height: z.number().int().positive(),
});
export type AccountCreatorVisual = z.infer<typeof accountCreatorVisualSchema>;

/**
 * L2G-17: what the record of a CREATOR account adds, read in the transaction of the opening, which the
 * history read journals once (`history.account_read`, RG40): the lines with their exact figures, and the
 * visuals of the portfolio as counts. Block 3 (« aucun tarif saisi », D78) carries no datum. The history of
 * the metrics (RG119) has no reading yet: reliquat.
 * RUD-03 (E06-Q04, F0 4-i; modele-archi.md §3; modele-secu.md S-8; 15 RG40, RG42): the legal name and the
 * alias, the topics, the state of the profile and its decisions, read under the same journal line, by an
 * explicit list of columns; never `contact_email`, `contact_phone`, `address_line`, `postal_code`, `city`
 * nor `profile_url`. A journal that fails serves nothing (the answer leaves after the COMMIT).
 */
export const accountCreatorSchema = z.strictObject({
  networks: z.array(accountCreatorNetworkSchema),
  portfolio: z.strictObject({
    /** The visuals that count as deposited (07 RG4, RG88): a pending replacement shares its original's place. */
    deposited: z.number().int().nonnegative(),
    /** The visuals waiting for a decision of queue 3, replacements included. */
    pending: z.number().int().nonnegative(),
    /** RUD-03: the approved visuals, by their place, without bytes, caption nor key (RU-42). */
    visuals: z.array(accountCreatorVisualSchema).max(PORTFOLIO_MAX_ITEMS),
  }),
  /** RUD-03: the legal name (null while not given) and the public alias (null without a storefront). */
  identity: z.strictObject({
    legalFirstName: z.string().nullable(),
    legalLastName: z.string().nullable(),
    alias: z.string().nullable(),
  }),
  /** RUD-03: codes of `reference.topics`, worded by the screen. */
  topics: z.strictObject({
    primary: z.string().nullable(),
    secondary: z.array(z.string()).max(ACCOUNT_CREATOR_SECONDARY_TOPICS_MAX),
  }),
  /** RUD-03: the state of the storefront, its completeness, the fields waiting, the decisions of queue 2. */
  profile: z.strictObject({
    /** `draft` for an account without a storefront (a role granted after the sign-up). */
    status: creatorProfileStatusSchema,
    completenessPercent: z.number().int().min(0).max(100).nullable(),
    /** The moderated fields waiting for a decision (07 RG9), by code. */
    changedFields: z.array(z.enum(CREATOR_MODERATED_FIELDS)),
    decisions: z
      .array(accountCreatorDecisionSchema)
      .max(ACCOUNT_CREATOR_DECISIONS_MAX),
    /** More decisions exist than `decisions` holds (the register has them all). */
    hasMoreDecisions: z.boolean(),
  }),
  /**
   * RUD-07 (E06-Q05; modele-secu.md S-6): what a brand reads of the creator, read only: layer A by the one
   * module of the projection (tab « before »), null unless the storefront is published; never the status
   * nor the key of a line. Its visuals are identifiers (caption null, RU-42): their bytes go through the
   * journaled door.
   */
  anonymousView: creatorProjectionBeforeSchema.nullable(),
});
export type AccountCreator = z.infer<typeof accountCreatorSchema>;

/**
 * RUD-03 (E06b, `R06b` §5; modele-archi.md §3): who invited the member and when, through the member invitation
 * the account was created from (`identity.accounts.signup_invitation_id`). Null without an invitation, and
 * for an agent when the invitation is not his own: the policy of 0142 (J8S-5) lets an agent read his own
 * member invitations only, and no right is widened here (EC-RUD-03-1). The first name of the inviter only.
 */
export const accountInvitationSchema = z.strictObject({
  invitedBy: accountOwnerSchema.nullable(),
  invitedAt: z.iso.datetime(),
});
export type AccountInvitation = z.infer<typeof accountInvitationSchema>;

/**
 * GET /v1/bo/accounts/:id: the record of a member account (15 RG41 / RG42, blocks of the Lot 1).
 * Its opening is journaled (RG40) by the history read itself (EC-J8-24). Never a sign-in code, a
 * password, an e-mail content nor an Apollo datum (05 RG107, 15 RG43).
 */
export const accountDetailResponseSchema = z.strictObject({
  account: accountRowSchema.extend({
    email: z.string(),
    emailStatus: emailStatusSchema,
    companyName: z.string().nullable(),
    suspendedAt: z.iso.datetime().nullable(),
    deletedAt: z.iso.datetime().nullable(),
  }),
  ownership: z.array(ownershipEntrySchema),
  /** RUD-03 (E06b): the inviter and the date; null without an invitation the caller may read. */
  invitation: accountInvitationSchema.nullable(),
  /** Blocks 2 and 3 of a brand record; null for a creator, or a brand without a profile row (L2C-18). */
  brand: accountBrandSchema.nullable(),
  /** Blocks 2 to 4 of a creator record (L2G-17); null for a brand. */
  creator: accountCreatorSchema.nullable(),
  /** The most recent first (15 §G, J8 commit 8). */
  dataRequests: z.array(accountDataRequestSchema),
  history: z.strictObject({
    events: z.array(historyEventSchema),
    /** The `historyBefore` of the next page, null at the last one. */
    nextBefore: z.number().int().positive().nullable(),
  }),
});
export type AccountDetailResponse = z.infer<typeof accountDetailResponseSchema>;

// ---------------------------------------------------------------------------------------------
// GET /v1/bo/creators/:id/visuals/:visualId?context= (RUD-03; jalons/rud/modele-archi.md §3 RU-42;
// modele-secu.md S-1, S-10, RUD-T03)
// - The bytes of ONE approved visual of THIS creator account, at the agent's gesture: the database door
//   profiles.read_creator_visual_for_agent() writes one `profiles.visual_read` {context, item_id} line on
//   the account, in the transaction that hands the key over; the key never leaves apps/api.
// - `account_record`: any approved visual; `identified_search`: a published storefront only.
// - A visual pending, rejected, withdrawn, purged, unknown, of another account than `:id`, of the caller's
//   own account, and an unknown or internal account: the same 404 (S-1, S-10, T14.3).
// - The answer is the member route's `portfolioImageResponseSchema`, `no-store`, `nosniff`.
// ---------------------------------------------------------------------------------------------

export const CREATOR_VISUAL_CONTEXTS = [
  "account_record",
  "identified_search",
] as const;
export const creatorVisualContextSchema = z.enum(CREATOR_VISUAL_CONTEXTS);
export type CreatorVisualContext = z.infer<typeof creatorVisualContextSchema>;

export const creatorVisualParamsSchema = z.strictObject({
  id: z.uuid(),
  visualId: z.uuid(),
});
export type CreatorVisualParams = z.infer<typeof creatorVisualParamsSchema>;

export const creatorVisualQuerySchema = z.strictObject({
  context: creatorVisualContextSchema,
});
export type CreatorVisualQuery = z.infer<typeof creatorVisualQuerySchema>;

// ---------------------------------------------------------------------------------------------
// GET /v1/bo/accounts/:id/brand-logo (RUD-05; jalons/rud/modele-archi.md §5 E17-Q02; modele-secu.md S-10)
// - The ACTIVE logo of a BRAND account, relayed as the member route does (a WebP square, its bytes in
//   base64: no address of Storage, no key), or null when the brand has none. A logo waiting for review is
//   not served here: it stays on the journaled route of queue 1. The active logo is the public object a
//   creator sees on an open campaign (03 C(39)): no journal line.
// - An unknown account, an internal one, the caller's own and a creator answer alike (404, S-10, T14.3).
// - `no-store`, `nosniff`.
// ---------------------------------------------------------------------------------------------

export const accountBrandLogoResponseSchema = z.strictObject({
  logo: brandLogoSchema.nullable(),
});
export type AccountBrandLogoResponse = z.infer<
  typeof accountBrandLogoResponseSchema
>;

// ---------------------------------------------------------------------------------------------
// POST /v1/bo/accounts/:id/campaigns/search (RUD-02; jalons/rud/modele-archi.md §2 E06-Q02;
// modele-secu.md S-10, RUD-T02; 03 §3.7)
// - The campaigns of a BRAND account, a read only (POST: a cursor never travels in a URL).
// - Titles, states and dates: the columns the agent reads (0308), never a budget, a band, an internal
//   block nor any amount (D48, D78). No read of a record, no journal line: the record of a campaign
//   stays the journaled read. The language is withdrawn (no column): the record shows the account's.
// - A creator account answers the 404 of an unknown one, as an internal or the caller's own (S-10).
// ---------------------------------------------------------------------------------------------

export const ACCOUNT_CAMPAIGNS_PAGE_SIZE_DEFAULT = 20;
export const ACCOUNT_CAMPAIGNS_PAGE_SIZE_MAX = 50;

export const accountCampaignsSearchSchema = z.strictObject({
  cursor: accountsCursorSchema.optional(),
  limit: z
    .number()
    .int()
    .min(1)
    .max(ACCOUNT_CAMPAIGNS_PAGE_SIZE_MAX)
    .default(ACCOUNT_CAMPAIGNS_PAGE_SIZE_DEFAULT),
});
export type AccountCampaignsSearch = z.infer<
  typeof accountCampaignsSearchSchema
>;
/** What a caller sends (the page size may be left to its default). */
export type AccountCampaignsSearchBody = z.input<
  typeof accountCampaignsSearchSchema
>;

/** One campaign of the brand, the most recently changed first; no amount, no band, no internal block. */
export const accountCampaignRowSchema = z.strictObject({
  id: z.uuid(),
  title: z.string().nullable(),
  status: campaignStatusSchema,
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
  submittedAt: z.iso.datetime().nullable(),
  firstPublishedAt: z.iso.datetime().nullable(),
  applicationsCloseOn: z.iso.date().nullable(),
  startsOn: z.iso.date().nullable(),
  endsOn: z.iso.date().nullable(),
});
export type AccountCampaignRow = z.infer<typeof accountCampaignRowSchema>;

export const accountCampaignsResponseSchema = z.strictObject({
  items: z.array(accountCampaignRowSchema).max(ACCOUNT_CAMPAIGNS_PAGE_SIZE_MAX),
  /** Absent at the last page; no total (15 RG34). */
  nextCursor: accountsCursorSchema.nullable(),
});
export type AccountCampaignsResponse = z.infer<
  typeof accountCampaignsResponseSchema
>;

const shareSchema = z.strictObject({
  synced: z.number().int().nonnegative(),
  eligible: z.number().int().nonnegative(),
});

/**
 * GET /v1/bo/accounts/counters (05 RG105): the head banner, for the current UTC day. The shares
 * are given as counts (`synced` out of `eligible`: sign-ups of the day whose line was not a normal
 * case, RG100), the screen computes the percentage. `unhandledFailures` counts every failed
 * contact line still to handle, whatever its day (target: zero).
 */
export const accountCountersResponseSchema = z.strictObject({
  day: z.iso.date(),
  signups: z.strictObject({
    total: z.number().int().nonnegative(),
    advertiser: z.number().int().nonnegative(),
    creator: z.number().int().nonnegative(),
  }),
  topCountries: z.array(
    z.strictObject({
      countryCode: countryCodeSchema,
      count: z.number().int().positive(),
    }),
  ),
  otherCountries: z.number().int().nonnegative(),
  brevoWithinHour: shareSchema,
  apolloWithin24Hours: shareSchema,
  unhandledFailures: z.strictObject({
    brevo: z.number().int().nonnegative(),
    apollo: z.number().int().nonnegative(),
  }),
});
export type AccountCountersResponse = z.infer<
  typeof accountCountersResponseSchema
>;
