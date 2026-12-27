// Contract of the action API of the backoffice v0 (docs/mvp/05 §K RG81, RG93, RG101 to RG104,
// RG108, CA58 to CA63; 15 §F; 03 §1.3 PD1 to PD7; 17b §3.11, §3.13.c; 21 §J8 commit 6). Shared by
// apps/api and apps/backoffice.
// - Replay (RG101 to RG103): a selection of (account, destination) pairs, never an internal line id
//   (0101 "never exposed"). At most REPLAY_BATCH_CAP pairs and lines per operation; the surplus is
//   refused and said (CA59). A pair skipped for want of consent is never replayed (RG103, CA60).
// - Corrections (RG108): status, country, language, by an agent or an admin, with a typed reason.
//   The role is changed by an admin only, under a dual control (identity.change_member_role).
// - Dual control: the request, the view (who may do what now), the confirmation (with the action,
//   in one transaction, under a fresh second factor) and the cancellation. Admin only.
// - Apollo settings (RG81, RG83, RG84): admin only, each change under a dual control.
// - Brevo suppression (RG93): lifted by an admin, with a fresh second factor and a typed reason.
// - Alerts (RG104, CA62; 15 §F): state alerts, derived at each read; codes for the screen to word;
//   for the admins, the "new browser" sign-ins (B-7) and the `admin` roles granted (J8S-4).
// - Weekly review of the degraded confirmations (PD6, J8S-1): admin only.
// Every reason is a closed list (backoffice-ops rule 10); the free comment is a complement only.
import { z } from "./zod.ts";
import {
  syncDestinationSchema,
  syncSettingSchema,
} from "./backoffice-accounts.ts";
import { INTERNAL_INVITATION_REASONS } from "./backoffice-invitations.ts";
import { uiLocaleSchema } from "./auth.ts";
import {
  SEARCH_FACET_WAVES,
  searchFacetCodeSchema,
  searchSettingSchema,
  SUSPENDED_FACET_CODES,
} from "./search-settings.ts";
import { countryCodeSchema, declaredStatusSchema } from "./signup.ts";
import { USER_AGENT_SUMMARY_KEY_PATTERN } from "./user-agent.ts";
import {
  referenceCodeSchema,
  revocationReasonCodeSchema,
  verificationBadgeStateSchema,
  verificationLevelSchema,
} from "./verification.ts";

const commentSchema = z
  .string()
  .trim()
  .min(1)
  .max(500)
  .regex(/^[^\p{Cc}]*$/u);

export const accountActionParamsSchema = z.strictObject({ id: z.uuid() });
export type AccountActionParams = z.infer<typeof accountActionParamsSchema>;

// ---------------------------------------------------------------------------------------------
// Replay (05 RG101 to RG103, CA58 to CA61; 15 RG29, RG30)
// ---------------------------------------------------------------------------------------------

/** 05 RG101: the cap of one replay, in pairs and in queue lines. */
export const REPLAY_BATCH_CAP = 200;
/** The largest selection a request may carry: beyond the cap, the surplus is refused (CA59). */
export const REPLAY_SELECTION_MAX = 500;

/** The reasons of a replay (0132 leads.replay_outbox_lines). */
export const REPLAY_REASONS = [
  "provider_recovered",
  "configuration_fixed",
  "data_corrected",
  "quota_restored",
  "transient_failure",
] as const;

export const replayRequestSchema = z.strictObject({
  items: z
    .array(
      z.strictObject({
        accountId: z.uuid(),
        destination: syncDestinationSchema,
      }),
    )
    .min(1)
    .max(REPLAY_SELECTION_MAX),
  reasonCode: z.enum(REPLAY_REASONS),
});
export type ReplayRequest = z.infer<typeof replayRequestSchema>;

/**
 * The outcome of one pair. requeued: its failed lines are back in the queue, same idempotency key
 * (RG102). Ignored: already_in_progress (CA61 "déjà en cours de traitement"), already_synced.
 * Refused: no_consent (RG103, CA60: not an error, a new consent produces the synchronisation),
 * normal_case (RG100), nothing_to_replay (no failed line), over_cap (CA59).
 */
