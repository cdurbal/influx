// Closed taxonomy and classification of third-party social provider errors
// (docs/social-apis/02-architecture-socle-et-connecteurs.md §2.3, §4.2; D60).
// Never embeds raw third-party response bodies, URLs, tokens or handles in messages or fields.
import type { SocialNetworkCode } from "@influx/contracts/social";

/** Closed set of normalized error codes emitted by social connectors (02 §2.3). */
export const PROVIDER_ERROR_CODES = [
  "oauth_access_denied",
  "oauth_invalid_grant",
  "token_revoked",
  "insufficient_scope",
  "account_not_found",
  "account_suspended",
  "account_type_ineligible",
  "quota_exceeded",
  "rate_limited",
  "provider_unavailable",
  "timeout",
  "invalid_payload",
] as const;

export type ProviderErrorCode = (typeof PROVIDER_ERROR_CODES)[number];

/** Closed set of operational dispositions for OAuth and worker orchestration (02 §2.3, RG-SA23). */
export const PROVIDER_ERROR_CLASSES = [
  "retryable",
  "quota",
  "reauth",
  "unavailable",
  "terminal",
] as const;

export type ProviderErrorClass = (typeof PROVIDER_ERROR_CLASSES)[number];

const PROVIDER_ERROR_CODE_SET: ReadonlySet<string> = new Set(
  PROVIDER_ERROR_CODES,
);

const SAFE_REASON_CODE_PATTERN = /^[a-z0-9_]{1,80}$/;

export const PROVIDER_ERROR_CLASS_BY_CODE: Readonly<
  Record<ProviderErrorCode, ProviderErrorClass>
> = {
  oauth_access_denied: "terminal",
  oauth_invalid_grant: "reauth",
  token_revoked: "reauth",
  insufficient_scope: "terminal",
  account_not_found: "unavailable",
  account_suspended: "unavailable",
  account_type_ineligible: "terminal",
  quota_exceeded: "quota",
  rate_limited: "quota",
  provider_unavailable: "retryable",
  timeout: "retryable",
  invalid_payload: "terminal",
};

const DEFAULT_PROVIDER_ERROR_MESSAGES: Readonly<
  Record<ProviderErrorCode, string>
> = {
  oauth_access_denied: "OAuth authorization was denied by the user",
  oauth_invalid_grant: "OAuth authorization grant or refresh token is invalid",
  token_revoked: "OAuth token was revoked",
  insufficient_scope:
    "Granted OAuth scopes are insufficient for this operation",
  account_not_found: "External social account was not found",
  account_suspended: "External social account is suspended or disabled",
  account_type_ineligible: "External social account type is ineligible",
  quota_exceeded: "Provider API quota exceeded",
  rate_limited: "Provider API rate limit exceeded",
  provider_unavailable: "Social provider is temporarily unavailable",
  timeout: "Social provider request timed out",
  invalid_payload: "Social provider returned an invalid payload",
};

export type ProviderErrorOptions = {
  readonly networkCode?: SocialNetworkCode | null;
  readonly httpStatus?: number | null;
  readonly retryAfterSeconds?: number | null;
  readonly reasonCode?: string | null;
};

export type ProviderErrorLogContext = {
  readonly code: ProviderErrorCode;
  readonly errorClass: ProviderErrorClass;
  readonly networkCode: SocialNetworkCode | null;
  readonly httpStatus: number | null;
  readonly retryAfterSeconds: number | null;
  readonly reasonCode: string | null;
};

function sanitizeHttpStatus(value: number | null | undefined): number | null {
  if (
    typeof value === "number" &&
    Number.isInteger(value) &&
    value >= 100 &&
    value <= 599
  ) {
    return value;
  }
  return null;
}

function sanitizeRetryAfterSeconds(
  value: number | null | undefined,
): number | null {
  if (typeof value === "number" && Number.isFinite(value) && value >= 0) {
    return Math.ceil(value);
  }
  return null;
}

function sanitizeReasonCode(value: string | null | undefined): string | null {
  if (typeof value === "string" && SAFE_REASON_CODE_PATTERN.test(value)) {
    return value;
  }
  return null;
}

export function isProviderErrorCode(
  value: unknown,
): value is ProviderErrorCode {
  return typeof value === "string" && PROVIDER_ERROR_CODE_SET.has(value);
}

/**
 * Normalized third-party social provider error (02 §2.3).
 * Technical English message is fixed per code so no third-party body or URL can leak.
 */
export class ProviderError extends Error {
  readonly code: ProviderErrorCode;
  readonly errorClass: ProviderErrorClass;
  readonly networkCode: SocialNetworkCode | null;
  readonly httpStatus: number | null;
  readonly retryAfterSeconds: number | null;
  readonly reasonCode: string | null;

  constructor(code: ProviderErrorCode, options: ProviderErrorOptions = {}) {
    super(DEFAULT_PROVIDER_ERROR_MESSAGES[code]);
    this.name = "ProviderError";
    this.code = code;
    this.errorClass = PROVIDER_ERROR_CLASS_BY_CODE[code];
    this.networkCode = options.networkCode ?? null;
    this.httpStatus = sanitizeHttpStatus(options.httpStatus);
    this.retryAfterSeconds = sanitizeRetryAfterSeconds(
      options.retryAfterSeconds,
    );
    this.reasonCode = sanitizeReasonCode(options.reasonCode);
  }

  toLogContext(): ProviderErrorLogContext {
    return {
      code: this.code,
      errorClass: this.errorClass,
      networkCode: this.networkCode,
      httpStatus: this.httpStatus,
      retryAfterSeconds: this.retryAfterSeconds,
      reasonCode: this.reasonCode,
    };
  }
}

function isTimeoutError(error: unknown): boolean {
  return (
    error instanceof Error &&
    (error.name === "TimeoutError" || error.name === "AbortError")
  );
}

/** Maps any provider error or thrown transport signal into the closed 5-class disposition. */
export function classifyProviderError(error: unknown): ProviderErrorClass {
  if (error instanceof ProviderError) {
    return PROVIDER_ERROR_CLASS_BY_CODE[error.code];
  }
  if (isProviderErrorCode(error)) {
    return PROVIDER_ERROR_CLASS_BY_CODE[error];
  }
  if (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    isProviderErrorCode(error.code)
  ) {
    return PROVIDER_ERROR_CLASS_BY_CODE[error.code];
  }
  if (isTimeoutError(error)) {
    return "retryable";
  }
  return "terminal";
}
