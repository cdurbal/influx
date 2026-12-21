// Bounded outbound HTTP helper for social API connectors
// (docs/social-apis/02-architecture-socle-et-connecteurs.md §4.2, sab-fiche.md invariant 6):
// - Enforces strict origin allow-list before calling fetch (anti-SSRF; no credentials in URL).
// - Disables redirects (`redirect: "error"` plus explicit 3xx/redirected guard).
// - Bounds request and body streaming duration to 10 s (`PROVIDER_CALL_TIMEOUT_MS`).
// - Bounds response body size to 1 MiB (`MAX_PROVIDER_RESPONSE_BYTES`) via Content-Length and stream reader.
// - Never exposes third-party URLs or raw bodies in returned ProviderError instances.
import type { SocialNetworkCode } from "@influx/contracts/social";
import type { ProviderResult } from "./contracts.ts";
import { ProviderError } from "./errors.ts";

/** Maximum outbound HTTP call and body-read duration in milliseconds (02 §4.2). */
export const PROVIDER_CALL_TIMEOUT_MS = 10_000;

/** Maximum response payload read from a social provider in bytes (1 MiB, 02 §4.2). */
export const MAX_PROVIDER_RESPONSE_BYTES = 1_048_576;

const DEFAULT_USER_AGENT = "influx-api";
const CONTENT_LENGTH_PATTERN = /^\d+$/;
const RETRY_AFTER_SECONDS_PATTERN = /^[0-9]{1,6}$/;
const MAX_RETRY_AFTER_SECONDS = 86_400;

export type BoundedFetchOptions = {
  readonly method?: "GET" | "POST" | "PUT" | "DELETE";
  readonly headers?: Readonly<Record<string, string>>;
  readonly body?: string | Uint8Array;
  readonly allowedOrigins: ReadonlySet<string> | readonly string[];
  readonly timeoutMs?: number;
  readonly maxBytes?: number;
  readonly signal?: AbortSignal;
  readonly fetch?: typeof fetch;
  readonly networkCode?: SocialNetworkCode;
};

export type BoundedHttpResponse = {
  readonly status: number;
  readonly ok: boolean;
  readonly headers: Headers;
  readonly bodyBytes: Uint8Array;
  readonly text: string;
  parseJson(): ProviderResult<unknown>;
};

function normalizeAllowedOrigins(
  origins: ReadonlySet<string> | readonly string[],
): Set<string> {
  const allowed = new Set<string>();
  for (const raw of origins) {
    try {
      const parsed = new URL(raw);
      if (
        (parsed.protocol === "http:" || parsed.protocol === "https:") &&
        parsed.username === "" &&
        parsed.password === "" &&
        parsed.origin === raw
      ) {
        allowed.add(parsed.origin);
      }
    } catch {
      // Ignore malformed origin entries: fail closed by never adding them.
    }
  }
  return allowed;
}

function parseValidatedTargetUrl(
  input: string | URL,
  allowedOrigins: ReadonlySet<string>,
): URL | null {
  let url: URL;
  try {
    url = input instanceof URL ? new URL(input.toString()) : new URL(input);
  } catch {
    return null;
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    return null;
  }
  if (url.username !== "" || url.password !== "") {
    return null;
  }
  if (!allowedOrigins.has(url.origin)) {
    return null;
  }
  return url;
}

function isRedirectCauseError(error: unknown): boolean {
  if (!(error instanceof Error)) {
    return false;
  }
  if (/redirect/i.test(error.message)) {
    return true;
  }
  if (error.cause instanceof Error && /redirect/i.test(error.cause.message)) {
    return true;
  }
  return false;
}

function isTimeoutError(error: unknown): boolean {
  return (
    error instanceof Error &&
    (error.name === "TimeoutError" ||
      (error.cause instanceof Error && error.cause.name === "TimeoutError"))
  );
}

async function cancelBody(
  body: ReadableStream<Uint8Array> | null,
): Promise<void> {
  if (body === null) {
    return;
  }
  try {
    await body.cancel();
  } catch {
    // Best-effort cancellation of already aborted or closed streams.
  }
}

