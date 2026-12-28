// The browser client of the relay (docs/mvp/02 §9.3; jalons/l2b, commit 12): what it sends and
// how it reads an answer, against a stubbed fetch. The JSON calls keep their shape; a Blob (the
// raw bytes of the logo, D80) leaves as is, as `application/octet-stream`, never stringified.
import { afterEach, describe, expect, it, vi } from "vitest";
import { callRelay, uploadRelay } from "@influx/web-platform/relay-client";

type Sent = { url: string; init: RequestInit };

const anySchema = {
  safeParse: (value: unknown) =>
    typeof value === "object" && value !== null && "ok" in value
      ? { success: true as const, data: value }
      : { success: false as const },
};

function stubFetch(
  status: number,
  payload: unknown,
  extraHeaders: Record<string, string> = {},
): Sent[] {
  const sent: Sent[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn((url: string, init: RequestInit) => {
      sent.push({ url, init });
      return Promise.resolve(
        new Response(JSON.stringify(payload), {
          status,
          headers: { "content-type": "application/json", ...extraHeaders },
        }),
      );
    }),
  );
  return sent;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("callRelay body", () => {
  it("sends a JSON object stringified, as application/json (unchanged)", async () => {
    const sent = stubFetch(200, { ok: true });
    const result = await callRelay("PATCH", "/v1/me/brand-profile", anySchema, {
      website: "exemple.com",
    });
    expect(result.kind).toBe("ok");
    expect(sent[0]?.init.body).toBe('{"website":"exemple.com"}');
    expect(sent[0]?.init.headers).toEqual({
      "content-type": "application/json",
    });
  });

  it("sends a Blob as is, as application/octet-stream, whatever its own type", async () => {
    const sent = stubFetch(200, { ok: true });
    const bytes = new Blob([new Uint8Array([1, 2, 3, 255])], {
      type: "image/jpeg",
    });
    const result = await callRelay(
      "PUT",
      "/v1/me/brand-profile/logo",
      anySchema,
      bytes,
    );
    expect(result.kind).toBe("ok");
    expect(sent[0]?.init.body).toBe(bytes);
    expect(sent[0]?.init.headers).toEqual({
      "content-type": "application/octet-stream",
    });
    expect(sent[0]?.init.method).toBe("PUT");
    expect(sent[0]?.init.credentials).toBe("same-origin");
  });

  it("sends no header and no body when there is none", async () => {
    const sent = stubFetch(200, { ok: true });
    await callRelay("GET", "/v1/me/brand-profile/logo", anySchema);
    expect(sent[0]?.init.headers).toBeUndefined();
    expect(sent[0]?.init.body).toBeUndefined();
  });

  it("refuses a Blob on a method without a body", async () => {
    stubFetch(200, { ok: true });
    await expect(
      callRelay("DELETE", "/v1/me/brand-profile/logo", anySchema, new Blob([])),
    ).rejects.toThrow("relay body on a method without one");
  });
});

describe("callRelay answers", () => {
  it("hands over the code and the issues of an error envelope", async () => {
    stubFetch(422, {
      error: {
        code: "image_rejected",
        message: "The image is refused",
        details: [{ path: "logo", issue: "too_small" }],
      },
    });
    const result = await callRelay(
      "PUT",
      "/v1/me/brand-profile/logo",
      anySchema,
      new Blob([new Uint8Array([1])]),
    );
    expect(result).toEqual({
      kind: "failed",
      code: "image_rejected",
      issues: ["too_small"],
    });
  });

  it("hands over the structured details apart from the plain issues: a range and a signed token (L4H-08)", async () => {
    stubFetch(409, {
      error: {
        code: "conflict",
        details: [
          { path: "body", issue: "contact_warning" },
          { path: "detections.0", issue: "phone:12:30" },
          { path: "warningToken", issue: "v1.1798300000.AbC-_dEf0123" },
          { path: "detections.1", issue: "has a space:1:2" },
          { path: "x y", issue: "email:1:2" },
        ],
      },
    });
    expect(
      await callRelay("POST", "/v1/me/conversations/x/messages", anySchema, {}),
    ).toEqual({
      kind: "failed",
      code: "conflict",
      issues: ["contact_warning"],
      details: [
        { path: "detections.0", issue: "phone:12:30" },
        { path: "warningToken", issue: "v1.1798300000.AbC-_dEf0123" },
      ],
    });
  });

  it("hands over the delay of Retry-After, whole seconds only (L2E 18, 08 RG60)", async () => {
    const envelope = {
      error: {
        code: "conflict",
        details: [{ path: "request", issue: "retry_after" }],
      },
    };
    stubFetch(409, envelope, { "retry-after": "3600" });
    expect(
      await callRelay("POST", "/v1/me/verification/requests", anySchema),
    ).toEqual({
      kind: "failed",
      code: "conflict",
      issues: ["retry_after"],
      retryAfterSeconds: 3600,
    });
    // a date, a negative or a huge number, an empty header: no delay is invented
    for (const header of [
      "Wed, 21 Oct 2026 07:28:00 GMT",
      "-5",
      "99999999999",
      "",
    ]) {
      stubFetch(409, envelope, { "retry-after": header });
      const result = await callRelay(
        "POST",
        "/v1/me/verification/requests",
        anySchema,
      );
      expect(result, header).toEqual({
        kind: "failed",
        code: "conflict",
        issues: ["retry_after"],
      });
    }
  });

  it("reports a 401 as unauthenticated and a network failure as failed", async () => {
    stubFetch(401, { error: { code: "unauthenticated" } });
    expect((await callRelay("GET", "/v1/me", anySchema)).kind).toBe(
      "unauthenticated",
    );
    vi.stubGlobal(
      "fetch",
      vi.fn(() => Promise.reject(new TypeError("network"))),
    );
    expect(await callRelay("GET", "/v1/me", anySchema)).toEqual({
      kind: "failed",
    });
  });

  it("reads a 204, which has no body, as ok when the schema expects nothing, and as failed otherwise (L4F-06: the read cursor)", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(() => Promise.resolve(new Response(null, { status: 204 }))),
    );
    const nothing = {
      safeParse: (value: unknown) =>
        value === undefined
          ? { success: true as const, data: undefined }
          : { success: false as const },
    };
    expect(await callRelay("PUT", "/v1/me/x/read", nothing, {})).toEqual({
      kind: "ok",
      data: undefined,
    });
    expect(await callRelay("PUT", "/v1/me/x/read", anySchema, {})).toEqual({
      kind: "failed",
    });
  });
});

