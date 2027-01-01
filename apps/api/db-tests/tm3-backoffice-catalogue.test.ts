// TM3 (J8, commit 2) — the catalogue of the backoffice queues, their delays and the alerts of
// Lot 1 (migrations 0129 and 0130; 15 RG26, RG29, RG38, §F; D39). The rights of the three tables
// are T2's (test-kit/rights); here: the content, and the two halves of 15 RG26 — no queue without
// a delay, no delay without a queue — held by the database. Every write is made by the migration
// role in a rolled-back transaction. L2C commit 04 (0206): queue 1 profiles_advertiser, the
// operating settings (claim_expiry_minutes) and backoffice.business_deadline(), the deadline in
// business hours computed once per entry (04 §5.6, 06 RG7).
import { inRolledBackTransaction, type ProbeResult } from "@influx/test-kit/db";
import type postgres from "postgres";
import { beforeAll, describe, expect, it } from "vitest";
import { migrationRole } from "./support.ts";

const CHECK_VIOLATION = "23514";
const FOREIGN_KEY_VIOLATION = "23503";

let migration: postgres.Sql;

beforeAll(() => {
  migration = migrationRole();
});

type Attempt = ProbeResult & { constraint?: string };

/** One statement in a savepoint: the SQLSTATE and the constraint named by the error, if any. */
async function attempt(
  tx: postgres.TransactionSql,
  statement: string,
  parameters: readonly postgres.ParameterOrJSON<never>[] = [],
): Promise<Attempt> {
  try {
    const result = await tx.savepoint((savepoint) =>
      savepoint.unsafe(
        statement,
        parameters as postgres.ParameterOrJSON<never>[],
      ),
    );
    return { outcome: "rows", count: Math.max(result.count, result.length) };
  } catch (error) {
    const failure = error as { code?: string; constraint_name?: string };
    return {
      outcome: "error",
      code: failure.code ?? "unknown",
      ...(failure.constraint_name === undefined
        ? {}
        : { constraint: failure.constraint_name }),
    };
  }
}

/** Checks the deferred key now, as COMMIT would (15 RG26: no queue without a delay). */
const CHECK_NOW = "set constraints backoffice.queues_sla_policy_fk immediate";

const D39_BUSINESS_HOURS = {
  time_zone: "UTC",
  days: [1, 2, 3, 4, 5],
  opens: "09:00",
  closes: "17:00",
};

