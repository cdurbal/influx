// SAE-T3: the states of the official connection, decided outside the component (archives/jalons/sae/modele.md §2; 06 §1.2,
// §5.3): the badge and the gestures of each status, the provider that is off, the scopes read before the departure,
// the wait before « Actualiser », the notices of the return of the consent screen. Pure functions, no browser.
import type {
  SocialConnectionStatus,
  SocialConnectionSummary,
  SocialProviderPublic,
} from "@influx/contracts/social";
import { afterEach, describe, expect, it, vi } from "vitest";
import { YOUTUBE_SCOPES } from "@/config/youtube-connection";
import {
  OAUTH_STATUS_VALUES,
  SCOPE_READING_ORDER,
  YOUTUBE_LEGAL_LINKS,
  YOUTUBE_SCOPE_KEYS,
  areScopesRead,
  channelOf,
  connectionOfLine,
  connectionViewOf,
  isProviderOffered,
  isRefreshWaiting,
  oauthNoticeOf,
  waitAfterRateLimit,
  waitAfterSync,
  withoutOAuthStatus,
} from "@/components/social/social-connection-view";
import {
  disconnectSocialConnection,
  readSocialConnections,
  requestSocialSync,
  startSocialOAuth,
} from "@/components/social/social-connections-api";
import { OAUTH_CALLBACK_STATUSES } from "@/server/social-oauth-callback";

const LINE_ID = "5c1f0a3e-8a47-4c0b-9b53-0e2b9a1d7f10";
const CONNECTION_ID = "0b9d4c61-2f7e-4a55-8d1c-7a3e5f2b9c04";
const AT = "2026-12-01T09:00:00.000Z";
const NOW = new Date("2026-12-30T10:00:00.000Z");
const READONLY = YOUTUBE_SCOPES.channel;
const ANALYTICS = YOUTUBE_SCOPES.analytics;

function connection(
  overrides: Partial<SocialConnectionSummary> = {},
): SocialConnectionSummary {
  return {
    id: CONNECTION_ID,
    socialAccountId: LINE_ID,
    networkCode: "youtube",
    externalAccountId: "UCabcdefghijklmnopqrstuv",
    externalHandle: "@lea",
    externalDisplayName: "Léa Cuisine",
    externalProfileUrl: null,
    externalAccountType: "standard",
    status: "connected",
    grantedScopes: [READONLY, ANALYTICS],
    missingScopes: [],
    connectedAt: AT,
    lastVerifiedAt: AT,
    lastSyncedAt: AT,
    nextSyncAt: null,
    disconnectedAt: null,
    consecutiveFailures: 0,
    lastErrorCode: null,
    ...overrides,
  };
}

function provider(
  networkCode: SocialProviderPublic["networkCode"],
  isEnabled: boolean,
): SocialProviderPublic {
  return {
    networkCode,
    isEnabled,
    apiVersion: "v3",
    capabilities: {
      ownershipVerification: true,
      accountMetrics: true,
      contentMetrics: true,
      contentFormatSplit: true,
      demographics: { country: true, age: true, gender: true },
      supportsPartialScopeGrant: true,
      supportsTokenRefresh: true,
      supportsRemoteRevocation: true,
      maxRetentionDaysWithoutRefresh: null,
      revocationPurgeSlaHours: 24,
    },
    syncIntervalHours: 24,
    demographicsIntervalHours: 168,
    retentionMaxDays: null,
  };
}

const viewOf = (status: SocialConnectionStatus, offered = true) =>
  connectionViewOf(connection({ status }), offered);