export const REPLAY_OUTCOMES = [
  "requeued",
  "already_in_progress",
  "already_synced",
  "no_consent",
  "normal_case",
  "nothing_to_replay",
  "over_cap",
] as const;
export type ReplayOutcome = (typeof REPLAY_OUTCOMES)[number];

export const replayResponseSchema = z.strictObject({
  /** The journaled operation (leads.replay_requested); null when no line was submitted. */
  replayId: z.uuid().nullable(),
  /** RG101: the numbered report. */
  requested: z.number().int().nonnegative(),
  requeued: z.number().int().nonnegative(),
  ignored: z.number().int().nonnegative(),
  refused: z.number().int().nonnegative(),
  items: z.array(
    z.strictObject({
      accountId: z.uuid(),
      destination: syncDestinationSchema,
      outcome: z.enum(REPLAY_OUTCOMES),
      /** Queue lines put back for this pair. */
      lines: z.number().int().nonnegative(),
    }),
  ),
});
export type ReplayResponse = z.infer<typeof replayResponseSchema>;

// ---------------------------------------------------------------------------------------------
// Failures of the synchronisation by line (RUD-08, E21-Q02; 05 RG99 to RG101; 03 C(33))
// ---------------------------------------------------------------------------------------------
// POST /v1/bo/sync-failures/search, agent and admin: one line per pair (member account,
// destination) in failure, the rule of the accounts list (no live line, the last state `failed`),
// the oldest attempt first, 20 a page by default. Codes only: never the provider's message nor its
// contact id, never an address, never a registered name (S-7). The replay stays
// POST /v1/bo/leads/replays. A skipped pair is a normal case, counted apart (RG100), never a total of
// both destinations.

/** The causes a pair in failure can bear (the failures, the incidents of 05 RG160 and RG99). */
export const SYNC_FAILURE_CAUSES = [
  "configuration_missing",
  "address_refused",
  "quota_exceeded",
  "service_unavailable",
  "data_refused_by_check",
  "provider_response_invalid",
  "other_failure",
  "access_key_refused",
] as const;
export const syncFailureCauseSchema = z.enum(SYNC_FAILURE_CAUSES);
export type SyncFailureCause = z.infer<typeof syncFailureCauseSchema>;

/** The page size of the list (RG34): 20 by default, 50 at most. */
export const SYNC_FAILURES_PAGE_SIZE = 20;
export const SYNC_FAILURES_PAGE_MAX = 50;

export const syncFailuresSearchSchema = z.strictObject({
  destination: syncDestinationSchema.optional(),
  cause: syncFailureCauseSchema.optional(),
  /** The opaque cursor of the previous page (`nextCursor`). */
  cursor: z.string().min(1).max(200).optional(),
  limit: z
    .number()
    .int()
    .min(1)
    .max(SYNC_FAILURES_PAGE_MAX)
    .default(SYNC_FAILURES_PAGE_SIZE),
});
export type SyncFailuresSearch = z.infer<typeof syncFailuresSearchSchema>;

export const syncFailureRowSchema = z.strictObject({
  accountId: z.uuid(),
  role: z.enum(["advertiser", "creator"]),
  /** The trading name of a brand or the alias of a creator (03 C(44)); null without a profile. */
  publicName: z.string().nullable(),
  destination: syncDestinationSchema,
  cause: syncFailureCauseSchema,
  /** RUK-06a (05 RG160 point 4): the missing INFLUXX setting; null outside configuration_missing. */
  setting: syncSettingSchema.nullable(),
  /** The attempts of the last failed line of the queue (0101); null when none is kept. */
  attempts: z.number().int().nonnegative().nullable(),
  lastAttemptAt: z.iso.datetime().nullable(),
});
export type SyncFailureRow = z.infer<typeof syncFailureRowSchema>;

export const syncFailuresResponseSchema = z.strictObject({
  asOf: z.iso.datetime(),
  items: z.array(syncFailureRowSchema).max(SYNC_FAILURES_PAGE_MAX),
  /** Null at the last page: no total of the lines (RG34). */
  nextCursor: z.string().max(200).nullable(),
  /** Every pair, whatever the filters: the failures and the normal cases apart (RG100). */
  summary: z.strictObject({
    failed: z.strictObject({
      brevo: z.number().int().nonnegative(),
      apollo: z.number().int().nonnegative(),
    }),
    oldestAt: z.iso.datetime().nullable(),
    normalCases: z.strictObject({
      brevo: z.number().int().nonnegative(),
      apollo: z.number().int().nonnegative(),
    }),
  }),
});
export type SyncFailuresResponse = z.infer<typeof syncFailuresResponseSchema>;

