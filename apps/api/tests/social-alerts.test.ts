// SAI-T3 (sai/modele.md §1; 15 RG63 to RG70, RG165; D108): the pure conditions of the state alerts
// of the social connectors — AL66 (quota of a provider), AL67 (errors of a connector, breaker), AL72
// (a connection stale for too long) — their thresholds read from the table, their dedup, rising and
// falling, and what the e-mail of the day says of them. No database, no clock: the instants are given.
import { describe, expect, it } from "vitest";
import {
  applyRound,
  digestAudiences,
  digestItems,
  evaluateSocialAlerts,
  quotaState,
  recipientsOf,
  type AlertCondition,
  type AlertDefinition,
  type SocialAlertMeasures,
  type SocialNetworkMeasure,
} from "../src/domains/ops/technical-alerts.ts";

const NOW = new Date("2027-01-01T10:00:00Z");

const THRESHOLDS: SocialAlertMeasures["thresholds"] = {
  AL66: { isActive: true, value: { warningShareBp: 8000 } },
  AL67: {
    isActive: true,
    value: {
      windowMinutes: 60,
      failedShareBp: 1500,
      minJobs: 5,
      breakerFailures: 5,
    },
  },
  AL72: { isActive: true, value: { staleDays: 25 } },
};

function network(
  overrides: Partial<SocialNetworkMeasure> = {},
): SocialNetworkMeasure {
  return {
    networkCode: "youtube",
    unitsUsed: 0,
    unitsBudget: 10_000,
    pausedUntil: null,
    jobsFinished: 0,
    jobsFailed: 0,
    breakerSample: 0,
    breakerRetryableFailures: 0,
    staleConnections: 0,
    staleConnectionIds: [],
    ...overrides,
  };
}

function measures(
  networks: SocialNetworkMeasure[],
  thresholds: SocialAlertMeasures["thresholds"] = THRESHOLDS,
): SocialAlertMeasures {
  return { networks, thresholds };
}

function conditionsOf(
  code: string,
  input: SocialAlertMeasures,
): AlertCondition[] | undefined {
  return evaluateSocialAlerts(input, NOW).evaluations.find(
    (evaluation) => evaluation.code === code,
  )?.conditions;
}

describe("SAI-T3 AL66: the quota of a provider", () => {
  it("rises at 80 % of the budget of the current slice, not a unit before", () => {
    expect(quotaState(network({ unitsUsed: 7_999 }), 8000, NOW)).toBe("normal");
    expect(quotaState(network({ unitsUsed: 8_000 }), 8000, NOW)).toBe(
      "warning",
    );
    const [condition] =
      conditionsOf("AL66", measures([network({ unitsUsed: 8_000 })])) ?? [];
    expect(condition).toMatchObject({
      code: "AL66",
      subjectKey: "youtube",
      active: true,
      value: {
        network: "youtube",
        state: "warning",
        unitsUsed: 8_000,
        unitsBudget: 10_000,
        shareBp: 8_000,
        thresholdBp: 8_000,
        pausedUntilAt: null,
      },
    });
  });

  it("is saturated while the provider is paused, and normal once the pause is over", () => {
    const paused = network({
      unitsUsed: 10,
      pausedUntil: "2027-01-01T14:02:00Z",
    });
    expect(quotaState(paused, 8000, NOW)).toBe("saturated");
    const [condition] = conditionsOf("AL66", measures([paused])) ?? [];
    expect(condition?.active).toBe(true);
    expect(condition?.value).toMatchObject({
      state: "saturated",
      pausedUntilAt: "2027-01-01T14:02:00Z",
    });
    expect(
      quotaState({ ...paused, pausedUntil: "2027-01-01T09:59:59Z" }, 8000, NOW),
    ).toBe("normal");
  });

  it("reads its threshold from the table: no number in the code", () => {
    const thresholds = {
      ...THRESHOLDS,
      AL66: { isActive: true, value: { warningShareBp: 5000 } },
    };
    const [condition] =
      conditionsOf(
        "AL66",
        measures([network({ unitsUsed: 5_000 })], thresholds),
      ) ?? [];
    expect(condition?.active).toBe(true);
    // A threshold that is not a number leaves the alert unevaluated, never guessed.
    expect(
      conditionsOf(
        "AL66",
        measures([network({ unitsUsed: 9_999 })], {
          ...THRESHOLDS,
          AL66: { isActive: true, value: { warningShareBp: "80 %" } },
        }),
      ),
    ).toBeUndefined();
  });

  it("stays normal without a slice yet, with no share to show", () => {
    const [condition] =
      conditionsOf(
        "AL66",
        measures([network({ unitsUsed: null, unitsBudget: null })]),
      ) ?? [];
    expect(condition?.active).toBe(false);
    expect(condition?.value).toMatchObject({ shareBp: null, state: "normal" });
  });
});

