// TM9 (J9 commit 8) — the active monitoring of D60 end to end on the local stack (02 §11.3, §20.5;
// 15 RG165): the beat of the worker read by the api (AL50), the probe of the worker (AL49) with its
// results written to ops, the states kept in base so that two instances send one e-mail, the
// "resolved" at the end, and the single e-mail of the day of the other alerts (D108). Real pools (influx_worker_login, influx_ops_login), the modules of
// src/domains/ops, a fake fetch for the targets and a fake sender: no network, no Brevo (16 RG148).
// The functions of 0147 themselves are tm9-ops-monitoring.
import { localRoleUrl, type LoginRole } from "@influx/test-kit/db";
import { randomUUID } from "node:crypto";
import type postgres from "postgres";
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
} from "vitest";
import {
  closeDatabase,
  createApiDatabase,
  createWorkerDatabase,
  type ApiDatabase,
  type WorkerDatabase,
} from "../src/db/index.ts";
import {
  createHeartbeat,
  createWorkerMonitor,
} from "../src/domains/ops/worker-monitor.ts";
import { watchWorkerOnce } from "../src/domains/ops/worker-watch.ts";
import type {
  TransactionalEmail,
  TransactionalSender,
} from "../src/platform/brevo-transactional.ts";
import { localSuperuser } from "./support.ts";

const ON_CALL = ["ops@influxx-app.com"];
const RUN = randomUUID().slice(0, 8);
const ORIGINS = {
  web: "https://influxx-app.com",
  backoffice: "https://bo.influxx-app.com",
  api: "http://api.railway.internal:3100",
};

const connection = (role: LoginRole) => ({
  url: localRoleUrl(role),
  role,
  tls: false,
});
const quiet = {
  info: () => undefined,
  warn: () => undefined,
  error: () => undefined,
};

let superuser: postgres.Sql;
let api: ApiDatabase;
const workers: WorkerDatabase[] = [];
let sent: TransactionalEmail[] = [];

const sender: TransactionalSender = {
  async send(email) {
    sent.push(email);
    return { status: "sent", messageId: `<${String(sent.length)}@double>` };
  },
};

function workerDatabase(): WorkerDatabase {
  const database = createWorkerDatabase(
    { worker: connection("influx_worker_login") },
    quiet,
  );
  workers.push(database);
  return database;
}

function sentFor(code: string): TransactionalEmail[] {
  return sent.filter((email) => email.subject.includes(` ${code} `));
}

/** The monitoring state is the whole base's: cleared before and after each case. */
async function clearMonitoring(): Promise<void> {
  await superuser.begin(async (tx) => {
    await tx`set local session_replication_role = replica`;
    await tx`delete from ops.alert_states`;
    await tx`delete from ops.worker_heartbeats`;
    await tx`delete from ops.probe_results where instance like ${`tm9-${RUN}%`}`;
  });
}

beforeAll(() => {
  superuser = localSuperuser();
  api = createApiDatabase(
    {
      app: connection("influx_app"),
      auth: connection("influx_auth_login"),
      ops: connection("influx_ops_login"),
    },
    quiet,
  );
});

beforeEach(async () => {
  sent = [];
  await clearMonitoring();
});

afterEach(async () => {
  await clearMonitoring();
});

afterAll(async () => {
  await Promise.all(workers.map((database) => closeDatabase(database)));
  await closeDatabase(api);
});

describe("AL50: the api watches the beat of the worker (02 §11.3)", () => {
  it("raises it without any beat, once, to the on-call addresses, and resolves it after a beat", async () => {
    const watch = {
      database: api,
      sender,
      onCallRecipients: ON_CALL,
      logger: quiet,
    };
    expect(await watchWorkerOnce(watch)).toBe(true);
    expect(sentFor("AL50").map((email) => email.to)).toEqual(ON_CALL);

    expect(await watchWorkerOnce(watch)).toBe(true);
    expect(sentFor("AL50")).toHaveLength(1);

    const heartbeat = createHeartbeat({
      database: workerDatabase(),
      workerId: `worker-tm9-${RUN}`,
      instance: `tm9-${RUN}`,
      version: "test",
      startedAt: new Date().toISOString(),
      logger: quiet,
      elapsed: () => performance.now(),
    });
    await heartbeat.turned();
    await watchWorkerOnce(watch);
    const emails = sentFor("AL50");
    expect(emails).toHaveLength(2);
    expect(emails[1]?.subject).toContain("rétabli");
  });
});