// ---------------------------------------------------------------------------------------------
// Corrections (05 RG108; 15 RG44)
// ---------------------------------------------------------------------------------------------

export const CORRECTION_REASONS = [
  "member_request",
  "signup_error",
  "document_check",
  "data_quality",
] as const;

export const correctionRequestSchema = z
  .strictObject({
    reasonCode: z.enum(CORRECTION_REASONS),
    declaredStatus: declaredStatusSchema.optional(),
    countryCode: countryCodeSchema.optional(),
    preferredLanguage: uiLocaleSchema.optional(),
    comment: commentSchema.optional(),
  })
  .refine(
    (body) =>
      body.declaredStatus !== undefined ||
      body.countryCode !== undefined ||
      body.preferredLanguage !== undefined,
    { message: "nothing_to_correct" },
  );
export type CorrectionRequest = z.infer<typeof correctionRequestSchema>;

export const correctionResponseSchema = z.strictObject({
  /** False when every value was already the one asked: nothing written, nothing journaled. */
  changed: z.boolean(),
});
export type CorrectionResponse = z.infer<typeof correctionResponseSchema>;

// ---------------------------------------------------------------------------------------------
// Apollo settings (05 RG81, RG83, RG84)
// ---------------------------------------------------------------------------------------------
// The exported names never start with APOLLO_: the backoffice ships them to the browser, where T11
// (@influx/test-kit/artifacts) forbids every server variable prefix, APOLLO_ included.

export const PROSPECTING_SCOPES = [
  "annonceurs_seuls",
  "annonceurs_et_createurs_pro",
  "tous_les_inscrits",
] as const;
export const PROSPECTING_LEGAL_BASES = [
  "consentement_requis",
  "interet_legitime_avec_opposition",
] as const;

const legalBasisSchema = z.enum(PROSPECTING_LEGAL_BASES);

/**
 * One Apollo key and its value (0103). The legal basis by country is a list here, a JSON object in
 * the database ({"default", "by_country": {code: basis}}): a response never carries a record whose
 * keys the data chooses (21 J1-J N2); apps/api converts.
 */
export const apolloSettingSchema = z.discriminatedUnion("key", [
  z.strictObject({
    key: z.literal("apollo_scope"),
    value: z.enum(PROSPECTING_SCOPES),
  }),
  z.strictObject({
    key: z.literal("apollo_excluded_countries"),
    /** RG84: an EMPTY list is an abstention, never a send by default. */
    value: z.array(countryCodeSchema).max(300),
  }),
  z.strictObject({
    key: z.literal("apollo_legal_basis"),
    value: z.strictObject({
      default: legalBasisSchema,
      byCountry: z
        .array(
          z.strictObject({
            countryCode: countryCodeSchema,
            basis: legalBasisSchema,
          }),
        )
        .max(300)
        .refine(
          (entries) =>
            new Set(entries.map((entry) => entry.countryCode)).size ===
            entries.length,
          { message: "country_twice" },
        ),
    }),
  }),
]);
export type ApolloSetting = z.infer<typeof apolloSettingSchema>;

/** The reasons of a change of an Apollo key (0134 backoffice.change_apollo_setting). */
export const PROSPECTING_SETTING_REASONS = [
  "founder_decision",
  "legal_validation",
  "legal_restriction",
  "configuration_error",
] as const;

export const apolloSettingsResponseSchema = z.strictObject({
  settings: z.array(
    z.strictObject({
      setting: apolloSettingSchema,
      updatedAt: z.iso.datetime(),
      /** Null for a value loaded by a migration. */
      updatedBy: z.uuid().nullable(),
    }),
  ),
});
export type ApolloSettingsResponse = z.infer<
  typeof apolloSettingsResponseSchema
>;

// ---------------------------------------------------------------------------------------------
// Dual control (03 §1.3 PD1 to PD7; 15 RG9, RG31; 17b §3.13.c)
// ---------------------------------------------------------------------------------------------

/** 05 RG108, EC-J8-17: the role change, creator to advertiser only (0132, 0134). */
export const ROLE_CHANGE_REASONS = ["member_request", "signup_error"] as const;

