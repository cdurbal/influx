// The sending of a technical alert (15 RG165, 02 §20.5): DIRECTLY to Brevo by the transactional
// sender of the process (the api for AL50, the worker with its own key for the others), NEVER
// through leads.outbox_events (an alert "base unreachable" or "worker stopped" cannot depend on what
// is down). One recipient per call (16 RG91), all at once, each bounded by the sender (3 s, its
// circuit). Never throws. A log line carries the code, the kind and counts: never an address, a
// subject, nor a body (D60, C-1).
import { createHash } from "node:crypto";
import type {
  SendOutcome,
  TransactionalSender,
} from "../../platform/brevo-transactional.ts";
import type { RenderedInternalEmail } from "../../platform/internal-email.ts";
import {
  renderAlertDigestEmail,
  renderTechnicalAlertEmail,
  type AlertDigestEmailInput,
  type TechnicalAlertEmailInput,
} from "./technical-alert-email.ts";

export type AlertDeliveryLogger = {
  info(object: object, message: string): void;
  warn(object: object, message: string): void;
};

export type AlertDeliveryDependencies = {
  sender: TransactionalSender;
  logger: AlertDeliveryLogger;
};

/**
 * The Idempotency-Key of one e-mail to one recipient (02 §18.10 step 7): the alert, its opening,
 * its kind and number, the recipient; hashed, so that the key carries no address.
 */
export function technicalAlertIdempotencyKey(
  input: Pick<
    TechnicalAlertEmailInput,
    "code" | "kind" | "sequence" | "openedAt"
  >,
  subjectKey: string,
  recipient: string,
): string {
  return idempotencyKey(input.code, [
    subjectKey,
    input.openedAt.toISOString(),
    input.kind,
    String(input.sequence),
    recipient,
  ]);
}

function idempotencyKey(code: string, parts: readonly string[]): string {
  const digest = createHash("sha256")
    .update([code, ...parts].join("\u0000"))
    .digest("hex")
    .slice(0, 32);
  return `internal.technical_alert:${code}:${digest}`;
}

const FAILURE_OF: Readonly<Record<"undeliverable" | "unavailable", string>> = {
  undeliverable: "undeliverable_address",
  unavailable: "provider_unavailable",
};

/**
 * Sends the e-mail of an alert to each recipient. True when at least one accepted it: the caller
 * keeps the alert as notified; false, it sends it again at the next round.
 */
export async function deliverTechnicalAlert(
  dependencies: AlertDeliveryDependencies,
  input: TechnicalAlertEmailInput,
  subjectKey: string,
  recipients: readonly string[],
): Promise<boolean> {
  return sendToEach(
    dependencies,
    { code: input.code, kind: input.kind },
    () => renderTechnicalAlertEmail(input),
    (recipient) => technicalAlertIdempotencyKey(input, subjectKey, recipient),
    recipients,
  );
}

/**
 * Sends the e-mail of the day (D108) to recipients who read the same alerts. `day` is its UTC day:
 * one e-mail per recipient and per day, whatever the number of attempts.
 */
export async function deliverAlertDigest(
  dependencies: AlertDeliveryDependencies,
  input: AlertDigestEmailInput,
  day: string,
  recipients: readonly string[],
): Promise<boolean> {
  return sendToEach(
    dependencies,
    { code: "digest", kind: "daily" },
    () => renderAlertDigestEmail(input),
    (recipient) => idempotencyKey("digest", [day, recipient]),
    recipients,
  );
}

/** One call per recipient, all at once; true when at least one was accepted. */
async function sendToEach(
  dependencies: AlertDeliveryDependencies,
  subject: { code: string; kind: string },
  render: () => RenderedInternalEmail,
  keyOf: (recipient: string) => string,
  recipients: readonly string[],
): Promise<boolean> {
  if (recipients.length === 0) {
    dependencies.logger.warn(subject, "ops.alert.no_recipient");
    return false;
  }
  let email: RenderedInternalEmail;
  try {
    email = render();
  } catch {
    dependencies.logger.warn(subject, "ops.alert.render_failed");
    return false;
  }
  const settled = await Promise.allSettled(
    recipients.map((to) =>
      dependencies.sender.send({
        template: "internal.technical_alert",
        to,
        idempotencyKey: keyOf(to),
        ...email,
      }),
    ),
  );
  const outcomes = settled.map((result): SendOutcome =>
    result.status === "fulfilled" ? result.value : { status: "unavailable" },
  );
  const accepted = outcomes.filter(
    (outcome) => outcome.status === "sent",
  ).length;
  const failureCodes: Record<string, number> = {};
  for (const outcome of outcomes) {
    if (outcome.status !== "sent") {
      const code = FAILURE_OF[outcome.status];
      failureCodes[code] = (failureCodes[code] ?? 0) + 1;
    }
  }
  const line = {
    ...subject,
    recipients: recipients.length,
    accepted,
    ...(accepted < recipients.length ? { failureCodes } : {}),
  };
  if (accepted === 0) {
    dependencies.logger.warn(line, "ops.alert.delivery_failed");
  } else {
    dependencies.logger.info(line, "ops.alert.sent");
  }
  return accepted > 0;
}
