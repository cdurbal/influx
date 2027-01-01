// SAI-T1 (0466; sai/modele.md §1 to §4): the backoffice doors of the social data — the journaled
// reads of an agent, the health panel of the administrators, the resync on the creator's queue, the
// review of a signal closing its AL69, the social event alerts and their recipients, and the
// withdrawal of the direct reads (SA1-JOURNAL).
import {
  accountIdOf,
  CREATOR_SOCIAL_ACCOUNT_IDS,
  inRolledBackTransaction,
  probe,
  SOCIAL_CONNECTION_IDS,
} from "@influx/test-kit/db";
import { randomUUID } from "node:crypto";
import type postgres from "postgres";
import { beforeAll, describe, expect, it } from "vitest";
import {
  actAs,
  actAsInternal,
  actAsMember,
  localSuperuser,
  testDataSet,
} from "./support.ts";

const INSUFFICIENT_PRIVILEGE = "42501";
const INVALID_PARAMETER = "22023";
const NO_DATA_FOUND = "P0002";
const NOT_IN_PREREQUISITE_STATE = "55000";

const CREATOR_A = accountIdOf("creator", "a");
const CREATOR_B = accountIdOf("creator", "b");
const ADVERTISER_A = accountIdOf("advertiser", "a");
const AGENT_A = accountIdOf("agent", "a");
const CONNECTION_A = SOCIAL_CONNECTION_IDS.a;
const LINE_A = CREATOR_SOCIAL_ACCOUNT_IDS.a;

beforeAll(async () => {
  await testDataSet();
});

function internal(
  role: "agent" | "admin",
  side: "a" | "b",
  aal: "aal1" | "aal2" = "aal2",
) {
  return { accountId: accountIdOf(role, side), role, aal };
}

function member(role: "advertiser" | "creator", side: "a" | "b") {
  return { accountId: accountIdOf(role, side), role, aal: "aal1" as const };
}

/** The last seq of the global chain: what a door appends comes after it. */
async function lastSeq(tx: postgres.TransactionSql): Promise<string> {
  const [row] = await tx<{ seq: string }[]>`
    select coalesce(max(seq), 0)::text as seq from audit.audit_events where chain_key = 'global'`;
  return row?.seq ?? "0";
}

async function eventsSince(
  tx: postgres.TransactionSql,
  seq: string,
): Promise<
  {
    event_type: string;
    subject_type: string;
    subject_id: string;
    actor_type: string;
    payload: Record<string, unknown>;
  }[]
> {
  return tx`
    select event_type, subject_type, subject_id::text, actor_type::text, payload
      from audit.audit_events
     where chain_key = 'global' and seq > ${seq}::bigint
     order by seq`;
}

/** Connection A made live on an enabled provider, its creator owned by agent A. */
async function liveConnectionA(tx: postgres.TransactionSql): Promise<void> {
  await tx`update social.providers set is_enabled = true
            where network_code = (select network_code from social.connections
                                   where id = ${CONNECTION_A})`;
  await tx`update social.connections
              set status = 'connected', connected_at = now(), disconnected_at = null,
                  disconnect_reason = null
            where id = ${CONNECTION_A}`;
  await tx`update identity.accounts set owner_agent_id = ${AGENT_A} where id = ${CREATOR_A}`;
}

async function insertSignal(
  tx: postgres.TransactionSql,
  requiresReview = true,
): Promise<string> {
  const [row] = await tx<{ id: string }[]>`
    insert into social.anomaly_signals
      (account_id, social_account_id, network_code, signal_code, signal_key, window_start,
       window_end, deduction, requires_review)
    select ${CREATOR_A}, ${LINE_A}, l.network_code, 'ANOM_SUB_SPIKE', 'ANOM_SUB_SPIKE:2026-12-30',
           '2026-12-24', '2026-12-30', 6, ${requiresReview}
      from profiles.creator_social_accounts l where l.id = ${LINE_A}
    returning id::text`;
  if (row === undefined) {
    throw new Error("no signal inserted");
  }
  return row.id;
}

