// SAG-T7 (sag/modele.md §4, §8; 05 RG-SC04; D114, D117, D120, D122; SAFS-2, SAFS-5): the two views of the
// scores apps/api serves, without a database:
// - GET /v1/me/social/scores, through buildServer() and fastify.inject() over an in-memory ApiDatabase
//   that answers the member session and the creator's own rows of social.score_snapshots: a creator
//   reads his passage P (trust_provisional), his performance, formats, points and advice; a brand gets
//   the answer of a route that does not exist, before any score is read;
// - the profile a brand opens: the `scores` of search.open_creator_profile() mapped field by field to
//   layerAScoreSchema; a raw figure, an identifier or an unexpected key fails the answer (a 500).
// The base itself (RLS, 0461 projection, TM11 by value) is db-tests/social-scoring.test.ts's.
import { randomBytes, createHash } from "node:crypto";
import { creatorSearchProfileResponseSchema } from "@influx/contracts/creator-search-profile";
import { creatorScoreViewSchema } from "@influx/contracts/scoring";
import { afterEach, describe, expect, it } from "vitest";
import {
  ConnectionPool,
  type ApiDatabase,
  type Transaction,
} from "../src/db/index.ts";
import { openCreatorProfile } from "../src/domains/search/creator-search-profile/creator-search-profile.ts";
import type { OwnScoreSnapshotRow } from "../src/domains/social/repository.ts";
import {
  creatorScoreViewOf,
  layerAScoresOf,
} from "../src/domains/social/score-views.ts";
import { AUTH_COOKIES } from "../src/platform/auth-cookies.ts";
import { createAuthTokenCodec } from "../src/platform/auth-tokens.ts";
import { buildServer, type ApiServer } from "../src/server.ts";
import {
  captureLogs,
  TEST_DATABASE_URLS,
  testApiConfig,
  TOKEN_SIGNING_SECRET,
  WEB_SECRET,
} from "./helpers.ts";

const CREATOR_ID = "11111111-1111-4111-8111-111111111111";
const ADVERTISER_ID = "33333333-3333-4333-8333-333333333333";
const LINE_PRIMARY = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1";
const LINE_SECOND = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2";
const LINE_TIKTOK = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa3";
const SESSION_CREATOR = randomBytes(32).toString("base64url");
const SESSION_ADVERTISER = randomBytes(32).toString("base64url");
const SCORES_URL = "/v1/me/social/scores";

const TRUST_CODES = [
  "trust.ownership.official",
  "trust.data.api_full",
  "trust.freshness.current",
];
const PERF_CODES = [
  "perf.visibility.in_line_with_peers",
  "perf.engagement.strong_vs_peers",
];
const UNVERIFIED_CODES = [
  "trust.ownership.not_verified",
  "trust.data.declared_only",
];
const INSUFFICIENT_CODES = [
  "perf.data.insufficient_history",
  "perf.data.more_publications_needed",
];
const COMPOSITE_CODES = ["perf.global.weighted", "perf.global.consistent"];

const PERIOD = {
  periodStart: "2026-12-01",
  periodEnd: "2026-12-30",
  asOf: "2026-12-30",
};

function row(overrides: Partial<OwnScoreSnapshotRow>): OwnScoreSnapshotRow {
  return {
    socialAccountId: LINE_PRIMARY,
    networkCode: "youtube",
    scoreType: "trust_provisional",
    formulaVersion: "trust-v1.0",
    status: "computed",
    value: 72,
    confidence: "medium",
    ...PERIOD,
    subScores: {},
    explanationCodes: TRUST_CODES,
    adviceCodes: [],
    disparity: null,
    ...overrides,
  };
}

/** Passage P of a line, its points as score-worker.ts stores them (integrityCold beside). */
function provisional(
  overrides: Partial<OwnScoreSnapshotRow> = {},
): OwnScoreSnapshotRow {
  return row({
    subScores: {
      t1: 30,
      t2: 20,
      t3: 12,
      t4: 5,
      t5: 3,
      t6: 2,
      integrityCold: false,
    },
    adviceCodes: ["advice.align_declared_figures"],
    ...overrides,
  });
}

