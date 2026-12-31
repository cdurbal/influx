// Data set of the database tests (docs/mvp/18 T2 rule 6, 9.5 D-4): two accounts (A and B) per
// business role, and at least one row in every Lot 0 table except billing.commission_rates,
// which stays EMPTY (T16.3). Synthetic data only, on the reserved `.test` domain (18 §1.3 rule 3).
// Loaded by the migration role after `supabase db reset`; idempotent, so that a local run can be
// repeated. It lives here, NOT in supabase/seed (which feeds staging).
import { createHash, randomBytes } from "node:crypto";
import type postgres from "postgres";

export const BUSINESS_ROLE_NAMES = [
  "advertiser",
  "creator",
  "agent",
  "admin",
] as const;
export type BusinessRoleName = (typeof BUSINESS_ROLE_NAMES)[number];
export type Side = "a" | "b";

const ROLE_DIGIT: Readonly<Record<BusinessRoleName, string>> = {
  advertiser: "1",
  creator: "2",
  agent: "3",
  admin: "4",
};
const SIDE_DIGIT: Readonly<Record<Side, string>> = { a: "a", b: "b" };

/** Fixed, recognisable identifiers: 00000000-0000-4000-8000-0000000002b0 = creator B. */
export function accountIdOf(role: BusinessRoleName, side: Side): string {
  return `00000000-0000-4000-8000-000000000${ROLE_DIGIT[role]}${SIDE_DIGIT[side]}0`;
}

function authUserIdOf(role: BusinessRoleName, side: Side): string {
  return `00000000-0000-4000-9000-000000000${ROLE_DIGIT[role]}${SIDE_DIGIT[side]}0`;
}

/**
 * The French terms of service of the data set, in force on a fresh stack. The publication of the
 * drafts (21 EC-62) closes it on a workstation: the data set then accepts the version in force.
 */
export const TERMS_VERSION_ID = "00000000-0000-4000-8000-00000000ff01";
/**
 * A second version (privacy policy, French), never accepted by the data set: on a fresh stack,
 * the version in force that the insertion probes of T2 accept (expected-rights.ts).
 */
export const PROBE_TERMS_VERSION_ID = "00000000-0000-4000-8000-00000000ff03";
export const OWNERSHIP_ASSIGNMENT_ID = "00000000-0000-4000-8000-00000000ff02";
export const RECOVERY_CODE_ID = "00000000-0000-4000-8000-00000000ff04";
export const ENROLLMENT_TOKEN_ID = "00000000-0000-4000-8000-00000000ff05";
/** Journal line of agent A (0015, RG68: an internal address may request a code): target of the
 * probes of influx_auth. */
export const TRANSACTIONAL_SEND_REFERENCE =
  "00000000-0000-4000-8000-00000000ff06";
/** Fact of the queue line of the data set (0101): lead.created of advertiser A. */
export const OUTBOX_EVENT_ID = "00000000-0000-4000-8000-00000000ff07";
/**
 * A pending dual control request of admin A (0130), never confirmed nor consumed: the row that
 * makes the read of influx_admin observable (18 T2 rule 3). Its expiry passes after a day; it
 * stays pending (no expiry writer before the periodic task).
 */
export const DUAL_CONTROL_REQUEST_ID = "00000000-0000-4000-8000-00000000ff08";
/** An internal invitation of admin A (0131), proposing agent, never accepted. */
export const INTERNAL_INVITATION_ID = "00000000-0000-4000-8000-00000000ff09";
/** A member invitation of agent A (0131), proposing creator, never redeemed. */
export const MEMBER_INVITATION_ID = "00000000-0000-4000-8000-00000000ff0a";
/**
 * The 2V request (0137, privacy.approve_data_request) that approved the execution of the ACCESS
 * request of creator B: requested by admin A, confirmed by admin B, consumed.
 */
export const PRIVACY_DUAL_CONTROL_REQUEST_ID =
  "00000000-0000-4000-8000-00000000ff0b";
/**
 * The active logo rows of advertisers A and B (0204, L2B): rows only, no object in Storage (the
 * database tests never reach Storage).
 */
export const BRAND_LOGO_IDS = {
  a: "00000000-0000-4000-8000-00000000ff0c",
  b: "00000000-0000-4000-8000-00000000ff0d",
} as const;
/**
 * A CLOSED entry of queue 1 per advertiser (0207, L2C): a revision withdrawn, so that no case
 * finds an open entry it did not open (the unique open entry per account).
 */
export const REVIEW_ENTRY_IDS = {
  a: "00000000-0000-4000-8000-00000000ff0e",
  b: "00000000-0000-4000-8000-00000000ff0f",
} as const;
/** The withdrawn revision of each entry above (0207). */
export const FIELD_REVISION_IDS = {
  a: "00000000-0000-4000-8000-00000000ff10",
  b: "00000000-0000-4000-8000-00000000ff11",
} as const;
/**
 * The primary network line of creators A and B (0217, L2D): fixed, so that the exact audience of
 * the data set and the insert templates of T2 can name the line they belong to.
 */
export const CREATOR_SOCIAL_ACCOUNT_IDS = {
  a: "00000000-0000-4000-8000-00000000ff12",
  b: "00000000-0000-4000-8000-00000000ff13",
} as const;

/**
 * The verification rows of creators A and B (0221, L2E commit 05): an APPROVED account request on
 * the primary line, its observed code, a purged evidence row and a revoked badge, all inert (no
 * open request, no holding badge, nothing for the purge task), so that `propre` is observable
 * against account B and no case finds a request or a badge it did not open.
 */
export const VERIFICATION_IDS = {
  request: {
    a: "00000000-0000-4000-8000-00000000ff14",
    b: "00000000-0000-4000-8000-00000000ff15",
  },
  code: {
    a: "00000000-0000-4000-8000-00000000ff16",
    b: "00000000-0000-4000-8000-00000000ff17",
  },
  evidence: {
    a: "00000000-0000-4000-8000-00000000ff18",
    b: "00000000-0000-4000-8000-00000000ff19",
  },
  badge: {
    a: "00000000-0000-4000-8000-00000000ff1a",
    b: "00000000-0000-4000-8000-00000000ff1b",
  },
} as const;

/**
 * 0231 (L2F commit 06): the 2V verification.revoke_badge that withdrew the badge of creator A
 * (VERIFICATION_IDS.badge.a): requested by agent A, confirmed by admin A, consumed, its request of a
 * withdrawal executed, so that T2 finds a row of verification.badge_revocation_requests. Inert.
 */
export const REVOCATION_DUAL_CONTROL_REQUEST_ID =
  "00000000-0000-4000-8000-00000000ff1c";

/**
 * 0232 (L2F commit 07): one UPHELD contest per creator, on his revoked badge (VERIFICATION_IDS.badge),
 * decided by agent B, closed, so that T2 observes `propre` against account B. Inert: no open entry
 * of queue 5.
 */
export const DISPUTE_IDS = {
  a: "00000000-0000-4000-8000-00000000ff1d",
  b: "00000000-0000-4000-8000-00000000ff1e",
} as const;

/**
 * 0233 (L2F commit 08): one CONFIRMED entry of queue 6 per creator, on his revoked badge
 * (VERIFICATION_IDS.badge), decided by agent B, closed, so that T2 finds a row agent and admin read.
 * Inert: no open entry of queue 6.
 */
export const IDENTIFIER_CHANGE_IDS = {
  a: "00000000-0000-4000-8000-00000000ff1f",
  b: "00000000-0000-4000-8000-00000000ff20",
} as const;

/**
 * 0242 (L2G commit 02): one PURGED visual per creator (withdrawn, its object removed: rows only, no
 * object in Storage) and one statement of RG83 on it, so that T2 observes `propre` against account
 * B. Inert: no place held, nothing for queue 3 nor for the purge task.
 */
export const PORTFOLIO_IDS = {
  item: {
    a: "00000000-0000-4000-8000-00000000ff21",
    b: "00000000-0000-4000-8000-00000000ff22",
  },
  declaration: {
    a: "00000000-0000-4000-8000-00000000ff23",
    b: "00000000-0000-4000-8000-00000000ff24",
  },
} as const;

/**
 * 0243 (L2G commit 03): one WITHDRAWN entry of queue 2 per creator and one withdrawn revision on it,
 * so that T2 observes `propre` against account B. Inert: closed, nothing open in queue 2.
 */
export const CREATOR_REVIEW_IDS = {
  entry: {
    a: "00000000-0000-4000-8000-00000000ff25",
    b: "00000000-0000-4000-8000-00000000ff26",
  },
  revision: {
    a: "00000000-0000-4000-8000-00000000ff27",
    b: "00000000-0000-4000-8000-00000000ff28",
  },
} as const;

/**
 * 0303 (L3B commit 02): one DRAFT campaign per advertiser, with one row in each of its nine lists,
 * so that T2 observes `propre` against account B. Inert: a draft is in no queue and seen by nobody
 * but its brand.
 */
export const CAMPAIGN_IDS = {
  a: "00000000-0000-4000-8000-00000000ff29",
  b: "00000000-0000-4000-8000-00000000ff2a",
} as const;

/**
 * 0307 (L3C commit 02): one WITHDRAWN entry of queue 7 per draft campaign, so that T2 observes
 * `propre` for the brand and the read of agent and admin. Inert: closed, in no queue.
 */
export const CAMPAIGN_REVIEW_IDS = {
  a: "00000000-0000-4000-8000-00000000ff2b",
  b: "00000000-0000-4000-8000-00000000ff2c",
} as const;

/**
 * 0308 (L3C commit 03): one snapshot of campaign B, naming its withdrawn entry, so that T2 observes the
 * read of agent and admin. Inert: never the current snapshot of the draft campaign B (campaign A
 * keeps none, the tests of the publication count its versions).
 */
export const CAMPAIGN_SNAPSHOT_ID_B = "00000000-0000-4000-8000-00000000ff2d";

/**
 * 0309 (L3C commit 04): one intervention on campaign B (its creation by agent B), so that T2 observes
 * the read of agent and admin. Inert: the lifecycle tests count the interventions of campaign A or of
 * the campaigns they create.
 */
export const CAMPAIGN_INTERVENTION_ID_B =
  "00000000-0000-4000-8000-00000000ff2e";

/**
 * 0316 (L3E commit 03): one inert search of advertiser A (a fixed past instant, outside every bucket)
 * serving creator A with two reasons, its exposure, one shortlist of advertiser A holding creator A,
 * and one counter row, so that T2 finds a row in each table of the journal; 0323 (L3F commit 03): one
 * opening of creator A from that search. Append-only: inserted once.
 */
export const SEARCH_QUERY_ID_A = "00000000-0000-4000-8000-00000000ff2f";
export const SHORTLIST_ID_A = "00000000-0000-4000-8000-00000000ff30";

/**
 * 0317 (L3E commit 04): one LIFTED block between advertiser B and creator B, posed by the brand under
 * the reason `dataset_probe` (the only reason of the stack: the migration loads none), so that T2 finds
 * a row in each table of matching. Lifted, it excludes nothing from any feed.
 */
export const PARTY_BLOCK_ID_B = "00000000-0000-4000-8000-00000000ff31";
export const DATASET_BLOCK_REASON = "dataset_probe";

/**
 * 0340 (RUG fix-7, D99): one PURGED photo per draft campaign (withdrawn, its object removed: rows only,
 * no object in Storage), so that T2 observes `propre` against account B. Inert: no place held, nothing
 * for the purge task.
 */
export const CAMPAIGN_PHOTO_IDS = {
  a: "00000000-0000-4000-8000-00000000ff32",
  b: "00000000-0000-4000-8000-00000000ff33",
} as const;

/**
 * 0401 (L4A line 01): one WITHDRAWN brand contact request of advertiser B towards creator B, without
 * campaign, and the counter of its year, so that T2 finds a row in matching.introductions and in
 * matching.reference_counters. Withdrawn, it holds no active pair and reveals nothing.
 */
export const INTRODUCTION_ID_B = "00000000-0000-4000-8000-00000000ff34";
export const INTRODUCTION_REFERENCE_B = "MER-2025-000001";

/**
 * 0402 (L4A line 02): one WITHDRAWN application of creator A to the draft campaign of advertiser A,
 * so that the submissions have an introduction of pair A. Withdrawn, it counts in no cap, holds no
 * active pair and reveals nothing.
 */
export const INTRODUCTION_ID_A = "00000000-0000-4000-8000-00000000ff35";
export const INTRODUCTION_REFERENCE_A = "MER-2025-000002";

/**
 * 0402: the submissions of the data set, so that T2 observes `propre` for both members: creator A's
 * application and advertiser A's contact request on INTRODUCTION_ID_A, advertiser B's contact
 * request on INTRODUCTION_ID_B; each with one format.
 */
