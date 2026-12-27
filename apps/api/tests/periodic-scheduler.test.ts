// E-4 in the loop of the worker (J7 commit 5, decision 3): the scheduler over an in-memory store,
// the reads of the reconciliation over a fake fetch, and the pure parts of the two tasks. The real
// database, the Brevo double and the GoTrue double are db-tests/tm1-periodic-tasks.
import { OPS_PERIODIC_TASKS } from "@influx/contracts/backoffice-ops";
import { describe, expect, it } from "vitest";
import {
  AUTH_ORPHAN_AGE_MS,
  createAuthOrphanPurge,
  isPurgeableAge,
} from "../src/domains/maintenance/auth-orphan-purge.ts";
import {
  BrevoReadError,
  CONTACTS_PAGE_SIZE,
  createBrevoReads,
  MAX_PAGES,
} from "../src/domains/maintenance/brevo-reads.ts";
import { createBrevoReconciliation } from "../src/domains/maintenance/brevo-reconciliation.ts";
import {
  createStoragePurge,
  STORAGE_PURGE_BATCH,
  STORAGE_PURGE_MAX_BATCHES,
} from "../src/domains/maintenance/storage-purge.ts";
import type { ObjectStore } from "../src/platform/storage.ts";
import {
  CLAIMED_ELSEWHERE_BACKOFF_MS,
  createPeriodicScheduler,
  isDue,
  createDataExportPurge,
  createOpsRetention,
  createBadgeLifecycle,
  createCampaignClosure,
  createSupplyCounters,
  createApplicationDraftPurge,
  createIntroductionAcceptanceDeadlines,
  createMessageReminders,
  createConversationArchive,
  createReadCrosscheck,
  CONVERSATION_ARCHIVE_BATCH,
  CONVERSATION_ARCHIVE_MAX_BATCHES,
  MESSAGE_REMINDER_BATCH,
  MESSAGE_REMINDER_MAX_BATCHES,
  createVerificationExpiry,
  INTRODUCTION_ACCEPTANCE_BATCH,
  INTRODUCTION_ACCEPTANCE_MAX_BATCHES,
  APPLICATION_DRAFT_PURGE_BATCH,
  APPLICATION_DRAFT_PURGE_MAX_BATCHES,
  BADGE_LIFECYCLE_BATCH,
  CAMPAIGN_CLOSURE_BATCH,
  CAMPAIGN_CLOSURE_MAX_BATCHES,
  BADGE_LIFECYCLE_MAX_BATCHES,
  EXPORT_PURGE_BATCH,
  OPS_RETENTION_MAX_STEPS,
  periodKeyOf,
  PERIODIC_TASKS,
  PeriodicRunInterrupted,
  PeriodicTaskError,
  type PeriodicCounts,
  type PeriodicRun,
  type PeriodicStore,
  type PeriodicTask,
  type ReadCrosscheckOutcome,
  type ReconciliationFinding,
  VERIFICATION_EXPIRY_BATCH,
  VERIFICATION_EXPIRY_MAX_BATCHES,
} from "../src/domains/maintenance/periodic.ts";

const AT_0259 = Date.parse("2026-10-13T02:59:59.000Z");
const AT_0300 = Date.parse("2026-10-13T03:00:00.000Z");

type Finish = {
  run: PeriodicRun;
  outcome: string;
  counts: PeriodicCounts;
};

/** A store in memory: claims as ops.claim_periodic_run() does for one instance. */
function memoryStore(options: { claimedElsewhere?: boolean } = {}) {
  const claims: { task: PeriodicTask; periodKey: string }[] = [];
  const finishes: Finish[] = [];
  const findings: ReconciliationFinding[] = [];
  const store: PeriodicStore = {
    async claim(task, periodKey) {
      claims.push({ task, periodKey });
      return options.claimedElsewhere === true
        ? null
        : { runId: `run-${claims.length}`, attempt: 1 };
    },
    async finish(run, outcome, counts) {
      finishes.push({ run, outcome, counts: { ...counts } });
      return true;
    },
    async recordFindings(_run, written) {
      findings.push(...written);
      return { recorded: written.length, refused: 0 };
    },
    async filterAuthOrphans(_run, ids) {
      return [...ids];
    },
    async recordAuthOrphanPurge() {},
    async realignmentCandidates() {
      return [];
    },
    async purgeBrevoInbound() {
      return 0;
    },
    async purgeDataExports() {
      return 0;
    },
    async opsRetentionStep() {
      return { more: 0 };
    },
    async claimStoragePurges() {
      return [];
    },
    async completeStoragePurges(_run, ids) {
      return ids.length;
    },
    async purgeStorageUsage() {
      return 0;
    },
    async expireVerificationRequests() {
      return 0;
    },
    async runBadgeLifecycle() {
      return 0;
    },
    async purgeVerificationFindings() {
      return 0;
    },
    async closeEndedCampaigns() {
      return 0;
    },
    async computeSupplyCounters() {
      return 0;
    },
    async purgeApplicationDrafts() {
      return 0;
    },
    async sendAcceptanceReminders() {
      return 0;
    },
    async expireUnansweredIntroductions() {
      return 0;
    },
    async sendMessageReminders() {
      return 0;
    },
    async runReadCrosscheck() {
      return "ok";
    },
    async archiveClosedConversations() {
      return 0;
    },
  };
  return { store, claims, finishes, findings };
}

function silentLogger() {
  const lines: { level: string; object: object; message: string }[] = [];
  return {
    lines,
    logger: {
      info: (object: object, message: string) =>
        lines.push({ level: "info", object, message }),
      warn: (object: object, message: string) =>
        lines.push({ level: "warn", object, message }),
      error: (object: object, message: string) =>
        lines.push({ level: "error", object, message }),
    },
  };
}

const signal = () => new AbortController().signal;

describe("periods and hours (decision 3)", () => {
  it("keys a daily task by UTC day and the purge of GoTrue by UTC hour, as 0117", () => {
    expect(periodKeyOf("brevo_reconciliation", AT_0259)).toBe("2026-10-13");
    expect(periodKeyOf("brevo_inbound_purge", AT_0259)).toBe("2026-10-13");
    expect(periodKeyOf("auth_orphan_purge", AT_0259)).toBe("2026-10-13T02");
    // J8 commit 8: an export past its deadline is emptied within the hour (runbook §4)
    expect(periodKeyOf("data_export_purge", AT_0259)).toBe("2026-10-13T02");
    expect(periodKeyOf("storage_purge", AT_0259)).toBe("2026-10-13T02");
    // L2E commit 07: a code past its date expires its request within the hour (0223)
    expect(periodKeyOf("verification_expiry", AT_0259)).toBe("2026-10-13T02");
  });

  it("starts the reconciliation at 03:00 UTC, the other tasks at any hour", () => {
    expect(isDue("brevo_reconciliation", AT_0259, 3)).toBe(false);
    expect(isDue("brevo_reconciliation", AT_0300, 3)).toBe(true);
    expect(isDue("auth_orphan_purge", AT_0259, 3)).toBe(true);
    expect(isDue("brevo_inbound_purge", AT_0259, 3)).toBe(true);
  });

  it("starts the audit chain check at 02:00 UTC and the publication of its head at 02:30 (0441)", () => {
    const at = (time: string) => Date.parse(`2026-10-13T${time}.000Z`);
    expect(isDue("audit_chain_check", at("01:59:59"), 3)).toBe(false);
    expect(isDue("audit_chain_check", at("02:00:00"), 3)).toBe(true);
    expect(isDue("audit_head_publication", at("02:29:59"), 3)).toBe(false);
    expect(isDue("audit_head_publication", at("02:30:00"), 3)).toBe(true);
    expect(periodKeyOf("audit_chain_check", AT_0259)).toBe("2026-10-13");
    expect(periodKeyOf("audit_head_publication", AT_0259)).toBe("2026-10-13");
  });
});