describe("AL49: the probe of the worker (02 §20.5)", () => {
  function monitor(name: string, apiDown: () => boolean) {
    return createWorkerMonitor({
      database: workerDatabase(),
      probe: ORIGINS,
      sender,
      onCallRecipients: ON_CALL,
      instance: `tm9-${RUN}-${name}`,
      logger: quiet,
      fetch: async (url) =>
        String(url).endsWith("/health") && apiDown()
          ? new Response("", { status: 503 })
          : new Response("<html></html>", { status: 200 }),
      sleep: async () => undefined,
    });
  }

  it("writes its results, raises AL49 once for two instances, and says when it is over", async () => {
    let down = true;
    const first = monitor("a", () => down);
    const second = monitor("b", () => down);
    await first.tick();
    await second.tick();
    expect(sentFor("AL49")).toEqual([]);
    await first.tick();
    await second.tick();
    expect(sentFor("AL49").map((email) => email.to)).toEqual(ON_CALL);
    expect(sentFor("AL49")[0]?.text).toContain("/health");

    const [written] = await superuser<{ count: number }[]>`
      select count(*)::int as count from ops.probe_results
       where instance like ${`tm9-${RUN}-%`}`;
    expect(written?.count).toBe(16);
    const states = await superuser<{ subject_key: string; state: string }[]>`
      select subject_key, state from ops.alert_states where code = 'AL49' order by subject_key`;
    // A target that never failed writes no state: only the incident is kept.
    expect(states).toEqual([{ subject_key: "api_health", state: "open" }]);

    down = false;
    await first.tick();
    expect(sentFor("AL49")).toHaveLength(2);
    expect(sentFor("AL49")[1]?.subject).toContain("rétabli");
  });
});