type StreamReadOutcome =
  | { readonly ok: true; readonly bytes: Uint8Array }
  | { readonly ok: false; readonly reason: "too_large" | "timeout" | "stream" };

async function readBoundedResponseBody(
  body: ReadableStream<Uint8Array> | null,
  maxBytes: number,
  timeoutSignal: AbortSignal,
  combinedSignal: AbortSignal,
): Promise<StreamReadOutcome> {
  if (body === null) {
    return { ok: true, bytes: new Uint8Array(0) };
  }
  const reader = body.getReader();
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;

  const onAbort = () => {
    void reader.cancel().catch(() => {
      // Ignore cancellation failures when abort fires on a closed reader.
    });
  };
  if (combinedSignal.aborted) {
    await cancelBody(body);
    return {
      ok: false,
      reason: timeoutSignal.aborted ? "timeout" : "stream",
    };
  }
  combinedSignal.addEventListener("abort", onAbort, { once: true });

  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) {
        break;
      }
      if (combinedSignal.aborted) {
        await reader.cancel().catch(() => undefined);
        return {
          ok: false,
          reason: timeoutSignal.aborted ? "timeout" : "stream",
        };
      }
      if (totalBytes + value.byteLength > maxBytes) {
        await reader.cancel().catch(() => undefined);
        return { ok: false, reason: "too_large" };
      }
      chunks.push(value);
      totalBytes += value.byteLength;
    }
  } catch (error) {
    if (timeoutSignal.aborted || isTimeoutError(error)) {
      return { ok: false, reason: "timeout" };
    }
    return { ok: false, reason: "stream" };
  } finally {
    combinedSignal.removeEventListener("abort", onAbort);
    reader.releaseLock();
  }

  const combined = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    combined.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return { ok: true, bytes: combined };
}

/** Parses `Retry-After` integer seconds or HTTP date into bounded seconds `[0, 86400]`. */
export function parseRetryAfterSeconds(
  headers: Headers,
  nowMs: number = Date.now(),
): number | null {
  const raw = headers.get("retry-after");
  if (raw === null) {
    return null;
  }
  const trimmed = raw.trim();
  if (RETRY_AFTER_SECONDS_PATTERN.test(trimmed)) {
    return Math.min(Number(trimmed), MAX_RETRY_AFTER_SECONDS);
  }
  const targetMs = Date.parse(trimmed);
  if (Number.isNaN(targetMs)) {
    return null;
  }
  const deltaSeconds = Math.ceil((targetMs - nowMs) / 1000);
  return Math.max(0, Math.min(deltaSeconds, MAX_RETRY_AFTER_SECONDS));
}

/**
 * Executes a single bounded HTTP request against an allow-listed social provider origin.
 * Never follows redirects, caps body reads at 1 MiB, and enforces a 10 s total timeout.
 */