export const SUBMISSION_IDS = {
  creatorA: "00000000-0000-4000-8000-00000000ff36",
  advertiserA: "00000000-0000-4000-8000-00000000ff37",
  advertiserB: "00000000-0000-4000-8000-00000000ff38",
} as const;

/**
 * 0403 (L4A line 03): one REVEALED proposal of agent A between advertiser A and creator B on the
 * campaign of advertiser A (it holds that active triplet), and its deal, moved once to negotiating
 * by agent A with an amount and a reason, so that T2 finds a row in billing.deals and in
 * billing.deal_field_changes (written by the journal trigger).
 */
export const INTRODUCTION_ID_REVEALED = "00000000-0000-4000-8000-00000000ff39";
export const INTRODUCTION_REFERENCE_REVEALED = "MER-2025-000003";
export const INTRODUCTION_REVEALED_AT = "2025-12-03T00:00:00Z";
export const DEAL_ID = "00000000-0000-4000-8000-00000000ff3a";

/**
 * 0404 (L4A line 04): the conversation of the revealed proposal (adv A, creator B, agent A as its
 * three participants) and a direct exchange of creator A with INFLUXX (creator A alone), so that T2
 * finds a conversation and an own participant row for each member context, A or B.
 */
export const CONVERSATION_IDS = {
  revealed: "00000000-0000-4000-8000-00000000ff3b",
  directCreatorA: "00000000-0000-4000-8000-00000000ff3c",
} as const;
export const CONVERSATION_PARTICIPANT_IDS = {
  revealedAdvertiserA: "00000000-0000-4000-8000-00000000ff3d",
  revealedCreatorB: "00000000-0000-4000-8000-00000000ff3e",
  revealedAgentA: "00000000-0000-4000-8000-00000000ff3f",
  directCreatorA: "00000000-0000-4000-8000-00000000ff40",
  // 0405 (L4A line 05): admin A, an agent participant of the revealed conversation, so that T2 finds
  // an admin context that may write a message (EC-L4A-05-1)
  revealedAdminA: "00000000-0000-4000-8000-00000000ff41",
} as const;

/**
 * 0405 (L4A line 05): one message in each channel of the revealed conversation (its system opening,
 * a common message of advertiser A that makes it active, a private message of each party) and the
 * system opening of the direct exchange of creator A, in its private channel (it stays open); three
 * cursors, one per member context. The activity rows are written by the trigger.
 */
export const MESSAGE_IDS = {
  revealedOpened: "00000000-0000-4000-8000-00000000ff42",
  revealedCommon: "00000000-0000-4000-8000-00000000ff43",
  revealedAdvertiserPrivate: "00000000-0000-4000-8000-00000000ff44",
  revealedCreatorPrivate: "00000000-0000-4000-8000-00000000ff45",
  directOpened: "00000000-0000-4000-8000-00000000ff46",
} as const;

/**
 * 0406 (L4A line 06): the reveal confirmation of advertiser A on the revealed proposal, its queue line
 * skipped (never claimed by a worker test) and its journal line queued, so that T2 finds a journal
 * row for an agent or an admin to read.
 */
export const INTRODUCTION_EMAIL_ID = "00000000-0000-4000-8000-00000000ff47";

/**
 * 0431 (L4E line 01): one CONSUMED authorisation of a renewal on pair A (the withdrawn application of
 * INTRODUCTION_ID_A, its own consumer), inert for every door, so that T2 finds a row in
 * matching.proposal_renewals.
 */
export const PROPOSAL_RENEWAL_ID = "00000000-0000-4000-8000-00000000ff48";

/** 0402: a pitch of a submission, within its 120 to 2 000 characters (04 §5.6). */
export const DATASET_PITCH =
  "A T2 pitch of the data set, long enough for the hundred and twenty characters a submission " +
  "requires before it is ever written down.";

/**
 * 0413 (SAA-01): one INERT disconnected OAuth connection per creator on their primary line, plus
 * one inert history row, one expired/consumed oauth_state and one inert vault row (on B), so that
 * T2 observes `propre` on social.connections and finds >= 1 row in every social table.
 */
export const SOCIAL_CONNECTION_IDS = {
  a: "00000000-0000-4000-8000-00000000ff34",
  b: "00000000-0000-4000-8000-00000000ff35",
} as const;

/**
 * 0414 (SAA-02): inert content item ids (one per creator's inert connection), paired with one
 * metric snapshot, one sync_job, one account_snapshot, one demographics_snapshot and one quota
 * bucket so T2 observes `propre` on creator-readable snapshot tables and finds >= 1 row in all
 * six 0414 tables.
 */
export const SOCIAL_CONTENT_ITEM_IDS = {
  a: "00000000-0000-4000-8000-00000000ff36",
  b: "00000000-0000-4000-8000-00000000ff37",
} as const;

export function isInternalRole(role: BusinessRoleName): boolean {
  return role === "agent" || role === "admin";
}

/** 0104: declared_status is NOT NULL; an advertiser is business by construction (05 RG22). */
function declaredStatusOf(role: BusinessRoleName): "individual" | "business" {
  return role === "creator" ? "individual" : "business";
}

export type DataSetAccount = {
  id: string;
  role: BusinessRoleName;
  side: Side;
  /** Raw session identifier (the cookie value) and its SHA-256, stored in identity.sessions. */
  sessionToken: Buffer;
  sessionTokenHash: Buffer;
};

export type DataSet = {
  accounts: Readonly<
    Record<BusinessRoleName, Readonly<Record<Side, DataSetAccount>>>
  >;
};

async function insertAccount(
  tx: postgres.TransactionSql,
  role: BusinessRoleName,
  side: Side,
): Promise<void> {
  const id = accountIdOf(role, side);
  await tx`
    insert into identity.accounts
      (id, auth_user_id, email, email_verified_at, country_code, preferred_language,
       display_name, is_adult_attested, adult_attested_at, declared_status)
    values (${id}, ${authUserIdOf(role, side)}, ${`t2-${role}-${side}@example.test`}, now(),
            'FR', 'fr', ${`T2 ${role} ${side}`}, true, now(),
            ${declaredStatusOf(role)}::identity.declared_status)
    on conflict do nothing`;
  await tx`
    insert into identity.account_roles (account_id, role)
    values (${id}, ${role}::identity.account_role)
    on conflict do nothing`;
  if (isInternalRole(role)) {
    // A pinned TOTP factor (0012, G-1 point 1): without it, influx_auth may open no
    // backoffice session for the account (C6-2).
    await tx`
      insert into identity.agent_profiles
        (account_id, first_name, activated_at, mfa_enrolled_at, mfa_factor_id)
      values (${id}, ${`T2${role}${side}`}, now(), now(),
              ${`00000000-0000-4000-a000-000000000${ROLE_DIGIT[role]}${SIDE_DIGIT[side]}0`})
      on conflict do nothing`;
  } else {
    // The French terms of service IN FORCE: TERMS_VERSION_ID on a fresh stack, or the draft
    // published since on a workstation (21 EC-62), which closes it. Inserted once only: the
    // trigger of 0005 refuses a version no longer in force even when the row already exists.
    const acceptanceId = `00000000-0000-4000-8000-00000000${ROLE_DIGIT[role]}${SIDE_DIGIT[side]}01`;
    await tx`
      insert into identity.terms_acceptances
        (id, account_id, terms_version_id, content_hash, channel, locale)
      select ${acceptanceId}, ${id}, v.id, '\\x00'::bytea, 'signup', 'fr'
        from identity.terms_versions v
       where v.document_kind = 'terms_of_service' and v.locale = 'fr'
         and v.effective_to is null and v.effective_from <= now()
         and not exists (select 1 from identity.terms_acceptances a
                          where a.id = ${acceptanceId})`;
    await tx`
      insert into identity.consent_events (id, account_id, purpose, granted, source)
      values (${`00000000-0000-4000-8000-00000000${ROLE_DIGIT[role]}${SIDE_DIGIT[side]}02`},
              ${id}, 'marketing_email', true, 'signup_form')
      on conflict do nothing`;
  }
}

/** A fresh session per load: sessions expire, and a test needs the raw token. */
async function insertSession(
  tx: postgres.TransactionSql,
  role: BusinessRoleName,
  side: Side,
): Promise<DataSetAccount> {
  const sessionToken = randomBytes(32);
  const sessionTokenHash = createHash("sha256").update(sessionToken).digest();
  const internal = isInternalRole(role);
  // Dates, aal and the first second-factor proof are computed by identity.prepare_session()
  // (0012, EC-29): only the columns influx_auth may write are given.
  await tx`
    insert into identity.sessions
      (token_hash, account_id, surface, mfa_method, user_agent_summary)
    values (${sessionTokenHash}, ${accountIdOf(role, side)},
            ${internal ? "backoffice" : "member"}::identity.session_surface,
            ${internal ? "totp" : null}::identity.mfa_method,
            ${internal ? "firefox.linux" : "safari.ios"})`;
  return {
    id: accountIdOf(role, side),
    role,
    side,
    sessionToken,
    sessionTokenHash,
  };
}