// L4I (line 05): the upload of a document, with its progress and its cancel, through a stubbed XMLHttpRequest.
class FakeRequest {
  static last: FakeRequest;
  headers: Record<string, string> = {};
  method = "";
  url = "";
  timeout = 0;
  responseType = "";
  status = 0;
  responseURL = "";
  responseText = "";
  sentBody: unknown = null;
  retryAfter: string | null = null;
  upload: { onprogress: ((event: unknown) => void) | null } = {
    onprogress: null,
  };
  onabort: (() => void) | null = null;
  onerror: (() => void) | null = null;
  ontimeout: (() => void) | null = null;
  onload: (() => void) | null = null;
  constructor() {
    FakeRequest.last = this;
  }
  open(method: string, url: string) {
    this.method = method;
    this.url = url;
  }
  setRequestHeader(name: string, value: string) {
    this.headers[name] = value;
  }
  getResponseHeader(name: string) {
    return name === "retry-after" ? this.retryAfter : null;
  }
  send(body: unknown) {
    this.sentBody = body;
  }
  abort() {
    this.onabort?.();
  }
  answer(status: number, payload: unknown, path = this.url.split("?")[0]) {
    this.status = status;
    this.responseURL = `http://localhost${path}`;
    this.responseText = JSON.stringify(payload);
    this.onload?.();
  }
}

function stubUpload() {
  vi.stubGlobal("XMLHttpRequest", FakeRequest);
  vi.stubGlobal("window", { location: { href: "http://localhost/" } });
}

const DOCUMENT_PATH =
  "/v1/me/conversations/0d6c1b9e-3f7a-4c52-9a1e-6b2f8d4c7e10/documents";