describe("backoffice.queues: the closed catalogue of the J8 queues (15 RG26, RG29)", () => {
  it("holds the four queues the J8 fills and queue 1 of L2C, with the attributes of 15 RG29", async () => {
    const rows = await migration`
      select code, label_key, handled_by_roles::text[] as roles, allows_bulk_action as bulk,
             has_lock as lock, is_active, retired_at
        from backoffice.queues order by code`;
    expect(rows).toEqual([
      // 0307 (L3C): queue 7, 09 RG87-RG97, a lock, no bulk action
      {
        code: "campaigns",
        label_key: "queue.campaigns",
        roles: ["agent", "admin"],
        bulk: false,
        lock: true,
        is_active: true,
        retired_at: null,
      },
      {
        code: "data_subject_requests",
        label_key: "queue.data_subject_requests",
        roles: ["agent", "admin"],
        bulk: false,
        lock: true,
        is_active: true,
        retired_at: null,
      },
      // 0447 (L4J-02): queue 16, the direct exchanges without an active owner (12 RG149)
      {
        code: "direct_unassigned",
        label_key: "queue.direct_unassigned",
        roles: ["agent", "admin"],
        bulk: false,
        lock: false,
        is_active: true,
        retired_at: null,
      },
      // 0444 (L4I-01): queue 11, the documents of the common channel (12 RG71 to RG74)
      {
        code: "documents",
        label_key: "queue.documents",
        roles: ["agent", "admin"],
        bulk: false,
        lock: true,
        is_active: true,
        retired_at: null,
      },
      {
        code: "dual_control_pending",
        label_key: "queue.dual_control_pending",
        roles: ["admin"],
        bulk: false,
        lock: false,
        is_active: true,
        retired_at: null,
      },
      {
        code: "email_delivery_incidents",
        label_key: "queue.email_delivery_incidents",
        roles: ["agent", "admin"],
        bulk: false,
        lock: true,
        is_active: true,
        retired_at: null,
      },
      // 0233 (L2F): queue 6, 08 RG78, a lock, no bulk action
      {
        code: "identity_change_review",
        label_key: "queue.identity_change_review",
        roles: ["agent", "admin"],
        bulk: false,
        lock: true,
        is_active: true,
        retired_at: null,
      },
      // 0401 (L4A line 01, l4a/modele §2): queue 8, 13 RG20-RG27, a lock, no bulk action
      {
        code: "introductions",
        label_key: "queue.introductions",
        roles: ["agent", "admin"],
        bulk: false,
        lock: true,
        is_active: true,
        retired_at: null,
      },
      // 15 RG30: no lock, the replay is idempotent; the only bulk action of J8 (replay of 200)
      {
        code: "lead_sync_failures",
        label_key: "queue.lead_sync_failures",
        roles: ["agent", "admin"],
        bulk: true,
        lock: false,
        is_active: true,
        retired_at: null,
      },
      // 0242 (L2G): queue 3, 07 RG77-RG83, a lock; a bulk action allowed (15 RG29), no route before
      // Lot 6bis (l2g/modele point 2)
      {
        code: "portfolio_moderation",
        label_key: "queue.portfolio_moderation",
        roles: ["agent", "admin"],
        bulk: true,
        lock: true,
        is_active: true,
        retired_at: null,
      },
      // 0206 (L2C): 06 RG63-RG72, a lock of 30 minutes, no bulk action
      {
        code: "profiles_advertiser",
        label_key: "queue.profiles_advertiser",
        roles: ["agent", "admin"],
        bulk: false,
        lock: true,
        is_active: true,
        retired_at: null,
      },
      // 0242 (L2G): queue 2, 07 RG4-RG10 and RG93-RG97, a lock, no bulk action
      {
        code: "profiles_creator",
        label_key: "queue.profiles_creator",
        roles: ["agent", "admin"],
        bulk: false,
        lock: true,
        is_active: true,
        retired_at: null,
      },
      // 0440 (L4H line 03): queue 10, 12 RG82-RG84, a lock, no bulk action
      {
        code: "reports",
        label_key: "queue.reports",
        roles: ["agent", "admin"],
        bulk: false,
        lock: true,
        is_active: true,
        retired_at: null,
      },
      // 0325 (L3F): queue 9, 10 RG61, a lock, no bulk action; its claim and closure at L3G
      {
        code: "team_selection",
        label_key: "queue.team_selection",
        roles: ["agent", "admin"],
        bulk: false,
        lock: true,
        is_active: true,
        retired_at: null,
      },
      // 0221 (L2E): queue 4, 08 RG61-RG67 and 06 RG51-RG52, a lock, no bulk action
      {
        code: "verification",
        label_key: "queue.verification",
        roles: ["agent", "admin"],
        bulk: false,
        lock: true,
        is_active: true,
        retired_at: null,
      },
      // 0232 (L2F): queue 5, 08 RG77, a lock, no bulk action
      {
        code: "verification_disputes",
        label_key: "queue.verification_disputes",
        roles: ["agent", "admin"],
        bulk: false,
        lock: true,
        is_active: true,
        retired_at: null,
      },
    ]);
  });

  it("refuses a member as a handler, a label key other than queue.<code>, a malformed code", async () => {
    const results = await inRolledBackTransaction(migration, async (tx) => [
      await attempt(
        tx,
        `insert into backoffice.queues (code, label_key, spec_document, handled_by_roles,
                                        allows_bulk_action, has_lock)
         values ('t_member', 'queue.t_member', '15', '{agent,creator}', false, false)`,
      ),
      await attempt(
        tx,
        `insert into backoffice.queues (code, label_key, spec_document, handled_by_roles,
                                        allows_bulk_action, has_lock)
         values ('t_label', 'bo.queue.t_label', '15', '{agent}', false, false)`,
      ),
      await attempt(
        tx,
        `insert into backoffice.queues (code, label_key, spec_document, handled_by_roles,
                                        allows_bulk_action, has_lock)
         values ('T-Queue', 'queue.T-Queue', '15', '{agent}', false, false)`,
      ),
    ]);
    expect(results).toEqual([
      {
        outcome: "error",
        code: CHECK_VIOLATION,
        constraint: "queues_handled_by_internal",
      },
      {
        outcome: "error",
        code: CHECK_VIOLATION,
        constraint: "queues_label_key",
      },
      {
        outcome: "error",
        code: CHECK_VIOLATION,
        constraint: "queues_code_format",
      },
    ]);
  });
});