describe("social.read_account_social (0466, sai/modele.md §3)", () => {
  it("SAI-T1-01: serves an agent in aal2 the social data of a creator, journaled, without any external identifier", async () => {
    await inRolledBackTransaction(localSuperuser(), async (tx) => {
      await liveConnectionA(tx);
      await insertSignal(tx);
      const before = await lastSeq(tx);
      const rows = await actAsInternal(
        tx,
        "influx_agent",
        internal("agent", "a"),
        () =>
          tx<
            {
              account_id: string;
              connections: Record<string, unknown>[];
              jobs: unknown[];
              signals: Record<string, unknown>[];
            }[]
          >`select * from social.read_account_social(${CREATOR_A})`,
      );
      expect(rows).toHaveLength(1);
      const served = rows[0];
      expect(served?.account_id).toBe(CREATOR_A);
      expect(served?.connections.map((c) => c.connectionId)).toEqual([
        CONNECTION_A,
      ]);
      expect(served?.connections[0]?.status).toBe("connected");
      expect(served?.signals.map((s) => s.signalCode)).toContain(
        "ANOM_SUB_SPIKE",
      );
      const text = JSON.stringify(served);
      expect(text).not.toMatch(/external|handle|displayName|profileUrl|token/i);
      expect(text).not.toContain("t2-ext-creator-a");
      expect(text).not.toContain("t2_creator_a");
      const logged = await eventsSince(tx, before);
      expect(logged).toEqual([
        {
          event_type: "social.account_social_read",
          subject_type: "account",
          subject_id: CREATOR_A,
          actor_type: "agent",
          payload: {
            connections: 1,
            jobs: served?.jobs.length,
            scores: expect.any(Number),
            signals: served?.signals.length,
          },
        },
      ]);
    });
  });

  it("SAI-T1-02: refuses aal1, a member role, the caller's own account and a non-creator account", async () => {
    await inRolledBackTransaction(localSuperuser(), async (tx) => {
      const call = "select * from social.read_account_social($1)";
      const outcomes = [
        await actAsInternal(
          tx,
          "influx_agent",
          internal("agent", "a", "aal1"),
          () => probe(tx, call, [CREATOR_A]),
        ),
        await actAsInternal(
          tx,
          "influx_admin",
          internal("admin", "a", "aal1"),
          () => probe(tx, call, [CREATOR_A]),
        ),
        await actAsMember(tx, "influx_creator", member("creator", "a"), () =>
          probe(tx, call, [CREATOR_A]),
        ),
        await actAsMember(
          tx,
          "influx_advertiser",
          member("advertiser", "a"),
          () => probe(tx, call, [CREATOR_A]),
        ),
        await actAs(tx, "worker", () => probe(tx, call, [CREATOR_A])),
        await actAsInternal(tx, "influx_agent", internal("agent", "a"), () =>
          probe(tx, call, [AGENT_A]),
        ),
      ];
      for (const outcome of outcomes) {
        expect(outcome).toEqual({
          outcome: "error",
          code: INSUFFICIENT_PRIVILEGE,
        });
      }
      for (const target of [ADVERTISER_A, randomUUID()]) {
        expect(
          await actAsInternal(tx, "influx_agent", internal("agent", "a"), () =>
            probe(tx, call, [target]),
          ),
        ).toEqual({ outcome: "error", code: NO_DATA_FOUND });
      }
    });
  });

  it("SAI-T1-03 (SA1-JOURNAL): an agent or an administrator no longer reads any social table directly", async () => {
    await inRolledBackTransaction(localSuperuser(), async (tx) => {
      const tables = [
        "providers",
        "connections",
        "connection_history",
        "sync_jobs",
        "quota_usage_buckets",
        "account_snapshots",
        "audience_demographics_snapshots",
        "audience_sharing_consents",
        "audience_sharing_consent_events",
        "score_snapshots",
        "anomaly_signals",
      ];
      for (const table of tables) {
        for (const role of ["agent", "admin"] as const) {
          const outcome = await actAsInternal(
            tx,
            role === "agent" ? "influx_agent" : "influx_admin",
            internal(role, "a"),
            () => probe(tx, `select 1 from social.${table}`),
          );
          expect({ table, role, outcome }).toEqual({
            table,
            role,
            outcome: { outcome: "error", code: INSUFFICIENT_PRIVILEGE },
          });
        }
      }
    });
  });
});