const legalNameSchema = z
  .string()
  .trim()
  .min(2)
  .max(120)
  .regex(/^[^\p{Cc}]*$/u);

/** 15 RG75 step 6 (J8 commit 8): the execution of an instructed "mes données" request. */
export const DATA_REQUEST_EXECUTION_REASONS = ["request_instructed"] as const;

/**
 * The reasons of a change of a search setting or of a facet (0332 search.write_search_setting() and
 * write_facet_setting(): the same four, l3g/modele.md §7).
 */
export const SEARCH_SETTING_REASONS = [
  "critical_mass_reached",
  "founder_decision",
  "abuse_response",
  "configuration_error",
] as const;

/** The display order of a facet (RG11), as the CHECK of search.facet_settings holds it. */
export const SEARCH_FACET_ORDER_MIN = 1;
export const SEARCH_FACET_ORDER_MAX = 99;

/** The two types of request the minimal execution of J8 covers (21 §J8 point 6). */
export const EXECUTABLE_DATA_REQUEST_TYPES = ["access", "erasure"] as const;

/**
 * The actions a route may request: the role change, an Apollo key, again the 2V of an admin
 * invitation (J8 commit 7: requested by its creation; again here once an earlier request expired),
 * and the execution of a "mes données" request (J8 commit 8: an admin, from the account sheet).
 */
export const dualControlRequestSchema = z.discriminatedUnion("code", [
  z.strictObject({
    code: z.literal("identity.change_member_role"),
    accountId: z.uuid(),
    /** EC-J8-23: the name of the new brand, confirmed by the second pair of eyes. */
    legalName: legalNameSchema,
    reasonCode: z.enum(ROLE_CHANGE_REASONS),
    reasonNote: commentSchema.optional(),
  }),
  z.strictObject({
    code: z.literal("leads.change_apollo_setting"),
    setting: apolloSettingSchema,
    reasonCode: z.enum(PROSPECTING_SETTING_REASONS),
    reasonNote: commentSchema.optional(),
  }),
  z.strictObject({
    code: z.literal("identity.invite_admin"),
    invitationId: z.uuid(),
    reasonCode: z.enum(INTERNAL_INVITATION_REASONS),
    reasonNote: commentSchema.optional(),
  }),
  z.strictObject({
    code: z.literal("privacy.approve_data_request"),
    requestId: z.uuid(),
    /** Checked against the stored request by the database: the recap (PD1) depends on it. */
    requestType: z.enum(EXECUTABLE_DATA_REQUEST_TYPES),
    reasonCode: z.enum(DATA_REQUEST_EXECUTION_REASONS),
    reasonNote: commentSchema.optional(),
  }),
  /**
   * L3G commit 10 (0332, D84, D38 Q2): one key of search.search_settings, a value of the shape of its
   * schema (the CHECK of the table decides last). A peer admin confirms it; none, no request (409).
   */
  z.strictObject({
    code: z.literal("search.change_setting"),
    setting: searchSettingSchema,
    reasonCode: z.enum(SEARCH_SETTING_REASONS),
    reasonNote: commentSchema.optional(),
  }),
  /**
   * L3G commit 10 (0332): the opening and the display order of one facet. `reasonNote` is the note of
   * the version of the configuration the change opens (500 characters at most). An open facet belongs
   * to the base, and F12 stays closed while D78 holds (`facet_not_openable`).
   */
  z
    .strictObject({
      code: z.literal("search.change_facet"),
      facetCode: searchFacetCodeSchema,
      isOpen: z.boolean(),
      displayOrder: z
        .number()
        .int()
        .min(SEARCH_FACET_ORDER_MIN)
        .max(SEARCH_FACET_ORDER_MAX),
      reasonCode: z.enum(SEARCH_SETTING_REASONS),
      reasonNote: commentSchema.optional(),
    })
    .refine(
      (facet) =>
        !facet.isOpen ||
        (SEARCH_FACET_WAVES[facet.facetCode] === 1 &&
          !SUSPENDED_FACET_CODES.some((code) => code === facet.facetCode)),
      { message: "facet_not_openable", path: ["isOpen"] },
    ),
]);
export type DualControlRequestBody = z.infer<typeof dualControlRequestSchema>;