/** The performance of a line, its formats with the provenance only the back office may read. */
function performance(
  overrides: Partial<OwnScoreSnapshotRow> = {},
): OwnScoreSnapshotRow {
  return row({
    scoreType: "performance",
    formulaVersion: "perf-v1.0",
    value: 64,
    explanationCodes: PERF_CODES,
    subScores: {
      formats: [
        {
          format: "long_video",
          value: 64,
          status: "computed",
          confidence: "medium",
          dimensions: { d1: 70, d2: 60, d3: null, d4: 55 },
          effectiveWeights: { d1: 0.4, d2: 0.3, d3: null, d4: 0.3 },
          contentCount: 12,
          windowDays: 90,
          cohortSource: "prior",
          priorVersion: "yt-v1-05s4",
          signature: "exposure",
          periodStart: "2026-10-01",
          periodEnd: "2026-12-30",
        },
      ],
    },
    ...overrides,
  });
}

function compositeRow(
  overrides: Partial<OwnScoreSnapshotRow> = {},
): OwnScoreSnapshotRow {
  return row({
    socialAccountId: null,
    networkCode: null,
    scoreType: "performance_global",
    formulaVersion: "perf-v1.0",
    value: 61,
    explanationCodes: COMPOSITE_CODES,
    subScores: { contributions: [] },
    disparity: false,
    ...overrides,
  });
}

// The in-memory database of the route ----------------------------------------------------------------

type FakeSession = { sessionId: string; accountId: string; role: string };

function hashToken(token: string): string {
  return createHash("sha256")
    .update(Buffer.from(token, "base64url"))
    .digest("hex");
}

function sqlOf(statement: unknown): { text: string; params: unknown[] } {
  const params: unknown[] = [];
  let text = "";
  const visit = (node: unknown): void => {
    if (typeof node !== "object" || node === null || !("queryChunks" in node)) {
      return;
    }
    for (const chunk of (node as { queryChunks: unknown[] }).queryChunks) {
      if (
        typeof chunk === "object" &&
        chunk !== null &&
        "value" in chunk &&
        Array.isArray((chunk as { value: unknown }).value)
      ) {
        text += (chunk as { value: string[] }).value.join("");
      } else if (
        typeof chunk === "object" &&
        chunk !== null &&
        "queryChunks" in chunk
      ) {
        visit(chunk);
      } else {
        params.push(chunk);
        text += `$${params.length}`;
      }
    }
  };
  if (typeof statement === "string") {
    return { text: statement, params };
  }
  visit(statement);
  return { text, params };
}

/** Stored rows as the SQL of readOwnScoreSnapshots returns them (snake case). */
function storedOf(rows: readonly OwnScoreSnapshotRow[]): unknown[] {
  return rows.map((stored) => ({
    social_account_id: stored.socialAccountId,
    network_code: stored.networkCode,
    score_type: stored.scoreType,
    formula_version: stored.formulaVersion,
    status: stored.status,
    value: stored.value,
    confidence: stored.confidence,
    period_start: stored.periodStart,
    period_end: stored.periodEnd,
    as_of: stored.asOf,
    sub_scores: stored.subScores,
    explanation_codes: stored.explanationCodes,
    advice_codes: stored.adviceCodes,
    disparity: stored.disparity,
  }));
}

