// The technical alerts of D60 (02 §20.5, §20.6; 15 RG165): the pure part — each threshold against
// its measure, the states (raised, recalled further and further apart, resolved), what is critical
// and what waits for the e-mail of the day (D108), the recipients. No database, no clock: the
// instants are given.
import { describe, expect, it } from "vitest";
import { p95UpperBoundMs } from "../src/domains/ops/buckets.ts";
import {
  applyRound,
  CRITICAL_ALERT_CODES,
  dailyDigestDue,
  DEFAULT_AL49_DEFINITION,
  digestAudiences,
  digestItems,
  evaluateSnapshot,
  newErrorsSince,
  recipientsOf,
  REMINDER_INTERVAL_MS,
  REMINDER_MAX_INTERVAL_MS,
  reminderIntervalMs,
  saidInDigest,
  siteUnreachableConditions,
  slowPageConditions,
  undelivered,
  workerStoppedCondition,
  type AlertCondition,
  type AlertDefinition,
  type AlertSnapshot,
  type ProbeResult,
  type StoredAlertState,
} from "../src/domains/ops/technical-alerts.ts";

const T0 = new Date("2026-10-22T08:00:00Z");

function after(ms: number): Date {
  return new Date(T0.getTime() + ms);
}

function definition(
  nature: AlertDefinition["nature"],
  threshold: Record<string, unknown> = {},
  overrides: Partial<AlertDefinition> = {},
): AlertDefinition {
  return {
    nature,
    threshold,
    recipientRoles: ["on_call"],
    isActive: true,
    ...overrides,
  };
}

function condition(
  code: string,
  active: boolean,
  subjectKey = "",
): AlertCondition {
  return { code, subjectKey, active, value: { measured: active ? 2 : 0 } };
}

const STATE = { AL49: definition("etat") };