describe("the e-mail of the day: every alert that is not critical (D108)", () => {
  const digests = () =>
    sent.filter((email) =>
      email.subject.includes("Récapitulatif technique du jour"),
    );

  async function setDigestHour(hour: number): Promise<void> {
    await superuser.begin(async (tx) => {
      await tx`set local session_replication_role = replica`;
      await tx`
        update backoffice.alert_definitions
           set threshold_value = jsonb_set(threshold_value, '{digest_hour_utc}', to_jsonb(${hour}::int))
         where code = 'AL51'`;
    });
  }

  // The hour is the base's own clock: due at any time of the day for these cases.
  beforeEach(() => setDigestHour(0));
  afterEach(() => setDigestHour(7));

  async function openAlert(code: string, value: string): Promise<void> {
    await superuser.begin(async (tx) => {
      await tx`set local session_replication_role = replica`;
      await tx`
        insert into ops.alert_states
          (scope, code, subject_key, state, opened_at, last_notified_at, notified_count, last_value)
        values ('worker', ${code}, 'tm9', 'open', now() - interval '3 days',
                now() - interval '40 minutes', 12, ${value}::text::jsonb)`;
    });
  }

  function monitor(send: TransactionalSender) {
    return createWorkerMonitor({
      database: workerDatabase(),
      probe: null,
      sender: send,
      onCallRecipients: ON_CALL,
      instance: `tm9-${RUN}-digest`,
      logger: quiet,
      sleep: async () => undefined,
    });
  }

  it("says in one e-mail what lasts and what ended, then nothing more that day", async () => {
    // AL54 is not measured without a probe: it lasts. AL63 has no such execution: it ends.
    await openAlert(
      "AL54",
      '{"target": "web_home_fr", "durationMs": 2600, "thresholdMs": 2000, "probes": 3}',
    );
    await openAlert(
      "AL63",
      '{"executionId": "tm9", "executedAt": "2026-10-20T08:00:00Z", "thresholdHours": 24}',
    );
    const worker = monitor(sender);
    await worker.tick();
    await worker.tick();
    const own = digests().filter((email) => ON_CALL.includes(email.to));
    expect(own).toHaveLength(1);
    expect(own[0]?.text).toContain("En cours : AL54");
    expect(own[0]?.text).toContain("Terminée : AL63");
    expect(sentFor("AL54")).toEqual([]);
    expect(sentFor("AL63")).toEqual([]);
    const [lasting] = await superuser<{ count: number; fresh: boolean }[]>`
      select notified_count as count, last_notified_at > now() - interval '5 minutes' as fresh
        from ops.alert_states where code = 'AL54'`;
    expect(lasting).toEqual({ count: 13, fresh: true });
  });

  it("makes it again at the next round when it reached nobody", async () => {
    await openAlert(
      "AL54",
      '{"target": "web_home_fr", "durationMs": 2600, "thresholdMs": 2000, "probes": 3}',
    );
    let isDown = true;
    const worker = monitor({
      send: (email) =>
        isDown
          ? Promise.resolve({ status: "unavailable" })
          : sender.send(email),
    });
    await worker.tick();
    const [unsaid] = await superuser<{ count: number }[]>`
      select notified_count as count from ops.alert_states where code = 'AL54'`;
    expect(unsaid?.count).toBe(12);
    isDown = false;
    await worker.tick();
    expect(digests().map((email) => email.to)).toContain(ON_CALL[0]);
  });
});

describe("AL66: the quota of a social connector, end to end (SAI-04)", () => {
  const BUCKET = `tm9-${RUN}`;

  async function useBucket(unitsUsed: number): Promise<void> {
    await superuser.begin(async (tx) => {
      await tx`set local session_replication_role = replica`;
      await tx`
        insert into social.quota_usage_buckets
          (network_code, bucket_key, units_used, units_budget, updated_at)
        values ('youtube', ${BUCKET}, ${unitsUsed}, 10000, now() + interval '1 hour')
        on conflict (network_code, bucket_key) do update set units_used = ${unitsUsed}`;
    });
  }

  afterEach(async () => {
    await superuser.begin(async (tx) => {
      await tx`set local session_replication_role = replica`;
      await tx`delete from social.quota_usage_buckets where bucket_key = ${BUCKET}`;
    });
  });

  it("opens it at 80 % of the slice, says nothing at once, and ends it when the quota falls", async () => {
    const worker = createWorkerMonitor({
      database: workerDatabase(),
      probe: null,
      sender,
      onCallRecipients: ON_CALL,
      instance: `tm9-${RUN}-social`,
      logger: {
        info: () => undefined,
        warn: (_object, message) => warnings.push(message),
      },
      sleep: async () => undefined,
    });
    const warnings: string[] = [];
    const state = async () =>
      superuser<{ subject_key: string; state: string; last_value: unknown }[]>`
        select subject_key, state, last_value from ops.alert_states where code = 'AL66'`;

    await useBucket(9000);
    await worker.tick();
    const opened = await state();
    // Only when youtube is an enabled provider of this base (0413 seed); the state carries codes.
    expect(opened).toEqual([
      expect.objectContaining({ subject_key: "youtube", state: "open" }),
    ]);
    expect(JSON.stringify(opened[0]?.last_value)).not.toContain("@");
    expect(sentFor("AL66")).toEqual([]);
    // Both doors of the worker answered: no "social unavailable" line.
    expect(warnings).toEqual([]);

    await useBucket(100);
    await worker.tick();
    expect((await state()).map((row) => row.state)).toEqual(["resolved"]);
    expect(sentFor("AL66")).toEqual([]);
  });
});
