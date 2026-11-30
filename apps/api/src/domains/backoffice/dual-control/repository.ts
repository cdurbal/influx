// Database access of the dual control and of the roles it grants (influx_admin, aal2; 03 §1.3).
// Parameterised queries only (S-1). The rules of the dual control are the database's (0130 to
// 0132): this module calls its functions and reads what influx_admin may read in aal2. Every
// refusal of those functions is 42501 `forbidden`.
import { sql } from "drizzle-orm";
import type { BusinessRole, Transaction } from "../../../db/index.ts";
import { isForbidden } from "../action-guards.ts";
import type { StoredApolloSetting } from "../apollo-settings.ts";
import { ISO_UTC } from "../sql-formats.ts";

/** The closed list of 2V actions (0131, 0132, 0134, 0136, 0332 backoffice.canonical_dual_control_payload()). */
export const DUAL_CONTROL_ACTION_CODES = [
  "identity.grant_role",
  "identity.change_member_role",
  "identity.invite_admin",
  "leads.change_apollo_setting",
  "privacy.approve_data_request",
  // 0231: opened by verification.request_badge_revocation() only (never by request_dual_control)
  "verification.revoke_badge",
  // 0332 (L3G, D84, D38 Q2): a key of the search settings and a facet, a peer admin only
  "search.change_setting",
  "search.change_facet",
] as const;
export type DualControlActionCode = (typeof DUAL_CONTROL_ACTION_CODES)[number];

export type DualControlState =
  "pending" | "confirmed" | "degraded" | "cancelled" | "expired";

/** PD5: how a request was confirmed, as the register line of its action carries it. */
export type DualControlMode = "peer" | "degraded_single_operator";

/** The canonical payload of 0131, 0132, 0134, 0332: identifiers, codes and the confirmed values. */
export type DualControlPayload =
  | { account_id: string; role: BusinessRole }
  | { account_id: string; role: "advertiser"; legal_name: string }
  | { invitation_id: string }
  | StoredApolloSetting
  | { key: string; value: unknown }
  | { facet_code: string; is_open: boolean; display_order: number }
  | { request_id: string; request_type: "access" | "erasure" };

// --- Writes: the three functions of 0130 / 0131 (EXECUTE for influx_admin only) ------------------

/** PD4: requests a 2V action; the database checks the caller, the list and the payload. */
export async function requestDualControl(
  tx: Transaction,
  request: {
    actionCode: DualControlActionCode;
    payload: DualControlPayload;
    reasonCode: string;
    reasonNote: string | null;
  },
): Promise<string> {
  const rows = await tx.execute<{ id: string }>(
    sql`select backoffice.request_dual_control(${request.actionCode},
                                               ${JSON.stringify(request.payload)}::jsonb,
                                               ${request.reasonCode}, ${request.reasonNote})::text
               as id`,
  );
  const id = rows[0]?.id;
  if (id === undefined) {
    throw new Error("backoffice.request_dual_control returned no id");
  }
  return id;
}

/** PD2, PD3, PD7: confirms with R on `sessionId`; the database chooses peer or degraded. */
export async function confirmDualControl(
  tx: Transaction,
  sessionId: string,
  requestId: string,
  degradedJustification: string | null,
): Promise<DualControlMode> {
  const rows = await tx.execute<{ mode: string }>(
    sql`select backoffice.confirm_dual_control(${sessionId}::uuid, ${requestId}::uuid,
                                               ${degradedJustification}) as mode`,
  );
  const mode = rows[0]?.mode;
  if (mode !== "peer" && mode !== "degraded_single_operator") {
    throw new Error("backoffice.confirm_dual_control returned no mode");
  }
  return mode;
}

/** 17b §3.13.c "Abandonner" / "Refuser la demande". */
export async function cancelDualControl(
  tx: Transaction,
  requestId: string,
): Promise<void> {
  await tx.execute(
    sql`select backoffice.cancel_dual_control(${requestId}::uuid)`,
  );
}

// --- The actions under 2V: each consumes its request once, with R in its transaction ----------

/** 0130: identity.grant_role(), by the confirmer. */
export async function grantRole(
  tx: Transaction,
  sessionId: string,
  requestId: string,
  call: { accountId: string; role: BusinessRole; reasonCode: string },
): Promise<void> {
  await tx.execute(
    sql`select identity.grant_role(${sessionId}::uuid, ${requestId}::uuid,
                                   ${call.accountId}::uuid, ${call.role}::identity.account_role,
                                   ${call.reasonCode})`,
  );
}