describe("the health panel and the technical measures (0466, sai/modele.md §1, §3)", () => {
  it("SAI-T1-04: serves the administrator the health of each enabled provider; an agent is refused, his attempt journaled by record_refused_action", async () => {
    await inRolledBackTransaction(localSuperuser(), async (tx) => {
      const health = await actAsInternal(
        tx,
        "influx_admin",
        internal("admin", "a"),
        () =>
          tx<{ network_code: string; quota_state: string }[]>`
          select network_code, quota_state from social.read_social_health()`,
      );
      const [enabled] = await tx<{ count: number }[]>`
        select count(*)::int as count from social.providers where is_enabled`;
      expect(health).toHaveLength(enabled?.count ?? -1);
      for (const row of health) {
        expect(["normal", "warning", "saturated"]).toContain(row.quota_state);
      }
      expect(
        await actAsInternal(tx, "influx_agent", internal("agent", "a"), () =>
          probe(tx, "select * from social.read_social_health()"),
        ),
      ).toEqual({ outcome: "error", code: INSUFFICIENT_PRIVILEGE });
      expect(
        await actAsInternal(
          tx,
          "influx_admin",
          internal("admin", "a", "aal1"),
          () => probe(tx, "select * from social.read_social_health()"),
        ),
      ).toEqual({ outcome: "error", code: INSUFFICIENT_PRIVILEGE });
      const before = await lastSeq(tx);
      await actAsInternal(
        tx,
        "influx_agent",
        internal("agent", "a"),
        () => tx`select backoffice.record_refused_action('social.read_health')`,
      );
      expect(await eventsSince(tx, before)).toEqual([
        {
          event_type: "backoffice.action_refused",
          subject_type: "account",
          subject_id: AGENT_A,
          actor_type: "agent",
          payload: {
            action_code: "social.read_health",
            required_role: "admin",
          },
        },
      ]);
    });
  });

  it("SAI-T1-05: technical_alert_measures serves the worker alone, with the thresholds read from the definitions", async () => {
    await inRolledBackTransaction(localSuperuser(), async (tx) => {
      const measures = await actAs(
        tx,
        "worker",
        () =>
          tx<
            {
              network_code: string;
              thresholds: Record<string, { isActive: boolean; value: unknown }>;
            }[]
          >`
          select network_code, thresholds from social.technical_alert_measures()`,
      );
      expect(measures.length).toBeGreaterThan(0);
      expect(measures[0]?.thresholds.AL66).toEqual({
        isActive: true,
        value: { warningShareBp: 8000 },
      });
      expect(measures[0]?.thresholds.AL72?.value).toEqual({ staleDays: 25 });
      for (const role of ["agent", "admin"] as const) {
        expect(
          await actAsInternal(
            tx,
            role === "agent" ? "influx_agent" : "influx_admin",
            internal(role, "a"),
            () => probe(tx, "select * from social.technical_alert_measures()"),
          ),
        ).toEqual({ outcome: "error", code: INSUFFICIENT_PRIVILEGE });
      }
    });
  });
});

