// OAuth 2.0 callback handler for official creator social connections (docs/social-apis/02 §4.2,
// 03 RG-SA06, SAB-06). Validates the network and query parameters, forwards (code, state, error)
// to apps/api through the injected internal relay, and issues a 303 redirect to a closed FR/EN
// destination without ever exposing code, state, tokens, or handles in Location or Referer.
import {
  errorEnvelopeSchema,
  type ErrorCode,
  type ValidationIssue,
} from "@influx/contracts/errors";
import {
  oauthCompleteBodySchema,
  oauthCompleteResponseSchema,
  socialNetworkCodeSchema,
  type OAuthCompleteBody,
  type OAuthReturnContext,
  type SocialNetworkCode,
} from "@influx/contracts/social";
import { routing, type AppLocale } from "@/i18n/routing";
import { memberPagePath, memberStepNetworkPath } from "@/lib/member-paths";

export type RelayFn = (request: Request) => Promise<Response>;

export type HandleSocialOAuthCallbackOptions = {
  readonly network: string;
  readonly relay: RelayFn;
};

export const OAUTH_STATUS_QUERY_PARAMETER = "oauth_status";

export const OAUTH_CALLBACK_STATUSES = [
  "connected",
  "partial_scopes",
  "cancelled",
  "oauth_state_mismatch",
  "external_account_already_linked",
  "external_account_mismatch",
  "account_type_ineligible",
  "account_not_found",
  "connection_limit_reached",
  "social_provider_disabled",
  "unauthenticated",
  "terms_acceptance_required",
  "rate_limited",
  "validation_failed",
  "conflict",
  "forbidden",
  "not_found",
  "service_unavailable",
] as const;

export type OAuthCallbackStatus = (typeof OAUTH_CALLBACK_STATUSES)[number];

const HOST_COOKIE_PREFIX = "__Host-";
const NOINDEX_HEADER_VALUE = "noindex, nofollow, noarchive";
const PROFILE_NETWORKS_STEP = 3;

const FORWARDED_INCOMING_HEADERS = [
  "cookie",
  "accept-language",
  "x-real-ip",
  "user-agent",
] as const;

function matchSupportedLocale(tag: string): AppLocale | null {
  const primary = tag.split("-")[0]?.trim().toLowerCase() ?? "";
  return routing.locales.find((locale) => locale === primary) ?? null;
}

/**
 * Resolves the closed UI redirect locale (`fr` | `en`) from `Accept-Language`, defaulting to
 * `routing.defaultLocale` (`fr`). Evaluates q-values and primary language subtags deterministically.
 */
export function resolveCallbackLocale(
  acceptLanguageHeader: string | null,
): AppLocale {
  if (acceptLanguageHeader === null || acceptLanguageHeader.trim() === "") {
    return routing.defaultLocale;
  }
  const candidates: Array<{
    readonly locale: AppLocale;
    readonly quality: number;
    readonly order: number;
  }> = [];
  const entries = acceptLanguageHeader.split(",");
  for (let index = 0; index < entries.length; index += 1) {
    const entry = entries[index]?.trim() ?? "";
    if (entry === "") {
      continue;
    }
    const [rawTag, ...params] = entry.split(";");
    const tag = rawTag?.trim() ?? "";
    if (tag === "" || tag === "*") {
      continue;
    }
    let quality = 1;
    let invalidQuality = false;
    for (const param of params) {
      const trimmed = param.trim().toLowerCase();
      if (trimmed.startsWith("q=")) {
        const parsed = Number(trimmed.slice(2));
        if (!Number.isFinite(parsed) || parsed < 0 || parsed > 1) {
          invalidQuality = true;
          break;
        }
        quality = parsed;
      }
    }
    if (invalidQuality || quality === 0) {
      continue;
    }
    const locale = matchSupportedLocale(tag);
    if (locale !== null) {
      candidates.push({ locale, quality, order: index });
    }
  }
  if (candidates.length === 0) {
    return routing.defaultLocale;
  }
  candidates.sort((a, b) => b.quality - a.quality || a.order - b.order);
  return candidates[0]?.locale ?? routing.defaultLocale;
}

