// The cycle of a badge, as the worker and the doors of L2F would leave it (docs/mvp/08 RG70, RG73, RG77;
// jalons/l2f, commit 17): a badge to refresh, to reconfirm or withdrawn, a refusal, a contest decided, written
// straight into the local stack by the migration role, so that a case reaches a state by the database and
// never by the doors (the task of the worker, the 2V of the backoffice) it does not test. One connection
// serves a whole seed (`withSql`), as every call of a case costs a connection otherwise. Nothing here is an
// amount, a rate or a price.
import { randomInt } from "node:crypto";
import { CODE_ALPHABET, withSql, type Sql } from "./verification";

export { withSql, type Sql };

const PROFILE_URLS: Readonly<Record<string, (handle: string) => string>> = {
  tiktok: (handle) => `https://www.tiktok.com/@${handle}`,
  youtube: (handle) => `https://www.youtube.com/@${handle}`,
  twitch: (handle) => `https://www.twitch.tv/${handle}`,
};

/** A line of a network, with its handle and link: the creator's own, as the profile autosave leaves it. */
export async function seedNetworkLine(
  sql: Sql,
  accountId: string,
  networkCode: string,
  /** `null`: the line alone, neither handle nor link filled in yet. */
  handle: string | null,
): Promise<void> {
  await sql`
    insert into profiles.creator_social_accounts
      (account_id, network_code, is_primary, handle, profile_url)
    values (${accountId}, ${networkCode}, false, ${handle},
            ${handle === null ? null : (PROFILE_URLS[networkCode]?.(handle) ?? null)})`;
}

/** A line of network filled in, its three figures confirmed. */
export type FilledNetworkLine = {
  networkCode: string;
  handle: string;
  profileUrl: string;
  followers: number;
  posts: number;
  comments: number;
};

/**
 * The lines of a creator with none yet, the first the main account, their figures confirmed on a fixed
 * day, so that the date a screen writes never changes (E03.3).
 */
export async function seedFilledNetworks(
  accountId: string,
  lines: readonly FilledNetworkLine[],
): Promise<void> {
  if (lines.length === 0) {
    return;
  }
  await withSql(async (sql) => {
    for (const [index, line] of lines.entries()) {
      await sql`
        insert into profiles.creator_social_accounts
          (account_id, network_code, is_primary, handle, profile_url, followers_count,
           posts_last_30_days, avg_comments_per_post, figures_measured_at)
        values (${accountId}, ${line.networkCode}, ${index === 0}, ${line.handle},
                ${line.profileUrl}, ${line.followers}, ${line.posts}, ${line.comments},
                '2026-11-20T09:00:00Z')`;
    }
  });
}

/** Every line of a creator with its figures dated `at` (RUFT-7: a visual couple passes its frozen instant, a seed says `now()`). */
export async function dateFigures(accountId: string, at: Date): Promise<void> {
  await withSql(async (sql) => {
    await sql`
      update profiles.creator_social_accounts
         set figures_measured_at = ${at}
       where account_id = ${accountId}`;
  });
}

async function lineIdOf(
  sql: Sql,
  accountId: string,
  networkCode: string,
): Promise<string | null> {
  const [line] = await sql<{ id: string }[]>`
    select id::text from profiles.creator_social_accounts
     where account_id = ${accountId} and network_code = ${networkCode}`;
  return line?.id ?? null;
}

/**
 * A badge of a creator's line in a given state, from an approved request: `to_refresh` is an audience past
 * its 90 days (granted 100 days ago, expired 10 days ago, in its grace), `to_reconfirm` an account whose
 * handle changed, `active` a badge granted a day ago.
 */
