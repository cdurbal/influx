// The social API double and one turn of the sync worker, for the browser journeys (SAE-08; docs/social-apis
// 08 SAE; 16 RG148). Nothing here reaches Google: apps/api talks to the double as `live` YouTube
// (playwright.config.ts), and no worker process runs (the config's header): a test calls `runSocialSyncTurn()`,
// which mounts ONE `createSocialSyncWorker` the way apps/api/src/worker.ts does (real `YouTubeProvider`, towards the
// double, real cipher, real retention worker, the worker's own database role) and runs one `turn`.
import {
  SOCIAL_API_DOUBLE_DEFAULT_CLIENT_ID,
  SOCIAL_API_DOUBLE_DEFAULT_CLIENT_SECRET,
  type SeedSocialChannelInput,
  type SeedSocialChannelResult,
  type SocialApiFaultInput,
} from "@influx/test-kit/social-api-double";
import { connectAsMigrationRole, localRoleUrl } from "@influx/test-kit/db";
import { request, type Page } from "@playwright/test";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import {
  SOCIAL_DOUBLE_ORIGIN,
  SOCIAL_E2E_KEYRING,
  WEB_ORIGIN,
} from "./servers";

const API_SRC = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../../api/src",
);

async function post(route: string, body?: unknown): Promise<unknown> {
  const api = await request.newContext();
  try {
    const response = await api.post(
      `${SOCIAL_DOUBLE_ORIGIN}/_double/${route}`,
      {
        ...(body === undefined ? {} : { data: body }),
      },
    );
    if (!response.ok()) {
      throw new Error(`social double ${route}: ${response.status()}`);
    }
    return await response.json();
  } finally {
    await api.dispose();
  }
}

/** A channel the double knows, with its tokens, its videos and its analytics (the next authorization uses it). */
export async function seedChannel(
  input: SeedSocialChannelInput = {},
): Promise<SeedSocialChannelResult> {
  return (await post("seed", input)) as SeedSocialChannelResult;
}

/** Forgets every channel, code, token and fault of the double. */
export async function resetDouble(): Promise<void> {
  await post("reset");
}

/** The next answer(s) of the double are these faults (the kinds of social-api-double.ts). */
export async function fault(...faults: SocialApiFaultInput[]): Promise<void> {
  await post("fault", { faults });
}

/** The double's own client credentials, as the api is given them (playwright.config.ts). */
export const SOCIAL_DOUBLE_CLIENT = {
  id: SOCIAL_API_DOUBLE_DEFAULT_CLIENT_ID,
  secret: SOCIAL_API_DOUBLE_DEFAULT_CLIENT_SECRET,
} as const;

async function setYoutubeProvider(enabled: boolean): Promise<void> {
  const sql = connectAsMigrationRole({ max: 1 });
  try {
    await sql`
      update social.providers set is_enabled = ${enabled} where network_code = 'youtube'`;
  } finally {
    await sql.end({ timeout: 1 });
  }
}

/** `social.providers` ships disabled (the kill-switch of the table): the journeys of this double turn YouTube on. */
export async function enableYoutubeProvider(): Promise<void> {
  await setYoutubeProvider(true);
}

/**
 * SAET-2: puts the kill-switch back as the stack ships it, in the `afterAll` of every social file. Left on, it showed the
 * connection block (and its links to Google and YouTube) to the journeys that run after, and in the runs after.
 */
export async function disableYoutubeProvider(): Promise<void> {
  await setYoutubeProvider(false);
}

// What the turn borrows from apps/api (typechecked by its own package, not through this file: computed
// specifiers, like e2e/start-api.ts).
type Logger = {
  info(object: object, message: string): void;
  warn(object: object, message: string): void;
  error(object: object, message: string): void;
};
type Keyring = unknown;
type Modules = {
  db: {
    createWorkerDatabase: (
      connections: {
        worker: { url: string; role: string; tls: boolean };
      },
      logger: Logger,
    ) => unknown;
    closeDatabase: (database: unknown) => Promise<void>;
  };
  cipher: {
    createTokenCipher: (keys: Keyring) => unknown;
    parseTokenEncryptionKeys: (source: string) => Keyring;
  };
  registry: {
    createSocialProviderRegistry: (options: {
      socialConfig: { tokenEncryptionKeys: Keyring; youtube: unknown };
      providers: unknown[];
      logger: Logger;
    }) => unknown;
  };
  youtube: {
    createYouTubeProvider: (config: unknown) => unknown;
  };
  retention: {
    createSocialRetentionWorker: (options: {
      database: unknown;
      logger: Logger;
    }) => unknown;
  };
  sync: {
    createSocialSyncWorker: (options: {
      database: unknown;
      registry: unknown;
      cipher: unknown;
      retention: unknown;
      worker: string;
      logger: Logger;
      now: () => number;
      sleep: () => Promise<void>;
      random: () => number;
    }) => { turn: (signal: AbortSignal) => Promise<number> };
  };
};

