// Error envelope shared by apps/api and the fronts (docs/mvp/02-architecture-3-espaces.md §9.2).
// The front translates `code` into a translation key; `message` is technical English and is
// never displayed as is.
import { z } from "./zod.ts";

/** Closed union of the API error codes, in snake_case. Adding a code is a contract change. */
export const ERROR_CODES = [
  "validation_failed",
  "unauthenticated",
  "forbidden",
  "not_found",
  // No version of the public document is in force, in the language asked nor in English (21 EC-62).
  "terms_not_published",
  "conflict",
  "payload_too_large",
  "rate_limited",
  "internal_error",
  "service_unavailable",
  // A public document could not be served safely (21 EC-62 (D)): retry later, never a 500.
  "terms_unavailable",
  // The terms of service in force are not accepted yet: the re-acceptance screen first (05 RG28).
  "terms_acceptance_required",
  // A sensitive action without a fresh code for it on this session (05 RG57; J7 decision 4): the
  // "code frais" step first (POST /v1/me/reauthenticate/request-code).
  "reauthentication_required",
  // The codes of an address change could not be sent, or GoTrue could not take the new address:
  // nothing changed, try again (05 RG58; J7 decision 5). Never a silent skip.
  "email_change_unavailable",
  // The export of a "mes données" request is no longer downloadable: expired, purged or downloaded
  // three times (runbook demandes-rgpd §4; J8 commit 8). A new request gives a new export.
  "export_unavailable",
  // The daily quota of uploads of the account is spent (03 P10.7, 18 T9.8; jalons/l2b/stockage.md
  // §6): Retry-After until the next UTC midnight.
  "upload_quota_exceeded",
  // The bytes of an image are refused (18 T9.4; stockage.md §1): the reason in `details`
  // (path `logo`, issue of BRAND_LOGO_REJECTIONS), never a value of the file.
  "image_rejected",
  // Social APIs OAuth & connection errors (03 RG-SA02, RG-SA06, RG-SA08, RG-SA09, CL-6; SAA-05):
  // An external social account is already connected to another active INFLUXX creator account.
  "external_account_already_linked",
  // Reconnecting an existing line returned a different external account identifier.
  "external_account_mismatch",
  // OAuth anti-CSRF state or __Host-influx-social-oauth cookie nonce is invalid, expired or consumed.
  "oauth_state_mismatch",
  // The external account type is ineligible for official API connection (e.g. Studio delegated role).
  "account_type_ineligible",
  // The social provider is currently disabled by kill-switch (is_enabled or SOCIAL_*_MODE).
  "social_provider_disabled",
  // A field of an agreement recap holds an amount (12 RG157, CA88; l4j/modele.md §7): nothing written, the field
  // on its path with the key of the sentence « La rémunération se voit en privé avec INFLUXX. »
  "amount_forbidden",
  // A field of an agreement recap holds a contact detail (12 RG42, RG157; EC-L4J-A-4): nothing written, the field
  // on its path, never the detail.
  "contact_forbidden",
] as const;

export const errorCodeSchema = z.enum(ERROR_CODES);

export type ErrorCode = z.infer<typeof errorCodeSchema>;

/**
 * One invalid input field of a `validation_failed` error: where, and which rule failed.
 * Never the received value (it may be personal data).
 */
export const validationIssueSchema = z.object({
  path: z.string(),
  issue: z.string(),
});

export type ValidationIssue = z.infer<typeof validationIssueSchema>;

export const errorEnvelopeSchema = z.object({
  error: z.object({
    code: errorCodeSchema,
    message: z.string(),
    details: z.array(validationIssueSchema).optional(),
    requestId: z.string(),
  }),
});

export type ErrorEnvelope = z.infer<typeof errorEnvelopeSchema>;
