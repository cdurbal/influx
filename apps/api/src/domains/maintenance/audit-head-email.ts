// The two e-mails of the nightly audit tasks (03 I-3; l4h/modele.md §7; 15 AL36), French then English
// in one e-mail (D36), on the rendering of the internal alerts (EC-44):
// - `internal.audit_head`: the head of the register published outside the database, to the box of
//   AUDIT_HEAD_RECIPIENTS: the status of the last verification, the sequence, the row hash in
//   hexadecimal and the instant of the check, the environment in the subject; NOTHING ELSE (no
//   event, no actor, no subject, no payload of a register row, no address);
// - `internal.audit_chain_alert`: AL36, a verification that is not ok, the same four facts and the
//   expected action.
// Texts live in src/locales/<language>/email.json.
import type { UiLocale } from "@influx/contracts/auth";
import type { InfluxEnvironment } from "../../config/schema.ts";
import english from "../../locales/en/email.json" with { type: "json" };
import french from "../../locales/fr/email.json" with { type: "json" };
import {
  formatInternalText as format,
  renderInternalEmail,
  type RenderedInternalEmail,
} from "../../platform/internal-email.ts";
import type { ChainHead } from "./repository.ts";

export type AuditEmailInput = ChainHead & { environment: InfluxEnvironment };

type HeadTexts = typeof french.email.internal.auditHead;
type AlertTexts = typeof french.email.internal.auditChainAlert;

function facts(
  input: AuditEmailInput,
  texts: HeadTexts | AlertTexts,
  locale: UiLocale,
): string[] {
  return [
    format(texts.status, { status: input.status }, locale),
    format(texts.sequence, { sequence: input.sequence }, locale),
    format(texts.hash, { hash: input.hashHex }, locale),
    format(
      texts.checkedAt,
      { checkedAt: input.checkedAt.toISOString() },
      locale,
    ),
  ];
}

/** internal.audit_head: the four facts, nothing else; the environment in the subject. */
export function renderAuditHeadEmail(
  input: AuditEmailInput,
): RenderedInternalEmail {
  const subject = `${format(french.email.internal.auditHead.subject, { environment: input.environment }, "fr")} / ${english.email.internal.auditHead.subject}`;
  return renderInternalEmail(subject, [
    {
      locale: "fr",
      title: french.email.internal.auditHead.heading,
      paragraphs: facts(input, french.email.internal.auditHead, "fr"),
    },
    {
      locale: "en",
      title: english.email.internal.auditHead.heading,
      paragraphs: facts(input, english.email.internal.auditHead, "en"),
    },
  ]);
}

/** internal.audit_chain_alert: AL36, the four facts of the check and the expected action. */
export function renderAuditChainAlertEmail(
  input: AuditEmailInput,
): RenderedInternalEmail {
  const subject = `${format(french.email.internal.auditChainAlert.subject, { environment: input.environment }, "fr")} / ${english.email.internal.auditChainAlert.subject}`;
  return renderInternalEmail(subject, [
    {
      locale: "fr",
      title: french.email.internal.auditChainAlert.heading,
      paragraphs: [
        ...facts(input, french.email.internal.auditChainAlert, "fr"),
        french.email.internal.auditChainAlert.action,
      ],
    },
    {
      locale: "en",
      title: english.email.internal.auditChainAlert.heading,
      paragraphs: [
        ...facts(input, english.email.internal.auditChainAlert, "en"),
        english.email.internal.auditChainAlert.action,
      ],
    },
  ]);
}