describe("backoffice.sla_policies: one delay per queue, as data (D39, 15 RG29, RG38)", () => {
  it("gives each J8 queue its delay; the proposals of 15 Q4 are provisional", async () => {
    const rows = await migration`
      select queue_code, target_claim_minutes as claim, target_decision_minutes as decision,
             business_hours, escalate_after_minutes as escalate, is_provisional, is_active
        from backoffice.sla_policies order by queue_code`;
    expect(rows).toEqual([
      // 0307 (L3C): queue 7, 1 business day (2 in enhanced review: campaign_enhanced_review_minutes),
      // claim within 4 business hours, escalation at 3 business days of age (15 RG29, RG37)
      {
        queue_code: "campaigns",
        claim: 240,
        decision: 480,
        business_hours: D39_BUSINESS_HOURS,
        escalate: 960,
        is_provisional: false,
        is_active: true,
      },
      // internal objective of 10 business days; the legal month is data_subject_requests.due_at
      {
        queue_code: "data_subject_requests",
        claim: 480,
        decision: 4800,
        business_hours: D39_BUSINESS_HOURS,
        escalate: 480,
        is_provisional: false,
        is_active: true,
      },
      // 0447 (L4J-02, 12 RG149): one business day, taken within 4 business hours (l4j/modele.md §2)
      {
        queue_code: "direct_unassigned",
        claim: 240,
        decision: 480,
        business_hours: D39_BUSINESS_HOURS,
        escalate: 480,
        is_provisional: true,
        is_active: true,
      },
      // 0444 (L4I-01, 12 RG71): one business day, claim within 4 business hours (l4i/modele.md §7)
      {
        queue_code: "documents",
        claim: 240,
        decision: 480,
        business_hours: D39_BUSINESS_HOURS,
        escalate: 480,
        is_provisional: false,
        is_active: true,
      },
      // 24 calendar hours, then expiry (15 RG31): no business hours, no escalation
      {
        queue_code: "dual_control_pending",
        claim: null,
        decision: 1440,
        business_hours: null,
        escalate: null,
        is_provisional: false,
        is_active: true,
      },
      {
        queue_code: "email_delivery_incidents",
        claim: 240,
        decision: 960,
        business_hours: D39_BUSINESS_HOURS,
        escalate: 480,
        is_provisional: true,
        is_active: true,
      },
      // 0233 (L2F): queue 6, 1 business day, claim within 4 business hours (15 RG29)
      {
        queue_code: "identity_change_review",
        claim: 240,
        decision: 480,
        business_hours: D39_BUSINESS_HOURS,
        escalate: 960,
        is_provisional: false,
        is_active: true,
      },
      // 0401 (L4A line 01): claim within 4 business hours, 1 business day (D39), escalation J+1
      {
        queue_code: "introductions",
        claim: 240,
        decision: 480,
        business_hours: D39_BUSINESS_HOURS,
        escalate: 480,
        is_provisional: false,
        is_active: true,
      },
      {
        queue_code: "lead_sync_failures",
        claim: null,
        decision: 960,
        business_hours: D39_BUSINESS_HOURS,
        escalate: 480,
        is_provisional: true,
        is_active: true,
      },
      // 0242 (L2G): queue 3, the delay of queue 1 (l2g/modele §4)
      {
        queue_code: "portfolio_moderation",
        claim: 240,
        decision: 480,
        business_hours: D39_BUSINESS_HOURS,
        escalate: 960,
        is_provisional: false,
        is_active: true,
      },
      // 06 RG7: 1 business day, escalated at 3 business days of age (480 + 960), decided
      {
        queue_code: "profiles_advertiser",
        claim: 240,
        decision: 480,
        business_hours: D39_BUSINESS_HOURS,
        escalate: 960,
        is_provisional: false,
        is_active: true,
      },
      // 0242 (L2G): queue 2, 07 RG6 (one business day), the delay of queue 1
      {
        queue_code: "profiles_creator",
        claim: 240,
        decision: 480,
        business_hours: D39_BUSINESS_HOURS,
        escalate: 960,
        is_provisional: false,
        is_active: true,
      },
      // 0440 (L4H line 03): queue 10, 12 RG82, 1 business day, claim within 4 business hours, the
      // default escalation
      {
        queue_code: "reports",
        claim: 240,
        decision: 480,
        business_hours: D39_BUSINESS_HOURS,
        escalate: 480,
        is_provisional: false,
        is_active: true,
      },
      // 0325 (L3F): queue 9, 1 business day, claim within 4 business hours (15 Q3: a proposal,
      // provisional), the default escalation
      {
        queue_code: "team_selection",
        claim: 240,
        decision: 480,
        business_hours: D39_BUSINESS_HOURS,
        escalate: 480,
        is_provisional: true,
        is_active: true,
      },
      // 0221 (L2E): queue 4, the delay of queue 1 (08 RG61, RG100)
      {
        queue_code: "verification",
        claim: 240,
        decision: 480,
        business_hours: D39_BUSINESS_HOURS,
        escalate: 960,
        is_provisional: false,
        is_active: true,
      },
      // 0232 (L2F): queue 5, 5 business days (04 l. 5107, 15 Q2: a proposal, provisional)
      {
        queue_code: "verification_disputes",
        claim: 480,
        decision: 2400,
        business_hours: D39_BUSINESS_HOURS,
        escalate: 960,
        is_provisional: true,
        is_active: true,
      },
    ]);
  });

  it("gives a queue loaded later the starting value of D39 (one business day, Monday to Friday)", async () => {
    const policy = await inRolledBackTransaction(migration, async (tx) => {
      await tx`
        insert into backoffice.queues (code, label_key, spec_document, handled_by_roles,
                                       allows_bulk_action, has_lock)
        values ('t_later_queue', 'queue.t_later_queue', '13 §B', '{agent,admin}', false, true)`;
      await tx`insert into backoffice.sla_policies (queue_code) values ('t_later_queue')`;
      await tx.unsafe(CHECK_NOW);
      const [row] = await tx`
        select target_decision_minutes as decision, escalate_after_minutes as escalate,
               business_hours, target_claim_minutes as claim, is_provisional
          from backoffice.sla_policies where queue_code = 't_later_queue'`;
      return row;
    });
    expect(policy).toEqual({
      decision: 480,
      escalate: 480,
      business_hours: D39_BUSINESS_HOURS,
      claim: null,
      is_provisional: false,
    });
  });

  it("refuses a delay without a queue (23503)", async () => {
    const result = await inRolledBackTransaction(migration, (tx) =>
      attempt(
        tx,
        "insert into backoffice.sla_policies (queue_code) values ('t_no_such_queue')",
      ),
    );
    expect(result).toEqual({
      outcome: "error",
      code: FOREIGN_KEY_VIOLATION,
      constraint: "sla_policies_queue_fk",
    });
  });

  it("refuses a queue without a delay, checked as at COMMIT (23503)", async () => {
    const result = await inRolledBackTransaction(migration, async (tx) => {
      await tx`
        insert into backoffice.queues (code, label_key, spec_document, handled_by_roles,
                                       allows_bulk_action, has_lock)
        values ('t_orphan_queue', 'queue.t_orphan_queue', '15', '{agent}', false, false)`;
      return attempt(tx, CHECK_NOW);
    });
    expect(result).toEqual({
      outcome: "error",
      code: FOREIGN_KEY_VIOLATION,
      constraint: "queues_sla_policy_fk",
    });
  });

  it("refuses to remove the delay of a queue that stays in the catalogue (23503)", async () => {
    const result = await inRolledBackTransaction(migration, async (tx) => {
      await tx`delete from backoffice.sla_policies where queue_code = 'lead_sync_failures'`;
      return attempt(tx, CHECK_NOW);
    });
    expect(result).toEqual({
      outcome: "error",
      code: FOREIGN_KEY_VIOLATION,
      constraint: "queues_sla_policy_fk",
    });
  });

  it.each([
    ["a missing member", '{"time_zone": "UTC", "days": [1], "opens": "09:00"}'],
    [
      "an unknown member",
      '{"time_zone": "UTC", "days": [1], "opens": "09:00", "closes": "17:00", "lunch": true}',
    ],
    [
      "a day out of range",
      '{"time_zone": "UTC", "days": [0, 1], "opens": "09:00", "closes": "17:00"}',
    ],
    [
      "a closing before the opening",
      '{"time_zone": "UTC", "days": [1], "opens": "17:00", "closes": "09:00"}',
    ],
    [
      "an unknown time zone (trigger)",
      '{"time_zone": "Mars/Olympus_Mons", "days": [1], "opens": "09:00", "closes": "17:00"}',
    ],
    [
      "a day listed twice (trigger)",
      '{"time_zone": "UTC", "days": [1, 1], "opens": "09:00", "closes": "17:00"}',
    ],
  ])("refuses business hours with %s (23514)", async (_label, hours) => {
    const result = await inRolledBackTransaction(migration, (tx) =>
      attempt(
        tx,
        "update backoffice.sla_policies set business_hours = $1::jsonb where queue_code = 'lead_sync_failures'",
        [hours],
      ),
    );
    expect(result).toMatchObject({ outcome: "error", code: CHECK_VIOLATION });
  });

  it("accepts a valid IANA time zone, a row update and not a deployment (15 RG38)", async () => {
    const result = await inRolledBackTransaction(migration, (tx) =>
      attempt(
        tx,
        `update backoffice.sla_policies
            set business_hours = '{"time_zone": "Europe/London", "days": [1, 2, 3, 4, 5],
                                   "opens": "08:30", "closes": "16:30"}'::jsonb,
                target_decision_minutes = 480
          where queue_code = 'email_delivery_incidents'`,
      ),
    );
    expect(result).toEqual({ outcome: "rows", count: 1 });
  });
});