describe("the scheduler", () => {
  it("claims nothing for a task without its key in this process, nor the reconciliation before 03:00", async () => {
    const { store, claims } = memoryStore();
    const scheduler = createPeriodicScheduler({
      store,
      runners: { brevo_reconciliation: async () => {} },
      logger: silentLogger().logger,
      now: () => AT_0259,
    });
    await scheduler.tick(signal());
    expect(claims).toEqual([]);
  });

  it("runs each due task once per period, and closes it with its counts", async () => {
    let now = AT_0300;
    const { store, claims, finishes } = memoryStore();
    const scheduler = createPeriodicScheduler({
      store,
      runners: {
        brevo_reconciliation: async (_run, counts) => {
          counts.gap = 2;
        },
        auth_orphan_purge: async (_run, counts) => {
          counts.deleted = 1;
        },
      },
      logger: silentLogger().logger,
      now: () => now,
    });
    await scheduler.tick(signal());
    await scheduler.tick(signal());
    now += 3_600_000;
    await scheduler.tick(signal());
    expect(claims).toEqual([
      { task: "brevo_reconciliation", periodKey: "2026-10-13" },
      { task: "auth_orphan_purge", periodKey: "2026-10-13T03" },
      { task: "auth_orphan_purge", periodKey: "2026-10-13T04" },
    ]);
    expect(finishes.map((finish) => [finish.outcome, finish.counts])).toEqual([
      ["succeeded", { gap: 2 }],
      ["succeeded", { deleted: 1 }],
      ["succeeded", { deleted: 1 }],
    ]);
  });

  it("looks again at a period claimed elsewhere after the back-off only", async () => {
    let now = AT_0300;
    const { store, claims } = memoryStore({ claimedElsewhere: true });
    const scheduler = createPeriodicScheduler({
      store,
      runners: { brevo_inbound_purge: async () => {} },
      logger: silentLogger().logger,
      now: () => now,
    });
    await scheduler.tick(signal());
    now += CLAIMED_ELSEWHERE_BACKOFF_MS - 1;
    await scheduler.tick(signal());
    now += 1;
    await scheduler.tick(signal());
    expect(claims).toHaveLength(2);
  });

  it("closes a failed run failed, with the counts reached and a closed code only", async () => {
    const { store, finishes } = memoryStore();
    const { logger, lines } = silentLogger();
    const scheduler = createPeriodicScheduler({
      store,
      runners: {
        auth_orphan_purge: async (_run, counts) => {
          counts.deleted = 3;
          throw new PeriodicTaskError("gotrue.unavailable");
        },
        brevo_inbound_purge: async () => {
          throw new Error("a message that may quote someone@example.test");
        },
      },
      logger,
      now: () => AT_0300,
    });
    await scheduler.tick(signal());
    expect(finishes.map((finish) => [finish.outcome, finish.counts])).toEqual([
      ["failed", { deleted: 3 }],
      ["failed", {}],
    ]);
    const failures = lines.filter(
      (line) => line.message === "maintenance.periodic.failed",
    );
    expect(
      failures.map((line) => (line.object as { errorCode: string }).errorCode),
    ).toEqual(["gotrue.unavailable", "internal"]);
    expect(JSON.stringify(lines)).not.toContain("example.test");
  });

  it("counts a stop by the breaker on its run, the trace AL60 reads (J7S-2, 15 RG165)", async () => {
    const { store, finishes } = memoryStore();
    const { logger } = silentLogger();
    const scheduler = createPeriodicScheduler({
      store,
      runners: {
        auth_orphan_purge: async (_run, counts) => {
          counts.realign_checked = 0;
          throw new PeriodicTaskError("breaker.orphan_ratio");
        },
      },
      logger,
      now: () => AT_0300,
    });
    await scheduler.tick(signal());
    expect(finishes.map((finish) => [finish.outcome, finish.counts])).toEqual([
      ["failed", { realign_checked: 0, breaker_orphan_ratio: 1 }],
    ]);
  });

  it("leaves a run interrupted by a stop open, for a take-back after an hour", async () => {
    const { store, finishes } = memoryStore();
    const { logger, lines } = silentLogger();
    const scheduler = createPeriodicScheduler({
      store,
      runners: {
        auth_orphan_purge: async () => {
          throw new PeriodicRunInterrupted();
        },
      },
      logger,
      now: () => AT_0300,
    });
    await scheduler.tick(signal());
    expect(finishes).toEqual([]);
    expect(lines.map((line) => line.message)).toEqual([
      "maintenance.periodic.interrupted",
    ]);
  });

  it("never throws: a database failure of the claim is logged, the next tick tries again", async () => {
    const { store, claims } = memoryStore();
    let failing = true;
    const { logger, lines } = silentLogger();
    const scheduler = createPeriodicScheduler({
      store: {
        ...store,
        async claim(task, periodKey) {
          if (failing) {
            throw new Error("connection refused");
          }
          return store.claim(task, periodKey);
        },
      },
      runners: { brevo_inbound_purge: async () => {} },
      logger,
      now: () => AT_0300,
    });
    await scheduler.tick(signal());
    failing = false;
    await scheduler.tick(signal());
    expect(lines[0]?.message).toBe("maintenance.periodic.tick_failed");
    expect(claims).toHaveLength(1);
  });
});

describe("04 §9: the age of a GoTrue user", () => {
  const now = AT_0300;
  const hours = (count: number) => now - count * 3_600_000;

  it.each([
    [
      "created 23 hours ago",
      { createdAt: hours(23), updatedAt: hours(23), lastSignInAt: null },
      false,
    ],
    [
      "created 25 hours ago",
      { createdAt: hours(25), updatedAt: hours(25), lastSignInAt: null },
      true,
    ],
    [
      "exactly 24 hours old",
      {
        createdAt: now - AUTH_ORPHAN_AGE_MS,
        updatedAt: null,
        lastSignInAt: null,
      },
      false,
    ],
    [
      "old, updated 2 hours ago",
      { createdAt: hours(72), updatedAt: hours(2), lastSignInAt: null },
      false,
    ],
    [
      "old, signed in 3 hours ago",
      { createdAt: hours(72), updatedAt: hours(30), lastSignInAt: hours(3) },
      false,
    ],
    [
      "old, signed in 30 hours ago",
      { createdAt: hours(72), updatedAt: hours(30), lastSignInAt: hours(30) },
      true,
    ],
  ] as const)("%s: purgeable %s", (_label, user, expected) => {
    expect(isPurgeableAge({ userId: "u", ...user }, now)).toBe(expected);
  });
});