function hasConnectionIssue(
  details: readonly ValidationIssue[] | undefined,
  issue: string,
): boolean {
  return (
    details?.some(
      (entry) => entry.path === "connection" && entry.issue === issue,
    ) ?? false
  );
}

function statusFromApiError(
  code: ErrorCode,
  details?: readonly ValidationIssue[],
): OAuthCallbackStatus {
  switch (code) {
    case "oauth_state_mismatch":
    case "external_account_already_linked":
    case "external_account_mismatch":
    case "account_type_ineligible":
    case "social_provider_disabled":
    case "unauthenticated":
    case "terms_acceptance_required":
    case "rate_limited":
    case "validation_failed":
    case "forbidden":
      return code;
    case "not_found":
      return hasConnectionIssue(details, "account_not_found")
        ? "account_not_found"
        : "not_found";
    case "conflict":
      return hasConnectionIssue(details, "connection_limit_reached")
        ? "connection_limit_reached"
        : "conflict";
    case "internal_error":
    case "service_unavailable":
    case "payload_too_large":
    case "terms_not_published":
    case "terms_unavailable":
    case "reauthentication_required":
    case "email_change_unavailable":
    case "export_unavailable":
    case "upload_quota_exceeded":
    case "image_rejected":
    // L4J 07: the refusals of a recap's texts, never an answer of the OAuth relay
    case "amount_forbidden":
    case "contact_forbidden":
      return "service_unavailable";
  }
}

function buildTargetLocation(options: {
  readonly locale: AppLocale;
  readonly returnContext: OAuthReturnContext;
  readonly network: SocialNetworkCode | null;
  readonly status: OAuthCallbackStatus;
}): string {
  const basePath =
    options.returnContext === "profile_step3_network" &&
    options.network !== null
      ? memberStepNetworkPath(
          "accountProfile",
          options.locale,
          PROFILE_NETWORKS_STEP,
          options.network,
        )
      : memberPagePath("accountVerifications", options.locale);
  const separator = basePath.includes("?") ? "&" : "?";
  return `${basePath}${separator}${OAUTH_STATUS_QUERY_PARAMETER}=${options.status}`;
}

function redirectToOAuthOutcome(options: {
  readonly locale: AppLocale;
  readonly returnContext: OAuthReturnContext;
  readonly network: SocialNetworkCode | null;
  readonly status: OAuthCallbackStatus;
  readonly setCookies?: readonly string[];
}): Response {
  const headers = new Headers({
    location: buildTargetLocation(options),
    "referrer-policy": "no-referrer",
    "cache-control": "no-store",
    "x-robots-tag": NOINDEX_HEADER_VALUE,
  });
  for (const cookie of options.setCookies ?? []) {
    headers.append("set-cookie", cookie);
  }
  return new Response(null, { status: 303, headers });
}

function buildRelayRequest(
  request: Request,
  network: SocialNetworkCode,
  body: OAuthCompleteBody,
): Request {
  const headers = new Headers();
  for (const name of FORWARDED_INCOMING_HEADERS) {
    const value = request.headers.get(name);
    if (value !== null) {
      headers.set(name, value);
    }
  }
  headers.set("content-type", "application/json");
  headers.set("accept", "application/json");
  headers.set("sec-fetch-site", "same-origin");

  return new Request(
    new URL(`/api/v1/me/social/oauth/${network}/complete`, request.url),
    {
      method: "POST",
      headers,
      body: JSON.stringify(body),
    },
  );
}

async function readJsonSafely(
  response: Response,
  network: SocialNetworkCode,
): Promise<unknown> {
  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.toLowerCase().includes("application/json")) {
    await response.body?.cancel();
    return null;
  }
  try {
    return await response.json();
  } catch (error) {
    console.error(
      JSON.stringify({
        level: "error",
        msg: "social-oauth-callback: invalid JSON from relay",
        network,
        status: response.status,
        error: error instanceof Error ? error.name : "UnknownError",
      }),
    );
    return null;
  }
}