describe("backoffice.operational_settings: a closed key/value list (04 §5.10, 15 RG38, EC-L2C-2)", () => {
  // 0221 adds the parameters of 08 RG100 to the list: they are asserted by
  // db-tests/verification-core.test.ts (EC-L2E-05-12).
  it("holds claim_expiry_minutes = 30 (15 RG27 C3), loaded by the migration", async () => {
    const rows = await migration`
      select key, value, updated_by_account_id from backoffice.operational_settings
       where key = 'claim_expiry_minutes'`;
    expect(rows).toEqual([
      { key: "claim_expiry_minutes", value: 30, updated_by_account_id: null },
    ]);
  });

  // The value is sent as text, then cast: a jsonb parameter would be serialised as a JSON string.
  const SET_EXPIRY =
    "update backoffice.operational_settings set value = $1::text::jsonb where key = 'claim_expiry_minutes'";

  it.each([
    ["a fraction of a minute", "30.5"],
    ["a string", '"30"'],
    ["zero minutes", "0"],
    ["more than a day", "1441"],
  ])("refuses claim_expiry_minutes as %s (23514)", async (_label, value) => {
    const result = await inRolledBackTransaction(migration, (tx) =>
      attempt(tx, SET_EXPIRY, [value]),
    );
    expect(result).toEqual({
      outcome: "error",
      code: CHECK_VIOLATION,
      constraint: "operational_settings_claim_expiry_minutes",
    });
  });

  it("refuses a key outside the closed list (23514)", async () => {
    const result = await inRolledBackTransaction(migration, (tx) =>
      attempt(
        tx,
        "insert into backoffice.operational_settings (key, value) values ('t_key', '1')",
      ),
    );
    expect(result).toEqual({
      outcome: "error",
      code: CHECK_VIOLATION,
      constraint: "operational_settings_key_closed",
    });
  });

  it("accepts another whole number of minutes, a row update and not a deployment (15 RG38)", async () => {
    const result = await inRolledBackTransaction(migration, (tx) =>
      attempt(tx, SET_EXPIRY, ["45"]),
    );
    expect(result).toEqual({ outcome: "rows", count: 1 });
  });
});