describe("J7S-2: the breaker of the GoTrue purge", () => {
  it("stops the run on the refusal of ops.filter_auth_orphans (55000), before any delete", async () => {
    const { store } = memoryStore();
    const deletes: string[] = [];
    const refusal = Object.assign(new Error("accounts read empty"), {
      code: "55000",
    });
    const purge = createAuthOrphanPurge({
      directory: {
        listUsers: async () => ({
          ok: true,
          value: {
            users: [
              {
                userId: "6f1c2a8e-2b8f-4c1e-9d7a-0c4b8e2f1a3d",
                createdAt: AT_0300 - 72 * 3_600_000,
                updatedAt: null,
                lastSignInAt: null,
              },
            ],
            nextPage: null,
          },
        }),
        readUser: async () => {
          throw new Error("not reached");
        },
        deleteUser: async (userId) => {
          deletes.push(userId);
          return { ok: true, value: null };
        },
        readUserAddress: async () => {
          throw new Error("not reached");
        },
        moveUserAddress: async () => {
          throw new Error("not reached");
        },
        userOfAddress: async () => {
          throw new Error("not reached");
        },
      },
      store: {
        ...store,
        filterAuthOrphans: async () => {
          throw refusal;
        },
      },
      now: () => AT_0300,
    });

    const failure = await purge(
      { runId: "run-1", attempt: 1 },
      {},
      signal(),
    ).catch((error: unknown) => error);

    expect(failure).toBeInstanceOf(PeriodicTaskError);
    expect((failure as PeriodicTaskError).code).toBe("breaker.filter_refused");
    expect(deletes).toEqual([]);
  });
});

describe("the reconciliation (05 RG91, CA53)", () => {
  it("writes the blacklisted contacts and the complaints of the last 48 hours, to the second", async () => {
    const now = Date.parse("2026-10-13T12:00:00.000Z");
    const { store, findings } = memoryStore();
    const days: string[] = [];
    const counts: PeriodicCounts = {};
    const runner = createBrevoReconciliation({
      reads: {
        async contactsModifiedSince(since) {
          expect(since.toISOString()).toBe("2026-10-11T12:00:00.000Z");
          return [
            {
              email: "lost@example.test",
              emailBlacklisted: true,
              modifiedAt: Date.parse("2026-10-12T10:05:00.789Z"),
              influxAccountId: "0B6F7D1E-2C3A-4E5F-8A9B-1C2D3E4F5A6B",
            },
            {
              email: "kept@example.test",
              emailBlacklisted: false,
              modifiedAt: Date.parse("2026-10-13T10:00:00.000Z"),
              influxAccountId: "0b6f7d1e-2c3a-4e5f-8a9b-1c2d3e4f5a6c",
            },
            {
              email: "foreign@example.test",
              emailBlacklisted: true,
              modifiedAt: Date.parse("2026-10-13T09:00:00.000Z"),
              influxAccountId: "not-an-id",
            },
          ];
        },
        async smtpSpamEvents(startDay, endDay) {
          days.push(startDay, endDay);
          return [
            {
              email: "complaint@example.test",
              occurredAt: Date.parse("2026-10-13T08:00:00.400Z"),
              messageId: "<m1@smtp-relay.mailin.fr>",
            },
            {
              email: "older@example.test",
              occurredAt: Date.parse("2026-10-11T08:00:00.000Z"),
              messageId: "<m0@smtp-relay.mailin.fr>",
            },
          ];
        },
      },
      store,
      now: () => now,
    });
    await runner({ runId: "r", attempt: 1 }, counts, signal());
    expect(days).toEqual(["2026-10-11", "2026-10-13"]);
    expect(findings).toEqual([
      {
        event: "unsubscribed",
        occurredAt: "2026-10-12T10:05:00.000Z",
        messageId: null,
        email: "lost@example.test",
        accountRef: "0b6f7d1e-2c3a-4e5f-8a9b-1c2d3e4f5a6b",
      },
      {
        event: "unsubscribed",
        occurredAt: "2026-10-13T09:00:00.000Z",
        messageId: null,
        email: "foreign@example.test",
        accountRef: null,
      },
      {
        event: "spam",
        occurredAt: "2026-10-13T08:00:00.000Z",
        messageId: "<m1@smtp-relay.mailin.fr>",
        email: "complaint@example.test",
        accountRef: null,
      },
    ]);
    expect(counts).toEqual({
      contacts_listed: 3,
      unsubscribed_found: 2,
      spam_found: 1,
      gap: 3,
      refused: 0,
    });
  });
});

describe("16 §M1 operations 9 and 10: the reads, against a fake fetch", () => {
  type Call = { url: string; headers: Record<string, string> };

  function fakeFetch(answers: (url: URL) => { status: number; body: unknown }) {
    const calls: Call[] = [];
    const doFetch: typeof fetch = async (input, init) => {
      const url = new URL(String(input));
      calls.push({
        url: String(input),
        headers: init?.headers as Record<string, string>,
      });
      const answer = answers(url);
      return new Response(JSON.stringify(answer.body), {
        status: answer.status,
      });
    };
    return { calls, doFetch };
  }

  const SETTINGS = {
    apiKey: "local-double-key",
    baseUrl: "https://api.brevo.test/v3",
  };

  it("pages the contacts while a page is full, with the key and the instant of the reference", async () => {
    const contact = (index: number) => ({
      id: index,
      email: `c${index}@example.test`,
      emailBlacklisted: index === 0,
      modifiedAt: "2026-10-12T10:05:00.000+02:00",
      attributes: { INFLUX_ACCOUNT_ID: "x" },
    });
    const { calls, doFetch } = fakeFetch((url) => {
      const offset = Number(url.searchParams.get("offset"));
      const size = offset === 0 ? CONTACTS_PAGE_SIZE : 2;
      return {
        status: 200,
        body: {
          contacts: Array.from({ length: size }, (_, index) =>
            contact(offset + index),
          ),
          count: CONTACTS_PAGE_SIZE + 2,
        },
      };
    });
    const reads = createBrevoReads(SETTINGS, { fetch: doFetch });
    const listed = await reads.contactsModifiedSince(
      new Date("2026-10-11T03:00:00.000Z"),
    );
    expect(listed).toHaveLength(CONTACTS_PAGE_SIZE + 2);
    expect(listed[0]).toEqual({
      email: "c0@example.test",
      emailBlacklisted: true,
      modifiedAt: Date.parse("2026-10-12T08:05:00.000Z"),
      influxAccountId: "x",
    });
    expect(calls.map((call) => call.url)).toEqual([
      "https://api.brevo.test/v3/contacts?limit=1000&offset=0&modifiedSince=2026-10-11T03%3A00%3A00.000Z&sort=asc",
      "https://api.brevo.test/v3/contacts?limit=1000&offset=1000&modifiedSince=2026-10-11T03%3A00%3A00.000Z&sort=asc",
    ]);
    expect(calls[0]?.headers["api-key"]).toBe("local-double-key");
  });

  it("reads the complaints of a range of days; `events` absent is none", async () => {
    const { calls, doFetch } = fakeFetch(() => ({ status: 200, body: {} }));
    const reads = createBrevoReads(SETTINGS, { fetch: doFetch });
    expect(await reads.smtpSpamEvents("2026-10-11", "2026-10-13")).toEqual([]);
    expect(calls.map((call) => call.url)).toEqual([
      "https://api.brevo.test/v3/smtp/statistics/events?event=spam&startDate=2026-10-11&endDate=2026-10-13&limit=1000&offset=0&sort=asc",
    ]);
  });

  it.each([
    [401, "brevo.unauthorized"],
    [429, "brevo.rate_limited"],
    [503, "brevo.unavailable"],
    [400, "brevo.rejected"],
  ])("stops on a %s with the closed code %s", async (status, code) => {
    const { doFetch } = fakeFetch(() => ({
      status,
      body: { code: "x", message: "a@example.test" },
    }));
    const reads = createBrevoReads(SETTINGS, { fetch: doFetch });
    await expect(
      reads.smtpSpamEvents("2026-10-11", "2026-10-13"),
    ).rejects.toMatchObject({
      code,
      message: code,
    });
  });

  it("refuses a malformed contact, and stops after the last page allowed", async () => {
    const malformed = fakeFetch(() => ({
      status: 200,
      body: { contacts: [{ email: "a@example.test" }] },
    }));
    await expect(
      createBrevoReads(SETTINGS, {
        fetch: malformed.doFetch,
      }).contactsModifiedSince(new Date()),
    ).rejects.toBeInstanceOf(BrevoReadError);
    const endless = fakeFetch(() => ({
      status: 200,
      body: {
        contacts: Array.from({ length: CONTACTS_PAGE_SIZE }, () => ({
          email: "a@example.test",
          emailBlacklisted: false,
          modifiedAt: "2026-10-12T10:05:00.000Z",
        })),
      },
    }));
    await expect(
      createBrevoReads(SETTINGS, {
        fetch: endless.doFetch,
      }).contactsModifiedSince(new Date()),
    ).rejects.toMatchObject({ code: "brevo.too_many_pages" });
    expect(endless.calls).toHaveLength(MAX_PAGES);
  });

  it("reports a transport failure as unreachable, without the URL", async () => {
    const reads = createBrevoReads(SETTINGS, {
      fetch: async () => {
        throw new TypeError("fetch failed https://api.brevo.test/v3/contacts");
      },
    });
    await expect(reads.contactsModifiedSince(new Date())).rejects.toMatchObject(
      {
        message: "brevo.unreachable",
      },
    );
  });
});