describe("connectionViewOf: the badge and the gestures of each status (modele §2)", () => {
  it("offers only « Connecter », with the scopes read, when there is no connection", () => {
    expect(connectionViewOf(null, true)).toMatchObject({
      state: "none",
      tone: "neutral",
      connectionId: null,
      connect: "connect",
      refresh: false,
      disconnect: false,
      readsScopes: true,
      details: [],
    });
  });

  it("says the date of a connection ended, and offers « Connecter » again", () => {
    const view = connectionViewOf(
      connection({ status: "disconnected", disconnectedAt: AT }),
      true,
    );
    expect(view).toMatchObject({ state: "none", connect: "connect" });
    expect(view?.details).toEqual([
      { key: "detail.disconnected", values: {}, at: AT },
    ]);
  });

  it("gives « Actualiser » and « Déconnecter » to a connected channel, named and dated", () => {
    const view = viewOf("connected");
    expect(view).toMatchObject({
      state: "connected",
      tone: "success",
      connectionId: CONNECTION_ID,
      connect: null,
      refresh: true,
      disconnect: true,
      readsScopes: false,
    });
    expect(view?.details).toEqual([
      { key: "detail.connected", values: { channel: "Léa Cuisine" }, at: AT },
    ]);
  });

  it("says that the first synchronisation is running while none ended", () => {
    const view = connectionViewOf(connection({ lastSyncedAt: null }), true);
    expect(view?.details).toEqual([
      { key: "detail.first", values: { channel: "Léa Cuisine" }, at: null },
    ]);
  });

  it("adds the failure sentence, never the error code, from the first failure on", () => {
    const view = connectionViewOf(
      connection({ consecutiveFailures: 2, lastErrorCode: "quota_exceeded" }),
      true,
    );
    expect(view?.details.map((detail) => detail.key)).toEqual([
      "detail.connected",
      "detail.failures",
    ]);
    expect(JSON.stringify(view)).not.toContain("quota_exceeded");
  });

  it("offers « Actualiser », « Reconnecter » and « Déconnecter » on a partial connection", () => {
    expect(viewOf("partial_scopes")).toMatchObject({
      state: "partial",
      tone: "warning",
      connect: "reconnect",
      refresh: true,
      disconnect: true,
      readsScopes: true,
    });
  });

  it("asks a reconnection when Google requires it, with no refresh", () => {
    expect(viewOf("reauth_required")).toMatchObject({
      state: "reauth",
      connect: "reconnect",
      refresh: false,
      disconnect: true,
    });
  });

  it("leaves only « Reconnecter » after an access removed", () => {
    expect(viewOf("revoked")).toMatchObject({
      state: "revoked",
      tone: "error",
      connect: "reconnect",
      refresh: false,
      disconnect: false,
    });
  });

  it("leaves only the way out when YouTube does not answer or the connection is suspended", () => {
    expect(viewOf("external_unavailable")).toMatchObject({
      state: "unavailable",
      connect: null,
      refresh: false,
      disconnect: true,
    });
    expect(viewOf("suspended_by_admin")).toMatchObject({
      state: "suspended",
      connect: null,
      refresh: false,
      disconnect: true,
    });
  });

  it("names the channel by its name, else its handle, else not at all (SAEU-5: never its identifier)", () => {
    expect(channelOf(connection())).toBe("Léa Cuisine");
    expect(channelOf(connection({ externalDisplayName: null }))).toBe("@lea");
    expect(
      channelOf(
        connection({ externalDisplayName: null, externalHandle: null }),
      ),
    ).toBeNull();
  });

  it("says « Chaîne connectée » without a name when the channel has neither name nor handle (SAEU-5)", () => {
    const anonymous = { externalDisplayName: null, externalHandle: null };
    expect(connectionViewOf(connection(anonymous), true)?.details).toEqual([
      { key: "detail.connectedAnon", values: {}, at: AT },
    ]);
    expect(
      connectionViewOf(connection({ ...anonymous, lastSyncedAt: null }), true)
        ?.details,
    ).toEqual([{ key: "detail.firstAnon", values: {}, at: null }]);
  });
});

describe("the provider that is off, absent or on (modele §2)", () => {
  it("draws nothing, and no error, when there is no connection and the provider is off", () => {
    expect(connectionViewOf(null, false)).toBeNull();
    expect(
      connectionViewOf(connection({ status: "disconnected" }), false),
    ).toBeNull();
  });

  it("keeps the badge and the way out of an existing connection, with neither connect nor refresh", () => {
    expect(viewOf("connected", false)).toMatchObject({
      state: "connected",
      connect: null,
      refresh: false,
      disconnect: true,
    });
    expect(viewOf("partial_scopes", false)).toMatchObject({
      connect: null,
      readsScopes: false,
    });
  });

  it("offers a provider that is listed and enabled, and no other", () => {
    expect(isProviderOffered([provider("youtube", true)], "youtube")).toBe(
      true,
    );
    expect(isProviderOffered([provider("youtube", false)], "youtube")).toBe(
      false,
    );
    expect(isProviderOffered([provider("tiktok", true)], "youtube")).toBe(
      false,
    );
    expect(isProviderOffered([], "youtube")).toBe(false);
  });

  it("finds the connection of a line by its identifier and its network", () => {
    const own = connection();
    const other = connection({
      id: "11111111-1111-4111-8111-111111111111",
      socialAccountId: "22222222-2222-4222-8222-222222222222",
    });
    expect(connectionOfLine([other, own], LINE_ID, "youtube")).toBe(own);
    expect(connectionOfLine([other], LINE_ID, "youtube")).toBeNull();
    expect(connectionOfLine([own], LINE_ID, "tiktok")).toBeNull();
  });
});