describe("SAI-T3 AL67: the errors of a connector", () => {
  it("rises above 15 % of the jobs of the window failed, with at least 5 jobs", () => {
    const state = (jobsFinished: number, jobsFailed: number) =>
      conditionsOf(
        "AL67",
        measures([network({ jobsFinished, jobsFailed })]),
      )?.[0]?.active;
    expect(state(20, 3)).toBe(false); // exactly 15 %
    expect(state(20, 4)).toBe(true); // 20 %
    expect(state(4, 4)).toBe(false); // not enough jobs
    expect(state(5, 5)).toBe(true);
  });

  it("rises on the breaker: the last 5 attempts all failed for a retryable cause", () => {
    const state = (breakerSample: number, breakerRetryableFailures: number) =>
      conditionsOf(
        "AL67",
        measures([network({ breakerSample, breakerRetryableFailures })]),
      )?.[0];
    expect(state(5, 4)?.active).toBe(false);
    expect(state(3, 3)?.active).toBe(false);
    expect(state(5, 5)?.active).toBe(true);
    expect(state(5, 5)?.value).toMatchObject({
      breakerState: "open",
      breakerFailures: 5,
    });
    expect(state(5, 4)?.value).toMatchObject({ breakerState: "closed" });
  });

  it("reads the window, the share, the minimum and the breaker from the table", () => {
    const thresholds = {
      ...THRESHOLDS,
      AL67: {
        isActive: true,
        value: {
          windowMinutes: 30,
          failedShareBp: 5000,
          minJobs: 2,
          breakerFailures: 2,
        },
      },
    };
    const [condition] =
      conditionsOf(
        "AL67",
        measures([network({ jobsFinished: 2, jobsFailed: 2 })], thresholds),
      ) ?? [];
    expect(condition?.active).toBe(true);
    expect(condition?.value).toMatchObject({
      windowMinutes: 30,
      thresholdBp: 5000,
      minJobs: 2,
      breakerFailures: 2,
    });
    const without = { AL66: THRESHOLDS.AL66, AL72: THRESHOLDS.AL72 };
    expect(
      conditionsOf("AL67", measures([network()], without)),
    ).toBeUndefined();
  });
});

describe("SAI-T3 AL72: a connection stale for too long", () => {
  it("is one alert per stale connection, keyed by its opaque id alone", () => {
    const ids = [
      "0f3b2c9e-1111-4111-8111-000000000001",
      "0f3b2c9e-1111-4111-8111-000000000002",
    ];
    const conditions = conditionsOf(
      "AL72",
      measures([network({ staleConnections: 2, staleConnectionIds: ids })]),
    );
    expect(conditions?.map((condition) => condition.subjectKey)).toEqual(ids);
    expect(conditions?.[0]?.value).toEqual({
      network: "youtube",
      connectionId: ids[0],
      staleDays: 25,
    });
    expect(conditionsOf("AL72", measures([network()]))).toEqual([]);
  });
});

describe("SAI-T3: no personal data, no e-mail of their own, recipients of the catalogue", () => {
  it("carries codes, counts, shares and opaque ids only", () => {
    const { evaluations } = evaluateSocialAlerts(
      measures([
        network({
          unitsUsed: 9_000,
          jobsFinished: 10,
          jobsFailed: 5,
          breakerSample: 5,
          breakerRetryableFailures: 5,
          staleConnectionIds: ["0f3b2c9e-1111-4111-8111-000000000001"],
        }),
      ]),
      NOW,
    );
    const values = evaluations.flatMap((evaluation) =>
      evaluation.conditions.map((condition) => condition.value),
    );
    expect(values).toHaveLength(3);
    const text = JSON.stringify(values);
    expect(text).not.toMatch(/@|https?:|handle|token/i);
    for (const value of values) {
      for (const member of Object.values(value)) {
        expect(
          ["string", "number"].includes(typeof member) || member === null,
        ).toBe(true);
      }
    }
  });

  it("names AL66 to admin and on-call, AL67 and AL72 to on-call, by the starting roles", () => {
    const { definitions } = evaluateSocialAlerts(measures([network()]), NOW);
    const onCall = ["ops@example.test"];
    const admins = ["admin@example.test"];
    expect(
      recipientsOf(definitions.AL66 as AlertDefinition, onCall, admins),
    ).toEqual(["ops@example.test", "admin@example.test"]);
    expect(
      recipientsOf(definitions.AL67 as AlertDefinition, onCall, admins),
    ).toEqual(onCall);
    expect(
      recipientsOf(definitions.AL72 as AlertDefinition, onCall, admins),
    ).toEqual(onCall);
    expect(definitions.AL66).toMatchObject({ nature: "etat", isActive: true });
  });
});

