// L4H-fix-9 (L4HT-5): the failure paths of the two nightly audit tasks, over doubles of the store, the
// sender and the logger. A log line or an error carries counts and codes: never an address, a hash,
// a subject nor a body (D60, C-1).
import { describe, expect, it } from "vitest";
import {
  createAuditChainCheck,
  createAuditHeadPublication,
} from "../src/domains/maintenance/audit-head.ts";
import {
  PeriodicTaskError,
  type AuditHeadStore,
  type PeriodicCounts,
  type PeriodicLogger,
} from "../src/domains/maintenance/periodic.ts";
import type { ChainHead } from "../src/domains/maintenance/repository.ts";
import type {
  SendOutcome,
  TransactionalEmail,
  TransactionalSender,
} from "../src/platform/brevo-transactional.ts";

const HASH = "ab".repeat(32);
const RUN = { runId: "11111111-2222-4333-8444-555555555555", attempt: 1 };
const SIGNAL = new AbortController().signal;

function head(status: ChainHead["status"]): ChainHead {
  return {
    status,
    sequence: "4242",
    hashHex: HASH,
    checkedAt: new Date("2026-12-27T02:00:00.000Z"),
  };
}

function doubles(options: {
  status?: ChainHead["status"];
  admins?: string[];
  outcomes?: (SendOutcome | "reject")[];
}) {
  const calls: { level: string; object: object; message: string }[] = [];
  const logger: PeriodicLogger = {
    info: (object, message) => calls.push({ level: "info", object, message }),
    warn: (object, message) => calls.push({ level: "warn", object, message }),
    error: (object, message) => calls.push({ level: "error", object, message }),
  };
  const sent: TransactionalEmail[] = [];
  const sender: TransactionalSender = {
    async send(email) {
      const outcome = options.outcomes?.[sent.length] ?? {
        status: "sent" as const,
        messageId: "m",
      };
      sent.push(email);
      if (outcome === "reject") {
        throw new Error("boom");
      }
      return outcome;
    },
  };
  const status = options.status ?? "gap";
  const store: AuditHeadStore = {
    runNightlyChainCheck: async () => head(status),
    latestOkChainHead: async () => head("ok"),
    adminRecipients: async () => options.admins ?? [],
  };
  return { calls, logger, sent, sender, store };
}

/** No address, hash, subject nor body in the log calls (nor in an error). */
function expectClean(
  serialised: unknown,
  sent: readonly TransactionalEmail[],
  addresses: readonly string[],
) {
  const text = JSON.stringify(serialised).toLowerCase();
  expect(text).not.toContain(HASH);
  expect(text).not.toContain("@");
  for (const address of addresses) {
    expect(text).not.toContain(address.toLowerCase());
  }
  for (const email of sent) {
    for (const part of [email.subject, email.html, email.text]) {
      if (typeof part === "string" && part.length > 0) {
        expect(text).not.toContain(part.toLowerCase());
      }
    }
  }
}

function chainCheck(d: ReturnType<typeof doubles>, founder: string[]) {
  return createAuditChainCheck({
    store: d.store,
    sender: d.sender,
    environment: "staging",
    logger: d.logger,
    founderRecipients: founder,
  });
}

describe("audit_chain_check failure paths", () => {
  for (const status of ["gap", "broken"] as const) {
    it(`a ${status} status is counted, logged and mailed once per distinct recipient`, async () => {
      const d = doubles({
        status,
        admins: ["Admin@Example.test", "other@example.test"],
      });
      const counts: PeriodicCounts = {};
      await chainCheck(d, ["admin@example.test", "founder@example.test"])(
        RUN,
        counts,
        SIGNAL,
      );
      expect(counts).toMatchObject({
        checked: 1,
        [status]: 1,
        alert_recipients: 3,
        alert_sent: 3,
      });
      expect(d.calls.map((c) => c.message)).toEqual([
        "audit.chain_check.not_ok",
      ]);
      expect(d.sent.map((e) => e.template)).toEqual(
        Array(3).fill("internal.audit_chain_alert"),
      );
      expect(d.sent.map((e) => e.to).sort()).toEqual([
        "admin@example.test",
        "founder@example.test",
        "other@example.test",
      ]);
      expectClean(d.calls, d.sent, [
        "admin@example.test",
        "founder@example.test",
        "other@example.test",
      ]);
    });
  }

  it("a status that is not ok without a recipient sends nothing and says so", async () => {
    const d = doubles({ status: "broken" });
    const counts: PeriodicCounts = {};
    await chainCheck(d, [])(RUN, counts, SIGNAL);
    expect(counts.alert_sent).toBe(0);
    expect(counts.alert_recipients).toBe(0);
    expect(d.sent).toHaveLength(0);
    expect(d.calls.map((c) => c.message)).toEqual([
      "audit.chain_check.not_ok",
      "audit.chain_check.no_recipient",
    ]);
    expectClean(d.calls, d.sent, []);
  });

  it("a partial failure logs the counts only and the task succeeds", async () => {
    const d = doubles({
      status: "gap",
      admins: ["a@example.test", "b@example.test", "c@example.test"],
      outcomes: [
        { status: "sent", messageId: "m1" },
        { status: "undeliverable" },
        "reject",
      ],
    });
    const counts: PeriodicCounts = {};
    await chainCheck(d, [])(RUN, counts, SIGNAL);
    expect(counts.alert_sent).toBe(1);
    const notSent = d.calls.find((c) => c.message === "audit.email.not_sent");
    expect(notSent?.object).toEqual({
      task: "audit_chain_check",
      template: "internal.audit_chain_alert",
      sent: 1,
      undeliverable: 1,
      unavailable: 1,
    });
    expectClean(d.calls, d.sent, [
      "a@example.test",
      "b@example.test",
      "c@example.test",
    ]);
  });
});

describe("audit_head_publication failure paths", () => {
  it("fails closed when no send was accepted, without leaking in the error or the log", async () => {
    const d = doubles({
      outcomes: [{ status: "undeliverable" }, "reject"],
    });
    const run = createAuditHeadPublication({
      store: d.store,
      sender: d.sender,
      environment: "staging",
      logger: d.logger,
      recipients: ["f1@example.test", "f2@example.test"],
    });
    const counts: PeriodicCounts = {};
    const error = await run(RUN, counts, SIGNAL).then(
      () => null,
      (e: unknown) => e,
    );
    expect(error).toBeInstanceOf(PeriodicTaskError);
    expect((error as PeriodicTaskError).code).toBe("audit_head.send_failed");
    expect(counts).toMatchObject({ recipients: 2, sent: 0 });
    expect(d.calls.map((c) => c.message)).toEqual(["audit.email.not_sent"]);
    expectClean(
      {
        calls: d.calls,
        error: { ...(error as object), message: (error as Error).message },
      },
      d.sent,
      ["f1@example.test", "f2@example.test"],
    );
  });
});