describe("applyRound: a critical alert (15 RG64, RG165, D108)", () => {
  it("rises with an e-mail, stays quiet under 30 min, is recalled at 30 min, then resolved", () => {
    const raised = applyRound(
      [],
      [condition("AL49", true)],
      STATE,
      new Set(["AL49"]),
      T0,
    );
    expect(raised.notifications.map((n) => n.kind)).toEqual(["raised"]);
    expect(raised.states).toEqual([
      expect.objectContaining({
        code: "AL49",
        state: "open",
        openedAt: T0.toISOString(),
        lastNotifiedAt: T0.toISOString(),
        notifiedCount: 1,
      }),
    ]);

    const quiet = applyRound(
      raised.states,
      [condition("AL49", true)],
      STATE,
      new Set(["AL49"]),
      after(REMINDER_INTERVAL_MS - 1),
    );
    expect(quiet).toEqual({ states: [], notifications: [] });

    const recalled = applyRound(
      raised.states,
      [condition("AL49", true)],
      STATE,
      new Set(["AL49"]),
      after(REMINDER_INTERVAL_MS),
    );
    expect(recalled.notifications).toEqual([
      expect.objectContaining({
        kind: "reminder",
        sequence: 2,
        openedAt: T0.toISOString(),
      }),
    ]);

    const resolved = applyRound(
      recalled.states,
      [condition("AL49", false)],
      STATE,
      new Set(["AL49"]),
      after(REMINDER_INTERVAL_MS + 60_000),
    );
    expect(resolved.notifications.map((n) => n.kind)).toEqual(["resolved"]);
    expect(resolved.states[0]).toEqual(
      expect.objectContaining({
        state: "resolved",
        resolvedAt: after(REMINDER_INTERVAL_MS + 60_000).toISOString(),
      }),
    );
  });

  it("doubles the wait between two reminders, up to a day", () => {
    const halfHours = [1, 2, 3, 4, 5, 6, 7, 2102].map(
      (count) => reminderIntervalMs(count) / REMINDER_INTERVAL_MS,
    );
    expect(halfHours).toEqual([1, 2, 4, 8, 16, 32, 48, 48]);
  });

  it("an alert nobody closes sends 6 e-mails its first day, then one a day", () => {
    const sentAt: number[] = [];
    let states: readonly StoredAlertState[] = [];
    const minutes = (4 * REMINDER_MAX_INTERVAL_MS) / 60_000;
    for (let minute = 0; minute < minutes; minute += 1) {
      const round = applyRound(
        states,
        [condition("AL49", true)],
        STATE,
        new Set(["AL49"]),
        after(minute * 60_000),
      );
      if (round.states.length > 0) {
        states = round.states;
      }
      sentAt.push(...round.notifications.map(() => minute / 60));
    }
    expect(sentAt).toEqual([0, 0.5, 1.5, 3.5, 7.5, 15.5, 31.5, 55.5, 79.5]);
  });

  it("rises again after a resolution, as a new incident", () => {
    const first = applyRound(
      [],
      [condition("AL49", true)],
      STATE,
      new Set(["AL49"]),
      T0,
    );
    const over = applyRound(
      first.states,
      [condition("AL49", false)],
      STATE,
      new Set(["AL49"]),
      after(60_000),
    );
    const again = applyRound(
      over.states,
      [condition("AL49", true)],
      STATE,
      new Set(["AL49"]),
      after(120_000),
    );
    expect(again.notifications).toEqual([
      expect.objectContaining({
        kind: "raised",
        sequence: 1,
        openedAt: after(120_000).toISOString(),
      }),
    ]);
  });

  it("resolves an open subject that left the measure, when its code was evaluated", () => {
    const definitions = { AL49: definition("etat") };
    const open = applyRound(
      [],
      [condition("AL49", true, "api_health")],
      definitions,
      new Set(["AL49"]),
      T0,
    );
    const gone = applyRound(
      open.states,
      [],
      definitions,
      new Set(["AL49"]),
      after(60_000),
    );
    expect(gone.notifications).toEqual([
      expect.objectContaining({
        code: "AL49",
        subjectKey: "api_health",
        kind: "resolved",
      }),
    ]);
  });

  it("keeps the states of a code that was not evaluated (no threshold, no measure)", () => {
    const open = applyRound(
      [],
      [condition("AL49", true)],
      STATE,
      new Set(["AL49"]),
      T0,
    );
    expect(
      applyRound(open.states, [], STATE, new Set(), after(60_000)),
    ).toEqual({
      states: [],
      notifications: [],
    });
  });

  it("resolves silently once its definition is deactivated by an admin", () => {
    const open = applyRound(
      [],
      [condition("AL49", true)],
      STATE,
      new Set(["AL49"]),
      T0,
    );
    const off = applyRound(
      open.states,
      [condition("AL49", true)],
      { AL49: definition("etat", {}, { isActive: false }) },
      new Set(["AL49"]),
      after(60_000),
    );
    expect(off.notifications).toEqual([]);
    expect(off.states[0]?.state).toBe("resolved");
  });

  it("sends again at once a notification that reached nobody (undelivered)", () => {
    const open = applyRound(
      [],
      [condition("AL49", true)],
      STATE,
      new Set(["AL49"]),
      T0,
    );
    const [saved] = open.states;
    if (saved === undefined) {
      throw new Error("a state was expected");
    }
    const back = undelivered(saved, undefined);
    expect(back).toEqual(
      expect.objectContaining({ lastNotifiedAt: null, notifiedCount: 0 }),
    );
    const retried = applyRound(
      [back],
      [condition("AL49", true)],
      STATE,
      new Set(["AL49"]),
      after(60_000),
    );
    expect(retried.notifications).toEqual([
      expect.objectContaining({ kind: "raised", sequence: 1 }),
    ]);
  });
});

