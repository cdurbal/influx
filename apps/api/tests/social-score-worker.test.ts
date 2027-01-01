// SAG-T6 — the E-8 `social.compute_scores` worker without a database (archives/jalons/sag/modele.md §2-§4;
// RG-SC01, D119, D120, SAFT-3, SAFS-2 option A, SAFS-9, D60). The doors of 0460 are replaced by an
// in-memory store; the documents have the shape `read_scoring_inputs` and `read_benchmarks` return
// (Postgres instants with an offset and microseconds, bigint identifiers as numbers). The figures of
// the account are profile P1 of the SAF corpus (05 §4): Trust 100, Performance 87 on 9 contents.
import { SCORING_WEIGHTS } from "@influx/domain/scoring";
import { describe, expect, it } from "vitest";
import {
  cohortSamplesOf,
  computeLineScores,
  createSocialScoreWorker,
  isoWeekOf,
  SCORE_RETRY_BACKOFF_SECONDS,
  scoreRetryDelaySeconds,
  scoringCohortsOf,
  scoringInputsOf,
  type ScorePayload,
  type ScoreStore,
} from "../src/domains/social/score-worker.ts";
import type {
  ClaimedScoreJob,
  CohortSampleRow,
} from "../src/domains/social/worker/repository.ts";

const NOW = Date.parse("2027-01-01T08:00:00.000Z");
const AS_OF = "2027-01-01";
const DAY = 86_400_000;
const ACCOUNT = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
const LINE = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const LINE_B = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const LINE_IG = "dddddddd-dddd-4ddd-8ddd-dddddddddddd";
const READONLY = "https://www.googleapis.com/auth/youtube.readonly";
const ANALYTICS = "https://www.googleapis.com/auth/yt-analytics.readonly";
const DRIFT_KEY = "ANOM_IDENTITY_DRIFT:2026-12-22";

/** An instant as Postgres renders a timestamptz inside jsonb. */
const pg = (offset: number): string =>
  new Date(Date.parse(AS_OF) + offset * DAY)
    .toISOString()
    .replace(/\.(\d{3})Z$/, ".$1000+00:00");

type Doc = Record<string, unknown>;

const GROUPS = [
  {
    rates: { likes: 0.035, comments: 0.005, shares: 0 },
    items: [
      [-86, 8000],
      [-76, 12400],
      [-63, 14200],
      [-56, 18000],
    ],
  },
  {
    rates: { likes: 0.04, comments: 0.005, shares: 0 },
    items: [
      [-44, 12000],
      [-36, 13600],
      [-27, 15000],
      [-17, 16600],
      [-4, 21000],
    ],
  },
] as const;

/** Instagram measures exposure by reach (content-metrics.ts): the same figures are given as reach. */
function contentsP1(withReach = false): Doc[] {
  let id = 100;
  return GROUPS.flatMap((group) =>
    group.items.map(([offset, views]) => {
      id += 1;
      return {
        id,
        format: "long_video",
        publishedAt: pg(offset),
        isPublic: true,
        excluded: false,
        metrics: {
          collectedAt: pg(offset + 1),
          views,
          reach: withReach ? views : null,
          likes: Math.round(views * group.rates.likes),
          comments: Math.round(views * group.rates.comments),
          shares: Math.round(views * group.rates.shares),
          saves: null,
        },
      };
    }),
  );
}

function documentP1(
  overrides: {
    line?: Doc;
    networkCode?: string;
    socialAccountId?: string;
    connection?: Doc | null;
    contents?: Doc[];
    identityAlerts?: Doc[];
    signals?: Doc;
    siblings?: Doc[];
    badges?: Doc[];
    snapshots?: Doc[];
  } = {},
): Doc {
  const socialAccountId = overrides.socialAccountId ?? LINE;
  const networkCode = overrides.networkCode ?? "youtube";
  return {
    line: {
      socialAccountId,
      accountId: ACCOUNT,
      networkCode,
      isPrimary: true,
      isPublished: true,
      audienceTier: "micro",
      primaryTopicCode: "tech",
      ...overrides.line,
    },
    connection:
      overrides.connection === undefined
        ? {
            status: "connected",
            connectedAt: pg(-120),
            statusSince: pg(-120),
            grantedScopes: [READONLY, ANALYTICS],
          }
        : overrides.connection,
    badges: overrides.badges ?? [],
    checks: [],
    snapshots:
      overrides.snapshots ??
      [
        [-120, 11000],
        [-90, 12200],
        [-60, 14300],
        [-30, 16400],
        [-2, 18500],
      ].map(([offset, followers]) => ({
        collectedAt: pg(offset ?? 0),
        provenance: "official_api_data",
        followers,
      })),
    contents: overrides.contents ?? contentsP1(),
    identityAlerts: overrides.identityAlerts ?? [],
    signals: overrides.signals ?? { benignKeys: [], actionedKeys: [] },
    siblings: overrides.siblings ?? [
      {
        socialAccountId,
        networkCode,
        isSelf: true,
        performance: null,
        followers: 18500,
      },
    ],
  };
}

