// L4H line 04 — the nightly verification of the audit chain and the publication of its head, 0441
// (l4h/modele.md §7; 03 I-3, P7 E-4; 15 AL36; l4h/F.md Q1 answer b).
//   L4H-T4  the nightly task writes one check per period, replayable without a duplicate; the e-mail
//           carries the hash, the sequence, the instant and the status, nothing else; an altered
//           chain gives broken and AL36; without a recipient the publication is never claimed, and
//           the closed code says so.
// The scheduler cases run as worker.ts does (the worker's pool, influx_worker_login), and COMMIT their
// runs for the current period: the local superuser clears the runs and links of the two tasks before
// and after each case, the triggers of the append-only tables set aside (local stack only). The
// e-mails go to an in-memory sender (16 RG148: no test reaches Brevo). The altered chain lives in a
// rolled-back transaction of the local superuser.
import { inRolledBackTransaction, localRoleUrl } from "@influx/test-kit/db";
import type postgres from "postgres";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import {
  closeDatabase,
  createWorkerDatabase,
  type WorkerDatabase,
} from "../src/db/index.ts";
import { auditRunnersOf } from "../src/domains/maintenance/audit-head.ts";
import { renderAuditHeadEmail } from "../src/domains/maintenance/audit-head-email.ts";
import {
  createAuditHeadStore,
  createPeriodicScheduler,
  createPeriodicStore,
  type PeriodicLogger,
} from "../src/domains/maintenance/periodic.ts";
import type {
  TransactionalEmail,
  TransactionalSender,
} from "../src/platform/brevo-transactional.ts";
import {
  actAs,
  localSuperuser,
  migrationRole,
  testDataSet,
} from "./support.ts";

type Tx = postgres.TransactionSql;

const AUDIT_TASKS = ["audit_chain_check", "audit_head_publication"];
const FOUNDER_BOX = "founder-box@example.test";

let migration: postgres.Sql;
let database: WorkerDatabase;

type LogLine = { level: string; object: object; message: string };

function memoryLogger(lines: LogLine[]): PeriodicLogger {
  return {
    info: (object, message) => lines.push({ level: "info", object, message }),
    warn: (object, message) => lines.push({ level: "warn", object, message }),
    error: (object, message) => lines.push({ level: "error", object, message }),
  };
}

function memorySender(sent: TransactionalEmail[]): TransactionalSender {
  return {
    send: (email) => {
      sent.push(email);
      return Promise.resolve({
        status: "sent",
        messageId: `<m${sent.length}@double>`,
      });
    },
  };
}

/** Today at 02:45 UTC: both tasks due, the period still the one the base accepts (0117). */
function nightNow(): number {
  const today = new Date().toISOString().slice(0, 10);
  return Date.parse(`${today}T02:45:00.000Z`);
}

/** The scheduler as worker.ts builds it, the audit runners alone. */
function scheduler(
  recipients: readonly string[],
  sent: TransactionalEmail[],
  lines: LogLine[],
) {
  const logger = memoryLogger(lines);
  return createPeriodicScheduler({
    store: createPeriodicStore(database),
    runners: auditRunnersOf({
      store: createAuditHeadStore(database),
      sender: memorySender(sent),
      environment: "staging",
      recipients,
      logger,
    }),
    logger,
    now: nightNow,
  });
}

/** The runs of today of the two tasks, and their links, removed (append-only, triggers set aside). */
async function clearAuditRuns(): Promise<void> {
  await localSuperuser().begin(async (tx) => {
    await tx`set local session_replication_role = replica`;
    await tx`
      delete from audit.nightly_chain_checks
       where periodic_run_id in (
         select id from ops.periodic_runs
          where task_code::text = any (${AUDIT_TASKS})
            and period_key = to_char(now() at time zone 'UTC', 'YYYY-MM-DD'))`;
    await tx`
      delete from ops.periodic_runs
       where task_code::text = any (${AUDIT_TASKS})
         and period_key = to_char(now() at time zone 'UTC', 'YYYY-MM-DD')`;
  });
}

type Run = {
  id: string;
  task_code: string;
  outcome: string | null;
  counts: Record<string, number>;
};