/** 0131 (EC-J8-12): identity.approve_admin_invitation(), by the confirmer. */
export async function approveAdminInvitation(
  tx: Transaction,
  sessionId: string,
  requestId: string,
  call: { invitationId: string; reasonCode: string },
): Promise<void> {
  await tx.execute(
    sql`select identity.approve_admin_invitation(${sessionId}::uuid, ${requestId}::uuid,
                                                 ${call.invitationId}::uuid, ${call.reasonCode})`,
  );
}

/** 0134 (RG81): backoffice.change_apollo_setting(), by the confirmer; the accounts re-evaluated. */
export async function changeApolloSetting(
  tx: Transaction,
  sessionId: string,
  requestId: string,
  call: { setting: StoredApolloSetting; reasonCode: string },
): Promise<number> {
  const rows = await tx.execute<{ reevaluated: number }>(
    sql`select backoffice.change_apollo_setting(${sessionId}::uuid, ${requestId}::uuid,
                                                ${call.setting.key},
                                                ${JSON.stringify(call.setting.value)}::jsonb,
                                                ${call.reasonCode}) as reevaluated`,
  );
  return rows[0]?.reevaluated ?? 0;
}

/**
 * 0136 (15 RG75 step 6, RG76): backoffice.approve_data_request_execution(), by the confirmer. It
 * approves; the worker executes (E-5, 03 P7 "déclenché par une tâche").
 */
export async function approveDataRequestExecution(
  tx: Transaction,
  sessionId: string,
  requestId: string,
  call: {
    dataRequestId: string;
    requestType: "access" | "erasure";
    reasonCode: string;
  },
): Promise<void> {
  await tx.execute(
    sql`select backoffice.approve_data_request_execution(
                 ${sessionId}::uuid, ${requestId}::uuid, ${call.dataRequestId}::uuid,
                 ${call.requestType}::backoffice.data_request_type, ${call.reasonCode})`,
  );
}

/**
 * 0231 (08 RG73 to RG76; modele point 4): verification.revoke_badge(), by the confirmer. It checks R on
 * the session of the request, consumes the confirmed 2V once for exactly this account, badge and
 * reason, withdraws the badge (and the audience badges a « Compte vérifié » carries), derives the
 * public row again and queues the e-mail. Returns the mode the database recorded.
 */
export async function revokeBadge(
  tx: Transaction,
  sessionId: string,
  requestId: string,
  call: { badgeId: string; reasonCode: string },
): Promise<DualControlMode> {
  const rows = await tx.execute<{ mode: string }>(
    sql`select verification.revoke_badge(${sessionId}::uuid, ${requestId}::uuid,
                                         ${call.badgeId}::uuid, ${call.reasonCode}) as mode`,
  );
  const mode = rows[0]?.mode;
  if (mode !== "peer" && mode !== "degraded_single_operator") {
    throw new Error("verification.revoke_badge returned no mode");
  }
  return mode;
}

/**
 * 0332 (10 RG2, RG57, RG63): search.write_search_setting(), by the confirmer. It checks R on the session of the
 * request, consumes the confirmed 2V once for exactly this key, value and reason, and writes the setting (a
 * version for k and the cold quota). A peer only, never the degraded form (D38 Q2): 42501 otherwise. Returns
 * the version of the facet configuration in force.
 */
export async function writeSearchSetting(
  tx: Transaction,
  sessionId: string,
  requestId: string,
  call: { key: string; value: unknown; reasonCode: string },
): Promise<number> {
  const rows = await tx.execute<{ version: number }>(
    sql`select search.write_search_setting(${sessionId}::uuid, ${requestId}::uuid, ${call.key},
                                           ${JSON.stringify(call.value)}::text::jsonb,
                                           ${call.reasonCode})::int as version`,
  );
  return rows[0]?.version ?? 0;
}

/**
 * 0332 (10 RG11, RG88): search.write_facet_setting(), by the confirmer; as the setting, a peer only. `note` is
 * the note of the version the change opens (500 characters at most, the note of the request).
 */