describe("social.request_agent_sync (0466, sai/modele.md §4)", () => {
  it("SAI-T1-06: queues an on_demand_sync on the creator's queue, journaled, then the shared 6 h cool-down answers rate_limited", async () => {
    await inRolledBackTransaction(localSuperuser(), async (tx) => {
      await liveConnectionA(tx);
      const before = await lastSeq(tx);
      const [first] = await actAsInternal(
        tx,
        "influx_agent",
        internal("agent", "b"),
        () =>
          tx<
            {
              enqueued: boolean;
              job_id: string | null;
              status: string;
              retry_after_seconds: number;
            }[]
          >`
          select * from social.request_agent_sync(${CONNECTION_A})`,
      );
      expect(first?.enqueued).toBe(true);
      expect(first?.status).toBe("pending");
      const [job] = await tx<
        {
          account_id: string;
          job_kind: string;
          priority: number;
          idempotency_key: string;
        }[]
      >`
        select account_id, job_kind, priority, idempotency_key from social.sync_jobs
         where id = ${first?.job_id ?? 0}`;
      expect(job).toEqual({
        account_id: CREATOR_A,
        job_kind: "on_demand_sync",
        priority: 20,
        idempotency_key: `on_demand:${CONNECTION_A}`,
      });
      const logged = await eventsSince(tx, before);
      expect(
        logged.map((e) => [e.event_type, e.subject_id, e.actor_type]),
      ).toEqual([["social.agent_sync_requested", CONNECTION_A, "agent"]]);
      // the job done, the cool-down of the creator's door still holds (one queue)
      await tx`update social.sync_jobs set status = 'succeeded', started_at = now(),
                      finished_at = now() where id = ${first?.job_id ?? 0}`;
      const [second] = await actAsInternal(
        tx,
        "influx_admin",
        internal("admin", "a"),
        () =>
          tx<
            { enqueued: boolean; status: string; retry_after_seconds: number }[]
          >`
          select * from social.request_agent_sync(${CONNECTION_A})`,
      );
      expect(second?.enqueued).toBe(false);
      expect(second?.status).toBe("rate_limited");
      expect(second?.retry_after_seconds).toBeGreaterThan(21000);
      expect(await eventsSince(tx, before)).toHaveLength(1);
    });
  });

  it("SAI-T1-07: refuses an inactive connection, a disabled provider, a reserved quota, an unknown connection and the caller's own", async () => {
    await inRolledBackTransaction(localSuperuser(), async (tx) => {
      const call = "select * from social.request_agent_sync($1)";
      const asAgent = (id: string) =>
        actAsInternal(tx, "influx_agent", internal("agent", "a"), () =>
          probe(tx, call, [id]),
        );
      // the inert connection of the data set is disconnected
      await tx`update social.providers set is_enabled = true
                where network_code = (select network_code from social.connections
                                       where id = ${CONNECTION_A})`;
      expect(await asAgent(CONNECTION_A)).toEqual({
        outcome: "error",
        code: NOT_IN_PREREQUISITE_STATE,
      });
      await liveConnectionA(tx);
      // the reserve of 20 % of the latest slice
      await tx`insert into social.quota_usage_buckets (network_code, bucket_key, units_used,
                                                      units_budget, updated_at)
               select network_code, 'sai-t1-07', 8000, 10000, now() + interval '1 minute'
                 from social.connections where id = ${CONNECTION_A}`;
      expect(await asAgent(CONNECTION_A)).toEqual({
        outcome: "error",
        code: NOT_IN_PREREQUISITE_STATE,
      });
      await tx`update social.quota_usage_buckets
                  set units_used = 10, paused_until = now() + interval '1 hour'
                where bucket_key = 'sai-t1-07'`;
      expect(await asAgent(CONNECTION_A)).toEqual({
        outcome: "error",
        code: NOT_IN_PREREQUISITE_STATE,
      });
      await tx`update social.quota_usage_buckets set paused_until = null
                where bucket_key = 'sai-t1-07'`;
      await tx`update social.providers set is_enabled = false
                where network_code = (select network_code from social.connections
                                       where id = ${CONNECTION_A})`;
      expect(await asAgent(CONNECTION_A)).toEqual({
        outcome: "error",
        code: NOT_IN_PREREQUISITE_STATE,
      });
      expect(await asAgent(randomUUID())).toEqual({
        outcome: "error",
        code: NO_DATA_FOUND,
      });
      expect(
        await actAsMember(tx, "influx_creator", member("creator", "a"), () =>
          probe(tx, call, [CONNECTION_A]),
        ),
      ).toEqual({ outcome: "error", code: INSUFFICIENT_PRIVILEGE });
      const [jobs] = await tx<{ count: number }[]>`
        select count(*)::int as count from social.sync_jobs
         where connection_id = ${CONNECTION_A} and job_kind = 'on_demand_sync'`;
      expect(jobs?.count).toBe(0);
    });
  });

  it("SAI-T1-13 (SAIS-1): bounds the resync per calling agent at the rate in base; the agent at the bound is refused with no job nor line, another agent is served", async () => {
    await inRolledBackTransaction(localSuperuser(), async (tx) => {
      await liveConnectionA(tx);
      const [rate] = await tx<{ max: number; window: number }[]>`
        select (select value::int from backoffice.operational_settings
                 where key = 'social_agent_sync_max_per_window') as max,
               (select value::int from backoffice.operational_settings
                 where key = 'social_agent_sync_window_seconds') as window`;
      expect(rate).toEqual({ max: 10, window: 60 });
      type Sync = {
        enqueued: boolean;
        job_id: string | null;
        status: string;
        retry_after_seconds: number;
      };
      const request = (side: "a" | "b") =>
        actAsInternal(
          tx,
          "influx_agent",
          internal("agent", side),
          () =>
            tx<
              Sync[]
            >`select * from social.request_agent_sync(${CONNECTION_A})`,
        );
      // agent B queues ten jobs within the minute; each one cancelled lifts the shared cool-down
      for (let n = 0; n < 10; n += 1) {
        const [queued] = await request("b");
        expect(queued?.enqueued, `request ${n + 1}`).toBe(true);
        await tx`update social.sync_jobs set status = 'cancelled', finished_at = now()
                  where id = ${queued?.job_id ?? 0}`;
      }
      const before = await lastSeq(tx);
      const [refused] = await request("b");
      expect(refused?.enqueued).toBe(false);
      expect(refused?.status).toBe("rate_limited");
      expect(refused?.job_id).toBeNull();
      expect(refused?.retry_after_seconds).toBeGreaterThanOrEqual(1);
      expect(refused?.retry_after_seconds).toBeLessThanOrEqual(60);
      expect(await eventsSince(tx, before)).toEqual([]);
      const [pending] = await tx<{ count: number }[]>`
        select count(*)::int as count from social.sync_jobs
         where connection_id = ${CONNECTION_A} and job_kind = 'on_demand_sync'
           and status <> 'cancelled'`;
      expect(pending?.count).toBe(0);
      // agent A, on the same connection, is served: the bound is the caller's, not the connection's
      const [served] = await request("a");
      expect(served?.enqueued).toBe(true);
      const logged = await eventsSince(tx, before);
      expect(
        logged.map((e) => [e.event_type, e.subject_id, e.actor_type]),
      ).toEqual([["social.agent_sync_requested", CONNECTION_A, "agent"]]);
      // the definer reads the caller's own lines of this code alone, and never a payload
      const [rights] = await tx<{ payload: boolean; actor: boolean }[]>`
        select has_column_privilege('influx_social_definer', 'audit.audit_events', 'payload',
                                    'SELECT') as payload,
               has_column_privilege('influx_social_definer', 'audit.audit_events',
                                    'actor_account_id', 'SELECT') as actor`;
      expect(rights).toEqual({ payload: false, actor: true });
    });
  });
});

