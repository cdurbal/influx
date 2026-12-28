// The ONLY browser module of the fronts allowed to call the network (docs/mvp/02 §9.3, §13.2;
// 21 §4, J3 commit 12). It reaches the relay of the same origin, `/api/v1/…`, and nothing else:
// - the path is a constant of the caller, checked against the pattern of the relay (03 PP-2);
// - query parameters (J5, 21 EC-62) are names and values of plain characters only: nothing is
//   ever percent-encoded, so the relay and apps/api read them in one way only;
// - same origin only: relative URL, `credentials: "same-origin"`, no redirect followed, no cache;
// - the answer is read through a schema of packages/contracts: an unexpected shape is a failure.
// The session is an httpOnly cookie: this module never sees it (D37). Lives once, in
// packages/web-platform (PL-09), SHA-256 pinned in @influx/test-kit, like the relay files.

/** Mount point of the relay route, /api/v1/… (src/server/relay.ts). */
const RELAY_PREFIX = "/api";

/** 03 PP-2, as the relay applies it. */
const API_PATH_PATTERN = /^\/v1\/[A-Za-z0-9/_-]{0,200}$/;

/** One name or one value of a query parameter: never needs percent-encoding. */
const QUERY_PART_PATTERN = /^[A-Za-z0-9_-]{1,64}$/;

/** "" or "?name=value&…", every part checked against QUERY_PART_PATTERN. */
function searchOf(query: Readonly<Record<string, string>> | undefined): string {
  if (query === undefined) {
    return "";
  }
  const parts = Object.entries(query).map(([name, value]) => {
    if (!QUERY_PART_PATTERN.test(name) || !QUERY_PART_PATTERN.test(value)) {
      throw new Error("relay query outside the plain characters");
    }
    return `${name}=${value}`;
  });
  return parts.length === 0 ? "" : `?${parts.join("&")}`;
}

/** A schema of packages/contracts, reduced to what is used here. */
export type ResponseSchema<Value> = {
  safeParse(
    value: unknown,
  ): { success: true; data: Value } | { success: false };
};

/**
 * `ok`: a 200 or 201 answer of the expected shape. `unauthenticated`: no valid session (401).
 * `failed`: anything else — network, time-out, error envelope, unexpected shape. The screen
 * shows its service message; nothing is retried here. When the answer was an error envelope
 * (02 §9.2), `code` is its code and `issues` the rules its details name (never a value): the
 * screen picks its message from them, as a translation key, never by showing them. A refusal that
 * says how long to wait (a request asked again too soon, L2E 18) carries it in `retryAfterSeconds`.
 */
export type RelayResult<Value> =
  | { kind: "ok"; data: Value }
  | { kind: "unauthenticated" }
  | {
      kind: "failed";
      code?: string;
      issues?: readonly string[];
      /**
       * Only when the envelope carries structured values that are not plain words (a contact warning of the
       * messaging: `email:12:30` on `detections.0`, a signed token on `warningToken`, L4H-08): the path and the
       * value of each such detail, in the plain characters of a token. The screen reads them by their path.
       */
      details?: readonly RelayDetail[];
      /** The delay the API asked to wait (`Retry-After`, whole seconds), when it named one. */
      retryAfterSeconds?: number;
    };

/** One detail of an error envelope whose value is structured, not a word (`path`, `issue`). */
export type RelayDetail = { readonly path: string; readonly issue: string };

/** The methods of the relay (03 PP-3); GET and DELETE carry no body. */
export type RelayMethod = "GET" | "POST" | "PATCH" | "PUT" | "DELETE";

/** A code or an issue of the error envelope: snake_case words only, else ignored. */
const ERROR_WORD_PATTERN = /^[a-z][a-z0-9_]{0,63}$/;

/** `Retry-After` as apps/api writes it: whole seconds, never a date; anything else is no delay. */
const RETRY_AFTER_PATTERN = /^\d{1,9}$/;

function retryAfterFrom(value: string | null): { retryAfterSeconds?: number } {
  const header = value?.trim();
  if (header === undefined || !RETRY_AFTER_PATTERN.test(header)) {
    return {};
  }
  return { retryAfterSeconds: Number(header) };
}

function retryAfterOf(response: Response): { retryAfterSeconds?: number } {
  return retryAfterFrom(response.headers.get("retry-after"));
}

