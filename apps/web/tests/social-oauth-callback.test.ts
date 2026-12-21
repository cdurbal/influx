// Social OAuth callback tests (docs/social-apis/02 §4.2, 03 RG-SA06/RG-SA11, SAB-06).
// Exercises the Next.js route handler through the real @influx/web-platform/relay against a
// loopback fake apps/api server (node:http on 127.0.0.1), plus handleSocialOAuthCallback edge cases.
import type { OAuthCompleteResponse } from "@influx/contracts/social";
import {
  createServer,
  type IncomingHttpHeaders,
  type IncomingMessage,
  type Server,
  type ServerResponse,
} from "node:http";
import type { AddressInfo } from "node:net";
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import * as callbackRoute from "@/app/api/social/oauth/[network]/callback/route";
import {
  handleSocialOAuthCallback,
  OAUTH_CALLBACK_STATUSES,
  resolveCallbackLocale,
} from "@/server/social-oauth-callback";

type Received = {
  method: string;
  url: string;
  headers: IncomingHttpHeaders;
  body: string;
};

type Handler = (request: IncomingMessage, response: ServerResponse) => void;

const SECRET = "web-oauth-callback-secret-0123456789abcdef";
const SECRET_CODE = "4/0A-secret-oauth-auth-code-999";
const SECRET_STATE = "opaque_csrf_state_token_9876543210";
const SESSION_COOKIE = "__Host-influx-session=session-secret-value";
const OAUTH_COOKIE = "__Host-influx-social-oauth=oauth-nonce-cookie-value";
const CLEAR_OAUTH_COOKIE =
  "__Host-influx-social-oauth=; Max-Age=0; Path=/; HttpOnly; Secure; SameSite=Lax";
const RAW_HANDLE = "@secret_creator_handle";

function buildConnection(
  status: "connected" | "partial_scopes",
): OAuthCompleteResponse["connection"] {
  return {
    id: "dddddddd-dddd-4ddd-8ddd-dddddddddddd",
    socialAccountId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
    networkCode: "youtube",
    externalAccountId: "UC_secret_channel_001",
    externalHandle: RAW_HANDLE,
    externalDisplayName: "Secret Creator Display",
    externalProfileUrl: "https://www.youtube.com/@secret_creator_handle",
    externalAccountType: "standard",
    status,
    grantedScopes: ["https://www.googleapis.com/auth/youtube.readonly"],
    missingScopes:
      status === "partial_scopes"
        ? ["https://www.googleapis.com/auth/yt-analytics.readonly"]
        : [],
    connectedAt: "2026-12-17T10:00:00.000Z",
    lastVerifiedAt: "2026-12-17T10:00:00.000Z",
    lastSyncedAt: null,
    nextSyncAt: "2026-12-18T10:00:00.000Z",
    disconnectedAt: null,
    consecutiveFailures: 0,
    lastErrorCode: null,
  };
}

let server: Server;
let apiUrl = "";
let received: Received[] = [];
let handler: Handler = (_req, res) => {
  res.writeHead(500);
  res.end();
};