export async function writeFacetSetting(
  tx: Transaction,
  sessionId: string,
  requestId: string,
  call: {
    facetCode: string;
    isOpen: boolean;
    displayOrder: number;
    reasonCode: string;
    note: string | null;
  },
): Promise<number> {
  const rows = await tx.execute<{ version: number }>(
    sql`select search.write_facet_setting(${sessionId}::uuid, ${requestId}::uuid, ${call.facetCode},
                                          ${call.isOpen}::boolean, ${call.displayOrder}::integer,
                                          ${call.reasonCode}, ${call.note})::int as version`,
  );
  return rows[0]?.version ?? 0;
}

/** 0132 (EC-J8-17): identity.change_member_role(), creator to advertiser, by the confirmer. */
export async function changeMemberRole(
  tx: Transaction,
  sessionId: string,
  requestId: string,
  call: { accountId: string; reasonCode: string; legalName: string },
): Promise<void> {
  await tx.execute(
    sql`select identity.change_member_role(${sessionId}::uuid, ${requestId}::uuid,
                                           ${call.accountId}::uuid, 'advertiser',
                                           ${call.reasonCode}, ${call.legalName})`,
  );
}

// --- Reads (influx_admin, aal2: policies of 0004 and 0130) -----------------------------------------

export type DualControlRequestRow = {
  id: string;
  actionCode: string;
  payload: Record<string, unknown>;
  reasonCode: string;
  reasonNote: string | null;
  requestedBy: string;
  requestedAt: string;
  expiresAt: string;
  state: DualControlState;
  confirmedBy: string | null;
  confirmedAt: string | null;
  degradedConfirmedAt: string | null;
  cancelledBy: string | null;
  cancelledAt: string | null;
  consumedAt: string | null;
  /** The database clock of this read: the PD2 countdown never trusts another clock. */
  now: string;
};

export async function dualControlRequestOf(
  tx: Transaction,
  requestId: string,
): Promise<DualControlRequestRow | null> {
  const rows = await tx.execute<{
    id: string;
    action_code: string;
    payload: Record<string, unknown>;
    reason_code: string;
    reason_note: string | null;
    requested_by: string;
    requested_at: string;
    expires_at: string;
    state: DualControlState;
    confirmed_by: string | null;
    confirmed_at: string | null;
    degraded_confirmed_at: string | null;
    cancelled_by: string | null;
    cancelled_at: string | null;
    consumed_at: string | null;
    now: string;
  }>(
    sql`select r.id::text as id, r.action_code, r.payload, r.reason_code, r.reason_note,
               r.requested_by_account_id::text as requested_by,
               to_char(r.requested_at at time zone 'UTC', ${ISO_UTC}) as requested_at,
               to_char(r.expires_at at time zone 'UTC', ${ISO_UTC}) as expires_at,
               r.state::text as state,
               r.confirmed_by_account_id::text as confirmed_by,
               to_char(r.confirmed_at at time zone 'UTC', ${ISO_UTC}) as confirmed_at,
               to_char(r.degraded_confirmed_at at time zone 'UTC', ${ISO_UTC})
                 as degraded_confirmed_at,
               r.cancelled_by_account_id::text as cancelled_by,
               to_char(r.cancelled_at at time zone 'UTC', ${ISO_UTC}) as cancelled_at,
               to_char(r.consumed_at at time zone 'UTC', ${ISO_UTC}) as consumed_at,
               to_char(now() at time zone 'UTC', ${ISO_UTC}) as now
          from backoffice.dual_control_requests r
         where r.id = ${requestId}::uuid`,
  );
  const row = rows[0];
  if (row === undefined) {
    return null;
  }
  return {
    id: row.id,
    actionCode: row.action_code,
    payload: row.payload,
    reasonCode: row.reason_code,
    reasonNote: row.reason_note,
    requestedBy: row.requested_by,
    requestedAt: row.requested_at,
    expiresAt: row.expires_at,
    state: row.state,
    confirmedBy: row.confirmed_by,
    confirmedAt: row.confirmed_at,
    degradedConfirmedAt: row.degraded_confirmed_at,
    cancelledBy: row.cancelled_by,
    cancelledAt: row.cancelled_at,
    consumedAt: row.consumed_at,
    now: row.now,
  };
}