describe("data_export_purge (runbook demandes-rgpd §4, J8 commit 8)", () => {
  it("empties the exports past their deadline by batches, until a batch is not full", async () => {
    const { store } = memoryStore();
    const batches = [EXPORT_PURGE_BATCH, EXPORT_PURGE_BATCH, 3];
    const limits: number[] = [];
    store.purgeDataExports = async (_run, limit) => {
      limits.push(limit);
      return batches.shift() ?? 0;
    };
    const counts: PeriodicCounts = {};
    await createDataExportPurge(store)(
      { runId: "run-1", attempt: 1 },
      counts,
      new AbortController().signal,
    );
    expect(counts).toEqual({ purged: 2 * EXPORT_PURGE_BATCH + 3 });
    expect(limits).toEqual([
      EXPORT_PURGE_BATCH,
      EXPORT_PURGE_BATCH,
      EXPORT_PURGE_BATCH,
    ]);
  });

  it("runs the retention of ops by steps until no more, adding up their counts (0147)", async () => {
    const { store } = memoryStore();
    const steps: PeriodicCounts[] = [
      { request_minutes_rolled_up: 4000, more: 1 },
      { request_minutes_rolled_up: 120, occurrences_purged: 7, more: 0 },
    ];
    let calls = 0;
    store.opsRetentionStep = async () => steps[calls++] ?? { more: 0 };
    const counts: PeriodicCounts = {};
    await createOpsRetention(store)(
      { runId: "run-1", attempt: 1 },
      counts,
      signal(),
    );
    expect(calls).toBe(2);
    expect(counts).toEqual({
      request_minutes_rolled_up: 4120,
      occurrences_purged: 7,
    });
  });

  it("bounds the steps of the retention of ops per run", async () => {
    const { store } = memoryStore();
    let calls = 0;
    store.opsRetentionStep = async () => {
      calls += 1;
      return { more: 1 };
    };
    await createOpsRetention(store)(
      { runId: "run-1", attempt: 1 },
      {},
      signal(),
    );
    expect(calls).toBe(OPS_RETENTION_MAX_STEPS);
  });

  it("stops between two batches once a stop is requested", async () => {
    const { store } = memoryStore();
    const stop = new AbortController();
    store.purgeDataExports = async () => {
      stop.abort();
      return EXPORT_PURGE_BATCH;
    };
    await expect(
      createDataExportPurge(store)(
        { runId: "run-1", attempt: 1 },
        {},
        stop.signal,
      ),
    ).rejects.toBeInstanceOf(PeriodicRunInterrupted);
  });
});

describe("storage_purge (0205; jalons/l2b/stockage.md §7)", () => {
  const KEY = (n: number) =>
    `00000000-0000-4000-8000-000000000001/00000000-0000-4000-8000-${String(n).padStart(12, "0")}.webp`;

  /** Objects in memory: the keys removed, and the keys whose removal fails. */
  function memoryObjects(failing: ReadonlySet<string> = new Set()) {
    const removed: string[] = [];
    const objects: ObjectStore = {
      async write() {
        return { ok: true, value: null };
      },
      async read() {
        return { ok: true, value: null };
      },
      async remove(_bucket, key) {
        if (failing.has(key)) {
          return {
            ok: false,
            reason: "unavailable",
            status: 503,
            errorCode: null,
          };
        }
        removed.push(key);
        return { ok: true, value: null };
      },
    };
    return { objects, removed };
  }

  it("removes each object, then forgets the rows removed and purges the usage", async () => {
    const { store } = memoryStore();
    const completed: string[][] = [];
    store.claimStoragePurges = async () => [
      { objectId: "l1", bucket: "brand-logo", objectKey: KEY(1) },
      { objectId: "l2", bucket: "brand-logo", objectKey: KEY(2) },
    ];
    store.completeStoragePurges = async (_run, ids) => {
      completed.push([...ids]);
      return ids.length;
    };
    store.purgeStorageUsage = async () => 4;
    const { objects, removed } = memoryObjects();
    const counts: PeriodicCounts = {};
    await createStoragePurge({ store, objects })(
      { runId: "run-1", attempt: 1 },
      counts,
      signal(),
    );
    expect(removed).toEqual([KEY(1), KEY(2)]);
    expect(completed).toEqual([["l1", "l2"]]);
    expect(counts).toEqual({
      claimed: 2,
      removed: 2,
      remove_failed: 0,
      purged: 2,
      usage_purged: 4,
    });
  });

  it("keeps the row of a failed removal and closes the run failed (retried the next hour)", async () => {
    const { store } = memoryStore();
    const completed: string[][] = [];
    store.claimStoragePurges = async () => [
      { objectId: "l1", bucket: "brand-logo", objectKey: KEY(1) },
      { objectId: "l2", bucket: "brand-logo", objectKey: KEY(2) },
    ];
    store.completeStoragePurges = async (_run, ids) => {
      completed.push([...ids]);
      return ids.length;
    };
    const { objects } = memoryObjects(new Set([KEY(1)]));
    const counts: PeriodicCounts = {};
    await expect(
      createStoragePurge({ store, objects })(
        { runId: "run-1", attempt: 1 },
        counts,
        signal(),
      ),
    ).rejects.toMatchObject({ code: "storage.remove_failed" });
    expect(completed).toEqual([["l2"]]);
    expect(counts).toMatchObject({
      claimed: 2,
      removed: 1,
      remove_failed: 1,
      purged: 1,
    });
  });

  it("takes batch after batch while they are full, within its bound per run", async () => {
    const { store } = memoryStore();
    let calls = 0;
    store.claimStoragePurges = async (_run, limit) => {
      calls += 1;
      return Array.from({ length: limit }, (_, index) => ({
        objectId: `l${calls}-${index}`,
        bucket: "brand-logo" as const,
        objectKey: KEY(calls * 1000 + index),
      }));
    };
    const { objects } = memoryObjects();
    const counts: PeriodicCounts = {};
    await createStoragePurge({ store, objects })(
      { runId: "run-1", attempt: 1 },
      counts,
      signal(),
    );
    expect(calls).toBe(STORAGE_PURGE_MAX_BATCHES);
    expect(counts.purged).toBe(STORAGE_PURGE_MAX_BATCHES * STORAGE_PURGE_BATCH);
  });

  it("forgets the objects already removed when a stop interrupts a batch", async () => {
    const { store } = memoryStore();
    const stop = new AbortController();
    const completed: string[][] = [];
    store.claimStoragePurges = async () => [
      { objectId: "l1", bucket: "brand-logo", objectKey: KEY(1) },
      { objectId: "l2", bucket: "brand-logo", objectKey: KEY(2) },
    ];
    store.completeStoragePurges = async (_run, ids) => {
      completed.push([...ids]);
      return ids.length;
    };
    const objects: ObjectStore = {
      ...memoryObjects().objects,
      async remove() {
        stop.abort();
        return { ok: true, value: null };
      },
    };
    await expect(
      createStoragePurge({ store, objects })(
        { runId: "run-1", attempt: 1 },
        {},
        stop.signal,
      ),
    ).rejects.toBeInstanceOf(PeriodicRunInterrupted);
    expect(completed).toEqual([["l1"]]);
  });
});