export const dualControlParamsSchema = z.strictObject({ id: z.uuid() });
export type DualControlParams = z.infer<typeof dualControlParamsSchema>;

/** The action of a request, as stored (every action of the closed list may be shown). */
export const dualControlActionSchema = z.discriminatedUnion("code", [
  z.strictObject({
    code: z.literal("identity.grant_role"),
    accountId: z.uuid(),
    role: z.enum(["advertiser", "creator", "agent", "admin"]),
  }),
  z.strictObject({
    code: z.literal("identity.change_member_role"),
    accountId: z.uuid(),
    role: z.literal("advertiser"),
    legalName: z.string(),
  }),
  z.strictObject({
    code: z.literal("identity.invite_admin"),
    invitationId: z.uuid(),
  }),
  z.strictObject({
    code: z.literal("leads.change_apollo_setting"),
    setting: apolloSettingSchema,
  }),
  z.strictObject({
    code: z.literal("privacy.approve_data_request"),
    requestId: z.uuid(),
    requestType: z.enum(EXECUTABLE_DATA_REQUEST_TYPES),
  }),
  /** L3G commit 10 (0332): the payload {key, value} as stored, read as a setting. */
  z.strictObject({
    code: z.literal("search.change_setting"),
    setting: searchSettingSchema,
  }),
  /** L3G commit 10 (0332): the payload {facet_code, is_open, display_order} as stored. */
  z.strictObject({
    code: z.literal("search.change_facet"),
    facetCode: searchFacetCodeSchema,
    isOpen: z.boolean(),
    displayOrder: z.number().int(),
  }),
  /**
   * L2F commit 13 (0231): the withdrawal of a badge, asked by an agent or an administrator through
   * `POST /v1/bo/accounts/:id/badges/:badgeId/revocation`, never through the request above: the
   * database refuses it there. The stored charge is exactly the account, the badge and the reason.
   */
  z.strictObject({
    code: z.literal("verification.revoke_badge"),
    accountId: z.uuid(),
    badgeId: z.uuid(),
    reasonCode: revocationReasonCodeSchema,
  }),
]);

export const DUAL_CONTROL_STATES = [
  "pending",
  "confirmed",
  "degraded",
  "cancelled",
  "expired",
] as const;
export const DUAL_CONTROL_MODES = ["peer", "degraded_single_operator"] as const;

/**
 * PD1 (J8S-2): what the action reaches, never an identifier alone. A member account by its role,
 * country, sign-up instant and, for an advertiser, its legal name (17b §3.13.c), never its
 * address: the address is on the record, whose opening is journaled (05 RG40). An internal account
 * by its first name. An admin invitation by the address it was sent to and the role it proposes
 * (team data, EC-J8-62).
 */
export const dualControlTargetSchema = z.discriminatedUnion("kind", [
  z.strictObject({
    kind: z.literal("member_account"),
    accountId: z.uuid(),
    role: z.enum(["advertiser", "creator"]),
    countryCode: countryCodeSchema,
    createdAt: z.iso.datetime(),
    companyName: z.string().nullable(),
  }),
  z.strictObject({
    kind: z.literal("internal_account"),
    accountId: z.uuid(),
    firstName: z.string().nullable(),
  }),
  z.strictObject({
    kind: z.literal("internal_invitation"),
    email: z.string(),
    role: z.enum(["agent", "admin"]),
    createdAt: z.iso.datetime(),
  }),
  /**
   * L2F commit 13 (modele §3 `read_badge_revocation`): the badge a withdrawal reaches, by its level,
   * its network (a code, never an identifier of an account), its state, the message the member will
   * receive and the audience badges a withdrawn « Compte vérifié » carries along. Never a figure.
   */
  z.strictObject({
    kind: z.literal("badge"),
    accountId: z.uuid(),
    badgeId: z.uuid(),
    level: verificationLevelSchema,
    networkCode: referenceCodeSchema.nullable(),
    badgeState: verificationBadgeStateSchema,
    memberMessage: z.string().nullable(),
    /** The audience badges of the same line that leave with a « Compte vérifié » (0 otherwise). */
    cascadeCount: z.number().int().nonnegative(),
    memberRole: z.enum(["advertiser", "creator"]),
    countryCode: countryCodeSchema,
    companyName: z.string().nullable(),
  }),
]);
export type DualControlTarget = z.infer<typeof dualControlTargetSchema>;

