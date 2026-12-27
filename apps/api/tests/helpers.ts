// Shared fixtures of the apps/api tests. Fake values only.
import { captureLogStream, type LogCapture } from "@influx/test-kit/logs";
import type { DestinationStream } from "pino";
import { parseApiEnvironment, type ApiConfig } from "../src/config/schema.ts";
import { routeInventoryOf } from "../src/server.ts";

export const WEB_SECRET = "web-internal-secret-for-tests-0123456789";
export const BACKOFFICE_SECRET = "backoffice-internal-secret-for-tests-01234";
export const THROTTLE_PEPPER = "throttle-pepper-for-tests-0123456789abcdef";
export const TOKEN_SIGNING_SECRET = "token-signing-secret-for-tests-0123456789";
export const MESSAGE_WARNING_KEY = "message-warning-key-for-tests-0123456789ab";
/** Shaped like the local stack's values; never reached by the unit tests. */
export const TEST_SUPABASE_URL = "http://127.0.0.1:54321";
export const TEST_SUPABASE_SECRET_KEY = "sb_secret_fake-key-for-unit-tests";
/** Loopback-only S3 SigV4 double values; never reached unless a test starts s3-double. */
export const TEST_R2_ENDPOINT = "http://127.0.0.1:4011";
export const TEST_R2_ACCESS_KEY_ID = "test-r2-access-key-id";
export const TEST_R2_SECRET_ACCESS_KEY =
  "test-r2-secret-access-key-0123456789abcdef";
export const TEST_R2_BUCKET_PREFIX = "test-";
/** Public origins of the two surfaces (03 §6.4 A4). */
export const WEB_ORIGIN = "https://influxx-app.com";
export const BACKOFFICE_ORIGIN = "https://bo.influxx-app.com";

/** Local-stack shaped database URLs (fake passwords, never reached by these tests). */
export const TEST_DATABASE_URLS = {
  DATABASE_URL: "postgresql://influx_app:app-pass@127.0.0.1:54322/postgres",
  AUTH_DATABASE_URL:
    "postgresql://influx_auth_login:auth-pass@127.0.0.1:54322/postgres",
  WORKER_DATABASE_URL:
    "postgresql://influx_worker_login:worker-pass@127.0.0.1:54322/postgres",
  OPS_DATABASE_URL:
    "postgresql://influx_ops_login:ops-pass@127.0.0.1:54322/postgres",
  PRIVACY_DATABASE_URL:
    "postgresql://influx_privacy_login:privacy-pass@127.0.0.1:54322/postgres",
} as const;

export function testApiConfig(): ApiConfig {
  return parseApiEnvironment({
    INFLUX_ENV: "development",
    INFLUX_API_INTERNAL_SECRET_WEB: WEB_SECRET,
    INFLUX_API_INTERNAL_SECRET_BACKOFFICE: BACKOFFICE_SECRET,
    INFLUX_PUBLIC_SITE_URL: WEB_ORIGIN,
    INFLUX_PUBLIC_BACKOFFICE_URL: BACKOFFICE_ORIGIN,
    AUTH_THROTTLE_PEPPER: THROTTLE_PEPPER,
    AUTH_TOKEN_SIGNING_SECRET: TOKEN_SIGNING_SECRET,
    MESSAGE_WARNING_KEY,
    SUPABASE_URL: TEST_SUPABASE_URL,
    SUPABASE_SECRET_KEY: TEST_SUPABASE_SECRET_KEY,
    R2_ENDPOINT: TEST_R2_ENDPOINT,
    R2_ACCESS_KEY_ID: TEST_R2_ACCESS_KEY_ID,
    R2_SECRET_ACCESS_KEY: TEST_R2_SECRET_ACCESS_KEY,
    R2_BUCKET_PREFIX: TEST_R2_BUCKET_PREFIX,
    DATABASE_URL: TEST_DATABASE_URLS.DATABASE_URL,
    AUTH_DATABASE_URL: TEST_DATABASE_URLS.AUTH_DATABASE_URL,
    OPS_DATABASE_URL: TEST_DATABASE_URLS.OPS_DATABASE_URL,
  });
}

/**
 * Keys that appear twice in the same object of a JSON text, found on the RAW text: `JSON.parse`
 * silently keeps the last value (18 T13.7). Each entry is the dotted path of the repeated key; an
 * empty list means no duplicate. The text must be valid JSON (parse it first).
 */