function createFakeDatabase(scoreRows: readonly OwnScoreSnapshotRow[]) {
  const sessions = new Map<string, FakeSession>([
    [
      hashToken(SESSION_CREATOR),
      {
        sessionId: "10000000-0000-4000-8000-000000000001",
        accountId: CREATOR_ID,
        role: "creator",
      },
    ],
    [
      hashToken(SESSION_ADVERTISER),
      {
        sessionId: "10000000-0000-4000-8000-000000000003",
        accountId: ADVERTISER_ID,
        role: "advertiser",
      },
    ],
  ]);
  const scoreReads: { text: string; role: string | null }[] = [];
  const logger = {
    info: () => undefined,
    warn: () => undefined,
    error: () => undefined,
  };

  function untouchable(
    role: "influx_auth_login" | "influx_ops_login",
    url: string,
  ): ConnectionPool {
    const pool = new ConnectionPool(
      { url, role, tls: false },
      { max: 1, applicationName: "test-social-scores" },
      logger,
    );
    pool.acquire = () => {
      throw new Error(`Unexpected use of ${role} pool`);
    };
    return pool;
  }

  const appPool = new ConnectionPool(
    { url: TEST_DATABASE_URLS.DATABASE_URL, role: "influx_app", tls: false },
    { max: 1, applicationName: "test-social-scores-app" },
    logger,
  );
  appPool.acquire = (async () => ({
    async transaction<T>(fn: (tx: unknown) => Promise<T>): Promise<T> {
      let roleTaken: string | null = null;
      const tx = {
        async execute(statement: unknown): Promise<unknown[]> {
          const { text, params } = sqlOf(statement);
          if (text.includes("current_user") && text.includes("session_user")) {
            return [{ current_user: "influx_app", session_user: "influx_app" }];
          }
          if (text.includes("identity.resolve_session")) {
            const found = sessions.get(
              Buffer.from(params[0] as Uint8Array).toString("hex"),
            );
            return found === undefined
              ? []
              : [
                  {
                    session_id: found.sessionId,
                    account_id: found.accountId,
                    account_role: found.role,
                    session_aal: "aal1",
                  },
                ];
          }
          if (text.startsWith("set local role ")) {
            roleTaken = text.slice("set local role ".length).trim();
            return [];
          }
          if (text.includes("pg_catalog.set_config")) {
            return [];
          }
          if (text.includes("identity.own_terms_to_accept")) {
            return [];
          }
          if (text.includes("identity.touch_session")) {
            return [{ touched: false }];
          }
          if (text.includes("from social.score_snapshots")) {
            scoreReads.push({ text, role: roleTaken });
            return storedOf(scoreRows);
          }
          throw new Error(`Unexpected SQL in fake database: ${text}`);
        },
      };
      return fn(tx);
    },
  })) as unknown as ConnectionPool["acquire"];

  const database: ApiDatabase = {
    app: appPool,
    elevated: {
      auth: untouchable(
        "influx_auth_login",
        TEST_DATABASE_URLS.AUTH_DATABASE_URL,
      ),
      ops: untouchable("influx_ops_login", TEST_DATABASE_URLS.OPS_DATABASE_URL),
    },
    logger,
  };
  return { database, scoreReads };
}

let activeApp: ApiServer | undefined;

afterEach(async () => {
  await activeApp?.close();
  activeApp = undefined;
});

function startServer(database: ApiDatabase): ApiServer {
  const now = () => new Date("2026-12-31T10:00:00.000Z");
  activeApp = buildServer(testApiConfig(), {
    logDestination: captureLogs().destination,
    database,
    identity: { now, tokens: createAuthTokenCodec(TOKEN_SIGNING_SECRET) },
  });
  return activeApp;
}

function getScores(api: ApiServer, session: string | null) {
  return api.inject({
    method: "GET",
    url: SCORES_URL,
    headers: {
      "x-influx-internal": WEB_SECRET,
      "sec-fetch-site": "same-origin",
      ...(session === null
        ? {}
        : { cookie: `${AUTH_COOKIES.webSession}=${session}` }),
    },
  });
}