export const dualControlViewSchema = z.strictObject({
  id: z.uuid(),
  action: dualControlActionSchema,
  /** PD1 (J8S-2): null for a setting, or a target no longer readable (said, never guessed). */
  target: dualControlTargetSchema.nullable(),
  /** PD1: scope, consequences (codes), reversibility, said before the first gesture. */
  recap: z.strictObject({
    scope: z.strictObject({
      kind: z.enum([
        "account",
        "internal_invitation",
        "setting",
        "data_request",
        "badge",
      ]),
      count: z.number().int().positive(),
    }),
    consequences: z.array(z.string()),
    reversible: z.boolean(),
  }),
  reasonCode: z.string(),
  reasonNote: z.string().nullable(),
  requestedBy: z.uuid(),
  requestedAt: z.iso.datetime(),
  expiresAt: z.iso.datetime(),
  state: z.enum(DUAL_CONTROL_STATES),
  confirmation: z
    .strictObject({
      mode: z.enum(DUAL_CONTROL_MODES),
      by: z.uuid(),
      at: z.iso.datetime(),
    })
    .nullable(),
  executed: z.boolean(),
  /** PD7: what THIS admin may do now (17b §3.13.c, two screens). */
  next: z.discriminatedUnion("kind", [
    z.strictObject({ kind: z.literal("confirm_as_peer") }),
    z.strictObject({
      kind: z.literal("confirm_degraded"),
      confirmableAt: z.iso.datetime(),
      secondsLeft: z.number().int().nonnegative(),
    }),
    z.strictObject({ kind: z.literal("await_peer") }),
    z.strictObject({ kind: z.literal("none") }),
  ]),
});
export type DualControlViewBody = z.infer<typeof dualControlViewSchema>;

/** 03 PD4, 0130: the written justification of a confirmation made alone. */
export const DEGRADED_JUSTIFICATION_MIN = 20;
export const DEGRADED_JUSTIFICATION_MAX = 1_000;

/** GET /v1/bo/dual-control: the pending requests, newest first, at most this many. */
export const DUAL_CONTROL_LIST_CAP = 50;

export const dualControlListResponseSchema = z.strictObject({
  requests: z.array(dualControlViewSchema).max(DUAL_CONTROL_LIST_CAP),
});
export type DualControlListResponse = z.infer<
  typeof dualControlListResponseSchema
>;

export const dualControlConfirmSchema = z.strictObject({
  /** Required in the degraded mode only (PD2 to PD5); the database decides which mode applies. */
  degradedJustification: z
    .string()
    .trim()
    .min(DEGRADED_JUSTIFICATION_MIN)
    .max(DEGRADED_JUSTIFICATION_MAX)
    .regex(/^[^\p{Cc}]*$/u)
    .nullable()
    .default(null),
});
export type DualControlConfirm = z.infer<typeof dualControlConfirmSchema>;

export const dualControlConfirmResponseSchema = z.strictObject({
  mode: z.enum(DUAL_CONTROL_MODES),
  /** leads.change_apollo_setting: the accounts re-evaluated (RG81); null for the other actions. */
  reevaluated: z.number().int().nonnegative().nullable(),
});
export type DualControlConfirmResponse = z.infer<
  typeof dualControlConfirmResponseSchema
>;

export const dualControlCancelResponseSchema = z.strictObject({
  cancelled: z.literal(true),
});

/** PD6 (J8S-1): the ISO weeks the weekly review shows by default, and at most (dual-control.ts). */
export const DEGRADED_REVIEW_WEEKS_DEFAULT = 4;
export const DEGRADED_REVIEW_WEEKS_MAX = 53;

/** GET /v1/bo/dual-control/degraded (admin): `weeks` ISO weeks, the current one included. */
export const degradedReviewQuerySchema = z.strictObject({
  weeks: z.coerce
    .number()
    .int()
    .min(1)
    .max(DEGRADED_REVIEW_WEEKS_MAX)
    .default(DEGRADED_REVIEW_WEEKS_DEFAULT),
});
export type DegradedReviewQuery = z.infer<typeof degradedReviewQuerySchema>;