// The curves of prior set micro-long of the corpus (activation in hundredths: views per follower).
const CURVES = {
  views: [5000, 7000, 9000, 11800, 14200, 16000],
  activation: [15, 25, 40, 55, 70, 80].map((hundredths) => hundredths / 100),
  engagement: [0.02, 0.03, 0.035, 0.042, 0.057, 0.07],
  comment_ratio: [0.0008, 0.0015, 0.0025, 0.0037, 0.0052, 0.007],
};
const SIGNATURES = {
  views: "exposure",
  activation: "exposure",
  engagement: "likes+comments+shares",
  comment_ratio: "comments",
} as const;

function benchmarksOf(network: string, anchors?: readonly unknown[]): Doc {
  return {
    priors: (
      ["views", "activation", "engagement", "comment_ratio"] as const
    ).map((metric) => ({
      network,
      format: "long_video",
      tier: "micro",
      metric,
      signature: SIGNATURES[metric],
      version: "yt-v1-05s4",
      anchors: anchors ?? CURVES[metric],
    })),
    samples: [],
  };
}

function job(
  socialAccountId: string,
  networkCode = "youtube",
  attempts = 1,
  reasons: readonly string[] = ["sync_completed"],
): ClaimedScoreJob {
  return {
    socialAccountId,
    accountId: ACCOUNT,
    networkCode,
    generation: "3",
    reasons,
    attempts,
  };
}

type Calls = {
  claims: number;
  reads: string[];
  benchmarks: string[];
  persisted: { line: string; generation: string; payload: ScorePayload }[];
  failed: { line: string; code: string; retry: number }[];
  replaced: { line: string; samples: readonly CohortSampleRow[] }[];
  enqueued: string[];
};

function fakeStore(setup: {
  turns: ClaimedScoreJob[][];
  inputs: Record<string, unknown>;
  benchmarks?: Record<string, unknown>;
  failRead?: ReadonlySet<string>;
  failPersist?: ReadonlySet<string>;
}): { store: ScoreStore; calls: Calls } {
  const calls: Calls = {
    claims: 0,
    reads: [],
    benchmarks: [],
    persisted: [],
    failed: [],
    replaced: [],
    enqueued: [],
  };
  const store: ScoreStore = {
    async claim(params) {
      expect(params.limit).toBeGreaterThanOrEqual(1);
      expect(params.staleAfterSeconds).toBeGreaterThanOrEqual(30);
      const turn = setup.turns[calls.claims] ?? [];
      calls.claims += 1;
      return turn;
    },
    async readInputs(line, windowDays) {
      expect(windowDays).toBe(180);
      calls.reads.push(line);
      if (setup.failRead?.has(line) === true) {
        throw Object.assign(new Error("boom 18500"), { code: "40001" });
      }
      return setup.inputs[line] ?? null;
    },
    async readBenchmarks(network, minSample) {
      expect(minSample).toBe(30);
      calls.benchmarks.push(network);
      return setup.benchmarks?.[network] ?? { priors: [], samples: [] };
    },
    async persist(line, generation, payload) {
      if (setup.failPersist?.has(line) === true) {
        throw Object.assign(new Error("persist"), { code: "23514" });
      }
      calls.persisted.push({ line, generation, payload });
      return {
        persisted: true,
        settled: true,
        newSignals: payload.signals.length,
      };
    },
    async fail(line, code, retry) {
      calls.failed.push({ line, code, retry });
      return true;
    },
    async replaceSamples(line, samples) {
      calls.replaced.push({ line, samples });
      return samples.length;
    },
    async enqueueAll(reason) {
      calls.enqueued.push(reason);
      return 3;
    },
  };
  return { store, calls };
}

type Entry = {
  level: string;
  object: Record<string, unknown>;
  message: string;
};

function recordingLogger(): {
  entries: Entry[];
  info: (o: object, m: string) => void;
  warn: (o: object, m: string) => void;
  error: (o: object, m: string) => void;
} {
  const entries: Entry[] = [];
  const push = (level: string) => (object: object, message: string) => {
    entries.push({ level, object: object as Record<string, unknown>, message });
  };
  return {
    entries,
    info: push("info"),
    warn: push("warn"),
    error: push("error"),
  };
}

function workerWith(store: ScoreStore, logger = recordingLogger()) {
  return createSocialScoreWorker({
    store,
    worker: "worker-test-1",
    logger,
    now: () => NOW,
    sleep: async () => {},
  });
}

function inputsOrThrow(document: unknown) {
  const inputs = scoringInputsOf(document);
  if (inputs === null || inputs.network === null) throw new Error("no inputs");
  return { inputs, network: inputs.network };
}

