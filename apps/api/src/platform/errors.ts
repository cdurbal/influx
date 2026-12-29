// Error code → HTTP status → envelope (docs/mvp/02-architecture-3-espaces.md §9.2, T13).
// A 5xx response never carries a detail: no stack, no SQL, no host name, no version.
import {
  errorEnvelopeSchema,
  type ErrorCode,
  type ErrorEnvelope,
  type ValidationIssue,
} from "@influx/contracts/errors";
import { sqlMessageOf, sqlStateOf } from "../db/sql-state.ts";

export const HTTP_STATUS_BY_CODE: Readonly<Record<ErrorCode, number>> = {
  validation_failed: 400,
  unauthenticated: 401,
  forbidden: 403,
  not_found: 404,
  terms_not_published: 404,
  conflict: 409,
  payload_too_large: 413,
  rate_limited: 429,
  internal_error: 500,
  service_unavailable: 503,
  terms_unavailable: 503,
  terms_acceptance_required: 403,
  reauthentication_required: 403,
  email_change_unavailable: 503,
  export_unavailable: 410,
  upload_quota_exceeded: 429,
  image_rejected: 422,
  external_account_already_linked: 409,
  external_account_mismatch: 409,
  oauth_state_mismatch: 400,
  account_type_ineligible: 422,
  social_provider_disabled: 503,
  amount_forbidden: 422,
  contact_forbidden: 422,
};

/** Technical English, never displayed as is: the front translates the code (02 §9.2). */
const DEFAULT_MESSAGES: Readonly<Record<ErrorCode, string>> = {
  validation_failed: "Validation failed",
  unauthenticated: "Authentication required",
  forbidden: "Forbidden",
  not_found: "Not found",
  terms_not_published: "No version of this document is published",
  conflict: "Conflict",
  payload_too_large: "Payload too large",
  rate_limited: "Too many requests",
  internal_error: "Internal error",
  service_unavailable: "Service unavailable",
  terms_unavailable: "This document cannot be served right now",
  terms_acceptance_required:
    "The terms of service in force must be accepted first",
  reauthentication_required:
    "A fresh code is required for this action on this session",
  email_change_unavailable: "The address cannot be changed right now",
  export_unavailable: "This export can no longer be downloaded",
  upload_quota_exceeded: "The daily upload quota is reached",
  image_rejected: "The image is refused",
  external_account_already_linked:
    "This external social account is already linked to another account",
  external_account_mismatch:
    "The external social account does not match this network line",
  oauth_state_mismatch:
    "The OAuth authorization state is invalid, expired, or mismatched",
  account_type_ineligible:
    "This external account type is not eligible for official API connection",
  social_provider_disabled: "This social provider is currently disabled",
  amount_forbidden: "A field holds an amount",
  contact_forbidden: "A field holds a contact detail",
};

/** An error that the API answers on purpose, with a code of the closed union. */
export class ApiError extends Error {
  readonly code: ErrorCode;
  readonly details: readonly ValidationIssue[] | undefined;

  constructor(code: ErrorCode, details?: readonly ValidationIssue[]) {
    super(DEFAULT_MESSAGES[code]);
    this.name = "ApiError";
    this.code = code;
    this.details = details;
  }
}

/**
 * An ApiError answered with a Retry-After header: a 503 the client may try again (21 EC-62 (D)), or
 * a refusal that names the delay left (L2E 12, 08 RG60: a request again less than 24 hours after a
 * refusal). The seconds travel in the header only, never in the body.
 */
export class RetryLaterError extends ApiError {
  readonly retryAfterSeconds: number;

  constructor(
    code: ErrorCode,
    retryAfterSeconds: number,
    details?: readonly ValidationIssue[],
  ) {
    super(code, details);
    this.name = "RetryLaterError";
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

/** Returned by the zod validator compiler; Fastify then routes it to the error handler. */
export class RequestValidationError extends Error {
  readonly issues: readonly ValidationIssue[];
  readonly statusCode = 400;

  constructor(issues: readonly ValidationIssue[]) {
    super(DEFAULT_MESSAGES.validation_failed);
    this.name = "RequestValidationError";
    this.issues = issues;
  }
}

/**
 * A response body that went through no response schema: a string, a buffer or a stream sent by a
 * handler (02 §4 rule 1, 18 TM11.4 c). Answered as a 500 envelope, like an undeclared status.
 */
export class UnserializedResponseError extends Error {
  constructor() {
    super("A response body bypassed the response schemas");
    this.name = "UnserializedResponseError";
  }
}

export type ClassifiedError = {
  code: ErrorCode;
  details?: readonly ValidationIssue[];
  /** Set when the classification itself asks the client to come back (a lock timeout, D85 (1)). */
  retryAfterSeconds?: number;
};

/** The message PostgreSQL gives to a statement cancelled by `lock_timeout` (SQLSTATE 55P03). */
const LOCK_TIMEOUT_MESSAGE = "canceling statement due to lock timeout";

/** Seconds a client is asked to wait after a lock timeout (0327: the lock of an account, 1 s at most). */
const LOCK_TIMEOUT_RETRY_AFTER_SECONDS = 1;

function statusCodeOf(error: unknown): number | undefined {
  if (
    typeof error === "object" &&
    error !== null &&
    "statusCode" in error &&
    typeof error.statusCode === "number"
  ) {
    return error.statusCode;
  }
  return undefined;
}

/** Maps any thrown value to a code of the closed union. Unknown errors are internal errors. */
export function classifyError(error: unknown): ClassifiedError {
  if (error instanceof ApiError) {
    return error.details === undefined
      ? { code: error.code }
      : { code: error.code, details: error.details };
  }
  if (error instanceof RequestValidationError) {
    return { code: "validation_failed", details: error.issues };
  }
  // D85 (1), 0327: a door that waited more than its `lock_timeout` behind another call of the same
  // account is asked to come back, never a fault. Only the engine's own message: the 55P03 of a queue
  // without a live claim (0330) and of any other cause keep their own path.
  if (
    sqlStateOf(error) === "55P03" &&
    sqlMessageOf(error) === LOCK_TIMEOUT_MESSAGE
  ) {
    return {
      code: "rate_limited",
      retryAfterSeconds: LOCK_TIMEOUT_RETRY_AFTER_SECONDS,
    };
  }
  // Errors raised by Fastify itself before the handler (body parsing, body size, media type).
  const statusCode = statusCodeOf(error);
  if (statusCode === 413) {
    return { code: "payload_too_large" };
  }
  if (statusCode === 404) {
    return { code: "not_found" };
  }
  if (statusCode === 429) {
    return { code: "rate_limited" };
  }
  if (statusCode !== undefined && statusCode >= 400 && statusCode < 500) {
    return { code: "validation_failed" };
  }
  return { code: "internal_error" };
}

export function errorEnvelope(
  classified: ClassifiedError,
  requestId: string,
): ErrorEnvelope {
  // Parsing through the contract strips anything that is not declared.
  return errorEnvelopeSchema.parse({
    error: {
      code: classified.code,
      message: DEFAULT_MESSAGES[classified.code],
      details:
        classified.details === undefined ? undefined : [...classified.details],
      requestId,
    },
  });
}