/**
 * PD6 (03 §1.3; 15 RG9, AL37): the confirmations made alone, week by week, the most recent first;
 * a week without any is absent. A team discipline, not a technical control: read, it shows who
 * confirmed what alone, when, and whether it ran.
 */
export const degradedReviewResponseSchema = z.strictObject({
  weeks: z.number().int().min(1).max(DEGRADED_REVIEW_WEEKS_MAX),
  evaluatedAt: z.iso.datetime(),
  review: z
    .array(
      z.strictObject({
        /** ISO week, UTC: `2026-W42`. */
        week: z.string().regex(/^\d{4}-W\d{2}$/),
        confirmations: z.array(
          z.strictObject({
            id: z.uuid(),
            actionCode: z.string(),
            reasonCode: z.string(),
            requestedBy: z.uuid(),
            requestedAt: z.iso.datetime(),
            confirmedAt: z.iso.datetime(),
            executed: z.boolean(),
          }),
        ),
      }),
    )
    .max(DEGRADED_REVIEW_WEEKS_MAX),
});
export type DegradedReviewResponse = z.infer<
  typeof degradedReviewResponseSchema
>;

// ---------------------------------------------------------------------------------------------
// Brevo suppression (05 RG93, CA55)
// ---------------------------------------------------------------------------------------------

export const SUPPRESSION_LIFT_REASONS = [
  "member_request",
  "complaint_misattributed",
  "provider_error",
] as const;

export const suppressionLiftRequestSchema = z.strictObject({
  reasonCode: z.enum(SUPPRESSION_LIFT_REASONS),
  comment: commentSchema.optional(),
});
export type SuppressionLiftRequest = z.infer<
  typeof suppressionLiftRequestSchema
>;

export const suppressionLiftResponseSchema = z.strictObject({
  /**
   * EC-J8-27: true when a consent given after the unsubscription is sent again to Brevo; false
   * when the contact waits for the member's next consent (the lift never resubscribes alone).
   */
  resyncQueued: z.boolean(),
});
export type SuppressionLiftResponse = z.infer<
  typeof suppressionLiftResponseSchema
>;

// ---------------------------------------------------------------------------------------------
// Alerts (05 RG104, CA62; 15 §F RG63 to RG66)
// ---------------------------------------------------------------------------------------------

/** The alerts of RG104 evaluated at J8 (0130 catalogue): all state alerts, derived at each read. */
export const ALERT_CODES = [
  // queue 8 (15 §F A1 to A3; 0421, l4c/modele.md §5)
  "AL1",
  "AL2",
  "AL3",
  // an agent who read many threads (12 RG61, 0438) and the cross-check of the logged reads (03 §5.3 X3, 0438)
  "AL13",
  "AL21",
  "AL22",
  "AL23",
  "AL24",
  "AL25",
  "AL26",
  "AL27",
  "AL65",
  "AL74",
] as const;

/** Why the alert is up, a code for the screen to word (RG66: never the colour alone). */
export const ALERT_CAUSES = [
  // AL24
  "failures_past_delay",
  // AL25
  "access_key_refused",
  "quota_exceeded",
  "destination_down",
  "configuration_missing",
  // AL26
  "queue_late",
  // AL27
  "unsubscribe_gap",
  "reconciliation_failed",
  // AL21 (I-9, 10 RG68): the volume of the creator search of one account, the window in the code
  "distinct_profiles_served",
  "rate_cap_share_hour",
  "rate_cap_share_day",
  "rate_limited",
  // AL21 (0326, l3f/modele §7): the openings of a profile at 80 % of their cap, CA45, CA46
  "open_cap_share_day",
  "refinement",
  "aspiration",
  // AL65 (0331, l3g/modele.md §6, 10 RG2, CA60): the critical mass of the search, proposed never applied
  "thresholds_reached",
  "below_while_open",
  "counters_stale",
  // AL22 (0331): too many searches of the brand view blocked by k
  "k_blocked_share",
  // AL23 (15 §F; 0330): requests of queue 9 left open past their deadline
  "selection_past_deadline",
  // AL1 to AL3 (15 §F; 0421): queue 8, never claimed, escalated, a claim expired without release nor decision
  "introduction_never_claimed",
  "introduction_escalated",
  "introduction_claim_orphaned",
  // AL13 (12 RG61, 0438): an agent over the threshold of distinct conversations read within the window
  "read_volume_high",
  // AL74 (03 §5.3 X3, 0438): the last cross-check of the logged reads is not ok, by what it found
  "read_crosscheck_gap",
  "read_crosscheck_direct",
  "read_crosscheck_reset",
  "read_crosscheck_unavailable",
] as const;