/**
 * Handles the browser OAuth callback GET request and relays completion to `apps/api`.
 * Always responds with `303 See Other` to a closed member route, never leaking OAuth parameters.
 */
export async function handleSocialOAuthCallback(
  request: Request,
  options: HandleSocialOAuthCallbackOptions,
): Promise<Response> {
  const locale = resolveCallbackLocale(request.headers.get("accept-language"));

  const parsedNetwork = socialNetworkCodeSchema.safeParse(options.network);
  if (!parsedNetwork.success) {
    return redirectToOAuthOutcome({
      locale,
      returnContext: "networks_hub",
      network: null,
      status: "validation_failed",
    });
  }
  const network: SocialNetworkCode = parsedNetwork.data;

  const url = new URL(request.url);
  const codes = url.searchParams.getAll("code");
  const states = url.searchParams.getAll("state");
  const errors = url.searchParams.getAll("error");
  if (codes.length > 1 || states.length > 1 || errors.length > 1) {
    return redirectToOAuthOutcome({
      locale,
      returnContext: "networks_hub",
      network,
      status: "validation_failed",
    });
  }

  const rawCode = codes[0];
  const rawState = states[0];
  const rawError = errors[0];
  const parsedQuery = oauthCompleteBodySchema.safeParse({
    ...(rawCode !== undefined ? { code: rawCode } : {}),
    state: rawState ?? "",
    ...(rawError !== undefined ? { error: rawError } : {}),
  });
  if (!parsedQuery.success) {
    return redirectToOAuthOutcome({
      locale,
      returnContext: "networks_hub",
      network,
      status: "validation_failed",
    });
  }

  let relayResponse: Response;
  try {
    relayResponse = await options.relay(
      buildRelayRequest(request, network, parsedQuery.data),
    );
  } catch (error) {
    console.error(
      JSON.stringify({
        level: "error",
        msg: "social-oauth-callback: relay call failed",
        network,
        error: error instanceof Error ? error.name : "UnknownError",
      }),
    );
    return redirectToOAuthOutcome({
      locale,
      returnContext: "networks_hub",
      network,
      status: "service_unavailable",
    });
  }

  const setCookies = relayResponse.headers.getSetCookie();
  if (setCookies.some((cookie) => !cookie.startsWith(HOST_COOKIE_PREFIX))) {
    await relayResponse.body?.cancel();
    console.error(
      JSON.stringify({
        level: "error",
        msg: "social-oauth-callback: refused non-host Set-Cookie",
        network,
      }),
    );
    return redirectToOAuthOutcome({
      locale,
      returnContext: "networks_hub",
      network,
      status: "service_unavailable",
    });
  }

  const payload = await readJsonSafely(relayResponse, network);
  if (relayResponse.status === 200) {
    const parsedResponse = oauthCompleteResponseSchema.safeParse(payload);
    if (!parsedResponse.success) {
      console.error(
        JSON.stringify({
          level: "error",
          msg: "social-oauth-callback: invalid complete payload",
          network,
        }),
      );
      return redirectToOAuthOutcome({
        locale,
        returnContext: "networks_hub",
        network,
        status: "service_unavailable",
        setCookies,
      });
    }
    return redirectToOAuthOutcome({
      locale,
      returnContext: parsedResponse.data.returnContext,
      network,
      status: parsedResponse.data.outcome,
      setCookies,
    });
  }

  const parsedError = errorEnvelopeSchema.safeParse(payload);
  const status = parsedError.success
    ? statusFromApiError(
        parsedError.data.error.code,
        parsedError.data.error.details,
      )
    : "service_unavailable";

  return redirectToOAuthOutcome({
    locale,
    returnContext: "networks_hub",
    network,
    status,
    setCookies,
  });
}