async function load<T>(file: string): Promise<T> {
  return (await import(pathToFileURL(path.join(API_SRC, file)).href)) as T;
}

let loaded: Promise<Modules> | null = null;

/** Loads (once) the modules of the api the turn borrows: a test calls it before its clock starts (the first import transpiles them). */
export function prepareSocialSyncTurn(): Promise<unknown> {
  loaded ??= modules();
  return loaded;
}

async function modules(): Promise<Modules> {
  const [db, cipher, registry, youtube, retention, sync] = await Promise.all([
    load<Modules["db"]>("db/index.ts"),
    load<Modules["cipher"]>("platform/token-cipher.ts"),
    load<Modules["registry"]>("domains/social/registry.ts"),
    load<Modules["youtube"]>("domains/social/providers/youtube/index.ts"),
    load<Modules["retention"]>("domains/social/retention-worker.ts"),
    load<Modules["sync"]>("domains/social/sync-worker.ts"),
  ]);
  return { db, cipher, registry, youtube, retention, sync };
}

const SILENT: Logger = {
  info: () => undefined,
  warn: () => undefined,
  error: () => undefined,
};

/**
 * One `turn` of the social sync worker, in this process: it claims the jobs due (the initial sync a connection
 * queued), calls the double through the real YouTube provider and writes the snapshots. Resolves with the number of
 * jobs the turn claimed.
 */
export async function runSocialSyncTurn(): Promise<number> {
  const m = await (loaded ??= modules());
  const keys = m.cipher.parseTokenEncryptionKeys(SOCIAL_E2E_KEYRING);
  const database = m.db.createWorkerDatabase(
    {
      worker: {
        url: localRoleUrl("influx_worker_login"),
        role: "influx_worker_login",
        tls: false,
      },
    },
    SILENT,
  );
  try {
    const youtube = {
      mode: "live",
      oauthClientId: SOCIAL_DOUBLE_CLIENT.id,
      oauthClientSecret: SOCIAL_DOUBLE_CLIENT.secret,
      apiBaseUrl: SOCIAL_DOUBLE_ORIGIN,
    };
    const registry = m.registry.createSocialProviderRegistry({
      socialConfig: { tokenEncryptionKeys: keys, youtube },
      providers: [m.youtube.createYouTubeProvider(youtube)],
      logger: SILENT,
    });
    const worker = m.sync.createSocialSyncWorker({
      database,
      registry,
      cipher: m.cipher.createTokenCipher(keys),
      retention: m.retention.createSocialRetentionWorker({
        database,
        logger: SILENT,
      }),
      worker: "e2e-social-turn",
      logger: SILENT,
      now: () => Date.now(),
      sleep: async () => undefined,
      random: () => 0.5,
    });
    return await worker.turn(new AbortController().signal);
  } finally {
    await m.db.closeDatabase(database);
  }
}

/** What a page's own script sends, which a request of the test runner does not (03 §6.4 A4). */
const SAME_ORIGIN = { origin: WEB_ORIGIN, "sec-fetch-site": "same-origin" };

/** The main YouTube line of a creator (a row of `profiles.creator_social_accounts`); resolves with its identifier. */
export async function seedYoutubeLine(accountId: string): Promise<string> {
  const sql = connectAsMigrationRole({ max: 1 });
  try {
    const rows = await sql<{ id: string }[]>`
      insert into profiles.creator_social_accounts (account_id, network_code, is_primary, handle)
      values (${accountId}, 'youtube', true, 'e2e_channel')
      returning id::text as id`;
    return rows[0]!.id;
  } finally {
    await sql.end({ timeout: 1 });
  }
}

/**
 * The real routes of a connection, the way the browser takes them: `oauth/start` through the web relay, the double's
 * authorization (a 302 with a code), `oauth/complete`. Resolves with the outcome (`connected`, `partial_scopes`).
 */
export async function connectYoutubeLine(
  page: Page,
  lineId: string,
): Promise<string> {
  const start = await page.request.post(
    "/api/v1/me/social/connections/youtube/oauth/start",
    {
      data: { socialAccountId: lineId, returnContext: "networks_hub" },
      headers: SAME_ORIGIN,
    },
  );
  if (start.status() !== 200) {
    throw new Error(`oauth/start: ${start.status()} ${await start.text()}`);
  }
  const { authorizationUrl } = (await start.json()) as {
    authorizationUrl: string;
  };
  const authorized = await page.request.get(authorizationUrl, {
    maxRedirects: 0,
  });
  const callback = new URL(authorized.headers()["location"] ?? "");
  const complete = await page.request.post(
    "/api/v1/me/social/oauth/youtube/complete",
    {
      data: {
        code: callback.searchParams.get("code"),
        state: callback.searchParams.get("state"),
      },
      headers: SAME_ORIGIN,
    },
  );
  if (complete.status() !== 200) {
    throw new Error(
      `oauth/complete: ${complete.status()} ${await complete.text()}`,
    );
  }
  return ((await complete.json()) as { outcome: string }).outcome;
}
