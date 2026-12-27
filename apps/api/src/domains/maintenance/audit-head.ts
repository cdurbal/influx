// The nightly audit tasks of E-4 `maintenance.run_periodic` (03 I-3, P7; l4h/modele.md §7; 0441):
//
//   audit_chain_check       daily from 02:00 UTC: audit.run_nightly_chain_check() verifies the global
//                           chain once per run; a status that is not ok opens AL36 in the base, and the
//                           worker sends at once the e-mail internal.audit_chain_alert to the active
//                           admins and to the box of AUDIT_HEAD_RECIPIENTS (the founder's, l4h/F.md Q1).
//   audit_head_publication  daily from 02:30 UTC: audit.latest_ok_chain_head() gives the head of the last
//                           ok check; the e-mail internal.audit_head carries it outside the database, to
//                           AUDIT_HEAD_RECIPIENTS alone. Without a recipient, the task is never claimed
//                           (a closed code at start); the verification still runs.
//
// The worker never reads a register row: the doors return status, sequence, head and instant only.
// The e-mails go DIRECTLY to Brevo with the worker's key (as the technical alerts, 02 §20.5), one
// recipient per call, a hashed Idempotency-Key (a replay of the run sends nothing twice). A log line
// carries the task, codes and counts: never an address, a subject, a hash nor a body (D60, C-1).
import { createHash } from "node:crypto";
import type { InfluxEnvironment } from "../../config/schema.ts";
import type {
  ApiTransactionalTemplate,
  SendOutcome,
  TransactionalSender,
} from "../../platform/brevo-transactional.ts";
import type { RenderedInternalEmail } from "../../platform/internal-email.ts";
import {
  renderAuditChainAlertEmail,
  renderAuditHeadEmail,
} from "./audit-head-email.ts";
import {
  checkNotStopped,
  PeriodicTaskError,
  type AuditHeadStore,
  type PeriodicLogger,
  type PeriodicTaskRunner,
} from "./periodic.ts";
import type { PeriodicTask } from "./repository.ts";

/** Hashed, so that the key carries no address (02 §18.10 step 7). */
export function auditEmailIdempotencyKey(
  template: "internal.audit_head" | "internal.audit_chain_alert",
  parts: readonly string[],
): string {
  const digest = createHash("sha256")
    .update([template, ...parts].join("\u0000"))
    .digest("hex")
    .slice(0, 32);
  return `${template}:${digest}`;
}

type AuditTaskDependencies = {
  store: AuditHeadStore;
  sender: TransactionalSender;
  environment: InfluxEnvironment;
  logger: PeriodicLogger;
};

/** One call per recipient, all at once; the number accepted. Never throws. */
async function sendToEach(
  dependencies: AuditTaskDependencies,
  task: PeriodicTask,
  template: ApiTransactionalTemplate,
  email: RenderedInternalEmail,
  keyOf: (recipient: string) => string,
  recipients: readonly string[],
): Promise<number> {
  const settled = await Promise.allSettled(
    recipients.map((to) =>
      dependencies.sender.send({
        template,
        to,
        idempotencyKey: keyOf(to),
        ...email,
      }),
    ),
  );
  const outcomes = settled.map((result): SendOutcome =>
    result.status === "fulfilled" ? result.value : { status: "unavailable" },
  );
  const sent = outcomes.filter((outcome) => outcome.status === "sent").length;
  if (sent < recipients.length) {
    dependencies.logger.warn(
      {
        task,
        template,
        sent,
        undeliverable: outcomes.filter((o) => o.status === "undeliverable")
          .length,
        unavailable: outcomes.filter((o) => o.status === "unavailable").length,
      },
      "audit.email.not_sent",
    );
  }
  return sent;
}

/**
 * 03 I-3, 15 AL36: the nightly verification. Counted `checked` and by status; a status that is not ok
 * is a finding, not a fault of the task (the run succeeds): AL36 is open in the base, the e-mail goes
 * at once to the admins and the founder's box, a failed send logged with counts only.
 */