describe("SAG-T7 GET /v1/me/social/scores: the creator's own view (modele §8, SAFS-2)", () => {
  it("serves his passage P, performance, formats, points, advice and composite, strict and no-store", async () => {
    const db = createFakeDatabase([
      provisional(),
      performance(),
      compositeRow(),
    ]);
    const response = await getScores(startServer(db.database), SESSION_CREATOR);

    expect(response.statusCode).toBe(200);
    expect(response.headers["cache-control"]).toBe("no-store");
    const body = creatorScoreViewSchema.parse(response.json());
    expect(body).toEqual({
      networks: [
        {
          network: "youtube",
          trust: {
            status: "computed",
            value: 72,
            confidence: "medium",
            formulaVersion: "trust-v1.0",
            ...PERIOD,
            codes: TRUST_CODES,
          },
          performance: {
            status: "computed",
            value: 64,
            confidence: "medium",
            formulaVersion: "perf-v1.0",
            ...PERIOD,
            codes: PERF_CODES,
          },
          formats: [
            {
              format: "long_video",
              status: "computed",
              value: 64,
              dimensions: { d1: 70, d2: 60, d3: null, d4: 55 },
            },
          ],
          trustPoints: { t1: 30, t2: 20, t3: 12, t4: 5, t5: 3, t6: 2 },
          advice: ["advice.align_declared_figures"],
        },
      ],
      composite: {
        status: "computed",
        value: 61,
        confidence: "medium",
        formulaVersion: "perf-v1.0",
        ...PERIOD,
        codes: COMPOSITE_CODES,
        disparity: false,
      },
    });
    // the provenance of a format and the cold flag stay in the back office's view
    for (const internal of [
      "integrityCold",
      "effectiveWeights",
      "cohortSource",
      "priorVersion",
      "contentCount",
      "signals",
    ]) {
      expect(response.body).not.toContain(internal);
    }
  });

  it("reads his current rows alone, as influx_creator, never the served trust nor a signal", async () => {
    const db = createFakeDatabase([provisional(), performance()]);
    await getScores(startServer(db.database), SESSION_CREATOR);

    expect(db.scoreReads).toHaveLength(1);
    const read = db.scoreReads[0];
    expect(read?.role).toBe("influx_creator");
    expect(read?.text).toContain(
      "s.account_id = (select influx.current_account_id())",
    );
    expect(read?.text).toContain("s.is_current");
    expect(read?.text).toContain(
      "s.score_type in ('trust_provisional', 'performance', 'performance_global')",
    );
    expect(read?.text).not.toContain("anomaly_signals");
  });

  it("answers a brand's session as a route that does not exist, before any score is read", async () => {
    const db = createFakeDatabase([provisional(), performance()]);
    const api = startServer(db.database);

    const brand = await getScores(api, SESSION_ADVERTISER);
    expect(brand.statusCode).toBe(404);
    expect(brand.body).not.toContain("trust");
    const anonymous = await getScores(api, null);
    expect(anonymous.statusCode).toBe(401);
    expect(db.scoreReads).toHaveLength(0);
  });

  it("serves null, never 0, for an unverified trust and an insufficient performance (D120)", async () => {
    const db = createFakeDatabase([
      provisional({
        status: "unverified",
        value: null,
        confidence: "none",
        explanationCodes: UNVERIFIED_CODES,
        adviceCodes: ["advice.connect_official_api"],
      }),
      performance({
        status: "insufficient_data",
        value: null,
        confidence: "none",
        explanationCodes: INSUFFICIENT_CODES,
        subScores: {
          formats: [
            {
              format: "long_video",
              value: null,
              status: "insufficient_data",
              dimensions: { d1: null, d2: null, d3: null, d4: null },
            },
            {
              format: "short_video",
              value: null,
              status: "unverified",
              dimensions: { d1: null, d2: null, d3: null, d4: null },
            },
          ],
        },
      }),
    ]);
    const response = await getScores(startServer(db.database), SESSION_CREATOR);

    expect(response.statusCode).toBe(200);
    const entry = creatorScoreViewSchema.parse(response.json()).networks[0];
    expect(entry?.trust.value).toBeNull();
    expect(entry?.trust.status).toBe("unverified");
    expect(entry?.performance.value).toBeNull();
    // EC-SAG-08-3: a format unverified has no detail of its own; the insufficient one is served null
    expect(entry?.formats).toEqual([
      {
        format: "long_video",
        status: "insufficient_data",
        value: null,
        dimensions: { d1: null, d2: null, d3: null, d4: null },
      },
    ]);
    expect(entry?.advice).toEqual(["advice.connect_official_api"]);
  });
});