export function duplicateJsonKeys(text: string): string[] {
  const duplicates: string[] = [];
  let index = 0;

  const skipWhitespace = () => {
    while (/\s/.test(text.charAt(index))) {
      index += 1;
    }
  };

  // Returns the decoded string whose opening quote is at `index`.
  const readString = (): string => {
    const start = index;
    index += 1;
    while (text.charAt(index) !== '"') {
      index += text.charAt(index) === "\\" ? 2 : 1;
    }
    index += 1;
    return JSON.parse(text.slice(start, index)) as string;
  };

  const readValue = (path: string): void => {
    skipWhitespace();
    const char = text.charAt(index);
    if (char === "{") {
      readObject(path);
    } else if (char === "[") {
      readArray(path);
    } else if (char === '"') {
      readString();
    } else {
      // Number, true, false or null.
      while (index < text.length && !/[\s,\]}]/.test(text.charAt(index))) {
        index += 1;
      }
    }
  };

  const readArray = (path: string): void => {
    index += 1;
    skipWhitespace();
    if (text.charAt(index) === "]") {
      index += 1;
      return;
    }
    for (;;) {
      readValue(`${path}[]`);
      skipWhitespace();
      const separator = text.charAt(index);
      index += 1;
      if (separator === "]") {
        return;
      }
    }
  };

  const readObject = (path: string): void => {
    index += 1;
    const seen = new Set<string>();
    skipWhitespace();
    if (text.charAt(index) === "}") {
      index += 1;
      return;
    }
    for (;;) {
      skipWhitespace();
      const key = readString();
      const keyPath = path === "" ? key : `${path}.${key}`;
      if (seen.has(key)) {
        duplicates.push(keyPath);
      }
      seen.add(key);
      skipWhitespace();
      index += 1; // The colon.
      readValue(keyPath);
      skipWhitespace();
      const separator = text.charAt(index);
      index += 1;
      if (separator === "}") {
        return;
      }
    }
  };

  readValue("");
  return duplicates;
}

/**
 * A log destination that keeps every line in memory: the capture of C-1 (21 J1-J), whose
 * `valuesFoundIn` searches the text by value (@influx/test-kit/logs).
 */
export function captureLogs(): LogCapture & { destination: DestinationStream } {
  return captureLogStream();
}

/**
 * Disambiguates parametric segments that find-my-way's `printRoutes` joins with `|` when sibling
 * routes at the same depth declare different parameter names (e.g. `:connectionId|:networkCode`),
 * verifying a 1-to-1 match against Fastify's own `onRoute` inventory (`routeInventoryOf`).
 */
function resolveMergedParamPath(
  method: string,
  treePath: string,
  inventoryByMethod: ReadonlyMap<string, readonly string[]>,
): string {
  if (!treePath.includes("|")) {
    return treePath;
  }
  const treeSegments = treePath.split("/");
  const candidates = (inventoryByMethod.get(method) ?? []).filter((url) => {
    const urlSegments = url.split("/");
    if (urlSegments.length !== treeSegments.length) {
      return false;
    }
    return treeSegments.every((treeSeg, index) => {
      const urlSeg = urlSegments[index];
      if (urlSeg === undefined) {
        return false;
      }
      return treeSeg.includes("|")
        ? treeSeg.split("|").includes(urlSeg)
        : treeSeg === urlSeg;
    });
  });
  return candidates.length === 1 && candidates[0] !== undefined
    ? candidates[0]
    : treePath;
}

/**
 * Every route the server registers, `METHOD /path` (`:id` for a parameter), sorted, HEAD left out:
 * read from Fastify's own tree, never from a list kept by hand (18 T14, T15). Each line of
 * `printRoutes({ commonPrefix: false })` is a segment indented under its parent; a line ending
 * with "(METHODS)" ends a route.
 */
export async function registeredRoutes(server: {
  ready(): PromiseLike<unknown>;
  printRoutes(options: { commonPrefix: boolean }): string;
}): Promise<string[]> {
  await server.ready();
  const inventoryByMethod = new Map<string, string[]>();
  for (const entry of routeInventoryOf(server)) {
    const list = inventoryByMethod.get(entry.method) ?? [];
    list.push(entry.url);
    inventoryByMethod.set(entry.method, list);
  }
  const found: string[] = [];
  const stack: { depth: number; path: string }[] = [];
  for (const line of server.printRoutes({ commonPrefix: false }).split("\n")) {
    const match = /^([\s│├└─]*)(\S.*?)(?: \(([A-Z, ]+)\))?$/.exec(line);
    if (match === null) {
      continue;
    }
    const [, indent = "", segment = "", methods] = match;
    while ((stack.at(-1)?.depth ?? -1) >= indent.length) {
      stack.pop();
    }
    const path = `${stack.at(-1)?.path ?? ""}${segment}`;
    stack.push({ depth: indent.length, path });
    for (const method of methods?.split(", ") ?? []) {
      if (method !== "HEAD") {
        found.push(
          `${method} ${resolveMergedParamPath(method, path, inventoryByMethod)}`,
        );
      }
    }
  }
  return found.sort();
}