describe("backoffice.business_deadline(): the deadline in business hours, computed once (04 §5.6, 06 RG7)", () => {
  /** The deadline as an ISO minute in UTC, or null. */
  async function deadline(
    sql: postgres.Sql | postgres.TransactionSql,
    queue: string,
    from: string,
    minutes: number | null,
  ): Promise<string | null> {
    const [row] = await sql<{ at: string | null }[]>`
      select to_char(backoffice.business_deadline(${queue}, ${from}::timestamptz,
                                                  ${minutes}::integer) at time zone 'UTC',
                     'YYYY-MM-DD"T"HH24:MI"Z"') as at`;
    return row?.at ?? null;
  }

  it.each([
    // 2026-11-06 is a Friday: one hour left on Friday, seven on Monday
    [
      "Friday 16:00, over the weekend",
      "2026-11-06T16:00:00Z",
      480,
      "2026-11-09T16:00Z",
    ],
    [
      "Saturday 10:00, outside the hours",
      "2026-11-07T10:00:00Z",
      480,
      "2026-11-09T17:00Z",
    ],
    [
      "Tuesday 07:00, before the opening",
      "2026-11-10T07:00:00Z",
      480,
      "2026-11-10T17:00Z",
    ],
    [
      "Tuesday 18:00, after the closing",
      "2026-11-10T18:00:00Z",
      480,
      "2026-11-11T17:00Z",
    ],
    [
      "Monday 09:00, ending at the closing",
      "2026-11-09T09:00:00Z",
      480,
      "2026-11-09T17:00Z",
    ],
    [
      "Wednesday 12:30, a claim objective",
      "2026-11-11T12:30:00Z",
      240,
      "2026-11-11T16:30Z",
    ],
  ])(
    "counts the business hours of profiles_advertiser from %s",
    async (_label, from, minutes, expected) => {
      expect(
        await deadline(migration, "profiles_advertiser", from, minutes),
      ).toBe(expected);
    },
  );

  it("escalates at 3 business days of age: 960 minutes after the decision deadline (06 RG7)", async () => {
    expect(
      await deadline(
        migration,
        "profiles_advertiser",
        "2026-11-09T16:00:00Z",
        960,
      ),
    ).toBe("2026-11-11T16:00Z");
    expect(
      await deadline(
        migration,
        "profiles_advertiser",
        "2026-11-06T16:00:00Z",
        480 + 960,
      ),
    ).toBe("2026-11-11T16:00Z");
  });

  it("counts whole weeks beyond the first (10 business days of data_subject_requests)", async () => {
    expect(
      await deadline(
        migration,
        "data_subject_requests",
        "2026-11-06T16:00:00Z",
        4800,
      ),
    ).toBe("2026-11-20T16:00Z");
  });

  it("counts on the wall clock of the time zone of the policy, across a daylight saving change", async () => {
    const results = await inRolledBackTransaction(migration, async (tx) => {
      await tx`
        update backoffice.sla_policies
           set business_hours = '{"time_zone": "Europe/Paris", "days": [1, 2, 3, 4, 5],
                                  "opens": "09:00", "closes": "17:00"}'::jsonb
         where queue_code = 'profiles_advertiser'`;
      return [
        // Friday 16:00 in Paris (UTC+1) -> Monday 16:00 in Paris
        await deadline(tx, "profiles_advertiser", "2026-11-06T15:00:00Z", 480),
        // Friday 23 October 16:00 in Paris (UTC+2); summer time ends on Sunday 25 -> Monday
        // 16:00 in Paris (UTC+1)
        await deadline(tx, "profiles_advertiser", "2026-10-23T14:00:00Z", 480),
      ];
    });
    expect(results).toEqual(["2026-11-09T15:00Z", "2026-10-26T15:00Z"]);
  });

  it("counts calendar minutes when the policy has no business hours (dual_control_pending)", async () => {
    expect(
      await deadline(
        migration,
        "dual_control_pending",
        "2026-11-07T10:00:00Z",
        1440,
      ),
    ).toBe("2026-11-08T10:00Z");
  });

  it("returns NULL for no delay, and the start itself for zero minutes", async () => {
    expect(
      await deadline(
        migration,
        "profiles_advertiser",
        "2026-11-07T10:00:00Z",
        null,
      ),
    ).toBeNull();
    expect(
      await deadline(
        migration,
        "profiles_advertiser",
        "2026-11-07T10:00:00Z",
        0,
      ),
    ).toBe("2026-11-07T10:00Z");
  });

  it("refuses negative minutes, an unknown queue and an inactive delay (22023), never a default", async () => {
    const results = await inRolledBackTransaction(migration, async (tx) => {
      const negative = await attempt(
        tx,
        "select backoffice.business_deadline('profiles_advertiser', now(), -1)",
      );
      const unknown = await attempt(
        tx,
        "select backoffice.business_deadline('t_no_such_queue', now(), 480)",
      );
      await tx`update backoffice.sla_policies set is_active = false
                where queue_code = 'profiles_advertiser'`;
      const inactive = await attempt(
        tx,
        "select backoffice.business_deadline('profiles_advertiser', now(), 480)",
      );
      return [negative, unknown, inactive];
    });
    expect(results).toEqual([
      { outcome: "error", code: "22023" },
      { outcome: "error", code: "22023" },
      { outcome: "error", code: "22023" },
    ]);
  });

  it("is executed by its writers only: influx_identity_definer (queue 1, 0207), influx_creator_verification_definer (queue 4, 0222), influx_verification_definer (queue 4 opened by an agent, 0234), influx_creator_profile_definer (queue 3, 0242) and influx_campaign_definer (queue 7, 0307)", async () => {
    const rows = await migration<{ rolname: string }[]>`
      select rolname from pg_catalog.pg_roles
       where rolname like 'influx\\_%'
         and pg_catalog.has_function_privilege(
               oid, 'backoffice.business_deadline(text, timestamptz, integer)', 'EXECUTE')
       order by rolname`;
    // 0222: the creator doors submit to queue 4, whose deadlines the invoker trigger
    // verification.prepare_request() computes with the writer's rights; 0234 (D83 A): the agent's
    // opening makes the request pending at once, through the same trigger; 0242: a stored visual
    // enters queue 3 through the invoker trigger profiles.prepare_portfolio_item_entry(); 0307: a
    // submitted campaign enters queue 7 through campaigns.prepare_campaign_review_entry(); 0325: the
    // brand's request for a selection is born with the deadline of queue 9 (its door); 0344 (RUH
    // commit 11, replaced assertion): the way out of an ownership releases its audiences with new
    // deadlines of queue 4 and opens the entry of queue 2 at the badge, as influx_maintenance_definer;
    // 0407 (L4A-07): an introduction is born with the deadline of its queue (sla_due_at, its door);
    // 0452 (L4K-01): an agent's correction of a published campaign opens a revision entry of queue 7
    expect(rows).toEqual([
      { rolname: "influx_campaign_definer" },
      { rolname: "influx_campaign_review_definer" },
      { rolname: "influx_creator_profile_definer" },
      { rolname: "influx_creator_search_definer" },
      { rolname: "influx_creator_verification_definer" },
      { rolname: "influx_identity_definer" },
      { rolname: "influx_intro_owner" },
      { rolname: "influx_maintenance_definer" },
      { rolname: "influx_verification_definer" },
    ]);
  });
});