/**
 * PD7, for the screen only: whether an admin other than `accountId` could confirm (active account
 * and profile, a pinned TOTP factor, not the break-glass account). The SAME condition as 0130
 * backoffice.has_peer_admin(), which decides at every confirmation; t8-dual-control-service ties
 * the two. Read at every call: no flag, no setting.
 */
export async function peerAdminExists(
  tx: Transaction,
  accountId: string,
): Promise<boolean> {
  const rows = await tx.execute<{ peer: boolean }>(
    sql`select exists (
          select 1
            from identity.accounts a
            join identity.account_roles r  on r.account_id = a.id and r.role = 'admin'
            join identity.agent_profiles p on p.account_id = a.id
           where a.id <> ${accountId}::uuid
             and a.status = 'active'
             and p.is_active
             and not p.is_break_glass
             and p.mfa_factor_id is not null) as peer`,
  );
  return rows[0]?.peer === true;
}

/** 15 RG103: the break-glass account is never the second pair of eyes (0130 confirm refuses it). */
export async function isBreakGlassAccount(
  tx: Transaction,
  accountId: string,
): Promise<boolean> {
  const rows = await tx.execute<{ break_glass: boolean }>(
    sql`select exists (select 1 from identity.agent_profiles
                        where account_id = ${accountId}::uuid and is_break_glass) as break_glass`,
  );
  return rows[0]?.break_glass === true;
}

/**
 * PD1 (J8S-2): what a 2V action reaches, said by more than an identifier. A member account by its
 * role, country, sign-up instant and, for an advertiser, its legal name (17b §3.13.c "le compte
 * ⟨raison sociale⟩"), never its address: the address is read on the record, whose opening is
 * journaled (05 RG40). An internal account by its first name; an internal invitation by the address
 * it was sent to and the role it proposes (team data, as on the invitations screen, EC-J8-62).
 */
export type DualControlTargetRow =
  | {
      kind: "member_account";
      accountId: string;
      role: "advertiser" | "creator";
      countryCode: string;
      createdAt: string;
      companyName: string | null;
    }
  | { kind: "internal_account"; accountId: string; firstName: string | null }
  | {
      kind: "internal_invitation";
      email: string;
      role: "agent" | "admin";
      createdAt: string;
    }
  | {
      /** 0231 read_badge_revocation(): what a withdrawal reaches, never a figure nor a handle. */
      kind: "badge";
      accountId: string;
      badgeId: string;
      level: "account_verified" | "audience_verified" | "brand_verified";
      networkCode: string | null;
      badgeState: string;
      memberMessage: string | null;
      cascadeCount: number;
      memberRole: "advertiser" | "creator";
      countryCode: string;
      companyName: string | null;
    };

/** PD1: the account of a 2V action, member or internal; null when it cannot be read. */
export async function dualControlAccountTarget(
  tx: Transaction,
  accountId: string,
): Promise<DualControlTargetRow | null> {
  const [row] = await tx.execute<{
    id: string;
    member_role: "advertiser" | "creator" | null;
    country_code: string;
    created_at: string;
    company_name: string | null;
    internal: boolean;
    first_name: string | null;
  }>(sql`
    select a.id::text as id,
           (select r.role::text from identity.account_roles r
             where r.account_id = a.id and r.role in ('advertiser', 'creator')
             order by r.role limit 1) as member_role,
           a.country_code::text as country_code,
           to_char(a.created_at at time zone 'UTC', ${ISO_UTC}) as created_at,
           ap.legal_name as company_name,
           p.account_id is not null as internal, p.first_name
      from identity.accounts a
      left join profiles.advertiser_profiles ap on ap.account_id = a.id
      left join identity.agent_profiles p on p.account_id = a.id
     where a.id = ${accountId}::uuid`);
  if (row === undefined) {
    return null;
  }
  if (row.internal) {
    return {
      kind: "internal_account",
      accountId: row.id,
      firstName: row.first_name,
    };
  }
  if (row.member_role === null) {
    return null;
  }
  return {
    kind: "member_account",
    accountId: row.id,
    role: row.member_role,
    countryCode: row.country_code,
    createdAt: row.created_at,
    companyName: row.company_name,
  };
}