describe("verification_expiry (0223; 08 edge case 1)", () => {
  it("calls again while a batch is full, within its bound per run, and adds up the expired", async () => {
    const { store } = memoryStore();
    const answers = [VERIFICATION_EXPIRY_BATCH, 3];
    let calls = 0;
    store.expireVerificationRequests = async () => answers[calls++] ?? 0;
    const counts: PeriodicCounts = {};
    await createVerificationExpiry(store)(
      { runId: "run-1", attempt: 1 },
      counts,
      signal(),
    );
    expect(calls).toBe(2);
    expect(counts).toEqual({ expired: VERIFICATION_EXPIRY_BATCH + 3 });

    calls = 0;
    store.expireVerificationRequests = async () => {
      calls += 1;
      return VERIFICATION_EXPIRY_BATCH;
    };
    const bounded: PeriodicCounts = {};
    await createVerificationExpiry(store)(
      { runId: "run-2", attempt: 1 },
      bounded,
      signal(),
    );
    expect(calls).toBe(VERIFICATION_EXPIRY_MAX_BATCHES);
  });
});

describe("badge_lifecycle (0230; 08 RG69 to RG71, RG100; L2F commit 12)", () => {
  it("is in the list of the tasks of the backoffice's health screen, which reads the same enum (0230)", () => {
    expect([...PERIODIC_TASKS].sort()).toEqual([...OPS_PERIODIC_TASKS].sort());
  });

  it("is a daily task, keyed by UTC day: one run a day whatever the clock of the instance", () => {
    expect(periodKeyOf("badge_lifecycle", AT_0259)).toBe("2026-10-13");
    expect(periodKeyOf("badge_lifecycle", AT_0300)).toBe("2026-10-13");
    expect(isDue("badge_lifecycle", AT_0259, 3)).toBe(true);
  });

  it("runs the cycle, then the purge, each by full batches, and adds up what moved and what was erased", async () => {
    const { store } = memoryStore();
    const order: string[] = [];
    const cycle = [BADGE_LIFECYCLE_BATCH, 7];
    const purge = [BADGE_LIFECYCLE_BATCH, BADGE_LIFECYCLE_BATCH, 2];
    store.runBadgeLifecycle = async () => {
      order.push("cycle");
      return cycle.shift() ?? 0;
    };
    store.purgeVerificationFindings = async () => {
      order.push("purge");
      return purge.shift() ?? 0;
    };
    const counts: PeriodicCounts = {};
    await createBadgeLifecycle(store)(
      { runId: "run-1", attempt: 1 },
      counts,
      signal(),
    );
    expect(order).toEqual(["cycle", "cycle", "purge", "purge", "purge"]);
    expect(counts).toEqual({
      moved: BADGE_LIFECYCLE_BATCH + 7,
      purged: BADGE_LIFECYCLE_BATCH * 2 + 2,
    });
  });

  it("is bounded per run, and stops between two steps when asked, leaving the run open", async () => {
    const { store } = memoryStore();
    let calls = 0;
    store.runBadgeLifecycle = async () => {
      calls += 1;
      return BADGE_LIFECYCLE_BATCH;
    };
    await createBadgeLifecycle(store)(
      { runId: "run-2", attempt: 1 },
      {},
      signal(),
    );
    expect(calls).toBe(BADGE_LIFECYCLE_MAX_BATCHES);

    const stop = new AbortController();
    let cycles = 0;
    store.runBadgeLifecycle = async () => {
      cycles += 1;
      stop.abort();
      return BADGE_LIFECYCLE_BATCH;
    };
    await expect(
      createBadgeLifecycle(store)(
        { runId: "run-3", attempt: 1 },
        {},
        stop.signal,
      ),
    ).rejects.toBeInstanceOf(PeriodicRunInterrupted);
    expect(cycles).toBe(1);
  });
});

describe("L3C-T6: campaign_closure (0309; 09 RG9; L3C commit 06)", () => {
  it("is a daily task keyed by UTC day: one run a day whatever the clock of the instance", () => {
    expect(periodKeyOf("campaign_closure", AT_0259)).toBe("2026-10-13");
    expect(periodKeyOf("campaign_closure", AT_0300)).toBe("2026-10-13");
    expect(isDue("campaign_closure", AT_0259, 3)).toBe(true);
  });

  it("is claimed once per period once its runner is there, and a process without it never claims it", async () => {
    const { store, claims, finishes } = memoryStore();
    const closed: PeriodicRun[] = [];
    store.closeEndedCampaigns = async (run) => {
      closed.push(run);
      return 3;
    };
    const scheduler = createPeriodicScheduler({
      store,
      runners: { campaign_closure: createCampaignClosure(store) },
      logger: silentLogger().logger,
      now: () => AT_0259,
    });
    await scheduler.tick(signal());
    await scheduler.tick(signal());
    expect(claims).toEqual([
      { task: "campaign_closure", periodKey: "2026-10-13" },
    ]);
    expect(closed).toEqual([{ runId: "run-1", attempt: 1 }]);
    expect(finishes.map((finish) => [finish.outcome, finish.counts])).toEqual([
      ["succeeded", { closed: 3 }],
    ]);

    const without = memoryStore();
    await createPeriodicScheduler({
      store: without.store,
      runners: { badge_lifecycle: async () => {} },
      logger: silentLogger().logger,
      now: () => AT_0259,
    }).tick(signal());
    expect(without.claims.map((claim) => claim.task)).not.toContain(
      "campaign_closure",
    );
  });

  it("closes by full batches of 500 and stops at the first short one, adding up the count", async () => {
    const { store } = memoryStore();
    const answers = [CAMPAIGN_CLOSURE_BATCH, CAMPAIGN_CLOSURE_BATCH, 7];
    let calls = 0;
    store.closeEndedCampaigns = async () => {
      calls += 1;
      return answers.shift() ?? 0;
    };
    const counts: PeriodicCounts = {};
    await createCampaignClosure(store)(
      { runId: "run-1", attempt: 1 },
      counts,
      signal(),
    );
    expect(CAMPAIGN_CLOSURE_BATCH).toBe(500);
    expect(calls).toBe(3);
    expect(counts).toEqual({ closed: CAMPAIGN_CLOSURE_BATCH * 2 + 7 });
  });

  it("is bounded per run, and stops between two batches when asked, leaving the run open", async () => {
    const { store } = memoryStore();
    let calls = 0;
    store.closeEndedCampaigns = async () => {
      calls += 1;
      return CAMPAIGN_CLOSURE_BATCH;
    };
    await createCampaignClosure(store)(
      { runId: "run-2", attempt: 1 },
      {},
      signal(),
    );
    expect(calls).toBe(CAMPAIGN_CLOSURE_MAX_BATCHES);

    const stop = new AbortController();
    let batches = 0;
    store.closeEndedCampaigns = async () => {
      batches += 1;
      stop.abort();
      return CAMPAIGN_CLOSURE_BATCH;
    };
    await expect(
      createCampaignClosure(store)(
        { runId: "run-3", attempt: 1 },
        {},
        stop.signal,
      ),
    ).rejects.toBeInstanceOf(PeriodicRunInterrupted);
    expect(batches).toBe(1);
  });

  it("a failure of the database closes the run failed with the counts reached, and the next period runs again", async () => {
    let now = AT_0300;
    const { store, finishes } = memoryStore();
    const answers = [CAMPAIGN_CLOSURE_BATCH];
    store.closeEndedCampaigns = async () => {
      const next = answers.shift();
      if (next === undefined) {
        throw new Error("boom");
      }
      return next;
    };
    const { logger, lines } = silentLogger();
    const scheduler = createPeriodicScheduler({
      store,
      runners: { campaign_closure: createCampaignClosure(store) },
      logger,
      now: () => now,
    });
    await scheduler.tick(signal());
    expect(finishes.map((finish) => [finish.outcome, finish.counts])).toEqual([
      ["failed", { closed: CAMPAIGN_CLOSURE_BATCH }],
    ]);
    expect(
      lines.some((line) => line.message === "maintenance.periodic.failed"),
    ).toBe(true);
    now += 24 * 3_600_000;
    answers.push(2);
    await scheduler.tick(signal());
    expect(finishes.at(-1)).toMatchObject({
      outcome: "succeeded",
      counts: { closed: 2 },
    });
  });
});