describe("social.review_anomaly_signal and AL69 (0466, sai/modele.md §1, §2)", () => {
  it("SAI-T1-08: the owner agent reviews an open signal once; its AL69 is closed with the reason, the recompute is queued, both journaled", async () => {
    await inRolledBackTransaction(localSuperuser(), async (tx) => {
      await liveConnectionA(tx);
      const signal = await insertSignal(tx);
      await actAs(
        tx,
        "worker",
        () => tx`select * from backoffice.open_social_event_alerts()`,
      );
      const [opened] = await tx<{ id: string }[]>`
        select id from backoffice.alert_instances
         where alert_code = 'AL69' and subject_type = 'anomaly_signal' and subject_id = ${signal}`;
      expect(opened).toBeDefined();
      const call = "select * from social.review_anomaly_signal($1::bigint, $2)";
      expect(
        await actAsInternal(tx, "influx_agent", internal("agent", "a"), () =>
          probe(tx, call, [signal, "other"]),
        ),
      ).toEqual({ outcome: "error", code: INVALID_PARAMETER });
      const before = await lastSeq(tx);
      const [reviewed] = await actAsInternal(
        tx,
        "influx_agent",
        internal("agent", "a"),
        () =>
          tx<{ status: string; alert_closed: boolean }[]>`
          select status, alert_closed from social.review_anomaly_signal(${signal}::bigint, 'faux_positif')`,
      );
      expect(reviewed).toEqual({
        status: "reviewed_benign",
        alert_closed: true,
      });
      const [row] = await tx<
        { status: string; reviewed_by_account_id: string }[]
      >`
        select status, reviewed_by_account_id from social.anomaly_signals where id = ${signal}`;
      expect(row).toEqual({
        status: "reviewed_benign",
        reviewed_by_account_id: AGENT_A,
      });
      const [instance] = await tx<
        { closed: boolean; reason: string; ack: string }[]
      >`
        select closed_at is not null as closed, closure_reason_code as reason,
               acknowledged_by_account_id as ack
          from backoffice.alert_instances where id = ${opened?.id ?? randomUUID()}`;
      expect(instance).toEqual({
        closed: true,
        reason: "faux_positif",
        ack: AGENT_A,
      });
      const [scoreJob] = await tx<{ reasons: string[] }[]>`
        select reasons from social.score_jobs where social_account_id = ${LINE_A}`;
      expect(scoreJob?.reasons).toContain("signal_reviewed");
      const logged = await eventsSince(tx, before);
      expect(
        logged.map((e) => [e.event_type, e.subject_type, e.actor_type]),
      ).toEqual([
        ["alert.closed", "alert_instance", "agent"],
        ["social.anomaly_signal_reviewed", "creator_social_account", "agent"],
      ]);
      expect(logged[0]?.payload).toEqual({
        alert_code: "AL69",
        closure_reason_code: "faux_positif",
        has_comment: false,
        closed_by: "anomaly_review",
      });
      expect(logged[1]?.subject_id).toBe(LINE_A);
      expect(logged[1]?.payload).toMatchObject({
        signalId: Number(signal),
        signalCode: "ANOM_SUB_SPIKE",
        reasonCode: "faux_positif",
        status: "reviewed_benign",
      });
      expect(
        await actAsInternal(tx, "influx_admin", internal("admin", "a"), () =>
          probe(tx, call, [signal, "traitee"]),
        ),
      ).toEqual({ outcome: "error", code: NOT_IN_PREREQUISITE_STATE });
    });
  });

  it("SAI-T1-09: an agent who does not own the creator, aal1 and a member are refused; an administrator reviews any signal", async () => {
    await inRolledBackTransaction(localSuperuser(), async (tx) => {
      await liveConnectionA(tx);
      const signal = await insertSignal(tx);
      const call = "select * from social.review_anomaly_signal($1::bigint, $2)";
      for (const outcome of [
        await actAsInternal(tx, "influx_agent", internal("agent", "b"), () =>
          probe(tx, call, [signal, "traitee"]),
        ),
        await actAsInternal(
          tx,
          "influx_agent",
          internal("agent", "a", "aal1"),
          () => probe(tx, call, [signal, "traitee"]),
        ),
        await actAsMember(tx, "influx_creator", member("creator", "a"), () =>
          probe(tx, call, [signal, "traitee"]),
        ),
      ]) {
        expect(outcome).toEqual({
          outcome: "error",
          code: INSUFFICIENT_PRIVILEGE,
        });
      }
      expect(
        await actAsInternal(tx, "influx_admin", internal("admin", "a"), () =>
          probe(tx, call, ["999999999", "traitee"]),
        ),
      ).toEqual({ outcome: "error", code: NO_DATA_FOUND });
      const [reviewed] = await actAsInternal(
        tx,
        "influx_admin",
        internal("admin", "a"),
        () =>
          tx<{ status: string; alert_closed: boolean }[]>`
          select status, alert_closed from social.review_anomaly_signal(${signal}::bigint, 'traitee')`,
      );
      // no AL69 opened yet: the signal is reviewed, nothing to close
      expect(reviewed).toEqual({
        status: "reviewed_actioned",
        alert_closed: false,
      });
    });
  });

  it("SAI-T1-10: close_event_alert refuses AL69 (closed by its review), the owner agent sees it with its creator, another agent does not", async () => {
    await inRolledBackTransaction(localSuperuser(), async (tx) => {
      await liveConnectionA(tx);
      const signal = await insertSignal(tx);
      await actAs(
        tx,
        "worker",
        () => tx`select * from backoffice.open_social_event_alerts()`,
      );
      const listed = (role: "agent" | "admin", side: "a" | "b") =>
        actAsInternal(
          tx,
          role === "agent" ? "influx_agent" : "influx_admin",
          internal(role, side),
          () =>
            tx<
              {
                alert_id: string;
                alert_code: string;
                subject_id: string;
                creator_account_id: string | null;
              }[]
            >`
              select alert_id, alert_code, subject_id, creator_account_id
                from backoffice.list_event_alerts() where alert_code = 'AL69'`,
        );
      const own = await listed("agent", "a");
      expect(
        own
          .filter((r) => r.subject_id === signal)
          .map((r) => r.creator_account_id),
      ).toEqual([CREATOR_A]);
      expect(
        (await listed("agent", "b")).filter((r) => r.subject_id === signal),
      ).toEqual([]);
      const admin = await listed("admin", "a");
      const alert = admin.find((r) => r.subject_id === signal);
      expect(alert?.creator_account_id).toBe(CREATOR_A);
      expect(
        await actAsInternal(tx, "influx_admin", internal("admin", "a"), () =>
          probe(tx, "select * from backoffice.close_event_alert($1, $2)", [
            alert?.alert_id ?? randomUUID(),
            "traitee",
          ]),
        ),
      ).toEqual({ outcome: "error", code: NOT_IN_PREREQUISITE_STATE });
    });
  });
});