const snapshotOf = (payload: ScorePayload, type: string) => {
  const found = payload.snapshots.find((entry) => entry.scoreType === type);
  if (found === undefined) throw new Error(`no ${type}`);
  return found;
};

describe("SAG-T6: the explicit mapping of the documents of 0460", () => {
  it("maps every field by name: instants in the Z form, an absent figure null and never 0, unknown values left out", () => {
    const inputs = scoringInputsOf(
      documentP1({
        badges: [
          { level: "account_verified", state: "active", grantedAt: pg(-5) },
          { level: "mystery_level", state: "active", grantedAt: pg(-5) },
        ],
        snapshots: [
          {
            collectedAt: pg(-3),
            provenance: "official_api_data",
            followers: null,
          },
          { collectedAt: pg(-2), provenance: "rumour", followers: 10 },
          { collectedAt: pg(-1), provenance: "agent_observed" },
        ],
        contents: [
          {
            id: 7,
            format: "podcast",
            publishedAt: pg(-9),
            isPublic: true,
            excluded: false,
            metrics: { collectedAt: pg(-8), views: 1200 },
          },
        ],
      }),
    );
    expect(inputs).not.toBeNull();
    expect(inputs?.connection).toEqual({
      status: "connected",
      connectedAt: "2026-09-03T00:00:00.000Z",
      statusSince: "2026-09-03T00:00:00.000Z",
      analyticsGranted: true,
    });
    expect(inputs?.badges).toEqual([
      {
        level: "account_verified",
        state: "active",
        verifiedAt: "2026-12-27T00:00:00.000Z",
      },
    ]);
    expect(inputs?.snapshots).toEqual([
      {
        collectedAt: "2026-12-29T00:00:00.000Z",
        provenance: "official_api_data",
        followers: null,
      },
      {
        collectedAt: "2026-12-31T00:00:00.000Z",
        provenance: "agent_observed",
        followers: null,
      },
    ]);
    expect(inputs?.contents).toEqual([
      {
        id: "7",
        format: "unknown",
        publishedAt: "2026-12-23T00:00:00.000Z",
        isPublic: true,
        excluded: false,
        metrics: {
          collectedAt: "2026-12-24T00:00:00.000Z",
          views: 1200,
          reach: null,
          likes: null,
          comments: null,
          shares: null,
          saves: null,
        },
      },
    ]);
  });

  it("counts a content once whatever the document repeats (SAFT-3)", () => {
    const contents = contentsP1();
    const doubled = [...contents, ...contents.slice(0, 4)];
    const { inputs, network } = inputsOrThrow(
      documentP1({ contents: doubled }),
    );
    expect(inputs.contents).toHaveLength(9);
    const scores = computeLineScores(
      inputs,
      network,
      scoringCohortsOf(benchmarksOf("youtube")),
      AS_OF,
    );
    expect(scores.performance.value).toBe(87);
    expect(scores.performance.formats[0]?.contentCount).toBe(9);
  });

  it("grants analytics only on the analytics scope of the network", () => {
    const without = scoringInputsOf(
      documentP1({
        connection: {
          status: "connected",
          connectedAt: pg(-120),
          statusSince: pg(-120),
          grantedScopes: [READONLY],
        },
      }),
    );
    expect(without?.connection?.analyticsGranted).toBe(false);
    const elsewhere = scoringInputsOf(
      documentP1({
        networkCode: "instagram",
        connection: {
          status: "connected",
          connectedAt: pg(-120),
          statusSince: null,
          grantedScopes: [ANALYTICS],
        },
      }),
    );
    expect(elsewhere?.connection?.analyticsGranted).toBe(false);
    expect(elsewhere?.connection?.statusSince).toBe(
      elsewhere?.connection?.connectedAt,
    );
  });

  it("EC-SAG-05-1: skips the exact cohort without a topic and every cohort without a tier: Performance null, never 0 (D120)", () => {
    const noTopic = scoringInputsOf(
      documentP1({ line: { primaryTopicCode: null } }),
    );
    expect(noTopic?.primaryTopicCode).toBe("all");
    const { inputs, network } = inputsOrThrow(
      documentP1({ line: { audienceTier: null, isPublished: false } }),
    );
    expect(inputs.audienceTier).toBeNull();
    const scores = computeLineScores(
      inputs,
      network,
      scoringCohortsOf(benchmarksOf("youtube")),
      AS_OF,
    );
    expect(scores.performance).toMatchObject({
      value: null,
      status: "insufficient_data",
    });
    expect(scores.provisional.value).toBe(100);
  });

  it("reads an unknown line or an unreadable document as nothing, and a network outside the scored ones as not scored", () => {
    expect(scoringInputsOf(null)).toBeNull();
    expect(scoringInputsOf({ line: { networkCode: "youtube" } })).toBeNull();
    expect(
      scoringInputsOf(documentP1({ networkCode: "linkedin" }))?.network,
    ).toBeNull();
  });

  it("passes a malformed curve on to the engine, and leaves out a cohort of an unknown cell", () => {
    const cohorts = scoringCohortsOf({
      priors: [
        {
          network: "youtube",
          format: "long_video",
          tier: "micro",
          metric: "views",
          signature: "exposure",
          version: "v9",
          anchors: [1, "x", 3],
        },
        {
          network: "myspace",
          format: "long_video",
          tier: "micro",
          metric: "views",
          signature: "exposure",
          version: "v9",
          anchors: [1, 2, 3, 4, 5, 6],
        },
      ],
      samples: [
        {
          network: "youtube",
          format: "long_video",
          tier: "micro",
          topic: "all",
          metric: "views",
          signature: "exposure",
          values: [1, 2],
        },
      ],
    });
    expect(cohorts.priors).toHaveLength(1);
    expect(cohorts.priors[0]?.anchors[1]).toBeNaN();
    expect(cohorts.samples).toEqual([
      {
        network: "youtube",
        format: "long_video",
        tier: "micro",
        topic: "all",
        metric: "views",
        signature: "exposure",
        values: [1, 2],
      },
    ]);
  });
});