/**
 * PD1 (0231 verification.read_badge_revocation(), admin in aal2): the badge a withdrawal names, with
 * its message to the member and the audience badges it carries along, and the member it belongs to.
 * Null when the database refuses the read (an unknown request, the caller's own account): the
 * refusal is taken in a savepoint, so the transaction stays readable.
 */
export async function badgeRevocationTarget(
  tx: Transaction,
  requestId: string,
): Promise<DualControlTargetRow | null> {
  let row:
    | {
        badge_id: string;
        account_id: string;
        level: "account_verified" | "audience_verified" | "brand_verified";
        network_code: string | null;
        badge_state: string;
        member_message: string | null;
        cascade_count: number;
        member_role: "advertiser" | "creator" | null;
        country_code: string;
        company_name: string | null;
      }
    | undefined;
  try {
    [row] = await tx.transaction((savepoint) =>
      savepoint.execute<NonNullable<typeof row>>(sql`
        select r.badge_id::text as badge_id, r.account_id::text as account_id, r.level::text as level,
               r.network_code, r.badge_state, r.member_message,
               coalesce(cardinality(r.cascade_badge_ids), 0)::integer as cascade_count,
               (select m.role::text from identity.account_roles m
                 where m.account_id = r.account_id and m.role in ('advertiser', 'creator')
                 order by m.role limit 1) as member_role,
               a.country_code::text as country_code, p.legal_name as company_name
          from verification.read_badge_revocation(${requestId}::uuid) r
          join identity.accounts a on a.id = r.account_id
          left join profiles.advertiser_profiles p on p.account_id = r.account_id`),
    );
  } catch (error) {
    if (isForbidden(error)) {
      return null;
    }
    throw error;
  }
  if (row === undefined || row.member_role === null) {
    return null;
  }
  return {
    kind: "badge",
    accountId: row.account_id,
    badgeId: row.badge_id,
    level: row.level,
    networkCode: row.network_code,
    badgeState: row.badge_state,
    memberMessage: row.member_message,
    cascadeCount: row.cascade_count,
    memberRole: row.member_role,
    countryCode: row.country_code,
    companyName: row.company_name,
  };
}

/**
 * The salesperson who HOLDS the account a withdrawal reaches (`identity.accounts.owner_agent_id`), null
 * when nobody does, or when the request is not a withdrawal: the confirmation of an account one holds
 * is refused (15 RG36; the database refuses it too, 0231).
 */
export async function revocationAccountHolder(
  tx: Transaction,
  requestId: string,
): Promise<string | null> {
  const [row] = await tx.execute<{ owner_agent_id: string | null }>(sql`
    select a.owner_agent_id::text as owner_agent_id
      from backoffice.dual_control_requests r
      join identity.accounts a on a.id = (r.payload ->> 'account_id')::uuid
     where r.id = ${requestId}::uuid and r.action_code = 'verification.revoke_badge'`);
  return row?.owner_agent_id ?? null;
}

/** PD1: the member account a "mes données" request comes from; null when unknown. */
export async function dataRequestAccountId(
  tx: Transaction,
  requestId: string,
): Promise<string | null> {
  const [row] = await tx.execute<{ account_id: string }>(sql`
    select r.requester_account_id::text as account_id
      from backoffice.data_subject_requests r
     where r.id = ${requestId}::uuid`);
  return row?.account_id ?? null;
}

/** PD1: the internal invitation an `identity.invite_admin` request confirms (admin, aal2). */
export async function internalInvitationTarget(
  tx: Transaction,
  invitationId: string,
): Promise<DualControlTargetRow | null> {
  const [row] = await tx.execute<{
    email: string;
    role: "agent" | "admin";
    created_at: string;
  }>(sql`
    select i.email, i.proposed_role::text as role,
           to_char(i.created_at at time zone 'UTC', ${ISO_UTC}) as created_at
      from identity.internal_invitations i
     where i.id = ${invitationId}::uuid`);
  return row === undefined
    ? null
    : {
        kind: "internal_invitation",
        email: row.email,
        role: row.role,
        createdAt: row.created_at,
      };
}

export type DegradedConfirmationRow = {
  /** ISO week of the confirmation, UTC: `2026-W42`. */
  week: string;
  id: string;
  actionCode: string;
  reasonCode: string;
  requestedBy: string;
  requestedAt: string;
  degradedConfirmedAt: string;
  consumedAt: string | null;
};