export async function loadDataSet(migration: postgres.Sql): Promise<DataSet> {
  return migration.begin(async (tx) => {
    await tx`
      insert into identity.terms_versions
        (id, document_kind, locale, version_label, content_uri, content_hash,
         requires_acceptance, published_at, effective_from, content)
      values (${TERMS_VERSION_ID}, 'terms_of_service', 'fr', 't2-test',
              'https://example.test/terms/t2', sha256('t2'::bytea), true, now(), now(), 't2')
      on conflict do nothing`;
    await tx`
      insert into identity.terms_versions
        (id, document_kind, locale, version_label, content_uri, content_hash,
         requires_acceptance, published_at, effective_from, content)
      values (${PROBE_TERMS_VERSION_ID}, 'privacy_policy', 'fr', 't2-probe',
              'https://example.test/privacy/t2', sha256('t2-probe'::bytea), false, now(), now(),
              't2-probe')
      on conflict do nothing`;

    const accounts = {} as Record<
      BusinessRoleName,
      Record<Side, DataSetAccount>
    >;
    for (const role of BUSINESS_ROLE_NAMES) {
      for (const side of ["a", "b"] as const) {
        await insertAccount(tx, role, side);
      }
    }
    for (const role of BUSINESS_ROLE_NAMES) {
      accounts[role] = {
        a: await insertSession(tx, role, "a"),
        b: await insertSession(tx, role, "b"),
      };
    }

    await tx`
      insert into backoffice.ownership_assignments (id, account_id, agent_account_id, reason_code)
      values (${OWNERSHIP_ASSIGNMENT_ID}, ${accountIdOf("advertiser", "a")},
              ${accountIdOf("agent", "a")}, 'test_data_set')
      on conflict do nothing`;

    // One row in each table of the second factor, the throttle and the journal (0013 to 0015),
    // so that T2 sees a refusal and not an empty table (18 T2 rule 3).
    await tx`
      insert into identity.mfa_recovery_codes (id, account_id, batch_id, code_hash)
      values (${RECOVERY_CODE_ID}, ${accountIdOf("agent", "a")}, ${RECOVERY_CODE_ID},
              sha256('t2-recovery-code'::bytea))
      on conflict do nothing`;
    await tx`
      insert into identity.mfa_enrollment_tokens (id, account_id, token_hash, expires_at)
      values (${ENROLLMENT_TOKEN_ID}, ${accountIdOf("agent", "b")},
              sha256('t2-enrollment-token'::bytea), now() + interval '72 hours')
      on conflict do nothing`;
    await tx`
      insert into identity.totp_replay_guards (account_id, code_hmac)
      values (${accountIdOf("admin", "a")}, sha256('t2-totp'::bytea))
      on conflict do nothing`;
    await tx`
      insert into identity.auth_request_throttle (scope, scope_key_hash, window_code)
      values ('code_request_email', sha256('t2-throttle'::bytea), '1h')
      on conflict do nothing`;
    await tx`
      insert into leads.transactional_sends (reference, email_code, priority, account_id, locale)
      values (${TRANSACTIONAL_SEND_REFERENCE}, 'auth.login_code', 'p0',
              ${accountIdOf("agent", "a")}, 'fr')
      on conflict do nothing`;

    // One row in each table of the Lot 1 migrations (0101, 0105, 0106; 0103 loads its own keys).
    // Both advertisers hold a profile, so that `propre` is observable against account B.
    for (const side of ["a", "b"] as const) {
      await tx`
        insert into profiles.advertiser_profiles (account_id, legal_name)
        values (${accountIdOf("advertiser", side)}, ${`T2 brand ${side}`})
        on conflict do nothing`;
    }

    // One row per advertiser in each table of the full brand profile (0202, L2B), so that
    // `propre` is observable against account B; the T2 insert templates add other codes to A.
    const brandRows = {
      a: {
        sector: "beauty_personal_care",
        market: "FR",
        language: "fr",
        topic: "beauty",
        network: "instagram",
        format: "instagram_reel",
        audience: "FR",
        right: "organic_repost",
      },
      b: {
        sector: "fashion_accessories",
        market: "GB",
        language: "en",
        topic: "fashion",
        network: "tiktok",
        format: "tiktok_video",
        audience: "BE",
        right: "media_buy",
      },
    } as const;
    for (const side of ["a", "b"] as const) {
      const account = accountIdOf("advertiser", side);
      const rows = brandRows[side];
      await tx`
        insert into profiles.advertiser_secondary_sectors (account_id, slot, sector_code)
        values (${account}, 1, ${rows.sector}) on conflict do nothing`;
      await tx`
        insert into profiles.advertiser_target_markets (account_id, slot, country_code)
        values (${account}, 1, ${rows.market}) on conflict do nothing`;
      await tx`
        insert into profiles.advertiser_working_languages (account_id, language_code)
        values (${account}, ${rows.language}) on conflict do nothing`;
      await tx`
        insert into profiles.advertiser_topics (account_id, slot, topic_code)
        values (${account}, 1, ${rows.topic}) on conflict do nothing`;
      await tx`
        insert into profiles.advertiser_networks (account_id, network_code)
        values (${account}, ${rows.network}) on conflict do nothing`;
      await tx`
        insert into profiles.advertiser_formats (account_id, format_code)
        values (${account}, ${rows.format}) on conflict do nothing`;
      await tx`
        insert into profiles.advertiser_audience_countries (account_id, slot, country_code)
        values (${account}, 1, ${rows.audience}) on conflict do nothing`;
      await tx`
        insert into profiles.advertiser_usage_rights (account_id, usage_right_code)
        values (${account}, ${rows.right}) on conflict do nothing`;
      await tx`
        insert into profiles.advertiser_contact_details
          (account_id, contact_first_name, contact_email, contact_phone)
        values (${account}, ${`T2 contact ${side}`}, ${`t2-contact-${side}@example.test`},
                '+33100000000')
        on conflict do nothing`;
      // 0204: an active logo row per advertiser, and the Storage usage of the previous UTC day
      // (today's quota of the tests stays whole)
      await tx`
        insert into profiles.brand_logo_objects
          (id, account_id, state, received_bytes, byte_size, width, height, activated_at)
        values (${BRAND_LOGO_IDS[side]}, ${account}, 'active', 40000, 20000, 512, 512, now())
        on conflict do nothing`;
      await tx`
        insert into profiles.storage_daily_usage
          (account_id, bucket_id, usage_day, upload_count, received_bytes)
        values (${account}, 'brand-logo', (now() at time zone 'UTC')::date - 1, 1, 40000)
        on conflict do nothing`;
      // 0207: a closed entry of queue 1 and its withdrawn revision per advertiser
      await tx`
        insert into profiles.advertiser_review_entries (id, account_id, kind, state, closed_at)
        values (${REVIEW_ENTRY_IDS[side]}, ${account}, 'revision', 'withdrawn', now())
        on conflict do nothing`;
      await tx`
        insert into profiles.profile_field_revisions
          (id, account_id, field_code, proposed_value, status, advertiser_review_entry_id,
           closed_at)
        values (${FIELD_REVISION_IDS[side]}, ${account}, 'advertiser.presentation',
                '"T2 presentation"'::jsonb, 'withdrawn', ${REVIEW_ENTRY_IDS[side]}, now())
        on conflict do nothing`;
    }
    // 0303 (L3B): a draft campaign per advertiser and one row in each of its lists, so that
    // `propre` is observable against account B; the T2 insert templates add other codes to A.
    const campaignRows = {
      a: {
        network: "instagram",
        format: "instagram_reel",
        country: "FR",
        language: "fr",
        band: "micro",
        age: "25_34",
        topic: "beauty",
        item: "motivation_message",
      },
      b: {
        network: "tiktok",
        format: "tiktok_video",
        country: "GB",
        language: "en",
        band: "mid",
        age: "18_24",
        topic: "fashion",
        item: "availability",
      },
    } as const;
    for (const side of ["a", "b"] as const) {
      const campaign = CAMPAIGN_IDS[side];
      const rows = campaignRows[side];
      await tx`
        insert into campaigns.campaigns (id, advertiser_account_id, title)
        values (${campaign}, ${accountIdOf("advertiser", side)}, ${`T2 campaign ${side}`})
        on conflict do nothing`;
      await tx`
        insert into campaigns.campaign_key_messages (campaign_id, position, body)
        values (${campaign}, 1, ${`T2 key message ${side}`}) on conflict do nothing`;
      await tx`
        insert into campaigns.campaign_deliverables
          (campaign_id, slot, network_code, format_code, quantity)
        values (${campaign}, 1, ${rows.network}, ${rows.format}, 1) on conflict do nothing`;
      await tx`
        insert into campaigns.campaign_usage_territories (campaign_id, slot, country_code)
        values (${campaign}, 1, ${rows.country}) on conflict do nothing`;
      await tx`
        insert into campaigns.campaign_audience_countries (campaign_id, slot, country_code)
        values (${campaign}, 1, ${rows.country}) on conflict do nothing`;
      await tx`
        insert into campaigns.campaign_audience_languages (campaign_id, language_code)
        values (${campaign}, ${rows.language}) on conflict do nothing`;
      await tx`
        insert into campaigns.campaign_audience_bands (campaign_id, audience_band_code)
        values (${campaign}, ${rows.band}) on conflict do nothing`;
      // 0307 (L3C): a withdrawn entry of queue 7 (CAMPAIGN_REVIEW_IDS), inert
      await tx`
        insert into campaigns.campaign_review_entries
          (id, campaign_id, advertiser_account_id, state, closed_at)
        values (${CAMPAIGN_REVIEW_IDS[side]}, ${campaign}, ${accountIdOf("advertiser", side)},
                'withdrawn', now() + interval '1 second')
        on conflict do nothing`;
      // 0308 (L3C): an inert snapshot of campaign B (CAMPAIGN_SNAPSHOT_ID_B)
      if (side === "b") {
        await tx`
          insert into campaigns.campaign_published_snapshots
            (id, campaign_id, version, payload, content_hash, published_at,
             published_by_account_id, review_entry_id)
          values (${CAMPAIGN_SNAPSHOT_ID_B}, ${campaign}, 1, '{}'::jsonb,
                  sha256(convert_to('{}', 'UTF8')), now(), ${accountIdOf("agent", "b")},
                  ${CAMPAIGN_REVIEW_IDS[side]})
          on conflict do nothing`;
        // 0309 (L3C): an inert intervention of campaign B (CAMPAIGN_INTERVENTION_ID_B)
        await tx`
          insert into campaigns.agent_interventions
            (id, campaign_id, advertiser_account_id, kind, new_value, reason_code,
             agent_account_id)
          values (${CAMPAIGN_INTERVENTION_ID_B}, ${campaign}, ${accountIdOf("advertiser", side)},
                  'created', '{}'::jsonb, 'brand_request', ${accountIdOf("agent", "b")})
          on conflict do nothing`;
      }
      await tx`
        insert into campaigns.campaign_audience_age_bands (campaign_id, age_band_code)
        values (${campaign}, ${rows.age}) on conflict do nothing`;
      await tx`
        insert into campaigns.campaign_topics (campaign_id, slot, topic_code)
        values (${campaign}, 1, ${rows.topic}) on conflict do nothing`;
      await tx`
        insert into campaigns.campaign_requested_items (campaign_id, slot, item_code)
        values (${campaign}, 1, ${rows.item}) on conflict do nothing`;
      // 0340 (RUG fix-7): a purged photo of the draft (CAMPAIGN_PHOTO_IDS), inert
      await tx`
        insert into campaigns.campaign_photos
          (id, campaign_id, advertiser_account_id, state, received_bytes, byte_size, width, height,
           checksum, exif_stripped, stored_at, withdrawn_at, retention_due_at, purge_requested_at,
           purged_at)
        values (${CAMPAIGN_PHOTO_IDS[side]}, ${campaign}, ${accountIdOf("advertiser", side)},
                'purged', 40000, 20000, 1080, 1350,
                encode(sha256(${`t2-campaign-photo-${side}`}::bytea), 'hex'), true, now(), now(),
                now(), now(), now())
        on conflict do nothing`;
    }
    // 0216 (L2D): the storefront of each creator and one row in each of its lists, so that
    // `propre` is observable against account B; the T2 insert templates add other codes to A.
    // Fixed aliases, in the alphabet of profiles.new_creator_alias() (a stack that ran the reprise
    // of 0216 after the data set keeps the drawn ones).
    const creatorRows = {
      a: {
        alias: "ZZZZ22",
        topic: "beauty",
        language: "fr",
        tone: "educational",
        format: "instagram_reel",
        right: "organic_repost",
      },
      b: {
        alias: "ZZZZ23",
        topic: "fashion",
        language: "en",
        tone: "humorous",
        format: "tiktok_video",
        right: "media_buy",
      },
    } as const;
    for (const side of ["a", "b"] as const) {
      const account = accountIdOf("creator", side);
      const rows = creatorRows[side];
      await tx`
        insert into profiles.creator_public_profiles
          (account_id, alias, residence_country_code, headline)
        values (${account}, ${rows.alias}, 'FR', ${`T2 headline ${side}`})
        on conflict do nothing`;
      await tx`
        insert into profiles.creator_topics (account_id, slot, topic_code)
        values (${account}, 1, ${rows.topic}) on conflict do nothing`;
      await tx`
        insert into profiles.creator_publication_languages (account_id, slot, language_code)
        values (${account}, 1, ${rows.language}) on conflict do nothing`;
      await tx`
        insert into profiles.creator_tones (account_id, slot, tone_code)
        values (${account}, 1, ${rows.tone}) on conflict do nothing`;
      await tx`
        insert into profiles.creator_formats (account_id, format_code)
        values (${account}, ${rows.format}) on conflict do nothing`;
      await tx`
        insert into profiles.creator_usage_rights (account_id, usage_right_code, inclusion)
        values (${account}, ${rows.right}, 'included') on conflict do nothing`;
    }
    // 0314 (L3D): one inert read of the feed by creator A, at a fixed past instant (outside the
    // 60 s and 24 h of the bucket of the account; append-only: inserted once)
    await tx`
      insert into search.creator_campaign_reads
        (creator_account_id, kind, feed_sort, feed_page, outcome, read_at)
      select ${accountIdOf("creator", "a")}, 'feed', 'recent', 1, 'served', '2026-01-01T00:00:00Z'
       where not exists (select 1 from search.creator_campaign_reads
                          where creator_account_id = ${accountIdOf("creator", "a")}
                            and read_at = '2026-01-01T00:00:00Z')`;
    // 0316 (L3E): one inert search of advertiser A serving creator A (SEARCH_QUERY_ID_A), its two
    // fallback reasons, the exposure of creator A, a shortlist (SHORTLIST_ID_A) and a counter row
    await tx`
      insert into search.search_queries
        (id, account_id, actor_role, view_mode, outcome, filters, sort_code, facet_config_version,
         result_count, page_reached, created_at)
      values (${SEARCH_QUERY_ID_A}, ${accountIdOf("advertiser", "a")}, 'advertiser',
              'advertiser_anonymous', 'served', '{"F1": "beauty"}'::jsonb, 'default',
              (select min(version) from search.facet_config_versions), 5, 1,
              '2026-01-01T00:00:00Z')
      on conflict do nothing`;
    await tx`
      insert into search.search_impressions (search_query_id, creator_account_id, rank)
      values (${SEARCH_QUERY_ID_A}, ${accountIdOf("creator", "a")}, 1)
      on conflict do nothing`;
    await tx`
      insert into search.impression_reasons
        (search_query_id, creator_account_id, reason_code, position, reason_params)
      values (${SEARCH_QUERY_ID_A}, ${accountIdOf("creator", "a")}, 'primary_topic', 1,
              '{"topic": "beauty"}'::jsonb),
             (${SEARCH_QUERY_ID_A}, ${accountIdOf("creator", "a")}, 'main_audience', 2,
              '{"country": "FR", "shareBand": "ge_80"}'::jsonb)
      on conflict do nothing`;
    await tx`
      insert into search.creator_exposures (creator_account_id, first_page_at)
      values (${accountIdOf("creator", "a")}, '2026-01-01T00:00:00Z')
      on conflict do nothing`;
    await tx`
      insert into search.shortlists (id, advertiser_account_id, name, created_at)
      values (${SHORTLIST_ID_A}, ${accountIdOf("advertiser", "a")}, 'T2 shortlist A',
              '2026-01-01T00:00:00Z')
      on conflict do nothing`;
    await tx`
      insert into search.shortlist_items (shortlist_id, creator_account_id, added_at)
      values (${SHORTLIST_ID_A}, ${accountIdOf("creator", "a")}, '2026-01-01T00:00:00Z')
      on conflict do nothing`;
    await tx`
      insert into search.supply_counters
        (snapshot_on, dimension, dimension_value, published_profiles_count,
         searchable_profiles_count, computed_at)
      values ('2026-01-01', 'global', '*', 0, 0, '2026-01-01T00:00:00Z')
      on conflict do nothing`;
    // 0323 (L3F): one inert opening of creator A by advertiser A from that search, at the same fixed
    // past instant (outside the 24 h of the bucket; append-only: inserted once)
    await tx`
      insert into search.profile_openings
        (account_id, outcome, creator_account_id, search_query_id, created_at)
      select ${accountIdOf("advertiser", "a")}, 'served', ${accountIdOf("creator", "a")},
             ${SEARCH_QUERY_ID_A}, '2026-01-01T00:00:00Z'
       where not exists (select 1 from search.profile_openings
                          where account_id = ${accountIdOf("advertiser", "a")}
                            and created_at = '2026-01-01T00:00:00Z')`;
    // 0325 (L3F): one inert request of advertiser A for a selection, at the same fixed past instant
    // (outside the 24 h of its bound; inserted once)
    await tx`
      insert into search.selection_requests
        (advertiser_account_id, filters, language, sla_due_at, created_at)
      select ${accountIdOf("advertiser", "a")}, '{}'::jsonb, 'fr', '2026-01-02T00:00:00Z',
             '2026-01-01T00:00:00Z'
       where not exists (select 1 from search.selection_requests
                          where advertiser_account_id = ${accountIdOf("advertiser", "a")}
                            and created_at = '2026-01-01T00:00:00Z')`;
    // 0338 (RUD-08): that request joined a shortlist holding creator A, frozen in first place (the
    // agents read a row of search.selection_request_creators, T2); inserted once
    await tx`
      update search.selection_requests set selection_joined = true
       where advertiser_account_id = ${accountIdOf("advertiser", "a")}
         and created_at = '2026-01-01T00:00:00Z'
         and not selection_joined`;
    await tx`
      insert into search.selection_request_creators (request_id, creator_account_id, position)
      select r.id, ${accountIdOf("creator", "a")}, 1
        from search.selection_requests r
       where r.advertiser_account_id = ${accountIdOf("advertiser", "a")}
         and r.created_at = '2026-01-01T00:00:00Z'
      on conflict do nothing`;
    // 0329 (L3G): one inert prefill of agent A on the draft campaign of advertiser A, at the same
    // fixed past instant (beyond the 24 h of the door; append-only: inserted once)
    await tx`
      insert into search.campaign_prefills (account_id, campaign_id, proposed, created_at)
      select ${accountIdOf("agent", "a")}, ${CAMPAIGN_IDS.a}, '{"F1": "fashion"}'::jsonb,
             '2026-01-01T00:00:00Z'
       where not exists (select 1 from search.campaign_prefills
                          where account_id = ${accountIdOf("agent", "a")}
                            and created_at = '2026-01-01T00:00:00Z')`;
    // 0317 (L3E): one reason and one lifted block of the pair (advertiser B, creator B)
    await tx`
      insert into matching.block_reasons (code, label_key, available_to_side)
      values (${DATASET_BLOCK_REASON}, ${`block.reason.${DATASET_BLOCK_REASON}`}, 'any')
      on conflict do nothing`;
    await tx`
      insert into matching.party_blocks
        (id, advertiser_account_id, creator_account_id, blocked_by_account_id, blocked_by_side,
         reason_code, created_at)
      values (${PARTY_BLOCK_ID_B}, ${accountIdOf("advertiser", "b")}, ${accountIdOf("creator", "b")},
              ${accountIdOf("advertiser", "b")}, 'advertiser', ${DATASET_BLOCK_REASON},
              '2026-01-01T00:00:00Z')
      on conflict do nothing`;
    await tx`
      update matching.party_blocks
         set lifted_at = '2026-01-02T00:00:00Z',
             lifted_by_account_id = ${accountIdOf("advertiser", "b")}
       where id = ${PARTY_BLOCK_ID_B} and lifted_at is null`;
    // 0401 (L4A): one withdrawn introduction of the pair (advertiser B, creator B), and its counter
    await tx`
      insert into matching.introductions
        (id, reference, origin, advertiser_account_id, creator_account_id,
         advertiser_country_at_intro, creator_country_at_intro, status, sla_due_at, created_at,
         updated_at, withdrawn_by_side)
      values (${INTRODUCTION_ID_B}, ${INTRODUCTION_REFERENCE_B}, 'brand_contact_request',
              ${accountIdOf("advertiser", "b")}, ${accountIdOf("creator", "b")}, 'FR', 'FR',
              'withdrawn', '2025-12-02T00:00:00Z', '2025-12-01T00:00:00Z', '2025-12-01T00:00:00Z',
              'advertiser')
      on conflict do nothing`;
    await tx`
      insert into matching.reference_counters (year, last_value) values (2025, 1)
      on conflict do nothing`;
    // 0402 (L4A): one withdrawn application of pair A, its counter raised to 2
    await tx`
      insert into matching.introductions
        (id, reference, origin, advertiser_account_id, creator_account_id, campaign_id,
         advertiser_country_at_intro, creator_country_at_intro, status, sla_due_at, created_at,
         updated_at, withdrawn_by_side)
      values (${INTRODUCTION_ID_A}, ${INTRODUCTION_REFERENCE_A}, 'creator_application',
              ${accountIdOf("advertiser", "a")}, ${accountIdOf("creator", "a")}, ${CAMPAIGN_IDS.a},
              'FR', 'FR', 'withdrawn', '2025-12-02T00:00:00Z', '2025-12-01T00:00:00Z',
              '2025-12-01T00:00:00Z', 'creator')
      on conflict do nothing`;
    await tx`
      insert into matching.reference_counters (year, last_value) values (2025, 2)
      on conflict (year) do update
        set last_value = greatest(matching.reference_counters.last_value, 2)`;
    // 0403 (L4A): one revealed proposal (adv A, creator B, campaign A), its counter raised to 3, its
    // deal born open, then moved to negotiating by agent A (the journal writes its lines)
    await tx`
      insert into matching.introductions
        (id, reference, origin, origin_reason, advertiser_account_id, creator_account_id,
         campaign_id, owner_agent_id, advertiser_country_at_intro, creator_country_at_intro,
         advertiser_terms_version_id, creator_terms_version_id, advertiser_accepted_at,
         creator_accepted_at, identity_revealed_at, status, created_at, updated_at)
      select ${INTRODUCTION_ID_REVEALED}, ${INTRODUCTION_REFERENCE_REVEALED}, 'influx_proposal',
             'A T2 proposal of the data set, revealed', ${accountIdOf("advertiser", "a")},
             ${accountIdOf("creator", "b")}, ${CAMPAIGN_IDS.a}, ${accountIdOf("agent", "a")},
             'FR', 'FR', v.id, v.id, '2025-12-02T12:00:00Z', ${INTRODUCTION_REVEALED_AT},
             ${INTRODUCTION_REVEALED_AT}, 'approved', '2025-12-02T00:00:00Z',
             '2025-12-03T00:00:00Z'
        from (select v.id from identity.terms_versions v
               where v.document_kind = 'terms_of_service'
               order by v.effective_from desc, v.id limit 1) v
      on conflict do nothing`;
    await tx`
      insert into matching.reference_counters (year, last_value) values (2025, 3)
      on conflict (year) do update
        set last_value = greatest(matching.reference_counters.last_value, 3)`;
    await tx`
      insert into billing.deals (id, introduction_id, owner_agent_id, revealed_at)
      values (${DEAL_ID}, ${INTRODUCTION_ID_REVEALED}, ${accountIdOf("agent", "a")},
              ${INTRODUCTION_REVEALED_AT})
      on conflict do nothing`;
    await tx`
      select pg_catalog.set_config('influx.account', ${accountIdOf("agent", "a")}, true),
             pg_catalog.set_config('influx.deal_change_reason',
                                   'First amount given by the brand', true)`;
    await tx`
      update billing.deals
         set state = 'negotiating', negotiated_amount_minor = 200000, currency = 'EUR'
       where id = ${DEAL_ID} and state = 'open'`;
    await tx`select pg_catalog.set_config('influx.account', '', true)`;
    // 0404 (L4A): the conversation of the revealed proposal and its three participants, and the
    // direct exchange of creator A with its single member (open, blank: the birth of 0408 and L4J)
    await tx`
      insert into messaging.conversations (id, kind, introduction_id, direct_account_id, subject,
                                           opened_at, created_at, updated_at)
      values (${CONVERSATION_IDS.revealed}, 'introduction', ${INTRODUCTION_ID_REVEALED}, null, null,
              ${INTRODUCTION_REVEALED_AT}, ${INTRODUCTION_REVEALED_AT}, ${INTRODUCTION_REVEALED_AT}),
             (${CONVERSATION_IDS.directCreatorA}, 'direct', null, ${accountIdOf("creator", "a")},
              'A T2 direct exchange of the data set', ${INTRODUCTION_REVEALED_AT},
              ${INTRODUCTION_REVEALED_AT}, ${INTRODUCTION_REVEALED_AT})
      on conflict do nothing`;
    await tx`
      insert into messaging.conversation_participants
        (id, conversation_id, account_id, participant_role, joined_at, created_at)
      values (${CONVERSATION_PARTICIPANT_IDS.revealedAdvertiserA}, ${CONVERSATION_IDS.revealed},
              ${accountIdOf("advertiser", "a")}, 'advertiser', ${INTRODUCTION_REVEALED_AT},
              ${INTRODUCTION_REVEALED_AT}),
             (${CONVERSATION_PARTICIPANT_IDS.revealedCreatorB}, ${CONVERSATION_IDS.revealed},
              ${accountIdOf("creator", "b")}, 'creator', ${INTRODUCTION_REVEALED_AT},
              ${INTRODUCTION_REVEALED_AT}),
             (${CONVERSATION_PARTICIPANT_IDS.revealedAgentA}, ${CONVERSATION_IDS.revealed},
              ${accountIdOf("agent", "a")}, 'agent', ${INTRODUCTION_REVEALED_AT},
              ${INTRODUCTION_REVEALED_AT}),
             (${CONVERSATION_PARTICIPANT_IDS.directCreatorA}, ${CONVERSATION_IDS.directCreatorA},
              ${accountIdOf("creator", "a")}, 'creator', ${INTRODUCTION_REVEALED_AT},
              ${INTRODUCTION_REVEALED_AT}),
             (${CONVERSATION_PARTICIPANT_IDS.revealedAdminA}, ${CONVERSATION_IDS.revealed},
              ${accountIdOf("admin", "a")}, 'agent', ${INTRODUCTION_REVEALED_AT},
              ${INTRODUCTION_REVEALED_AT})
      on conflict do nothing`;
    // 0405 (L4A): a message in each channel (append-only: inserted once, each author in its session);
    // the common message of advertiser A makes the revealed conversation active, the system opening of
    // the direct exchange leaves it open
    const messages = [
      [
        MESSAGE_IDS.revealedOpened,
        CONVERSATION_IDS.revealed,
        "common",
        null,
        null,
        "0",
      ],
      [
        MESSAGE_IDS.revealedCommon,
        CONVERSATION_IDS.revealed,
        "common",
        accountIdOf("advertiser", "a"),
        "advertiser",
        "1",
      ],
      [
        MESSAGE_IDS.revealedAdvertiserPrivate,
        CONVERSATION_IDS.revealed,
        "advertiser_private",
        accountIdOf("advertiser", "a"),
        "advertiser",
        "2",
      ],
      [
        MESSAGE_IDS.revealedCreatorPrivate,
        CONVERSATION_IDS.revealed,
        "creator_private",
        accountIdOf("creator", "b"),
        "creator",
        "3",
      ],
      [
        MESSAGE_IDS.directOpened,
        CONVERSATION_IDS.directCreatorA,
        "creator_private",
        null,
        null,
        "0",
      ],
    ] as const;
    for (const [id, conversation, channel, sender, role, minutes] of messages) {
      await tx`select pg_catalog.set_config('influx.account', ${sender ?? ""}, true)`;
      await tx`
        insert into messaging.messages
          (id, conversation_id, channel, kind, sender_account_id, sender_role, body,
           system_event_code, created_at)
        select ${id}::uuid, ${conversation}::uuid, ${channel}::messaging.message_channel,
               ${sender === null ? "system" : "member"}::messaging.message_kind, ${sender}::uuid,
               ${role}::messaging.participant_role,
               ${sender === null ? null : "A T2 message of the data set"}::text,
               ${sender === null ? "conversation.opened" : null}::text,
               ${INTRODUCTION_REVEALED_AT}::timestamptz + make_interval(mins => ${minutes}::int)
         where not exists (select 1 from messaging.messages where id = ${id}::uuid)`;
    }
    await tx`select pg_catalog.set_config('influx.account', '', true)`;
    await tx`
      insert into messaging.conversation_reads
        (conversation_id, account_id, channel, last_read_message_id)
      values (${CONVERSATION_IDS.revealed}, ${accountIdOf("advertiser", "a")}, 'common',
              ${MESSAGE_IDS.revealedCommon}),
             (${CONVERSATION_IDS.revealed}, ${accountIdOf("creator", "b")}, 'creator_private',
              ${MESSAGE_IDS.revealedCreatorPrivate}),
             (${CONVERSATION_IDS.directCreatorA}, ${accountIdOf("creator", "a")}, 'creator_private',
              ${MESSAGE_IDS.directOpened})
      on conflict do nothing`;
    // 0433 (L4F-01): the send key of a common message of advertiser A and a refusal of its minute
    // cap, both dated with the reveal (outside the 24 hours of AL73)
    await tx`
      insert into messaging.message_send_keys
        (account_id, conversation_id, channel, idempotency_key, message_id, created_at)
      values (${accountIdOf("advertiser", "a")}, ${CONVERSATION_IDS.revealed}, 'common',
              '00000000-0000-4000-8000-00000000f433', ${MESSAGE_IDS.revealedCommon},
              ${INTRODUCTION_REVEALED_AT}::timestamptz)
      on conflict do nothing`;
    await tx`
      insert into messaging.message_cap_refusals
        (account_id, scope, first_refused_at, last_refused_at, refused_count)
      values (${accountIdOf("advertiser", "a")}, 'minute', ${INTRODUCTION_REVEALED_AT}::timestamptz,
              ${INTRODUCTION_REVEALED_AT}::timestamptz, 1)
      on conflict do nothing`;
    // 0435 (L4G-01): one logged read of agent A, a participant, in the common channel (append-only:
    // inserted once, keyed by its read session)
    await tx`
      insert into messaging.conversation_access_log
        (conversation_id, agent_account_id, agent_role, accessed_at, was_participant, channel,
         reason_code, read_session_id, surface, page_limit, message_count_returned)
      select ${CONVERSATION_IDS.revealed}::uuid, ${accountIdOf("agent", "a")}::uuid, 'agent',
             ${INTRODUCTION_REVEALED_AT}::timestamptz + make_interval(mins => 10), true, 'common',
             'suivi_de_l_affaire', '00000000-0000-4000-8000-00000000f435'::uuid,
             'backoffice_conversations', 50, 2
       where not exists (select 1 from messaging.conversation_access_log
                          where read_session_id = '00000000-0000-4000-8000-00000000f435'::uuid)`;
    // 0437 (L4G-03): the gesture of admin A's arrival in the revealed conversation, added by himself
    // at the reveal for a quality review (append-only: inserted once, keyed by its id)
    await tx`
      insert into messaging.conversation_gestures
        (id, conversation_id, gesture, from_state, to_state, actor_account_id, reason_code,
         added_account_id, created_at)
      select '00000000-0000-4000-8000-00000000f437'::uuid, ${CONVERSATION_IDS.revealed}::uuid,
             'agent_joined', 'open', 'open', ${accountIdOf("admin", "a")}::uuid, 'controle_qualite',
             ${accountIdOf("admin", "a")}::uuid, ${INTRODUCTION_REVEALED_AT}::timestamptz
       where not exists (select 1 from messaging.conversation_gestures
                          where id = '00000000-0000-4000-8000-00000000f437'::uuid)`;
    // 0438 (L4G-04): one balanced X3 report at the reveal, outcome ok, so AL74 serves nothing
    // (append-only: inserted once, keyed by its run)
    await tx`
      insert into messaging.read_crosscheck_runs
        (periodic_run_id, ran_at, outcome, stats_reset, stats_dealloc, door_calls, logged_reads,
         door_gap, max_door_gap)
      select '00000000-0000-4000-8000-00000000f438'::uuid, ${INTRODUCTION_REVEALED_AT}::timestamptz,
             'ok', ${INTRODUCTION_REVEALED_AT}::timestamptz, 0, 0, 0, 0, 0
       where not exists (select 1 from messaging.read_crosscheck_runs
                          where periodic_run_id = '00000000-0000-4000-8000-00000000f438'::uuid)`;
    // 0439 (L4H-02): a detection on advertiser A's common message, sent despite the warning, reviewed
    // legitimate by agent A, and its AL9 closed by that review (append-only: inserted once, keyed)
    await tx`
      insert into messaging.contact_detections
        (id, message_id, detection_type, match_start, match_end, detector_version,
         warned_before_send, sent_despite_warning, reviewed_by_agent_id, reviewed_at,
         review_outcome, created_at)
      values ('00000000-0000-4000-8000-00000000f439'::uuid, ${MESSAGE_IDS.revealedCommon}::uuid,
              'url', 0, 1, 'msg-1', true, true, ${accountIdOf("agent", "a")}::uuid,
              ${INTRODUCTION_REVEALED_AT}::timestamptz, 'legitimate',
              ${INTRODUCTION_REVEALED_AT}::timestamptz)
      on conflict (id) do nothing`;
    await tx`
      insert into backoffice.alert_instances
        (id, alert_code, subject_type, subject_id, opened_at, acknowledged_by_account_id,
         acknowledged_at, closed_at, closure_reason_code)
      values ('00000000-0000-4000-8000-00000000f439'::uuid, 'AL9', 'message',
              ${MESSAGE_IDS.revealedCommon}, ${INTRODUCTION_REVEALED_AT}::timestamptz,
              ${accountIdOf("agent", "a")}::uuid, ${INTRODUCTION_REVEALED_AT}::timestamptz,
              ${INTRODUCTION_REVEALED_AT}::timestamptz, 'traitee')
      on conflict do nothing`;
    // 0440 (L4H-03): creator B's report on advertiser A's common message, claimed and decided
    // sans_suite by agent A at the reveal (append-only: inserted once, keyed by its id)
    await tx`
      insert into messaging.reports
        (id, conversation_id, message_id, reporter_account_id, reason_code, status,
         claimed_by_agent_id, claimed_at, claim_expires_at, decided_at, outcome_code, sla_due_at,
         created_at)
      values ('00000000-0000-4000-8000-00000000f440'::uuid, ${CONVERSATION_IDS.revealed}::uuid,
              ${MESSAGE_IDS.revealedCommon}::uuid, ${accountIdOf("creator", "b")}::uuid,
              'contenu_deplace_ou_agressif', 'decided', ${accountIdOf("agent", "a")}::uuid,
              ${INTRODUCTION_REVEALED_AT}::timestamptz,
              ${INTRODUCTION_REVEALED_AT}::timestamptz + make_interval(mins => 30),
              ${INTRODUCTION_REVEALED_AT}::timestamptz, 'sans_suite',
              ${INTRODUCTION_REVEALED_AT}::timestamptz + make_interval(days => 1),
              ${INTRODUCTION_REVEALED_AT}::timestamptz)
      on conflict (id) do nothing`;
    // 0444 (L4I-01): creator B's document in its aparté, available at its deposit, and its download
    await tx`
      insert into messaging.document_uploads
        (id, conversation_id, channel, uploaded_by_account_id, uploader_role, idempotency_key,
         state, received_bytes, label_code, created_at, updated_at)
      values ('00000000-0000-4000-8000-00000000f444'::uuid, ${CONVERSATION_IDS.revealed}::uuid,
              'creator_private', ${accountIdOf("creator", "b")}::uuid, 'creator',
              '00000000-0000-4000-8000-00000000f444'::uuid, 'stored', 2048, 'brief',
              ${INTRODUCTION_REVEALED_AT}::timestamptz, ${INTRODUCTION_REVEALED_AT}::timestamptz)
      on conflict (id) do nothing`;
    // The deposit journal of 0445 (AFTER INSERT, audit.append) is not this fixture's: the migration
    // role holds no EXECUTE on audit.append, so its trigger is skipped for this one row (L4I fix-1)
    await tx`set local session_replication_role = replica`;
    await tx`
      insert into messaging.documents
        (id, conversation_id, channel, uploaded_by_account_id, uploader_role, label_code,
         content_type, byte_size, width, height, sha256, available_at, created_at, updated_at)
      values ('00000000-0000-4000-8000-00000000f444'::uuid, ${CONVERSATION_IDS.revealed}::uuid,
              'creator_private', ${accountIdOf("creator", "b")}::uuid, 'creator', 'brief',
              'image/png', 1024, 64, 64, repeat('a', 64),
              ${INTRODUCTION_REVEALED_AT}::timestamptz, ${INTRODUCTION_REVEALED_AT}::timestamptz,
              ${INTRODUCTION_REVEALED_AT}::timestamptz)
      on conflict (id) do nothing`;
    await tx`set local session_replication_role = origin`;
    await tx`
      insert into messaging.document_downloads
        (document_id, conversation_id, channel, downloaded_by_account_id, downloader_role, purpose,
         downloaded_at)
      select '00000000-0000-4000-8000-00000000f444'::uuid, ${CONVERSATION_IDS.revealed}::uuid,
             'creator_private', ${accountIdOf("creator", "b")}::uuid, 'creator', 'member',
             ${INTRODUCTION_REVEALED_AT}::timestamptz
       where not exists (select 1 from messaging.document_downloads
                          where document_id = '00000000-0000-4000-8000-00000000f444'::uuid)`;
    // 0451 (L4J-05): agent A's recap in the revealed conversation, agreed by advertiser A. Its guards
    // want an agent's or a party's session and its cards audit.append, which the migration role does
    // not hold: the triggers are skipped for these two rows (append-only: inserted once, keyed)
    await tx`set local session_replication_role = replica`;
    await tx`
      insert into messaging.recaps
        (id, conversation_id, seq, proposed_by_account_id, deliverables, schedule, created_at)
      values ('00000000-0000-4000-8000-00000000f451'::uuid, ${CONVERSATION_IDS.revealed}::uuid, 1,
              ${accountIdOf("agent", "a")}::uuid, '2 Reels Instagram', 'Publication sous deux semaines',
              ${INTRODUCTION_REVEALED_AT}::timestamptz)
      on conflict (id) do nothing`;
    await tx`
      insert into messaging.recap_agreements (recap_id, participant_role, account_id, agreed_at)
      values ('00000000-0000-4000-8000-00000000f451'::uuid, 'advertiser',
              ${accountIdOf("advertiser", "a")}::uuid, ${INTRODUCTION_REVEALED_AT}::timestamptz)
      on conflict do nothing`;
    await tx`set local session_replication_role = origin`;
    // 0406 (L4A): the reveal confirmation of advertiser A, its queue line skipped, its journal queued
    const revealEmailKey = `introduction.email:${INTRODUCTION_ID_REVEALED}:reveal_confirmation:${accountIdOf("advertiser", "a")}`;
    await tx`
      insert into leads.outbox_events
        (event_id, event_type, destination, subject_key, payload, idempotency_key, status,
         skip_reason, completed_at)
      values (${INTRODUCTION_EMAIL_ID}, 'introduction.identity_revealed', 'brevo_transactional',
              ${`account:${accountIdOf("advertiser", "a")}`},
              jsonb_build_object('event_id', ${INTRODUCTION_EMAIL_ID}::uuid,
                                 'introduction_id', ${INTRODUCTION_ID_REVEALED}::uuid,
                                 'account_id', ${accountIdOf("advertiser", "a")}::uuid,
                                 'email_code', 'introduction.reveal_confirmation',
                                 'locale', 'fr'),
              ${revealEmailKey}, 'skipped', 'skipped_non_production', now())
      on conflict do nothing`;
    await tx`
      insert into matching.introduction_emails
        (id, introduction_id, recipient_account_id, recipient_side, email_kind, locale,
         outbox_event_id)
      select ${INTRODUCTION_EMAIL_ID}, ${INTRODUCTION_ID_REVEALED}, ${accountIdOf("advertiser", "a")},
             'advertiser', 'reveal_confirmation', 'fr', o.id
        from leads.outbox_events o
       where o.destination = 'brevo_transactional' and o.idempotency_key = ${revealEmailKey}
      on conflict do nothing`;
    // 0402 (L4A): three submissions and their formats (append-only: inserted once)
    // the terms of service of the stack (TERMS_VERSION_ID on a fresh stack only, 21 EC-62)
    await tx`
      insert into matching.interest_submissions
        (id, introduction_id, submitted_by_account_id, submitted_by_role, kind, campaign_id,
         attempt_no, pitch, concept, accepts_gift, available_on_period, terms_version_id)
      select s.id::uuid, s.introduction_id::uuid, s.author::uuid, s.role::identity.account_role,
             s.kind::matching.submission_kind, s.campaign_id::uuid, s.attempt_no::smallint,
             ${DATASET_PITCH}, s.concept, s.accepts_gift::boolean, s.available::boolean,
             (select v.id from identity.terms_versions v
               where v.document_kind = 'terms_of_service'
               order by v.effective_from desc, v.id limit 1)
        from (values
          (${SUBMISSION_IDS.creatorA}, ${INTRODUCTION_ID_A}, ${accountIdOf("creator", "a")},
           'creator', 'creator_application', ${CAMPAIGN_IDS.a}, 1, 'A T2 concept', 'false', 'true'),
          (${SUBMISSION_IDS.advertiserA}, ${INTRODUCTION_ID_A}, ${accountIdOf("advertiser", "a")},
           'advertiser', 'brand_contact_request', null, null, null, null, null),
          (${SUBMISSION_IDS.advertiserB}, ${INTRODUCTION_ID_B}, ${accountIdOf("advertiser", "b")},
           'advertiser', 'brand_contact_request', null, null, null, null, null))
          as s (id, introduction_id, author, role, kind, campaign_id, attempt_no, concept,
                accepts_gift, available)
      on conflict do nothing`;
    await tx`
      insert into matching.interest_submission_formats (submission_id, network_code, format_code)
      values (${SUBMISSION_IDS.creatorA}, 'instagram', 'instagram_reel'),
             (${SUBMISSION_IDS.advertiserA}, 'instagram', 'instagram_post'),
             (${SUBMISSION_IDS.advertiserB}, 'tiktok', 'tiktok_video')
      on conflict do nothing`;
    // 0402 (L4A): one draft per creator on the campaign of advertiser B (the T2 probe inserts on
    // that of A), one preselected format each, and the quota of creator A (empty)
    for (const side of ["a", "b"] as const) {
      await tx`
        insert into matching.application_drafts
          (creator_account_id, campaign_id, pitch, accepts_gift, available_on_period)
        values (${accountIdOf("creator", side)}, ${CAMPAIGN_IDS.b}, ${`T2 draft ${side}`}, null, null)
        on conflict do nothing`;
      await tx`
        insert into matching.application_draft_formats
          (creator_account_id, campaign_id, network_code, format_code)
        values (${accountIdOf("creator", side)}, ${CAMPAIGN_IDS.b},
                ${side === "a" ? "instagram" : "tiktok"},
                ${side === "a" ? "instagram_story" : "tiktok_video"})
        on conflict do nothing`;
    }
    await tx`
      insert into matching.application_quotas (creator_account_id)
      values (${accountIdOf("creator", "a")})
      on conflict do nothing`;
    // 0418 (L4B line 01): the P5 row of advertiser A (its trigger writes it with the contact request
    // above; inserted here too, so that T2 finds a row on a stack loaded before 0418)
    await tx`
      insert into matching.contact_request_quotas (advertiser_account_id)
      values (${accountIdOf("advertiser", "a")})
      on conflict do nothing`;
    // 0407 (L4A line 07): the proposals of agent A on a past day (reset at its next proposal) and one
    // register line of a refusal of creator B, out of its 24 h window, so that T2 finds a row in both
    await tx`
      insert into matching.proposal_quotas (agent_account_id, counted_on, proposals_count)
      values (${accountIdOf("agent", "a")}, '2025-01-01', 0)
      on conflict do nothing`;
    await tx`
      insert into matching.open_refusals (account_id, refusal_code, last_journaled_at)
      values (${accountIdOf("creator", "b")}, 'campaign_closed', '2025-01-01T00:00:00Z')
      on conflict do nothing`;
    // 0431 (L4E line 01): one consumed authorisation of a renewal, inert (PROPOSAL_RENEWAL_ID)
    await tx`
      insert into matching.proposal_renewals
        (id, declined_introduction_id, campaign_id, creator_account_id, reason,
         authorised_by_account_id, authorised_at, consumed_by_introduction_id, consumed_at)
      values (${PROPOSAL_RENEWAL_ID}, ${INTRODUCTION_ID_A}, ${CAMPAIGN_IDS.a},
              ${accountIdOf("creator", "a")}, 'A T2 authorisation of the data set, consumed',
              ${accountIdOf("admin", "a")}, '2025-12-03T00:00:00Z', ${INTRODUCTION_ID_A},
              '2025-12-03T00:00:00Z')
      on conflict do nothing`;
    // 0217 (L2D): the identifying objects of each creator. The identity row comes with the
    // storefront (trigger, or the reprise of 0217 on an older stack); one primary network line with
    // its exact figures and one row per audience dimension; one refused sector; one history row
    // (append-only: inserted once, never updated).
    const identityRows = {
      a: {
        network: "instagram",
        handle: "t2_creator_a",
        followers: 47312,
        country: "FR",
        age: "18_24",
        gender: "female",
        sector: "gambling",
      },
      b: {
        network: "tiktok",
        handle: "t2_creator_b",
        followers: 1200,
        country: "GB",
        age: "25_34",
        gender: "male",
        sector: "alcohol",
      },
    } as const;
    for (const side of ["a", "b"] as const) {
      const account = accountIdOf("creator", side);
      const rows = identityRows[side];
      const line = CREATOR_SOCIAL_ACCOUNT_IDS[side];
      await tx`
        insert into profiles.creator_identities (account_id) values (${account})
        on conflict do nothing`;
      await tx`
        insert into profiles.creator_social_accounts
          (id, account_id, network_code, is_primary, handle, followers_count, posts_last_30_days,
           avg_comments_per_post)
        values (${line}, ${account}, ${rows.network}, true, ${rows.handle}, ${rows.followers},
                14, 35)
        on conflict do nothing`;
      await tx`
        insert into profiles.creator_audience_countries
          (social_account_id, account_id, slot, country_code, share_percent)
        values (${line}, ${account}, 0, ${rows.country}, 72) on conflict do nothing`;
      await tx`
        insert into profiles.creator_audience_ages
          (social_account_id, account_id, age_band_code, share_percent)
        values (${line}, ${account}, ${rows.age}, 40) on conflict do nothing`;
      await tx`
        insert into profiles.creator_audience_genders
          (social_account_id, account_id, gender_code, share_percent)
        values (${line}, ${account}, ${rows.gender}, 61) on conflict do nothing`;
      await tx`
        insert into profiles.creator_refused_sectors (account_id, sector_code)
        values (${account}, ${rows.sector}) on conflict do nothing`;
      await tx`
        insert into profiles.creator_network_metrics_history
          (account_id, social_account_id, network_code, followers_count, posts_last_30_days,
           avg_comments_per_post, figures_source, confirmed, recorded_by_account_id)
        select ${account}, ${line}, ${rows.network}, ${rows.followers}, 14, 35, 'declared', true,
               ${account}
         where not exists (select 1 from profiles.creator_network_metrics_history
                            where account_id = ${account})`;
    }
    // 0413 (SAA-01): one inert disconnected connection per creator, one inert history row per
    // creator, one expired/consumed OAuth state on creator A, and one inert token row on B.
    for (const side of ["a", "b"] as const) {
      const account = accountIdOf("creator", side);
      const network = identityRows[side].network;
      const connectionId = SOCIAL_CONNECTION_IDS[side];
      await tx`
        insert into social.connections
          (id, account_id, social_account_id, network_code, external_account_id, external_handle,
           external_account_type, status, disconnected_at, disconnect_reason)
        values (${connectionId}, ${account}, ${CREATOR_SOCIAL_ACCOUNT_IDS[side]}, ${network},
                ${`t2-ext-creator-${side}`}, ${identityRows[side].handle}, 'standard',
                'disconnected', '2026-01-01T00:00:00Z', 'dataset_inert')
        on conflict do nothing`;
      await tx`
        insert into social.connection_history
          (connection_id, account_id, network_code, event_kind, actor_type, actor_account_id,
           reason_code, occurred_at)
        select ${connectionId}, ${account}, ${network}, 'disconnected', 'creator', ${account},
               'dataset_inert', '2026-01-01T00:00:00Z'
         where not exists (select 1 from social.connection_history h
                            where h.connection_id = ${connectionId})`;
    }
    await tx`
      insert into social.oauth_states
        (state_hash, account_id, social_account_id, network_code, nonce_hash, requested_scopes,
         return_context, created_at, expires_at, consumed_at)
      values (sha256('t2-oauth-state-a'::bytea), ${accountIdOf("creator", "a")}, null, 'youtube',
              sha256('t2-oauth-nonce-a'::bytea),
              array['https://www.googleapis.com/auth/youtube.readonly'], 'networks_hub',
              '2026-01-01T00:00:00Z', '2026-01-01T00:10:00Z', '2026-01-01T00:01:00Z')
      on conflict do nothing`;
    await tx`
      insert into social.oauth_tokens
        (connection_id, key_version, access_token_iv, access_token_ciphertext, access_token_tag,
         access_token_expires_at, token_scopes)
      values (${SOCIAL_CONNECTION_IDS.b}, 1, decode('000000000000000000000001', 'hex'),
              decode('01020304', 'hex'), decode('00000000000000000000000000000001', 'hex'),
              '2026-01-01T01:00:00Z', array['t2_scope'])
      on conflict do nothing`;
    // 0414 (SAA-02): inert quota bucket, sync jobs, account snapshots, content items, metric
    // snapshots and demographics snapshots so T2 probes every table and `propre` against B.
    await tx`
      insert into social.quota_usage_buckets
        (network_code, bucket_key, units_used, units_budget)
      values ('youtube', '2026-01-01-PT', 10, 10000)
      on conflict do nothing`;
    for (const side of ["a", "b"] as const) {
      const account = accountIdOf("creator", side);
      const rows = identityRows[side];
      const connectionId = SOCIAL_CONNECTION_IDS[side];
      const socialAccountId = CREATOR_SOCIAL_ACCOUNT_IDS[side];
      const contentItemId = SOCIAL_CONTENT_ITEM_IDS[side];
      const jobKey = `t2-dataset:${connectionId}`;
      await tx`
        insert into social.sync_jobs
          (connection_id, account_id, network_code, job_kind, priority, status, idempotency_key,
           attempts, max_attempts, available_at, started_at, finished_at, quota_units_spent,
           created_at)
        select ${connectionId}, ${account}, ${rows.network}, 'initial_sync', 10, 'succeeded',
               ${jobKey}, 1, 5, '2026-01-01T00:00:00Z', '2026-01-01T00:01:00Z',
               '2026-01-01T00:02:00Z', 4, '2026-01-01T00:00:00Z'
         where not exists (select 1 from social.sync_jobs j where j.idempotency_key = ${jobKey})`;
      await tx`
        insert into social.account_snapshots
          (connection_id, account_id, social_account_id, network_code, provenance, collected_at,
           period_start_date, period_end_date, is_instantaneous, followers_count,
           followers_availability, followers_is_rounded, posts_last_30_days, avg_comments_last_12,
           avg_view_percentage_bp, metric_availability, platform_extras, retention_expires_at)
        select ${connectionId}, ${account}, ${socialAccountId}, ${rows.network}, 'official_api_data',
               '2026-01-01T00:00:00Z', '2025-12-01', '2025-12-31', false, ${rows.followers},
               'available', false, 14, 35, 5400,
               '{"followers_count":"available","reach":"unavailable_by_api"}'::jsonb,
               '{}'::jsonb, '2026-01-31T00:00:00Z'
         where not exists (select 1 from social.account_snapshots s
                            where s.connection_id = ${connectionId})`;
      await tx`
        insert into social.content_items
          (id, connection_id, account_id, network_code, external_content_id, content_format,
           format_detection_method, published_at, duration_seconds, is_live_origin, is_public,
           is_excluded_from_scoring, first_seen_at, last_seen_at, retention_expires_at)
        values (${contentItemId}, ${connectionId}, ${account}, ${rows.network},
                ${`t2-ext-item-${side}`}, 'short_video', 'api_native', '2025-12-15T00:00:00Z', 45,
                false, true, false, '2026-01-01T00:00:00Z', '2026-01-01T00:00:00Z',
                '2026-01-31T00:00:00Z')
        on conflict do nothing`;
      await tx`
        insert into social.content_metric_snapshots
          (content_item_id, provenance, collected_at, views, likes, comments,
           avg_view_percentage_bp, metric_availability, platform_extras, retention_expires_at)
        select ${contentItemId}, 'official_api_data', '2026-01-01T00:00:00Z', 1000, 80, 12, 6200,
               '{"views":"available","reach":"unavailable_by_api"}'::jsonb,
               '{}'::jsonb, '2026-01-31T00:00:00Z'
         where not exists (select 1 from social.content_metric_snapshots m
                            where m.content_item_id = ${contentItemId})`;
      await tx`
        insert into social.audience_demographics_snapshots
          (connection_id, account_id, social_account_id, network_code, provenance, collected_at,
           window_start_date, window_end_date, dimension, availability, distribution,
           retention_expires_at)
        select ${connectionId}, ${account}, ${socialAccountId}, ${rows.network},
               'official_api_analytics', '2026-01-01T00:00:00Z', '2025-12-01', '2025-12-31',
               'country', 'available',
               ${tx.json([{ code: rows.country, shareBp: 7200 }])},
               '2026-01-31T00:00:00Z'
         where not exists (select 1 from social.audience_demographics_snapshots d
                            where d.connection_id = ${connectionId})`;
    }
    // 0456 (SAD-02): the manual audience of each primary line taken over as 0456 does (D116, modele
    // §2): one migration_d116 event and one shared row per entered dimension, so that T2 observes
    // `propre` on both consent tables and the line keeps its storefront audience after 0457.
    for (const side of ["a", "b"] as const) {
      const account = accountIdOf("creator", side);
      const line = CREATOR_SOCIAL_ACCOUNT_IDS[side];
      for (const dimension of [
        "audience_country",
        "audience_age",
        "audience_gender",
      ] as const) {
        await tx`
          with event as (
            insert into social.audience_sharing_consent_events
              (account_id, social_account_id, network_code, dimension, is_shared_with_brands,
               includes_official_api, source, occurred_at)
            select ${account}, ${line}, ${identityRows[side].network}, ${dimension}, true, false,
                   'migration_d116', '2026-01-01T00:00:00Z'
             where not exists (select 1 from social.audience_sharing_consents c
                                where c.social_account_id = ${line} and c.dimension = ${dimension})
            returning id)
          insert into social.audience_sharing_consents
            (social_account_id, account_id, dimension, is_shared_with_brands, includes_official_api,
             last_event_id, updated_at)
          select ${line}, ${account}, ${dimension}, true, false, event.id, '2026-01-01T00:00:00Z'
            from event`;
      }
    }
    // 0460 (SAG-03): one current trust score, one open signal and one cohort value per creator line,
    // so that T2 probes the score tables and observes `propre` on the scores against B (EC-SAG-03-3);
    // the score queue is fed by the triggers on the connection and the sync job above.
    for (const side of ["a", "b"] as const) {
      const account = accountIdOf("creator", side);
      const line = CREATOR_SOCIAL_ACCOUNT_IDS[side];
      const network = identityRows[side].network;
      await tx`
        insert into social.score_snapshots
          (account_id, social_account_id, network_code, score_type, formula_version, status, value,
           confidence, period_start, period_end, as_of, computed_at, sub_scores, explanation_codes)
        select ${account}, ${line}, ${network}, 'trust', 'trust-v1.0', 'computed', 72, 'medium',
               '2025-12-01', '2025-12-31', '2026-01-01', '2026-01-01T00:00:00Z',
               '{"ownership":30,"consistency":20}'::jsonb, array['trust.ownership.official']
         where not exists (select 1 from social.score_snapshots s
                            where s.social_account_id = ${line} and s.score_type = 'trust')`;
      await tx`
        insert into social.anomaly_signals
          (account_id, social_account_id, network_code, signal_code, signal_key, window_start,
           window_end, deduction, requires_review, detected_at, last_detected_at)
        values (${account}, ${line}, ${network}, 'ANOM_SUB_SPIKE', 'ANOM_SUB_SPIKE:2025-12-20',
                '2025-12-18', '2025-12-20', 4, true, '2026-01-01T00:00:00Z', '2026-01-01T00:00:00Z')
        on conflict do nothing`;
      await tx`
        insert into social.benchmark_cohort_samples
          (social_account_id, account_id, network_code, content_format, audience_tier, topic_code,
           metric, signature, value, refreshed_at)
        values (${line}, ${account}, ${network}, 'short_video', 'nano', null, 'views', 'exposure',
                1000, '2026-01-01T00:00:00Z')
        on conflict do nothing`;
    }
    // 0242 (L2G): one purged visual per creator and its statement of RG83 (PORTFOLIO_IDS), inert
    for (const side of ["a", "b"] as const) {
      const account = accountIdOf("creator", side);
      await tx`
        insert into profiles.portfolio_items
          (id, account_id, state, received_bytes, byte_size, width, height, checksum, exif_stripped,
           stored_at, sla_due_at, withdrawn_at, retention_due_at, purge_requested_at, purged_at)
        values (${PORTFOLIO_IDS.item[side]}, ${account}, 'purged', 40000, 20000, 1080, 1350,
                encode(sha256(${`t2-portfolio-${side}`}::bytea), 'hex'), true, now(),
                now() + interval '1 day', now(), now(), now(), now())
        on conflict do nothing`;
      await tx`
        insert into profiles.portfolio_brand_declarations
          (id, account_id, portfolio_item_id, caption, statement_key)
        values (${PORTFOLIO_IDS.declaration[side]}, ${account}, ${PORTFOLIO_IDS.item[side]},
                ${`T2 caption ${side}`}, 'creatorProfile.portfolio.brandConsent')
        on conflict do nothing`;
    }
    // 0243 (L2G): one withdrawn entry of queue 2 per creator and its withdrawn revision
    // (CREATOR_REVIEW_IDS), inert
    for (const side of ["a", "b"] as const) {
      const account = accountIdOf("creator", side);
      await tx`
        insert into profiles.creator_review_entries (id, account_id, kind, state, closed_at)
        values (${CREATOR_REVIEW_IDS.entry[side]}, ${account}, 'revision', 'withdrawn',
                now() + interval '1 second')
        on conflict do nothing`;
      await tx`
        insert into profiles.creator_field_revisions
          (id, account_id, field_code, proposed_value, status, creator_review_entry_id, closed_at)
        values (${CREATOR_REVIEW_IDS.revision[side]}, ${account}, 'creator.headline',
                ${tx.json(`T2 headline proposal ${side}`)}, 'withdrawn',
                ${CREATOR_REVIEW_IDS.entry[side]}, now() + interval '1 second')
        on conflict do nothing`;
    }
    // 0222 (L2E): the internal block of each advertiser, so that agent and admin read both (T2)
    for (const side of ["a", "b"] as const) {
      await tx`
        insert into profiles.advertiser_internal_details
          (account_id, legal_name, registration_country_code, registration_number)
        values (${accountIdOf("advertiser", side)}, ${`T2 Brand ${side.toUpperCase()} SAS`}, 'FR',
                ${`T2-REG-${side.toUpperCase()}`})
        on conflict do nothing`;
    }
    // 0221 (L2E): one inert verification trail per creator (VERIFICATION_IDS), decided by agent A
    for (const side of ["a", "b"] as const) {
      const account = accountIdOf("creator", side);
      const rows = identityRows[side];
      const agent = accountIdOf("agent", "a");
      const ids = {
        request: VERIFICATION_IDS.request[side],
        code: VERIFICATION_IDS.code[side],
        evidence: VERIFICATION_IDS.evidence[side],
        badge: VERIFICATION_IDS.badge[side],
      };
      await tx`
        insert into verification.verification_requests
          (id, account_id, social_account_id, network_code, level, status, submitted_at,
           sla_due_at, escalate_at, decided_by_account_id, decided_at, closed_at)
        values (${ids.request}, ${account}, ${CREATOR_SOCIAL_ACCOUNT_IDS[side]}, ${rows.network},
                'account_verified', 'approved', now(), now() + interval '1 day',
                now() + interval '3 days', ${agent}, now(), now())
        on conflict do nothing`;
      await tx`
        insert into verification.ownership_codes
          (id, request_id, account_id, kind, code, expires_at, observed_by_account_id,
           observed_at, observed_handle)
        values (${ids.code}, ${ids.request}, ${account}, 'network',
                ${`INFLUX-T2DATAS${side.toUpperCase()}`}, now() + interval '7 days', ${agent},
                now(), ${rows.handle})
        on conflict do nothing`;
      await tx`
        insert into verification.evidence_files
          (id, request_id, account_id, state, received_bytes, byte_size, width, height, checksum,
           activated_at, retention_due_at, purge_requested_at, deleted_at)
        values (${ids.evidence}, ${ids.request}, ${account}, 'purged', 40000, 20000, 1290, 2796,
                sha256(${`t2-evidence-${side}`}::bytea), now(), now() + interval '45 days',
                now(), now())
        on conflict do nothing`;
      await tx`
        insert into verification.badges
          (id, account_id, social_account_id, network_code, request_id, level,
           granted_by_account_id, granted_at, evidence_source, observed_handle_at_decision, state,
           revoked_at, revocation_reason_code)
        values (${ids.badge}, ${account}, ${CREATOR_SOCIAL_ACCOUNT_IDS[side]}, ${rows.network},
                ${ids.request}, 'account_verified', ${agent}, now(), 'public_profile',
                ${rows.handle}, 'revoked', now(), 'influx_error')
        on conflict do nothing`;
    }
    // 0231 (L2F): the withdrawal of badge A under 2V, inert (REVOCATION_DUAL_CONTROL_REQUEST_ID)
    {
      const badge = VERIFICATION_IDS.badge.a;
      const creatorA = accountIdOf("creator", "a");
      const [created] = await tx<{ id: string }[]>`
        insert into backoffice.dual_control_requests
          (id, action_code, payload, reason_code, requested_by_account_id)
        values (${REVOCATION_DUAL_CONTROL_REQUEST_ID}, 'verification.revoke_badge',
                jsonb_build_object('account_id', ${creatorA}::uuid, 'badge_id', ${badge}::uuid,
                                   'reason_code', 'influx_error'),
                'influx_error', ${accountIdOf("agent", "a")})
        on conflict do nothing
        returning id::text`;
      if (created !== undefined) {
        await tx`
          update backoffice.dual_control_requests
             set state = 'confirmed', confirmed_by_account_id = ${accountIdOf("admin", "a")}
           where id = ${REVOCATION_DUAL_CONTROL_REQUEST_ID} and state = 'pending'`;
        await tx`
          update backoffice.dual_control_requests set consumed_at = now()
           where id = ${REVOCATION_DUAL_CONTROL_REQUEST_ID} and state = 'confirmed'
             and consumed_at is null`;
        await tx`
          insert into verification.badge_revocation_requests
            (dual_control_request_id, badge_id, account_id, reason_code, requested_by_account_id,
             executed_by_account_id, executed_at)
          values (${REVOCATION_DUAL_CONTROL_REQUEST_ID}, ${badge}, ${creatorA}, 'influx_error',
                  ${accountIdOf("agent", "a")}, ${accountIdOf("admin", "a")}, now())
          on conflict do nothing`;
        await tx`
          update verification.badges set revocation_request_id = ${REVOCATION_DUAL_CONTROL_REQUEST_ID}
           where id = ${badge} and revocation_request_id is null`;
      }
    }
    // 0232 (L2F): one upheld contest per creator on his revoked badge, inert (DISPUTE_IDS)
    for (const side of ["a", "b"] as const) {
      const deciders =
        side === "a"
          ? [accountIdOf("agent", "a"), accountIdOf("admin", "a")]
          : [accountIdOf("agent", "a")];
      await tx`
        insert into verification.disputes
          (id, account_id, badge_id, level, network_code, reason_code, state,
           original_decider_ids, decided_by_account_id, decided_at, outcome_reason_code,
           review_mode, closed_at)
        values (${DISPUTE_IDS[side]}, ${accountIdOf("creator", side)}, ${VERIFICATION_IDS.badge[side]},
                'account_verified', ${identityRows[side].network}, 'misread', 'upheld',
                ${deciders}::uuid[], ${accountIdOf("agent", "b")}, now(), 'decision_confirmed',
                'independent', now())
        on conflict do nothing`;
    }
    // 0233 (L2F): one confirmed entry of queue 6 per creator on his revoked badge, inert
    for (const side of ["a", "b"] as const) {
      const handle = identityRows[side].handle;
      await tx`
        insert into verification.identifier_change_reviews
          (id, account_id, social_account_id, network_code, badge_id, previous_handle, new_handle,
           state, decided_by_account_id, decided_at, observed_handle, closed_at)
        values (${IDENTIFIER_CHANGE_IDS[side]}, ${accountIdOf("creator", side)},
                ${CREATOR_SOCIAL_ACCOUNT_IDS[side]}, ${identityRows[side].network},
                ${VERIFICATION_IDS.badge[side]}, ${handle}, ${`${handle}_renamed`}, 'confirmed',
                ${accountIdOf("agent", "b")}, now(), ${`${handle}_renamed`}, now())
        on conflict do nothing`;
    }
    await tx`
      insert into leads.outbox_events
        (event_id, event_type, destination, subject_key, payload, idempotency_key)
      values (${OUTBOX_EVENT_ID}, 'lead.created', 'brevo_contact',
              ${`account:${accountIdOf("advertiser", "a")}`},
              jsonb_build_object('event_id', ${OUTBOX_EVENT_ID}::uuid,
                                 'account_id', ${accountIdOf("advertiser", "a")}::uuid),
              ${`lead.created:${OUTBOX_EVENT_ID}`})
      on conflict do nothing`;
    await tx`
      insert into leads.contact_sync_states (account_id, destination)
      values (${accountIdOf("advertiser", "a")}, 'brevo_contact')
      on conflict do nothing`;
    await tx`
      insert into identity.email_delivery_incidents
        (account_id, email_address, channel, incident_type, provider, provider_event_id,
         occurred_at)
      values (${accountIdOf("creator", "a")}, 't2-creator-a@example.test', 'marketing',
              'soft_bounce', 'brevo', 't2-incident', now())
      on conflict do nothing`;

    // One row in each table of the ops schema (0016, J4), at a fixed past minute: the metric
    // policies of influx_ops only bound ITS inserts, the migration role writes the data set.
    await tx`
      insert into ops.error_groups
        (fingerprint, source, service, error_type, message, route, first_version, last_version)
      values (sha256('t2-ops-group'::bytea), 'server', 'api', 'TypeError', 't2 data set',
              '/v1/status', 'local', 'local')
      on conflict do nothing`;
    await tx`
      insert into ops.error_occurrences (group_fingerprint, service, version, route, message)
      select sha256('t2-ops-group'::bytea), 'api', 'local', '/v1/status', 't2 data set'
       where not exists (select 1 from ops.error_occurrences)`;
    await tx`
      insert into ops.request_metrics
        (minute, service, instance, method, route, request_count, server_error_count,
         throttled_count, duration_buckets)
      values ('2026-01-01T00:00:00Z', 'api', 't2', 'GET', '/v1/status', 1, 0, 0,
              '{1,0,0,0,0,0,0,0,0}')
      on conflict do nothing`;
    await tx`
      insert into ops.process_metrics
        (minute, service, instance, event_loop_delay_p99_ms, event_loop_delay_max_ms, rss_bytes,
         heap_used_bytes, cpu_percent)
      values ('2026-01-01T00:00:00Z', 'api', 't2', 1, 2, 1, 1, 0)
      on conflict do nothing`;

    // J9 commit 8 (0147): one row in each table of the active monitoring, at the same fixed past
    // hour; the hourly lines are those of the minute rows above (the hour counts as rolled up). The
    // alert state is resolved long ago: begin_alert_round() never returns it. The tally's key is a
    // digest of a fixed label, never of an address.
    await tx`
      insert into ops.worker_heartbeats
        (worker_id, instance, version, started_at, beat_at, loop_turn_at)
      values ('worker-t2-dataset', 't2', 'local', '2026-01-01T00:00:00Z', '2026-01-01T00:00:00Z',
              '2026-01-01T00:00:00Z')
      on conflict do nothing`;
    await tx`
      insert into ops.probe_results
        (checked_at, instance, target, outcome, status_code, failure_code, duration_ms)
      values ('2026-01-01T00:00:30Z', 't2', 'api_health', 'up', 200, null, 12)
      on conflict do nothing`;
    await tx`
      insert into ops.database_samples (minute, connections, max_connections)
      values ('2026-01-01T00:00:00Z', 1, 100)
      on conflict do nothing`;
    await tx`
      insert into ops.signal_counts (minute, service, instance, signal, count)
      values ('2026-01-01T00:00:00Z', 'api', 't2', 'webhook_brevo_authenticated', 1)
      on conflict do nothing`;
    await tx`
      insert into ops.alert_states
        (scope, code, subject_key, state, opened_at, last_notified_at, notified_count, resolved_at)
      values ('worker', 'AL52', 't2-dataset', 'resolved', '2026-01-01T00:00:00Z',
              '2026-01-01T00:00:00Z', 1, '2026-01-01T00:10:00Z')
      on conflict do nothing`;
    await tx`
      insert into ops.request_metrics_hourly
        (hour, service, method, route, request_count, server_error_count, throttled_count,
         duration_buckets)
      values ('2026-01-01T00:00:00Z', 'api', 'GET', '/v1/status', 1, 0, 0, '{1,0,0,0,0,0,0,0,0}')
      on conflict do nothing`;
    await tx`
      insert into ops.process_metrics_hourly
        (hour, service, instance, minutes, event_loop_delay_p99_avg_ms, event_loop_delay_max_ms,
         rss_avg_bytes, rss_max_bytes, heap_used_avg_bytes, cpu_avg_percent, cpu_max_percent)
      values ('2026-01-01T00:00:00Z', 'api', 't2', 1, 1, 2, 1, 1, 1, 0, 0)
      on conflict do nothing`;
    await tx`
      insert into ops.probe_results_hourly (hour, target, checks, failures, duration_buckets)
      values ('2026-01-01T00:00:00Z', 'api_health', 1, 0, '{1,0,0,0,0,0,0,0,0}')
      on conflict do nothing`;
    await tx`
      insert into identity.code_failure_tallies (key_hash, hour, failure_count)
      values (sha256('t2-code-failure'::bytea), '2026-01-01T00:00:00Z', 1)
      on conflict do nothing`;

    // One processed raw Brevo line and its outcome (0116), address already cleared: a line
    // WITHOUT an outcome would be taken by leads.process_brevo_inbound_event() in the TM1 cases.
    // One finished E-4 run at a fixed past period (0117): never the current one, claimable.
    await tx`
      insert into leads.brevo_inbound_events (origin, dedup_key, event, occurred_at)
      select 'webhook', sha256('t2-brevo-inbound'::bytea), 'delivered', now()
       where not exists (select 1 from leads.brevo_inbound_events
                          where dedup_key = sha256('t2-brevo-inbound'::bytea))`;
    await tx`
      insert into leads.brevo_inbound_outcomes (event_id, outcome)
      select id, 'informative' from leads.brevo_inbound_events
       where dedup_key = sha256('t2-brevo-inbound'::bytea)
      on conflict do nothing`;
    await tx`
      insert into ops.periodic_runs
        (task_code, period_key, started_at, finished_at, outcome)
      values ('brevo_inbound_purge', '2026-01-01', '2026-01-01T00:00:00Z',
              '2026-01-01T00:01:00Z', 'succeeded')
      on conflict do nothing`;

    // J7 commit 2bis (0118, 0120): one open address change request and one open ACCESS request
    // per member account (A and B, so that `propre` is observable), and one rescue report. The
    // TM cases deposit ERASURE requests, and supersede the open address change in their own
    // rolled-back transactions.
    for (const role of ["advertiser", "creator"] as const) {
      for (const side of ["a", "b"] as const) {
        const account = accountIdOf(role, side);
        await tx`
          insert into identity.email_change_requests
            (account_id, old_email, new_email, old_code_hash, new_code_hash)
          select a.id, a.email, ${`t2-new-${role}-${side}@example.test`},
                 sha256(convert_to(${`t2-old-${role}-${side}`}, 'UTF8')),
                 sha256(convert_to(${`t2-new-${role}-${side}`}, 'UTF8'))
            from identity.accounts a
           where a.id = ${account}
             and not exists (select 1 from identity.email_change_requests r
                              where r.account_id = ${account})`;
        await tx`
          insert into backoffice.data_subject_requests (request_type, requester_account_id)
          select 'access', ${account}::uuid
           where not exists (select 1 from backoffice.data_subject_requests r
                              where r.requester_account_id = ${account})`;
      }
    }
    await tx`
      insert into backoffice.code_delivery_reports (login_email, contact_email, message, locale)
      select 't2-login@example.test', 't2-contact@example.test', 't2 data set', 'fr'
       where not exists (select 1 from backoffice.code_delivery_reports)`;

    // J8 commit 2 (0130): one dual control request (0129 and 0130 load their catalogues). Its
    // dates are computed by the trigger; the payload names advertiser B, who already holds a
    // role, so that it can never be executed.
    await tx`
      insert into backoffice.dual_control_requests
        (id, action_code, payload, reason_code, requested_by_account_id)
      values (${DUAL_CONTROL_REQUEST_ID}, 'identity.grant_role',
              jsonb_build_object('account_id', ${accountIdOf("advertiser", "b")}::uuid,
                                 'role', 'advertiser'),
              'test_data_set', ${accountIdOf("admin", "a")})
      on conflict do nothing`;

    // J8 commit 3 (0131): one invitation of each kind, never used (their dates come from the
    // triggers: they expire after 72 hours and 30 days and simply stay readable).
    await tx`
      insert into identity.internal_invitations
        (id, email, proposed_role, token_hash, created_by_account_id, reason_code)
      values (${INTERNAL_INVITATION_ID}, 't2-internal-invitation@example.test', 'agent',
              sha256('t2-internal-invitation'::bytea), ${accountIdOf("admin", "a")},
              'new_team_member')
      on conflict do nothing`;
    await tx`
      insert into backoffice.member_invitations
        (id, code_hash, email, proposed_role, preferred_language, created_by_account_id)
      values (${MEMBER_INVITATION_ID}, sha256('t2-member-invitation'::bytea),
              't2-member-invitation@example.test', 'creator', 'fr', ${accountIdOf("agent", "a")})
      on conflict do nothing`;

    // J8 commit 8 (0137): one row in each privacy table (18 T2 rule 3). The ACCESS request of
    // creator B is approved (2V of admins A and B, consumed), executed, notified and CLOSED, its
    // export already purged: nothing of it is pending for E-5, nothing is downloadable. Written
    // step by step through the triggers (the migration role bypasses the policies only).
    const creatorB = accountIdOf("creator", "b");
    const [execution] = await tx<{ count: number }[]>`
      select count(*)::int as count from privacy.request_executions where account_id = ${creatorB}`;
    if (execution?.count === 0) {
      const [request] = await tx<{ id: string }[]>`
        select id::text from backoffice.data_subject_requests
         where requester_account_id = ${creatorB} and request_type = 'access'
           and status <> 'closed'
         order by received_at limit 1`;
      if (request !== undefined) {
        await tx`
          insert into backoffice.dual_control_requests
            (id, action_code, payload, reason_code, requested_by_account_id)
          values (${PRIVACY_DUAL_CONTROL_REQUEST_ID}, 'privacy.approve_data_request',
                  jsonb_build_object('request_id', ${request.id}::uuid, 'request_type', 'access'),
                  'request_instructed', ${accountIdOf("admin", "a")})
          on conflict do nothing`;
        await tx`
          update backoffice.dual_control_requests
             set state = 'confirmed', confirmed_by_account_id = ${accountIdOf("admin", "b")}
           where id = ${PRIVACY_DUAL_CONTROL_REQUEST_ID} and state = 'pending'`;
        await tx`
          update backoffice.dual_control_requests set consumed_at = now()
           where id = ${PRIVACY_DUAL_CONTROL_REQUEST_ID} and state = 'confirmed'
             and consumed_at is null`;
        await tx`
          insert into privacy.request_executions
            (request_id, request_type, account_id, dual_control_request_id, approved_by_account_id)
          values (${request.id}, 'access', ${creatorB}, ${PRIVACY_DUAL_CONTROL_REQUEST_ID},
                  ${accountIdOf("admin", "b")})`;
        await tx`
          update backoffice.data_subject_requests set status = 'in_progress'
           where id = ${request.id}`;
        await tx`
          update privacy.request_executions set executed_at = now()
           where request_id = ${request.id}`;
        await tx`
          insert into privacy.data_exports
            (request_id, account_id, content, sha256, size_bytes, categories)
          values (${request.id}, ${creatorB}, '{}', sha256(convert_to('{}', 'UTF8')), 2,
                  array['account'])`;
        await tx`
          update privacy.data_exports set content = null where request_id = ${request.id}`;
        await tx`
          update privacy.request_executions
             set notification_message_id = 't2-export-ready', completed_at = now()
           where request_id = ${request.id}`;
        await tx`
          update backoffice.data_subject_requests
             set status = 'closed', outcome_code = 'satisfaite'
           where id = ${request.id}`;
      }
    }

    // At least one verification record, so that its read rights are observable.
    const [checks] = await tx<
      { count: string }[]
    >`select count(*) from audit.chain_checks`;
    if (checks?.count === "0") {
      await tx`select * from audit.verify_chain()`;
    }
    // 0441 (L4H-04): a nightly run linked to a verification not yet linked (append-only: inserted
    // once, keyed by its run)
    await tx`
      insert into audit.nightly_chain_checks (periodic_run_id, chain_check_id)
      select '00000000-0000-4000-8000-00000000f441'::uuid, c.id
        from audit.chain_checks c
       where not exists (select 1 from audit.nightly_chain_checks n
                          where n.chain_check_id = c.id)
         and not exists (select 1 from audit.nightly_chain_checks n
                          where n.periodic_run_id = '00000000-0000-4000-8000-00000000f441'::uuid)
       order by c.id desc
       limit 1`;
    return { accounts };
  });
}