describe("L3G-T7: supply_counters (0331; 10 RG2, CA60, D38; L3G commit 07)", () => {
  it("is a daily task keyed by UTC day, due from 00:00 UTC, and in the list of the health screen", () => {
    expect(periodKeyOf("supply_counters", AT_0259)).toBe("2026-10-13");
    expect(periodKeyOf("supply_counters", AT_0300)).toBe("2026-10-13");
    expect(
      isDue("supply_counters", Date.parse("2026-10-13T00:00:00.000Z"), 3),
    ).toBe(true);
    expect(OPS_PERIODIC_TASKS).toContain("supply_counters");
  });

  it("is claimed once per period, computes the day in one call and counts the rows written", async () => {
    const { store, claims, finishes } = memoryStore();
    const computed: PeriodicRun[] = [];
    store.computeSupplyCounters = async (run) => {
      computed.push(run);
      return 14;
    };
    const scheduler = createPeriodicScheduler({
      store,
      runners: { supply_counters: createSupplyCounters(store) },
      logger: silentLogger().logger,
      now: () => AT_0259,
    });
    await scheduler.tick(signal());
    await scheduler.tick(signal());
    expect(claims).toEqual([
      { task: "supply_counters", periodKey: "2026-10-13" },
    ]);
    expect(computed).toEqual([{ runId: "run-1", attempt: 1 }]);
    expect(finishes.map((finish) => [finish.outcome, finish.counts])).toEqual([
      ["succeeded", { rows: 14 }],
    ]);
  });

  it("a failure of the database closes the run failed (the day before stays in base), and the next day runs again", async () => {
    let now = AT_0300;
    const { store, finishes } = memoryStore();
    let fail = true;
    store.computeSupplyCounters = async () => {
      if (fail) {
        throw new Error("boom");
      }
      return 3;
    };
    const { logger, lines } = silentLogger();
    const scheduler = createPeriodicScheduler({
      store,
      runners: { supply_counters: createSupplyCounters(store) },
      logger,
      now: () => now,
    });
    await scheduler.tick(signal());
    expect(finishes.map((finish) => [finish.outcome, finish.counts])).toEqual([
      ["failed", {}],
    ]);
    expect(
      lines.some((line) => line.message === "maintenance.periodic.failed"),
    ).toBe(true);
    now += 24 * 3_600_000;
    fail = false;
    await scheduler.tick(signal());
    expect(finishes.at(-1)).toMatchObject({
      outcome: "succeeded",
      counts: { rows: 3 },
    });
  });

  it("stops before computing when asked, leaving the run open for another instance", async () => {
    const { store } = memoryStore();
    let calls = 0;
    store.computeSupplyCounters = async () => {
      calls += 1;
      return 1;
    };
    const stop = new AbortController();
    stop.abort();
    await expect(
      createSupplyCounters(store)(
        { runId: "run-1", attempt: 1 },
        {},
        stop.signal,
      ),
    ).rejects.toBeInstanceOf(PeriodicRunInterrupted);
    expect(calls).toBe(0);
  });
});

describe("L4B-T3: application_draft_purge (0418; l4b/modele.md §3; L4B line 01)", () => {
  it("is a daily task keyed by UTC day and in the list of the health screen", () => {
    expect(periodKeyOf("application_draft_purge", AT_0259)).toBe("2026-10-13");
    expect(periodKeyOf("application_draft_purge", AT_0300)).toBe("2026-10-13");
    expect(OPS_PERIODIC_TASKS).toContain("application_draft_purge");
    expect(APPLICATION_DRAFT_PURGE_BATCH).toBe(1000);
  });

  it("calls again while a batch is full, counts the drafts purged, and stops at its bound", async () => {
    const { store, finishes } = memoryStore();
    const answers = [APPLICATION_DRAFT_PURGE_BATCH, 4];
    store.purgeApplicationDrafts = async () => answers.shift() ?? 0;
    const scheduler = createPeriodicScheduler({
      store,
      runners: { application_draft_purge: createApplicationDraftPurge(store) },
      logger: silentLogger().logger,
      now: () => AT_0259,
    });
    await scheduler.tick(signal());
    expect(finishes.map((finish) => [finish.outcome, finish.counts])).toEqual([
      ["succeeded", { purged: APPLICATION_DRAFT_PURGE_BATCH + 4 }],
    ]);
    let calls = 0;
    store.purgeApplicationDrafts = async () => {
      calls += 1;
      return APPLICATION_DRAFT_PURGE_BATCH;
    };
    await createApplicationDraftPurge(store)(
      { runId: "run-2", attempt: 1 },
      {},
      signal(),
    );
    expect(calls).toBe(APPLICATION_DRAFT_PURGE_MAX_BATCHES);
  });
});

