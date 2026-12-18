// What the « Données personnelles » gestures of an account record act on (E06.1-CA16; RUK-fix-4): a "mes données"
// request left open, a Brevo suppression waiting to be lifted, a long history in the register, and the lines the reads
// of the record leave there. Written straight into the local stack, as the other supports do: the migration role for
// the tables, the local superuser for the register, which only `audit.append()` writes (loopback only,
// @influx/test-kit/db). Nothing here is read by a test through a route.
import {
  connectAsLocalSuperuser,
  connectAsMigrationRole,
} from "@influx/test-kit/db";

/** An open "mes données" request of this member, received now (status « reçue », no execution). */
export async function openDataRequest(accountId: string): Promise<string> {
  const sql = connectAsMigrationRole({ max: 1 });
  try {
    const [row] = await sql<{ id: string }[]>`
      insert into backoffice.data_subject_requests (request_type, requester_account_id)
      values ('access'::backoffice.data_request_type, ${accountId})
      returning id::text as id`;
    return row?.id ?? "";
  } finally {
    await sql.end({ timeout: 1 });
  }
}

/**
 * A Brevo contact unsubscribed two days ago, as a complaint recorded (05 RG93): earlier than the marketing consent a
 * seeded member gave the day before, so that the lift sends the consent back to Brevo.
 */
export async function suppressBrevoContact(accountId: string): Promise<void> {
  const sql = connectAsMigrationRole({ max: 1 });
  try {
    await sql`
      insert into leads.contact_sync_states
        (account_id, destination, last_attempt_at, last_success_at, last_status,
         unsubscribed_at, suppressed_reason)
      values (${accountId}, 'brevo_contact'::leads.outbox_destination, now(), now(),
              'succeeded'::leads.outbox_status, now() - interval '2 days', 'spam_complaint')`;
  } finally {
    await sql.end({ timeout: 1 });
  }
}

/** The suppression still recorded on the contact, and the lines the lift queued for Brevo. */
export async function suppressionFacts(accountId: string): Promise<{
  suppressedReason: string | null;
  consentLines: number;
}> {
  const sql = connectAsMigrationRole({ max: 1 });
  try {
    const [state] = await sql<{ reason: string | null }[]>`
      select suppressed_reason as reason from leads.contact_sync_states
       where account_id = ${accountId} and destination = 'brevo_contact'`;
    const [lines] = await sql<{ count: number }[]>`
      select count(*)::int as count from leads.outbox_events
       where subject_key = ${`account:${accountId}`} and event_type = 'consent.granted'`;
    return {
      suppressedReason: state?.reason ?? null,
      consentLines: lines?.count ?? 0,
    };
  } finally {
    await sql.end({ timeout: 1 });
  }
}

/** The audit line the lift wrote on the account, with its reason (05 RG93), oldest first. */
export async function liftLines(
  accountId: string,
): Promise<Record<string, unknown>[]> {
  const sql = connectAsMigrationRole({ max: 1 });
  try {
    const rows = await sql<{ payload: Record<string, unknown> }[]>`
      select payload from audit.audit_events
       where event_type = 'leads.suppression_lifted' and subject_id = ${accountId}
       order by seq`;
    return rows.map((row) => row.payload);
  } finally {
    await sql.end({ timeout: 1 });
  }
}

/** `count` events of the account in the register (a role granted, which « Activité » words in one sentence). */
export async function appendHistory(
  accountId: string,
  count: number,
): Promise<void> {
  const sql = connectAsLocalSuperuser({ max: 1 });
  try {
    await sql`
      select audit.append('account.role_granted', 'account', ${accountId}::uuid,
                          jsonb_build_object('role', 'advertiser', 'reason_code', 'signup_error'))
        from generate_series(1, ${count}::int)`;
  } finally {
    await sql.end({ timeout: 1 });
  }
}

/** The reads of this record the register holds (`history.account_read`), oldest first: `beforeSeq` of each. */
export async function recordReadLines(
  accountId: string,
): Promise<(number | null)[]> {
  const sql = connectAsMigrationRole({ max: 1 });
  try {
    const rows = await sql<{ before: number | null }[]>`
      select (payload->>'before_seq')::bigint::float8 as before from audit.audit_events
       where event_type = 'history.account_read' and subject_id = ${accountId}
       order by seq`;
    return rows.map((row) => row.before);
  } finally {
    await sql.end({ timeout: 1 });
  }
}

/** After the journey: the contact state and the lines the lift queued for this account leave the local stack. */
export async function removeDataRequestFixtures(
  accountIds: readonly string[],
): Promise<void> {
  if (accountIds.length === 0) {
    return;
  }
  const sql = connectAsMigrationRole({ max: 1 });
  try {
    await sql`
      delete from leads.outbox_events
       where subject_key = any (${accountIds.map((id) => `account:${id}`)}::text[])`;
    await sql`
      delete from leads.contact_sync_states
       where account_id = any (${[...accountIds]}::uuid[])`;
  } finally {
    await sql.end({ timeout: 1 });
  }
}