describe("the alerts that are not critical: one e-mail a day for all of them (D108)", () => {
  const definitions = {
    AL49: definition("etat"),
    AL51: definition("evenement", { digest_hour_utc: 7 }),
    AL52: definition("etat"),
    AL62: definition("evenement"),
    AL63: definition("etat", {}, { recipientRoles: ["admin", "on_call"] }),
  };

  /** One round, its states laid over the ones before. */
  function roundOf(
    states: readonly StoredAlertState[],
    conditions: AlertCondition[],
    at: Date,
  ) {
    const outcome = applyRound(
      states,
      conditions,
      definitions,
      new Set(Object.keys(definitions)),
      at,
    );
    const all = new Map(
      [...states, ...outcome.states].map((state) => [
        `${state.code}:${state.subjectKey}`,
        state,
      ]),
    );
    return { notifications: outcome.notifications, states: [...all.values()] };
  }

  const saidOf = (states: readonly StoredAlertState[]) =>
    digestItems(states, definitions).map(({ kind, state }) => [
      state.code,
      kind,
    ]);

  it("counts as critical what cannot be reached: the sign-in, a page or the api, the worker", () => {
    expect([...CRITICAL_ALERT_CODES]).toEqual(["AL48", "AL49", "AL50"]);
  });

  it("sends nothing of its own when one rises, lasts or ends", () => {
    const up = roundOf(
      [],
      [condition("AL52", true), condition("AL62", true)],
      T0,
    );
    const lasting = roundOf(
      up.states,
      [condition("AL52", true), condition("AL62", true)],
      after(3 * REMINDER_MAX_INTERVAL_MS),
    );
    const over = roundOf(
      lasting.states,
      [condition("AL52", false), condition("AL62", false)],
      after(4 * REMINDER_MAX_INTERVAL_MS),
    );
    for (const round of [up, lasting, over]) {
      expect(round.notifications).toEqual([]);
    }
    expect(up.states[0]).toEqual(
      expect.objectContaining({ lastNotifiedAt: null, notifiedCount: 0 }),
    );
  });

  it("says a state alert every day while it lasts, its end once, an event once", () => {
    const both = [condition("AL52", true), condition("AL62", true)];
    const up = roundOf([], both, T0);
    expect(saidOf(up.states)).toEqual([
      ["AL52", "ongoing"],
      ["AL62", "occurred"],
    ]);

    const said = up.states.map((state) =>
      saidInDigest(state, after(60_000).toISOString()),
    );
    expect(saidOf(roundOf(said, both, after(120_000)).states)).toEqual([
      ["AL52", "ongoing"],
    ]);

    const over = roundOf(said, [], after(180_000)).states;
    expect(saidOf(over)).toEqual([["AL52", "ended"]]);
    expect(
      saidOf(
        over.map((state) => saidInDigest(state, after(180_000).toISOString())),
      ),
    ).toEqual([]);
  });

  it("says an alert that rose and ended between two e-mails", () => {
    const up = roundOf([], [condition("AL52", true)], T0);
    expect(saidOf(roundOf(up.states, [], after(60_000)).states)).toEqual([
      ["AL52", "ended"],
    ]);
  });

  it("leaves out the critical alerts, the lines of AL51 and a disabled definition", () => {
    const { states } = roundOf(
      [],
      [
        condition("AL49", true),
        condition("AL51", true, "digest"),
        condition("AL52", true),
      ],
      T0,
    );
    expect(saidOf(states)).toEqual([["AL52", "ongoing"]]);
    expect(
      digestItems(states, {
        AL52: definition("etat", {}, { isActive: false }),
      }),
    ).toEqual([]);
  });

  it("is due once per UTC day, from its hour on", () => {
    const at = (time: string) => new Date(`2026-10-22T${time}Z`);
    expect(dailyDigestDue(definitions.AL51, null, at("06:59:59"))).toBe(false);
    expect(dailyDigestDue(definitions.AL51, null, at("07:00:00"))).toBe(true);
    expect(dailyDigestDue(undefined, "2026-10-21", at("07:00:00"))).toBe(true);
    expect(dailyDigestDue(definitions.AL51, "2026-10-22", at("23:59:59"))).toBe(
      false,
    );
  });

  it("reads the new errors since the last e-mail, else over its window", () => {
    expect(newErrorsSince(definitions.AL51, "2026-10-20T07:00:00Z", T0)).toBe(
      "2026-10-20T07:00:00Z",
    );
    expect(newErrorsSince(definitions.AL51, null, T0)).toBe(
      "2026-10-21T08:00:00.000Z",
    );
  });

  it("gives each recipient the alerts of their roles, one e-mail for those who read the same", () => {
    const { states } = roundOf(
      [],
      [condition("AL52", true), condition("AL63", true, "exec-1")],
      T0,
    );
    const audiences = digestAudiences(
      digestItems(states, definitions),
      definitions.AL51,
      ["ops@x.example", "dev@x.example"],
      ["admin@x.example", "ops@x.example"],
    ).map((audience) => [
      audience.recipients,
      audience.items.map((item) => item.state.code),
      audience.includesNewErrors,
    ]);
    expect(audiences).toEqual([
      [["ops@x.example", "dev@x.example"], ["AL52", "AL63"], true],
      [["admin@x.example"], ["AL63"], false],
    ]);
  });
});

