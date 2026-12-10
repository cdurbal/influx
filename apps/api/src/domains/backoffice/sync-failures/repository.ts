// Database access of the failures of the synchronisation by line (RUD-08, E21-Q02; jalons/rud/modele-archi.md
// §8; modele-secu.md §1 E21-Q02, S-7; 05 RG99 to RG101; 03 C(33)), under influx_agent or influx_admin in aal2
// (the policies of 0101 and 0111 the accounts list reads with). Parameterised queries only (S-1).
// - A line is a pair (member account, destination) in failure, the rule of the accounts list
//   (accounts/repository.ts: no live line of that destination, the last state `failed`), the oldest attempt
//   first. Codes only: the raw code of the worker leaves through sync-causes.ts, never the provider's message
//   (last_error_message) nor its contact id; never an address; the trading name of a brand, never its
//   registered name (S-7), or the alias of a creator.
// - Nothing is written: neither a journal line (no identified read, modele-archi §0.4) nor a replay.
import { sql, type SQL } from "drizzle-orm";
import type { Transaction } from "../../../db/index.ts";
import { arrayLiteral, ISO_UTC } from "../sql-formats.ts";
import { configurationCodes, failureCodesOf } from "../sync-causes.ts";
import type { SyncCause } from "@influx/contracts/backoffice-accounts";

/** The cursor keeps the microseconds: two attempts of the same millisecond stay apart. */
const ISO_UTC_MICRO = 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"';

export type SyncFailureDestination = "brevo" | "apollo";

/** The last line of the previous page: its attempt ('-infinity' when none), account and destination. */
export type SyncFailureCursor = {
  attemptAt: string;
  accountId: string;
  destination: "apollo_contact" | "brevo_contact";
};

export type SyncFailureFilters = {
  destination?: SyncFailureDestination;
  cause?: SyncCause;
  after?: SyncFailureCursor;
};

export type SyncFailureLine = {
  accountId: string;
  role: "advertiser" | "creator";
  publicName: string | null;
  destination: SyncFailureDestination;
  lastCode: string | null;
  attempts: number | null;
  lastAttemptAt: string | null;
  cursor: SyncFailureCursor;
};

const DESTINATION_CODE = {
  brevo: "brevo_contact",
  apollo: "apollo_contact",
} as const;

/** The pairs in failure, the predicate of failedSyncPairs() (accounts/repository.ts). */
const IN_FAILURE = sql`s.last_status = 'failed'
       and s.destination in ('brevo_contact', 'apollo_contact')
       and exists (select 1 from identity.account_roles mr
                    where mr.account_id = s.account_id and mr.role in ('advertiser', 'creator'))
       and not exists (select 1 from leads.outbox_events live
                        where live.subject_key = 'account:' || s.account_id::text
                          and live.destination = s.destination
                          and live.status in ('pending', 'processing'))`;

/** The order of the list: the oldest attempt first, a pair never attempted before every other. */
const ATTEMPT_KEY = sql`coalesce(s.last_attempt_at, '-infinity'::timestamptz)`;

/** The filter of a cause, read from the one correspondence table (sync-causes.ts). */
function causeConditionOf(cause: SyncCause): SQL {
  const codes = failureCodesOf(cause);
  const bare = sql`regexp_replace(s.last_error_code, '^(brevo|apollo)\\.', '')`;
  const notConfiguration = sql`not (s.last_error_code = any (${arrayLiteral(configurationCodes())}::text[]))`;
  if (codes.configuration.length > 0) {
    return sql`s.last_error_code = any (${arrayLiteral(codes.configuration)}::text[])`;
  }
  if (codes.known !== null) {
    return sql`(s.last_error_code is null
                or (${notConfiguration} and not (${bare} = any (${arrayLiteral(codes.known)}::text[]))))`;
  }
  return sql`(${notConfiguration} and ${bare} = any (${arrayLiteral(codes.bare)}::text[]))`;
}