describe("the scopes read before the departure (06 §1.2)", () => {
  it("lets the two scopes of the page through, in any order", () => {
    expect(areScopesRead([READONLY, ANALYTICS])).toBe(true);
    expect(areScopesRead([ANALYTICS])).toBe(true);
  });

  it("stops the departure when the API asks a scope that was not read", () => {
    expect(
      areScopesRead([READONLY, `${YOUTUBE_SCOPES.channel}.force-ssl`]),
    ).toBe(false);
    expect(areScopesRead([])).toBe(false);
  });

  it("reads each scope as a sentence, and links the three mentions of 06 §5.3 over https", () => {
    expect(SCOPE_READING_ORDER).toEqual(["scope.channel", "scope.analytics"]);
    expect(Object.keys(YOUTUBE_SCOPE_KEYS)).toEqual([READONLY, ANALYTICS]);
    for (const href of Object.values(YOUTUBE_LEGAL_LINKS)) {
      expect(href.startsWith("https://")).toBe(true);
    }
  });
});

describe("the wait before « Actualiser » (modele §2)", () => {
  it("waits until the date the API gives, dated, then frees the button", () => {
    const wait = waitAfterSync("2026-12-30T16:00:00.000Z");
    expect(wait?.dated).toBe(true);
    expect(isRefreshWaiting(wait, NOW)).toBe(true);
    expect(isRefreshWaiting(wait, new Date("2026-12-30T16:00:01.000Z"))).toBe(
      false,
    );
    expect(isRefreshWaiting(null, NOW)).toBe(false);
  });

  it("waits, with no date to say, after a refusal for pace", () => {
    const wait = waitAfterRateLimit(600, NOW);
    expect(wait?.dated).toBe(false);
    expect(wait?.until.toISOString()).toBe("2026-12-30T10:10:00.000Z");
    expect(isRefreshWaiting(wait, NOW)).toBe(true);
  });
});

describe("the return of the consent screen (modele §2, oauth_status)", () => {
  it("gives each status its sentence and its tone", () => {
    expect(oauthNoticeOf("connected")).toEqual({
      key: "connected",
      tone: "success",
    });
    expect(oauthNoticeOf("partial_scopes")).toEqual({
      key: "partial",
      tone: "warning",
    });
    expect(oauthNoticeOf("cancelled")).toEqual({
      key: "cancelled",
      tone: "info",
    });
    expect(oauthNoticeOf("external_account_already_linked")?.key).toBe(
      "linked",
    );
    expect(oauthNoticeOf("external_account_mismatch")?.key).toBe("linked");
    expect(oauthNoticeOf("account_type_ineligible")).toEqual({
      key: "ineligible",
      tone: "error",
    });
    expect(oauthNoticeOf("connection_limit_reached")?.key).toBe("limit");
    expect(oauthNoticeOf("social_provider_disabled")).toEqual({
      key: "disabled",
      tone: "info",
    });
  });

  it("says « réessayez » for every other status of the closed list, and nothing for a word outside it", () => {
    for (const status of [
      "oauth_state_mismatch",
      "rate_limited",
      "service_unavailable",
      "terms_acceptance_required",
    ]) {
      expect(oauthNoticeOf(status)).toEqual({ key: "retry", tone: "error" });
    }
    expect(oauthNoticeOf("<script>")).toBeNull();
    expect(oauthNoticeOf(null)).toBeNull();
  });

  it("keeps in step with the statuses the relay writes in the address", () => {
    expect([...OAUTH_STATUS_VALUES]).toEqual([...OAUTH_CALLBACK_STATUSES]);
  });

  it("takes the status out of the address and keeps the rest of it", () => {
    expect(withoutOAuthStatus("?oauth_status=connected")).toBe("");
    expect(
      withoutOAuthStatus("?step=3&network=youtube&oauth_status=partial_scopes"),
    ).toBe("?step=3&network=youtube");
    expect(withoutOAuthStatus("")).toBe("");
  });
});