function probe(
  target: ProbeResult["target"],
  outcome: ProbeResult["outcome"],
  durationMs = 120,
): ProbeResult {
  return {
    target,
    checkedAt: T0.toISOString(),
    outcome,
    statusCode: outcome === "up" ? 200 : 503,
    failureCode: outcome === "up" ? null : "status",
    durationMs,
  };
}

describe("AL49 and AL54: the probe kept in memory (02 §20.5)", () => {
  it("raises AL49 for a target after two consecutive failures only", () => {
    const one = siteUnreachableConditions(DEFAULT_AL49_DEFINITION, {
      api_health: [probe("api_health", "up"), probe("api_health", "down")],
      web_home_fr: [probe("web_home_fr", "up")],
    });
    expect(one?.map((c) => [c.subjectKey, c.active])).toEqual([
      ["web_home_fr", false],
      ["api_health", false],
    ]);
    const two = siteUnreachableConditions(DEFAULT_AL49_DEFINITION, {
      api_health: [probe("api_health", "down"), probe("api_health", "down")],
    });
    expect(two).toEqual([
      expect.objectContaining({
        subjectKey: "api_health",
        active: true,
        value: expect.objectContaining({
          consecutiveFailures: 2,
          threshold: 2,
          statusCode: 503,
        }),
      }),
    ]);
  });

  it("leaves AL49 unevaluated without its threshold", () => {
    expect(siteUnreachableConditions(definition("etat"), {})).toBeNull();
  });

  it("raises AL54 on three consecutive loads slower than 2 s, for the pages only", () => {
    const slow = definition("etat", {
      page_max_ms: 2000,
      consecutive_probes: 3,
    });
    const conditions = slowPageConditions(slow, {
      web_home_en: [
        probe("web_home_en", "up", 2500),
        probe("web_home_en", "up", 2100),
        probe("web_home_en", "up", 3000),
      ],
      backoffice_sign_in: [
        probe("backoffice_sign_in", "up", 2500),
        probe("backoffice_sign_in", "down", 2500),
        probe("backoffice_sign_in", "up", 2500),
      ],
      api_health: [
        probe("api_health", "up", 9000),
        probe("api_health", "up", 9000),
        probe("api_health", "up", 9000),
      ],
    });
    expect(conditions?.map((c) => [c.subjectKey, c.active])).toEqual([
      ["web_home_en", true],
      ["backoffice_sign_in", false],
    ]);
  });
});

describe("AL50: the beat of the worker, judged by the api (02 §11.3)", () => {
  const al50 = definition("etat", { heartbeat_max_age_seconds: 60 });

  it("is active beyond 60 s without a beat, and when no beat was ever written", () => {
    const base = { lastLoopTurnAt: null, definition: al50 };
    expect(
      workerStoppedCondition({
        ...base,
        now: "2026-10-22T08:01:00Z",
        lastBeatAt: "2026-10-22T08:00:30Z",
      })?.active,
    ).toBe(false);
    expect(
      workerStoppedCondition({
        ...base,
        now: "2026-10-22T08:01:01Z",
        lastBeatAt: "2026-10-22T08:00:00Z",
      }),
    ).toEqual(
      expect.objectContaining({
        active: true,
        value: expect.objectContaining({ ageSeconds: 61 }),
      }),
    );
    expect(
      workerStoppedCondition({
        ...base,
        now: "2026-10-22T08:01:00Z",
        lastBeatAt: null,
      })?.active,
    ).toBe(true);
  });

  it("decides nothing without its definition or its threshold", () => {
    const base = {
      now: T0.toISOString(),
      lastBeatAt: null,
      lastLoopTurnAt: null,
    };
    expect(workerStoppedCondition({ ...base, definition: null })).toBeNull();
    expect(
      workerStoppedCondition({ ...base, definition: definition("etat") }),
    ).toBeNull();
  });
});