describe("SAG-T6: the engine only, two Trust passages (SAFS-2, option A)", () => {
  const cohorts = scoringCohortsOf(benchmarksOf("youtube"));
  const drift = [{ detectedAt: pg(-10), resolvedAt: null }];

  it("computes profile P1 as the corpus does: Trust 100 twice, Performance 87", () => {
    const { inputs, network } = inputsOrThrow(documentP1());
    const scores = computeLineScores(inputs, network, cohorts, AS_OF);
    expect(scores.provisional).toMatchObject({
      value: 100,
      status: "computed",
      confidence: "high",
    });
    expect(scores.served.value).toBe(100);
    expect(scores.performance).toMatchObject({
      value: 87,
      status: "computed",
      confidence: "medium",
    });
  });

  it("an open signal lowers the provisional Trust only; the served one moves neither note nor codes", () => {
    const { inputs, network } = inputsOrThrow(
      documentP1({ identityAlerts: drift }),
    );
    const scores = computeLineScores(inputs, network, cohorts, AS_OF);
    expect(scores.provisional.components.t6).toBe(5);
    expect(scores.provisional.value).toBe(95);
    expect(scores.provisional.requiresReview).toBe(true);
    expect(scores.served.value).toBe(100);
    expect(scores.served.components.t6).toBe(10);
  });

  it("a reviewed_actioned signal deducts in both passages; a reviewed_benign one in neither", () => {
    const actioned = inputsOrThrow(
      documentP1({
        identityAlerts: drift,
        signals: { benignKeys: [], actionedKeys: [DRIFT_KEY] },
      }),
    );
    const a = computeLineScores(
      actioned.inputs,
      actioned.network,
      cohorts,
      AS_OF,
    );
    expect([a.provisional.value, a.served.value]).toEqual([95, 95]);
    const benign = inputsOrThrow(
      documentP1({
        identityAlerts: drift,
        signals: { benignKeys: [DRIFT_KEY], actionedKeys: [] },
      }),
    );
    const b = computeLineScores(benign.inputs, benign.network, cohorts, AS_OF);
    expect([b.provisional.value, b.served.value]).toEqual([100, 100]);
    expect(b.provisional.requiresReview).toBe(false);
  });
});