// SAE-T7 (line 09): the states a read or a gesture of the block can end in (loading, error, offline, refusal, session
// lost), taken at the one place the hook reads them from: the calls through the relay, with a stubbed `fetch` and the
// real client. The hook maps `ok` to the badge, `unauthenticated` to the sign-out and anything else to « Réessayer »
// (read) or `social.failed` (gesture); the unit environment has no DOM to draw it (the browser cases are SAE-E2).
describe("the states of the reads and gestures of the block (SAE-T7)", () => {
  type Sent = { url: string; method: string };

  function stubFetch(
    status: number,
    payload: unknown,
    headers: Record<string, string> = {},
  ): Sent[] {
    const sent: Sent[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn((url: string, init: RequestInit) => {
        sent.push({ url, method: String(init.method) });
        return Promise.resolve(
          status === 204
            ? new Response(null, { status })
            : new Response(JSON.stringify(payload), {
                status,
                headers: { "content-type": "application/json", ...headers },
              }),
        );
      }),
    );
    return sent;
  }

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("stays unsettled while the read runs, then gives the badge the API's list (loading, then ready)", async () => {
    let answer: (response: Response) => void = () => undefined;
    vi.stubGlobal(
      "fetch",
      vi.fn(
        () =>
          new Promise<Response>((resolve) => {
            answer = resolve;
          }),
      ),
    );
    let settled = false;
    const reading = readSocialConnections().then((result) => {
      settled = true;
      return result;
    });
    await Promise.resolve();
    expect(settled).toBe(false);
    answer(
      new Response(
        JSON.stringify({
          connections: [connection()],
          providers: [provider("youtube", true)],
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      ),
    );
    const result = await reading;
    expect(result.kind).toBe("ok");
    if (result.kind === "ok") {
      const found = connectionOfLine(
        result.data.connections,
        LINE_ID,
        "youtube",
      );
      expect(
        connectionViewOf(
          found,
          isProviderOffered(result.data.providers, "youtube"),
        )?.state,
      ).toBe("connected");
    }
  });

  it("reads a server error, a network failure and an answer of another shape as a failure with no detail to show", async () => {
    stubFetch(500, { error: { code: "internal_error" } });
    expect(await readSocialConnections()).toEqual({
      kind: "failed",
      code: "internal_error",
      issues: [],
    });
    // offline: `fetch` itself rejects, nothing else is known
    vi.stubGlobal(
      "fetch",
      vi.fn(() => Promise.reject(new TypeError("Failed to fetch"))),
    );
    expect(await readSocialConnections()).toEqual({ kind: "failed" });
    for (const gesture of [
      () => requestSocialSync(CONNECTION_ID),
      () => startSocialOAuth("youtube", LINE_ID, "networks_hub"),
      () => disconnectSocialConnection(CONNECTION_ID),
    ]) {
      expect(await gesture()).toEqual({ kind: "failed" });
    }
    // 200 with a body that is not the list: refused by the schema, never drawn
    stubFetch(200, { connections: "none" });
    expect(await readSocialConnections()).toEqual({ kind: "failed" });
  });

  it("carries the refusal of a gesture (a code, a pace) and answers « nothing » to a disconnection", async () => {
    stubFetch(
      429,
      { error: { code: "rate_limited" } },
      { "retry-after": "120" },
    );
    const refused = await requestSocialSync(CONNECTION_ID);
    expect(refused).toMatchObject({
      kind: "failed",
      code: "rate_limited",
      retryAfterSeconds: 120,
    });
    const wait = waitAfterRateLimit(
      refused.kind === "failed" ? refused.retryAfterSeconds : undefined,
      NOW,
    );
    expect(wait?.dated).toBe(false);
    expect(wait?.until.getTime()).toBe(NOW.getTime() + 120_000);

    stubFetch(403, { error: { code: "social_provider_disabled" } });
    expect(
      await startSocialOAuth("youtube", LINE_ID, "profile_step3_network"),
    ).toMatchObject({ kind: "failed", code: "social_provider_disabled" });

    const sent = stubFetch(204, null);
    expect(await disconnectSocialConnection(CONNECTION_ID)).toEqual({
      kind: "ok",
      data: undefined,
    });
    expect(sent).toEqual([
      {
        url: `/api/v1/me/social/connections/${CONNECTION_ID}`,
        method: "DELETE",
      },
    ]);
  });

  it("tells a lost session on the read and on each gesture, which the hook turns into a sign-out and no message", async () => {
    stubFetch(401, { error: { code: "unauthenticated" } });
    for (const call of [
      () => readSocialConnections(),
      () => requestSocialSync(CONNECTION_ID),
      () => startSocialOAuth("youtube", LINE_ID, "networks_hub"),
      () => disconnectSocialConnection(CONNECTION_ID),
    ]) {
      expect(await call()).toEqual({ kind: "unauthenticated" });
    }
  });
});