export async function boundedFetch(
  input: string | URL,
  options: BoundedFetchOptions,
): Promise<ProviderResult<BoundedHttpResponse>> {
  const networkCode = options.networkCode;
  const timeoutMs = options.timeoutMs ?? PROVIDER_CALL_TIMEOUT_MS;
  const maxBytes = options.maxBytes ?? MAX_PROVIDER_RESPONSE_BYTES;

  if (!Number.isFinite(timeoutMs) || timeoutMs <= 0) {
    return {
      ok: false,
      error: new ProviderError("invalid_payload", {
        networkCode,
        reasonCode: "invalid_timeout_bound",
      }),
    };
  }
  if (!Number.isInteger(maxBytes) || maxBytes <= 0) {
    return {
      ok: false,
      error: new ProviderError("invalid_payload", {
        networkCode,
        reasonCode: "invalid_size_bound",
      }),
    };
  }

  const allowedOrigins = normalizeAllowedOrigins(options.allowedOrigins);
  const targetUrl = parseValidatedTargetUrl(input, allowedOrigins);
  if (targetUrl === null) {
    return {
      ok: false,
      error: new ProviderError("invalid_payload", {
        networkCode,
        reasonCode: "disallowed_origin",
      }),
    };
  }

  const doFetch = options.fetch ?? fetch;
  const timeoutSignal = AbortSignal.timeout(timeoutMs);
  const combinedSignal =
    options.signal === undefined
      ? timeoutSignal
      : AbortSignal.any([timeoutSignal, options.signal]);

  const requestHeaders = new Headers(options.headers);
  if (!requestHeaders.has("user-agent")) {
    requestHeaders.set("user-agent", DEFAULT_USER_AGENT);
  }

  const requestInit: RequestInit = {
    method: options.method ?? "GET",
    headers: requestHeaders,
    redirect: "error",
    signal: combinedSignal,
    ...(options.body === undefined ? {} : { body: options.body }),
  };

  let response: Response;
  try {
    response = await doFetch(targetUrl.toString(), requestInit);
  } catch (error) {
    if (isRedirectCauseError(error)) {
      return {
        ok: false,
        error: new ProviderError("invalid_payload", {
          networkCode,
          reasonCode: "redirect_blocked",
        }),
      };
    }
    if (timeoutSignal.aborted || isTimeoutError(error)) {
      return {
        ok: false,
        error: new ProviderError("timeout", {
          networkCode,
          reasonCode: "request_timeout",
        }),
      };
    }
    return {
      ok: false,
      error: new ProviderError("provider_unavailable", {
        networkCode,
        reasonCode:
          options.signal?.aborted === true
            ? "request_aborted"
            : "network_error",
      }),
    };
  }

  if (
    response.redirected ||
    (response.status >= 300 && response.status < 400)
  ) {
    await cancelBody(response.body);
    return {
      ok: false,
      error: new ProviderError("invalid_payload", {
        networkCode,
        httpStatus: response.status,
        reasonCode: "redirect_blocked",
      }),
    };
  }

  const contentLengthRaw = response.headers.get("content-length")?.trim();
  if (
    contentLengthRaw !== undefined &&
    CONTENT_LENGTH_PATTERN.test(contentLengthRaw) &&
    Number(contentLengthRaw) > maxBytes
  ) {
    await cancelBody(response.body);
    return {
      ok: false,
      error: new ProviderError("invalid_payload", {
        networkCode,
        httpStatus: response.status,
        reasonCode: "response_too_large",
      }),
    };
  }

  const bodyOutcome = await readBoundedResponseBody(
    response.body,
    maxBytes,
    timeoutSignal,
    combinedSignal,
  );
  if (!bodyOutcome.ok) {
    if (bodyOutcome.reason === "too_large") {
      return {
        ok: false,
        error: new ProviderError("invalid_payload", {
          networkCode,
          httpStatus: response.status,
          reasonCode: "response_too_large",
        }),
      };
    }
    if (bodyOutcome.reason === "timeout") {
      return {
        ok: false,
        error: new ProviderError("timeout", {
          networkCode,
          httpStatus: response.status,
          reasonCode: "request_timeout",
        }),
      };
    }
    return {
      ok: false,
      error: new ProviderError("provider_unavailable", {
        networkCode,
        httpStatus: response.status,
        reasonCode: "stream_error",
      }),
    };
  }

  const bodyBytes = bodyOutcome.bytes;
  const text = new TextDecoder("utf-8").decode(bodyBytes);
  const status = response.status;

  return {
    ok: true,
    value: {
      status,
      ok: response.ok,
      headers: response.headers,
      bodyBytes,
      text,
      parseJson(): ProviderResult<unknown> {
        if (text.length === 0) {
          return {
            ok: false,
            error: new ProviderError("invalid_payload", {
              networkCode,
              httpStatus: status,
              reasonCode: "empty_json_body",
            }),
          };
        }
        try {
          return { ok: true, value: JSON.parse(text) as unknown };
        } catch {
          return {
            ok: false,
            error: new ProviderError("invalid_payload", {
              networkCode,
              httpStatus: status,
              reasonCode: "invalid_json",
            }),
          };
        }
      },
    },
  };
}