describe("backoffice.open_social_event_alerts (0466, sai/modele.md §1)", () => {
  it("SAI-T1-11: opens AL70 for a listed reason only, once per connection while open, and AL69 once per signal; the worker alone", async () => {
    await inRolledBackTransaction(localSuperuser(), async (tx) => {
      await liveConnectionA(tx);
      const signal = await insertSignal(tx);
      const [appended] = await tx<{ seq: string }[]>`
        select audit.append('social.external_unavailable', 'social_connection',
                            ${CONNECTION_A}::uuid,
                            '{"networkCode":"instagram","reasonCode":"account_not_found","alertCode":"AL70"}'::jsonb)::text as seq`;
      const [listedReason] = await tx<{ id: string }[]>`
        select e.id from audit.audit_events e
         where e.chain_key = 'global' and e.seq = ${appended?.seq ?? "0"}::bigint`;
      await tx`select audit.append('social.external_unavailable', 'social_connection',
                                   ${SOCIAL_CONNECTION_IDS.b}::uuid,
                                   '{"networkCode":"tiktok","reasonCode":"token_revoked","alertCode":"AL70"}'::jsonb)`;
      const first = await actAs(
        tx,
        "worker",
        () =>
          tx<{ alert_code: string; opened: number }[]>`
          select * from backoffice.open_social_event_alerts()`,
      );
      expect(
        first.find((r) => r.alert_code === "AL69")?.opened,
      ).toBeGreaterThanOrEqual(1);
      const al70 = await tx<{ subject_id: string }[]>`
        select a.subject_id from backoffice.alert_instances a
          join audit.audit_events e on e.id::text = a.subject_id
         where a.alert_code = 'AL70' and a.subject_type = 'audit_event'
           and e.subject_id in (${CONNECTION_A}::uuid, ${SOCIAL_CONNECTION_IDS.b}::uuid)`;
      expect(al70.map((r) => r.subject_id)).toEqual([listedReason?.id]);
      // a second fact on the same connection while the first is open: nothing more
      await tx`select audit.append('social.external_unavailable', 'social_connection',
                                   ${CONNECTION_A}::uuid,
                                   '{"networkCode":"instagram","reasonCode":"account_suspended","alertCode":"AL70"}'::jsonb)`;
      const second = await actAs(
        tx,
        "worker",
        () =>
          tx<{ alert_code: string; opened: number }[]>`
          select * from backoffice.open_social_event_alerts()`,
      );
      expect(second.map((r) => r.opened)).toEqual([0, 0, 0, 0]);
      const [al69] = await tx<{ count: number }[]>`
        select count(*)::int as count from backoffice.alert_instances
         where alert_code = 'AL69' and subject_type = 'anomaly_signal' and subject_id = ${signal}`;
      expect(al69?.count).toBe(1);
      // the creator account of the fact, written on the instance (EC-SAI-03-10)
      const creators = await tx<{ creator: string | null }[]>`
        select creator_account_id as creator from backoffice.alert_instances
         where (alert_code = 'AL69' and subject_id = ${signal})
            or (alert_code = 'AL70' and subject_id = ${listedReason?.id ?? ""})
         order by alert_code`;
      expect(creators.map((r) => r.creator)).toEqual([CREATOR_A, CREATOR_A]);
      for (const outcome of [
        await actAsInternal(tx, "influx_agent", internal("agent", "a"), () =>
          probe(tx, "select * from backoffice.open_social_event_alerts()"),
        ),
        await actAsInternal(tx, "influx_admin", internal("admin", "a"), () =>
          probe(tx, "select * from backoffice.open_social_event_alerts()"),
        ),
      ]) {
        expect(outcome).toEqual({
          outcome: "error",
          code: INSUFFICIENT_PRIVILEGE,
        });
      }
    });
  });
});

