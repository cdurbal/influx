// What the block of the official connection says and offers, decided outside the component (docs/social-apis/06
// §1.2, §5.2, §5.3; archives/jalons/sae/modele.md §1 and §2; D107, D116, D127): the state of a connection written as a badge, the
// gestures it allows, the scopes read before the departure, the notices of the return of the consent screen. Pure
// functions, no browser, no text: a result names a key of `verification.social.*`. No amount, rate or price (D78).
import type {
  SocialConnectionStatus,
  SocialConnectionSummary,
  SocialProviderPublic,
} from "@influx/contracts/social";
import {
  YOUTUBE_LEGAL_LINKS,
  YOUTUBE_SCOPES,
} from "@/config/youtube-connection";

/** The one network whose official connection is offered at this stage (SA-2). */
export const YOUTUBE_NETWORK_CODE = "youtube";

/** The two scopes the connector may ask, read-only, each with the sentence that says it (06 §1.2). */
export const YOUTUBE_SCOPE_KEYS: Readonly<Record<string, ScopeKey>> = {
  [YOUTUBE_SCOPES.channel]: "scope.channel",
  [YOUTUBE_SCOPES.analytics]: "scope.analytics",
};

export type ScopeKey = "scope.channel" | "scope.analytics";

/** The order the scopes are read in, before the button. */
export const SCOPE_READING_ORDER: readonly ScopeKey[] = [
  "scope.channel",
  "scope.analytics",
];

export { YOUTUBE_LEGAL_LINKS };

/**
 * Whether the scopes the API is going to ask are the ones the creator has read: a scope outside the two sentences
 * stops the departure (modele §2), so that the consent screen never asks more than the page said.
 */
export function areScopesRead(requested: readonly string[]): boolean {
  return (
    requested.length > 0 &&
    requested.every((scope) => scope in YOUTUBE_SCOPE_KEYS)
  );
}

export type ConnectionStateCode =
  | "none"
  | "connected"
  | "partial"
  | "reauth"
  | "revoked"
  | "unavailable"
  | "suspended";

export type ConnectionTone = "neutral" | "success" | "warning" | "error";

/** The badge, the tone and the icon of each state (never the colour alone). */
const STATE_BY_STATUS: Readonly<
  Record<
    SocialConnectionStatus,
    { state: ConnectionStateCode; tone: ConnectionTone }
  >
> = {
  connected: { state: "connected", tone: "success" },
  partial_scopes: { state: "partial", tone: "warning" },
  reauth_required: { state: "reauth", tone: "warning" },
  revoked: { state: "revoked", tone: "error" },
  disconnected: { state: "none", tone: "neutral" },
  external_unavailable: { state: "unavailable", tone: "warning" },
  suspended_by_admin: { state: "suspended", tone: "error" },
};

const DETAIL_OF_STATE = {
  partial: "detail.partial",
  reauth: "detail.reauth",
  revoked: "detail.revoked",
  unavailable: "detail.unavailable",
  suspended: "detail.suspended",
} as const satisfies Partial<Record<ConnectionStateCode, DetailKey>>;

export type DetailKey =
  | "detail.connected"
  | "detail.connectedAnon"
  | "detail.first"
  | "detail.firstAnon"
  | "detail.failures"
  | "detail.partial"
  | "detail.reauth"
  | "detail.revoked"
  | "detail.unavailable"
  | "detail.suspended"
  | "detail.disconnected";

/** A sentence under the badge: its key of `verification.social.`, and the values it takes. */
export type ConnectionDetail = {
  key: DetailKey;
  values: { channel?: string };
  /** The date of the instant, to be formatted by the screen in the locale of the page. */
  at: string | null;
};

export type ConnectionView = {
  state: ConnectionStateCode;
  tone: ConnectionTone;
  /** The connection that the state speaks of; null while there is none, or after it ended. */
  connectionId: string | null;
  details: readonly ConnectionDetail[];
  /** « Connecter » then « Reconnecter »; null when the provider is not offered, or when nothing is to be connected. */
  connect: "connect" | "reconnect" | null;
  refresh: boolean;
  disconnect: boolean;
  /** The scopes and the mentions are read next to a button that goes to the consent screen. */
  readsScopes: boolean;
};

/** The provider is offered: present in the list and enabled (modele §2, « Fournisseur »). */
export function isProviderOffered(
  providers: readonly SocialProviderPublic[],
  networkCode: string,
): boolean {
  return providers.some(
    (provider) => provider.networkCode === networkCode && provider.isEnabled,
  );
}

/**
 * The channel as a creator knows it: its name, else its handle; `null` when it has neither, and the sentence then
 * says « Chaîne connectée » without naming it. The identifier of the account is never shown (SAEU-5, J4S-7, D60).
 */
export function channelOf(connection: SocialConnectionSummary): string | null {
  return connection.externalDisplayName ?? connection.externalHandle ?? null;
}

/** The connection of a line: the one whose `socialAccountId` is the line's identifier (modele §1). */
export function connectionOfLine(
  connections: readonly SocialConnectionSummary[],
  lineId: string,
  networkCode: string,
): SocialConnectionSummary | null {
  return (
    connections.find(
      (connection) =>
        connection.socialAccountId === lineId &&
        connection.networkCode === networkCode,
    ) ?? null
  );
}