function conditionsOf(filters: SyncFailureFilters): SQL[] {
  const conditions: SQL[] = [IN_FAILURE];
  if (filters.destination !== undefined) {
    conditions.push(
      sql`s.destination = ${DESTINATION_CODE[filters.destination]}::leads.outbox_destination`,
    );
  }
  if (filters.cause !== undefined) {
    conditions.push(causeConditionOf(filters.cause));
  }
  if (filters.after !== undefined) {
    conditions.push(
      sql`(${ATTEMPT_KEY}, s.account_id, s.destination::text) >
          (${filters.after.attemptAt}::timestamptz, ${filters.after.accountId}::uuid,
           ${filters.after.destination})`,
    );
  }
  return conditions;
}

/** One page of the pairs in failure, `limit` lines at most, the oldest attempt first. */
export async function listSyncFailures(
  tx: Transaction,
  filters: SyncFailureFilters,
  limit: number,
): Promise<SyncFailureLine[]> {
  const rows = await tx.execute<{
    account_id: string;
    role: "advertiser" | "creator";
    public_name: string | null;
    destination: "apollo_contact" | "brevo_contact";
    last_code: string | null;
    attempts: number | null;
    last_attempt_at: string | null;
    cursor_at: string;
  }>(sql`
    select s.account_id::text as account_id, r.role::text as role,
           -- 03 C(44), S-7: the trading name (advertiser_profiles.legal_name), the alias of a creator
           case when r.role = 'advertiser'
                then (select pa.legal_name from profiles.advertiser_profiles pa
                       where pa.account_id = s.account_id)
                else (select pc.alias from profiles.creator_public_profiles pc
                       where pc.account_id = s.account_id) end as public_name,
           s.destination::text as destination, s.last_error_code as last_code,
           (select o.attempts::integer
              from leads.outbox_events o
             where o.subject_key = 'account:' || s.account_id::text
               and o.destination = s.destination
               and o.status = 'failed'
             order by o.id desc
             limit 1) as attempts,
           to_char(s.last_attempt_at at time zone 'UTC', ${ISO_UTC}) as last_attempt_at,
           case when s.last_attempt_at is null then '-infinity'
                else to_char(s.last_attempt_at at time zone 'UTC', ${ISO_UTC_MICRO}) end as cursor_at
      from leads.contact_sync_states s
      join identity.account_roles r
        on r.account_id = s.account_id and r.role in ('advertiser', 'creator')
     where ${sql.join(conditionsOf(filters), sql` and `)}
     order by ${ATTEMPT_KEY}, s.account_id, s.destination::text
     limit ${limit}`);
  return rows.map((row) => ({
    accountId: row.account_id,
    role: row.role,
    publicName: row.public_name,
    destination: row.destination === "brevo_contact" ? "brevo" : "apollo",
    lastCode: row.last_code,
    attempts: row.attempts,
    lastAttemptAt: row.last_attempt_at,
    cursor: {
      attemptAt: row.cursor_at,
      accountId: row.account_id,
      destination: row.destination,
    },
  }));
}

/**
 * 05 RG100: the normal cases apart, by destination: the pairs whose last state is `skipped`, without a
 * live line, a missing INFLUXX setting excepted (an incident, RG160, never a normal case).
 */
export async function normalSyncCases(
  tx: Transaction,
): Promise<{ brevo: number; apollo: number }> {
  const [row] = await tx.execute<{ brevo: number; apollo: number }>(sql`
    select count(*) filter (where s.destination = 'brevo_contact')::integer as brevo,
           count(*) filter (where s.destination = 'apollo_contact')::integer as apollo
      from leads.contact_sync_states s
     where s.last_status = 'skipped'
       and s.destination in ('brevo_contact', 'apollo_contact')
       and not (coalesce(s.last_error_code, '') = any (${arrayLiteral(configurationCodes())}::text[]))
       and exists (select 1 from identity.account_roles r
                    where r.account_id = s.account_id and r.role in ('advertiser', 'creator'))
       and not exists (select 1 from leads.outbox_events live
                        where live.subject_key = 'account:' || s.account_id::text
                          and live.destination = s.destination
                          and live.status in ('pending', 'processing'))`);
  return { brevo: row?.brevo ?? 0, apollo: row?.apollo ?? 0 };
}