describe("SAG-T6: the turn of E-8", () => {
  it("persists trust_provisional (with the advice), trust and performance, the signals of P, in one call per line", async () => {
    const { store, calls } = fakeStore({
      turns: [[job(LINE)]],
      inputs: {
        [LINE]: documentP1({
          identityAlerts: [{ detectedAt: pg(-10), resolvedAt: null }],
        }),
      },
      benchmarks: { youtube: benchmarksOf("youtube") },
    });
    expect(await workerWith(store).turn()).toBe(1);
    expect(calls.persisted).toHaveLength(1);
    const { line, generation, payload } = calls.persisted[0] ?? {
      line: "",
      generation: "",
      payload: { snapshots: [], signals: [] },
    };
    expect([line, generation]).toEqual([LINE, "3"]);
    expect(payload.snapshots.map((entry) => entry.scoreType)).toEqual([
      "trust_provisional",
      "trust",
      "performance",
    ]);
    const provisional = snapshotOf(payload, "trust_provisional");
    const served = snapshotOf(payload, "trust");
    const performance = snapshotOf(payload, "performance");
    expect(provisional).toMatchObject({
      value: 95,
      formulaVersion: "trust-v1.0",
      asOf: AS_OF,
    });
    expect(provisional.explanationCodes).toContain(
      "trust.integrity.variation_under_review",
    );
    expect(served).toMatchObject({ value: 100, adviceCodes: [] });
    expect(served.explanationCodes).not.toContain(
      "trust.integrity.variation_under_review",
    );
    expect(served.explanationCodes.length).toBeGreaterThanOrEqual(2);
    expect(served.explanationCodes.length).toBeLessThanOrEqual(4);
    expect(performance).toMatchObject({
      value: 87,
      formulaVersion: "perf-v1.0",
      adviceCodes: [],
    });
    expect(performance.formatBreakdown).toHaveLength(1);
    for (const entry of payload.snapshots) {
      expect(Object.keys(entry.subScores)).not.toContain("signals");
    }
    expect(payload.signals).toEqual([
      {
        code: "ANOM_IDENTITY_DRIFT",
        key: DRIFT_KEY,
        windowStart: "2026-12-22",
        windowEnd: "2026-12-22",
        deduction: 5,
        requiresReview: true,
      },
    ]);
    // a single network: no composite, the current one retired
    expect(payload.composite).toBeNull();
    expect(calls.failed).toEqual([]);
  });

  it("computes the composite from the sibling lines through the engine, reading the benchmarks once per network", async () => {
    const siblingsOf = (self: string): Doc[] =>
      [
        { socialAccountId: LINE, networkCode: "youtube" },
        { socialAccountId: LINE_IG, networkCode: "instagram" },
        { socialAccountId: LINE_B, networkCode: "linkedin" },
      ].map((entry) => ({ ...entry, isSelf: entry.socialAccountId === self }));
    const { store, calls } = fakeStore({
      turns: [[job(LINE), job(LINE_IG, "instagram")]],
      inputs: {
        [LINE]: documentP1({ siblings: siblingsOf(LINE) }),
        [LINE_IG]: documentP1({
          socialAccountId: LINE_IG,
          networkCode: "instagram",
          contents: contentsP1(true),
          siblings: siblingsOf(LINE_IG),
        }),
      },
      benchmarks: {
        youtube: benchmarksOf("youtube"),
        instagram: benchmarksOf("instagram"),
      },
    });
    await workerWith(store).turn();
    expect(calls.persisted.map((entry) => entry.line)).toEqual([LINE, LINE_IG]);
    for (const { payload } of calls.persisted) {
      expect(payload.composite).toMatchObject({
        status: "computed",
        value: 87,
        disparity: false,
        formulaVersion: "perf-v1.0",
        explanationCodes: ["perf.global.weighted", "perf.global.consistent"],
      });
    }
    // the linkedin sibling is never read, the benchmarks of each network read once in the turn
    expect(calls.reads).not.toContain(LINE_B);
    expect([...calls.benchmarks].sort()).toEqual(["instagram", "youtube"]);
  });

  it("a malformed prior fails its line only, with a long delay; the next line is persisted (SAFS-9)", async () => {
    const { store, calls } = fakeStore({
      turns: [[job(LINE), job(LINE_B)]],
      inputs: {
        [LINE]: documentP1(),
        [LINE_B]: documentP1({
          socialAccountId: LINE_B,
          line: { audienceTier: null },
        }),
      },
      benchmarks: { youtube: benchmarksOf("youtube", [3, 2, 1, 4, 5, 6]) },
    });
    const logger = recordingLogger();
    expect(await workerWith(store, logger).turn()).toBe(2);
    expect(calls.failed).toEqual([
      { line: LINE, code: "benchmark_invalid_anchors", retry: 21_600 },
    ]);
    expect(calls.persisted.map((entry) => entry.line)).toEqual([LINE_B]);
    expect(
      logger.entries.find((entry) => entry.message === "social.scores.turn")
        ?.object,
    ).toMatchObject({
      claimed: 2,
      persisted: 1,
      failed: 1,
    });
  });

  it("a read or a write that fails is recorded with its code and the delay of its attempt, and the batch goes on", async () => {
    const { store, calls } = fakeStore({
      turns: [
        [
          job(LINE, "youtube", 2),
          job(LINE_B, "youtube", 9),
          job(LINE_IG, "instagram"),
        ],
      ],
      inputs: {
        [LINE_B]: documentP1({ socialAccountId: LINE_B }),
        [LINE_IG]: documentP1({
          socialAccountId: LINE_IG,
          networkCode: "instagram",
        }),
      },
      benchmarks: { youtube: benchmarksOf("youtube") },
      failRead: new Set([LINE]),
      failPersist: new Set([LINE_B]),
    });
    await workerWith(store).turn();
    expect(calls.failed).toEqual([
      { line: LINE, code: "read_failed", retry: 300 },
      { line: LINE_B, code: "persist_failed", retry: 21_600 },
    ]);
    expect(calls.persisted.map((entry) => entry.line)).toEqual([LINE_IG]);
  });

  it("EC-SAG-05-3: settles a line of a network that is not scored without any score, and leaves a vanished line alone", async () => {
    const { store, calls } = fakeStore({
      turns: [[job(LINE, "linkedin"), job(LINE_B)]],
      inputs: { [LINE]: documentP1({ networkCode: "linkedin" }) },
    });
    await workerWith(store).turn();
    expect(calls.persisted).toEqual([
      { line: LINE, generation: "3", payload: { snapshots: [], signals: [] } },
    ]);
    expect(calls.benchmarks).toEqual([]);
    expect(calls.failed).toEqual([]);
  });

  it("logs identifiers, codes and counts only: never a score, a figure, a key or an error message (D60)", async () => {
    const { store } = fakeStore({
      turns: [[job(LINE), job(LINE_B)]],
      inputs: {
        [LINE]: documentP1({
          identityAlerts: [{ detectedAt: pg(-10), resolvedAt: null }],
        }),
      },
      benchmarks: { youtube: benchmarksOf("youtube") },
      failRead: new Set([LINE_B]),
    });
    const logger = recordingLogger();
    await workerWith(store, logger).turn();
    const allowed = new Set([
      "socialAccountId",
      "networkCode",
      "reasons",
      "persisted",
      "settled",
      "newSignals",
      "reviewRequested",
      "errorCode",
      "sqlState",
      "attempts",
      "retryAfterSeconds",
      "claimed",
      "not_scored",
      "line_gone",
      "failed",
    ]);
    expect(logger.entries.length).toBeGreaterThanOrEqual(3);
    for (const entry of logger.entries) {
      for (const key of Object.keys(entry.object))
        expect(allowed.has(key), key).toBe(true);
    }
    const bytes = JSON.stringify(logger.entries);
    for (const forbidden of ["18500", "boom", "ANOM_", "trust.", '"value"']) {
      expect(bytes).not.toContain(forbidden);
    }
  });

  it("runs until stopped, faster after a claimed turn, and survives a failed claim", async () => {
    const sleeps: number[] = [];
    const controller = new AbortController();
    let claims = 0;
    const enqueued: string[] = [];
    const store: ScoreStore = {
      async claim() {
        claims += 1;
        if (claims === 2) throw new Error("claim");
        if (claims === 4) controller.abort();
        return claims === 1 ? [job(LINE)] : [];
      },
      readInputs: async () => null,
      readBenchmarks: async () => ({}),
      persist: async () => ({ persisted: true, settled: true, newSignals: 0 }),
      fail: async () => true,
      replaceSamples: async () => 0,
      enqueueAll: async (reason) => {
        enqueued.push(reason);
        return 0;
      },
    };
    const logger = recordingLogger();
    await createSocialScoreWorker({
      store,
      worker: "worker-test-1",
      logger,
      now: () => NOW,
      sleep: async (ms) => {
        sleeps.push(ms);
      },
      activeIntervalMs: 1,
      idleIntervalMs: 2,
    }).run(controller.signal);
    expect(sleeps).toEqual([1, 2, 2]);
    // the first turn of the week enqueues the refresh, the first empty turn after it the recomputation
    expect(enqueued).toEqual(["benchmark_refresh", "recompute"]);
    expect(
      logger.entries.some(
        (entry) => entry.message === "social.scores.turn_failed",
      ),
    ).toBe(true);
  });

  it("backs off by attempt, the last delay repeated", () => {
    expect(scoreRetryDelaySeconds(0)).toBe(SCORE_RETRY_BACKOFF_SECONDS[0]);
    expect(scoreRetryDelaySeconds(3)).toBe(900);
    expect(scoreRetryDelaySeconds(40)).toBe(21_600);
  });
});

