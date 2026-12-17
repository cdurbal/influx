// The answers of the technical health as proto-bo-admin.html draws it (RUK-10, E21.7, state `sante`): the targets of
// the probe and their shares, the running worker with the badges passed at 03 h 00 and one open alert, the one error
// group; the traffic, the processes and the base, which the mockup does not draw, one line each. So that the state is
// compared on the same content whatever the shared local database holds. The overview that serves the rail answers
// with the dashboard's figures.
import type { Page } from "@playwright/test";
import { OVERVIEW } from "./dashboard-answers";
import { SETTLE_DELAY_MS } from "./neutralize";

export type HealthState = "sante";

export const HEALTH_PATH = "/sante-technique";

/** An instant of the mockup's morning, Paris time. */
function at(day: number, hour: number, minute: number): string {
  const pad = (value: number) => String(value).padStart(2, "0");
  return `2026-11-${pad(day)}T${pad(hour - 1)}:${pad(minute)}:00.000Z`;
}

const NOW = at(24, 9, 41);

function window(checks: number, failures: number) {
  return { checks, failures };
}

function probe(target: string, failures: [number, number, number]) {
  return {
    target,
    last: {
      checkedAt: NOW,
      outcome: "up",
      statusCode: 200,
      failureCode: null,
      durationMs: 42,
    },
    availability: {
      day: window(1440, failures[0]),
      week: window(10_080, failures[1]),
      month: window(43_200, failures[2]),
    },
  };
}

const STATUS = {
  now: NOW,
  probes: [
    probe("api_health", [0, 10, 86]),
    probe("web_home_fr", [0, 0, 43]),
    probe("web_home_en", [0, 0, 43]),
    probe("backoffice_sign_in", [0, 0, 0]),
  ],
  worker: {
    state: "running",
    maxBeatAgeSeconds: 120,
    processes: [
      {
        instance: "worker-1",
        version: "1.4.0",
        startedAt: at(23, 8, 0),
        beatAt: NOW,
        loopTurnAt: NOW,
        beatAgeSeconds: 12,
        loopTurnAgeSeconds: 14,
        silent: false,
      },
    ],
  },
  periodic: [
    {
      task: "badge_lifecycle",
      period: "2026-11-24",
      startedAt: at(24, 3, 0),
      finishedAt: at(24, 3, 0),
      outcome: "succeeded",
    },
  ],
  alerts: [
    {
      code: "AL51",
      subject: "",
      openedAt: at(24, 8, 12),
      lastNotifiedAt: null,
      notifiedCount: 0,
      value: [],
    },
  ],
};

const ERRORS = {
  state: "open",
  source: null,
  counts: { new: 1, acknowledged: 0, fixed: 0, ignored: 0, regression: 0 },
  groups: [
    {
      id: "00000000-0000-4000-8000-000000000001",
      source: "server",
      service: "worker",
      errorType: "TimeoutError",
      message: "Délai dépassé vers Apollo",
      route: "lead.sync",
      status: "new",
      occurrenceCount: 14,
      regressionCount: 0,
      firstSeenAt: at(23, 17, 4),
      lastSeenAt: at(24, 8, 12),
      lastRegressedAt: null,
      firstVersion: "1.4.0",
      lastVersion: "1.4.0",
      regression: false,
    },
  ],
  truncated: false,
};

const SUMMARY = {
  calls: 120,
  callsPerMinute: 2,
  serverErrors: 0,
  throttled: 0,
  p95Ms: 100,
  p95Beyond: false,
};

const POINTS = [at(24, 9, 0), at(24, 9, 5), at(24, 9, 10)].map((instant) => ({
  at: instant,
  ...SUMMARY,
  open: false,
}));

const TRAFFIC = {
  window: "hour",
  now: NOW,
  from: at(24, 8, 41),
  bucketSeconds: 300,
  total: { summary: SUMMARY, points: POINTS },
  routes: [
    { method: "GET", route: "/v1/me", summary: SUMMARY, points: POINTS },
  ],
};

const SAMPLE = { minute: NOW, connections: 12, maxConnections: 60 };

const PROCESSES = {
  now: NOW,
  processes: [
    {
      service: "api",
      instance: "api-1",
      lastMinute: NOW,
      ageSeconds: 20,
      eventLoopDelayP99Ms: 12,
      eventLoopDelayMaxMs: 40,
      rssBytes: 199_229_440,
      heapUsedBytes: 104_857_600,
      cpuPercent: 3,
      hour: {
        samples: 60,
        eventLoopDelayP99AvgMs: 11,
        eventLoopDelayMaxMs: 45,
        rssMaxBytes: 209_715_200,
        cpuMaxPercent: 9,
      },
    },
  ],
  database: {
    last: SAMPLE,
    lastAgeSeconds: 20,
    peak24h: 18,
    samples: [SAMPLE, SAMPLE],
  },
};

const ANSWERS: readonly (readonly [string | RegExp, unknown])[] = [
  ["**/api/v1/bo/queues/overview", OVERVIEW],
  ["**/api/v1/bo/ops/status", STATUS],
  [/\/api\/v1\/bo\/ops\/errors\?/, ERRORS],
  [/\/api\/v1\/bo\/ops\/traffic/, TRAFFIC],
  ["**/api/v1/bo/ops/processes", PROCESSES],
];

/** The requests answered with the mockup's, read again, the screen drawn and still. */
export async function showMockupHealth(page: Page): Promise<void> {
  for (const [address, json] of ANSWERS) {
    await page.route(address, (route) => route.fulfill({ json }));
  }
  await page.reload();
  // each of the six sections has read: its first table is drawn
  for (let rank = 1; rank <= 6; rank += 1) {
    await page
      .locator(`main section:nth-of-type(${String(rank)}) [data-dense-table]`)
      .first()
      .waitFor();
  }
  await page.mouse.move(0, 0);
  await page.clock.runFor(SETTLE_DELAY_MS);
  await page.evaluate(() => document.fonts.ready);
}