export function createAuditChainCheck(
  dependencies: AuditTaskDependencies & {
    founderRecipients: readonly string[];
  },
): PeriodicTaskRunner {
  return async (run, counts, signal) => {
    checkNotStopped(signal);
    const head = await dependencies.store.runNightlyChainCheck(run);
    counts.checked = 1;
    counts[head.status] = 1;
    if (head.status === "ok") {
      return;
    }
    dependencies.logger.error(
      { task: "audit_chain_check", runId: run.runId, status: head.status },
      "audit.chain_check.not_ok",
    );
    const admins = await dependencies.store.adminRecipients();
    const recipients = [
      ...new Set([
        ...admins.map((address) => address.toLowerCase()),
        ...dependencies.founderRecipients,
      ]),
    ];
    counts.alert_recipients = recipients.length;
    if (recipients.length === 0) {
      dependencies.logger.error(
        { task: "audit_chain_check", runId: run.runId },
        "audit.chain_check.no_recipient",
      );
      counts.alert_sent = 0;
      return;
    }
    counts.alert_sent = await sendToEach(
      dependencies,
      "audit_chain_check",
      "internal.audit_chain_alert",
      renderAuditChainAlertEmail({
        ...head,
        environment: dependencies.environment,
      }),
      (to) =>
        auditEmailIdempotencyKey("internal.audit_chain_alert", [
          head.sequence,
          head.checkedAt.toISOString(),
          head.status,
          to,
        ]),
      recipients,
    );
  };
}

/**
 * 03 I-3: the head of the last ok check, e-mailed outside the database. No ok check yet: nothing to
 * publish (`no_head`). Fails (closed code) when no recipient accepted it: the run says so.
 */
export function createAuditHeadPublication(
  dependencies: AuditTaskDependencies & { recipients: readonly string[] },
): PeriodicTaskRunner {
  return async (run, counts, signal) => {
    checkNotStopped(signal);
    const head = await dependencies.store.latestOkChainHead(run);
    if (head === null) {
      counts.no_head = 1;
      dependencies.logger.warn(
        { task: "audit_head_publication", runId: run.runId },
        "audit.head_publication.no_verified_head",
      );
      return;
    }
    counts.recipients = dependencies.recipients.length;
    counts.sent = await sendToEach(
      dependencies,
      "audit_head_publication",
      "internal.audit_head",
      renderAuditHeadEmail({ ...head, environment: dependencies.environment }),
      (to) =>
        auditEmailIdempotencyKey("internal.audit_head", [
          run.runId,
          head.sequence,
          to,
        ]),
      dependencies.recipients,
    );
    if (counts.sent === 0) {
      throw new PeriodicTaskError("audit_head.send_failed");
    }
  };
}

/**
 * The runners of the two tasks for this process. The verification always; the publication only with
 * a recipient: without one it is never claimed, and the closed code audit.head_publication.no_recipient
 * says so at start (l4h/modele.md §7).
 */
export function auditRunnersOf(dependencies: {
  store: AuditHeadStore;
  sender: TransactionalSender;
  environment: InfluxEnvironment;
  recipients: readonly string[];
  logger: PeriodicLogger;
}): Partial<Record<PeriodicTask, PeriodicTaskRunner>> {
  const { recipients, ...shared } = dependencies;
  const runners: Partial<Record<PeriodicTask, PeriodicTaskRunner>> = {
    audit_chain_check: createAuditChainCheck({
      ...shared,
      founderRecipients: recipients,
    }),
  };
  if (recipients.length === 0) {
    dependencies.logger.warn(
      { task: "audit_head_publication" },
      "audit.head_publication.no_recipient",
    );
    return runners;
  }
  runners.audit_head_publication = createAuditHeadPublication({
    ...shared,
    recipients,
  });
  return runners;
}