// SAG-06: the weekly benchmark refresh (05 §3.3) -----------------------------------------------------

/** `n` values of one metric around an anchor curve, ascending: a cohort of `n` accounts. */
function cohortOf(n: number): Doc[] {
  return (["views", "activation", "engagement", "comment_ratio"] as const).map(
    (metric) => ({
      network: "youtube",
      format: "long_video",
      tier: "micro",
      topic: "tech",
      metric,
      signature: SIGNATURES[metric],
      values: Array.from(
        { length: n },
        (_, index) => (CURVES[metric][0] ?? 0) * (1 + index / n),
      ),
    }),
  );
}

const sourceOfFormat = (payload: ScorePayload): unknown => {
  const formats = (
    snapshotOf(payload, "performance").subScores as {
      formats: { cohortSource: string | null }[];
    }
  ).formats;
  return formats[0]?.cohortSource;
};

describe("SAG-T6: the weekly benchmark refresh (05 §3.3)", () => {
  it("a refresh job replaces the cohort values of its line with the figures the engine ranks, by format, metric and signature", async () => {
    const { store, calls } = fakeStore({
      turns: [[job(LINE, "youtube", 1, ["benchmark_refresh"])]],
      inputs: { [LINE]: documentP1() },
      benchmarks: { youtube: benchmarksOf("youtube") },
    });
    await workerWith(store).turn();
    expect(calls.replaced).toHaveLength(1);
    const { line, samples } = calls.replaced[0] ?? { line: "", samples: [] };
    expect(line).toBe(LINE);
    expect(
      samples.map((entry) => [entry.format, entry.metric, entry.signature]),
    ).toEqual([
      ["long_video", "views", "exposure"],
      ["long_video", "activation", "exposure"],
      ["long_video", "engagement", "likes+comments+shares"],
      ["long_video", "comment_ratio", "comments"],
    ]);
    // the median exposure of the 9 contents of P1 and its ratio to the 18 500 verified followers
    expect(samples[0]?.value).toBe(14200);
    expect(samples[1]?.value).toBeCloseTo(14200 / 18500, 10);
    for (const entry of samples) {
      expect(Number.isFinite(entry.value)).toBe(true);
      expect(entry.value).toBeGreaterThan(0);
    }
    expect(calls.persisted).toHaveLength(1);
  });

  it("a job without the refresh reason writes no cohort value", async () => {
    const { store, calls } = fakeStore({
      turns: [[job(LINE)]],
      inputs: { [LINE]: documentP1() },
      benchmarks: { youtube: benchmarksOf("youtube") },
    });
    await workerWith(store).turn();
    expect(calls.replaced).toEqual([]);
  });

  it("EC-SAG-06-1: the Trust filter: a line at 49 feeds no cohort, a line at 50 does (the threshold of weights.ts)", () => {
    const { inputs, network } = inputsOrThrow(documentP1());
    expect(cohortSamplesOf(inputs, network, 49, AS_OF)).toEqual([]);
    expect(cohortSamplesOf(inputs, network, 50, AS_OF).length).toBe(4);
    expect(cohortSamplesOf(inputs, network, 100, AS_OF).length).toBe(4);
    expect(cohortSamplesOf(inputs, network, null, AS_OF)).toEqual([]);
  });

  it("a suspended or lost connection, or a line without a tier, feeds no cohort and withdraws its values", async () => {
    const { store, calls } = fakeStore({
      turns: [
        [
          job(LINE, "youtube", 1, ["benchmark_refresh"]),
          job(LINE_B, "youtube", 1, ["benchmark_refresh"]),
        ],
      ],
      inputs: {
        [LINE]: documentP1({
          connection: {
            status: "suspended_by_admin",
            connectedAt: pg(-120),
            statusSince: pg(-5),
            grantedScopes: [READONLY],
          },
        }),
        [LINE_B]: documentP1({
          socialAccountId: LINE_B,
          line: { audienceTier: null },
        }),
      },
      benchmarks: { youtube: benchmarksOf("youtube") },
    });
    await workerWith(store).turn();
    expect(calls.replaced).toEqual([
      { line: LINE, samples: [] },
      { line: LINE_B, samples: [] },
    ]);
  });

  it("N_min: a group of 29 accounts leaves the prior curve in force, a group of 30 is used", async () => {
    const run = async (n: number): Promise<unknown> => {
      const { store, calls } = fakeStore({
        turns: [[job(LINE)]],
        inputs: { [LINE]: documentP1() },
        benchmarks: {
          youtube: { ...benchmarksOf("youtube"), samples: cohortOf(n) },
        },
      });
      const worker = workerWith(store);
      await worker.turn();
      return sourceOfFormat(calls.persisted[0]?.payload as ScorePayload);
    };
    expect(await run(29)).toBe("prior");
    expect(await run(30)).toBe("exact");
  });

  it("EC-SAG-06-2: is idempotent per ISO week: one enqueue a week, the next week enqueues again", async () => {
    let clock = NOW;
    const { store, calls } = fakeStore({ turns: [], inputs: {} });
    const worker = createSocialScoreWorker({
      store,
      worker: "worker-test-1",
      logger: recordingLogger(),
      now: () => clock,
      sleep: async () => {},
    });
    expect(await worker.refreshBenchmarks()).toBe(3);
    expect(await worker.refreshBenchmarks()).toBeNull();
    clock += 2 * DAY;
    expect(await worker.refreshBenchmarks()).toBeNull();
    expect(calls.enqueued).toEqual(["benchmark_refresh"]);
    clock += 7 * DAY;
    expect(await worker.refreshBenchmarks()).toBe(3);
    expect(calls.enqueued).toEqual(["benchmark_refresh", "benchmark_refresh"]);
  });

  it("once the refresh wave is drained (an empty turn) every line is recomputed against the new cohorts, once", async () => {
    const { store, calls } = fakeStore({
      turns: [[], [], []],
      inputs: {},
    });
    const worker = workerWith(store);
    await worker.turn();
    expect(calls.enqueued).toEqual([]);
    await worker.refreshBenchmarks();
    await worker.turn();
    await worker.turn();
    expect(calls.enqueued).toEqual(["benchmark_refresh", "recompute"]);
  });

  it("names the ISO week of an instant, UTC, the Thursday deciding its year", () => {
    expect(isoWeekOf(Date.parse("2027-01-01T08:00:00Z"))).toBe("2026-W53");
    expect(isoWeekOf(Date.parse("2027-01-04T00:00:00Z"))).toBe("2027-W01");
    expect(isoWeekOf(Date.parse("2027-01-10T23:59:59Z"))).toBe("2027-W01");
    expect(isoWeekOf(Date.parse("2027-01-11T00:00:00Z"))).toBe("2027-W02");
  });
});