async function auditRuns(): Promise<Run[]> {
  return migration<Run[]>`
    select id::text, task_code::text, outcome::text, counts
      from ops.periodic_runs
     where task_code::text = any (${AUDIT_TASKS})
       and period_key = to_char(now() at time zone 'UTC', 'YYYY-MM-DD')
     order by task_code`;
}

/** An open run of today of `task` (inside a rolled-back transaction of the superuser). */
async function openRun(tx: Tx, task: string): Promise<string> {
  await tx.unsafe("set local session_replication_role = replica");
  await tx`
    delete from ops.periodic_runs
     where task_code::text = ${task}
       and period_key = to_char(now() at time zone 'UTC', 'YYYY-MM-DD')`;
  await tx.unsafe("set local session_replication_role = origin");
  const [opened] = await tx<{ id: string }[]>`
    insert into ops.periodic_runs (task_code, period_key)
    values (${task}::ops.periodic_task, to_char(now() at time zone 'UTC', 'YYYY-MM-DD'))
    returning id::text`;
  if (opened === undefined) throw new Error("no run");
  return opened.id;
}

type DoorRow = { status: string; seq: string; hash_hex: string };

function checkAsWorker(tx: Tx, runId: string): Promise<DoorRow[]> {
  return actAs(tx, "worker", async () => [
    ...(await tx<DoorRow[]>`
      select status, seq::text, encode(head_row_hash, 'hex') as hash_hex
        from audit.run_nightly_chain_check(${runId}::uuid, 1::smallint)`),
  ]);
}

beforeAll(async () => {
  await testDataSet();
  migration = migrationRole();
  database = createWorkerDatabase(
    {
      worker: {
        url: localRoleUrl("influx_worker_login"),
        role: "influx_worker_login",
        tls: false,
      },
    },
    { info: () => undefined, warn: () => undefined, error: () => undefined },
  );
  await clearAuditRuns();
});

afterEach(async () => {
  await clearAuditRuns();
});

afterAll(async () => {
  await closeDatabase(database);
});