describe("L4D-W2: introduction_acceptance_deadlines (0428; l4d/modele.md §4; L4D line 05)", () => {
  const TASK = "introduction_acceptance_deadlines";
  const AT_HOUR_10 = Date.parse("2026-12-24T10:15:00.000Z");

  it("is an hourly task keyed by UTC hour and in the list of the health screen", () => {
    expect(periodKeyOf(TASK, AT_HOUR_10)).toBe("2026-12-24T10");
    expect(periodKeyOf(TASK, AT_HOUR_10 + 3_600_000)).toBe("2026-12-24T11");
    expect(PERIODIC_TASKS).toContain(TASK);
    expect(OPS_PERIODIC_TASKS).toContain(TASK);
    expect(INTRODUCTION_ACCEPTANCE_BATCH).toBe(200);
  });

  it("reminds, then expires, counting both, and calls again while a batch is full", async () => {
    const { store, finishes } = memoryStore();
    const order: string[] = [];
    const reminders = [INTRODUCTION_ACCEPTANCE_BATCH, 3];
    const expiries = [2];
    store.sendAcceptanceReminders = async () => {
      order.push("remind");
      return reminders.shift() ?? 0;
    };
    store.expireUnansweredIntroductions = async () => {
      order.push("expire");
      return expiries.shift() ?? 0;
    };
    const scheduler = createPeriodicScheduler({
      store,
      runners: { [TASK]: createIntroductionAcceptanceDeadlines(store) },
      logger: silentLogger().logger,
      now: () => AT_HOUR_10,
    });
    await scheduler.tick(signal());
    expect(order).toEqual(["remind", "remind", "expire"]);
    expect(finishes.map((finish) => [finish.outcome, finish.counts])).toEqual([
      [
        "succeeded",
        { reminded: INTRODUCTION_ACCEPTANCE_BATCH + 3, expired: 2 },
      ],
    ]);
  });

  it("is idempotent: a second tick of the hour claims nothing, the next hour finds nothing to do", async () => {
    const { store, claims, finishes } = memoryStore();
    // the doors are the database's: a reminder is unique by its stage key, a closed introduction
    // leaves the candidates; the first pass does the work, the next ones find none
    let pending = 1;
    let reminderCalls = 0;
    let expiryCalls = 0;
    store.sendAcceptanceReminders = async () => {
      reminderCalls += 1;
      const done = pending;
      pending = 0;
      return done;
    };
    store.expireUnansweredIntroductions = async () => {
      expiryCalls += 1;
      return 0;
    };
    let now = AT_HOUR_10;
    const scheduler = createPeriodicScheduler({
      store,
      runners: { [TASK]: createIntroductionAcceptanceDeadlines(store) },
      logger: silentLogger().logger,
      now: () => now,
    });
    await scheduler.tick(signal());
    await scheduler.tick(signal());
    expect(claims).toHaveLength(1);
    expect(reminderCalls).toBe(1);
    expect(expiryCalls).toBe(1);
    now += 3_600_000;
    await scheduler.tick(signal());
    expect(claims).toHaveLength(2);
    expect(finishes.map((finish) => finish.counts)).toEqual([
      { reminded: 1, expired: 0 },
      { reminded: 0, expired: 0 },
    ]);
  });

  it("is bounded: each door is called at most INTRODUCTION_ACCEPTANCE_MAX_BATCHES times per run", async () => {
    const { store } = memoryStore();
    let reminders = 0;
    let expiries = 0;
    store.sendAcceptanceReminders = async () => {
      reminders += 1;
      return INTRODUCTION_ACCEPTANCE_BATCH;
    };
    store.expireUnansweredIntroductions = async () => {
      expiries += 1;
      return INTRODUCTION_ACCEPTANCE_BATCH;
    };
    const counts: PeriodicCounts = {};
    await createIntroductionAcceptanceDeadlines(store)(
      { runId: "run-1", attempt: 1 },
      counts,
      signal(),
    );
    expect(reminders).toBe(INTRODUCTION_ACCEPTANCE_MAX_BATCHES);
    expect(expiries).toBe(INTRODUCTION_ACCEPTANCE_MAX_BATCHES);
    expect(counts).toEqual({
      reminded:
        INTRODUCTION_ACCEPTANCE_BATCH * INTRODUCTION_ACCEPTANCE_MAX_BATCHES,
      expired:
        INTRODUCTION_ACCEPTANCE_BATCH * INTRODUCTION_ACCEPTANCE_MAX_BATCHES,
    });
  });

  it("a failure closes the run failed with the counts reached, journaled by its code, and the next hour runs again", async () => {
    const { store, finishes } = memoryStore();
    let fail = true;
    store.sendAcceptanceReminders = async () => 2;
    store.expireUnansweredIntroductions = async () => {
      if (fail) {
        throw new PeriodicTaskError("deadlines.refused");
      }
      return 1;
    };
    const { logger, lines } = silentLogger();
    let now = AT_HOUR_10;
    const scheduler = createPeriodicScheduler({
      store,
      runners: { [TASK]: createIntroductionAcceptanceDeadlines(store) },
      logger,
      now: () => now,
    });
    await scheduler.tick(signal());
    expect(finishes.at(-1)).toMatchObject({
      outcome: "failed",
      counts: { reminded: 2, expired: 0 },
    });
    expect(
      lines.some((line) => line.message === "maintenance.periodic.failed"),
    ).toBe(true);
    now += 3_600_000;
    fail = false;
    await scheduler.tick(signal());
    expect(finishes.at(-1)).toMatchObject({
      outcome: "succeeded",
      counts: { reminded: 2, expired: 1 },
    });
  });

  it("stops before any call when asked, and between the two doors, leaving the run open", async () => {
    const { store } = memoryStore();
    let calls = 0;
    store.sendAcceptanceReminders = async () => {
      calls += 1;
      return 0;
    };
    store.expireUnansweredIntroductions = async () => {
      calls += 1;
      return 0;
    };
    const stopped = new AbortController();
    stopped.abort();
    await expect(
      createIntroductionAcceptanceDeadlines(store)(
        { runId: "run-1", attempt: 1 },
        {},
        stopped.signal,
      ),
    ).rejects.toBeInstanceOf(PeriodicRunInterrupted);
    expect(calls).toBe(0);
    const later = new AbortController();
    store.sendAcceptanceReminders = async () => {
      calls += 1;
      later.abort();
      return 0;
    };
    await expect(
      createIntroductionAcceptanceDeadlines(store)(
        { runId: "run-2", attempt: 1 },
        {},
        later.signal,
      ),
    ).rejects.toBeInstanceOf(PeriodicRunInterrupted);
    expect(calls).toBe(1);
  });
});