/** The path of a structured detail: words and dots (`detections.0`). */
const DETAIL_PATH_PATTERN = /^[a-zA-Z][a-zA-Z0-9_.]{0,63}$/;

/** The value of a structured detail: the characters of a range or a signed token, 300 at most. */
const DETAIL_VALUE_PATTERN = /^[A-Za-z0-9_.:-]{1,300}$/;

/** At most this many structured details are read (a body with more passages than that is cut). */
const DETAILS_MAX = 100;

/** The details whose value is not a plain word, apart from `issues`; none when there is none. */
function structuredDetailsOf(details: unknown): RelayDetail[] {
  if (!Array.isArray(details)) {
    return [];
  }
  const kept: RelayDetail[] = [];
  for (const detail of details as unknown[]) {
    if (typeof detail !== "object" || detail === null) {
      continue;
    }
    const { path, issue } = detail as { path?: unknown; issue?: unknown };
    if (
      typeof path === "string" &&
      typeof issue === "string" &&
      !ERROR_WORD_PATTERN.test(issue) &&
      DETAIL_PATH_PATTERN.test(path) &&
      DETAIL_VALUE_PATTERN.test(issue) &&
      kept.length < DETAILS_MAX
    ) {
      kept.push({ path, issue });
    }
  }
  return kept;
}

/** The code and the issues of an error envelope; nothing when the body is not one. */
function errorOf(payload: unknown): {
  code?: string;
  issues?: string[];
  details?: RelayDetail[];
} {
  if (typeof payload !== "object" || payload === null) {
    return {};
  }
  const error: unknown = (payload as { error?: unknown }).error;
  if (typeof error !== "object" || error === null) {
    return {};
  }
  const { code, details } = error as { code?: unknown; details?: unknown };
  if (typeof code !== "string" || !ERROR_WORD_PATTERN.test(code)) {
    return {};
  }
  const issues = Array.isArray(details)
    ? details.flatMap((detail: unknown) => {
        const issue: unknown =
          typeof detail === "object" && detail !== null
            ? (detail as { issue?: unknown }).issue
            : undefined;
        return typeof issue === "string" && ERROR_WORD_PATTERN.test(issue)
          ? [issue]
          : [];
      })
    : [];
  const structured = structuredDetailsOf(details);
  return structured.length === 0
    ? { code, issues }
    : { code, issues, details: structured };
}

/**
 * The body of a call: a JSON object (sent as `application/json`) or a `Blob`, the raw bytes of a
 * file (the logo, D80), sent as is as `application/octet-stream`: neither the declared type nor
 * the name of the file ever leaves the browser.
 */
export type RelayBody = Record<string, unknown> | Blob;

/** Bound of one call, as the relay bounds its own (03 PP-9). */
const CALL_TIMEOUT_MS = 15_000;

export async function callRelay<Value>(
  method: RelayMethod,
  path: string,
  schema: ResponseSchema<Value>,
  body?: RelayBody,
  query?: Readonly<Record<string, string>>,
): Promise<RelayResult<Value>> {
  if (!API_PATH_PATTERN.test(path)) {
    throw new Error("relay path outside /v1/");
  }
  if (body !== undefined && (method === "GET" || method === "DELETE")) {
    throw new Error("relay body on a method without one");
  }
  const search = searchOf(query);
  const raw = body instanceof Blob;
  let response: Response;
  try {
    response = await fetch(`${RELAY_PREFIX}${path}${search}`, {
      method,
      headers:
        body === undefined
          ? undefined
          : {
              "content-type": raw
                ? "application/octet-stream"
                : "application/json",
            },
      body: body === undefined ? undefined : raw ? body : JSON.stringify(body),
      credentials: "same-origin",
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(CALL_TIMEOUT_MS),
    });
  } catch {
    // Network failure or time-out: the screen says the service is unavailable.
    return { kind: "failed" };
  }
  if (response.status === 401) {
    return { kind: "unauthenticated" };
  }
  if (response.status === 204) {
    // A gesture that answers no body (the read cursor, an acknowledgement): the schema of the caller says whether
    // "nothing" is the answer it expects.
    const empty = schema.safeParse(undefined);
    return empty.success
      ? { kind: "ok", data: empty.data }
      : { kind: "failed" };
  }
  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    return { kind: "failed" };
  }
  // 200, or 201 for a gesture that creates (a message sent, L4F-07): the schema of the caller judges the body.
  if (response.status !== 200 && response.status !== 201) {
    return { kind: "failed", ...errorOf(payload), ...retryAfterOf(response) };
  }
  const parsed = schema.safeParse(payload);
  return parsed.success
    ? { kind: "ok", data: parsed.data }
    : { kind: "failed" };
}