describe("L4H-T4 03 I-3: the nightly verification and the head published outside the database", () => {
  it("writes one check per period, publishes its head once; a second tick and a second instance add nothing", async () => {
    const before = await migration<{ count: number }[]>`
      select count(*)::int as count from audit.chain_checks`;
    const sent: TransactionalEmail[] = [];
    const lines: LogLine[] = [];
    const first = scheduler([FOUNDER_BOX], sent, lines);
    await first.tick(new AbortController().signal);
    await first.tick(new AbortController().signal);
    await scheduler([FOUNDER_BOX], sent, lines).tick(
      new AbortController().signal,
    );

    const runs = await auditRuns();
    expect(runs.map((run) => [run.task_code, run.outcome])).toEqual([
      ["audit_chain_check", "succeeded"],
      ["audit_head_publication", "succeeded"],
    ]);
    expect(runs[0]?.counts).toEqual({ checked: 1, ok: 1 });
    expect(runs[1]?.counts).toEqual({ recipients: 1, sent: 1 });
    const after = await migration<{ count: number }[]>`
      select count(*)::int as count from audit.chain_checks`;
    expect((after[0]?.count ?? 0) - (before[0]?.count ?? 0)).toBe(1);
    const [link] = await migration<
      { status: string; seq: string; hash_hex: string }[]
    >`
      select c.status, c.to_seq::text as seq, encode(c.head_row_hash, 'hex') as hash_hex
        from audit.nightly_chain_checks n
        join audit.chain_checks c on c.id = n.chain_check_id
       where n.periodic_run_id = ${runs[0]?.id ?? ""}::uuid`;
    expect(link?.status).toBe("ok");
    expect(sent).toHaveLength(1);
    expect(sent[0]?.template).toBe("internal.audit_head");
    expect(sent[0]?.to).toBe(FOUNDER_BOX);
    expect(sent[0]?.text).toContain(link?.hash_hex);
    expect(sent[0]?.text).toContain(link?.seq);
    // the logs carry codes and counts, never the address nor the hash
    const logged = JSON.stringify(lines);
    expect(logged).not.toContain(FOUNDER_BOX);
    expect(logged).not.toContain(link?.hash_hex);
  });

  it("replays the door of a run (taken back) on the same check: one row, the same head", async () => {
    await inRolledBackTransaction(localSuperuser(), async (tx) => {
      const runId = await openRun(tx, "audit_chain_check");
      const [count] = await tx<{ count: number }[]>`
        select count(*)::int as count from audit.chain_checks`;
      const first = await checkAsWorker(tx, runId);
      const second = await checkAsWorker(tx, runId);
      expect(first).toHaveLength(1);
      expect(second).toEqual(first);
      expect(first[0]?.status).toBe("ok");
      expect(first[0]?.hash_hex).toMatch(/^[0-9a-f]{64}$/);
      const [again] = await tx<{ count: number; links: number }[]>`
        select (select count(*)::int from audit.chain_checks) as count,
               (select count(*)::int from audit.nightly_chain_checks
                 where periodic_run_id = ${runId}::uuid) as links`;
      expect(again).toEqual({ count: (count?.count ?? 0) + 1, links: 1 });
    });
  });

  it("renders the head e-mail with the status, the sequence, the hash and the instant, nothing else", () => {
    const hashHex = "ab".repeat(32);
    const checkedAt = new Date("2026-12-27T02:00:03.123Z");
    const email = renderAuditHeadEmail({
      status: "ok",
      sequence: "2921",
      hashHex,
      checkedAt,
      environment: "staging",
    });
    expect(email.subject).toContain("staging");
    for (const fact of ["ok", "2921", hashHex, checkedAt.toISOString()]) {
      expect(email.text).toContain(fact);
      expect(email.html).toContain(fact);
    }
    // nothing else: no address, no register row (event, actor, payload), no other number
    expect(email.text).not.toMatch(/@/);
    const numbers = email.text.match(/\d+/g) ?? [];
    // the label of the hash names its algorithm (SHA-256)
    const allowed = `2921 ${hashHex} ${checkedAt.toISOString()} SHA-256`;
    expect(numbers.filter((number) => !allowed.includes(number))).toEqual([]);
    expect(email.text).not.toMatch(/payload|actor|acteur|event_type/i);
  });

  it("gives broken on an altered chain and opens AL36 on the check, once", async () => {
    await inRolledBackTransaction(localSuperuser(), async (tx) => {
      await tx.unsafe("set local session_replication_role = replica");
      await tx`
        update audit.audit_events
           set payload = payload || '{"altered": true}'::jsonb
         where chain_key = 'global'
           and seq = (select max(seq) from audit.audit_events where chain_key = 'global')`;
      await tx.unsafe("set local session_replication_role = origin");
      const runId = await openRun(tx, "audit_chain_check");
      const first = await checkAsWorker(tx, runId);
      const second = await checkAsWorker(tx, runId);
      expect(first[0]?.status).toBe("broken");
      expect(second).toEqual(first);
      const alerts = await tx<{ subject_id: string; opened: boolean }[]>`
        select a.subject_id::text as subject_id, a.closed_at is null as opened
          from backoffice.alert_instances a
          join audit.nightly_chain_checks n on n.chain_check_id::text = a.subject_id::text
         where a.alert_code = 'AL36' and a.subject_type = 'chain_check'
           and n.periodic_run_id = ${runId}::uuid`;
      expect(alerts).toHaveLength(1);
      expect(alerts[0]?.opened).toBe(true);
    });
  });

  it("never claims the publication without a recipient, and says so; the verification still runs", async () => {
    const sent: TransactionalEmail[] = [];
    const lines: LogLine[] = [];
    await scheduler([], sent, lines).tick(new AbortController().signal);
    const runs = await auditRuns();
    expect(runs.map((run) => run.task_code)).toEqual(["audit_chain_check"]);
    expect(sent).toEqual([]);
    expect(
      lines.filter(
        (line) => line.message === "audit.head_publication.no_recipient",
      ),
    ).toEqual([
      {
        level: "warn",
        object: { task: "audit_head_publication" },
        message: "audit.head_publication.no_recipient",
      },
    ]);
  });
});