export async function seedBadge(
  sql: Sql,
  accountId: string,
  agentId: string,
  options: {
    networkCode: string;
    level: "account_verified" | "audience_verified";
    state: "active" | "to_refresh" | "to_reconfirm";
    /** The instant the ages count from (RUFT-7: a visual couple passes its frozen instant); the database's `now()` by default. */
    at?: Date;
  },
): Promise<void> {
  const { networkCode, level, state } = options;
  const age = state === "to_refresh" ? "100 days" : "1 day";
  const base = sql`coalesce(${options.at ?? null}::timestamptz, now())`;
  const lineId = await lineIdOf(sql, accountId, networkCode);
  const [request] = await sql<{ id: string }[]>`
    insert into verification.verification_requests
      (account_id, social_account_id, network_code, level, status, created_at, submitted_at,
       sla_due_at, escalate_at, decided_by_account_id, decided_at, closed_at)
    values (${accountId}, ${lineId}, ${networkCode}, ${level}, 'approved',
            ${base} - ${age}::interval, ${base} - ${age}::interval,
            ${base} - ${age}::interval, ${base} - ${age}::interval, ${agentId},
            ${base} - ${age}::interval, ${base} - ${age}::interval)
    returning id::text`;
  if (level === "account_verified") {
    await sql`
      insert into verification.badges
        (account_id, social_account_id, network_code, request_id, level, granted_by_account_id,
         granted_at, evidence_source, observed_handle_at_decision, state)
      values (${accountId}, ${lineId}, ${networkCode}, ${request?.id ?? null},
              'account_verified', ${agentId}, ${base} - ${age}::interval, 'public_profile',
              ${`handle_${accountId.slice(0, 8)}`}, ${state})`;
    return;
  }
  const aged = state === "to_refresh";
  await sql`
    insert into verification.badges
      (account_id, social_account_id, network_code, request_id, level, granted_by_account_id,
       granted_at, evidence_source, observed_followers, observed_posts_last_30_days,
       observed_avg_comments, observed_period_start, observed_period_end,
       declared_posts_at_decision, declared_comments_at_decision, observed_handle_at_decision,
       expires_at, state)
    values (${accountId}, ${lineId}, ${networkCode}, ${request?.id ?? null},
            'audience_verified', ${agentId}, ${base} - ${age}::interval,
            'native_dashboard', 47300, 12, 85,
            ${base}::date - ${aged ? 130 : 31}::integer,
            ${base}::date - ${aged ? 102 : 3}::integer,
            12, 85, ${`handle_${accountId.slice(0, 8)}`},
            ${base} + ${aged ? "-10 days" : "89 days"}::interval, ${state})`;
}

/** The refusal of a request (the account's by default) an agent decided two days ago: contestable for the rest of the window (08 RG77). */
export async function seedRefusal(
  sql: Sql,
  accountId: string,
  agentId: string,
  networkCode: string,
  reason: string,
  level: "account_verified" | "audience_verified" = "account_verified",
  /** The instant the days count from (RUFT-7); the database's `now()` by default. */
  at: Date | null = null,
): Promise<string> {
  const base = sql`coalesce(${at}::timestamptz, now())`;
  const lineId = await lineIdOf(sql, accountId, networkCode);
  const [request] = await sql<{ id: string }[]>`
    insert into verification.verification_requests
      (account_id, social_account_id, network_code, level, status, created_at, submitted_at,
       sla_due_at, escalate_at, decided_by_account_id, decided_at, closed_at,
       rejection_reason_code)
    values (${accountId}, ${lineId}, ${networkCode}, ${level}, 'rejected',
            ${base} - interval '3 days', ${base} - interval '3 days',
            ${base} - interval '2 days', ${base} - interval '2 days', ${agentId},
            ${base} - interval '2 days', ${base} - interval '2 days', ${reason})
    returning id::text`;
  return request?.id ?? "";
}

/**
 * The withdrawal of an account badge, executed two days ago: what `verification.revoke_badge()` leaves
 * (0231), so that the creator reads it among his contestable decisions. The 2V request that names it is
 * written pending and the colleague stands for both sides: no case reads the 2V, only the withdrawal.
 */
export async function seedRevokedBadge(
  sql: Sql,
  accountId: string,
  agentId: string,
  options: {
    networkCode: string;
    reason: string;
    memberMessage: string | null;
  },
): Promise<string> {
  const { networkCode, reason, memberMessage } = options;
  const lineId = await lineIdOf(sql, accountId, networkCode);
  return sql.begin(async (tx) => {
    const [request] = await tx<{ id: string }[]>`
      insert into verification.verification_requests
        (account_id, social_account_id, network_code, level, status, created_at, submitted_at,
         sla_due_at, escalate_at, decided_by_account_id, decided_at, closed_at)
      values (${accountId}, ${lineId}, ${networkCode}, 'account_verified', 'approved',
              now() - interval '10 days', now() - interval '10 days', now() - interval '10 days',
              now() - interval '10 days', ${agentId}, now() - interval '10 days',
              now() - interval '10 days')
      returning id::text`;
    const [badge] = await tx<{ id: string }[]>`
      insert into verification.badges
        (account_id, social_account_id, network_code, request_id, level, granted_by_account_id,
         granted_at, evidence_source, observed_handle_at_decision, state)
      values (${accountId}, ${lineId}, ${networkCode}, ${request?.id ?? null},
              'account_verified', ${agentId}, now() - interval '10 days', 'public_profile',
              ${`handle_${accountId.slice(0, 8)}`}, 'active')
      returning id::text`;
    const badgeId = badge?.id ?? "";
    const payload = tx.json({
      account_id: accountId,
      badge_id: badgeId,
      reason_code: reason,
    });
    const [control] = await tx<{ id: string }[]>`
      insert into backoffice.dual_control_requests
        (action_code, payload, reason_code, requested_by_account_id, requested_at, expires_at)
      values ('verification.revoke_badge', ${payload}, ${reason}, ${agentId},
              now() - interval '2 days', now() - interval '1 day')
      returning id::text`;
    const controlId = control?.id ?? "";
    await tx`
      insert into verification.badge_revocation_requests
        (dual_control_request_id, badge_id, account_id, reason_code, member_message,
         requested_by_account_id, requested_at, executed_by_account_id, executed_at)
      values (${controlId}, ${badgeId}, ${accountId}, ${reason}, ${memberMessage},
              ${agentId}, now() - interval '2 days', ${agentId}, now() - interval '2 days')`;
    await tx`
      update verification.badges
         set state = 'revoked', revoked_at = now() - interval '2 days',
             revocation_reason_code = ${reason}, revocation_request_id = ${controlId}
       where id = ${badgeId}`;
    return badgeId;
  });
}