describe("SAI-T3: dedup, rising and falling, the e-mail of the day", () => {
  const run = (
    previous: Parameters<typeof applyRound>[0],
    input: SocialAlertMeasures,
    at: Date,
  ) => {
    const social = evaluateSocialAlerts(input, at);
    const outcome = applyRound(
      previous,
      social.evaluations.flatMap((evaluation) => evaluation.conditions),
      social.definitions,
      new Set(social.evaluations.map((evaluation) => evaluation.code)),
      at,
    );
    return { social, outcome };
  };

  it("opens once without an e-mail of its own, stays one instance, ends silently", () => {
    const high = measures([network({ unitsUsed: 9_000 })]);
    const first = run([], high, NOW);
    expect(first.outcome.notifications).toEqual([]);
    expect(first.outcome.states).toHaveLength(1);
    const opened = first.outcome.states;
    // The next minute: still the same instance, nothing to write.
    const again = run(opened, high, new Date(NOW.getTime() + 60_000));
    expect(again.outcome.states).toEqual([]);
    expect(again.outcome.notifications).toEqual([]);
    // The quota falls back: the state ends, with no e-mail of its own.
    const later = new Date(NOW.getTime() + 120_000);
    const ended = run(opened, measures([network({ unitsUsed: 100 })]), later);
    expect(ended.outcome.states).toEqual([
      expect.objectContaining({
        code: "AL66",
        state: "resolved",
        resolvedAt: later.toISOString(),
      }),
    ]);
    expect(ended.outcome.notifications).toEqual([]);
  });

  it("says what lasts and what ended in the e-mail of the day, to its roles only (D108)", () => {
    const high = measures([network({ unitsUsed: 9_000 })]);
    const first = run([], high, NOW);
    const ongoing = digestItems(first.outcome.states, first.social.definitions);
    expect(ongoing.map((item) => [item.kind, item.state.code])).toEqual([
      ["ongoing", "AL66"],
    ]);
    const ended = run(
      first.outcome.states,
      measures([network({ unitsUsed: 0 })]),
      new Date(NOW.getTime() + 60_000),
    );
    expect(
      digestItems(ended.outcome.states, first.social.definitions).map(
        (item) => item.kind,
      ),
    ).toEqual(["ended"]);
    const audiences = digestAudiences(
      ongoing,
      null,
      ["ops@example.test"],
      ["admin@example.test"],
    );
    expect(audiences.flatMap((audience) => audience.recipients).sort()).toEqual(
      ["admin@example.test", "ops@example.test"],
    );
  });

  it("a disabled definition ends its open states without a word", () => {
    const high = measures([network({ unitsUsed: 9_000 })]);
    const opened = run([], high, NOW).outcome.states;
    const off = run(
      opened,
      measures([network({ unitsUsed: 9_000 })], {
        ...THRESHOLDS,
        AL66: { isActive: false, value: { warningShareBp: 8000 } },
      }),
      new Date(NOW.getTime() + 60_000),
    );
    expect(off.outcome.states.map((state) => state.state)).toEqual([
      "resolved",
    ]);
    expect(off.outcome.notifications).toEqual([]);
    expect(digestItems(off.outcome.states, off.social.definitions)).toEqual([]);
  });

  it("with social off (no enabled provider) evaluates to nothing open and ends the leftovers", () => {
    const { evaluations, definitions } = evaluateSocialAlerts(
      measures([], {}),
      NOW,
    );
    expect(evaluations.map((evaluation) => evaluation.code)).toEqual([
      "AL66",
      "AL67",
      "AL72",
    ]);
    expect(
      evaluations.every((evaluation) => evaluation.conditions.length === 0),
    ).toBe(true);
    expect(definitions).toEqual({});
    const leftover = run([], measures([network({ unitsUsed: 9_000 })]), NOW)
      .outcome.states;
    const ended = applyRound(
      leftover,
      [],
      {},
      new Set(["AL66", "AL67", "AL72"]),
      new Date(NOW.getTime() + 60_000),
    );
    expect(ended.states.map((state) => state.state)).toEqual(["resolved"]);
    expect(ended.notifications).toEqual([]);
  });
});