export const alertSchema = z.strictObject({
  code: z.enum(ALERT_CODES),
  cause: z.enum(ALERT_CAUSES),
  /** The destination concerned; null for AL27 (Brevo reconciliation, said by its code). */
  destination: syncDestinationSchema.nullable(),
  /** AL25 configuration_missing only (RG160): the setting at fault, by name, never its value. */
  setting: syncSettingSchema.nullable(),
  /**
   * AL21 only (I-9): the account whose search volume is abnormal, an identifier and nothing of
   * what it searched nor of the creators served; AL13 too: the agent who read, an identifier and nothing of
   * what he read; absent from every other alert.
   */
  accountId: z.uuid().optional(),
  /**
   * AL21 only, with `accountId` (RUD-01, E04-Q10; 03 C(44)): the trading name of the brand
   * (`advertiser_profiles.legal_name`), null without a profile; never the registered name nor a
   * contact (S-7). Served with the alert, which the admins alone receive, without reading a record.
   */
  brandName: z.string().nullable().optional(),
  /**
   * CA62 "le nombre de lignes en attente": AL25 the lines waiting for the destination, AL24 the
   * failures past the delay, AL26 the lines late, AL27 the gap of the last reconciliation, AL21 the
   * distinct creators served or opened, the searches of the window, the openings of the day, the
   * refusals, the searches of a refinement series or the creators opened without a shortlist.
   */
  count: z.number().int().nonnegative(),
  /** The oldest fact behind the alert (first failure waiting, oldest late line, run end). */
  since: z.iso.datetime().nullable(),
});
export type Alert = z.infer<typeof alertSchema>;

/** B-7 (05 RG145): how many days back the admins see the "new browser" sign-ins. */
export const NEW_BROWSER_ALERT_DAYS = 7;

/**
 * B-7 (05 RG141, RG144, RG145; 17b §3.14.e): a backoffice sign-in from a browser not used on the
 * account in the last 30 days. An event, not a state: listed for NEW_BROWSER_ALERT_DAYS days. The
 * browser is a summary key ("firefox.windows"), worded by the screen; never a country (EC-43).
 */
export const newBrowserSignInSchema = z.strictObject({
  accountId: z.uuid(),
  firstName: z.string().nullable(),
  signedInAt: z.iso.datetime(),
  browser: z.string().regex(USER_AGENT_SUMMARY_KEY_PATTERN),
});
export type NewBrowserSignIn = z.infer<typeof newBrowserSignInSchema>;

/** J8S-4 (15 RG101): how many days back the admins see an `admin` role granted (0142: 1 to 30). */
export const ADMIN_ROLE_GRANT_ALERT_DAYS = 7;

/**
 * J8S-4 (15 RG101; 17b §3.14.e): the `admin` role granted to an account, by whom (the author of
 * the invitation, else the confirming admin), when. An event, listed ADMIN_ROLE_GRANT_ALERT_DAYS
 * days; the e-mail to the admins comes at Lot 5. First names only, never an address.
 */
export const adminRoleGrantSchema = z.strictObject({
  accountId: z.uuid(),
  firstName: z.string().nullable(),
  grantedBy: z.uuid().nullable(),
  grantedByFirstName: z.string().nullable(),
  grantedAt: z.iso.datetime(),
});
export type AdminRoleGrant = z.infer<typeof adminRoleGrantSchema>;

export const alertsResponseSchema = z.strictObject({
  evaluatedAt: z.iso.datetime(),
  alerts: z.array(alertSchema),
  /** Admins only (RG145); always empty for an agent. 50 at most, newest first. */
  newBrowserSignIns: z.array(newBrowserSignInSchema).max(50),
  /** Admins only (J8S-4, RG101); always empty for an agent. 50 at most, newest first. */
  adminRoleGrants: z.array(adminRoleGrantSchema).max(50),
});
export type AlertsResponse = z.infer<typeof alertsResponseSchema>;