/**
 * The verification of a creator's account an agent opened for him (D83 A, 0234 open_request_for_member):
 * the request sent at once, its origin and reason written, and its code issued, valid 7 days (L2FU-1).
 * Returns the code, as the member must read it on screen 3.
 */
export async function seedAgentOpenedRequest(
  sql: Sql,
  accountId: string,
  agentId: string,
  networkCode: string,
): Promise<string> {
  const code = `INFLUX-${Array.from({ length: 8 }, () => CODE_ALPHABET[randomInt(CODE_ALPHABET.length)]).join("")}`;
  const lineId = await lineIdOf(sql, accountId, networkCode);
  const [request] = await sql<{ id: string }[]>`
    insert into verification.verification_requests
      (account_id, social_account_id, network_code, level, status, created_at, submitted_at,
       sla_due_at, escalate_at, opened_by, opened_by_account_id, opening_reason_code)
    values (${accountId}, ${lineId}, ${networkCode}, 'account_verified', 'pending',
            now() - interval '1 hour', now() - interval '1 hour', now() + interval '1 day',
            now() + interval '2 days', 'agent', ${agentId}, 'existing_client')
    returning id::text`;
  await sql`
    insert into verification.ownership_codes (request_id, account_id, kind, code, expires_at)
    values (${request?.id ?? ""}, ${accountId}, 'network', ${code}, now() + interval '7 days')`;
  return code;
}

/** The contests of an account as the database holds them: what a contest filed on screen left. */
export async function disputesOf(
  accountId: string,
): Promise<
  { state: string; reason: string; text: string | null; kind: string }[]
> {
  return withSql(
    (sql) => sql`
      select state::text as state, reason_code as reason, text,
             case when request_id is not null then 'refusal' else 'revocation' end as kind
        from verification.disputes
       where account_id = ${accountId}
       order by submitted_at`,
  );
}

// A decision releases the claim, as verification.close_dispute does (0232): the backoffice of another journey may
// hold the contest meanwhile, having chained to the oldest open one after its own decision (17b §2.6;
// verification-queues-contest.spec.ts), and a closed contest is never held (disputes_claim_open).

/** What a colleague's decision leaves on a contest: upheld with the motive « nouvelle demande », told to the creator by the screen. */
export async function upholdDispute(
  accountId: string,
  agentId: string,
): Promise<void> {
  await withSql(
    (sql) => sql`
      update verification.disputes
         set state = 'upheld', decided_by_account_id = ${agentId}, decided_at = now(),
             outcome_reason_code = 'new_request_needed', review_mode = 'independent',
             closed_at = now(),
             claimed_by_account_id = null, claimed_at = null, claim_expires_at = null
       where account_id = ${accountId} and state = 'open'`,
  );
}

/** The decision of the contest of one refusal, by the agent who refused it: confirmed for its motive, or reversed. */
export async function decideDisputeOfRefusal(
  requestId: string,
  state: "upheld" | "overturned",
): Promise<void> {
  await withSql(
    (sql) => sql`
      update verification.disputes d
         set state = ${state}, decided_by_account_id = r.decided_by_account_id, decided_at = now(),
             outcome_reason_code = ${state === "upheld" ? "decision_confirmed" : "decision_overturned"},
             review_mode = 'independent', closed_at = now(),
             claimed_by_account_id = null, claimed_at = null, claim_expires_at = null
        from verification.verification_requests r
       where r.id = d.request_id and d.request_id = ${requestId} and d.state = 'open'`,
  );
}

/** The day the grace of an audience badge ends, as the screen writes it: its `expires_at` and the days of the setting. */
export async function graceEndOf(sql: Sql, accountId: string): Promise<Date> {
  const [row] = await sql<{ ends: Date }[]>`
    select b.expires_at + make_interval(days => (
             select (s.value #>> '{}')::integer from backoffice.operational_settings s
              where s.key = 'badge_grace_days')) as ends
      from verification.badges b
     where b.account_id = ${accountId} and b.level = 'audience_verified'
       and b.state = 'to_refresh'`;
  return row?.ends ?? new Date(Number.NaN);
}