beforeAll(async () => {
  server = createServer((request, response) => {
    const chunks: Buffer[] = [];
    request.on("data", (chunk: Buffer) => chunks.push(chunk));
    request.on("end", () => {
      received.push({
        method: request.method ?? "",
        url: request.url ?? "",
        headers: request.headers,
        body: Buffer.concat(chunks).toString("utf8"),
      });
      handler(request, response);
    });
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  apiUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

afterAll(async () => {
  server.closeAllConnections();
  await new Promise<void>((resolve) => server.close(() => resolve()));
});

beforeEach(() => {
  process.env.INFLUX_API_INTERNAL_URL = apiUrl;
  process.env.INFLUX_API_INTERNAL_SECRET = SECRET;
  received = [];
});

afterEach(() => {
  vi.restoreAllMocks();
});

function callRoute(
  network: string,
  query = "",
  headers: Record<string, string> = {},
): Promise<Response> {
  const url = `https://influxx-app.com/api/social/oauth/${network}/callback${query}`;
  return callbackRoute.GET(new Request(url, { method: "GET", headers }), {
    params: Promise.resolve({ network }),
  });
}

function expectSecurityRedirectHeaders(response: Response): void {
  expect(response.status).toBe(303);
  expect(response.headers.get("referrer-policy")).toBe("no-referrer");
  expect(response.headers.get("cache-control")).toBe("no-store");
  expect(response.headers.get("x-robots-tag")).toBe(
    "noindex, nofollow, noarchive",
  );
}

function expectNoSensitiveLeak(
  location: string | null,
  bodyText: string,
  extraForbidden: readonly string[] = [],
): void {
  const haystacks = [location ?? "", bodyText];
  for (const secret of [
    SECRET,
    SECRET_CODE,
    SECRET_STATE,
    SESSION_COOKIE,
    OAUTH_COOKIE,
    RAW_HANDLE,
    "UC_secret_channel_001",
    ...extraForbidden,
  ]) {
    for (const haystack of haystacks) {
      expect(haystack).not.toContain(secret);
    }
  }
}

describe("route metadata", () => {
  it("exports GET only on Node.js runtime without caching", () => {
    expect(Object.keys(callbackRoute).sort()).toEqual([
      "GET",
      "dynamic",
      "revalidate",
      "runtime",
    ]);
    expect(callbackRoute.runtime).toBe("nodejs");
    expect(callbackRoute.dynamic).toBe("force-dynamic");
    expect(callbackRoute.revalidate).toBe(0);
  });
});

describe("Accept-Language resolution", () => {
  it("resolves fr or en by q-value and falls back to fr", () => {
    expect(resolveCallbackLocale(null)).toBe("fr");
    expect(resolveCallbackLocale("")).toBe("fr");
    expect(resolveCallbackLocale("en")).toBe("en");
    expect(resolveCallbackLocale("en-US,en;q=0.9,fr;q=0.8")).toBe("en");
    expect(resolveCallbackLocale("fr-FR,fr;q=0.9,en;q=0.8")).toBe("fr");
    expect(resolveCallbackLocale("fr;q=0.4, en-GB;q=0.9")).toBe("en");
    expect(resolveCallbackLocale("es-ES,de;q=0.9,en;q=0.7")).toBe("en");
    expect(resolveCallbackLocale("en;q=0,fr;q=0.2")).toBe("fr");
    expect(resolveCallbackLocale("en;q=0")).toBe("fr");
    expect(resolveCallbackLocale("es-ES,de;q=0.9")).toBe("fr");
    expect(resolveCallbackLocale("en;q=invalid")).toBe("fr");
  });
});

describe("OAuth callback relay and 303 redirect", () => {
  it("forwards (code, state) via relay with same-origin header, drops extra query params, and redirects 303 to FR networks hub", async () => {
    handler = (_req, res) => {
      const payload: OAuthCompleteResponse = {
        outcome: "connected",
        returnContext: "networks_hub",
        connection: buildConnection("connected"),
      };
      res.writeHead(200, {
        "content-type": "application/json",
        "set-cookie": [CLEAR_OAUTH_COOKIE],
      });
      res.end(JSON.stringify(payload));
    };

    const response = await callRoute(
      "youtube",
      `?code=${encodeURIComponent(SECRET_CODE)}&state=${encodeURIComponent(SECRET_STATE)}&scope=https%3A%2F%2Fwww.googleapis.com%2Fauth%2Fyoutube.readonly&authuser=0&prompt=consent`,
      {
        cookie: `${SESSION_COOKIE}; ${OAUTH_COOKIE}`,
        "accept-language": "fr-FR,fr;q=0.9,en;q=0.8",
        "x-real-ip": "203.0.113.7",
        "user-agent": "Mozilla/5.0 TestBrowser",
        origin: "https://accounts.google.com",
        "sec-fetch-site": "cross-site",
        "x-forwarded-for": "198.51.100.1",
        authorization: "Bearer forged",
      },
    );

    expectSecurityRedirectHeaders(response);
    const location = response.headers.get("location");
    expect(location).toBe("/fr/compte/verifications?oauth_status=connected");
    expect(response.headers.getSetCookie()).toEqual([CLEAR_OAUTH_COOKIE]);

    const bodyText = await response.text();
    expect(bodyText).toBe("");
    expectNoSensitiveLeak(location, bodyText);

    expect(received).toHaveLength(1);
    expect(received[0]?.method).toBe("POST");
    expect(received[0]?.url).toBe("/v1/me/social/oauth/youtube/complete");
    expect(JSON.parse(received[0]?.body ?? "{}")).toEqual({
      code: SECRET_CODE,
      state: SECRET_STATE,
    });
    expect(received[0]?.headers).toMatchObject({
      "x-influx-internal": SECRET,
      "sec-fetch-site": "same-origin",
      "content-type": "application/json",
      accept: "application/json",
      cookie: `${SESSION_COOKIE}; ${OAUTH_COOKIE}`,
      "accept-language": "fr-FR,fr;q=0.9,en;q=0.8",
      "x-real-ip": "203.0.113.7",
      "client-user-agent": "Mozilla/5.0 TestBrowser",
    });
    expect(received[0]?.headers.origin).toBeUndefined();
    expect(received[0]?.headers["x-forwarded-for"]).toBeUndefined();
    expect(received[0]?.headers.authorization).toBeUndefined();
  });

  it("redirects partial_scopes with profile_step3_network to EN profile step 3 network path", async () => {
    handler = (_req, res) => {
      const payload: OAuthCompleteResponse = {
        outcome: "partial_scopes",
        returnContext: "profile_step3_network",
        connection: buildConnection("partial_scopes"),
      };
      res.writeHead(200, {
        "content-type": "application/json",
        "set-cookie": [CLEAR_OAUTH_COOKIE],
      });
      res.end(JSON.stringify(payload));
    };

    const response = await callRoute(
      "youtube",
      `?code=${encodeURIComponent(SECRET_CODE)}&state=${encodeURIComponent(SECRET_STATE)}`,
      {
        cookie: `${SESSION_COOKIE}; ${OAUTH_COOKIE}`,
        "accept-language": "en-US,en;q=0.9,fr;q=0.8",
      },
    );

    expectSecurityRedirectHeaders(response);
    const location = response.headers.get("location");
    expect(location).toBe(
      "/en/account/profile?step=3&network=youtube&oauth_status=partial_scopes",
    );
    expectNoSensitiveLeak(location, await response.text());
  });

  it("relays access_denied cancellation to profile_step3_network in FR when returnContext requests it", async () => {
    handler = (_req, res) => {
      const payload: OAuthCompleteResponse = {
        outcome: "cancelled",
        returnContext: "profile_step3_network",
        connection: null,
      };
      res.writeHead(200, {
        "content-type": "application/json",
        "set-cookie": [CLEAR_OAUTH_COOKIE],
      });
      res.end(JSON.stringify(payload));
    };

    const response = await callRoute(
      "youtube",
      `?error=access_denied&state=${encodeURIComponent(SECRET_STATE)}`,
      { cookie: `${SESSION_COOKIE}; ${OAUTH_COOKIE}` },
    );

    expectSecurityRedirectHeaders(response);
    expect(response.headers.get("location")).toBe(
      "/fr/compte/profil?step=3&network=youtube&oauth_status=cancelled",
    );
    expect(response.headers.getSetCookie()).toEqual([CLEAR_OAUTH_COOKIE]);
    expect(JSON.parse(received[0]?.body ?? "{}")).toEqual({
      error: "access_denied",
      state: SECRET_STATE,
    });
  });

  it("relays access_denied cancellation to networks_hub in EN", async () => {
    handler = (_req, res) => {
      const payload: OAuthCompleteResponse = {
        outcome: "cancelled",
        returnContext: "networks_hub",
        connection: null,
      };
      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify(payload));
    };

    const response = await callRoute(
      "youtube",
      `?error=access_denied&state=${encodeURIComponent(SECRET_STATE)}`,
      { "accept-language": "en" },
    );

    expectSecurityRedirectHeaders(response);
    expect(response.headers.get("location")).toBe(
      "/en/account/verifications?oauth_status=cancelled",
    );
  });

  it("never echoes raw provider error query string in Location when API rejects provider error", async () => {
    handler = (_req, res) => {
      res.writeHead(503, {
        "content-type": "application/json",
        "set-cookie": [CLEAR_OAUTH_COOKIE],
      });
      res.end(
        JSON.stringify({
          error: {
            code: "service_unavailable",
            message: "Service unavailable",
            requestId: "req-1",
          },
        }),
      );
    };

    const rawProviderError = "evil_provider_error_token";
    const response = await callRoute(
      "youtube",
      `?error=${rawProviderError}&state=${encodeURIComponent(SECRET_STATE)}`,
    );

    expectSecurityRedirectHeaders(response);
    const location = response.headers.get("location");
    expect(location).toBe(
      "/fr/compte/verifications?oauth_status=service_unavailable",
    );
    expectNoSensitiveLeak(location, await response.text(), [rawProviderError]);
  });
});

describe("Input validation before relay", () => {
  it.each(["twitter", "YouTube", "youtube ", "unknown", "../admin", ""])(
    "rejects invalid network code %s with 303 without calling relay",
    async (badNetwork) => {
      const response = await callRoute(
        badNetwork,
        `?code=${encodeURIComponent(SECRET_CODE)}&state=${encodeURIComponent(SECRET_STATE)}`,
        { "accept-language": "en" },
      );

      expectSecurityRedirectHeaders(response);
      expect(response.headers.get("location")).toBe(
        "/en/account/verifications?oauth_status=validation_failed",
      );
      expect(received).toEqual([]);
      expectNoSensitiveLeak(
        response.headers.get("location"),
        await response.text(),
      );
    },
  );

  it.each([
    ["missing query params", ""],
    ["missing state with code", `?code=${SECRET_CODE}`],
    ["missing state with error", "?error=access_denied"],
    ["state only without code or error", `?state=${SECRET_STATE}`],
    [
      "both code and error present",
      `?code=${SECRET_CODE}&error=access_denied&state=${SECRET_STATE}`,
    ],
    ["empty code", `?code=&state=${SECRET_STATE}`],
    ["empty state", `?code=${SECRET_CODE}&state=`],
    ["oversized state", `?code=${SECRET_CODE}&state=${"a".repeat(513)}`],
    ["duplicate code", `?code=a&code=b&state=${SECRET_STATE}`],
    ["duplicate state", `?code=${SECRET_CODE}&state=a&state=b`],
    [
      "duplicate error",
      `?error=access_denied&error=other&state=${SECRET_STATE}`,
    ],
  ])(
    "rejects invalid query (%s) without calling relay",
    async (_label, query) => {
      const response = await callRoute("youtube", query);

      expectSecurityRedirectHeaders(response);
      expect(response.headers.get("location")).toBe(
        "/fr/compte/verifications?oauth_status=validation_failed",
      );
      expect(received).toEqual([]);
      expectNoSensitiveLeak(
        response.headers.get("location"),
        await response.text(),
      );
    },
  );
});

describe("API error mapping and safety", () => {
  it("maps 400 oauth_state_mismatch and relays clearing __Host- cookie (CL-1, CL-2)", async () => {
    handler = (_req, res) => {
      res.writeHead(400, {
        "content-type": "application/json",
        "set-cookie": [CLEAR_OAUTH_COOKIE],
      });
      res.end(
        JSON.stringify({
          error: {
            code: "oauth_state_mismatch",
            message: "State mismatch",
            requestId: "req-2",
          },
        }),
      );
    };

    const response = await callRoute(
      "youtube",
      `?code=${encodeURIComponent(SECRET_CODE)}&state=${encodeURIComponent(SECRET_STATE)}`,
    );

    expectSecurityRedirectHeaders(response);
    expect(response.headers.get("location")).toBe(
      "/fr/compte/verifications?oauth_status=oauth_state_mismatch",
    );
    expect(response.headers.getSetCookie()).toEqual([CLEAR_OAUTH_COOKIE]);
  });

  it.each([
    [409, "external_account_already_linked", "external_account_already_linked"],
    [409, "external_account_mismatch", "external_account_mismatch"],
    [422, "account_type_ineligible", "account_type_ineligible"],
    [503, "social_provider_disabled", "social_provider_disabled"],
    [401, "unauthenticated", "unauthenticated"],
    [403, "terms_acceptance_required", "terms_acceptance_required"],
    [429, "rate_limited", "rate_limited"],
    [500, "internal_error", "service_unavailable"],
  ] as const)(
    "maps %i %s to oauth_status=%s",
    async (status, code, expectedStatus) => {
      handler = (_req, res) => {
        res.writeHead(status, { "content-type": "application/json" });
        res.end(
          JSON.stringify({
            error: { code, message: "Error", requestId: "req-3" },
          }),
        );
      };

      const response = await callRoute(
        "youtube",
        `?code=${encodeURIComponent(SECRET_CODE)}&state=${encodeURIComponent(SECRET_STATE)}`,
        { "accept-language": "en" },
      );

      expectSecurityRedirectHeaders(response);
      expect(response.headers.get("location")).toBe(
        `/en/account/verifications?oauth_status=${expectedStatus}`,
      );
      expect(OAUTH_CALLBACK_STATUSES).toContain(expectedStatus);
    },
  );

  it("maps detailed connection errors (account_not_found CL-3, connection_limit_reached RG-SA10)", async () => {
    handler = (_req, res) => {
      res.writeHead(404, { "content-type": "application/json" });
      res.end(
        JSON.stringify({
          error: {
            code: "not_found",
            message: "Not found",
            details: [{ path: "connection", issue: "account_not_found" }],
            requestId: "req-4",
          },
        }),
      );
    };
    const notFoundRes = await callRoute(
      "youtube",
      `?code=${encodeURIComponent(SECRET_CODE)}&state=${encodeURIComponent(SECRET_STATE)}`,
    );
    expect(notFoundRes.headers.get("location")).toBe(
      "/fr/compte/verifications?oauth_status=account_not_found",
    );

    handler = (_req, res) => {
      res.writeHead(409, { "content-type": "application/json" });
      res.end(
        JSON.stringify({
          error: {
            code: "conflict",
            message: "Conflict",
            details: [
              { path: "connection", issue: "connection_limit_reached" },
            ],
            requestId: "req-5",
          },
        }),
      );
    };
    const capRes = await callRoute(
      "youtube",
      `?code=${encodeURIComponent(SECRET_CODE)}&state=${encodeURIComponent(SECRET_STATE)}`,
    );
    expect(capRes.headers.get("location")).toBe(
      "/fr/compte/verifications?oauth_status=connection_limit_reached",
    );
  });

  it("maps upstream 502 / unreachable API and invalid JSON payloads to service_unavailable", async () => {
    const logged = vi.spyOn(console, "error").mockImplementation(() => {});
    process.env.INFLUX_API_INTERNAL_URL = "http://127.0.0.1:1";

    const downRes = await callRoute(
      "youtube",
      `?code=${encodeURIComponent(SECRET_CODE)}&state=${encodeURIComponent(SECRET_STATE)}`,
    );
    expectSecurityRedirectHeaders(downRes);
    expect(downRes.headers.get("location")).toBe(
      "/fr/compte/verifications?oauth_status=service_unavailable",
    );

    process.env.INFLUX_API_INTERNAL_URL = apiUrl;
    handler = (_req, res) => {
      res.writeHead(200, { "content-type": "application/json" });
      res.end("{not-json");
    };
    const badJsonRes = await callRoute(
      "youtube",
      `?code=${encodeURIComponent(SECRET_CODE)}&state=${encodeURIComponent(SECRET_STATE)}`,
    );
    expectSecurityRedirectHeaders(badJsonRes);
    expect(badJsonRes.headers.get("location")).toBe(
      "/fr/compte/verifications?oauth_status=service_unavailable",
    );

    handler = (_req, res) => {
      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify({ unexpected: true }));
    };
    const badSchemaRes = await callRoute(
      "youtube",
      `?code=${encodeURIComponent(SECRET_CODE)}&state=${encodeURIComponent(SECRET_STATE)}`,
    );
    expectSecurityRedirectHeaders(badSchemaRes);
    expect(badSchemaRes.headers.get("location")).toBe(
      "/fr/compte/verifications?oauth_status=service_unavailable",
    );

    const logOutput = logged.mock.calls.map((c) => String(c[0])).join(" ");
    expectNoSensitiveLeak(logOutput, logOutput);
  });

  it("refuses any Set-Cookie without __Host- prefix from relay", async () => {
    const logged = vi.spyOn(console, "error").mockImplementation(() => {});
    const response = await handleSocialOAuthCallback(
      new Request(
        `https://influxx-app.com/api/social/oauth/youtube/callback?code=${SECRET_CODE}&state=${SECRET_STATE}`,
      ),
      {
        network: "youtube",
        relay: async () =>
          new Response(
            JSON.stringify({
              outcome: "connected",
              returnContext: "networks_hub",
              connection: buildConnection("connected"),
            }),
            {
              status: 200,
              headers: {
                "content-type": "application/json",
                "set-cookie": "evil_cookie=1; Path=/",
              },
            },
          ),
      },
    );

    expectSecurityRedirectHeaders(response);
    expect(response.headers.get("location")).toBe(
      "/fr/compte/verifications?oauth_status=service_unavailable",
    );
    expect(response.headers.getSetCookie()).toEqual([]);
    expect(logged).toHaveBeenCalledOnce();
  });

  it("handles a thrown relay error cleanly without leaking OAuth parameters", async () => {
    const logged = vi.spyOn(console, "error").mockImplementation(() => {});
    const response = await handleSocialOAuthCallback(
      new Request(
        `https://influxx-app.com/api/social/oauth/youtube/callback?code=${SECRET_CODE}&state=${SECRET_STATE}`,
        { headers: { cookie: SESSION_COOKIE } },
      ),
      {
        network: "youtube",
        relay: async () => {
          throw new Error(`boom ${SECRET_CODE}`);
        },
      },
    );

    expectSecurityRedirectHeaders(response);
    expect(response.headers.get("location")).toBe(
      "/fr/compte/verifications?oauth_status=service_unavailable",
    );
    const logOutput = logged.mock.calls.map((c) => String(c[0])).join(" ");
    expectNoSensitiveLeak(logOutput, logOutput);
  });
});