describe("L4F-R2: message_reminders (0434; l4f/modele.md §4; L4F line 04)", () => {
  const TASK = "message_reminders";
  const AT_HOUR_10 = Date.parse("2026-12-24T10:15:00.000Z");

  it("is an hourly task keyed by UTC hour and in the list of the health screen", () => {
    expect(periodKeyOf(TASK, AT_HOUR_10)).toBe("2026-12-24T10");
    expect(PERIODIC_TASKS).toContain(TASK);
    expect(OPS_PERIODIC_TASKS).toContain(TASK);
    expect(MESSAGE_REMINDER_BATCH).toBe(200);
  });

  it("calls the door again while a batch is full and counts what it queued", async () => {
    const { store, finishes } = memoryStore();
    const batches = [MESSAGE_REMINDER_BATCH, 7];
    let calls = 0;
    store.sendMessageReminders = async () => {
      calls += 1;
      return batches.shift() ?? 0;
    };
    const scheduler = createPeriodicScheduler({
      store,
      runners: { [TASK]: createMessageReminders(store) },
      logger: silentLogger().logger,
      now: () => AT_HOUR_10,
    });
    await scheduler.tick(signal());
    expect(calls).toBe(2);
    expect(finishes.map((finish) => [finish.outcome, finish.counts])).toEqual([
      ["succeeded", { reminded: MESSAGE_REMINDER_BATCH + 7 }],
    ]);
  });

  it("is idempotent: a second tick of the hour claims nothing, the next hour finds nothing to do", async () => {
    const { store, claims, finishes } = memoryStore();
    // a reminder is unique by its key in the database: the first pass queues, the next ones find none
    let pending = 3;
    store.sendMessageReminders = async () => {
      const done = pending;
      pending = 0;
      return done;
    };
    let now = AT_HOUR_10;
    const scheduler = createPeriodicScheduler({
      store,
      runners: { [TASK]: createMessageReminders(store) },
      logger: silentLogger().logger,
      now: () => now,
    });
    await scheduler.tick(signal());
    await scheduler.tick(signal());
    expect(claims).toHaveLength(1);
    now += 3_600_000;
    await scheduler.tick(signal());
    expect(finishes.map((finish) => finish.counts)).toEqual([
      { reminded: 3 },
      { reminded: 0 },
    ]);
  });

  it("is bounded and stoppable: at most MESSAGE_REMINDER_MAX_BATCHES calls per run, a stop leaves the run open", async () => {
    const { store } = memoryStore();
    let calls = 0;
    store.sendMessageReminders = async () => {
      calls += 1;
      return MESSAGE_REMINDER_BATCH;
    };
    const counts: PeriodicCounts = {};
    await createMessageReminders(store)(
      { runId: "run-1", attempt: 1 },
      counts,
      signal(),
    );
    expect(calls).toBe(MESSAGE_REMINDER_MAX_BATCHES);
    expect(counts).toEqual({
      reminded: MESSAGE_REMINDER_BATCH * MESSAGE_REMINDER_MAX_BATCHES,
    });
    const stopped = new AbortController();
    stopped.abort();
    calls = 0;
    await expect(
      createMessageReminders(store)(
        { runId: "run-2", attempt: 1 },
        {},
        stopped.signal,
      ),
    ).rejects.toBeInstanceOf(PeriodicRunInterrupted);
    expect(calls).toBe(0);
  });
});

describe("L4G-R2: read_crosscheck and conversation_archive (0438; l4g/modele.md §6; L4G line 06)", () => {
  const AT_NIGHT = Date.parse("2026-12-24T01:30:00.000Z");

  it("are daily tasks keyed by UTC day and in the list of the health screen", () => {
    for (const task of ["read_crosscheck", "conversation_archive"] as const) {
      expect(periodKeyOf(task, AT_NIGHT)).toBe("2026-12-24");
      expect(PERIODIC_TASKS).toContain(task);
      expect(OPS_PERIODIC_TASKS).toContain(task);
    }
    expect(CONVERSATION_ARCHIVE_BATCH).toBe(200);
  });

  it("read_crosscheck writes one report a run and counts its outcome, an anomaly never failing the run", async () => {
    for (const outcome of [
      "ok",
      "gap",
      "direct",
      "reset",
      "unavailable",
    ] as const satisfies readonly ReadCrosscheckOutcome[]) {
      const { store, finishes } = memoryStore();
      let calls = 0;
      store.runReadCrosscheck = async () => {
        calls += 1;
        return outcome;
      };
      const scheduler = createPeriodicScheduler({
        store,
        runners: { read_crosscheck: createReadCrosscheck(store) },
        logger: silentLogger().logger,
        now: () => AT_NIGHT,
      });
      await scheduler.tick(signal());
      await scheduler.tick(signal());
      expect(calls).toBe(1);
      expect(finishes.map((finish) => [finish.outcome, finish.counts])).toEqual(
        [["succeeded", { checked: 1, [outcome]: 1 }]],
      );
    }
  });

  it("read_crosscheck stops before the door when a stop is requested", async () => {
    const { store } = memoryStore();
    let calls = 0;
    store.runReadCrosscheck = async () => {
      calls += 1;
      return "ok";
    };
    const stopped = new AbortController();
    stopped.abort();
    await expect(
      createReadCrosscheck(store)(
        { runId: "run-1", attempt: 1 },
        {},
        stopped.signal,
      ),
    ).rejects.toBeInstanceOf(PeriodicRunInterrupted);
    expect(calls).toBe(0);
  });

  it("read_crosscheck fails the run, and only it, when the door refuses", async () => {
    const { store, finishes } = memoryStore();
    store.runReadCrosscheck = async () => {
      throw new PeriodicTaskError("read_crosscheck.refused");
    };
    const scheduler = createPeriodicScheduler({
      store,
      runners: { read_crosscheck: createReadCrosscheck(store) },
      logger: silentLogger().logger,
      now: () => AT_NIGHT,
    });
    await scheduler.tick(signal());
    expect(finishes.map((finish) => finish.outcome)).toEqual(["failed"]);
  });

  it("conversation_archive calls the door again while a batch is full and counts what it archived", async () => {
    const { store, finishes } = memoryStore();
    const batches = [CONVERSATION_ARCHIVE_BATCH, 11];
    let calls = 0;
    store.archiveClosedConversations = async () => {
      calls += 1;
      return batches.shift() ?? 0;
    };
    const scheduler = createPeriodicScheduler({
      store,
      runners: { conversation_archive: createConversationArchive(store) },
      logger: silentLogger().logger,
      now: () => AT_NIGHT,
    });
    await scheduler.tick(signal());
    expect(calls).toBe(2);
    expect(finishes.map((finish) => [finish.outcome, finish.counts])).toEqual([
      ["succeeded", { archived: CONVERSATION_ARCHIVE_BATCH + 11 }],
    ]);
  });

  it("conversation_archive is idempotent: a second tick of the day claims nothing, the next day finds nothing to do", async () => {
    const { store, claims, finishes } = memoryStore();
    // an archived thread is no longer closed: the first pass archives, the next ones find none
    let pending = 4;
    store.archiveClosedConversations = async () => {
      const done = pending;
      pending = 0;
      return done;
    };
    let now = AT_NIGHT;
    const scheduler = createPeriodicScheduler({
      store,
      runners: { conversation_archive: createConversationArchive(store) },
      logger: silentLogger().logger,
      now: () => now,
    });
    await scheduler.tick(signal());
    await scheduler.tick(signal());
    expect(claims).toHaveLength(1);
    now += 86_400_000;
    await scheduler.tick(signal());
    expect(finishes.map((finish) => finish.counts)).toEqual([
      { archived: 4 },
      { archived: 0 },
    ]);
  });

  it("conversation_archive is bounded and stoppable: at most CONVERSATION_ARCHIVE_MAX_BATCHES calls per run", async () => {
    const { store } = memoryStore();
    let calls = 0;
    store.archiveClosedConversations = async () => {
      calls += 1;
      return CONVERSATION_ARCHIVE_BATCH;
    };
    const counts: PeriodicCounts = {};
    await createConversationArchive(store)(
      { runId: "run-1", attempt: 1 },
      counts,
      signal(),
    );
    expect(calls).toBe(CONVERSATION_ARCHIVE_MAX_BATCHES);
    expect(counts).toEqual({
      archived: CONVERSATION_ARCHIVE_BATCH * CONVERSATION_ARCHIVE_MAX_BATCHES,
    });
    const stopped = new AbortController();
    stopped.abort();
    calls = 0;
    await expect(
      createConversationArchive(store)(
        { runId: "run-2", attempt: 1 },
        {},
        stopped.signal,
      ),
    ).rejects.toBeInstanceOf(PeriodicRunInterrupted);
    expect(calls).toBe(0);
  });
});