/** PD6: the confirmations made alone over the last `weeks` ISO weeks, the most recent first. */
export async function degradedConfirmations(
  tx: Transaction,
  weeks: number,
): Promise<DegradedConfirmationRow[]> {
  const rows = await tx.execute<{
    week: string;
    id: string;
    action_code: string;
    reason_code: string;
    requested_by: string;
    requested_at: string;
    degraded_confirmed_at: string;
    consumed_at: string | null;
  }>(
    sql`select to_char(r.degraded_confirmed_at at time zone 'UTC', 'IYYY-"W"IW') as week,
               r.id::text as id, r.action_code, r.reason_code,
               r.requested_by_account_id::text as requested_by,
               to_char(r.requested_at at time zone 'UTC', ${ISO_UTC}) as requested_at,
               to_char(r.degraded_confirmed_at at time zone 'UTC', ${ISO_UTC})
                 as degraded_confirmed_at,
               to_char(r.consumed_at at time zone 'UTC', ${ISO_UTC}) as consumed_at
          from backoffice.dual_control_requests r
         where r.state = 'degraded'
           and r.degraded_confirmed_at
               >= date_trunc('week', now() at time zone 'UTC') at time zone 'UTC'
                  - make_interval(weeks => ${weeks - 1}::integer)
         order by r.degraded_confirmed_at desc, r.id`,
  );
  return rows.map((row) => ({
    week: row.week,
    id: row.id,
    actionCode: row.action_code,
    reasonCode: row.reason_code,
    requestedBy: row.requested_by,
    requestedAt: row.requested_at,
    degradedConfirmedAt: row.degraded_confirmed_at,
    consumedAt: row.consumed_at,
  }));
}

/** A 2V request still waiting for its second validation: the predicate of the list, written once. */
const PENDING_DUAL_CONTROL = sql`r.state = 'pending' and r.expires_at > now()`;

/** The pending, unexpired 2V requests, newest first (admin, aal2). */
export async function pendingDualControlIds(
  tx: Transaction,
  limit: number,
): Promise<string[]> {
  const rows = await tx.execute<{ id: string }>(
    sql`select r.id::text as id
          from backoffice.dual_control_requests r
         where ${PENDING_DUAL_CONTROL}
         order by r.requested_at desc, r.id
         limit ${limit}`,
  );
  return rows.map((row) => row.id);
}

/**
 * RUD-01 (E04-Q01): how many 2V requests wait, and since when, at the predicate of the list (admin,
 * aal2: never called for an agent, whose answer is null without a refusal, CA63).
 */
export async function pendingDualControlSummary(
  tx: Transaction,
): Promise<{ pending: number; oldestRequestedAt: string | null }> {
  const [row] = await tx.execute<{
    pending: number;
    oldest: string | null;
  }>(
    sql`select count(*)::integer as pending,
               to_char(min(r.requested_at) at time zone 'UTC', ${ISO_UTC}) as oldest
          from backoffice.dual_control_requests r
         where ${PENDING_DUAL_CONTROL}`,
  );
  return { pending: row?.pending ?? 0, oldestRequestedAt: row?.oldest ?? null };
}

export type AdminRoleGrantRow = {
  accountId: string;
  firstName: string | null;
  grantedBy: string | null;
  grantedByFirstName: string | null;
  grantedAt: string;
};

/** J8S-4 (0142 backoffice.admin_role_grants, admin only): the `admin` role granted in `days` days. */
export async function adminRoleGrants(
  tx: Transaction,
  days: number,
): Promise<AdminRoleGrantRow[]> {
  const rows = await tx.execute<{
    account_id: string;
    first_name: string | null;
    granted_by: string | null;
    granted_by_first_name: string | null;
    granted_at: string;
  }>(
    sql`select g.account_id::text as account_id, g.first_name,
               g.granted_by_account_id::text as granted_by, g.granted_by_first_name,
               to_char(g.occurred_at at time zone 'UTC', ${ISO_UTC}) as granted_at
          from backoffice.admin_role_grants(${days}) g`,
  );
  return rows.map((row) => ({
    accountId: row.account_id,
    firstName: row.first_name,
    grantedBy: row.granted_by,
    grantedByFirstName: row.granted_by_first_name,
    grantedAt: row.granted_at,
  }));
}