describe("p95 of a histogram of nine buckets (02 §20.5, AL53)", () => {
  it("is the upper bound of the bucket of the 95th percentile", () => {
    expect(p95UpperBoundMs([0, 0, 0, 0, 0, 0, 0, 0, 0])).toBeNull();
    expect(p95UpperBoundMs([95, 0, 0, 0, 0, 0, 5, 0, 0])).toBe(25);
    expect(p95UpperBoundMs([94, 0, 0, 0, 0, 0, 6, 0, 0])).toBe(2500);
    expect(p95UpperBoundMs([0, 0, 0, 0, 0, 0, 0, 0, 3])).toBe(
      Number.POSITIVE_INFINITY,
    );
  });
});

function snapshot(
  measures: AlertSnapshot["measures"],
  definitions: AlertSnapshot["definitions"],
): AlertSnapshot {
  return { now: T0.toISOString(), definitions, measures };
}

function activeOf(
  result: ReturnType<typeof evaluateSnapshot>,
  code: string,
): boolean[] {
  return (
    result
      .find((evaluation) => evaluation.code === code)
      ?.conditions.map((c) => c.active) ?? []
  );
}

describe("evaluateSnapshot: the thresholds of 15 RG165", () => {
  it("AL52: 5xx above 1 % of the responses", () => {
    const al52 = definition("etat", { window_minutes: 5, max_share_bp: 100 });
    expect(
      activeOf(
        evaluateSnapshot(
          snapshot(
            { AL52: { requests: 200, serverErrors: 2 } },
            { AL52: al52 },
          ),
        ),
        "AL52",
      ),
    ).toEqual([false]);
    expect(
      activeOf(
        evaluateSnapshot(
          snapshot(
            { AL52: { requests: 200, serverErrors: 3 } },
            { AL52: al52 },
          ),
        ),
        "AL52",
      ),
    ).toEqual([true]);
    expect(
      activeOf(
        evaluateSnapshot(
          snapshot({ AL52: { requests: 0, serverErrors: 0 } }, { AL52: al52 }),
        ),
        "AL52",
      ),
    ).toEqual([false]);
  });

  it("AL53: p95 above 1 s", () => {
    const al53 = definition("etat", { window_minutes: 10, p95_max_ms: 1000 });
    expect(
      activeOf(
        evaluateSnapshot(
          snapshot(
            { AL53: { buckets: [90, 0, 0, 0, 0, 10, 0, 0, 0] } },
            { AL53: al53 },
          ),
        ),
        "AL53",
      ),
    ).toEqual([false]);
    expect(
      activeOf(
        evaluateSnapshot(
          snapshot(
            { AL53: { buckets: [90, 0, 0, 0, 0, 0, 10, 0, 0] } },
            { AL53: al53 },
          ),
        ),
        "AL53",
      ),
    ).toEqual([true]);
  });

  it("AL55: three times the usual volume, never under the fixed floor; the floor alone without history", () => {
    const al55 = definition("etat", {
      window_minutes: 5,
      usual_multiplier: 3,
      history_days: 14,
      fixed_calls_per_minute: 300,
    });
    const run = (m: NonNullable<AlertSnapshot["measures"]["AL55"]>) =>
      activeOf(evaluateSnapshot(snapshot({ AL55: m }, { AL55: al55 })), "AL55");
    expect(
      run({ callsPerMinute: 301, usualCallsPerMinute: null, historyDays: 3 }),
    ).toEqual([true]);
    expect(
      run({ callsPerMinute: 250, usualCallsPerMinute: 10, historyDays: 14 }),
    ).toEqual([false]);
    expect(
      run({ callsPerMinute: 700, usualCallsPerMinute: 200, historyDays: 14 }),
    ).toEqual([true]);
    expect(
      run({ callsPerMinute: 590, usualCallsPerMinute: 200, historyDays: 14 }),
    ).toEqual([false]);
  });

  it("AL56: 429 above 2 % and at least 20 of them", () => {
    const al56 = definition("etat", {
      window_minutes: 15,
      max_share_bp: 200,
      min_count: 20,
    });
    const run = (requests: number, throttled: number) =>
      activeOf(
        evaluateSnapshot(
          snapshot({ AL56: { requests, throttled } }, { AL56: al56 }),
        ),
        "AL56",
      );
    expect(run(100, 19)).toEqual([false]);
    expect(run(2000, 20)).toEqual([false]);
    expect(run(900, 20)).toEqual([true]);
  });

  it("AL57: the event loop, per service, over a covered window; the memory part off without a limit", () => {
    const al57 = definition("etat", {
      window_minutes: 5,
      event_loop_delay_max_ms: 200,
      memory_max_share_bp: 8500,
      memory_limit_bytes: null,
    });
    const services = [
      {
        service: "api",
        minutes: 5,
        avgEventLoopDelayMs: 250,
        avgRssBytes: 9e9,
      },
      {
        service: "worker",
        minutes: 3,
        avgEventLoopDelayMs: 900,
        avgRssBytes: 1,
      },
    ];
    expect(
      activeOf(
        evaluateSnapshot(snapshot({ AL57: { services } }, { AL57: al57 })),
        "AL57",
      ),
    ).toEqual([true, false]);
    const withLimit = definition("etat", {
      ...al57.threshold,
      memory_limit_bytes: 1_000,
    });
    const full = [
      { service: "api", minutes: 5, avgEventLoopDelayMs: 10, avgRssBytes: 900 },
    ];
    expect(
      activeOf(
        evaluateSnapshot(
          snapshot({ AL57: { services: full } }, { AL57: withLimit }),
        ),
        "AL57",
      ),
    ).toEqual([true]);
  });

  it("AL58: connections above 80 % on the last three samples", () => {
    const al58 = definition("etat", {
      connections_max_share_bp: 8000,
      consecutive_samples: 3,
    });
    const sample = (connections: number) => ({
      minute: T0.toISOString(),
      connections,
      maxConnections: 100,
    });
    const run = (samples: ReturnType<typeof sample>[]) =>
      activeOf(
        evaluateSnapshot(snapshot({ AL58: { samples } }, { AL58: al58 })),
        "AL58",
      );
    expect(run([sample(81), sample(81)])).toEqual([false]);
    expect(run([sample(81), sample(80), sample(81)])).toEqual([false]);
    expect(run([sample(70), sample(81), sample(85), sample(81)])).toEqual([
      true,
    ]);
  });

  it("AL59, AL60, AL63: one condition per opaque key, run, execution", () => {
    const result = evaluateSnapshot(
      snapshot(
        {
          AL59: { targets: [{ key: "a1b2", failures: 25 }] },
          AL60: {
            runs: [
              {
                runId: "r1",
                finishedAt: T0.toISOString(),
                realignFailed: 0,
                breaker: "breaker_orphan_ratio",
              },
              {
                runId: "r2",
                finishedAt: T0.toISOString(),
                realignFailed: 0,
                breaker: null,
              },
            ],
          },
          AL63: { executions: [{ id: "e1", executedAt: T0.toISOString() }] },
        },
        {
          AL59: definition("evenement", { window_hours: 24, min_failures: 25 }),
          AL60: definition("evenement", {
            realign_failed_min: 1,
            breaker_counts: ["breaker_orphan_ratio", "breaker_filter_refused"],
          }),
          AL63: definition("etat", { open_after_hours: 24 }),
        },
      ),
    );
    expect(result.find((e) => e.code === "AL59")?.conditions).toEqual([
      expect.objectContaining({ subjectKey: "a1b2", active: true }),
    ]);
    expect(activeOf(result, "AL60")).toEqual([true, false]);
    expect(
      result.find((e) => e.code === "AL63")?.conditions[0]?.subjectKey,
    ).toBe("e1");
  });

  it("AL61 and AL62: the Brevo webhook", () => {
    const result = evaluateSnapshot(
      snapshot(
        {
          AL61: { authenticated: 50, ignored: 10 },
          AL62: { occurrences: 1, lastAt: T0.toISOString() },
        },
        {
          AL61: definition("etat", {
            window_hours: 24,
            max_share_bp: 1000,
            min_ignored: 10,
          }),
          AL62: definition("evenement", {
            window_hours: 24,
            min_occurrences: 1,
          }),
        },
      ),
    );
    expect(activeOf(result, "AL61")).toEqual([true]);
    expect(activeOf(result, "AL62")).toEqual([true]);
  });

  it("AL48: the deliverability of the sign-in code (16 RG98)", () => {
    const al48 = definition("etat", {
      median_delivery_seconds_max: 60,
      p90_delivery_seconds_max: 180,
      no_sign_in_within_minutes: 10,
      no_sign_in_share_max_bp: 1500,
      delivered_share_min_bp: 9700,
    });
    const run = (m: NonNullable<AlertSnapshot["measures"]["AL48"]>) =>
      activeOf(evaluateSnapshot(snapshot({ AL48: m }, { AL48: al48 })), "AL48");
    const fine = {
      sends: 40,
      medianDeliverySeconds: 8,
      p90DeliverySeconds: 30,
      noSignInShareBp: 500,
      deliveredShareBp: 9900,
    };
    expect(run(fine)).toEqual([false]);
    expect(run({ ...fine, deliveredShareBp: 9600 })).toEqual([true]);
    expect(
      run({ ...fine, medianDeliverySeconds: null, p90DeliverySeconds: 200 }),
    ).toEqual([true]);
    expect(run({ ...fine, sends: 0, deliveredShareBp: 0 })).toEqual([false]);
  });

  it("leaves out a code without its definition, its measure or a threshold member", () => {
    const result = evaluateSnapshot(
      snapshot(
        {
          AL52: { requests: 10, serverErrors: 10 },
          AL56: { requests: 10, throttled: 10 },
        },
        {
          AL52: definition("etat", { window_minutes: 5 }),
          AL53: definition("etat", { window_minutes: 10, p95_max_ms: 1000 }),
        },
      ),
    );
    expect(result).toEqual([]);
  });
});