/**
 * The block of a line, in the state of its connection. Null when nothing is to be said or offered: the provider is
 * absent or off and the line holds no connection to show or to leave (a provider that is off is no error, modele §2).
 */
export function connectionViewOf(
  connection: SocialConnectionSummary | null,
  providerOffered: boolean,
): ConnectionView | null {
  const status = connection?.status ?? "disconnected";
  const { state, tone } = STATE_BY_STATUS[status];
  const live = connection !== null && state !== "none";
  if (!live && !providerOffered) {
    return null;
  }
  const details: ConnectionDetail[] = [];
  if (!live) {
    if (connection?.disconnectedAt) {
      details.push({
        key: "detail.disconnected",
        values: {},
        at: connection.disconnectedAt,
      });
    }
    return {
      state: "none",
      tone: "neutral",
      connectionId: null,
      details,
      connect: "connect",
      refresh: false,
      disconnect: false,
      readsScopes: true,
    };
  }
  if (state === "connected") {
    const channel = channelOf(connection);
    const values = channel === null ? {} : { channel };
    const synced = connection.lastSyncedAt;
    if (synced === null) {
      details.push({
        key: channel === null ? "detail.firstAnon" : "detail.first",
        values,
        at: null,
      });
    } else {
      details.push({
        key: channel === null ? "detail.connectedAnon" : "detail.connected",
        values,
        at: synced,
      });
    }
    if (connection.consecutiveFailures >= 1) {
      details.push({ key: "detail.failures", values: {}, at: null });
    }
  } else {
    details.push({ key: DETAIL_OF_STATE[state], values: {}, at: null });
  }
  const reconnects =
    state === "partial" || state === "reauth" || state === "revoked";
  return {
    state,
    tone,
    connectionId: connection.id,
    details,
    connect: reconnects && providerOffered ? "reconnect" : null,
    refresh: (state === "connected" || state === "partial") && providerOffered,
    // « Accès retiré » leaves only « Reconnecter »; the other states of a live connection leave a way out
    disconnect: state !== "revoked",
    readsScopes: reconnects && providerOffered,
  };
}

/** What « Actualiser » is: free, waiting until an instant, or waiting for an instant nobody dates. */
export type RefreshWait = { until: Date; dated: boolean } | null;

/** The refresh is unavailable until `until`; a refusal for pace says no date (`rate_limited`, modele §2). */
export function isRefreshWaiting(wait: RefreshWait, now: Date): boolean {
  return wait !== null && wait.until.getTime() > now.getTime();
}

/** The wait that a success of `POST …/sync` sets: the API's `nextAvailableAt`, dated. */
export function waitAfterSync(nextAvailableAt: string): RefreshWait {
  return { until: new Date(nextAvailableAt), dated: true };
}

/** The wait that a `429` sets: `Retry-After` seconds from now, never dated on screen. */
export function waitAfterRateLimit(
  retryAfterSeconds: number | undefined,
  now: Date,
): RefreshWait {
  return {
    until: new Date(now.getTime() + (retryAfterSeconds ?? 21_600) * 1000),
    dated: false,
  };
}

export type OAuthNoticeTone = "success" | "warning" | "info" | "error";

export type OAuthNotice = {
  /** The key under `verification.social.oauth.`. */
  key:
    | "connected"
    | "partial"
    | "cancelled"
    | "linked"
    | "ineligible"
    | "limit"
    | "disabled"
    | "retry";
  tone: OAuthNoticeTone;
};

/** The statuses the relay writes in the address, a closed list (`server/social-oauth-callback.ts`, kept in step by a test). */
export const OAUTH_STATUS_VALUES = [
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

const NOTICE_BY_STATUS: Readonly<Record<string, OAuthNotice>> = {
  connected: { key: "connected", tone: "success" },
  partial_scopes: { key: "partial", tone: "warning" },
  cancelled: { key: "cancelled", tone: "info" },
  external_account_already_linked: { key: "linked", tone: "error" },
  external_account_mismatch: { key: "linked", tone: "error" },
  account_type_ineligible: { key: "ineligible", tone: "error" },
  connection_limit_reached: { key: "limit", tone: "error" },
  social_provider_disabled: { key: "disabled", tone: "info" },
};

/**
 * The notice of the return of the consent screen: the status of the closed list, else nothing (a word that the relay
 * never writes is no notice). Every status without a sentence of its own is « réessayez ».
 */
export function oauthNoticeOf(status: string | null): OAuthNotice | null {
  if (
    status === null ||
    !(OAUTH_STATUS_VALUES as readonly string[]).includes(status)
  ) {
    return null;
  }
  return NOTICE_BY_STATUS[status] ?? { key: "retry", tone: "error" };
}

/** The parameter the relay writes in the address, and the address without it (the rest of it kept as it is). */
export const OAUTH_STATUS_PARAMETER = "oauth_status";

export function withoutOAuthStatus(search: string): string {
  const params = new URLSearchParams(search);
  params.delete(OAUTH_STATUS_PARAMETER);
  const rest = params.toString();
  return rest === "" ? "" : `?${rest}`;
}