describe("SAG-T6: the AL69 request of the turn, a review and never a sanction (02 §4.5, D34)", () => {
  const T6 = SCORING_WEIGHTS.trust.t6;
  const DRIFT = SCORING_WEIGHTS.anomalies.identityDrift.deduction;
  const DROP = SCORING_WEIGHTS.anomalies.subDrop.deduction;
  // a fall of more than 30 % of the followers in the month: the signal of the lowest deduction
  const fall = [
    [-120, 11000],
    [-90, 12200],
    [-60, 14300],
    [-30, 20000],
    [-2, 13000],
  ].map(([offset, followers]) => ({
    collectedAt: pg(offset ?? 0),
    provenance: "official_api_data",
    followers,
  }));

  async function signalsOf(
    document: Doc,
    passes = 1,
  ): Promise<ScorePayload["signals"][]> {
    const { store, calls } = fakeStore({
      turns: Array.from({ length: passes }, () => [job(LINE)]),
      inputs: { [LINE]: document },
      benchmarks: { youtube: benchmarksOf("youtube") },
    });
    const worker = workerWith(store);
    for (let pass = 0; pass < passes; pass += 1) await worker.turn();
    return calls.persisted.map((entry) => entry.payload.signals);
  }

  it("a deduction at the threshold of weights.ts asks for a review: the request rides on the signal, the threshold is read from the weights", async () => {
    expect(DRIFT).toBeGreaterThanOrEqual(T6.reviewFlagMinPoints);
    const [signals] = await signalsOf(
      documentP1({
        identityAlerts: [{ detectedAt: pg(-10), resolvedAt: null }],
      }),
    );
    expect(signals).toHaveLength(1);
    expect(signals?.[0]).toMatchObject({
      code: "ANOM_IDENTITY_DRIFT",
      deduction: DRIFT,
      requiresReview: true,
    });
  });

  it("a deduction under the threshold is recorded without a review request, so no AL69 follows", async () => {
    expect(DROP).toBeLessThan(T6.reviewFlagMinPoints);
    const [signals] = await signalsOf(documentP1({ snapshots: fall }));
    expect(signals).toHaveLength(1);
    expect(signals?.[0]).toMatchObject({
      code: "ANOM_SUB_DROP",
      deduction: DROP,
      requiresReview: false,
    });
  });

  it("a signal reviewed as benign asks for nothing, and none is sent when no signal stands", async () => {
    const [benign] = await signalsOf(
      documentP1({
        identityAlerts: [{ detectedAt: pg(-10), resolvedAt: null }],
        signals: { benignKeys: [DRIFT_KEY], actionedKeys: [] },
      }),
    );
    expect(benign?.every((signal) => !signal.requiresReview)).toBe(true);
    const [none] = await signalsOf(documentP1());
    expect(none).toEqual([]);
  });

  it("a recomputation names the same signal under the same key, the base keeping one fact per key", async () => {
    const [first, second] = await signalsOf(
      documentP1({
        identityAlerts: [{ detectedAt: pg(-10), resolvedAt: null }],
      }),
      2,
    );
    expect(second).toEqual(first);
    expect(first?.map((signal) => signal.key)).toEqual([DRIFT_KEY]);
  });

  it("the request changes no status, no visibility and no search flag: the payload carries scores and signals only, the served Trust stays whole", async () => {
    const { store, calls } = fakeStore({
      turns: [[job(LINE)]],
      inputs: {
        [LINE]: documentP1({
          identityAlerts: [{ detectedAt: pg(-10), resolvedAt: null }],
        }),
      },
      benchmarks: { youtube: benchmarksOf("youtube") },
    });
    await workerWith(store).turn();
    const payload = calls.persisted[0]?.payload;
    expect(Object.keys(payload ?? {}).sort()).toEqual([
      "composite",
      "signals",
      "snapshots",
    ]);
    expect(snapshotOf(payload as ScorePayload, "trust").value).toBe(100);
    for (const signal of payload?.signals ?? []) {
      expect(Object.keys(signal).sort()).toEqual([
        "code",
        "deduction",
        "key",
        "requiresReview",
        "windowEnd",
        "windowStart",
      ]);
    }
    expect(calls.failed).toEqual([]);
  });
});