describe("backoffice.alert_definitions: the alerts of Lot 1 (15 §F, 16 RG98) and the technical alerts (15 RG165)", () => {
  it("holds the fourteen alerts of J8, AL21 of L3E (0321) and the fifteen of D60 (0147), with nature and recipients", async () => {
    const rows = await migration<
      {
        code: string;
        nature: string;
        recipients: string[];
        is_active: boolean;
      }[]
    >`
      select code, nature::text as nature, recipient_roles as recipients, is_active
        from backoffice.alert_definitions
       order by substr(code, 3)::int`;
    expect(rows.map((row) => [row.code, row.nature, row.recipients])).toEqual([
      // 0421 (L4C-01, l4c/modele.md §5): AL1, an entry of queue 8 never claimed at its target
      ["AL1", "etat", ["agent", "admin"]],
      ["AL2", "etat", ["agent", "admin"]],
      // 0421 (L4C-01): AL3, an orphaned claim, for its former holder and the admins past 30 min
      ["AL3", "etat", ["lock_holder", "admin"]],
      ["AL5", "etat", ["agent", "admin"]],
      // 0428 (L4D line 03, l4d/modele.md §5): AL6 (A4), a silent party past a reminder stage, for
      // the owner agent; AL10 (A8), a reveal confirmation failed, for the owner agent and the admins
      ["AL6", "etat", ["owner_agent"]],
      // 0439 (L4H-02, l4h/modele.md §4): AL9 (A7), a contact detected in a message, for the owner
      // agent, or the admins for an agent's message
      ["AL9", "evenement", ["owner_agent", "admin"]],
      ["AL10", "etat", ["owner_agent", "admin"]],
      // 0440 (L4H line 03, l4h/modele.md §4-§5): AL11, a report filed, for every agent (15 AL11)
      ["AL11", "evenement", ["agent", "admin"]],
      // 0438 (L4G-04, l4g/modele.md §5): AL13, an agent above 40 distinct conversations in 24 h (12 RG61)
      ["AL13", "evenement", ["admin"]],
      // 0321 (L3E-10): the volume of the creator search (I-9), a state alert for the admins
      ["AL21", "etat", ["admin"]],
      // 0331 (L3G-07): AL22, the brand searches blocked by k (10 RG86)
      ["AL22", "etat", ["admin"]],
      // 0330 (L3G-06): AL23, a request of queue 9 past its deadline
      ["AL23", "etat", ["agent", "admin"]],
      ["AL24", "etat", ["owner_agent", "admin"]],
      ["AL25", "evenement", ["admin"]],
      ["AL26", "etat", ["admin"]],
      ["AL27", "etat", ["admin"]],
      ["AL33", "evenement", ["founder", "admin"]],
      ["AL34", "evenement", ["admin"]],
      ["AL35", "evenement", ["admin"]],
      ["AL36", "evenement", ["founder", "admin"]],
      ["AL37", "evenement", ["admin", "founder"]],
      ["AL40", "etat", ["admin"]],
      ["AL41", "etat", ["admin"]],
      ["AL48", "etat", ["admin"]],
      // 0147 (J9 commit 8, 15 RG165): on_call = the addresses of OPS_ALERT_RECIPIENTS
      ["AL49", "etat", ["on_call"]],
      ["AL50", "etat", ["on_call"]],
      ["AL51", "evenement", ["on_call"]],
      ["AL52", "etat", ["on_call"]],
      ["AL53", "etat", ["on_call"]],
      ["AL54", "etat", ["on_call"]],
      ["AL55", "etat", ["on_call"]],
      ["AL56", "etat", ["on_call"]],
      ["AL57", "etat", ["on_call"]],
      ["AL58", "etat", ["on_call"]],
      ["AL59", "evenement", ["on_call", "admin"]],
      ["AL60", "evenement", ["on_call"]],
      ["AL61", "etat", ["on_call"]],
      ["AL62", "evenement", ["on_call"]],
      ["AL63", "etat", ["admin", "on_call"]],
      // 0331 (L3G-07): AL65, the critical mass of the creator search (10 RG2, CA60, D38)
      ["AL65", "etat", ["admin"]],
      // 0466 (SAI-03, sai/modele.md §1): the social alerts of 02 §4.5 — AL66 the quota, AL67 the
      // failed jobs and the breaker, AL72 a stale connection (state, D60); AL68 a declared gap, AL69
      // a signal to review, AL70 an unavailable account, AL71 a duplicate claim (event)
      ["AL66", "etat", ["on_call", "admin"]],
      ["AL67", "etat", ["on_call"]],
      ["AL68", "evenement", ["owner_agent"]],
      ["AL69", "evenement", ["owner_agent", "admin"]],
      ["AL70", "evenement", ["owner_agent"]],
      ["AL71", "evenement", ["admin"]],
      ["AL72", "etat", ["on_call"]],
      // 0433 (L4F-01, l4f/modele.md §3): AL73, the message caps refused in the last 24 hours (12 RG40)
      ["AL73", "etat", ["admin"]],
      // 0438 (L4G-04, l4g/modele.md §6): AL74, the last X3 cross-check that is not ok (03 §5.3)
      ["AL74", "etat", ["admin"]],
      // 0440 (L4H line 03): AL75, a block posed, for the owner agent; AL76, reports whose message
      // author is the only agent of the thread and no admin instructs (l4h/modele.md §4)
      ["AL75", "evenement", ["owner_agent", "admin"]],
      ["AL76", "etat", ["founder"]],
      // 0447 (L4J-02, l4j/modele.md §1): AL77, a direct exchange without a message for 12 months, for
      // its owner or else queue 16
      ["AL77", "etat", ["owner_agent", "agent", "admin"]],
      // 0450 (L4J-04, l4j/modele.md §6): AL78, an agent sent an amount despite the alert of a private
      // confidence (12 RG165), for the administrators
      ["AL78", "evenement", ["admin"]],
    ]);
    expect(rows.every((row) => row.is_active)).toBe(true);
  });

  it("0466 AL66: the quota slice of a network: warning at 80 % of its budget, saturated in pause", async () => {
    const [row] = await migration<
      {
        nature: string;
        threshold: unknown;
        recipients: string[];
        source: string;
        label: string;
        active: boolean;
      }[]
    >`
      select nature::text as nature, threshold_value as threshold,
             recipient_roles as recipients, source_document as source,
             label_key as label, is_active as active
        from backoffice.alert_definitions where code = 'AL66'`;
    expect(row?.nature).toBe("etat");
    expect(row?.threshold).toEqual({ warningShareBp: 8000 });
    expect(row?.recipients).toEqual(["on_call", "admin"]);
    expect(row?.source.startsWith("02 §4.5; sai/modele.md §1")).toBe(true);
    expect(row?.label).toBe("alert.AL66");
    expect(row?.active).toBe(true);
  });

  it("0466 AL67: the jobs failed over 60 min, quota codes excluded, and the breaker of five retryable attempts", async () => {
    const [row] = await migration<
      {
        nature: string;
        threshold: unknown;
        recipients: string[];
        source: string;
        label: string;
        active: boolean;
      }[]
    >`
      select nature::text as nature, threshold_value as threshold,
             recipient_roles as recipients, source_document as source,
             label_key as label, is_active as active
        from backoffice.alert_definitions where code = 'AL67'`;
    expect(row?.nature).toBe("etat");
    expect(row?.threshold).toEqual({
      windowMinutes: 60,
      failedShareBp: 1500,
      minJobs: 5,
      breakerFailures: 5,
    });
    expect(row?.recipients).toEqual(["on_call"]);
    expect(row?.source.startsWith("02 §4.5; sai/modele.md §1")).toBe(true);
    expect(row?.label).toBe("alert.AL67");
    expect(row?.active).toBe(true);
  });

  it("0466 AL68: a declared gap (0423), its threshold named by its setting, never copied", async () => {
    const [row] = await migration<
      {
        nature: string;
        threshold: unknown;
        recipients: string[];
        source: string;
        label: string;
        active: boolean;
      }[]
    >`
      select nature::text as nature, threshold_value as threshold,
             recipient_roles as recipients, source_document as source,
             label_key as label, is_active as active
        from backoffice.alert_definitions where code = 'AL68'`;
    expect(row?.nature).toBe("evenement");
    expect(row?.threshold).toEqual({ settingKey: "figures_gap_alert_percent" });
    expect(row?.recipients).toEqual(["owner_agent"]);
    expect(row?.source.startsWith("02 §4.5; sai/modele.md §1")).toBe(true);
    expect(row?.label).toBe("alert.AL68");
    expect(row?.active).toBe(true);
  });

  it("0466 AL69: an open signal that requires a review, closed by its review (modele §2)", async () => {
    const [row] = await migration<
      {
        nature: string;
        threshold: unknown;
        recipients: string[];
        source: string;
        label: string;
        active: boolean;
      }[]
    >`
      select nature::text as nature, threshold_value as threshold,
             recipient_roles as recipients, source_document as source,
             label_key as label, is_active as active
        from backoffice.alert_definitions where code = 'AL69'`;
    expect(row?.nature).toBe("evenement");
    expect(row?.threshold).toEqual({ weightsKey: "T6.reviewFlagMinPoints" });
    expect(row?.recipients).toEqual(["owner_agent", "admin"]);
    expect(row?.source.startsWith("02 §4.5; sai/modele.md §1")).toBe(true);
    expect(row?.label).toBe("alert.AL69");
    expect(row?.active).toBe(true);
  });

  it("0466 AL70: an account unavailable at its provider (0417), for two reasons alone", async () => {
    const [row] = await migration<
      {
        nature: string;
        threshold: unknown;
        recipients: string[];
        source: string;
        label: string;
        active: boolean;
      }[]
    >`
      select nature::text as nature, threshold_value as threshold,
             recipient_roles as recipients, source_document as source,
             label_key as label, is_active as active
        from backoffice.alert_definitions where code = 'AL70'`;
    expect(row?.nature).toBe("evenement");
    expect(row?.threshold).toEqual({
      reasonCodes: ["account_not_found", "account_suspended"],
    });
    expect(row?.recipients).toEqual(["owner_agent"]);
    expect(row?.source.startsWith("02 §4.5; sai/modele.md §1")).toBe(true);
    expect(row?.label).toBe("alert.AL70");
    expect(row?.active).toBe(true);
  });

  it("0466 AL71: a duplicate claim blocked (0416), the first of a connection, for the administrators alone", async () => {
    const [row] = await migration<
      {
        nature: string;
        threshold: unknown;
        recipients: string[];
        source: string;
        label: string;
        active: boolean;
      }[]
    >`
      select nature::text as nature, threshold_value as threshold,
             recipient_roles as recipients, source_document as source,
             label_key as label, is_active as active
        from backoffice.alert_definitions where code = 'AL71'`;
    expect(row?.nature).toBe("evenement");
    expect(row?.threshold).toEqual({});
    expect(row?.recipients).toEqual(["admin"]);
    expect(row?.source.startsWith("02 §4.5; sai/modele.md §1")).toBe(true);
    expect(row?.label).toBe("alert.AL71");
    expect(row?.active).toBe(true);
  });

  it("0466 AL72: a connection not synchronised for 25 days", async () => {
    const [row] = await migration<
      {
        nature: string;
        threshold: unknown;
        recipients: string[];
        source: string;
        label: string;
        active: boolean;
      }[]
    >`
      select nature::text as nature, threshold_value as threshold,
             recipient_roles as recipients, source_document as source,
             label_key as label, is_active as active
        from backoffice.alert_definitions where code = 'AL72'`;
    expect(row?.nature).toBe("etat");
    expect(row?.threshold).toEqual({ staleDays: 25 });
    expect(row?.recipients).toEqual(["on_call"]);
    expect(row?.source.startsWith("02 §4.5; sai/modele.md §1")).toBe(true);
    expect(row?.label).toBe("alert.AL72");
    expect(row?.active).toBe(true);
  });

  it("writes the starting thresholds as data (05 RG79, 15 §F, 16 RG98, EC-43)", async () => {
    const rows = await migration<{ code: string; threshold: unknown }[]>`
      select code, threshold_value as threshold from backoffice.alert_definitions
       where code in ('AL5', 'AL26', 'AL35', 'AL40', 'AL48') order by code`;
    expect(
      Object.fromEntries(rows.map((row) => [row.code, row.threshold])),
    ).toEqual({
      AL5: {
        basis: "sla_policies.target_decision_minutes",
        oldest_entry_age_multiplier: 2,
      },
      AL26: {
        brevo_contact_max_minutes: 60,
        apollo_contact_max_minutes: 1440,
        min_share_bp: 9900,
      },
      AL35: { basis: "user_agent_summary", unseen_for_days: 30 },
      AL40: { days_before_due: 7 },
      AL48: {
        median_delivery_seconds_max: 60,
        p90_delivery_seconds_max: 180,
        no_sign_in_within_minutes: 10,
        no_sign_in_share_max_bp: 1500,
        delivered_share_min_bp: 9700,
        // 0147: its window, written in table like the others (the codes of the hour that ended
        // no_sign_in_within_minutes ago)
        window_minutes: 60,
      },
    });
  });

  it("refuses an unknown recipient, a label key other than alert.<code>, a threshold that is not an object", async () => {
    const results = await inRolledBackTransaction(migration, async (tx) => [
      await attempt(
        tx,
        `insert into backoffice.alert_definitions
           (code, label_key, nature, threshold_value, recipient_roles, source_document)
         values ('AL6', 'alert.AL6', 'evenement', '{}', '{member}', '13 A4')`,
      ),
      await attempt(
        tx,
        `insert into backoffice.alert_definitions
           (code, label_key, nature, threshold_value, recipient_roles, source_document)
         values ('AL6', 'bo.alert.AL6', 'evenement', '{}', '{owner_agent}', '13 A4')`,
      ),
      await attempt(
        tx,
        `insert into backoffice.alert_definitions
           (code, label_key, nature, threshold_value, recipient_roles, source_document)
         values ('AL6', 'alert.AL6', 'evenement', '[3, 6]', '{owner_agent}', '13 A4')`,
      ),
    ]);
    expect(results).toEqual([
      {
        outcome: "error",
        code: CHECK_VIOLATION,
        constraint: "alert_definitions_recipients_closed",
      },
      {
        outcome: "error",
        code: CHECK_VIOLATION,
        constraint: "alert_definitions_label_key",
      },
      {
        outcome: "error",
        code: CHECK_VIOLATION,
        constraint: "alert_definitions_threshold_object",
      },
    ]);
  });
});