/** The only headers an upload may carry (docs/mvp/12 RG69; 03 PP-5): the comment of a label and the name of the file. */
const UPLOAD_HEADER_NAME_PATTERN = /^x-influx-document-(?:comment|filename)$/;

/** A header value of an upload: percent-encoded UTF-8, plain characters only (the relay checks the same shape). */
const UPLOAD_HEADER_VALUE_PATTERN = /^[A-Za-z0-9._~%-]{1,6000}$/;

/** Bound of an upload: 8 MiB over a slow line, longer than a JSON call. */
const UPLOAD_TIMEOUT_MS = 90_000;

/** What an upload tells while it runs: the bytes sent so far and the total, as the browser counts them. */
export type UploadProgress = (sent: number, total: number) => void;

/**
 * The raw bytes of ONE file sent as `application/octet-stream` with a progress and a way to stop (docs/mvp/17 §4.8:
 * a written percentage, a cancel). A `fetch` cannot tell how much of a body left, so this one call uses
 * `XMLHttpRequest`; it keeps every guard of `callRelay` (path and query of plain characters, same origin, no
 * redirect, the answer read through a schema). A stopped upload answers `failed` with the code `cancelled`.
 */
export function uploadRelay<Value>(
  method: "PUT" | "POST",
  path: string,
  schema: ResponseSchema<Value>,
  body: Blob,
  options: {
    query?: Readonly<Record<string, string>>;
    headers?: Readonly<Record<string, string>>;
    onProgress?: UploadProgress;
    signal?: AbortSignal;
  } = {},
): Promise<RelayResult<Value>> {
  if (!API_PATH_PATTERN.test(path)) {
    throw new Error("relay path outside /v1/");
  }
  const extra = Object.entries(options.headers ?? {});
  for (const [name, value] of extra) {
    if (
      !UPLOAD_HEADER_NAME_PATTERN.test(name) ||
      !UPLOAD_HEADER_VALUE_PATTERN.test(value)
    ) {
      throw new Error("relay upload header outside the allowed ones");
    }
  }
  const url = `${RELAY_PREFIX}${path}${searchOf(options.query)}`;
  const { signal, onProgress } = options;
  return new Promise<RelayResult<Value>>((resolve) => {
    if (signal?.aborted === true) {
      resolve({ kind: "failed", code: "cancelled" });
      return;
    }
    const request = new XMLHttpRequest();
    const done = (result: RelayResult<Value>) => {
      signal?.removeEventListener("abort", onAbort);
      resolve(result);
    };
    const onAbort = () => request.abort();
    request.open(method, url);
    request.timeout = UPLOAD_TIMEOUT_MS;
    request.responseType = "text";
    request.setRequestHeader("content-type", "application/octet-stream");
    for (const [name, value] of extra) {
      request.setRequestHeader(name, value);
    }
    request.upload.onprogress = (event) => {
      if (event.lengthComputable) {
        onProgress?.(event.loaded, event.total);
      }
    };
    request.onabort = () => done({ kind: "failed", code: "cancelled" });
    request.onerror = () => done({ kind: "failed" });
    request.ontimeout = () => done({ kind: "failed" });
    request.onload = () => {
      if (request.status === 401) {
        done({ kind: "unauthenticated" });
        return;
      }
      if (
        new URL(request.responseURL, window.location.href).pathname !==
        new URL(url, window.location.href).pathname
      ) {
        // a redirect is never followed (as `redirect: "error"` does for the other calls)
        done({ kind: "failed" });
        return;
      }
      let payload: unknown;
      try {
        payload = JSON.parse(request.responseText);
      } catch {
        done({ kind: "failed" });
        return;
      }
      if (request.status !== 200 && request.status !== 201) {
        done({
          kind: "failed",
          ...errorOf(payload),
          ...retryAfterFrom(request.getResponseHeader("retry-after")),
        });
        return;
      }
      const parsed = schema.safeParse(payload);
      done(
        parsed.success ? { kind: "ok", data: parsed.data } : { kind: "failed" },
      );
    };
    signal?.addEventListener("abort", onAbort, { once: true });
    request.send(body);
  });
}