describe("uploadRelay", () => {
  it("sends the raw bytes under the relay prefix with the plain headers and reports the progress", async () => {
    stubUpload();
    const seen: number[][] = [];
    const body = new Blob(["abc"]);
    const pending = uploadRelay("PUT", DOCUMENT_PATH, anySchema, body, {
      query: { channel: "common", label: "brief", key: "k-1" },
      headers: { "x-influx-document-comment": "Fond%20clair" },
      onProgress: (sent, total) => seen.push([sent, total]),
    });
    const request = FakeRequest.last;
    expect(request.method).toBe("PUT");
    expect(request.url).toBe(
      `/api${DOCUMENT_PATH}?channel=common&label=brief&key=k-1`,
    );
    expect(request.headers["content-type"]).toBe("application/octet-stream");
    expect(request.headers["x-influx-document-comment"]).toBe("Fond%20clair");
    expect(request.sentBody).toBe(body);
    request.upload.onprogress?.({
      lengthComputable: true,
      loaded: 1,
      total: 4,
    });
    request.upload.onprogress?.({
      lengthComputable: false,
      loaded: 2,
      total: 0,
    });
    request.upload.onprogress?.({
      lengthComputable: true,
      loaded: 4,
      total: 4,
    });
    expect(seen).toEqual([
      [1, 4],
      [4, 4],
    ]);
    request.answer(201, { ok: true });
    await expect(pending).resolves.toEqual({
      kind: "ok",
      data: { ok: true },
    });
  });

  it("refuses a header that is not a document one, or not plain, before anything is sent", () => {
    stubUpload();
    expect(() =>
      uploadRelay("PUT", DOCUMENT_PATH, anySchema, new Blob(["a"]), {
        headers: { cookie: "x" },
      }),
    ).toThrow();
    expect(() =>
      uploadRelay("PUT", DOCUMENT_PATH, anySchema, new Blob(["a"]), {
        headers: { "x-influx-document-comment": "a b" },
      }),
    ).toThrow();
    expect(() =>
      uploadRelay("PUT", "/other", anySchema, new Blob(["a"])),
    ).toThrow();
  });

  it("answers cancelled when the signal stops it, before or during the upload", async () => {
    stubUpload();
    const early = new AbortController();
    early.abort();
    await expect(
      uploadRelay("PUT", DOCUMENT_PATH, anySchema, new Blob(["a"]), {
        signal: early.signal,
      }),
    ).resolves.toEqual({ kind: "failed", code: "cancelled" });
    const late = new AbortController();
    const pending = uploadRelay(
      "PUT",
      DOCUMENT_PATH,
      anySchema,
      new Blob(["a"]),
      {
        signal: late.signal,
      },
    );
    late.abort();
    await expect(pending).resolves.toEqual({
      kind: "failed",
      code: "cancelled",
    });
  });

  it("reads the error of the API, its issues and its retry-after, and a 401 as unauthenticated", async () => {
    stubUpload();
    const refused = uploadRelay(
      "PUT",
      DOCUMENT_PATH,
      anySchema,
      new Blob(["a"]),
    );
    FakeRequest.last.retryAfter = "12";
    FakeRequest.last.answer(429, {
      error: { code: "rate_limited", message: "Too many", requestId: "r-1" },
    });
    await expect(refused).resolves.toMatchObject({
      kind: "failed",
      code: "rate_limited",
      retryAfterSeconds: 12,
    });
    const signedOut = uploadRelay(
      "PUT",
      DOCUMENT_PATH,
      anySchema,
      new Blob(["a"]),
    );
    FakeRequest.last.answer(401, {});
    await expect(signedOut).resolves.toEqual({ kind: "unauthenticated" });
  });

  it("fails on a network error, a timeout, a redirect and an answer outside the schema", async () => {
    stubUpload();
    const network = uploadRelay(
      "PUT",
      DOCUMENT_PATH,
      anySchema,
      new Blob(["a"]),
    );
    FakeRequest.last.onerror?.();
    await expect(network).resolves.toEqual({ kind: "failed" });
    const slow = uploadRelay("PUT", DOCUMENT_PATH, anySchema, new Blob(["a"]));
    FakeRequest.last.ontimeout?.();
    await expect(slow).resolves.toEqual({ kind: "failed" });
    const moved = uploadRelay("PUT", DOCUMENT_PATH, anySchema, new Blob(["a"]));
    FakeRequest.last.answer(200, { ok: true }, "/login");
    await expect(moved).resolves.toEqual({ kind: "failed" });
    const odd = uploadRelay("PUT", DOCUMENT_PATH, anySchema, new Blob(["a"]));
    FakeRequest.last.answer(200, { nothing: true });
    await expect(odd).resolves.toEqual({ kind: "failed" });
  });
});