describe("recipients (15 RG165): on_call from the variable, admin from the base", () => {
  it("joins both, lower case and once, and resolves no other role", () => {
    expect(
      recipientsOf(
        definition(
          "etat",
          {},
          { recipientRoles: ["on_call", "admin", "agent"] },
        ),
        ["Ops@Influxx-app.com", "dev@influxx-app.com"],
        ["ops@influxx-app.com", "admin@influxx-app.com"],
      ),
    ).toEqual([
      "ops@influxx-app.com",
      "dev@influxx-app.com",
      "admin@influxx-app.com",
    ]);
    expect(
      recipientsOf(
        definition("etat", {}, { recipientRoles: ["admin"] }),
        ["a@x.example"],
        null,
      ),
    ).toEqual([]);
  });
});

describe("stored states never carry a personal value (02 §20.8)", () => {
  it("keeps on a state only the scalar value of its condition", () => {
    const states: StoredAlertState[] = applyRound(
      [],
      [
        {
          code: "AL59",
          subjectKey: "a1b2c3d4",
          active: true,
          value: { failures: 30, threshold: 25 },
        },
      ],
      { AL59: definition("evenement", { min_failures: 25 }) },
      new Set(["AL59"]),
      T0,
    ).states;
    expect(JSON.stringify(states)).not.toMatch(/@/);
    expect(states[0]?.lastValue).toEqual({ failures: 30, threshold: 25 });
  });
});