describe("SAG-T7 creatorScoreViewOf: one entry per network, the composite beside one (EC-SAG-08-2, D122)", () => {
  it("keeps the first line of a network holding both scores, and no composite alone", () => {
    const view = creatorScoreViewOf([
      // the primary line holds no performance yet: the next line of the network is served
      provisional({ value: 90 }),
      provisional({ socialAccountId: LINE_SECOND, value: 55 }),
      performance({ socialAccountId: LINE_SECOND }),
      provisional({
        socialAccountId: LINE_TIKTOK,
        networkCode: "tiktok",
        value: 40,
      }),
      performance({ socialAccountId: LINE_TIKTOK, networkCode: "tiktok" }),
      compositeRow(),
    ]);
    expect(
      view.networks.map((entry) => [entry.network, entry.trust.value]),
    ).toEqual([
      ["youtube", 55],
      ["tiktok", 40],
    ]);
    expect(view.composite?.value).toBe(61);

    expect(creatorScoreViewOf([provisional(), compositeRow()])).toEqual({
      networks: [],
      composite: null,
    });
  });

  it("fails on a stored value outside the contract rather than serve it (a 500)", () => {
    // a zero in place of "not verified" (D120) is refused by the contract
    expect(() =>
      creatorScoreViewOf([
        provisional({ status: "unverified", value: 0 }),
        performance(),
      ]),
    ).toThrow();
    // a code outside the closed list
    expect(() =>
      creatorScoreViewOf([
        provisional({
          explanationCodes: ["trust.followers.12400", "trust.data.api_full"],
        }),
        performance(),
      ]),
    ).toThrow();
  });
});

// Layer A: the profile a brand opens -----------------------------------------------------------------

function doorScore(overrides: Record<string, unknown> = {}) {
  return {
    status: "computed",
    value: 72,
    confidence: "medium",
    formulaVersion: "trust-v1.0",
    ...PERIOD,
    codes: TRUST_CODES,
    ...overrides,
  };
}

function doorScores(
  network: Record<string, unknown> = {},
  composite: Record<string, unknown> | null = null,
) {
  return {
    networks: [
      {
        network: "youtube",
        trust: doorScore(),
        performance: doorScore({
          value: 64,
          formulaVersion: "perf-v1.0",
          codes: PERF_CODES,
        }),
        ...network,
      },
    ],
    composite,
  };
}

/** The layer A creator the door serves beside the scores (profiles.creator_layer_a(), 0457). */
const LAYER_A_CREATOR = {
  alias: "Creator",
  headline: null,
  bio: null,
  primary_topic: null,
  residence_country: "FR",
  travel_scope: null,
  collaboration_experience: null,
  main_audience_country: null,
  main_audience_share_band: null,
  audience_gender_band: null,
  delivery_lead: null,
  max_exclusivity: null,
  accepts_non_monetary: false,
  availability: null,
  first_published_month: null,
  secondary_topics: [],
  tones: [],
  publication_languages: [],
  formats: [],
  usage_rights: [],
  audience_bands: [],
  lines: [
    {
      networkCode: "youtube",
      isPrimary: true,
      audienceBand: "10k_50k",
      reachBand: null,
      publicationFrequency: null,
      commentBand: null,
      engagementBand: null,
      figuresSource: "official_api_stale",
      figuresMeasuredAt: "2026-12-01",
      badges: [],
      audience: null,
    },
  ],
  visuals: [],
};