describe("social.read_accounts_scores (0466, sai/modele.md §3, §6)", () => {
  it("SAI-T1-12: journals one social.scores_read per creator account served, refuses more than 50 accounts, a null and the caller's own", async () => {
    await inRolledBackTransaction(localSuperuser(), async (tx) => {
      const before = await lastSeq(tx);
      await actAsInternal(
        tx,
        "influx_agent",
        internal("agent", "a"),
        () =>
          tx`select * from social.read_accounts_scores(
             ${[CREATOR_A, CREATOR_B, ADVERTISER_A, CREATOR_A]}::uuid[])`,
      );
      const logged = await eventsSince(tx, before);
      expect(
        logged.map((e) => [e.event_type, e.subject_id, e.actor_type]).sort(),
      ).toEqual(
        [
          ["social.scores_read", CREATOR_A, "agent"],
          ["social.scores_read", CREATOR_B, "agent"],
        ].sort(),
      );
      const call = "select * from social.read_accounts_scores($1::uuid[])";
      const many = Array.from({ length: 51 }, () => randomUUID());
      expect(
        await actAsInternal(tx, "influx_agent", internal("agent", "a"), () =>
          probe(tx, call, [many]),
        ),
      ).toEqual({ outcome: "error", code: INVALID_PARAMETER });
      expect(
        await actAsInternal(tx, "influx_agent", internal("agent", "a"), () =>
          probe(tx, call, [null]),
        ),
      ).toEqual({ outcome: "error", code: INVALID_PARAMETER });
      expect(
        await actAsInternal(tx, "influx_agent", internal("agent", "a"), () =>
          probe(tx, call, [[CREATOR_A, AGENT_A]]),
        ),
      ).toEqual({ outcome: "error", code: INSUFFICIENT_PRIVILEGE });
      expect(
        await actAsMember(
          tx,
          "influx_advertiser",
          member("advertiser", "a"),
          () => probe(tx, call, [[CREATOR_A]]),
        ),
      ).toEqual({ outcome: "error", code: INSUFFICIENT_PRIVILEGE });
    });
  });
});
