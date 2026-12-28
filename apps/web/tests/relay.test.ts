// Relay conditions PP-2 to PP-11, against a FAKE apps/api (node:http on 127.0.0.1), never the real
// API (docs/mvp/03-matrice-des-droits-et-rls.md §6.4, docs/mvp/18 T7, docs/mvp/21 §4 J1-H).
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
import * as route from "@/app/api/[...path]/route";
import * as health from "@/app/health/route";
import { relay } from "@influx/web-platform/relay";

type Received = {
  method: string;
  url: string;
  headers: IncomingHttpHeaders;
  body: Buffer;
};

type Handler = (request: IncomingMessage, response: ServerResponse) => void;

const SECRET = "web-relay-secret-for-tests-0123456789abcdef";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

const answerOk: Handler = (_request, response) => {
  response.writeHead(200, { "content-type": "application/json" });
  response.end(JSON.stringify({ status: "ok" }));
};

let server: Server;
let apiUrl = "";
let received: Received[] = [];
let handler: Handler = answerOk;

beforeAll(async () => {
  server = createServer((request, response) => {
    const chunks: Buffer[] = [];
    request.on("data", (chunk: Buffer) => chunks.push(chunk));
    request.on("end", () => {
      received.push({
        method: request.method ?? "",
        url: request.url ?? "",
        headers: request.headers,
        body: Buffer.concat(chunks),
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
  handler = answerOk;
});

afterEach(() => {
  vi.restoreAllMocks();
});

function call(path: string, init?: RequestInit): Promise<Response> {
  return relay(new Request(`http://localhost:3000${path}`, init));
}

async function expectRefusal(
  response: Response,
  status: number,
  code: string,
): Promise<void> {
  expect(response.status).toBe(status);
  expect(response.headers.get("cache-control")).toBe("no-store");
  const body = (await response.json()) as {
    error: { code: string; message: string; requestId: string };
  };
  expect(Object.keys(body.error).sort()).toEqual([
    "code",
    "message",
    "requestId",
  ]);
  expect(body.error.code).toBe(code);
  expect(body.error.requestId).toMatch(UUID);
}

describe("forwarding", () => {
  it("forwards /api/v1/… to /v1/… on the configured base, with the internal secret (PP-1, PP-8)", async () => {
    const response = await call("/api/v1/status?page=2");
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ status: "ok" });
    expect(received).toHaveLength(1);
    expect(received[0]?.method).toBe("GET");
    expect(received[0]?.url).toBe("/v1/status?page=2");
    expect(received[0]?.headers["x-influx-internal"]).toBe(SECRET);
  });

  it("forwards a body byte for byte, never interpreted", async () => {
    const payload = JSON.stringify({ email: "someone@example.com" });
    await call("/api/v1/echo", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: payload,
    });
    expect(received[0]?.body.toString("utf8")).toBe(payload);
    expect(received[0]?.headers["content-type"]).toBe("application/json");
  });
});

describe("PP-2: raw path, any % refused, never decoded (21 J1-J R1)", () => {
  it.each([
    "/api/v1/../admin",
    "/api/v1/%2e%2e/admin",
    "/api/v1/%2e%2e%2fadmin",
    "/api/v1//status",
    "/api/v1/a%5Cb",
    "/api/v1/a%3Ab",
    "/api/v1/a@evil",
    "/api/v1/https%3A%2F%2Fevil.tld%2F",
    "/api/v1/api.internal%40evil.tld",
    "/api/v1/status.json",
    "/api/v1/%E0%A4%A",
    "/api/v2/status",
    "/api/health",
    `/api/v1/${"a".repeat(201)}`,
    // Would decode to an allowed path: refused all the same, a "%" is never read (R1).
    "/api/v1/%73tatus",
    "/api/v1/bo%2Fx",
    "/api/v1/status%20",
    "/api/v1/a%2541",
  ])("refuses %s with 404, without calling apps/api", async (path) => {
    await expectRefusal(await call(path), 404, "not_found");
    expect(received).toEqual([]);
  });

  it("forwards an allowed raw path unchanged", async () => {
    await call("/api/v1/bo/Some_path-1/x");
    expect(received[0]?.url).toBe("/v1/bo/Some_path-1/x");
  });
});

describe("PP-3: five methods only", () => {
  it.each(["HEAD", "OPTIONS"])("refuses %s with 404", async (method) => {
    const response = await call("/api/v1/status", { method });
    expect(response.status).toBe(404);
    expect(received).toEqual([]);
  });

  it("exports GET, POST, PATCH, PUT and DELETE only, never cached (PP-11)", () => {
    expect(Object.keys(route).sort()).toEqual(
      [
        "DELETE",
        "GET",
        "PATCH",
        "POST",
        "PUT",
        "dynamic",
        "revalidate",
        "runtime",
      ].sort(),
    );
    expect(route.dynamic).toBe("force-dynamic");
    expect(route.revalidate).toBe(0);
    expect(route.runtime).toBe("nodejs");
  });
});

describe("PP-5: allow-list of request headers (21 J1-J A4)", () => {
  it("forwards the eight allowed headers and drops every other one", async () => {
    await call("/api/v1/status", {
      method: "POST",
      headers: {
        cookie: "__Host-influx-session=abc",
        "content-type": "application/json",
        accept: "application/json",
        "accept-language": "fr-FR",
        "idempotency-key": "key-1",
        origin: "https://influxx-app.com",
        "sec-fetch-site": "same-origin",
        "brevo-webhook-token": "header-token",
        "x-middleware-subrequest": "middleware",
        "x-forwarded-host": "evil.tld",
        "x-forwarded-for": "203.0.113.7",
        "x-influx-internal": "forged-by-the-client",
        authorization: "Bearer token",
        "sec-fetch-dest": "document",
        "x-custom": "value",
      },
      body: "{}",
    });
    const headers = received[0]?.headers ?? {};
    expect(headers).toMatchObject({
      cookie: "__Host-influx-session=abc",
      "content-type": "application/json",
      accept: "application/json",
      "accept-language": "fr-FR",
      "idempotency-key": "key-1",
      origin: "https://influxx-app.com",
      "sec-fetch-site": "same-origin",
      "brevo-webhook-token": "header-token",
      "x-influx-internal": SECRET,
    });
    for (const dropped of [
      "x-middleware-subrequest",
      "x-forwarded-host",
      "x-forwarded-for",
      "authorization",
      "sec-fetch-dest",
      "x-custom",
    ]) {
      expect(headers[dropped], dropped).toBeUndefined();
    }
  });
});

// EC-12 (J7 decision 1, commit 3): the Brevo webhook reaches apps/api through this relay, with no
// logic of its own: the path token passes PP-2 as any segment, the header token is one more name
// of the PP-5 list, the address goes through PP-6. apps/api decides (route, ranges, tokens).
describe("EC-12: the Brevo webhook through the relay (18 T7, J7 commit 3)", () => {
  // 43 base64url characters, "-" and "_" included: the shape of BREVO_WEBHOOK_PATH_TOKEN_*.
  const PATH_TOKEN = "Ab3-_x9QzR7kLmN2pV8wYt4uHc6eJf1oGs5iDn0aB_c";
  const EVENT = JSON.stringify({
    event: "unsubscribed",
    ts_event: 1_760_000_000,
    email: "relay-webhook@example.test",
  });

  it("forwards a server-to-server POST unchanged: path token, header token, address, body", async () => {
    expect(PATH_TOKEN).toHaveLength(43);
    const response = await call(`/api/v1/webhooks/brevo/${PATH_TOKEN}`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "brevo-webhook-token": "brevo-header-token-value",
        "x-real-ip": "1.179.112.10",
        "user-agent": "Brevo/1.0",
      },
      body: EVENT,
    });
    expect(response.status).toBe(200);
    const request = received[0];
    expect(request?.method).toBe("POST");
    expect(request?.url).toBe(`/v1/webhooks/brevo/${PATH_TOKEN}`);
    expect(request?.body.toString("utf8")).toBe(EVENT);
    expect(request?.headers).toMatchObject({
      "brevo-webhook-token": "brevo-header-token-value",
      "x-real-ip": "1.179.112.10",
      "x-influx-internal": SECRET,
      "content-type": "application/json",
    });
    // Nothing is added for the A4 check: apps/api applies its closed exception, the relay none.
    expect(request?.headers.origin).toBeUndefined();
    expect(request?.headers["sec-fetch-site"]).toBeUndefined();
  });

  it("relays the 404 of apps/api as is, for a refused token as for an unknown route", async () => {
    handler = (_request, response) => {
      response.writeHead(404, { "content-type": "application/json" });
      response.end(
        JSON.stringify({
          error: { code: "not_found", message: "Not found", requestId: "r" },
        }),
      );
    };
    const response = await call(`/api/v1/webhooks/brevo/${PATH_TOKEN}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: EVENT,
    });
    expect(response.status).toBe(404);
    expect(response.headers.get("x-robots-tag")).toBe(
      "noindex, nofollow, noarchive",
    );
  });

  it.each([
    [
      "an encoded token",
      `/api/v1/webhooks/brevo/${PATH_TOKEN.slice(0, 40)}%41`,
    ],
    ["a dotted token", `/api/v1/webhooks/brevo/${PATH_TOKEN.slice(0, 40)}.aa`],
    ["a token with a colon", `/api/v1/webhooks/brevo/a:${PATH_TOKEN}`],
  ])(
    "refuses %s with 404, without calling apps/api (PP-2)",
    async (_case, path) => {
      const response = await call(path, { method: "POST", body: EVENT });
      await expectRefusal(response, 404, "not_found");
      expect(received).toHaveLength(0);
    },
  );

  it("never writes the path token nor the header token in its log line", async () => {
    const logged = vi.spyOn(console, "error").mockImplementation(() => {});
    process.env.INFLUX_API_INTERNAL_URL = "http://127.0.0.1:1";
    const response = await call(`/api/v1/webhooks/brevo/${PATH_TOKEN}`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "brevo-webhook-token": "brevo-header-token-value",
      },
      body: EVENT,
    });
    await expectRefusal(response, 502, "service_unavailable");
    const lines = logged.mock.calls.map((call) => String(call[0])).join(" ");
    expect(lines).toContain("requestId");
    for (const value of [
      PATH_TOKEN,
      "brevo-header-token-value",
      "relay-webhook@example.test",
      "webhooks",
    ]) {
      expect(lines, value).not.toContain(value);
    }
  });
});

// C-2 (end-of-J1 security review, 21 J1-J): the origin check of apps/api reads `origin` and
// `sec-fetch-site` only (03 §6.4 A4). What Node's fetch does to the forwarded request is checked
// here, and run by CI under Node 24, the production runtime (job `relay-node-24`).
describe("C-2: what Node's fetch changes on the way to apps/api", () => {
  it("sets sec-fetch-mode: cors, and leaves origin and sec-fetch-site untouched", async () => {
    await call("/api/v1/status", {
      method: "POST",
      headers: {
        origin: "https://influxx-app.com",
        "sec-fetch-site": "same-origin",
        "sec-fetch-mode": "navigate",
      },
      body: "{}",
    });
    const headers = received[0]?.headers ?? {};
    expect(headers.origin).toBe("https://influxx-app.com");
    expect(headers["sec-fetch-site"]).toBe("same-origin");
    expect(headers["sec-fetch-mode"]).toBe("cors");
  });

  it("adds neither origin nor sec-fetch-site when the browser sent none", async () => {
    await call("/api/v1/status", { method: "POST", body: "{}" });
    const headers = received[0]?.headers ?? {};
    expect(headers.origin).toBeUndefined();
    expect(headers["sec-fetch-site"]).toBeUndefined();
  });

  it("forwards a cross-site write as such, for apps/api to refuse", async () => {
    await call("/api/v1/status", {
      method: "DELETE",
      headers: {
        origin: "https://evil.example",
        "sec-fetch-site": "cross-site",
      },
    });
    const headers = received[0]?.headers ?? {};
    expect(headers.origin).toBe("https://evil.example");
    expect(headers["sec-fetch-site"]).toBe("cross-site");
  });
});

describe("PP-6: client address from x-real-ip only (03 §6.4 A5, EC-21)", () => {
  it.each(["203.0.113.7", "2001:db8::1", "::ffff:203.0.113.7"])(
    "forwards a well-formed x-real-ip %s under x-real-ip",
    async (address) => {
      await call("/api/v1/status", { headers: { "x-real-ip": address } });
      expect(received[0]?.headers["x-real-ip"]).toBe(address);
    },
  );

  it.each([
    "203.0.113.7, 198.51.100.1",
    "evil.tld",
    "203.0.113.7<script>",
    "1".repeat(46),
    "1",
  ])("drops an x-real-ip of invalid form: %s", async (address) => {
    await call("/api/v1/status", { headers: { "x-real-ip": address } });
    expect(received[0]?.headers["x-real-ip"]).toBeUndefined();
  });

  it("never reads nor forwards x-forwarded-for, even without x-real-ip", async () => {
    await call("/api/v1/status", {
      headers: { "x-forwarded-for": "203.0.113.7, 198.51.100.1" },
    });
    const headers = received[0]?.headers ?? {};
    expect(headers["x-forwarded-for"]).toBeUndefined();
    expect(headers["x-real-ip"]).toBeUndefined();
  });

  it("keeps x-real-ip as the only source when both headers are sent", async () => {
    await call("/api/v1/status", {
      headers: {
        "x-real-ip": "198.51.100.1",
        "x-forwarded-for": "203.0.113.7",
      },
    });
    const headers = received[0]?.headers ?? {};
    expect(headers["x-real-ip"]).toBe("198.51.100.1");
    expect(headers["x-forwarded-for"]).toBeUndefined();
  });
});

// 05 Q14 (decision of 2026-09-27, point 1 and point 7): the browser's agent reaches apps/api
// under client-user-agent, only in the admitted shape, never under its own name.
describe("PP-5: user-agent relayed as client-user-agent (05 Q14)", () => {
  const AGENT =
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36";

  it("forwards a well-formed agent under client-user-agent, unchanged", async () => {
    await call("/api/v1/status", { headers: { "user-agent": AGENT } });
    expect(received[0]?.headers["client-user-agent"]).toBe(AGENT);
  });

  it("forwards an agent of exactly 512 characters, never truncated", async () => {
    const agent = AGENT.padEnd(512, "x");
    await call("/api/v1/status", { headers: { "user-agent": agent } });
    expect(received[0]?.headers["client-user-agent"]).toBe(agent);
  });

  it.each([
    ["513 characters", AGENT.padEnd(513, "x")],
    ["a tab", `${AGENT}\tAfterTab`],
    ["a DEL", `${AGENT}\x7F`],
    ["a non-ASCII byte", `${AGENT} é`],
    ["an empty value", ""],
  ])("forwards nothing for an agent with %s", async (_case, agent) => {
    await call("/api/v1/status", { headers: { "user-agent": agent } });
    expect(received[0]?.headers["client-user-agent"]).toBeUndefined();
  });

  it("replaces a client-user-agent sent by the browser with the checked agent", async () => {
    await call("/api/v1/status", {
      headers: { "user-agent": AGENT, "client-user-agent": "forged-agent" },
    });
    expect(received[0]?.headers["client-user-agent"]).toBe(AGENT);
  });

  it("never forwards a client-user-agent sent by the browser alone", async () => {
    await call("/api/v1/status", {
      headers: { "client-user-agent": "forged-agent" },
    });
    expect(received[0]?.headers["client-user-agent"]).toBeUndefined();
  });

  it("never forwards user-agent under its own name: apps/api gets the relay's own", async () => {
    await call("/api/v1/status", { headers: { "user-agent": AGENT } });
    expect(received[0]?.headers["user-agent"]).not.toBe(AGENT);
  });
});

describe("PP-7: request identifier", () => {
  it("generates the audit identifier and keeps the client's apart", async () => {
    await call("/api/v1/status", {
      headers: { "x-request-id": "client-chosen-id" },
    });
    const headers = received[0]?.headers ?? {};
    expect(headers["x-request-id"]).toMatch(UUID);
    expect(headers["x-request-id"]).not.toBe("client-chosen-id");
    expect(headers["client-request-id"]).toBe("client-chosen-id");
  });

  it("drops a client identifier that is not short and plain", async () => {
    await call("/api/v1/status", {
      headers: { "x-request-id": "a bé".padEnd(200, "x") },
    });
    expect(received[0]?.headers["client-request-id"]).toBeUndefined();
  });
});

describe("PP-9: body size and delay", () => {
  // D80: 2 MiB, the raw bytes of a logo (jalons/l2b/stockage.md §3).
  it("forwards a body of exactly 2 MiB", async () => {
    await call("/api/v1/upload", {
      method: "POST",
      body: "x".repeat(2_097_152),
    });
    expect(received[0]?.body.byteLength).toBe(2_097_152);
  });

  it("refuses a body over 2 MiB with 413, without calling apps/api", async () => {
    const response = await call("/api/v1/upload", {
      method: "POST",
      body: "x".repeat(2_097_153),
    });
    await expectRefusal(response, 413, "payload_too_large");
    expect(received).toEqual([]);
  });

  // D82 (1): 8 MiB on the deposit of a piece of verification, and there only.
  const evidencePath =
    "/api/v1/me/verification/requests/0d6c1b9e-3f7a-4c52-9a1e-6b2f8d4c7e10/evidence";

  it("forwards 8 MiB exactly on the deposit of a piece, refuses one byte more", async () => {
    await call(evidencePath, {
      method: "PUT",
      body: "x".repeat(8_388_608),
    });
    expect(received[0]?.body.byteLength).toBe(8_388_608);
    const over = await call(evidencePath, {
      method: "PUT",
      body: "x".repeat(8_388_609),
    });
    await expectRefusal(over, 413, "payload_too_large");
    expect(received).toHaveLength(1);
  });

  // D82 (7): 8 MiB on the deposit of a visual of the portfolio too, its query left out of the path.
  const portfolioPath = "/api/v1/me/creator-profile/portfolio";

  it("forwards 8 MiB exactly on the deposit of a visual, a replacement included, refuses one byte more", async () => {
    for (const path of [
      portfolioPath,
      `${portfolioPath}?replaces=0d6c1b9e-3f7a-4c52-9a1e-6b2f8d4c7e10`,
    ]) {
      await call(path, { method: "PUT", body: "x".repeat(8_388_608) });
    }
    expect(received.map((request) => request.body.byteLength)).toEqual([
      8_388_608, 8_388_608,
    ]);
    const over = await call(portfolioPath, {
      method: "PUT",
      body: "x".repeat(8_388_609),
    });
    await expectRefusal(over, 413, "payload_too_large");
    expect(received).toHaveLength(2);
  });

  // D99 (RUG fix-11): 8 MiB on the deposit of a photo of a campaign, and there only.
  const photosPath =
    "/api/v1/me/campaigns/0d6c1b9e-3f7a-4c52-9a1e-6b2f8d4c7e10/photos";

  it("forwards 8 MiB exactly on the deposit of a photo of a campaign, refuses one byte more", async () => {
    await call(photosPath, { method: "PUT", body: "x".repeat(8_388_608) });
    expect(received[0]?.body.byteLength).toBe(8_388_608);
    const over = await call(photosPath, {
      method: "PUT",
      body: "x".repeat(8_388_609),
    });
    await expectRefusal(over, 413, "payload_too_large");
    expect(received).toHaveLength(1);
  });

  // L4I (line 05): 8 MiB on the deposit of a document of a thread, member or agent, and there only.
  const documentsPath =
    "/api/v1/me/conversations/0d6c1b9e-3f7a-4c52-9a1e-6b2f8d4c7e10/documents";

  it.each([documentsPath, documentsPath.replace("/me/", "/bo/")])(
    "forwards 8 MiB exactly on the deposit of a document (%s), refuses one byte more",
    async (path) => {
      await call(`${path}?channel=common&label=brief&key=abc`, {
        method: "PUT",
        body: "x".repeat(8_388_608),
      });
      expect(received[0]?.body.byteLength).toBe(8_388_608);
      const over = await call(path, {
        method: "PUT",
        body: "x".repeat(8_388_609),
      });
      await expectRefusal(over, 413, "payload_too_large");
      expect(received).toHaveLength(1);
    },
  );

  it("keeps 2 MiB for the other methods and paths around the documents", async () => {
    for (const [method, path] of [
      ["POST", documentsPath],
      ["GET", documentsPath],
      ["PUT", `${documentsPath}/0d6c1b9e-3f7a-4c52-9a1e-6b2f8d4c7e10`],
      ["PUT", documentsPath.replace("/documents", "")],
      ["PUT", documentsPath.replace("0d6c1b9e", "0D6C1B9E")],
      ["PUT", documentsPath.replace("/me/", "/x/")],
    ] as const) {
      const response = await call(path, {
        method,
        body: method === "GET" ? undefined : "x".repeat(2_097_153),
      });
      if (method !== "GET") {
        await expectRefusal(response, 413, "payload_too_large");
      }
    }
    expect(received.map((entry) => entry.method)).toEqual(["GET"]);
  });

  it("forwards the comment and the file name of a document when they are plain, and drops them otherwise", async () => {
    await call(documentsPath, {
      method: "PUT",
      headers: {
        "x-influx-document-comment": "Fond%20de%20page%20%C3%A9t%C3%A9",
        "x-influx-document-filename": "photo_1.final-v2~.png",
        "x-influx-document-other": "dropped",
      },
      body: "x",
    });
    expect(received[0]?.headers["x-influx-document-comment"]).toBe(
      "Fond%20de%20page%20%C3%A9t%C3%A9",
    );
    expect(received[0]?.headers["x-influx-document-filename"]).toBe(
      "photo_1.final-v2~.png",
    );
    expect(received[0]?.headers["x-influx-document-other"]).toBeUndefined();
    await call(documentsPath, {
      method: "PUT",
      headers: {
        "x-influx-document-comment": "a b",
        "x-influx-document-filename": "x".repeat(6001),
      },
      body: "x",
    });
    expect(received[1]?.headers["x-influx-document-comment"]).toBeUndefined();
    expect(received[1]?.headers["x-influx-document-filename"]).toBeUndefined();
  });

  it("keeps 2 MiB for any other method or path, an uppercase identifier included", async () => {
    for (const [method, path] of [
      ["POST", evidencePath],
      ["PATCH", evidencePath],
      ["PUT", `${evidencePath}/0d6c1b9e-3f7a-4c52-9a1e-6b2f8d4c7e10`],
      ["PUT", "/api/v1/me/brand-profile/logo"],
      ["PUT", evidencePath.toUpperCase().replace("/API/V1/", "/api/v1/")],
      ["POST", portfolioPath],
      ["PUT", `${portfolioPath}/order`],
      ["PATCH", `${portfolioPath}/0d6c1b9e-3f7a-4c52-9a1e-6b2f8d4c7e10`],
      ["POST", photosPath],
      ["PUT", `${photosPath}/0d6c1b9e-3f7a-4c52-9a1e-6b2f8d4c7e10`],
      ["PUT", photosPath.replace("/photos", "")],
      ["PUT", photosPath.replace("0d6c1b9e", "0D6C1B9E")],
    ] as const) {
      const response = await call(path, {
        method,
        body: "x".repeat(2_097_153),
      });
      await expectRefusal(response, 413, "payload_too_large");
    }
    expect(received).toEqual([]);
  });

  it("waits 10 s at most for apps/api, then answers 502 (T-1, no real wait)", async () => {
    const logged = vi.spyOn(console, "error").mockImplementation(() => {});
    // The 10 s timer is replaced by a signal that the fake apps/api aborts once it holds the
    // request: the test checks the delay asked for, and what happens when it expires.
    const expiry = new AbortController();
    const timeout = vi
      .spyOn(AbortSignal, "timeout")
      .mockReturnValue(expiry.signal);
    handler = () => {
      expiry.abort(new DOMException("The delay expired", "TimeoutError"));
      // Never answers.
    };
    const response = await call("/api/v1/slow");
    expect(timeout).toHaveBeenCalledExactlyOnceWith(10_000);
    await expectRefusal(response, 502, "service_unavailable");
    expect(received).toHaveLength(1);
    expect(logged).toHaveBeenCalledOnce();
  });

  it("answers 502 when apps/api is unreachable, and logs without the URL", async () => {
    const logged = vi.spyOn(console, "error").mockImplementation(() => {});
    process.env.INFLUX_API_INTERNAL_URL = "http://127.0.0.1:1";
    const response = await call("/api/v1/status?email=someone@example.com");
    await expectRefusal(response, 502, "service_unavailable");
    const line = String(logged.mock.calls[0]?.[0]);
    expect(line).toContain("requestId");
    expect(line).not.toContain("someone@example.com");
    expect(line).not.toContain("127.0.0.1");
  });

  it("answers 502 when its configuration is missing, and logs which variable (R3)", async () => {
    const logged = vi.spyOn(console, "error").mockImplementation(() => {});
    delete process.env.INFLUX_API_INTERNAL_SECRET;
    await expectRefusal(
      await call("/api/v1/status"),
      502,
      "service_unavailable",
    );
    expect(received).toEqual([]);
    const line = JSON.parse(String(logged.mock.calls[0]?.[0])) as Record<
      string,
      unknown
    >;
    expect(line).toMatchObject({
      error: "ServerConfigError",
      message: "INFLUX_API_INTERNAL_SECRET is required",
    });
  });

  it("refuses a secret that still holds the CHANGE_ME placeholder, without quoting it (R4)", async () => {
    const logged = vi.spyOn(console, "error").mockImplementation(() => {});
    const placeholder = "CHANGE_ME".padEnd(40, "z");
    process.env.INFLUX_API_INTERNAL_SECRET = placeholder;
    await expectRefusal(
      await call("/api/v1/status"),
      502,
      "service_unavailable",
    );
    expect(received).toEqual([]);
    const line = String(logged.mock.calls[0]?.[0]);
    expect(line).toContain(
      "INFLUX_API_INTERNAL_SECRET must not contain the CHANGE_ME placeholder",
    );
    expect(line).not.toContain(placeholder);
  });
});

describe("R2: GET and DELETE bodies are ignored (21 J1-J)", () => {
  it("forwards a GET that arrives with a body, without the body, and logs nothing", async () => {
    const logged = vi.spyOn(console, "error").mockImplementation(() => {});
    // A Request cannot be built as GET with a body: the method is overridden on a POST.
    const request = new Request("http://localhost:3000/api/v1/status", {
      method: "POST",
      body: JSON.stringify({ ignored: true }),
    });
    Object.defineProperty(request, "method", { value: "GET" });
    const response = await relay(request);
    expect(response.status).toBe(200);
    expect(received[0]?.method).toBe("GET");
    expect(received[0]?.body.byteLength).toBe(0);
    expect(logged).not.toHaveBeenCalled();
  });

  it("forwards a DELETE without its body", async () => {
    const logged = vi.spyOn(console, "error").mockImplementation(() => {});
    const response = await call("/api/v1/items/42", {
      method: "DELETE",
      body: "x".repeat(2_000_000),
    });
    expect(response.status).toBe(200);
    expect(received[0]?.method).toBe("DELETE");
    expect(received[0]?.body.byteLength).toBe(0);
    expect(logged).not.toHaveBeenCalled();
  });
});

describe("PP-4, PP-10, PP-11: the answer", () => {
  it("relays a redirect as is, without following it (PP-4)", async () => {
    handler = (_request, response) => {
      response.writeHead(302, { location: `${apiUrl}/v1/elsewhere` });
      response.end();
    };
    const response = await call("/api/v1/moved");
    expect(response.status).toBe(302);
    expect(response.headers.get("location")).toBe(`${apiUrl}/v1/elsewhere`);
    expect(received).toHaveLength(1);
  });

  it("relays several Set-Cookie headers verbatim (PP-10)", async () => {
    const cookies = [
      "__Host-influx-session=abc; Path=/; Secure; HttpOnly; SameSite=Lax; Partitioned",
      "__Host-influx-flow=def; Path=/; Secure; HttpOnly; SameSite=Strict; Priority=High",
    ];
    handler = (_request, response) => {
      response.writeHead(200, {
        "content-type": "application/json",
        "set-cookie": cookies,
      });
      response.end("{}");
    };
    const response = await call("/api/v1/session");
    expect(response.headers.getSetCookie()).toEqual(cookies);
  });

  it("refuses the whole answer when a cookie is not a __Host- cookie (PP-10)", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    handler = (_request, response) => {
      response.writeHead(200, {
        "set-cookie": ["__Host-ok=1; Path=/; Secure", "session=2; Path=/"],
      });
      response.end("{}");
    };
    const response = await call("/api/v1/session");
    await expectRefusal(response, 502, "service_unavailable");
    expect(response.headers.getSetCookie()).toEqual([]);
  });

  it("relays allowed headers only, and forces no-store and noindex (PP-11)", async () => {
    handler = (_request, response) => {
      response.writeHead(429, {
        "content-type": "application/json",
        "retry-after": "30",
        "cache-control": "public, max-age=3600",
        "x-powered-by": "fastify",
        "server-timing": "db;dur=12",
        "x-internal-host": "api.railway.internal",
      });
      response.end(JSON.stringify({ error: { code: "rate_limited" } }));
    };
    const response = await call("/api/v1/status");
    expect(response.status).toBe(429);
    expect(response.headers.get("content-type")).toBe("application/json");
    expect(response.headers.get("retry-after")).toBe("30");
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(response.headers.get("x-robots-tag")).toBe(
      "noindex, nofollow, noarchive",
    );
    for (const dropped of [
      "x-powered-by",
      "server-timing",
      "x-internal-host",
    ]) {
      expect(response.headers.get(dropped), dropped).toBeNull();
    }
  });
});

// EC-22 (02 §20.10): the public health route of web, from GET /v1/status through the relay.
describe("GET /health of web (EC-22)", () => {
  // J9S-6: the route keeps the answer of /v1/status 5 s. Each case starts a clean window: the clock
  // (Date only, the sockets keep their timers) moves a minute ahead of the previous case.
  let clock = Date.UTC(2026, 9, 31, 12, 0, 0);
  beforeEach(() => {
    clock += 60_000;
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(clock);
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  function probe(headers: Record<string, string> = {}): Promise<Response> {
    return health.GET(
      new Request("http://localhost:3000/health", { method: "GET", headers }),
    );
  }

  it("is never cached, rendered at each request, on Node.js", () => {
    expect(health.runtime).toBe("nodejs");
    expect(health.dynamic).toBe("force-dynamic");
    expect(health.revalidate).toBe(0);
  });

  it("answers 200 with an empty body when apps/api answers /v1/status", async () => {
    const response = await probe({
      "x-real-ip": "203.0.113.7",
      cookie: "__Host-influx-session=abc",
      authorization: "Bearer x",
      "user-agent": "probe/1.0",
    });
    expect(response.status).toBe(200);
    expect(await response.text()).toBe("");
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(received).toHaveLength(1);
    expect(received[0]?.method).toBe("GET");
    expect(received[0]?.url).toBe("/v1/status");
    // Only the caller's address goes along, for its rate (18 T15): never a cookie nor a header of its.
    expect(received[0]?.headers["x-real-ip"]).toBe("203.0.113.7");
    expect(received[0]?.headers.cookie).toBeUndefined();
    expect(received[0]?.headers.authorization).toBeUndefined();
    expect(received[0]?.headers["client-user-agent"]).toBeUndefined();
  });

  it.each([500, 429, 401])(
    "answers 503 with an empty body when apps/api answers %i",
    async (status) => {
      handler = (_request, response) => {
        response.writeHead(status, { "content-type": "application/json" });
        response.end(JSON.stringify({ error: { code: "internal" } }));
      };
      const response = await probe();
      expect(response.status).toBe(503);
      expect(await response.text()).toBe("");
    },
  );

  it("J9S-6: two probes less than 5 s apart make one call to apps/api, a later one a new call", async () => {
    expect((await probe()).status).toBe(200);
    vi.setSystemTime(clock + 4_900);
    expect((await probe()).status).toBe(200);
    expect(received).toHaveLength(1);
    vi.setSystemTime(clock + 5_100);
    expect((await probe()).status).toBe(200);
    expect(received).toHaveLength(2);
  });

  it("J9S-6: a flood spends one call, and a failure is kept for the window like a success", async () => {
    handler = (_request, response) => {
      response.writeHead(500, { "content-type": "application/json" });
      response.end(JSON.stringify({ error: { code: "internal" } }));
    };
    const answers = await Promise.all(
      Array.from({ length: 25 }, () => probe({ "x-real-ip": "203.0.113.9" })),
    );
    expect(answers.map((answer) => answer.status)).toEqual(
      Array.from({ length: 25 }, () => 503),
    );
    handler = answerOk;
    expect((await probe()).status).toBe(503);
    expect(received).toHaveLength(1);
    vi.setSystemTime(clock + 5_100);
    expect((await probe()).status).toBe(200);
    expect(received).toHaveLength(2);
  });

  it("PLS-3: a flood answered 429 spends one call, but the 429 is not kept: the next probe goes upstream", async () => {
    handler = (_request, response) => {
      response.writeHead(429, { "content-type": "application/json" });
      response.end(JSON.stringify({ error: { code: "rate_limited" } }));
    };
    const answers = await Promise.all(
      Array.from({ length: 25 }, () => probe({ "x-real-ip": "203.0.113.9" })),
    );
    expect(answers.map((answer) => answer.status)).toEqual(
      Array.from({ length: 25 }, () => 503),
    );
    expect(received).toHaveLength(1);
    handler = answerOk;
    expect((await probe()).status).toBe(200);
    expect(received).toHaveLength(2);
  });

  it("answers 503 with an empty body when apps/api is unreachable", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    process.env.INFLUX_API_INTERNAL_URL = "http://127.0.0.1:1";
    const response = await probe();
    expect(response.status).toBe(503);
    expect(await response.text()).toBe("");
  });
});