function doorTx(scores: unknown): Transaction {
  return {
    execute: async () => [
      {
        answer: {
          state: "profile",
          creator: LAYER_A_CREATOR,
          residenceRegion: null,
          reasons: [
            { code: "primary_topic", params: { topic: "food" } },
            { code: "audience_verified", params: { network: "youtube" } },
          ],
          vigilance: null,
          scores,
        },
      },
    ],
  } as unknown as Transaction;
}

describe("SAG-T7 layer A: the scores of the opened profile, mapped then parsed strict (SAFS-5, D114)", () => {
  it("serves the door's notes, statuses, confidences, periods and codes, and null for unverified", async () => {
    const answer = await openCreatorProfile(
      doorTx(
        doorScores(
          {
            trust: doorScore({
              status: "unverified",
              value: null,
              confidence: "none",
              codes: UNVERIFIED_CODES,
            }),
          },
          {
            ...doorScore({
              value: 61,
              formulaVersion: "perf-v1.0",
              codes: COMPOSITE_CODES,
            }),
            disparity: true,
          },
        ),
      ),
      "Creator",
    );
    expect(answer.state).toBe("profile");
    const scores = answer.state === "profile" ? answer.scores : undefined;
    expect(scores?.networks[0]?.trust).toEqual({
      status: "unverified",
      value: null,
      confidence: "none",
      formulaVersion: "trust-v1.0",
      ...PERIOD,
      codes: UNVERIFIED_CODES,
    });
    expect(scores?.networks[0]?.performance.value).toBe(64);
    expect(scores?.composite?.disparity).toBe(true);
    expect(layerAScoresOf({ networks: [], composite: null })).toEqual({
      networks: [],
      composite: null,
    });
  });

  it("refuses a raw figure, an identifier or an unexpected key anywhere in the scores", async () => {
    for (const raw of [
      doorScores({ followersCount: 24300 }),
      doorScores({ socialAccountId: LINE_PRIMARY }),
      doorScores({ trust: doorScore({ views: 125000 }) }),
      doorScores({ performance: doorScore({ engagementRate: 0.042 }) }),
      { ...doorScores(), handle: "@creator" },
      doorScores(
        {},
        {
          ...doorScore({ codes: COMPOSITE_CODES }),
          disparity: false,
          computedAt: "2026-12-30T10:00:00.123Z",
        },
      ),
    ]) {
      expect(() => layerAScoresOf(raw)).toThrow();
      await expect(
        openCreatorProfile(doorTx(raw), "Creator"),
      ).rejects.toThrow();
    }
  });

  it("EC-SAG-04-1: refuses scores the contract does not hold: a value without its status, 1 code, a duplicate network", () => {
    expect(() =>
      layerAScoresOf(
        doorScores({ trust: doorScore({ status: "unverified" }) }),
      ),
    ).toThrow();
    expect(() =>
      layerAScoresOf(
        doorScores({ trust: doorScore({ codes: ["trust.data.api_full"] }) }),
      ),
    ).toThrow();
    const twice = doorScores();
    expect(() =>
      layerAScoresOf({
        ...twice,
        networks: [...twice.networks, ...twice.networks],
      }),
    ).toThrow();
    // the door's answer without its scores key: a fault, never a profile served without them
    expect(() => layerAScoresOf(undefined)).toThrow();
  });
  it("EC-SAG-08-1: scores stay optional in the response contract until the screen reads them (SAH), but a scores object present is still parsed strict", () => {
    const profile = creatorSearchProfileResponseSchema.options[2];
    expect(profile.shape.state.value).toBe("profile");
    expect(profile.shape.scores.safeParse(undefined).success).toBe(true);
    expect(
      profile.shape.scores.safeParse({ networks: [], composite: null }).success,
    ).toBe(true);
    expect(
      profile.shape.scores.safeParse({
        networks: [],
        composite: null,
        followersCount: 24300,
      }).success,
    ).toBe(false);
    // apps/api always serves them: the door's answer without scores is a fault, never a profile
    expect(() => layerAScoresOf(undefined)).toThrow();
  });
});
