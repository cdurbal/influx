// THE table of expected rights of T2 (docs/mvp/18 T2, 21 J2 point 6), derived from the matrix of
// docs/mvp/03 §3 and the GRANTs of migrations 0001 to 0008 (reviewed by expert-cybersecurite on
// 2026-09-26, 21 J2 "Revue de sécurité des migrations").
//
// Rules (18 T2):
// 1. one column per POSTGRES role; the `service` column of 03 §3 is split between influx_auth and
//    influx_worker. influx_auth receives its table rights at J3 (0012 to 0015, column by column,
//    03 P7 E-1 / E-2); influx_worker has none, and keeps none from J6: E-3 goes through the four
//    functions of influx_leads_definer (0111). An elevated role has no business
//    context: its probes act on account A of the advertiser role (t2-rls-matrix.test.ts);
// 2. every expectation cites its source; an absent cell means `refus_droit`: refusal is the
//    default, never the exception;
// 3. every table lists the templates its probes need, and the data set of test-kit places at
//    least one row in it, except billing.commission_rates which stays EMPTY (T16.3)
//    (reference.price_bands, empty at L2A, is loaded by 0304 since L3B);
// 4. append-only tables carry `appendOnly` (T3.1, T3.2 apply to them);
// 5. a table of our schemas absent from this file fails the build (T2.2), and an entry whose table
//    no longer exists fails it too (T2.3).
//
// ANY CHANGE TO THIS FILE IS A CHANGE OF RIGHTS: the commit carries `security-reviewed: <date>`
// (03 I-4, 18 C-8), checked by the CI like a migration.
import {
  accountIdOf,
  CAMPAIGN_IDS,
  CREATOR_SOCIAL_ACCOUNT_IDS,
} from "../db/dataset.ts";

/**
 * Postgres roles taken at execution time (18 T2.1): J2, plus influx_ops at J4 (0016), plus
 * influx_privacy at J8 (0136: E-5, no table right at all, every cell refus_droit).
 */
export const PROBED_ROLES = [
  "influx_advertiser",
  "influx_creator",
  "influx_agent",
  "influx_admin",
  "influx_auth",
  "influx_worker",
  "influx_ops",
  "influx_privacy",
] as const;
export type ProbedRole = (typeof PROBED_ROLES)[number];

export const OPERATIONS = ["select", "insert", "update", "delete"] as const;
export type Operation = (typeof OPERATIONS)[number];

/**
 * Forms of 18 T2. `filtré` is not written here: it is what `propre` and `autorisé` become when
 * the role is taken without context, or in aal1 for agent and admin (T2.5), and is derived.
 * `vide` (added at J2, 21 §3 EC-35): the right exists but the table is empty BY DESIGN
 * (billing.commission_rates read by the administrator; reference.price_bands until 0304), so
 * no row can be seen.
 */
export type Form = "refus_droit" | "propre" | "autorisé" | "vide";

export type Expectation = {
  form: Exclude<Form, "refus_droit">;
  source: string;
};

export type TableRights = {
  table: string;
  source: string;
  appendOnly?: true;
  /** Column readable by every role that may read the table (column grants, 0004). */
  probeColumn: string;
  /** Column holding the account of a row, for `propre` (own rows only). */
  ownerColumn?: string;
  /** SET clause of the update probes, for the tables some role may update. */
  updateSet?: string;
  /**
   * Insert template for the tables some role may insert into: `$1` is the account the row is
   * written for (A for the own-row probe, B for the other one).
   */
  insertTemplate?: string;
  /**
   * SQLSTATE of an insertion refused WITHOUT context, when a BEFORE INSERT trigger refuses it
   * before the policy does (default 42501). The row is refused either way.
   */
  filteredInsertCode?: string;
  expected: Partial<
    Record<ProbedRole, Partial<Record<Operation, Expectation>>>
  >;
};

const MEMBERS = ["influx_advertiser", "influx_creator"] as const;
const INTERNAL = ["influx_agent", "influx_admin"] as const;
const BUSINESS = [...MEMBERS, ...INTERNAL] as const;

/** The same expectation for several roles. */
function forRoles(
  roles: readonly ProbedRole[],
  operations: Partial<Record<Operation, Expectation>>,
): Partial<Record<ProbedRole, Partial<Record<Operation, Expectation>>>> {
  return Object.fromEntries(roles.map((role) => [role, operations]));
}

function merge(
  ...parts: Partial<
    Record<ProbedRole, Partial<Record<Operation, Expectation>>>
  >[]
): Partial<Record<ProbedRole, Partial<Record<Operation, Expectation>>>> {
  const result: Partial<
    Record<ProbedRole, Partial<Record<Operation, Expectation>>>
  > = {};
  for (const part of parts) {
    for (const [role, operations] of Object.entries(part) as [
      ProbedRole,
      Partial<Record<Operation, Expectation>>,
    ][]) {
      result[role] = { ...result[role], ...operations };
    }
  }
  return result;
}

/** influx_auth reads for the sign-in, column by column (0012 §6, 03 P7 E-2, EC-5). */
const AUTH_SIGN_IN_READ: Expectation = {
  form: "autorisé",
  source: "0012 §6: sign-in reads of influx_auth (E-2), named columns",
};

const REFERENCE_READ: Expectation = {
  form: "autorisé",
  source:
    "03 §3 (reference lists read by every role with a context); 0003 GRANT SELECT",
};

/**
 * The Lot 2 reference lists loaded by 0201 (04 §4.2), price_bands apart: created by 0201, its rows
 * are loaded by 0304 (L3B).
 * Same rights as 0003: SELECT to the four business roles, with a context (aal2 for agent, admin).
 */
export const LOT2_REFERENCE_TABLES = [
  "reference.topics",
  "reference.networks",
  "reference.formats",
  "reference.sectors",
  "reference.usage_rights",
  "reference.audience_bands",
  "reference.engagement_bands",
  "reference.age_bands",
  "reference.audience_genders",
  "reference.editorial_tones",
  "reference.publication_frequencies",
  "reference.comment_bands",
  "reference.regions",
] as const;

const LOT2_REFERENCE_READ: Expectation = {
  form: "autorisé",
  source:
    "03 §3 (reference lists read by every role with a context); 0201 GRANT SELECT, as 0003",
};

/**
 * The eight list tables of the brand profile (0202, L2B), each with the insert of its probe: a
 * code of account A that the data set does not hold, within the cap of the list (`slot`).
 */
export const BRAND_PROFILE_LISTS: readonly {
  table: string;
  insertTemplate: string;
}[] = [
  {
    table: "profiles.advertiser_secondary_sectors",
    insertTemplate:
      "insert into profiles.advertiser_secondary_sectors (account_id, slot, sector_code) " +
      "values ($1, 2, 'home_garden')",
  },
  {
    table: "profiles.advertiser_target_markets",
    insertTemplate:
      "insert into profiles.advertiser_target_markets (account_id, slot, country_code) " +
      "values ($1, 5, 'DE')",
  },
  {
    table: "profiles.advertiser_working_languages",
    insertTemplate:
      "insert into profiles.advertiser_working_languages (account_id, language_code) " +
      "values ($1, 'en')",
  },
  {
    table: "profiles.advertiser_topics",
    insertTemplate:
      "insert into profiles.advertiser_topics (account_id, slot, topic_code) " +
      "values ($1, 3, 'travel')",
  },
  {
    table: "profiles.advertiser_networks",
    insertTemplate:
      "insert into profiles.advertiser_networks (account_id, network_code) " +
      "values ($1, 'youtube')",
  },
  {
    table: "profiles.advertiser_formats",
    insertTemplate:
      "insert into profiles.advertiser_formats (account_id, format_code) " +
      "values ($1, 'youtube_short')",
  },
  {
    table: "profiles.advertiser_audience_countries",
    insertTemplate:
      "insert into profiles.advertiser_audience_countries (account_id, slot, country_code) " +
      "values ($1, 5, 'DE')",
  },
  {
    table: "profiles.advertiser_usage_rights",
    insertTemplate:
      "insert into profiles.advertiser_usage_rights (account_id, usage_right_code) " +
      "values ($1, 'paid_whitelisting')",
  },
];

/**
 * The five list tables of the creator storefront (0216, L2D), each with the insert of its probe:
 * a code of account A that the data set does not hold, within the cap of the list (`slot`).
 */
export const CREATOR_PROFILE_LISTS: readonly {
  table: string;
  insertTemplate: string;
}[] = [
  {
    table: "profiles.creator_topics",
    insertTemplate:
      "insert into profiles.creator_topics (account_id, slot, topic_code) " +
      "values ($1, 3, 'travel')",
  },
  {
    table: "profiles.creator_publication_languages",
    insertTemplate:
      "insert into profiles.creator_publication_languages (account_id, slot, language_code) " +
      "values ($1, 5, 'de')",
  },
  {
    table: "profiles.creator_tones",
    insertTemplate:
      "insert into profiles.creator_tones (account_id, slot, tone_code) " +
      "values ($1, 2, 'expert')",
  },
  {
    table: "profiles.creator_formats",
    insertTemplate:
      "insert into profiles.creator_formats (account_id, format_code) " +
      "values ($1, 'ugc_photo')",
  },
  {
    table: "profiles.creator_usage_rights",
    insertTemplate:
      "insert into profiles.creator_usage_rights (account_id, usage_right_code, inclusion) " +
      "values ($1, 'paid_whitelisting', 'optional')",
  },
];

/**
 * The three exact audience tables of a network line (0217, L2D), each with the insert of its probe:
 * a row of the primary line of creator A that the data set does not hold. For account B the policy
 * refuses it (42501) before the composite foreign key is checked.
 */
export const CREATOR_AUDIENCE_TABLES: readonly {
  table: string;
  insertTemplate: string;
}[] = [
  {
    table: "profiles.creator_audience_countries",
    insertTemplate:
      "insert into profiles.creator_audience_countries " +
      "(social_account_id, account_id, slot, country_code, share_percent) " +
      `values ('${CREATOR_SOCIAL_ACCOUNT_IDS.a}', $1, 1, 'BE', 15)`,
  },
  {
    table: "profiles.creator_audience_ages",
    insertTemplate:
      "insert into profiles.creator_audience_ages " +
      "(social_account_id, account_id, age_band_code, share_percent) " +
      `values ('${CREATOR_SOCIAL_ACCOUNT_IDS.a}', $1, '35_44', 20)`,
  },
  {
    table: "profiles.creator_audience_genders",
    insertTemplate:
      "insert into profiles.creator_audience_genders " +
      "(social_account_id, account_id, gender_code, share_percent) " +
      `values ('${CREATOR_SOCIAL_ACCOUNT_IDS.a}', $1, 'other', 5)`,
  },
];

/**
 * 0303 (L3B): the campaign of a list row, by the account its probe is written for (`$1`): the
 * draft of advertiser A or B of the data set. A list row holds no account column; its campaign
 * says whose it is.
 */
const CAMPAIGN_OF_ACCOUNT =
  "(values " +
  `('${accountIdOf("advertiser", "a")}'::uuid, '${CAMPAIGN_IDS.a}'::uuid), ` +
  `('${accountIdOf("advertiser", "b")}'::uuid, '${CAMPAIGN_IDS.b}'::uuid)` +
  ") as campaign_of (account_id, campaign_id)";

/**
 * 0303 (L3B): the owner of a list row, read through its campaign under the RLS of the role taken
 * (NULL when the campaign is not visible, so that a visible row of another brand is reported).
 */
const CAMPAIGN_OWNER =
  "(select c.advertiser_account_id from campaigns.campaigns c where c.id = campaign_id)";

/**
 * The nine list tables of a campaign (0303, L3B), each with the insert of its probe: a code of the
 * draft of account A that the data set does not hold, within the cap of the list (`slot`). For
 * account B the policy refuses it (42501).
 */
const CAMPAIGN_LIST_PROBES: readonly (readonly [
  name: string,
  columns: string,
  values: string,
])[] = [
  ["campaign_key_messages", "position, body", "3, 'T2 probe message'"],
  [
    "campaign_deliverables",
    "slot, network_code, format_code, quantity",
    "10, 'youtube', 'youtube_short', 2",
  ],
  ["campaign_usage_territories", "slot, country_code", "5, 'DE'"],
  ["campaign_audience_countries", "slot, country_code", "5, 'DE'"],
  ["campaign_audience_languages", "language_code", "'de'"],
  ["campaign_audience_bands", "audience_band_code", "'nano'"],
  ["campaign_audience_age_bands", "age_band_code", "'45_plus'"],
  ["campaign_topics", "slot, topic_code", "3, 'travel'"],
  ["campaign_requested_items", "slot, item_code", "4, 'concept_proposal'"],
];

export const CAMPAIGN_LISTS: readonly {
  table: string;
  insertTemplate: string;
}[] = CAMPAIGN_LIST_PROBES.map(([name, columns, values]) => ({
  table: `campaigns.${name}`,
  insertTemplate:
    `insert into campaigns.${name} (campaign_id, ${columns}) ` +
    `select campaign_of.campaign_id, ${values} from ${CAMPAIGN_OF_ACCOUNT} ` +
    "where campaign_of.account_id = $1",
}));

export const TABLE_RIGHTS: readonly TableRights[] = [
  {
    table: "reference.countries",
    source: "0003",
    probeColumn: "code",
    expected: forRoles(BUSINESS, { select: REFERENCE_READ }),
  },
  {
    table: "reference.currencies",
    source: "0003",
    probeColumn: "code",
    expected: forRoles(BUSINESS, { select: REFERENCE_READ }),
  },
  {
    table: "reference.languages",
    source: "0003",
    probeColumn: "code",
    expected: forRoles(BUSINESS, { select: REFERENCE_READ }),
  },
  ...LOT2_REFERENCE_TABLES.map((table): TableRights => ({
    table,
    source: "0201 (rights of 0003, 04 §4.2)",
    probeColumn: "code",
    expected: forRoles(BUSINESS, { select: LOT2_REFERENCE_READ }),
  })),
  {
    table: "reference.price_bands",
    source: "0201 (rights of 0003; 04 §4.2 REVOKE); rows loaded by 0304",
    probeColumn: "code",
    expected: forRoles(BUSINESS, {
      select: {
        form: "autorisé",
        source:
          "0201: read like every reference list (GRANT unchanged); the grid is loaded by 0304 (L3B)",
      },
    }),
  },
  {
    table: "reference.network_url_hosts",
    source:
      "0217 (L2D, l2d/modele.md point 5): the hosts of the ten networks, rights of 0201",
    probeColumn: "network_code",
    expected: forRoles(BUSINESS, { select: LOT2_REFERENCE_READ }),
  },
  {
    table: "reference.campaign_types",
    source:
      "0303 (L3B, 09 RG18, l3b/modele.md §3): the seven campaign types, rights of 0201",
    probeColumn: "code",
    expected: forRoles(BUSINESS, { select: LOT2_REFERENCE_READ }),
  },
  {
    table: "identity.accounts",
    source: "0004 §6.1",
    probeColumn: "id",
    ownerColumn: "id",
    updateSet: "display_name = display_name",
    expected: merge(
      forRoles(MEMBERS, {
        select: {
          form: "propre",
          source: "03 §3.1 « Compte — lire ses propres données » S",
        },
        update: {
          form: "propre",
          source: "03 §3.1 « Compte — modifier ses propres données » S",
        },
      }),
      forRoles(INTERNAL, {
        select: {
          form: "autorisé",
          source: "03 §3.1 « Compte — lister et consulter (tous) » L·J",
        },
        update: {
          form: "propre",
          source: "03 §3.1 « Compte — modifier ses propres données » S",
        },
      }),
      { influx_auth: { select: AUTH_SIGN_IN_READ } },
    ),
  },
  {
    table: "identity.account_roles",
    source: "0004 §6.2",
    probeColumn: "account_id",
    ownerColumn: "account_id",
    expected: merge(
      forRoles(MEMBERS, {
        select: {
          form: "propre",
          source: "03 §3.1 « Compte — lire ses propres données » S",
        },
      }),
      forRoles(INTERNAL, {
        select: {
          form: "autorisé",
          source: "03 §3.1 « Compte — lister et consulter (tous) » L·J",
        },
      }),
      { influx_auth: { select: AUTH_SIGN_IN_READ } },
    ),
  },
  {
    table: "identity.agent_profiles",
    source: "0004 §6.3, 0012 §6",
    probeColumn: "account_id",
    expected: merge(
      forRoles(INTERNAL, {
        select: {
          form: "autorisé",
          source: "0004 §6.3 (internal information, never for a member)",
        },
      }),
      {
        influx_auth: {
          select: {
            form: "autorisé",
            source:
              "0012 §6: active, break-glass and pinned factor, for the backoffice sign-in (G-1)",
          },
        },
      },
    ),
  },
  {
    table: "identity.sessions",
    source: "0004 §6.4, 0012",
    probeColumn: "id",
    ownerColumn: "account_id",
    // Writable by influx_auth only (EC-29); a no-op on a column it may update.
    updateSet: "mfa_method = mfa_method",
    // A backoffice session of the elevated subject (agent A); dates and aal are computed (0012).
    insertTemplate:
      "insert into identity.sessions (token_hash, account_id, surface, mfa_method) " +
      "values (sha256(gen_random_uuid()::text::bytea), $1, 'backoffice', 'totp')",
    expected: merge(
      forRoles(BUSINESS, {
        select: {
          form: "propre",
          source: "03 §3.1 « Sessions — lister les siennes » S",
        },
      }),
      {
        influx_auth: {
          select: {
            form: "autorisé",
            source: "0012 §6: E-2 reads the session it creates or refreshes",
          },
          insert: {
            form: "autorisé",
            source:
              "EC-29 point 1: creation by influx_auth (E-2), named columns",
          },
          update: {
            form: "autorisé",
            source:
              "EC-40: freshness of R and revocation after failed R, backoffice sessions only",
          },
        },
      },
    ),
  },
  {
    table: "identity.mfa_recovery_codes",
    source:
      "0013 §1 (EC-17): no right for any execution role; definer functions only",
    probeColumn: "id",
    expected: {},
  },
  {
    table: "identity.mfa_enrollment_tokens",
    source: "0013 §2 (G-1 point 2): no right for any execution role",
    probeColumn: "id",
    expected: {},
  },
  {
    table: "identity.totp_replay_guards",
    source: "0013 §3 (EC-39): no right for any execution role",
    probeColumn: "account_id",
    expected: {},
  },
  {
    table: "identity.auth_request_throttle",
    source:
      "0014 (EC-3, EC-47): no right for any execution role; definer functions only",
    probeColumn: "scope",
    expected: {},
  },
  {
    table: "identity.terms_versions",
    source:
      "0005 §5.1; influx_auth: no right, reads through identity.terms_in_force() (0108, EC-62)",
    probeColumn: "id",
    expected: forRoles(BUSINESS, {
      select: {
        form: "autorisé",
        source: "03 §3.1 « terms_versions — lire la version en vigueur » L",
      },
    }),
  },
  {
    table: "identity.terms_acceptances",
    source: "0005 §5.2",
    appendOnly: true,
    probeColumn: "id",
    ownerColumn: "account_id",
    insertTemplate:
      "insert into identity.terms_acceptances (account_id, terms_version_id, channel, locale) " +
      "values ($1, (select v.id from identity.terms_versions v where v.document_kind = 'privacy_policy' " +
      "and v.locale = 'fr' and v.effective_to is null), 're_acceptance', 'fr')",
    // The French privacy policy in force: PROBE_TERMS_VERSION_ID on a fresh stack, the published
    // draft on a workstation (21 EC-62). Read under the caller's rights, like the trigger: without
    // context nothing is read, and the trigger refuses the null version with the same code.
    // identity.prepare_terms_acceptance() (0005) reads the version with the caller's rights:
    // without context the version is invisible and the trigger refuses first, 23503, with the
    // same message as an unknown version (21 §3 EC-35).
    filteredInsertCode: "23503",
    expected: merge(
      forRoles(MEMBERS, {
        select: {
          form: "propre",
          source: "03 §3.1 « terms_acceptances — lire » S",
        },
        insert: {
          form: "propre",
          source: "03 §3.1 « terms_acceptances — écrire » C(5)",
        },
      }),
      forRoles(INTERNAL, {
        select: {
          form: "autorisé",
          source: "03 §3.1 « terms_acceptances — lire » L·J",
        },
      }),
    ),
  },
  {
    table: "identity.consent_events",
    source:
      "0005 §5.3; 0119 (J7, RG73): a member changes his consent through " +
      "identity.set_marketing_consent() only, never by a direct INSERT (probed refused)",
    appendOnly: true,
    probeColumn: "id",
    ownerColumn: "account_id",
    insertTemplate:
      "insert into identity.consent_events (account_id, purpose, granted, source) " +
      "values ($1, 'marketing_email', false, 'account_settings')",
    expected: merge(
      forRoles(MEMBERS, {
        select: {
          form: "propre",
          source: "03 §3.5 consent, own history; 0005 §5.3",
        },
      }),
      forRoles(INTERNAL, {
        select: {
          form: "autorisé",
          source: "03 §3.5 consent read, never written, by agent and admin",
        },
      }),
    ),
  },
  {
    table: "audit.event_types",
    source: "0006 §8",
    probeColumn: "code",
    expected: forRoles(INTERNAL, {
      select: {
        form: "autorisé",
        source: "0006 §8 (closed list of codes, internal read)",
      },
    }),
  },
  {
    table: "audit.audit_events",
    source: "0006 §8",
    appendOnly: true,
    probeColumn: "seq",
    expected: {
      influx_admin: {
        select: {
          form: "autorisé",
          source: "03 §3.6 register read by admin; C(38) agent: EC-31",
        },
      },
    },
  },
  {
    table: "audit.chain_checks",
    source: "0006 §8",
    appendOnly: true,
    // Not `id`: an identity column GENERATED ALWAYS refuses `set id = id` before any privilege.
    probeColumn: "chain_key",
    expected: {
      influx_admin: {
        select: {
          form: "autorisé",
          source: "03 §3.6 verifications read by admin",
        },
      },
    },
  },
  {
    table: "billing.commission_rates",
    source: "0007",
    probeColumn: "id",
    expected: {
      influx_admin: {
        select: {
          form: "vide",
          source: "03 §3.5 C(32): read by admin, EMPTY at the MVP (T16.3)",
        },
      },
    },
  },
  {
    table: "backoffice.ownership_assignments",
    source: "0008",
    probeColumn: "id",
    expected: forRoles(INTERNAL, {
      select: {
        form: "autorisé",
        source: "0008 (ownership history, internal read)",
      },
    }),
  },
  {
    table: "leads.transactional_sends",
    source: "0015 (D43, EC-6, EC-7)",
    // influx_auth reads id, reference and status only (not account_id): the probes address the
    // table by status, a no-op on the outcome of the queued P0 lines (policy: p0 and queued).
    probeColumn: "status",
    insertTemplate:
      "insert into leads.transactional_sends (email_code, priority, account_id, locale) " +
      "values ('auth.login_code', 'p0', $1, 'fr')",
    expected: {
      influx_auth: {
        select: {
          form: "autorisé",
          source: "0015: E-1 reads back its P0 line (id, reference, status)",
        },
        insert: {
          form: "autorisé",
          source: "0015, D43: E-1 journals the P0 sign-in code",
        },
        update: {
          form: "autorisé",
          source:
            "0015, D43: the outcome of the single attempt (sent or failed)",
        },
      },
    },
  },
  {
    table: "leads.outbox_events",
    source: "0101 (04 §5.8, §6; D18)",
    // Not `id`: an identity column GENERATED ALWAYS refuses `set id = id` before any privilege.
    probeColumn: "status",
    expected: forRoles(INTERNAL, {
      select: {
        form: "autorisé",
        source:
          "0101, 04 §6 « L »: the queue read by the backoffice (05 RG97 to RG101); replay at J8",
      },
    }),
  },
  {
    table: "leads.contact_sync_states",
    source: "0101 (04 §5.8, §10.7)",
    probeColumn: "destination",
    expected: forRoles(INTERNAL, {
      select: {
        form: "autorisé",
        source:
          "0101, 04 §10.7: synchronisation state per contact, backoffice read; written by " +
          "leads.complete_outbox_attempt() (0111), never by a table right of influx_worker",
      },
    }),
  },
  {
    table: "leads.sync_settings",
    source:
      "0103 (EC-8): no right for any execution role; read by identity.provision_account() (0106), " +
      "by leads.begin_outbox_attempt() (0111), written by the admin function at J8",
    probeColumn: "key",
    expected: {},
  },
  {
    table: "identity.email_delivery_incidents",
    source: "0105 (04 §5.1, D37)",
    appendOnly: true,
    // Not `id`: an identity column GENERATED ALWAYS refuses `set id = id` before any privilege.
    probeColumn: "channel",
    expected: forRoles(INTERNAL, {
      select: {
        form: "autorisé",
        source:
          "03 §3.1 « Compte — lister et consulter (tous) » L·J; writer: the worker at J7",
      },
    }),
  },
  {
    table: "profiles.advertiser_profiles",
    source: "0106 (04 §5.2, minimal form); 0202 (L2B, the full profile)",
    probeColumn: "account_id",
    ownerColumn: "account_id",
    // A column of blocks 1 to 3 the owner may update (0202); status and legal_name are not his.
    updateSet: "presentation = presentation",
    expected: merge(
      {
        influx_advertiser: {
          select: {
            form: "propre",
            source: "04 §6 « S »: the advertiser reads their own profile",
          },
          update: {
            form: "propre",
            source:
              "03 §3.2 « Profil marque — modifier » S; 0202: the columns of blocks 1 to 3, " +
              "never status (0203) nor legal_name (0122)",
          },
        },
      },
      forRoles(INTERNAL, {
        select: {
          form: "autorisé",
          source: "04 §6 « L »: agent and admin read every advertiser profile",
        },
      }),
    ),
  },
  ...BRAND_PROFILE_LISTS.map(({ table, insertTemplate }): TableRights => ({
    table,
    source: "0202 (06 RG15, RG27; L2B): a list of the brand profile",
    probeColumn: "account_id",
    ownerColumn: "account_id",
    insertTemplate,
    expected: merge(
      {
        influx_advertiser: {
          select: {
            form: "propre",
            source:
              "03 §3.2 « Profil marque — lire » S: the owner's own choices",
          },
          insert: {
            form: "propre",
            source:
              "03 §3.2 « Profil marque — modifier » S: a choice added to his own list",
          },
          delete: {
            form: "propre",
            source:
              "03 §3.2 « Profil marque — modifier » S: a list is replaced, never updated",
          },
        },
      },
      forRoles(INTERNAL, {
        select: {
          form: "autorisé",
          source: "03 §3.2 « Profil marque — lire » L·J: agent and admin, aal2",
        },
      }),
    ),
  })),
  {
    table: "profiles.advertiser_contact_details",
    source:
      "0202 (06 RG35, RG37; D40, D46): the contact person; NOTHING for influx_creator " +
      "(03 C(9): the first name at Lot 4 only, never the coordinates)",
    probeColumn: "account_id",
    ownerColumn: "account_id",
    updateSet: "contact_phone = contact_phone",
    // The data set gives A a row: the probe of A goes through the update path of the upsert.
    insertTemplate:
      "insert into profiles.advertiser_contact_details (account_id, contact_first_name) " +
      "values ($1, 'T2 probe') on conflict (account_id) " +
      "do update set contact_first_name = excluded.contact_first_name",
    expected: merge(
      {
        influx_advertiser: {
          select: {
            form: "propre",
            source:
              "03 §3.2 « Profil marque — lire les coordonnées directes » S",
          },
          insert: {
            form: "propre",
            source:
              "03 §3.2 « Profil marque — modifier » S: his contact person",
          },
          update: {
            form: "propre",
            source:
              "03 §3.2 « Profil marque — modifier » S: his contact person",
          },
        },
      },
      forRoles(INTERNAL, {
        select: {
          form: "autorisé",
          source:
            "03 §3.2 « Profil marque — lire les coordonnées directes » L·J; 06 RG37: aal2",
        },
      }),
    ),
  },
  {
    table: "profiles.brand_logo_objects",
    source:
      "0204 (04 §5.11 rule 3; jalons/l2b/stockage.md §3, §5; D80): one row per object of the " +
      "bucket brand-logo; written by the member doors of 0204 only (influx_identity_definer)",
    probeColumn: "account_id",
    ownerColumn: "account_id",
    expected: merge(
      {
        influx_advertiser: {
          select: {
            form: "propre",
            source:
              "03 §3.2 « Profil marque — lire » S: the owner's logo rows; no write (the doors)",
          },
        },
      },
      forRoles(INTERNAL, {
        select: {
          form: "autorisé",
          source:
            "03 §3.2 « Profil marque — lire » L·J: agent and admin, aal2 (EC-L2B-08-4)",
        },
      }),
    ),
  },
  {
    table: "profiles.storage_quotas",
    source:
      "0204 (03 P10.7, 18 T9.8; stockage.md §6): no right for any execution role; read by the " +
      "member doors of 0204 (influx_identity_definer)",
    probeColumn: "bucket_id",
    expected: {},
  },
  {
    table: "profiles.storage_daily_usage",
    source:
      "0204 (03 P10.7, 18 T9.8; stockage.md §6): no right for any execution role; counted by " +
      "the member doors of 0204, deleted by the erasure (influx_privacy_definer)",
    probeColumn: "account_id",
    expected: {},
  },
  {
    table: "profiles.moderated_fields",
    source:
      "0207 (L2C, 04 §5.2, 06 RG9, jalons/l2c/file.md A4): the closed list of the re-validated " +
      "fields, written by the migrations only",
    probeColumn: "code",
    expected: forRoles(INTERNAL, {
      select: {
        form: "autorisé",
        source:
          "15 RG26: the fields of a revision named on the decision screen, aal2",
      },
    }),
  },
  {
    table: "profiles.advertiser_rejection_reasons",
    source:
      "0207 (L2C, 04 §3.1, 06 RG66, file.md A6): the closed list of the refusal reasons of " +
      "queue 1, written by the migrations only",
    probeColumn: "code",
    expected: forRoles(INTERNAL, {
      select: {
        form: "autorisé",
        source:
          "06 RG65, RG66: the reasons offered to the agent who decides, aal2",
      },
    }),
  },
  {
    table: "profiles.advertiser_review_entries",
    source:
      "0207 (L2C, file.md A1, D81): the entries of queue 1, opened by the member doors " +
      "(influx_identity_definer), decided by the functions of 07 only",
    probeColumn: "account_id",
    ownerColumn: "account_id",
    expected: merge(
      {
        influx_advertiser: {
          select: {
            form: "propre",
            source:
              "file.md A1: the brand reads its own entries, never the lock, an agent, the " +
              "deadlines nor the internal comment (column grants)",
          },
        },
      },
      forRoles(INTERNAL, {
        select: {
          form: "autorisé",
          source:
            "15 RG26, RG36 C(3): agent and admin read the queue in aal2, never their own account",
        },
      }),
    ),
  },
  {
    table: "profiles.profile_field_revisions",
    source:
      "0207 (L2C, 04 §5.2, file.md A1): the submitted values of moderated fields, written by the " +
      "member door of 06 only, deleted by the erasure (influx_privacy_definer)",
    probeColumn: "account_id",
    ownerColumn: "account_id",
    expected: merge(
      {
        influx_advertiser: {
          select: {
            form: "propre",
            source: "06 RG9: the brand reads its own submitted values",
          },
        },
      },
      forRoles(INTERNAL, {
        select: {
          form: "autorisé",
          source:
            "15 RG26, RG36 C(3): agent and admin read the revisions in aal2, never their own account",
        },
      }),
    ),
  },
  {
    table: "profiles.creator_public_profiles",
    source:
      "0216 (L2D, 04 §5.2, 07 RG16 layer A; l2d/modele.md « Droits »): NOTHING for " +
      "influx_advertiser at Lot 2 (EC-L2D-1, P5); inserted by identity.provision_account() " +
      "(influx_identity_definer)",
    probeColumn: "account_id",
    ownerColumn: "account_id",
    // One of the ten entered columns; status, alias, public_ref and the derived bands are not his.
    updateSet: "headline = headline",
    expected: merge(
      {
        influx_creator: {
          select: {
            form: "propre",
            source:
              "modele.md « Droits »: the creator reads his own storefront",
          },
          update: {
            form: "propre",
            source:
              "modele.md « Droits »: the ten entered columns of his storefront, never status, " +
              "alias, public_ref nor a derived band (fiche invariant 7)",
          },
        },
      },
      forRoles(INTERNAL, {
        select: {
          form: "autorisé",
          source:
            "modele.md « Droits »: agent and admin read every storefront, aal2",
        },
      }),
    ),
  },
  ...CREATOR_PROFILE_LISTS.map(({ table, insertTemplate }): TableRights => ({
    table,
    source:
      "0216 (L2D, 07 RG26, RG33, RG34, RG64, RG73): a list of the creator storefront; NOTHING " +
      "for influx_advertiser (EC-L2D-1)",
    probeColumn: "account_id",
    ownerColumn: "account_id",
    insertTemplate,
    expected: merge(
      {
        influx_creator: {
          select: {
            form: "propre",
            source: "modele.md « Droits »: the creator's own choices",
          },
          insert: {
            form: "propre",
            source: "modele.md « Droits »: a choice added to his own list",
          },
          delete: {
            form: "propre",
            source: "modele.md « Droits »: a list is replaced, never updated",
          },
        },
      },
      forRoles(INTERNAL, {
        select: {
          form: "autorisé",
          source: "modele.md « Droits »: agent and admin, aal2",
        },
      }),
    ),
  })),
  {
    table: "profiles.creator_identities",
    source:
      "0217 (L2D, 04 §5.2 and §6.2 (c), 07 RG16 layer N; l2d/modele.md « Droits »): NOTHING for " +
      "influx_advertiser, ever (P5, 04 §11.3, non reversible); the row is inserted with the " +
      "storefront (influx_identity_definer)",
    probeColumn: "account_id",
    ownerColumn: "account_id",
    updateSet: "legal_first_name = legal_first_name",
    expected: merge(
      {
        influx_creator: {
          select: {
            form: "propre",
            source:
              "04 §6.2 (c), modele.md « Droits »: the creator reads his own identity",
          },
          update: {
            form: "propre",
            source:
              "modele.md « Droits »: the nine entered columns of his own identity, never inserted " +
              "nor deleted by him",
          },
        },
      },
      forRoles(INTERNAL, {
        select: {
          form: "autorisé",
          source: "04 §6.2 (c), modele.md « Droits »: agent and admin, aal2",
        },
      }),
    ),
  },
  // The two derived tables BEFORE the exact audience and the network lines: their delete probes
  // take the derived rows of account A with them (on delete cascade, the refresh of 0218).
  ...[
    {
      table: "profiles.creator_public_networks",
      what: "the bands of each network line (07 RG22, RG45, RG114, RG115; modele.md point 1)",
    },
    {
      table: "profiles.creator_public_audience",
      what: "the share bands of the primary line (07 RG58, EC-L2D-9)",
    },
  ].map(({ table, what }): TableRights => ({
    table,
    source:
      `0218 (L2D, 04 §5.2, 07 RG16 layer A; l2d/modele.md « Droits »): ${what}, derived by ` +
      "influx_identity_definer, written by no member; NOTHING for influx_advertiser at Lot 2 " +
      "(EC-L2D-1, P5)",
    probeColumn: "account_id",
    ownerColumn: "account_id",
    expected: merge(
      {
        influx_creator: {
          select: {
            form: "propre",
            source:
              "modele.md « Droits »: the creator reads his own derived rows",
          },
        },
      },
      forRoles(INTERNAL, {
        select: {
          form: "autorisé",
          source: "modele.md « Droits »: agent and admin, aal2",
        },
      }),
    ),
  })),
  // The three exact audience tables BEFORE the network lines: the delete probe of a line takes its
  // audience with it (on delete cascade), and their own probes need the rows of the data set.
  ...CREATOR_AUDIENCE_TABLES.map(({ table, insertTemplate }): TableRights => ({
    table,
    source:
      "0217 (L2D, 07 RG57, RG59 layer I; l2d/modele.md « Droits », EC-02-6): the exact audience " +
      "of a network line; NOTHING for influx_advertiser before the reveal (0401)",
    probeColumn: "account_id",
    ownerColumn: "account_id",
    insertTemplate,
    expected: merge(
      {
        influx_creator: {
          select: {
            form: "propre",
            source: "modele.md « Droits »: the audience of his own lines",
          },
          insert: {
            form: "propre",
            source:
              "modele.md « Droits »: a row added to his own line (composite foreign key)",
          },
          delete: {
            form: "propre",
            source:
              "modele.md « Droits »: a breakdown is replaced, never updated",
          },
        },
      },
      forRoles(INTERNAL, {
        select: {
          form: "autorisé",
          source: "modele.md « Droits »: agent and admin, aal2",
        },
      }),
    ),
  })),
  {
    table: "profiles.creator_refused_sectors",
    source:
      "0217 (L2D, 07 RG75 layer N; l2d/modele.md « Droits »): never exposed, NOTHING for " +
      "influx_advertiser, ever",
    probeColumn: "account_id",
    ownerColumn: "account_id",
    insertTemplate:
      "insert into profiles.creator_refused_sectors (account_id, sector_code) " +
      "values ($1, 'crypto')",
    expected: merge(
      {
        influx_creator: {
          select: {
            form: "propre",
            source: "modele.md « Droits »: his own refused sectors",
          },
          insert: {
            form: "propre",
            source: "modele.md « Droits »: a sector added to his own list",
          },
          delete: {
            form: "propre",
            source: "modele.md « Droits »: a list is replaced, never updated",
          },
        },
      },
      forRoles(INTERNAL, {
        select: {
          form: "autorisé",
          source: "modele.md « Droits »: agent and admin, aal2",
        },
      }),
    ),
  },
  // 0413 (SAA-01, DG-5): placed BEFORE profiles.creator_social_accounts because its creator DELETE
  // probe cascades to social.connections and would otherwise empty creator A's rows first.
  {
    table: "social.connections",
    source:
      "0413 (02 §3.1-3.2, 03 RG-SA08..RG-SA16): official OAuth connections without tokens; " +
      "NOTHING for influx_advertiser (DG-5, P1-P7)",
    probeColumn: "account_id",
    ownerColumn: "account_id",
    // 0466 (SAI-03, SA1-JOURNAL): agent and admin read through the journaled doors only
    expected: {
      influx_creator: {
        select: {
          form: "propre",
          source:
            "02 §3.1, 03 RG-SA03: creator reads own OAuth connections without tokens",
        },
      },
    },
  },
  // 0414 (SAA-02, DG-5): placed BEFORE profiles.creator_social_accounts for the same cascade reason.
  {
    table: "social.account_snapshots",
    source:
      "0414 (02 §3.1-3.2, 03 RG-SA30..RG-SA35, DG-10): normalized account metric snapshots; " +
      "ZERO right for influx_advertiser",
    probeColumn: "account_id",
    ownerColumn: "account_id",
    // 0466 (SAI-03, SA1-JOURNAL): agent and admin read through the journaled doors only
    expected: {
      influx_creator: {
        select: {
          form: "propre",
          source:
            "02 §3.1: creator reads own normalized account snapshots only",
        },
      },
    },
  },
  {
    table: "social.audience_demographics_snapshots",
    source:
      "0414 (02 §3.1-3.2, 03 RG-SA34, 04 §2, D15): aggregated adult-only API audience " +
      "demographics; ZERO right for influx_advertiser",
    probeColumn: "account_id",
    ownerColumn: "account_id",
    // 0466 (SAI-03, SA1-JOURNAL): agent and admin read through the journaled doors only
    expected: {
      influx_creator: {
        select: {
          form: "propre",
          source:
            "04 §2: creator reads own aggregated API audience demographics",
        },
      },
    },
  },
  // 0456 (SAD-02, sad/modele.md §1): placed BEFORE profiles.creator_social_accounts for the same
  // cascade reason (FK on the line, ON DELETE CASCADE). ZERO right for influx_advertiser (invariant 6).
  {
    table: "social.audience_sharing_consents",
    source:
      "0456 (02 §3.2, 04 RG-CONF04 to RG-CONF08, D116): demographic display consent of a line per " +
      "dimension, written by social.set_own_audience_sharing_consents only; ZERO right for influx_advertiser",
    probeColumn: "dimension",
    ownerColumn: "account_id",
    // 0466 (SAI-03, SA1-JOURNAL): agent and admin read through the journaled doors only
    expected: {
      influx_creator: {
        select: {
          form: "propre",
          source:
            "02 §4, sad/modele.md §1: the creator reads the consents of his own lines",
        },
      },
    },
  },
  {
    table: "social.audience_sharing_consent_events",
    source:
      "0456 (04 RG-CONF20): append-only probatory log of the demographic display consents, written " +
      "by the doors of influx_social_definer and the reprise D116; ZERO right for influx_advertiser",
    probeColumn: "dimension",
    ownerColumn: "account_id",
    // 0466 (SAI-03, SA1-JOURNAL): agent and admin read through the journaled doors only
    expected: {
      influx_creator: {
        select: {
          form: "propre",
          source:
            "04 RG-CONF20, identity.consent_events pattern: the creator reads his own consent history",
        },
      },
    },
  },
  // 0460 (SAG-03, sag/modele.md §1): placed BEFORE profiles.creator_social_accounts for the same
  // cascade reason (FK on the line, ON DELETE CASCADE). ZERO right for influx_advertiser (D118).
  {
    table: "social.score_snapshots",
    source:
      "0460 (02 l. 218-253, sag/modele.md §1, D118): history of the Trust and Performance scores of a " +
      "line and of the account composite, written by social.persist_scores only; ZERO right for influx_advertiser",
    probeColumn: "score_type",
    ownerColumn: "account_id",
    // 0466 (SAI-03, SA1-JOURNAL): agent and admin read through the journaled doors only
    expected: {
      influx_creator: {
        select: {
          form: "propre",
          source:
            "sag/modele.md §1, 03 US-SC: the creator reads his own scores (history and current)",
        },
      },
    },
  },
  {
    table: "social.anomaly_signals",
    source:
      "0460 (sag/modele.md §1, SAFS-6): integrity signals of a line, one per domain key, written by " +
      "social.persist_scores; the creator and the brand never read them; ZERO right for influx_advertiser",
    probeColumn: "signal_code",
    ownerColumn: "account_id",
    // 0466 (SAI-03, SA1-JOURNAL): agent and admin read through the journaled doors only
    expected: {},
  },
  {
    table: "social.benchmark_cohort_samples",
    source:
      "0460 (sag/modele.md §1, D123): cohort values of a line, read grouped by social.read_benchmarks " +
      "only, erased at a disconnection; no right for any execution role (definer only)",
    probeColumn: "metric",
    ownerColumn: "account_id",
    expected: {},
  },
  {
    table: "social.score_jobs",
    source:
      "0460 (sag/modele.md §1, RG-SC03): the score queue, one row per line, written by the triggers " +
      "and the E-8 doors of influx_social_definer; no right for any execution role",
    probeColumn: "reasons",
    ownerColumn: "account_id",
    expected: {},
  },
  {
    table: "profiles.creator_social_accounts",
    source:
      "0217 (L2D, 04 §5.2, 07 RG41 to RG47 layer I; l2d/modele.md « Droits »): NOTHING for " +
      "influx_advertiser before the reveal of Lot 4 (0401)",
    probeColumn: "account_id",
    ownerColumn: "account_id",
    // One entered column; figures_source, figures_measured_at and network_code are not his.
    updateSet: "handle = handle",
    insertTemplate:
      "insert into profiles.creator_social_accounts (account_id, network_code, handle) " +
      "values ($1, 'youtube', 't2_probe_line')",
    expected: merge(
      {
        influx_creator: {
          select: {
            form: "propre",
            source: "modele.md « Droits »: his own network lines",
          },
          insert: {
            form: "propre",
            source:
              "modele.md « Droits »: a line declared with its entered columns, never its source " +
              "nor its date",
          },
          update: {
            form: "propre",
            source:
              "modele.md « Droits »: the entered columns of his own line (EC-L2D-04-1: never its " +
              "network)",
          },
          delete: {
            form: "propre",
            source:
              "modele.md « Droits »: a line removed, its audience with it",
          },
        },
      },
      forRoles(INTERNAL, {
        select: {
          form: "autorisé",
          source: "modele.md « Droits »: agent and admin, aal2",
        },
      }),
    ),
  },
  {
    table: "profiles.creator_network_metrics_history",
    source:
      "0217 (L2D, 07 RG119 layer N, 04 §12.12 point 6): append-only, read by agent and admin " +
      "only; written by 0218, deleted with the account only (0219, Q18)",
    appendOnly: true,
    probeColumn: "account_id",
    expected: forRoles(INTERNAL, {
      select: {
        form: "autorisé",
        source:
          "04 §12.12 point 6, 07 RG119: the commercial and the administrator see the evolution, aal2",
      },
    }),
  },
  // 0242 (L2G commit 02, jalons/l2g/modele.md §2): the portfolio. influx_advertiser holds nothing on
  // it (fiche invariant 1, D82 (7): the brand's read of a visual comes at Lot 3); nobody writes it
  // directly: the creator doors (influx_creator_profile_definer), the decisions (0244), the purge.
  {
    table: "profiles.portfolio_rejection_reasons",
    source:
      "0242 (07 RG79, RG82, RG83; modele §2): the closed grid of queue 3, written by the " +
      "migrations only",
    probeColumn: "code",
    expected: forRoles(INTERNAL, {
      select: {
        form: "autorisé",
        source:
          "07 RG78, RG79: the moderator applies the closed grid; agent and admin, aal2",
      },
    }),
  },
  {
    table: "profiles.portfolio_items",
    source:
      "0242 (04 l. 1286, §5.11; modele §2): the visuals and the entries of queue 3, never the " +
      "key to an internal (read through its functions, 0244, journalled)",
    probeColumn: "account_id",
    ownerColumn: "account_id",
    expected: merge(
      {
        influx_creator: {
          select: {
            form: "propre",
            source:
              "modele §2: the creator reads his own visuals, never the lock, the agent, the " +
              "deadlines, the internal comment nor the checksum (column grants)",
          },
        },
      },
      forRoles(INTERNAL, {
        select: {
          form: "autorisé",
          source:
            "07 RG78, 15 RG26, RG36 C(3): agent and admin read queue 3 in aal2, never their own " +
            "account, never the key",
        },
      }),
    ),
  },
  {
    table: "profiles.portfolio_brand_declarations",
    source:
      "0242 (07 RG83; modele §2): the statement of a creator, timestamped and immutable; written " +
      "by the caption door of 0243, deleted by the erasure only",
    probeColumn: "account_id",
    ownerColumn: "account_id",
    expected: merge(
      {
        influx_creator: {
          select: {
            form: "propre",
            source: "07 RG83: the creator reads the statements he made",
          },
        },
      },
      forRoles(INTERNAL, {
        select: {
          form: "autorisé",
          source:
            "07 RG83: the moderator checks the statement of a caption naming a brand; aal2, " +
            "never his own account",
        },
      }),
    ),
  },
  // 0243 (L2G commit 03, jalons/l2g/modele.md §2): queue 2. influx_advertiser holds nothing on it
  // (fiche invariant 16, modele point 1: a creator revision carries a handle of layer I); nobody
  // writes it directly: the creator doors (influx_creator_profile_definer), the decisions (0244).
  {
    table: "profiles.creator_rejection_reasons",
    source:
      "0243 (07 RG96; modele §2): the closed list of queue 2, written by the migrations only",
    probeColumn: "code",
    expected: forRoles(INTERNAL, {
      select: {
        form: "autorisé",
        source:
          "07 RG96: the agent refuses with a reason of the list; agent and admin, aal2",
      },
    }),
  },
  {
    table: "profiles.creator_review_entries",
    source:
      "0243 (07 RG4 to RG10; modele point 1): the entries of queue 2, opened by the creator doors",
    probeColumn: "account_id",
    ownerColumn: "account_id",
    expected: merge(
      {
        influx_creator: {
          select: {
            form: "propre",
            source:
              "07 RG10: the creator reads his own entries, never the lock, the agent, the " +
              "deadlines nor the internal comment (column grants)",
          },
        },
      },
      forRoles(INTERNAL, {
        select: {
          form: "autorisé",
          source:
            "07 RG93, 15 RG26, RG36 C(3): agent and admin read queue 2 in aal2, never their own " +
            "account",
        },
      }),
    ),
  },
  {
    table: "profiles.creator_field_revisions",
    source:
      "0243 (07 RG9, CA48; modele point 1): the values proposed on a published creator profile",
    probeColumn: "account_id",
    ownerColumn: "account_id",
    expected: merge(
      {
        influx_creator: {
          select: {
            form: "propre",
            source: "07 RG9: the creator reads the values he proposed",
          },
        },
      },
      forRoles(INTERNAL, {
        select: {
          form: "autorisé",
          source:
            "07 RG9, RG93: the agent examines the proposed values in aal2, never his own account",
        },
      }),
    ),
  },
  // 0221 (L2E commit 05, jalons/l2e/modele.md §3): the schema verification. influx_advertiser holds
  // nothing on it, USAGE included (fiche invariant 1, EC-L2E-18, 04 §7.5): every cell of his is
  // refus_droit. Nobody writes directly: the doors (0222, 0223) and the decisions (0224).
  {
    table: "verification.rejection_reasons",
    source:
      "0221 (08 RG57, 06 RG51-RG52, EC-L2E-11): the two closed lists of the refusal, written by " +
      "the migrations only",
    probeColumn: "code",
    expected: forRoles(INTERNAL, {
      select: {
        form: "autorisé",
        source:
          "08 RG56, RG57: the agent chooses a typed reason; agent and admin, aal2",
      },
    }),
  },
  {
    table: "verification.revocation_reasons",
    source:
      "0221 (08 RG73, 04 l. 1627): the five reasons of a withdrawal, written by the migrations only",
    probeColumn: "code",
    expected: forRoles(INTERNAL, {
      select: {
        form: "autorisé",
        source: "08 RG73, RG74: agent and admin, aal2",
      },
    }),
  },
  {
    table: "verification.registry_sources",
    source:
      "0221 (06 RG52, D79 (12), l2e/registres.md): the free public registers, written by the " +
      "migrations, then by the admin function of 0224 (influx_verification_definer)",
    probeColumn: "id",
    expected: forRoles(INTERNAL, {
      select: {
        form: "autorisé",
        source:
          "06 RG52: the agent consults the source of the country; agent and admin, aal2",
      },
    }),
  },
  {
    table: "verification.verification_requests",
    source:
      "0221 (D81, l2e/modele.md §3): queue 4, opened by the member doors (0222), decided by the " +
      "functions of 0224 only",
    probeColumn: "account_id",
    ownerColumn: "account_id",
    expected: merge(
      {
        influx_creator: {
          select: {
            form: "propre",
            source:
              "03 §3.3, modele §3: the creator reads his own requests, never the lock, an agent, " +
              "the deadlines, the internal comment, the re-examination nor the escalation (column grants)",
          },
        },
      },
      forRoles(INTERNAL, {
        select: {
          form: "autorisé",
          source:
            "08 RG61, 15 RG26, RG36 C(3): agent and admin read queue 4 in aal2, never their own account",
        },
      }),
    ),
  },
  {
    table: "verification.ownership_codes",
    source:
      "0221 (08 RG21-RG25, 04 l. 1532): the code of a request and the finding of the agent; " +
      "issued by the doors (0222), observed by the decisions (0224)",
    probeColumn: "account_id",
    ownerColumn: "account_id",
    expected: merge(
      {
        influx_creator: {
          select: {
            form: "propre",
            source:
              "08 RG22, RG23: the creator reads his codes, never the finding (column grants)",
          },
        },
      },
      forRoles(INTERNAL, {
        select: {
          form: "autorisé",
          source:
            "08 RG25: the agent compares the code he reads on line; aal2, never his own account",
        },
      }),
    ),
  },
  {
    table: "verification.evidence_files",
    source:
      "0221 (D82, 04 l. 1561, C(13)): the rows of the evidence, never the key (read through " +
      "verification.read_evidence(), 0224, journalled); life by the doors and the task of 0223",
    probeColumn: "account_id",
    ownerColumn: "account_id",
    expected: merge(
      {
        influx_creator: {
          select: {
            form: "propre",
            source:
              "EC-L2E-7: the creator reads the metadata of his evidence, never the key nor the checksum",
          },
        },
      },
      forRoles(INTERNAL, {
        select: {
          form: "autorisé",
          source:
            "08 RG83, RG84: agent and admin read the metadata in aal2, never the key, never their own account",
        },
      }),
    ),
  },
  {
    table: "verification.badges",
    source:
      "0221 (04 l. 1586, l. 6391): what the badge asserts, written by the decisions of 0224 only",
    probeColumn: "account_id",
    ownerColumn: "account_id",
    expected: merge(
      {
        influx_creator: {
          select: {
            form: "propre",
            source:
              "08 RG4, RG96: the creator reads his badges, their date, source and period, never " +
              "the agent, the figures nor the observed handle (column grants)",
          },
        },
      },
      forRoles(INTERNAL, {
        select: {
          form: "autorisé",
          source:
            "08 RG41: agent and admin read the finding and the declared values in aal2, never their own account",
        },
      }),
    ),
  },
  // 0231 (L2F commit 06, l2f/modele.md §2, point 4): the request of a withdrawal under 2V, its
  // message to the member. No right for any execution role: written and read by the functions of
  // influx_verification_definer only (request_badge_revocation, read_badge_revocation, revoke_badge,
  // read_account_badges); nothing for a member (fiche invariant 10).
  {
    table: "verification.badge_revocation_requests",
    source:
      "0231 (08 RG75, 03 §3.2 2V): no right for any execution role; definer functions only",
    probeColumn: "badge_id",
    expected: {},
  },
  // 0232 (L2F commit 07, l2f/modele.md §2): the two closed lists of a contest and queue 5. Nobody
  // writes directly: the creator door (submit_own_dispute) and the functions of
  // influx_verification_definer; nothing for influx_advertiser (fiche invariant 10).
  {
    table: "verification.dispute_reasons",
    source:
      "0232 (08 RG77, écart 4): the creator's reasons to contest, written by the migrations only",
    probeColumn: "code",
    expected: forRoles(INTERNAL, {
      select: {
        form: "autorisé",
        source:
          "08 RG77: the reviewer reads the reason of the contest; agent and admin, aal2",
      },
    }),
  },
  {
    table: "verification.dispute_outcome_reasons",
    source:
      "0232 (08 RG77, l2f/textes.md « Issue »): the reasons of an outcome, written by the migrations only",
    probeColumn: "code",
    expected: forRoles(INTERNAL, {
      select: {
        form: "autorisé",
        source:
          "08 RG77: the reviewer chooses a typed outcome; agent and admin, aal2",
      },
    }),
  },
  {
    table: "verification.disputes",
    source:
      "0232 (08 RG77, 15 RG29 file 5): written by verification.submit_own_dispute() and the " +
      "functions of 0232 only",
    probeColumn: "account_id",
    ownerColumn: "account_id",
    expected: merge(
      {
        influx_creator: {
          select: {
            form: "propre",
            source:
              "08 RG77, modele §2: the creator reads his contests, never the lock, an agent, the " +
              "deadlines, the deciders, the internal comment nor review_mode (column grants)",
          },
        },
      },
      forRoles(INTERNAL, {
        select: {
          form: "autorisé",
          source:
            "15 RG26, RG36 C(3): agent and admin read queue 5 in aal2, never their own account",
        },
      }),
    ),
  },
  // 0233 (L2F commit 08, l2f/modele.md §2): queue 6, the identifier changes. Written by the
  // triggers of the line and the functions of 0233 only; no right for any member nor
  // influx_advertiser (fiche invariant 10).
  {
    table: "verification.identifier_change_reviews",
    source:
      "0233 (08 RG78, 15 RG29 file 6): written by the triggers and the functions of 0233 only",
    probeColumn: "account_id",
    expected: forRoles(INTERNAL, {
      select: {
        form: "autorisé",
        source:
          "15 RG26, RG36 C(3): agent and admin read queue 6 in aal2, never their own account",
      },
    }),
  },
  // 0234 (L2F commit 09, l2f/modele.md §2; D83 A + A-bis): the reasons of an opening by an agent,
  // read by agent and admin; the consumer mailboxes, read by the owner of the decisions only.
  // Written by the migrations only; nothing for any member nor influx_advertiser (fiche invariant 10).
  {
    table: "verification.opening_reasons",
    source:
      "0234 (D83 (5), l2f/textes.md « Ouverture »): the agent's reasons, written by the migrations only",
    probeColumn: "code",
    expected: forRoles(INTERNAL, {
      select: {
        form: "autorisé",
        source:
          "D83 (5): the agent chooses a typed reason to open a member's verification; agent and admin, aal2",
      },
    }),
  },
  {
    table: "verification.consumer_email_domains",
    source:
      "0234 (D83 A-bis): no right for any execution role; read by influx_verification_definer only",
    probeColumn: "domain",
    expected: {},
  },
  // 0222 (L2E commit 06, modele §3): the internal block of a brand. The brand reads and writes it
  // through its doors only (profiles.read_own_brand_verification(), save_own_brand_internal_details()):
  // no direct right for any member; never a creator, Brevo nor Apollo (06 RG46, RG48).
  {
    table: "profiles.advertiser_internal_details",
    source:
      "0222 (06 RG46-RG48): legal name and registration of a brand, written by its door only",
    probeColumn: "account_id",
    expected: forRoles(INTERNAL, {
      select: {
        form: "autorisé",
        source:
          "06 RG52: the agent checks the registration in a public register; aal2, never his own account",
      },
    }),
  },
  {
    table: "ops.error_groups",
    source: "0016 (D60, 02 §20.5; E-6)",
    // The two columns influx_ops reads for the upsert of a fingerprint; the update probe is a
    // no-op on the count, which the trigger lets through (it only refuses a decrease).
    probeColumn: "occurrence_count",
    insertTemplate:
      "insert into ops.error_groups (fingerprint, source, service, error_type, message, route, " +
      "first_version, last_version) values (sha256(convert_to($1::text, 'UTF8')), 'server', 'api', " +
      "'TypeError', 't2 probe', '/v1/status', 'local', 'local')",
    expected: {
      influx_ops: {
        select: {
          form: "autorisé",
          source:
            "0016: upsert of a group reads fingerprint and occurrence_count",
        },
        insert: {
          form: "autorisé",
          source: "0016, E-6: a new error group (description only)",
        },
        update: {
          form: "autorisé",
          source: "0016, E-6: occurrence count and last version",
        },
      },
    },
  },
  {
    table: "ops.error_occurrences",
    source: "0016 (D60, 02 §20.5, §20.8; E-6)",
    probeColumn: "message",
    insertTemplate:
      "insert into ops.error_occurrences (group_fingerprint, service, version, route, account_id, " +
      "message) values (sha256('t2-ops-group'::bytea), 'api', 'local', '/v1/status', $1, 't2 probe')",
    expected: {
      influx_ops: {
        insert: {
          form: "autorisé",
          source: "0016, E-6: a kept occurrence, never read back",
        },
      },
    },
  },
  {
    table: "ops.request_metrics",
    source: "0016 (D60, 02 §20.5; E-6)",
    probeColumn: "request_count",
    insertTemplate:
      "insert into ops.request_metrics (minute, service, instance, method, route, request_count, " +
      "server_error_count, throttled_count, duration_buckets) values (date_trunc('minute', now()) " +
      "- interval '1 minute', 'api', left(replace($1::text, '-', ''), 32), 'GET', '/v1/status', 1, " +
      "0, 0, '{1,0,0,0,0,0,0,0,0}')",
    expected: {
      influx_ops: {
        insert: {
          form: "autorisé",
          source: "0016, E-6: one line per ended minute, never read back",
        },
      },
    },
  },
  {
    table: "ops.process_metrics",
    source: "0016 (D60, 02 §20.5; E-6)",
    probeColumn: "cpu_percent",
    insertTemplate:
      "insert into ops.process_metrics (minute, service, instance, event_loop_delay_p99_ms, " +
      "event_loop_delay_max_ms, rss_bytes, heap_used_bytes, cpu_percent) values " +
      "(date_trunc('minute', now()) - interval '1 minute', 'api', left(replace($1::text, '-', ''), " +
      "32), 1, 2, 1, 1, 0)",
    expected: {
      influx_ops: {
        insert: {
          form: "autorisé",
          source: "0016, E-6: process health per ended minute, never read back",
        },
      },
    },
  },
  {
    table: "leads.brevo_inbound_events",
    source:
      "0116 (J7 decision 2, 16 RG147): no right for any execution role; written by " +
      "leads.record_brevo_event() (E-1, influx_auth) and leads.record_brevo_reconciliation_event() " +
      "(E-4, influx_worker), processed by leads.process_brevo_inbound_event() (E-3), purged by " +
      "ops.purge_brevo_inbound_events() (E-4). Guard tested in tm1-brevo-inbound.test.ts",
    probeColumn: "event",
    expected: {},
  },
  {
    table: "leads.brevo_inbound_outcomes",
    source:
      "0116 (J7 decision 2): no right for any execution role; written by " +
      "leads.process_brevo_inbound_event() only",
    probeColumn: "outcome",
    expected: {},
  },
  {
    table: "ops.periodic_runs",
    source:
      "0117 (J7 decision 3): no right for any execution role; written by ops.claim_periodic_run() " +
      "and ops.finish_periodic_run() (E-4, influx_worker) only",
    probeColumn: "task_code",
    expected: {},
  },
  {
    table: "identity.email_change_requests",
    source:
      "0118 (J7 decision 5, 05 RG58, 03 A-11): written by the identity functions only; never a " +
      "digest outside its owner",
    probeColumn: "id",
    ownerColumn: "account_id",
    expected: merge(
      forRoles(MEMBERS, {
        select: {
          form: "propre",
          source:
            '0118 §7.2: the member\'s own requests (the "address pending" screen)',
        },
      }),
      forRoles(INTERNAL, {
        select: {
          form: "autorisé",
          source:
            "0118 §7.3, 03 §3.1 L: every request in aal2, never the digests",
        },
      }),
    ),
  },
  {
    table: "backoffice.data_subject_requests",
    source:
      "0120 (J7 decision 6, EC-14): deposited by backoffice.submit_data_subject_request() only; " +
      "the admin write path comes with 0502 (Lot 5)",
    probeColumn: "id",
    ownerColumn: "requester_account_id",
    expected: merge(
      forRoles(MEMBERS, {
        select: {
          form: "propre",
          source:
            '0120 §5.2: the member\'s own requests (the "my data" screen)',
        },
      }),
      forRoles(INTERNAL, {
        select: {
          form: "autorisé",
          source: "0120 §5.3: both queues read in aal2, writes at Lot 5",
        },
      }),
    ),
  },
  {
    table: "backoffice.code_delivery_reports",
    source:
      "0120 (J7 decision 6, 05 RG65): written by backoffice.record_code_delivery_report() " +
      "(E-1, influx_auth) only, never read by it",
    probeColumn: "id",
    expected: forRoles(INTERNAL, {
      select: {
        form: "autorisé",
        source: "0120 §5.3: the rescue queue read in aal2, handled at Lot 5",
      },
    }),
  },
  {
    table: "backoffice.queues",
    source:
      "0129 (J8, 15 RG26, RG29): the closed catalogue of the queues, written by the migrations only",
    probeColumn: "code",
    expected: forRoles(INTERNAL, {
      select: {
        form: "autorisé",
        source:
          "03 §3.5 « Tableau de bord, indicateurs agrégés » L; 15 RG28: the queue counters, aal2",
      },
    }),
  },
  {
    table: "backoffice.sla_policies",
    source:
      "0129 (J8, D39, 15 RG29, RG38): one delay per queue, written by the migrations only; " +
      "influx_identity_definer reads the delay of dual_control_pending (0130)",
    probeColumn: "queue_code",
    expected: forRoles(INTERNAL, {
      select: {
        form: "autorisé",
        source:
          "03 §3.5 « Tableau de bord, indicateurs agrégés » L; 15 RG28, RG38: delays read in aal2",
      },
    }),
  },
  {
    table: "backoffice.operational_settings",
    source:
      "0206 (L2C, 04 §5.10, EC-L2C-2): the closed key/value list of the operating caps and " +
      "delays (claim_expiry_minutes), written by the migrations only until the admin function of Lot 5",
    probeColumn: "key",
    expected: forRoles(INTERNAL, {
      select: {
        form: "autorisé",
        source:
          "15 RG27 C3, RG38: the claim expiry read in aal2 by the roles that handle the queues",
      },
    }),
  },
  {
    table: "backoffice.claim_release_reasons",
    source:
      "0210 (L2C, 15 RG27 C4, file.md A8): the closed list of the reasons of a forced release, " +
      "written by the migrations only",
    probeColumn: "code",
    expected: forRoles(INTERNAL, {
      select: {
        form: "autorisé",
        source:
          "15 C4: the reason of a forced release named to the admin and to the dispossessed holder, aal2",
      },
    }),
  },
  {
    table: "backoffice.alert_definitions",
    source:
      "0130 (J8, 15 §F RG63 to RG68): the catalogue of alerts of Lot 1, written by the migrations only",
    probeColumn: "code",
    expected: forRoles(INTERNAL, {
      select: {
        form: "autorisé",
        source:
          "03 §3.5 « Tableau de bord, indicateurs agrégés » L; 15 RG63: thresholds read in aal2",
      },
    }),
  },
  {
    table: "backoffice.dual_control_requests",
    source:
      "0130 (J8, 03 PD4, 15 RG31): written by backoffice.request_dual_control(), " +
      "confirm_dual_control(), cancel_dual_control() and consumed by identity.grant_role() only",
    probeColumn: "id",
    expected: {
      influx_admin: {
        select: {
          form: "autorisé",
          source:
            "15 RG29 queue 15 dual_control_pending: « admin distinct du demandeur, ou le demandeur " +
            "en mode dégradé »; 03 §3.1 2V, aal2",
        },
      },
    },
  },
  {
    table: "identity.internal_invitations",
    source:
      "0131 (J8, 15 RG99, 03 MFA-1, B-8): written by identity.create_internal_invitation(), " +
      "approve_admin_invitation(), revoke_internal_invitation() and accept_internal_invitation() only",
    probeColumn: "id",
    expected: {
      influx_admin: {
        select: {
          form: "autorisé",
          source:
            "03 §3.1 « Compte agent/admin — créer par invitation » admin; 17b §3.13, aal2; never the " +
            "token digest",
        },
      },
    },
  },
  {
    table: "privacy.request_executions",
    source:
      "0137 (J8 commit 8, 03 P7 E-5, 15 RG75 step 6): written by " +
      "backoffice.approve_data_request_execution() (admin, 2V + R), " +
      "identity.submit_member_erasure() (0150, D72: the member, fresh code) and the E-5 functions only",
    probeColumn: "request_id",
    expected: forRoles(INTERNAL, {
      select: {
        form: "autorisé",
        source:
          "15 §D (account sheet), RG85: the executions read in aal2; never the held address nor " +
          "the messageId (column grants)",
      },
    }),
  },
  {
    table: "privacy.data_exports",
    source:
      "0137 (runbook §4, expert-cybersecurite 2026-10-14): written by privacy.execute_request() " +
      "(E-5), downloaded through privacy.download_own_export(), purged by ops.purge_data_exports(); " +
      "no right for any member role",
    probeColumn: "id",
    expected: forRoles(INTERNAL, {
      select: {
        form: "autorisé",
        source:
          "15 §D, RG85: publication, expiry, downloads read in aal2; never the content nor the digest",
      },
    }),
  },
  {
    table: "backoffice.member_invitations",
    source:
      "0131 (J8, 05 RG116 to RG119, D54): written by backoffice.create_member_invitation(), " +
      "revoke_member_invitation() and redeem_member_invitation() only",
    probeColumn: "id",
    ownerColumn: "created_by_account_id",
    expected: {
      // 0142 (J8S-5): the agent reads the invitations it created only (EC-J8-31 in the base)
      influx_agent: {
        select: {
          form: "propre",
          source:
            "05 RG116, RG123; 0142 J8S-5: the agent's own invitations, in aal2; never the code digest",
        },
      },
      influx_admin: {
        select: {
          form: "autorisé",
          source:
            "05 RG116, RG123; 0142 J8S-5: every invitation for the admin, in aal2; never the code digest",
        },
      },
    },
  },
  // 0147 (J9 commit 8, D60 active monitoring): written and read through the functions of ops only
  // (influx_worker E-4, influx_ops E-6), owner influx_maintenance_definer; the signals by influx_ops.
  {
    table: "ops.worker_heartbeats",
    source:
      "0147 (02 §11.3): no right for any execution role; written by ops.record_worker_heartbeat() " +
      "(E-4), read by ops.worker_liveness() (E-6), purged by ops.run_ops_retention()",
    probeColumn: "worker_id",
    expected: {},
  },
  {
    table: "ops.probe_results",
    source:
      "0147 (02 §20.5): no right for any execution role; written by ops.record_probe_results() (E-4)",
    probeColumn: "target",
    expected: {},
  },
  {
    table: "ops.database_samples",
    source:
      "0147 (02 §20.5, AL58): no right for any execution role; written by ops.record_database_sample() (E-4)",
    probeColumn: "minute",
    expected: {},
  },
  {
    table: "ops.signal_counts",
    source: "0147 (15 RG165, AL61, AL62; E-6)",
    probeColumn: "instance",
    insertTemplate:
      "insert into ops.signal_counts (minute, service, instance, signal, count) values " +
      "(date_trunc('minute', now(), 'UTC') - interval '1 minute', 'api', " +
      "left(replace($1::text, '-', ''), 32), 'webhook_brevo_authenticated', 1)",
    expected: {
      influx_ops: {
        insert: {
          form: "autorisé",
          source:
            "0147, E-6: one line per ended minute and signal, never read back",
        },
      },
    },
  },
  {
    table: "ops.alert_states",
    source:
      "0147 (15 RG165): no right for any execution role; read and written by ops.begin_alert_round() " +
      "and ops.save_alert_states() (worker E-4, api E-6), each for its own scope",
    probeColumn: "code",
    expected: {},
  },
  {
    table: "ops.request_metrics_hourly",
    source:
      "0147 (02 §20.5): no right for any execution role; written by ops.run_ops_retention() (E-4)",
    probeColumn: "hour",
    expected: {},
  },
  {
    table: "ops.process_metrics_hourly",
    source:
      "0147 (02 §20.5): no right for any execution role; written by ops.run_ops_retention() (E-4)",
    probeColumn: "hour",
    expected: {},
  },
  {
    table: "ops.probe_results_hourly",
    source:
      "0147 (02 §20.5): no right for any execution role; written by ops.run_ops_retention() (E-4)",
    probeColumn: "hour",
    expected: {},
  },
  {
    table: "identity.code_failure_tallies",
    source:
      "0147 (AL59, J3S-8): no right for any execution role; written by identity.record_code_failure() " +
      "(E-2, influx_auth), read by ops.technical_alert_snapshot() and purged after 48 hours (E-4)",
    probeColumn: "hour",
    expected: {},
  },
  // 0303 (L3B commit 02, l3b/modele.md §4): the campaign and its lists belong to the brand alone;
  // influx_creator NOTHING (D78, TM5.6), influx_agent and influx_admin nothing before L3C; from 0308
  // (L3C commit 03, l3c/modele §9) agent and admin read them in aal2, never their own account.
  {
    table: "campaigns.campaigns",
    source:
      "0303 (09 blocks 1 to 8, modele §2 and §4): written by its brand in draft or rejected; never " +
      "the state, the cycle, the declaration of RG85, the suspended range nor the owner",
    probeColumn: "advertiser_account_id",
    ownerColumn: "advertiser_account_id",
    updateSet: "title = title",
    insertTemplate:
      "insert into campaigns.campaigns (advertiser_account_id, title) values ($1, 'T2 probe')",
    expected: merge(
      {
        influx_advertiser: {
          select: {
            form: "propre",
            source:
              "modele §4: the brand reads its own campaigns, the suspended range excepted",
          },
          insert: {
            form: "propre",
            source:
              "modele §4, CA2: any active advertiser creates a draft of its own",
          },
          update: {
            form: "propre",
            source:
              "modele §4: the entry columns of its own campaigns (frozen outside draft, rejected)",
          },
        },
      },
      forRoles(INTERNAL, {
        select: {
          form: "autorisé",
          source:
            "0308, l3c/modele §9: agent and admin read every campaign in aal2 but the suspended " +
            "range of D78, never their own account",
        },
      }),
    ),
  },
  ...CAMPAIGN_LISTS.map(({ table, insertTemplate }): TableRights => ({
    table,
    source: "0303 (modele §3, §4): a list of a campaign, keyed by its campaign",
    probeColumn: "campaign_id",
    ownerColumn: CAMPAIGN_OWNER,
    insertTemplate,
    expected: merge(
      {
        influx_advertiser: {
          select: {
            form: "propre",
            source:
              "modele §4: the rows of its own campaigns (RLS through the campaign)",
          },
          insert: {
            form: "propre",
            source: "modele §4: a row added to the list of its own campaign",
          },
          delete: {
            form: "propre",
            source:
              "modele §4: a list is replaced in one transaction, never updated",
          },
        },
      },
      forRoles(INTERNAL, {
        select: {
          form: "autorisé",
          source:
            "0308, l3c/modele §9 (EC-L3C-03-4): the lists of the campaigns agent and admin see",
        },
      }),
    ),
  })),
  {
    table: "campaigns.requested_items",
    source:
      "0303 (09 RG77, modele §3): the five items a brand may put forward, written by the migrations",
    probeColumn: "code",
    expected: {
      influx_advertiser: {
        select: {
          form: "autorisé",
          source: "modele §4: the brand reads the items its form offers",
        },
      },
    },
  },
  {
    table: "campaigns.rejection_reasons",
    source:
      "0303 (09 RG90, modele §3): the closed list of queue 7, written by the migrations; its read " +
      "policy is written, its grant comes with L3C (EC-L3B-02-1, 0308)",
    probeColumn: "code",
    expected: forRoles(INTERNAL, {
      select: {
        form: "autorisé",
        source: "0308: agent and admin read the reasons of queue 7 in aal2",
      },
    }),
  },
  {
    table: "campaigns.authorization_declaration_texts",
    source:
      "0305 (09 RG85, modele §5): the exact text of the declaration, one row per locale, written by " +
      "the migrations; hashed by the submission door (influx_campaign_definer)",
    probeColumn: "locale",
    expected: {
      influx_advertiser: {
        select: {
          form: "autorisé",
          source: "modele §5: the brand reads the text its box shows",
        },
      },
    },
  },
  {
    table: "campaigns.campaign_review_entries",
    source:
      "0307 (09 RG87 to RG97; l3c/modele §1, §9): the entries of queue 7, opened by the submission " +
      "door, claimed by the functions of influx_campaign_review_definer",
    probeColumn: "advertiser_account_id",
    ownerColumn: "advertiser_account_id",
    expected: merge(
      {
        influx_advertiser: {
          select: {
            form: "propre",
            source:
              "modele §9: the brand reads its own entries (state, dates, reason, message), never " +
              "the lock, the agents, the deadlines, the first review nor the comment",
          },
        },
      },
      forRoles(INTERNAL, {
        select: {
          form: "autorisé",
          source:
            "15 RG26, RG36 C(3), modele §9: agent and admin read queue 7 in aal2, never their own " +
            "account, the opinion nor the internal comment",
        },
      }),
    ),
  },
  {
    table: "campaigns.campaign_published_snapshots",
    source:
      "0308 (04 §5.4; l3c/modele §2): the snapshot of a published campaign, written by " +
      "publish_campaign_review_entry() only, immutable outside the erasure; influx_creator NOTHING",
    probeColumn: "campaign_id",
    expected: forRoles(INTERNAL, {
      select: {
        form: "autorisé",
        source:
          "l3c/modele §9: agent and admin read the snapshots in aal2, never of their own account",
      },
    }),
  },
  {
    table: "campaigns.agent_interventions",
    source:
      "0309 (09 RG94; l3c/modele §6): one line per act of an agent on a campaign, written by the " +
      "functions of influx_campaign_review_definer only, immutable outside the erasure; " +
      "influx_creator and influx_advertiser NOTHING",
    probeColumn: "campaign_id",
    expected: forRoles(INTERNAL, {
      select: {
        form: "autorisé",
        source:
          "l3c/modele §9: agent and admin read the interventions in aal2 but the internal comment, " +
          "never of their own account",
      },
    }),
  },
  {
    table: "campaigns.campaign_photos",
    source:
      "0340 (RUG fix-7, D99; 09 RG45): the photos of a campaign, three at most, written by the doors " +
      "of influx_campaign_definer only; influx_creator NOTHING (its door of 0341 relays the bytes); " +
      "0341 (RUG fix-9): agent and admin read four columns, never the key",
    probeColumn: "campaign_id",
    ownerColumn: "advertiser_account_id",
    expected: merge(
      {
        influx_advertiser: {
          select: {
            form: "propre",
            source:
              "D99: the brand reads the photos of the campaigns it reads (never a withdrawn one), " +
              "never the checksum nor the purge (column grants)",
          },
        },
      },
      forRoles(INTERNAL, {
        select: {
          form: "autorisé",
          source:
            "0341 (D99 (b)): agent and admin read the identifier, place and state of the photos of a " +
            "campaign they read in aal2 (never withdrawn, never of their own account); the bytes go " +
            "through the journaled door campaigns.read_campaign_photo_for_agent()",
        },
      }),
    ),
  },
  // 0314 (L3D commit 02, l3d/modele.md §6): the journal of the creator's reads of the open campaigns.
  // No right for any execution role: written and counted by the doors of influx_campaign_feed_definer
  // only, exported and deleted by the erasure (influx_privacy_definer); influx_creator NOTHING on it
  // (fiche invariant 4), the brand never (11 RG40, RG101).
  {
    table: "search.creator_campaign_reads",
    source:
      "0314 (11 RG22, CA18; l3d/modele §6): one line per read of the feed or of a record, written by " +
      "search.read_open_campaigns() and read_open_campaign() only, immutable outside the erasure",
    probeColumn: "creator_account_id",
    expected: {},
  },
  // 0316 (L3E commit 03, l3e/modele.md §7, §9): the journal of the creator search, its settings and
  // the brand's shortlists. No right for any execution role (fiche invariant 1, 03.md « Arrêt si »):
  // a RESTRICTIVE policy refuses every row to the members on each table; the settings, the facets
  // and the versions are written by the two writers of influx_search_admin_definer (EXECUTE
  // influx_admin), the journal by the doors of 0319 and 0320, the shortlists by those of L3F.
  {
    table: "search.explanation_reasons",
    source:
      "0316 (10 RG41, RG42; l3e/modele §7): the closed list of the reasons and the vigilance notes, " +
      "codes and parameter keys, no label (R8)",
    probeColumn: "code",
    expected: {},
  },
  {
    table: "search.facet_settings",
    source:
      "0316 (10 RG11 to RG14; l3e/modele §9): the 24 facets, the base open but F12 (D78), written " +
      "by search.write_facet_setting() only",
    probeColumn: "facet_code",
    expected: {},
  },
  {
    table: "search.search_settings",
    source:
      "0316 (10 RG2, RG57, RG63; l3e/modele §9): eight keys closed by CHECK, " +
      "is_open_to_advertisers false, written by search.write_search_setting() only",
    probeColumn: "key",
    expected: {},
  },
  {
    table: "search.facet_config_versions",
    source:
      "0316 (10 RG88; l3e/modele §9): one version per change of the facets, k or the cold quota, " +
      "append-only (guard_search_journal_write)",
    probeColumn: "changed_at",
    expected: {},
  },
  {
    table: "search.search_queries",
    source:
      "0316 (10 RG66, CA47; l3e/modele §9): one line per search, written by the doors of 0319 only, " +
      "append-only outside the erasure (0318)",
    probeColumn: "account_id",
    expected: {},
  },
  {
    table: "search.search_impressions",
    source:
      "0316 (10 RG66, CA48; l3e/modele §9): one line per creator served with its rank, opened once " +
      "(L3F), append-only outside the erasure",
    probeColumn: "creator_account_id",
    expected: {},
  },
  {
    table: "search.impression_reasons",
    source:
      "0316 (10 RG41; l3e/modele §7): the reasons shown on a card, codes and bands only, " +
      "append-only, deleted with the impression",
    probeColumn: "reason_code",
    expected: {},
  },
  {
    table: "search.creator_exposures",
    source:
      "0316 (l3e/modele §6, §9): the first page 1 of a creator, the cold quota of 0320, inserted " +
      "once, deleted by the erasure only",
    probeColumn: "creator_account_id",
    expected: {},
  },
  {
    table: "search.shortlists",
    source:
      "0316 (04 §5.5; l3e/modele §9): the brand's private shortlists, NO member right (doors by " +
      "alias at L3F)",
    probeColumn: "advertiser_account_id",
    expected: {},
  },
  {
    table: "search.shortlist_items",
    source:
      "0316 (04 §5.5; l3e/modele §9): the creators of a shortlist, NO member right (the brand " +
      "never holds a creator_account_id)",
    probeColumn: "creator_account_id",
    expected: {},
  },
  {
    table: "search.supply_counters",
    source:
      "0316 (04 §5.5, 10 RG2, D38): the daily counters of critical mass, written by the task of L3G",
    probeColumn: "dimension",
    expected: {},
  },
  // 0323 (L3F commit 03, l3f/modele.md §2): the openings of an anonymous profile. No right for any
  // execution role: written and counted by search.open_creator_profile() only (owner
  // influx_creator_search_definer), a RESTRICTIVE policy refuses every row to the members.
  {
    table: "search.profile_openings",
    source:
      "0323 (10 RG63, RG66, CA48; l3f/modele §2): one line per opening served or refused, the bucket " +
      "of profileOpensPerDay, append-only, never served nor exported",
    probeColumn: "account_id",
    expected: {},
  },
  // 0325 (L3F commit 05, l3f/modele.md §6): the brand's requests for a selection by the team. No
  // member right: written by search.request_team_selection() only (owner
  // influx_creator_search_definer), a RESTRICTIVE policy refuses every row to the members.
  // 0330 (L3G commit 06, l3g/modele.md §5): agent and admin read queue 9 in aal2 (the pattern of
  // 0307); the claim and the closure go through the doors of influx_agent_search_definer.
  {
    table: "search.selection_requests",
    source:
      "0325 (10 RG61, CA39; l3f/modele §6): one request per deposit, every criterion, the campaign, " +
      "the language and the deadline of queue 9; the message read by agents alone",
    probeColumn: "advertiser_account_id",
    expected: forRoles(INTERNAL, {
      select: {
        form: "autorisé",
        source:
          "0330 (15 queue 9, RG26; l3g/modele §5): agent and admin read every request in aal2, " +
          "never write it but through the doors of queue 9",
      },
    }),
  },
  // 0338 (RUD-08, modele-archi.md §8, modele-secu.md S-4): the creators of a shortlist joined to a
  // request, frozen at the deposit. No member right, a RESTRICTIVE policy refuses every row to the
  // members; written by search.request_team_selection() only; agent and admin read them in aal2.
  {
    table: "search.selection_request_creators",
    source:
      "0338 (10 RG61.2, RG61.3, CA39.3; RUD-08): the creators of the joined shortlist, frozen in their " +
      "place, itemsPerList at most; never the name of the list nor a note",
    probeColumn: "request_id",
    expected: forRoles(INTERNAL, {
      select: {
        form: "autorisé",
        source:
          "0338 (S-4 (4); 15 queue 9): agent and admin read the frozen creators in aal2, never write them",
      },
    }),
  },
  // 0329 (L3G commit 05, l3g/modele.md §4): the prefills of « Compatible creators ». No right for any
  // execution role: written by search.prefill_campaign_filters() only (owner
  // influx_agent_search_definer), a RESTRICTIVE policy refuses every row to the members.
  {
    table: "search.campaign_prefills",
    source:
      "0329 (10 RG73, CA56; l3g/modele §4): one line per prefill proposed to an agent, the codes " +
      "drawn from the brief of an admitted campaign, append-only, neither exported nor erased",
    probeColumn: "campaign_id",
    expected: {},
  },
  // 0317 (L3E commit 04, l3e/modele.md §9): the block between parties, without any gesture at Lot 3.
  // No right for any execution role, member, agent nor admin (fiche invariant 1): a RESTRICTIVE
  // policy refuses every row to the members; the owner of the creator's doors reads the pair and
  // lifted_at of the caller's active blocks only (RG30: never the reason, the comment nor who).
  {
    table: "matching.block_reasons",
    source:
      "0317 (04 §5.6, 10 RG28, Q11; l3e/modele §9): the typed reasons of a block, empty until the " +
      "gesture (Lot 4)",
    probeColumn: "code",
    expected: {},
  },
  {
    table: "matching.party_blocks",
    source:
      "0317 (04 §5.6, 10 RG28 to RG30; l3e/modele §9): one active block per pair, kept when " +
      "lifted, no member, agent nor admin right at Lot 3",
    probeColumn: "creator_account_id",
    expected: {},
  },
  // 0401 (L4A line 01, l4a/modele.md §3, §12 avis 2): the introduction and its lists. No member
  // right (their read is the projection read_own_introductions(), 0408; a RESTRICTIVE policy
  // refuses every row to the members); agents and admins read in aal2 the 26 queue columns of an
  // introduction (never the accounts, the campaign, the texts, the terms nor the search) and the
  // two lists; nobody reads the transitions nor the counters; nobody writes (03 T18 h).
  {
    table: "matching.introductions",
    source:
      "0401 (04 §5.6, 13 RG20 to RG27; l4a/modele §2, §3): the introduction, written by the doors " +
      "of influx_intro_owner only, its queue columns read by an agent or an admin in aal2",
    probeColumn: "reference",
    expected: forRoles(INTERNAL, {
      select: {
        form: "autorisé",
        source:
          "0401 (modele §3): agent and admin read the queue columns in aal2, never write them",
      },
    }),
  },
  {
    table: "matching.rejection_reasons",
    source:
      "0401 (04 §5.6 list A; 13 RG83, 11 RG92): the typed reasons of a refusal by INFLUXX and the " +
      "refusal B marker",
    probeColumn: "code",
    expected: forRoles(INTERNAL, {
      select: {
        form: "autorisé",
        source: "0401 (modele §3): agent and admin read the list in aal2",
      },
    }),
  },
  {
    table: "matching.decline_reasons",
    source:
      "0401 (04 §5.6 list B; 13 RG82 to RG87): the reasons of a party that declines, never told " +
      "to the other party",
    probeColumn: "code",
    expected: forRoles(INTERNAL, {
      select: {
        form: "autorisé",
        source: "0401 (modele §3): agent and admin read the list in aal2",
      },
    }),
  },
  {
    table: "matching.introduction_transitions",
    source:
      "0401 (04 §5.6): the legal state changes, read by the trigger of the transitions only",
    probeColumn: "from_status",
    expected: {},
  },
  {
    table: "matching.reference_counters",
    source:
      "0401 (04 § reference_counters): the yearly counter of the references, read by the opening " +
      "door only (0407)",
    probeColumn: "year",
    expected: {},
  },
  // 0402 (L4A line 02, l4a/modele.md §3, §6, §9): the submissions, no right to anybody (the member
  // reads its own through read_own_introductions(), 0408, EC-L4A-02-8; no agent nor admin right:
  // the texts come through the claim, 0409; not appendOnly: erasure and purge), written by the doors of
  // influx_intro_owner (0407); the drafts, the creator's alone; the quota of a creator, written by
  // the counter alone. The formats of a draft come before the draft: the delete probe of the draft
  // takes its formats with it (cascade).
  {
    table: "matching.interest_submissions",
    source:
      "0402 (04 §5.6, modele §4, §6): one submission per party per introduction, append-only, no " +
      "rate nor currency (D78)",
    probeColumn: "kind",
    ownerColumn: "submitted_by_account_id",
    expected: {},
  },
  {
    table: "matching.interest_submission_formats",
    source:
      "0402 (04 §5.6): the formats offered by a submission, append-only, served by the projection",
    probeColumn: "format_code",
    ownerColumn:
      "(select s.submitted_by_account_id from matching.interest_submissions s where s.id = submission_id)",
    expected: {},
  },
  {
    table: "matching.application_draft_formats",
    source:
      "0402 (11 RG52): the formats preselected in a draft, deleted with it",
    probeColumn: "format_code",
    ownerColumn: "creator_account_id",
    insertTemplate:
      "insert into matching.application_draft_formats " +
      "(creator_account_id, campaign_id, network_code, format_code) " +
      `values ($1, '${CAMPAIGN_IDS.b}', 'youtube', 'youtube_short')`,
    expected: {
      influx_creator: {
        select: {
          form: "propre",
          source: "0402 (04 §5.6): the creator's own drafts",
        },
        // 0418 (l4b/modele.md §3): INSERT withdrawn, written by matching.save_application_draft()
        delete: {
          form: "propre",
          source: "0402 (04 §5.6): the creator's own drafts",
        },
      },
    },
  },
  {
    table: "matching.application_drafts",
    source:
      "0402 (04 §5.6, 11 RG52): the draft of an application, never an introduction nor counted",
    probeColumn: "campaign_id",
    ownerColumn: "creator_account_id",
    updateSet: "pitch = pitch",
    insertTemplate:
      "insert into matching.application_drafts (creator_account_id, campaign_id, pitch) " +
      `values ($1, '${CAMPAIGN_IDS.a}', 'T2 probe draft')`,
    expected: {
      influx_creator: {
        select: {
          form: "propre",
          source: "0402 (04 §5.6): the creator's alone, no agent right",
        },
        // 0418 (l4b/modele.md §3): INSERT and UPDATE withdrawn, written by
        // matching.save_application_draft() (influx_intro_owner)
        delete: {
          form: "propre",
          source: "0402 (04 §5.6): the creator's alone, no agent right",
        },
      },
    },
  },
  {
    table: "matching.application_quotas",
    source:
      "0402 (modele §9): P1 and P2 of a creator, written by matching.count_application() alone",
    probeColumn: "creator_account_id",
    expected: {},
  },
  // 0418 (L4B line 01, l4b/modele.md §1): P5 of a brand, written by matching.count_contact_request()
  // alone, read by its holder through matching.read_own_counters(); no right to anybody
  {
    table: "matching.contact_request_quotas",
    source:
      "0418 (l4b/modele.md §1): P5 of a brand, written by matching.count_contact_request() alone",
    probeColumn: "advertiser_account_id",
    expected: {},
  },
  // 0407 (L4A line 07, l4a/modele.md §9, §12): the daily proposals of an agent and the register of the
  // refusals, written by the bodies of matching.open_introduction() (influx_intro_owner) alone; no
  // right to any member, agent nor admin (a RESTRICTIVE policy refuses every row to the members).
  {
    table: "matching.proposal_quotas",
    source:
      "0407 (13 RG53; modele §9): the proposals of an agent on a UTC day, written by " +
      "matching.open_proposal_batch() alone",
    probeColumn: "agent_account_id",
    expected: {},
  },
  // 0431 (L4E line 01, l4e/modele.md §2): the authorisations of a renewal, written by
  // matching.authorise_proposal_renewal() and matching.open_proposal_batch() alone, read through
  // matching.introduction_review_context(); no right to any member, agent nor admin
  {
    table: "matching.proposal_renewals",
    source:
      "0431 (13 RG64; l4e/modele.md §2): an administrator's authorisation of one new proposal, " +
      "written by the doors of influx_intro_owner alone",
    probeColumn: "reason",
    expected: {},
  },
  {
    table: "matching.open_refusals",
    source:
      "0407 (modele §12 point 7): the last register line of a refusal per account and code, written " +
      "by matching.open_member_introduction() alone",
    probeColumn: "refusal_code",
    expected: {},
  },
  // 0406 (L4A line 06, l4a/modele.md §10): the send journal of the e-mails of an introduction,
  // written with its queue line by matching.queue_introduction_email() (influx_intro_owner) alone;
  // agents and admins read it in aal2 (identifiers, codes, dates); nothing to any member (a
  // RESTRICTIVE policy refuses every row); nobody updates nor deletes before L4D.
  {
    table: "matching.introduction_emails",
    source:
      "0406 (04 §5.6, 13 RG79; l4a/modele §10): the journal of the e-mails of an introduction, no " +
      "address, no text, read by an agent or an admin in aal2",
    probeColumn: "email_kind",
    expected: forRoles(INTERNAL, {
      select: {
        form: "autorisé",
        source:
          "0406 (modele §10): agent and admin read the journal in aal2, never write it",
      },
    }),
  },
  // 0403 (L4A line 03, 04 §5.9, 14 RG12, RG22, RG75): the deal, born open and empty at the reveal by
  // influx_intro_owner (0408), its journal written by its trigger alone, its three lists; agents
  // and admins read them in aal2 and write nothing (D50: from Lot 5); nothing on the transitions;
  // no member right. The journal is append-only but not flagged here (EC-L4A-03-8: T3.1 lists the
  // tables of Lots 0 to 2); db-tests/billing-deals.test.ts proves its guard.
  {
    table: "billing.deals",
    source:
      "0403 (04 §5.9): one deal per revealed introduction, born open and empty, read in aal2",
    probeColumn: "state",
    expected: forRoles(INTERNAL, {
      select: {
        form: "autorisé",
        source:
          "0403 (04 §5.9, D50): agent and admin read in aal2, write nothing at Lot 4",
      },
    }),
  },
  {
    table: "billing.deal_field_changes",
    source:
      "0403 (04 §5.9, 14 RG75): every change of a field of a deal, append-only, by trigger",
    probeColumn: "field_name",
    expected: forRoles(INTERNAL, {
      select: {
        form: "autorisé",
        source: "0403 (14 RG75): agent and admin read the journal in aal2",
      },
    }),
  },
  {
    table: "billing.lost_reasons",
    source: "0403 (14 RG22): the closed list of the reasons a deal is lost",
    probeColumn: "code",
    expected: forRoles(INTERNAL, {
      select: {
        form: "autorisé",
        source: "0403 (14 RG22): agent and admin read the list in aal2",
      },
    }),
  },
  {
    table: "billing.cancellation_reasons",
    source: "0403 (14 RG22, E5): why a signed deal is cancelled",
    probeColumn: "code",
    expected: forRoles(INTERNAL, {
      select: {
        form: "autorisé",
        source: "0403 (14 RG22): agent and admin read the list in aal2",
      },
    }),
  },
  {
    table: "billing.non_monetary_reasons",
    source: "0403 (14 E4): why a collaboration has a zero amount",
    probeColumn: "code",
    expected: forRoles(INTERNAL, {
      select: {
        form: "autorisé",
        source: "0403 (14 E4): agent and admin read the list in aal2",
      },
    }),
  },
  {
    table: "billing.deal_state_transitions",
    source:
      "0403 (14 RG12): the legal state changes of a deal, read by the trigger of the transitions only",
    probeColumn: "from_state",
    expected: {},
  },
  // 0404 (L4A line 04, 04 §5.7, §5.7.2, l4a/modele.md §8, 12 RG32): the conversation, born open and
  // blank by influx_intro_owner (0408, L4J); a member reads ITS conversation without any reason,
  // comment or internal author, and its own participant row; agents and admins read the two lists in
  // aal2 and nothing else since 0435 (L4G X1); nothing on the transitions; the lists never to a
  // member. db-tests/messaging-conversations.test.ts proves the guards (L4A-T4).
  {
    table: "messaging.conversations",
    source:
      "0404 (04 §5.7, D112): the conversation of a revealed introduction or of a direct exchange",
    probeColumn: "state",
    // 0435 (L4G X1): agent and admin lose their reads, the doors of L4G read for them
    expected: forRoles(MEMBERS, {
      select: {
        form: "autorisé",
        source:
          "0404 (12 RG32, RG33): a participant reads its conversation, never a reason nor an internal author",
      },
    }),
  },
  {
    table: "messaging.conversation_participants",
    source:
      "0404 (04 §5.7, 12 RG2, RG8): who takes part in a conversation, since when and until when",
    probeColumn: "participant_role",
    ownerColumn: "account_id",
    // 0435 (L4G X1): agent and admin lose their reads
    expected: forRoles(MEMBERS, {
      select: {
        form: "propre",
        source:
          "0404 (EC-L4A-04-6): a member reads its own participant row, never who added it",
      },
    }),
  },
  {
    table: "messaging.pause_reasons",
    source: "0404 (04 §5.7, 12 RG17): why an agent pauses a conversation",
    probeColumn: "code",
    expected: forRoles(INTERNAL, {
      select: {
        form: "autorisé",
        source: "0404 (12 RG32): agent and admin read the list in aal2",
      },
    }),
  },
  {
    table: "messaging.closure_reasons",
    source: "0404 (12 RG20, RG151): why an agent closes a conversation",
    probeColumn: "code",
    expected: forRoles(INTERNAL, {
      select: {
        form: "autorisé",
        source: "0404 (12 RG32): agent and admin read the list in aal2",
      },
    }),
  },
  {
    table: "messaging.conversation_state_transitions",
    source:
      "0404 (04 §5.7): the legal state changes of a conversation, read by the trigger of the transitions only",
    probeColumn: "from_state",
    expected: {},
  },
  {
    table: "messaging.messages",
    source:
      "0405 (04 §5.7, §5.7.1, 12 RG120): a message in ONE channel, never modified nor deleted",
    probeColumn: "channel",
    ownerColumn: "sender_account_id",
    // $1 writes in the first conversation where it takes part, in its private channel (common for
    // an agent): a member never reads sender_account_id, so the propre probes are on insert only
    insertTemplate:
      "insert into messaging.messages (conversation_id, channel, kind, sender_account_id, sender_role, body) values (" +
      "(select p.conversation_id from messaging.conversation_participants p where p.account_id = $1 and p.left_at is null order by p.conversation_id limit 1), " +
      "(select case p.participant_role when 'advertiser' then 'advertiser_private' when 'creator' then 'creator_private' else 'common' end from messaging.conversation_participants p where p.account_id = $1 and p.left_at is null order by p.conversation_id limit 1)::messaging.message_channel, " +
      "'member', $1, " +
      "(select p.participant_role from messaging.conversation_participants p where p.account_id = $1 and p.left_at is null order by p.conversation_id limit 1), " +
      "'A T2 probe message')",
    // 0435 (L4G X1): agent and admin lose the INSERT of 0405 and messages_insert_agent; they read
    // through messaging.read_conversation alone
    expected: forRoles(MEMBERS, {
      select: {
        form: "autorisé",
        source:
          "0405 (04 §5.7.1 (2)): a member reads common and its own private channel, in its conversations",
      },
      insert: {
        form: "propre",
        source:
          "0405 (04 §5.7.1 (2)): a member writes as itself, active participant, in its channels",
      },
    }),
  },
  {
    table: "messaging.conversation_channel_activity",
    source:
      "0405 (04 §5.7.1 (3)): the date of the last message of each channel, written by the trigger only",
    probeColumn: "last_message_at",
    // 0435 (L4G X1): agent and admin lose their reads
    expected: forRoles(MEMBERS, {
      select: {
        form: "autorisé",
        source:
          "0405 (04 §5.7.1 (3)): the activity of the channels a member reads, the same constant lists",
      },
    }),
  },
  {
    table: "messaging.conversation_reads",
    source:
      "0405 (04 §5.7.1 (4)): the read cursor of a member in each of its channels",
    probeColumn: "channel",
    ownerColumn: "account_id",
    updateSet: "last_read_message_id = last_read_message_id",
    insertTemplate:
      "insert into messaging.conversation_reads (conversation_id, account_id, channel, last_read_message_id) values (" +
      "(select p.conversation_id from messaging.conversation_participants p where p.account_id = $1 and p.left_at is null order by p.conversation_id limit 1), " +
      "$1, " +
      "(select case p.participant_role when 'advertiser' then 'advertiser_private' else 'creator_private' end from messaging.conversation_participants p where p.account_id = $1 and p.left_at is null order by p.conversation_id limit 1)::messaging.message_channel, " +
      "null) on conflict (conversation_id, account_id, channel) do update set last_read_message_id = excluded.last_read_message_id",
    expected: forRoles(MEMBERS, {
      select: {
        form: "propre",
        source:
          "0405 (04 §5.7.1 (4), avis S 6): a member reads its own cursors",
      },
      insert: {
        form: "propre",
        source:
          "0405 (04 §5.7.1 (4)): a member writes its own cursors, in its channels",
      },
      update: {
        form: "propre",
        source:
          "0405 (04 §5.7.1 (4)): a member moves its own cursors, never their keys",
      },
    }),
  },
  {
    table: "messaging.message_send_keys",
    source:
      "0433 (l4f/modele.md §3, 12 RG35): the idempotency keys of a member's sends, by channel; no right for any execution role, the send door alone",
    probeColumn: "idempotency_key",
    expected: {},
  },
  {
    table: "messaging.message_cap_refusals",
    source:
      "0433 (l4f/modele.md §3, 12 RG40): the refusals of the message caps by account and window; no right for any execution role, the send door and message_cap_alerts() alone",
    probeColumn: "scope",
    expected: {},
  },
  // 0435 (L4G line 01, l4g/modele.md §1, 04 §5.7, 12 RG32): the reasons of a logged read, read by
  // agent and admin in aal2; the access log, written by messaging.read_conversation alone (owner
  // influx_read_definer), no right for any execution role, append-only
  {
    table: "messaging.access_reasons",
    source:
      "0435 (04 §5.7, l4g/modele.md §1): why an agent reads a conversation (nine codes)",
    probeColumn: "code",
    expected: forRoles(INTERNAL, {
      select: {
        form: "autorisé",
        source:
          "0435 (l4g/modele.md §1, EC-L4G-01-6): agent and admin read the list in aal2",
      },
    }),
  },
  {
    table: "messaging.conversation_access_log",
    source:
      "0435 (04 §5.7, l4g/modele.md §1, X1): one row per channel served by messaging.read_conversation; no right for any execution role, the read door alone",
    probeColumn: "channel",
    expected: {},
  },
  // 0437 (L4G line 03, l4g/modele.md §4, P9): the reasons of a reopening and of an addition, read by
  // agent and admin in aal2; the gestures, written by the doors of influx_intro_owner alone, no
  // right for any execution role, append-only
  {
    table: "messaging.reopen_reasons",
    source:
      "0437 (l4g/modele.md §4, P9): why an agent reopens a closed conversation (four codes)",
    probeColumn: "code",
    expected: forRoles(INTERNAL, {
      select: {
        form: "autorisé",
        source:
          "0437 (l4g/modele.md §4): agent and admin read the list in aal2",
      },
    }),
  },
  {
    table: "messaging.agent_addition_reasons",
    source:
      "0437 (l4g/modele.md §4, EC-L4G-03-2): why an agent adds another agent (five codes)",
    probeColumn: "code",
    expected: forRoles(INTERNAL, {
      select: {
        form: "autorisé",
        source:
          "0437 (l4g/modele.md §4): agent and admin read the list in aal2",
      },
    }),
  },
  {
    table: "messaging.conversation_gestures",
    source:
      "0437 (l4g/modele.md §4, EC-L4G-03-3): every gesture of an agent on a thread with its comment; no right for any execution role, the doors alone",
    probeColumn: "gesture",
    expected: {},
  },
  // 0438 (L4G line 04, l4g/modele.md §6): the reports of the X3 cross-check, written by
  // influx_stats_definer, read by influx_read_definer for an administrator (AL74); append-only
  {
    table: "messaging.read_crosscheck_runs",
    source:
      "0438 (l4g/modele.md §6, 03 §5.3 X3): one report per cross-check, never a statement's text; no right for any execution role, the doors alone",
    probeColumn: "outcome",
    expected: {},
  },
  // 0439 (L4H line 02, l4h/modele.md §3, §4): the detections of a message, written by the send
  // doors and reviewed through a door; the event alerts, opened and closed by doors; no right for any
  // execution role on either; the closure reasons read by agent and admin in aal2
  {
    table: "messaging.contact_detections",
    source:
      "0439 (04, l4h/modele.md §3, CA23, CA25): a type and a range of a member message, never a character of it; no right for any execution role, the doors alone",
    probeColumn: "detection_type",
    expected: {},
  },
  {
    table: "backoffice.alert_closure_reasons",
    source:
      "0439 (04, 15 RG69, l4h/modele.md §4): why an event alert is closed (five codes)",
    probeColumn: "code",
    expected: forRoles(INTERNAL, {
      select: {
        form: "autorisé",
        source:
          "0439 (l4h/modele.md §4): agent and admin read the list in aal2",
      },
    }),
  },
  {
    table: "backoffice.alert_instances",
    source:
      "0439 (04, 15 RG64, RG69, l4h/modele.md §4): the event alerts, closed once with a typed reason; no right for any execution role, the doors alone",
    probeColumn: "alert_code",
    expected: {},
  },
  // 0440 (L4H line 03, l4h/modele.md §5, §6): the reports and their reasons, the lift reasons of a
  // block; no right for any execution role, the doors of influx_intro_owner alone (X1 extended)
  {
    table: "messaging.report_reasons",
    source:
      "0440 (04, 12 RG80): the closed list of the reasons of a report; served by messaging.list_safety_reasons() alone",
    probeColumn: "code",
    expected: {},
  },
  {
    table: "messaging.reports",
    source:
      "0440 (04, 12 RG79-RG85, 03 C(27)): a report, never visible to the person reported; no right for any execution role, the doors alone",
    probeColumn: "reason_code",
    expected: {},
  },
  {
    table: "matching.block_lift_reasons",
    source:
      "0440 (l4h/modele.md §6, EC-L4H-03-3): why a block is lifted; served by messaging.list_safety_reasons() alone",
    probeColumn: "code",
    expected: {},
  },
  // 0441 (L4H line 04, 03 I-3, l4h/modele.md §7): one verification per nightly run, written by the
  // door of influx_maintenance_definer alone; no right for any execution role
  {
    table: "audit.nightly_chain_checks",
    source:
      "0441 (03 I-3, l4h/modele.md §7): the link of a nightly run to its verification; no right for any execution role, the doors alone",
    // append-only by its triggers, asserted by 0441 §5 (as 0438, 0439, 0440: T3.1 lists Lots 0 to 2)
    probeColumn: "periodic_run_id",
    expected: {},
  },
  // 0444 (L4I line 01, l4i/modele.md §3 to §5): the documents of a conversation, their lists, the
  // line before the object and the downloads; no right for any execution role, the doors alone
  {
    table: "messaging.document_labels",
    source:
      "0444 (04, 12 RG69, RG70, CA41): the six labels of a document, never contrat, devis nor facture; read by the doors alone",
    probeColumn: "code",
    expected: {},
  },
  {
    table: "messaging.document_rejection_reasons",
    source:
      "0444 (04, 12 RG73): why a document is refused; read by the doors alone",
    probeColumn: "code",
    expected: {},
  },
  {
    table: "messaging.document_uploads",
    source:
      "0444 (l4i/modele.md §3): the line written before the object, its key generated; no right for any execution role, the doors alone",
    probeColumn: "state",
    expected: {},
  },
  {
    table: "messaging.documents",
    source:
      "0444 (04 §5.7.2 (2), 12 RG66-RG75, CA37): a document in one channel, read by the other party once available_at is set; the doors alone",
    probeColumn: "available_at",
    expected: {},
  },
  {
    table: "messaging.document_downloads",
    source:
      "0444 (04, 12 RG75): one download written before its key is served; append-only, never a URL nor an expiry; the doors alone",
    probeColumn: "purpose",
    expected: {},
  },
  {
    table: "messaging.recaps",
    source:
      "0451 (04 §5.7.2 (3), 12 RG156-RG161): an agreement recap, append-only, the highest seq in force; no amount, no billing link; the doors alone",
    probeColumn: "deliverables",
    expected: {},
  },
  {
    table: "messaging.recap_agreements",
    source:
      "0451 (12 RG158, 18 TB5): the agreement of one party on a recap, once, never an agent's; append-only; the doors alone",
    probeColumn: "agreed_at",
    expected: {},
  },
  // 0413 (SAA-01, DG-5): social OAuth foundation. ZERO right for influx_advertiser (P1-P7).
  {
    table: "social.providers",
    source:
      "0413 (02 §3.2, 03 RG-SA01/RG-SA02, DG-12): OAuth provider configuration and capabilities",
    probeColumn: "network_code",
    // 0466 (SAI-03, SA1-JOURNAL): agent and admin read through the journaled doors only
    expected: {
      influx_creator: {
        select: {
          form: "autorisé",
          source:
            "03 RG-SA01: active creator reads provider catalogue and capabilities, never daily_quota_budget",
        },
      },
    },
  },
  {
    table: "social.benchmark_priors",
    source:
      "0460 (sag/modele.md §5, RG-SC02): versioned prior curves, seeded yt-v1-05s4, read by " +
      "social.read_benchmarks only; no right for any execution role (definer only)",
    probeColumn: "metric",
    expected: {},
  },
  {
    table: "social.oauth_states",
    source:
      "0413 (02 §3.1-3.2, §4.2): no right for any execution role; anti-CSRF and PKCE state accessed via definer only",
    probeColumn: "state_hash",
    expected: {},
  },
  {
    table: "social.connection_history",
    source:
      "0413 (02 §3.2): append-only OAuth connection lifecycle log; agent and admin read in aal2 only",
    probeColumn: "connection_id",
    // 0466 (SAI-03, SA1-JOURNAL): agent and admin read through the journaled doors only
    expected: {},
  },
  {
    table: "social.oauth_tokens",
    source:
      "0413 (02 §3.1-3.2, DG-5, DG-6): locked encrypted token vault, RLS USING(false) for all " +
      "execution roles; accessed exclusively via influx_social_definer functions",
    probeColumn: "connection_id",
    expected: {},
  },
  // 0414 (SAA-02, DG-5): sync queue, quota buckets and locked content catalog/metrics.
  {
    table: "social.sync_jobs",
    source:
      "0414 (02 §3.1-3.2, 03 RG-SA20..RG-SA24): asynchronous sync job queue; agent and admin " +
      "read in aal2 only, never influx_advertiser or influx_creator",
    // Not `id`: an identity column GENERATED ALWAYS refuses `set id = id` before any privilege.
    probeColumn: "status",
    // 0466 (SAI-03, SA1-JOURNAL): agent and admin read through the journaled doors only
    expected: {},
  },
  {
    table: "social.quota_usage_buckets",
    source:
      "0414 (02 §3.1-3.2, 03 RG-SA22): provider API quota usage buckets; agent and admin read in aal2 only",
    probeColumn: "network_code",
    // 0466 (SAI-03, SA1-JOURNAL): agent and admin read through the journaled doors only
    expected: {},
  },
  {
    table: "social.content_items",
    source:
      "0414 (02 §3.1-3.2, 04 RG-CONF03): locked Layer N normalized content catalog; no right for " +
      "any execution role, accessed via definer only",
    probeColumn: "id",
    expected: {},
  },
  {
    table: "social.content_metric_snapshots",
    source:
      "0414 (02 §3.1-3.2, 04 RG-CONF03): locked Layer N normalized per-content metric history; " +
      "no right for any execution role, accessed via definer only",
    // Not `id`: an identity column GENERATED ALWAYS refuses `set id = id` before any privilege.
    probeColumn: "content_item_id",
    expected: {},
  },
];

/**
 * Schemas of ours (0001, and auth_hooks from 0010): T2.2 enumerates their tables. auth_hooks holds
 * one function and no table; the right of supabase_auth_admin on it is checked by the EC-41 cases
 * of db-tests/t8-auth-settings.test.ts (it is not an influx_% role, so T2.7 does not see it).
 */
export const OUR_SCHEMAS = [
  "auth_hooks",
  "influx",
  "reference",
  "identity",
  "audit",
  "billing",
  "backoffice",
  "leads",
  "profiles",
  "verification",
  "campaigns",
  "search",
  "matching",
  "messaging",
  "ops",
  "privacy",
  "social",
] as const;

/**
 * Schemas owned by the migration role that are NOT ours (T2.2 exclusions, named). 18 T2.2 names
 * `supabase_migrations` only; the local stack also shows `_realtime` and `extensions`, created by
 * Supabase under the `postgres` role (21 §3 EC-35).
 */
export const FOREIGN_SCHEMAS_OWNED_BY_MIGRATION_ROLE = [
  "supabase_migrations",
  "_realtime",
  "extensions",
] as const;

/**
 * 0401 (l4a/modele.md §3): the queue columns of matching.introductions that agents and admins read
 * in aal2. Never advertiser_account_id, creator_account_id, campaign_id, origin_reason,
 * decline_comment, declined_by_account_id, the two terms ids nor source_search_query_id (the
 * identities and the texts come through the claim, 0409).
 */
export const INTRODUCTION_QUEUE_COLUMNS: readonly string[] = [
  "id",
  "reference",
  "origin",
  "status",
  "proposal_batch_id",
  "owner_agent_id",
  "advertiser_country_at_intro",
  "creator_country_at_intro",
  "advertiser_accepted_at",
  "creator_accepted_at",
  "identity_revealed_at",
  "rejection_reason_code",
  "expiry_reason",
  "declining_side",
  "decline_reason_code",
  "declined_at",
  "sla_due_at",
  "claimed_by_agent_id",
  "claimed_at",
  "claim_expires_at",
  "decided_at",
  "seconds_to_claim",
  "seconds_to_decision",
  "sla_breached",
  "created_at",
  "updated_at",
];

/**
 * T2.7: the EXACT snapshot of the privileges held by the roles of the closed list of 03 P7 on our
 * schemas — tables, columns, functions (owner's implicit EXECUTE included) and schemas. Format:
 * `role|kind|object|privileges`. Anything more, or less, fails. Taken from the local database
 * after 0001-0008 and reviewed line by line against 03 §3 and P7 on 2026-09-26; extended on
 * 2026-09-28 with the grants of 0011 to 0015 (J3 commit 6: influx_auth column by column, the
 * narrow audit functions, the identity definers), each line checked against its migration; on
 * 2026-10-05 with those of 0016 (J4: influx_ops on the ops schema); on 2026-10-08 with those
 * of 0101 to 0106 (J5, Lot 1), each line checked against its migration; and on 2026-10-09 with
 * those of 0111 (J6, E-3: influx_leads_definer column by column, influx_worker on its functions);
 * and on 2026-10-13 with those of 0116 and 0117 (J7 commit 2), then of 0118 to 0120 (J7 commit
 * 2bis), each line checked against its migration; and on 2026-10-15 with those of 0129 and 0130
 * (J8 commit 2), then of 0131 and 0132 (J8 commit 3), then of 0133 and 0134 (J8 commits 5 and 6),
 * then of 0135 (J8 commit 7), then on 2026-10-16 of 0136 and 0137 (J8 commit 8, E-5), each line
 * checked against its migration; and on 2026-10-22 with those of 0147 (J9 commit 8, D60 active
 * monitoring), each line checked against its sections 19 and 20; and on 2026-11-01 with those of
 * 0201 (L2A commit 09, the Lot 2 reference lists), checked against 0003 lines 265-308; and on
 * 2026-11-02 with those of 0202 (L2B commit 05, the full brand profile), each line checked against
 * its sections 4 and 5; then with those of 0203 (L2B commit 06, the submission), each line checked
 * against its sections 3 and 4; then with those of 0204 (L2B commit 08, the brand logo), each line
 * checked against its sections 5 and 6; then with those of 0205 (L2B commit 09, the task
 * storage_purge), each line checked against its sections 2 and 3; and on 2026-11-05 with those of
 * 0216 (L2D commit 03, the creator storefront), each line checked against its section 5 and the
 * table « Droits » of jalons/l2d/modele.md; then with those of 0217 (L2D commit 04, the identifying
 * objects), each line checked against its section 8 and the same table; then with those of 0218
 * (L2D commit 05, the derived bands and the history), each line checked against its sections 2, 3
 * and 6 and the same table; then with those of 0219 (L2D commit 06, the export and the erasure),
 * each line checked against its section 1; and on 2026-11-07 with those of 0221 (L2E commit 05,
 * the verification core), each line checked against its section 12 and l2e/modele.md §3; then
 * with those of 0222 (L2E commit 06, the member doors), each line checked against its sections 2
 * to 4 and 8; then with those of 0224 (L2E commit 08, the claims and decisions), each line checked
 * against its sections 2 and 7; and on 2026-11-11 with those of 0242 (L2G commit 02, the portfolio),
 * each line checked against its sections 8 to 10 and 12 and l2g/modele.md §2; then with those of 0243
 * (L2G commit 03, the creator submission), each line checked against its sections 8, 9 and 12; then
 * with those of 0244 (L2G commit 04, the decisions of queues 2 and 3), against its sections 2 and 4;
 * then with those of 0245 (L2G commit 05, the export, the erasure and the reads of the worker),
 * against its sections 1 and 3; and on 2026-11-13 with those of 0303 (L3B commit 02, the campaigns
 * core), each line checked against its section 6 and l3b/modele.md §4; then with those of 0305 (L3B
 * commit 05, the submission and the creator view), each line checked against its sections 2, 3, 5
 * and 6 and l3b/modele.md §5, §6; then with those of 0306 (L3B commit 06, the export and the
 * erasure of the campaigns), each line checked against its section 1 and l3b/modele.md §7; and on
 * 2026-11-14 with those of 0307 (L3C commit 02, queue 7), each line checked against its sections 3,
 * 5 to 8 and l3c/modele.md §1, §9; then with those of 0308 (L3C commit 03, the decisions), each line
 * checked against its sections 5 and 6 and l3c/modele.md §2 to §4, §9; then with those of 0309 (L3C
 * commit 04, the cycle and the interventions), each line checked against its sections 2, 3, 5 to 7
 * and l3c/modele.md §5, §6, §9; and on 2026-11-18 with those of 0314 (L3D commit 02, the creator's
 * read of the open campaigns), each line checked against its sections 5, 7 to 9 and
 * l3d/modele.md §1, §5, §6.
 */
export const EXPECTED_PRIVILEGES: readonly string[] = [
  "influx_admin|column|identity.accounts.display_name|UPDATE",
  "influx_admin|column|identity.accounts.preferred_language|UPDATE",
  "influx_admin|column|identity.accounts.timezone|UPDATE",
  "influx_admin|column|identity.sessions.aal|SELECT",
  "influx_admin|column|identity.sessions.absolute_expires_at|SELECT",
  "influx_admin|column|identity.sessions.account_id|SELECT",
  "influx_admin|column|identity.sessions.country_code|SELECT",
  "influx_admin|column|identity.sessions.created_at|SELECT",
  "influx_admin|column|identity.sessions.idle_expires_at|SELECT",
  "influx_admin|column|identity.sessions.id|SELECT",
  "influx_admin|column|identity.sessions.last_activity_at|SELECT",
  "influx_admin|column|identity.sessions.revocation_reason|SELECT",
  "influx_admin|column|identity.sessions.revoked_at|SELECT",
  "influx_admin|column|identity.sessions.surface|SELECT",
  "influx_admin|column|identity.sessions.updated_at|SELECT",
  "influx_admin|column|identity.sessions.user_agent_summary|SELECT",
  "influx_admin|function|identity.grant_role(uuid,uuid,uuid,identity.account_role,text)|EXECUTE",
  "influx_admin|function|identity.revoke_own_session(uuid,identity.session_revocation_reason)|EXECUTE",
  "influx_admin|function|identity.touch_session(uuid)|EXECUTE",
  "influx_admin|function|influx.current_aal()|EXECUTE",
  "influx_admin|function|influx.current_account_id()|EXECUTE",
  "influx_admin|function|influx.current_account_role()|EXECUTE",
  "influx_admin|function|influx.has_aal2()|EXECUTE",
  "influx_admin|schema|audit|USAGE",
  "influx_admin|schema|backoffice|USAGE",
  "influx_admin|schema|billing|USAGE",
  "influx_admin|schema|identity|USAGE",
  "influx_admin|schema|influx|USAGE",
  "influx_admin|schema|reference|USAGE",
  "influx_admin|table|audit.audit_events|SELECT",
  "influx_admin|table|audit.chain_checks|SELECT",
  "influx_admin|table|audit.event_types|SELECT",
  "influx_admin|table|backoffice.ownership_assignments|SELECT",
  "influx_admin|table|billing.commission_rates|SELECT",
  "influx_admin|table|identity.account_roles|SELECT",
  "influx_admin|table|identity.accounts|SELECT",
  "influx_admin|table|identity.agent_profiles|SELECT",
  "influx_admin|table|identity.consent_events|SELECT",
  "influx_admin|table|identity.terms_acceptances|SELECT",
  "influx_admin|table|identity.terms_versions|SELECT",
  "influx_admin|table|reference.countries|SELECT",
  "influx_admin|table|reference.currencies|SELECT",
  "influx_admin|table|reference.languages|SELECT",
  "influx_advertiser|column|identity.account_roles.account_id|SELECT",
  "influx_advertiser|column|identity.account_roles.created_at|SELECT",
  "influx_advertiser|column|identity.account_roles.granted_at|SELECT",
  "influx_advertiser|column|identity.account_roles.role|SELECT",
  "influx_advertiser|column|identity.accounts.adult_attested_at|SELECT",
  "influx_advertiser|column|identity.accounts.country_code|SELECT",
  "influx_advertiser|column|identity.accounts.created_at|SELECT",
  "influx_advertiser|column|identity.accounts.display_name|SELECT,UPDATE",
  "influx_advertiser|column|identity.accounts.email_verified_at|SELECT",
  "influx_advertiser|column|identity.accounts.email|SELECT",
  "influx_advertiser|column|identity.accounts.id|SELECT",
  "influx_advertiser|column|identity.accounts.is_adult_attested|SELECT",
  "influx_advertiser|column|identity.accounts.last_seen_at|SELECT",
  "influx_advertiser|column|identity.accounts.preferred_language|SELECT",
  "influx_advertiser|column|identity.accounts.status|SELECT",
  "influx_advertiser|column|identity.accounts.timezone|SELECT,UPDATE",
  "influx_advertiser|column|identity.accounts.updated_at|SELECT",
  "influx_advertiser|column|identity.sessions.aal|SELECT",
  "influx_advertiser|column|identity.sessions.absolute_expires_at|SELECT",
  "influx_advertiser|column|identity.sessions.account_id|SELECT",
  "influx_advertiser|column|identity.sessions.country_code|SELECT",
  "influx_advertiser|column|identity.sessions.created_at|SELECT",
  "influx_advertiser|column|identity.sessions.idle_expires_at|SELECT",
  "influx_advertiser|column|identity.sessions.id|SELECT",
  "influx_advertiser|column|identity.sessions.last_activity_at|SELECT",
  "influx_advertiser|column|identity.sessions.revocation_reason|SELECT",
  "influx_advertiser|column|identity.sessions.revoked_at|SELECT",
  "influx_advertiser|column|identity.sessions.surface|SELECT",
  "influx_advertiser|column|identity.sessions.updated_at|SELECT",
  "influx_advertiser|column|identity.sessions.user_agent_summary|SELECT",
  "influx_advertiser|column|identity.terms_acceptances.account_id|INSERT",
  "influx_advertiser|column|identity.terms_acceptances.channel|INSERT",
  "influx_advertiser|column|identity.terms_acceptances.ip_address|INSERT",
  "influx_advertiser|column|identity.terms_acceptances.locale|INSERT",
  "influx_advertiser|column|identity.terms_acceptances.nature|INSERT",
  "influx_advertiser|column|identity.terms_acceptances.terms_version_id|INSERT",
  "influx_advertiser|column|identity.terms_acceptances.user_agent|INSERT",
  "influx_advertiser|function|identity.revoke_own_session(uuid,identity.session_revocation_reason)|EXECUTE",
  "influx_advertiser|function|identity.touch_session(uuid)|EXECUTE",
  "influx_advertiser|function|influx.current_aal()|EXECUTE",
  "influx_advertiser|function|influx.current_account_id()|EXECUTE",
  "influx_advertiser|function|influx.current_account_role()|EXECUTE",
  "influx_advertiser|function|influx.has_aal2()|EXECUTE",
  "influx_advertiser|schema|identity|USAGE",
  "influx_advertiser|schema|influx|USAGE",
  "influx_advertiser|schema|reference|USAGE",
  "influx_advertiser|table|identity.consent_events|SELECT",
  "influx_advertiser|table|identity.terms_acceptances|SELECT",
  "influx_advertiser|table|identity.terms_versions|SELECT",
  "influx_advertiser|table|reference.countries|SELECT",
  "influx_advertiser|table|reference.currencies|SELECT",
  "influx_advertiser|table|reference.languages|SELECT",
  "influx_agent|column|identity.accounts.display_name|UPDATE",
  "influx_agent|column|identity.accounts.preferred_language|UPDATE",
  "influx_agent|column|identity.accounts.timezone|UPDATE",
  "influx_agent|column|identity.sessions.aal|SELECT",
  "influx_agent|column|identity.sessions.absolute_expires_at|SELECT",
  "influx_agent|column|identity.sessions.account_id|SELECT",
  "influx_agent|column|identity.sessions.country_code|SELECT",
  "influx_agent|column|identity.sessions.created_at|SELECT",
  "influx_agent|column|identity.sessions.idle_expires_at|SELECT",
  "influx_agent|column|identity.sessions.id|SELECT",
  "influx_agent|column|identity.sessions.last_activity_at|SELECT",
  "influx_agent|column|identity.sessions.revocation_reason|SELECT",
  "influx_agent|column|identity.sessions.revoked_at|SELECT",
  "influx_agent|column|identity.sessions.surface|SELECT",
  "influx_agent|column|identity.sessions.updated_at|SELECT",
  "influx_agent|column|identity.sessions.user_agent_summary|SELECT",
  "influx_agent|function|identity.revoke_own_session(uuid,identity.session_revocation_reason)|EXECUTE",
  "influx_agent|function|identity.touch_session(uuid)|EXECUTE",
  "influx_agent|function|influx.current_aal()|EXECUTE",
  "influx_agent|function|influx.current_account_id()|EXECUTE",
  "influx_agent|function|influx.current_account_role()|EXECUTE",
  "influx_agent|function|influx.has_aal2()|EXECUTE",
  "influx_agent|schema|audit|USAGE",
  "influx_agent|schema|backoffice|USAGE",
  "influx_agent|schema|identity|USAGE",
  "influx_agent|schema|influx|USAGE",
  "influx_agent|schema|reference|USAGE",
  "influx_agent|table|audit.event_types|SELECT",
  "influx_agent|table|backoffice.ownership_assignments|SELECT",
  "influx_agent|table|identity.account_roles|SELECT",
  "influx_agent|table|identity.accounts|SELECT",
  "influx_agent|table|identity.agent_profiles|SELECT",
  "influx_agent|table|identity.consent_events|SELECT",
  "influx_agent|table|identity.terms_acceptances|SELECT",
  "influx_agent|table|identity.terms_versions|SELECT",
  "influx_agent|table|reference.countries|SELECT",
  "influx_agent|table|reference.currencies|SELECT",
  "influx_agent|table|reference.languages|SELECT",
  "influx_app|function|identity.resolve_session(bytea)|EXECUTE",
  "influx_app|schema|identity|USAGE",
  "influx_audit_writer|column|audit.event_types.code|SELECT",
  "influx_audit_writer|column|audit.event_types.is_active|SELECT",
  "influx_audit_writer|column|audit.event_types.subject_type|SELECT",
  "influx_audit_writer|function|audit.append(text,text,uuid,jsonb)|EXECUTE",
  "influx_audit_writer|function|audit.append_auth_event(text,uuid)|EXECUTE",
  "influx_audit_writer|function|audit.append_elevated(text,uuid)|EXECUTE",
  "influx_audit_writer|function|audit.payload_hash(text,bigint,timestamp with time zone,timestamp with time zone,text,audit.actor_type,uuid,text,uuid,jsonb,text)|EXECUTE",
  "influx_audit_writer|schema|audit|USAGE",
  "influx_audit_writer|table|audit.audit_events|INSERT,SELECT",
  "influx_auth|column|identity.account_roles.account_id|SELECT",
  "influx_auth|column|identity.account_roles.role|SELECT",
  "influx_auth|column|identity.accounts.auth_user_id|SELECT",
  "influx_auth|column|identity.accounts.email|SELECT",
  "influx_auth|column|identity.accounts.id|SELECT",
  "influx_auth|column|identity.accounts.status|SELECT",
  "influx_auth|column|identity.agent_profiles.account_id|SELECT",
  "influx_auth|column|identity.agent_profiles.is_active|SELECT",
  "influx_auth|column|identity.agent_profiles.is_break_glass|SELECT",
  "influx_auth|column|identity.agent_profiles.mfa_factor_id|SELECT",
  "influx_auth|column|identity.sessions.aal|SELECT",
  "influx_auth|column|identity.sessions.absolute_expires_at|SELECT",
  "influx_auth|column|identity.sessions.account_id|INSERT,SELECT",
  "influx_auth|column|identity.sessions.idle_expires_at|SELECT",
  "influx_auth|column|identity.sessions.id|SELECT",
  "influx_auth|column|identity.sessions.mfa_method|INSERT,SELECT,UPDATE",
  "influx_auth|column|identity.sessions.mfa_verified_at|SELECT,UPDATE",
  "influx_auth|column|identity.sessions.revocation_reason|UPDATE",
  "influx_auth|column|identity.sessions.revoked_at|SELECT,UPDATE",
  "influx_auth|column|identity.sessions.surface|INSERT,SELECT",
  "influx_auth|column|identity.sessions.token_hash|INSERT",
  "influx_auth|column|identity.sessions.user_agent_summary|INSERT",
  "influx_auth|column|leads.transactional_sends.account_id|INSERT",
  "influx_auth|column|leads.transactional_sends.email_code|INSERT",
  "influx_auth|column|leads.transactional_sends.failure_code|UPDATE",
  "influx_auth|column|leads.transactional_sends.id|SELECT",
  "influx_auth|column|leads.transactional_sends.locale|INSERT",
  "influx_auth|column|leads.transactional_sends.priority|INSERT",
  "influx_auth|column|leads.transactional_sends.provider_message_id|UPDATE",
  "influx_auth|column|leads.transactional_sends.recipient_email|INSERT",
  "influx_auth|column|leads.transactional_sends.reference|SELECT",
  "influx_auth|column|leads.transactional_sends.status|SELECT,UPDATE",
  "influx_auth|column|leads.transactional_sends.template_ref|INSERT",
  "influx_auth|column|leads.transactional_sends.template_version|INSERT",
  "influx_auth|function|audit.append_auth_event(text,uuid)|EXECUTE",
  "influx_auth|function|audit.append_elevated(text,uuid)|EXECUTE",
  "influx_auth|function|identity.accept_totp_code(uuid,bytea)|EXECUTE",
  "influx_auth|function|identity.auth_failure_count(identity.throttle_scope,bytea,identity.throttle_window)|EXECUTE",
  "influx_auth|function|identity.consume_recovery_code(uuid,bytea)|EXECUTE",
  "influx_auth|function|identity.enrollment_token_is_valid(uuid,bytea)|EXECUTE",
  "influx_auth|function|identity.pin_mfa_factor(uuid,uuid,bytea,bytea[])|EXECUTE",
  "influx_auth|function|identity.record_auth_failure(identity.throttle_scope,bytea,identity.throttle_window)|EXECUTE",
  "influx_auth|function|identity.reserve_auth_attempt(identity.throttle_scope,bytea,identity.throttle_window,integer)|EXECUTE",
  "influx_auth|schema|audit|USAGE",
  "influx_auth|schema|identity|USAGE",
  "influx_auth|schema|leads|USAGE",
  "influx_creator|column|identity.account_roles.account_id|SELECT",
  "influx_creator|column|identity.account_roles.created_at|SELECT",
  "influx_creator|column|identity.account_roles.granted_at|SELECT",
  "influx_creator|column|identity.account_roles.role|SELECT",
  "influx_creator|column|identity.accounts.adult_attested_at|SELECT",
  "influx_creator|column|identity.accounts.country_code|SELECT",
  "influx_creator|column|identity.accounts.created_at|SELECT",
  "influx_creator|column|identity.accounts.display_name|SELECT,UPDATE",
  "influx_creator|column|identity.accounts.email_verified_at|SELECT",
  "influx_creator|column|identity.accounts.email|SELECT",
  "influx_creator|column|identity.accounts.id|SELECT",
  "influx_creator|column|identity.accounts.is_adult_attested|SELECT",
  "influx_creator|column|identity.accounts.last_seen_at|SELECT",
  "influx_creator|column|identity.accounts.preferred_language|SELECT",
  "influx_creator|column|identity.accounts.status|SELECT",
  "influx_creator|column|identity.accounts.timezone|SELECT,UPDATE",
  "influx_creator|column|identity.accounts.updated_at|SELECT",
  "influx_creator|column|identity.sessions.aal|SELECT",
  "influx_creator|column|identity.sessions.absolute_expires_at|SELECT",
  "influx_creator|column|identity.sessions.account_id|SELECT",
  "influx_creator|column|identity.sessions.country_code|SELECT",
  "influx_creator|column|identity.sessions.created_at|SELECT",
  "influx_creator|column|identity.sessions.idle_expires_at|SELECT",
  "influx_creator|column|identity.sessions.id|SELECT",
  "influx_creator|column|identity.sessions.last_activity_at|SELECT",
  "influx_creator|column|identity.sessions.revocation_reason|SELECT",
  "influx_creator|column|identity.sessions.revoked_at|SELECT",
  "influx_creator|column|identity.sessions.surface|SELECT",
  "influx_creator|column|identity.sessions.updated_at|SELECT",
  "influx_creator|column|identity.sessions.user_agent_summary|SELECT",
  "influx_creator|column|identity.terms_acceptances.account_id|INSERT",
  "influx_creator|column|identity.terms_acceptances.channel|INSERT",
  "influx_creator|column|identity.terms_acceptances.ip_address|INSERT",
  "influx_creator|column|identity.terms_acceptances.locale|INSERT",
  "influx_creator|column|identity.terms_acceptances.nature|INSERT",
  "influx_creator|column|identity.terms_acceptances.terms_version_id|INSERT",
  "influx_creator|column|identity.terms_acceptances.user_agent|INSERT",
  "influx_creator|function|identity.revoke_own_session(uuid,identity.session_revocation_reason)|EXECUTE",
  "influx_creator|function|identity.touch_session(uuid)|EXECUTE",
  "influx_creator|function|influx.current_aal()|EXECUTE",
  "influx_creator|function|influx.current_account_id()|EXECUTE",
  "influx_creator|function|influx.current_account_role()|EXECUTE",
  "influx_creator|function|influx.has_aal2()|EXECUTE",
  "influx_creator|schema|identity|USAGE",
  "influx_creator|schema|influx|USAGE",
  "influx_creator|schema|reference|USAGE",
  "influx_creator|table|identity.consent_events|SELECT",
  "influx_creator|table|identity.terms_acceptances|SELECT",
  "influx_creator|table|identity.terms_versions|SELECT",
  "influx_creator|table|reference.countries|SELECT",
  "influx_creator|table|reference.currencies|SELECT",
  "influx_creator|table|reference.languages|SELECT",
  "influx_identity_definer|column|identity.account_roles.account_id|INSERT,SELECT",
  "influx_identity_definer|column|identity.account_roles.granted_by_account_id|INSERT",
  "influx_identity_definer|column|identity.account_roles.role|INSERT,SELECT",
  "influx_identity_definer|column|identity.accounts.id|SELECT",
  "influx_identity_definer|column|identity.accounts.status|SELECT",
  "influx_identity_definer|column|identity.agent_profiles.account_id|INSERT,SELECT",
  "influx_identity_definer|column|identity.agent_profiles.is_active|SELECT",
  "influx_identity_definer|column|identity.agent_profiles.mfa_enrolled_at|UPDATE",
  "influx_identity_definer|column|identity.agent_profiles.mfa_factor_id|SELECT,UPDATE",
  "influx_identity_definer|column|identity.auth_request_throttle.denied_count|SELECT,UPDATE",
  "influx_identity_definer|column|identity.auth_request_throttle.expires_at|UPDATE",
  "influx_identity_definer|column|identity.auth_request_throttle.failure_count|SELECT,UPDATE",
  "influx_identity_definer|column|identity.auth_request_throttle.last_request_at|UPDATE",
  "influx_identity_definer|column|identity.auth_request_throttle.request_count|SELECT,UPDATE",
  "influx_identity_definer|column|identity.auth_request_throttle.scope_key_hash|INSERT,SELECT",
  "influx_identity_definer|column|identity.auth_request_throttle.scope|INSERT,SELECT",
  "influx_identity_definer|column|identity.auth_request_throttle.window_code|INSERT,SELECT",
  "influx_identity_definer|column|identity.auth_request_throttle.window_started_at|SELECT,UPDATE",
  "influx_identity_definer|column|identity.mfa_enrollment_tokens.account_id|INSERT,SELECT",
  "influx_identity_definer|column|identity.mfa_enrollment_tokens.consumed_at|SELECT,UPDATE",
  "influx_identity_definer|column|identity.mfa_enrollment_tokens.expires_at|INSERT,SELECT",
  "influx_identity_definer|column|identity.mfa_enrollment_tokens.id|SELECT",
  "influx_identity_definer|column|identity.mfa_enrollment_tokens.token_hash|INSERT,SELECT",
  "influx_identity_definer|column|identity.mfa_recovery_codes.account_id|INSERT,SELECT",
  "influx_identity_definer|column|identity.mfa_recovery_codes.batch_id|INSERT",
  "influx_identity_definer|column|identity.mfa_recovery_codes.code_hash|INSERT,SELECT",
  "influx_identity_definer|column|identity.mfa_recovery_codes.consumed_at|SELECT,UPDATE",
  "influx_identity_definer|column|identity.mfa_recovery_codes.id|SELECT",
  "influx_identity_definer|column|identity.mfa_recovery_codes.revoked_at|SELECT,UPDATE",
  "influx_identity_definer|column|identity.sessions.absolute_expires_at|SELECT",
  "influx_identity_definer|column|identity.sessions.account_id|SELECT",
  "influx_identity_definer|column|identity.sessions.idle_expires_at|SELECT,UPDATE",
  "influx_identity_definer|column|identity.sessions.id|SELECT",
  "influx_identity_definer|column|identity.sessions.last_activity_at|SELECT,UPDATE",
  "influx_identity_definer|column|identity.sessions.revocation_reason|UPDATE",
  "influx_identity_definer|column|identity.sessions.revoked_at|SELECT,UPDATE",
  "influx_identity_definer|column|identity.sessions.surface|SELECT",
  "influx_identity_definer|column|identity.totp_replay_guards.account_id|INSERT,SELECT",
  "influx_identity_definer|column|identity.totp_replay_guards.code_hmac|INSERT,SELECT",
  "influx_identity_definer|column|identity.totp_replay_guards.created_at|SELECT",
  "influx_identity_definer|function|audit.append(text,text,uuid,jsonb)|EXECUTE",
  "influx_identity_definer|function|identity.accept_totp_code(uuid,bytea)|EXECUTE",
  "influx_identity_definer|function|identity.auth_failure_count(identity.throttle_scope,bytea,identity.throttle_window)|EXECUTE",
  "influx_identity_definer|function|identity.consume_recovery_code(uuid,bytea)|EXECUTE",
  "influx_identity_definer|function|identity.enrollment_token_is_valid(uuid,bytea)|EXECUTE",
  "influx_identity_definer|function|identity.grant_role(uuid,uuid,uuid,identity.account_role,text)|EXECUTE",
  "influx_identity_definer|function|identity.pin_mfa_factor(uuid,uuid,bytea,bytea[])|EXECUTE",
  "influx_identity_definer|function|identity.record_auth_failure(identity.throttle_scope,bytea,identity.throttle_window)|EXECUTE",
  "influx_identity_definer|function|identity.reserve_auth_attempt(identity.throttle_scope,bytea,identity.throttle_window,integer)|EXECUTE",
  "influx_identity_definer|function|identity.revoke_own_session(uuid,identity.session_revocation_reason)|EXECUTE",
  "influx_identity_definer|function|identity.touch_session(uuid)|EXECUTE",
  "influx_identity_definer|function|influx.current_aal()|EXECUTE",
  "influx_identity_definer|function|influx.current_account_id()|EXECUTE",
  "influx_identity_definer|function|influx.current_account_role()|EXECUTE",
  "influx_identity_definer|function|influx.has_aal2()|EXECUTE",
  "influx_identity_definer|schema|audit|USAGE",
  "influx_identity_definer|schema|identity|USAGE",
  "influx_identity_definer|schema|influx|USAGE",
  "influx_identity_definer|table|identity.totp_replay_guards|DELETE",
  // 0016 (J4, D60, E-6): influx_ops writes the ops schema, reads two columns of error_groups.
  "influx_ops|column|ops.error_groups.error_type|INSERT",
  "influx_ops|column|ops.error_groups.fingerprint|INSERT,SELECT",
  "influx_ops|column|ops.error_groups.first_version|INSERT",
  "influx_ops|column|ops.error_groups.last_version|INSERT,UPDATE",
  "influx_ops|column|ops.error_groups.message|INSERT",
  "influx_ops|column|ops.error_groups.occurrence_count|SELECT,UPDATE",
  "influx_ops|column|ops.error_groups.route|INSERT",
  "influx_ops|column|ops.error_groups.service|INSERT",
  "influx_ops|column|ops.error_groups.source|INSERT",
  "influx_ops|column|ops.error_occurrences.account_id|INSERT",
  "influx_ops|column|ops.error_occurrences.group_fingerprint|INSERT",
  "influx_ops|column|ops.error_occurrences.message|INSERT",
  "influx_ops|column|ops.error_occurrences.request_id|INSERT",
  "influx_ops|column|ops.error_occurrences.route|INSERT",
  "influx_ops|column|ops.error_occurrences.service|INSERT",
  "influx_ops|column|ops.error_occurrences.stack|INSERT",
  "influx_ops|column|ops.error_occurrences.user_agent_summary|INSERT",
  "influx_ops|column|ops.error_occurrences.version|INSERT",
  "influx_ops|schema|ops|USAGE",
  "influx_ops|table|ops.process_metrics|INSERT",
  "influx_ops|table|ops.request_metrics|INSERT",
  "influx_session_resolver|column|identity.account_roles.account_id|SELECT",
  "influx_session_resolver|column|identity.account_roles.role|SELECT",
  "influx_session_resolver|column|identity.accounts.id|SELECT",
  "influx_session_resolver|column|identity.accounts.status|SELECT",
  "influx_session_resolver|column|identity.agent_profiles.account_id|SELECT",
  "influx_session_resolver|column|identity.agent_profiles.is_active|SELECT",
  "influx_session_resolver|column|identity.sessions.aal|SELECT",
  "influx_session_resolver|column|identity.sessions.absolute_expires_at|SELECT",
  "influx_session_resolver|column|identity.sessions.account_id|SELECT",
  "influx_session_resolver|column|identity.sessions.idle_expires_at|SELECT",
  "influx_session_resolver|column|identity.sessions.id|SELECT",
  "influx_session_resolver|column|identity.sessions.revoked_at|SELECT",
  "influx_session_resolver|column|identity.sessions.surface|SELECT",
  "influx_session_resolver|column|identity.sessions.token_hash|SELECT",
  "influx_session_resolver|function|identity.resolve_session(bytea)|EXECUTE",
  "influx_session_resolver|schema|identity|USAGE",
  // 0101 to 0106 (J5, Lot 1): the queue and the states read by agent and admin, the advertiser
  // profile, set_declared_status() / correct_email() / provision_account() (EC-30, EXECUTE to
  // influx_auth only) and, column by column, what influx_identity_definer reads and writes.
  "influx_admin|function|identity.correct_email(uuid,uuid,text,text,text)|EXECUTE",
  "influx_admin|function|identity.set_declared_status(uuid,identity.declared_status,text,text)|EXECUTE",
  "influx_admin|schema|leads|USAGE",
  "influx_admin|schema|profiles|USAGE",
  "influx_admin|table|identity.email_delivery_incidents|SELECT",
  "influx_admin|table|leads.contact_sync_states|SELECT",
  "influx_admin|table|leads.outbox_events|SELECT",
  "influx_admin|table|profiles.advertiser_profiles|SELECT",
  "influx_advertiser|column|identity.accounts.declared_status|SELECT",
  "influx_advertiser|schema|profiles|USAGE",
  "influx_advertiser|table|profiles.advertiser_profiles|SELECT",
  "influx_agent|function|identity.set_declared_status(uuid,identity.declared_status,text,text)|EXECUTE",
  "influx_agent|schema|leads|USAGE",
  "influx_agent|schema|profiles|USAGE",
  "influx_agent|table|identity.email_delivery_incidents|SELECT",
  "influx_agent|table|leads.contact_sync_states|SELECT",
  "influx_agent|table|leads.outbox_events|SELECT",
  "influx_agent|table|profiles.advertiser_profiles|SELECT",
  "influx_auth|function|identity.provision_account(uuid,text,identity.account_role,text,text,identity.declared_status,boolean,text,uuid,boolean,text,text,text,text,text,text,text,identity.heard_from)|EXECUTE",
  "influx_creator|column|identity.accounts.declared_status|SELECT",
  "influx_creator|function|identity.set_declared_status(uuid,identity.declared_status,text,text)|EXECUTE",
  "influx_identity_definer|column|identity.accounts.adult_attested_at|INSERT",
  "influx_identity_definer|column|identity.accounts.auth_user_id|INSERT,SELECT",
  "influx_identity_definer|column|identity.accounts.country_code|INSERT,SELECT,UPDATE",
  "influx_identity_definer|column|identity.accounts.declared_status|INSERT,SELECT,UPDATE",
  "influx_identity_definer|column|identity.accounts.email_status|SELECT,UPDATE",
  "influx_identity_definer|column|identity.accounts.email_undeliverable_at|UPDATE",
  "influx_identity_definer|column|identity.accounts.email_verified_at|INSERT,SELECT,UPDATE",
  "influx_identity_definer|column|identity.accounts.email|INSERT,SELECT,UPDATE",
  "influx_identity_definer|column|identity.accounts.is_adult_attested|INSERT",
  "influx_identity_definer|column|identity.accounts.preferred_language|INSERT,SELECT,UPDATE",
  "influx_identity_definer|column|identity.accounts.signup_heard_from|INSERT",
  "influx_identity_definer|column|identity.accounts.signup_referrer_domain|INSERT",
  "influx_identity_definer|column|identity.accounts.signup_utm_campaign|INSERT",
  "influx_identity_definer|column|identity.accounts.signup_utm_medium|INSERT",
  "influx_identity_definer|column|identity.accounts.signup_utm_source|INSERT",
  "influx_identity_definer|column|identity.consent_events.account_id|INSERT,SELECT",
  "influx_identity_definer|column|identity.consent_events.evidence|INSERT",
  "influx_identity_definer|column|identity.consent_events.granted|INSERT,SELECT",
  "influx_identity_definer|column|identity.consent_events.purpose|INSERT,SELECT",
  "influx_identity_definer|column|identity.consent_events.source|INSERT",
  "influx_identity_definer|column|identity.terms_acceptances.account_id|INSERT",
  "influx_identity_definer|column|identity.terms_acceptances.channel|INSERT",
  "influx_identity_definer|column|identity.terms_acceptances.locale|INSERT",
  "influx_identity_definer|column|identity.terms_acceptances.nature|INSERT",
  "influx_identity_definer|column|identity.terms_acceptances.terms_version_id|INSERT",
  "influx_identity_definer|column|identity.terms_versions.content_hash|SELECT",
  "influx_identity_definer|column|identity.terms_versions.document_kind|SELECT",
  "influx_identity_definer|column|identity.terms_versions.effective_from|SELECT",
  "influx_identity_definer|column|identity.terms_versions.effective_to|SELECT",
  "influx_identity_definer|column|identity.terms_versions.id|SELECT",
  "influx_identity_definer|column|identity.terms_versions.locale|SELECT",
  "influx_identity_definer|column|leads.outbox_events.destination|INSERT",
  "influx_identity_definer|column|leads.outbox_events.event_id|INSERT",
  "influx_identity_definer|column|leads.outbox_events.event_type|INSERT",
  "influx_identity_definer|column|leads.outbox_events.idempotency_key|INSERT",
  "influx_identity_definer|column|leads.outbox_events.payload|INSERT",
  "influx_identity_definer|column|leads.outbox_events.priority|INSERT",
  "influx_identity_definer|column|leads.outbox_events.subject_key|INSERT",
  "influx_identity_definer|column|leads.sync_settings.key|SELECT",
  "influx_identity_definer|column|leads.sync_settings.value|SELECT,UPDATE",
  "influx_identity_definer|column|profiles.advertiser_profiles.account_id|INSERT,SELECT",
  "influx_identity_definer|column|profiles.advertiser_profiles.legal_name|INSERT,SELECT,UPDATE",
  "influx_identity_definer|function|identity.correct_email(uuid,uuid,text,text,text)|EXECUTE",
  "influx_identity_definer|function|identity.provision_account(uuid,text,identity.account_role,text,text,identity.declared_status,boolean,text,uuid,boolean,text,text,text,text,text,text,text,identity.heard_from)|EXECUTE",
  "influx_identity_definer|function|identity.set_declared_status(uuid,identity.declared_status,text,text)|EXECUTE",
  "influx_identity_definer|schema|leads|USAGE",
  "influx_identity_definer|schema|profiles|USAGE",
  // 0108 (J5, EC-62): the public documents, read by influx_auth through identity.terms_in_force()
  // only (no right on the table); the owner receives the three columns 0106 did not give it.
  "influx_auth|function|identity.terms_in_force(identity.document_kind,text)|EXECUTE",
  // 0109 (EC-62 amendment): the text it now returns
  "influx_identity_definer|column|identity.terms_versions.content|SELECT",
  "influx_identity_definer|column|identity.terms_versions.content_uri|SELECT",
  "influx_identity_definer|column|identity.terms_versions.requires_acceptance|SELECT",
  "influx_identity_definer|column|identity.terms_versions.version_label|SELECT",
  "influx_identity_definer|function|identity.terms_in_force(identity.document_kind,text)|EXECUTE",
  // 0111 (J6, E-3 leads.drain_outbox): influx_worker reaches the queue through four SECURITY
  // DEFINER functions only, and the register through audit.append_elevated() (EC-52 (3)); their
  // owner reads and writes, column by column, what the four functions read and write.
  "influx_leads_definer|column|identity.account_roles.account_id|SELECT",
  "influx_leads_definer|column|identity.account_roles.role|SELECT",
  "influx_leads_definer|column|identity.accounts.country_code|SELECT",
  "influx_leads_definer|column|identity.accounts.declared_status|SELECT",
  "influx_leads_definer|column|identity.accounts.email_verified_at|SELECT",
  "influx_leads_definer|column|identity.accounts.id|SELECT",
  "influx_leads_definer|column|identity.accounts.preferred_language|SELECT",
  "influx_leads_definer|column|identity.accounts.status|SELECT",
  "influx_leads_definer|column|identity.consent_events.account_id|INSERT,SELECT",
  "influx_leads_definer|column|identity.consent_events.granted|INSERT,SELECT",
  "influx_leads_definer|column|identity.consent_events.occurred_at|SELECT",
  "influx_leads_definer|column|identity.consent_events.purpose|INSERT,SELECT",
  "influx_leads_definer|column|leads.contact_sync_states.account_id|INSERT,SELECT",
  "influx_leads_definer|column|leads.contact_sync_states.destination|INSERT,SELECT",
  "influx_leads_definer|column|leads.contact_sync_states.external_contact_id|INSERT,SELECT,UPDATE",
  "influx_leads_definer|column|leads.contact_sync_states.last_attempt_at|INSERT,UPDATE",
  "influx_leads_definer|column|leads.contact_sync_states.last_error_code|INSERT,UPDATE",
  "influx_leads_definer|column|leads.contact_sync_states.last_status|INSERT,UPDATE",
  "influx_leads_definer|column|leads.contact_sync_states.last_success_at|INSERT,SELECT,UPDATE",
  // 0146 (J9 D67-b): the start of the latest attempt, kept after its outcome (05 RG161)
  "influx_leads_definer|column|leads.outbox_events.attempt_started_at|SELECT,UPDATE",
  "influx_leads_definer|column|leads.outbox_events.attempts|SELECT,UPDATE",
  "influx_leads_definer|column|leads.outbox_events.available_at|SELECT,UPDATE",
  "influx_leads_definer|column|leads.outbox_events.completed_at|UPDATE",
  "influx_leads_definer|column|leads.outbox_events.destination|INSERT,SELECT",
  "influx_leads_definer|column|leads.outbox_events.dry_run|UPDATE",
  "influx_leads_definer|column|leads.outbox_events.event_id|INSERT,SELECT",
  "influx_leads_definer|column|leads.outbox_events.event_type|INSERT,SELECT",
  "influx_leads_definer|column|leads.outbox_events.id|SELECT",
  "influx_leads_definer|column|leads.outbox_events.idempotency_key|INSERT,SELECT",
  // 0146: the catch-up of 05 RG161 reads the code of a failed line
  "influx_leads_definer|column|leads.outbox_events.last_error_code|SELECT,UPDATE",
  "influx_leads_definer|column|leads.outbox_events.last_error_message|UPDATE",
  "influx_leads_definer|column|leads.outbox_events.locked_at|SELECT,UPDATE",
  "influx_leads_definer|column|leads.outbox_events.locked_by|SELECT,UPDATE",
  "influx_leads_definer|column|leads.outbox_events.payload|INSERT,SELECT",
  "influx_leads_definer|column|leads.outbox_events.priority|INSERT,SELECT",
  "influx_leads_definer|column|leads.outbox_events.provider_contact_id|UPDATE",
  "influx_leads_definer|column|leads.outbox_events.provider_message_id|UPDATE",
  "influx_leads_definer|column|leads.outbox_events.skip_reason|SELECT,UPDATE",
  "influx_leads_definer|column|leads.outbox_events.status|SELECT,UPDATE",
  "influx_leads_definer|column|leads.outbox_events.subject_key|INSERT,SELECT",
  "influx_leads_definer|column|leads.sync_settings.key|SELECT",
  // 0139 (D68), 0140 (D69): the Brevo list ids of the worker's environment, the value and its author only
  "influx_leads_definer|column|leads.sync_settings.value|SELECT,UPDATE",
  "influx_leads_definer|column|leads.sync_settings.updated_by_account_id|UPDATE",
  // 0146: the date of modification of a key (0145), compared by the catch-up of 05 RG161
  "influx_leads_definer|column|leads.sync_settings.updated_at|SELECT",
  "influx_leads_definer|function|leads.apply_brevo_ids_from_environment(jsonb)|EXECUTE",
  "influx_worker|function|leads.apply_brevo_ids_from_environment(jsonb)|EXECUTE",
  // 0145 (J9 D67-a): the journal trigger of leads.sync_settings, owner's EXECUTE only, no grant
  "influx_leads_definer|function|leads.journal_sync_setting_change()|EXECUTE",
  "influx_leads_definer|column|leads.transactional_sends.account_id|INSERT,SELECT",
  "influx_leads_definer|column|leads.transactional_sends.email_code|INSERT,SELECT",
  "influx_leads_definer|column|leads.transactional_sends.locale|INSERT",
  "influx_leads_definer|column|leads.transactional_sends.outbox_event_id|INSERT",
  "influx_leads_definer|column|leads.transactional_sends.priority|INSERT",
  "influx_leads_definer|column|leads.transactional_sends.provider_message_id|INSERT,SELECT",
  "influx_leads_definer|column|leads.transactional_sends.sent_at|INSERT",
  "influx_leads_definer|column|leads.transactional_sends.status|INSERT",
  "influx_leads_definer|column|leads.transactional_sends.template_ref|INSERT",
  "influx_leads_definer|column|leads.transactional_sends.template_version|INSERT",
  "influx_leads_definer|function|leads.begin_outbox_attempt(bigint,text)|EXECUTE",
  "influx_leads_definer|function|leads.claim_outbox_batch(text,integer)|EXECUTE",
  "influx_leads_definer|function|leads.complete_outbox_attempt(bigint,text,leads.outbox_status,boolean,text,text,text,integer,text,text,text,integer)|EXECUTE",
  "influx_leads_definer|function|leads.recover_stale_outbox_lines(integer)|EXECUTE",
  "influx_leads_definer|schema|identity|USAGE",
  "influx_leads_definer|schema|leads|USAGE",
  // 0112 (J6 commit 4, E-3): the Brevo connectors' own read, leads.read_brevo_subject(): the
  // address and the mapped fields (16 §M4, EC-11), the company name of an advertiser, the source of
  // the consent in force, and whether a welcome e-mail already left (16 RG90).
  "influx_leads_definer|column|identity.accounts.created_at|SELECT",
  "influx_leads_definer|column|identity.accounts.email|SELECT",
  "influx_leads_definer|column|identity.accounts.signup_heard_from|SELECT",
  "influx_leads_definer|column|identity.accounts.signup_referrer_domain|SELECT",
  "influx_leads_definer|column|identity.accounts.signup_utm_campaign|SELECT",
  "influx_leads_definer|column|identity.accounts.signup_utm_medium|SELECT",
  "influx_leads_definer|column|identity.accounts.signup_utm_source|SELECT",
  "influx_leads_definer|column|identity.consent_events.source|INSERT,SELECT",
  "influx_leads_definer|column|profiles.advertiser_profiles.account_id|SELECT",
  "influx_leads_definer|column|profiles.advertiser_profiles.legal_name|SELECT",
  "influx_leads_definer|function|leads.read_brevo_subject(bigint,text)|EXECUTE",
  // 0113 (J6 commit 5, E-3): the Apollo connector's own read, leads.read_apollo_subject(), on
  // columns already granted by 0111 and 0112.
  "influx_leads_definer|function|leads.read_apollo_subject(bigint,text)|EXECUTE",
  "influx_leads_definer|schema|profiles|USAGE",
  "influx_worker|function|leads.read_brevo_subject(bigint,text)|EXECUTE",
  "influx_worker|function|leads.read_apollo_subject(bigint,text)|EXECUTE",
  "influx_worker|function|audit.append_elevated(text,uuid)|EXECUTE",
  "influx_worker|function|leads.begin_outbox_attempt(bigint,text)|EXECUTE",
  "influx_worker|function|leads.claim_outbox_batch(text,integer)|EXECUTE",
  "influx_worker|function|leads.complete_outbox_attempt(bigint,text,leads.outbox_status,boolean,text,text,text,integer,text,text,text,integer)|EXECUTE",
  "influx_worker|function|leads.recover_stale_outbox_lines(integer)|EXECUTE",
  "influx_worker|schema|audit|USAGE",
  "influx_worker|schema|leads|USAGE",
  // 0116 (J7 decision 2): E-1 receive (influx_auth), E-3 processing (influx_worker), the raw table
  // and its outcome written by influx_leads_definer only; the "withdraws a right" writes (consent
  // event brevo_webhook, consent.revoked P0, contact state) and the transactional hard bounce
  // (identity definer, reached from the leads definer only).
  "influx_auth|function|leads.record_brevo_event(text,timestamp with time zone,text,text,bigint,bigint,text)|EXECUTE",
  "influx_worker|function|leads.process_brevo_inbound_event()|EXECUTE",
  "influx_worker|function|leads.record_brevo_reconciliation_event(text,timestamp with time zone,text,text,uuid,bigint,bigint,text)|EXECUTE",
  "influx_identity_definer|column|identity.email_delivery_incidents.account_id|INSERT",
  "influx_identity_definer|column|identity.email_delivery_incidents.channel|INSERT",
  "influx_identity_definer|column|identity.email_delivery_incidents.email_address|INSERT",
  "influx_identity_definer|column|identity.email_delivery_incidents.incident_type|INSERT",
  "influx_identity_definer|column|identity.email_delivery_incidents.occurred_at|INSERT",
  "influx_identity_definer|column|identity.email_delivery_incidents.payload|INSERT",
  "influx_identity_definer|column|identity.email_delivery_incidents.provider_event_id|INSERT,SELECT",
  "influx_identity_definer|column|identity.email_delivery_incidents.provider|INSERT",
  "influx_identity_definer|function|identity.record_transactional_hard_bounce(uuid,text,text,timestamp with time zone,text)|EXECUTE",
  "influx_leads_definer|function|identity.record_transactional_hard_bounce(uuid,text,text,timestamp with time zone,text)|EXECUTE",
  "influx_leads_definer|column|identity.consent_events.evidence|INSERT",
  "influx_leads_definer|column|leads.brevo_inbound_events.account_ref|INSERT,SELECT",
  "influx_leads_definer|column|leads.brevo_inbound_events.campaign_id|INSERT,SELECT",
  "influx_leads_definer|column|leads.brevo_inbound_events.dedup_key|INSERT,SELECT",
  "influx_leads_definer|column|leads.brevo_inbound_events.email|INSERT,SELECT,UPDATE",
  "influx_leads_definer|column|leads.brevo_inbound_events.event|INSERT,SELECT",
  "influx_leads_definer|column|leads.brevo_inbound_events.id|SELECT",
  "influx_leads_definer|column|leads.brevo_inbound_events.occurred_at|INSERT,SELECT",
  "influx_leads_definer|column|leads.brevo_inbound_events.origin|INSERT,SELECT",
  "influx_leads_definer|column|leads.brevo_inbound_events.provider_message_id|INSERT,SELECT",
  "influx_leads_definer|column|leads.brevo_inbound_events.reason|INSERT,SELECT",
  "influx_leads_definer|column|leads.brevo_inbound_events.received_at|SELECT",
  "influx_leads_definer|column|leads.brevo_inbound_events.template_id|INSERT,SELECT",
  "influx_leads_definer|column|leads.brevo_inbound_outcomes.account_id|INSERT",
  "influx_leads_definer|column|leads.brevo_inbound_outcomes.event_id|INSERT,SELECT",
  "influx_leads_definer|column|leads.brevo_inbound_outcomes.outcome|INSERT",
  "influx_leads_definer|column|leads.contact_sync_states.suppressed_reason|INSERT,SELECT,UPDATE",
  "influx_leads_definer|column|leads.contact_sync_states.unsubscribed_at|INSERT,SELECT,UPDATE",
  "influx_leads_definer|function|leads.insert_brevo_inbound_event(leads.brevo_inbound_origin,text,timestamp with time zone,text,text,bigint,bigint,text,uuid)|EXECUTE",
  "influx_leads_definer|function|leads.process_brevo_inbound_event()|EXECUTE",
  "influx_leads_definer|function|leads.record_brevo_event(text,timestamp with time zone,text,text,bigint,bigint,text)|EXECUTE",
  "influx_leads_definer|function|leads.record_brevo_reconciliation_event(text,timestamp with time zone,text,text,uuid,bigint,bigint,text)|EXECUTE",
  // 0117 (J7 decision 3): E-4 through influx_maintenance_definer only; influx_worker executes the
  // five ops functions and has USAGE on ops, never a table right.
  "influx_maintenance_definer|column|identity.accounts.auth_user_id|SELECT",
  "influx_maintenance_definer|column|leads.brevo_inbound_events.id|SELECT",
  "influx_maintenance_definer|column|leads.brevo_inbound_outcomes.event_id|SELECT",
  "influx_maintenance_definer|column|leads.brevo_inbound_outcomes.processed_at|SELECT",
  "influx_maintenance_definer|column|ops.periodic_runs.attempt|SELECT,UPDATE",
  "influx_maintenance_definer|column|ops.periodic_runs.counts|SELECT,UPDATE",
  "influx_maintenance_definer|column|ops.periodic_runs.finished_at|SELECT,UPDATE",
  "influx_maintenance_definer|column|ops.periodic_runs.id|SELECT",
  "influx_maintenance_definer|column|ops.periodic_runs.outcome|SELECT,UPDATE",
  "influx_maintenance_definer|column|ops.periodic_runs.period_key|INSERT,SELECT",
  "influx_maintenance_definer|column|ops.periodic_runs.started_at|SELECT",
  "influx_maintenance_definer|column|ops.periodic_runs.task_code|INSERT,SELECT",
  "influx_maintenance_definer|function|audit.append(text,text,uuid,jsonb)|EXECUTE",
  "influx_maintenance_definer|function|ops.claim_periodic_run(ops.periodic_task,text)|EXECUTE",
  "influx_maintenance_definer|function|ops.filter_auth_orphans(uuid,smallint,uuid[])|EXECUTE",
  "influx_maintenance_definer|function|ops.finish_periodic_run(uuid,smallint,ops.periodic_run_outcome,jsonb)|EXECUTE",
  "influx_maintenance_definer|function|ops.purge_brevo_inbound_events(uuid,smallint,integer)|EXECUTE",
  "influx_maintenance_definer|function|ops.record_retention_purge(uuid,smallint,text,integer)|EXECUTE",
  "influx_maintenance_definer|schema|audit|USAGE",
  "influx_maintenance_definer|schema|identity|USAGE",
  "influx_maintenance_definer|schema|leads|USAGE",
  "influx_maintenance_definer|schema|ops|USAGE",
  "influx_maintenance_definer|table|leads.brevo_inbound_events|DELETE",
  // 0125 (C5.b, J7 commit 7 review): the hourly GoTrue pass realigns the address of GoTrue users on
  // the accounts that changed address (address and state of the account, confirmation instants of
  // the requests; never their addresses nor their digests).
  "influx_maintenance_definer|column|identity.accounts.email|SELECT",
  "influx_maintenance_definer|column|identity.accounts.id|SELECT",
  "influx_maintenance_definer|column|identity.accounts.status|SELECT",
  "influx_maintenance_definer|column|identity.email_change_requests.account_id|SELECT",
  "influx_maintenance_definer|column|identity.email_change_requests.new_confirmed_at|SELECT",
  "influx_maintenance_definer|column|identity.email_change_requests.old_confirmed_at|SELECT",
  "influx_maintenance_definer|function|ops.gotrue_realignment_candidates(uuid,smallint,uuid)|EXECUTE",
  "influx_worker|function|ops.gotrue_realignment_candidates(uuid,smallint,uuid)|EXECUTE",
  "influx_worker|function|ops.claim_periodic_run(ops.periodic_task,text)|EXECUTE",
  "influx_worker|function|ops.filter_auth_orphans(uuid,smallint,uuid[])|EXECUTE",
  "influx_worker|function|ops.finish_periodic_run(uuid,smallint,ops.periodic_run_outcome,jsonb)|EXECUTE",
  "influx_worker|function|ops.purge_brevo_inbound_events(uuid,smallint,integer)|EXECUTE",
  "influx_worker|function|ops.record_retention_purge(uuid,smallint,text,integer)|EXECUTE",
  "influx_worker|schema|ops|USAGE",
  // 0118 (J7 decisions 4 and 5): the re-authentication marker (influx_auth, E-2), the address
  // change requests (members through the identity functions; own rows without the digests;
  // agent and admin in aal2, never the digests).
  "influx_auth|function|identity.mark_member_reauthenticated(uuid,identity.reauth_purpose)|EXECUTE",
  "influx_identity_definer|function|identity.mark_member_reauthenticated(uuid,identity.reauth_purpose)|EXECUTE",
  "influx_identity_definer|function|identity.consume_member_reauthentication(uuid,identity.reauth_purpose)|EXECUTE",
  "influx_identity_definer|column|identity.sessions.created_at|SELECT",
  "influx_identity_definer|column|identity.sessions.reauth_purpose|SELECT,UPDATE",
  "influx_identity_definer|column|identity.sessions.reauthenticated_at|SELECT,UPDATE",
  "influx_identity_definer|column|identity.email_change_requests.account_id|INSERT,SELECT",
  "influx_identity_definer|column|identity.email_change_requests.cancel_reason|UPDATE",
  "influx_identity_definer|column|identity.email_change_requests.cancelled_at|SELECT,UPDATE",
  "influx_identity_definer|column|identity.email_change_requests.completed_at|SELECT,UPDATE",
  "influx_identity_definer|column|identity.email_change_requests.expires_at|SELECT",
  "influx_identity_definer|column|identity.email_change_requests.id|INSERT,SELECT",
  "influx_identity_definer|column|identity.email_change_requests.new_attempts|SELECT,UPDATE",
  "influx_identity_definer|column|identity.email_change_requests.new_code_hash|INSERT,SELECT,UPDATE",
  "influx_identity_definer|column|identity.email_change_requests.new_confirmed_at|SELECT,UPDATE",
  "influx_identity_definer|column|identity.email_change_requests.new_email|INSERT,SELECT",
  "influx_identity_definer|column|identity.email_change_requests.old_attempts|SELECT,UPDATE",
  "influx_identity_definer|column|identity.email_change_requests.old_code_hash|INSERT,SELECT,UPDATE",
  "influx_identity_definer|column|identity.email_change_requests.old_confirmed_at|SELECT,UPDATE",
  "influx_identity_definer|column|identity.email_change_requests.old_email|INSERT,SELECT",
  "influx_identity_definer|function|identity.request_email_change(uuid,uuid,text,bytea,bytea)|EXECUTE",
  "influx_identity_definer|function|identity.confirm_email_change(uuid,identity.email_change_side,bytea)|EXECUTE",
  "influx_identity_definer|function|identity.complete_email_change(uuid,uuid)|EXECUTE",
  "influx_identity_definer|function|identity.cancel_email_change(uuid)|EXECUTE",
  "influx_advertiser|function|identity.request_email_change(uuid,uuid,text,bytea,bytea)|EXECUTE",
  "influx_advertiser|function|identity.confirm_email_change(uuid,identity.email_change_side,bytea)|EXECUTE",
  "influx_advertiser|function|identity.complete_email_change(uuid,uuid)|EXECUTE",
  "influx_advertiser|function|identity.cancel_email_change(uuid)|EXECUTE",
  "influx_creator|function|identity.request_email_change(uuid,uuid,text,bytea,bytea)|EXECUTE",
  "influx_creator|function|identity.confirm_email_change(uuid,identity.email_change_side,bytea)|EXECUTE",
  "influx_creator|function|identity.complete_email_change(uuid,uuid)|EXECUTE",
  "influx_creator|function|identity.cancel_email_change(uuid)|EXECUTE",
  // 0123 (J7 commit 7): the request closed when GoTrue refuses the new address as taken.
  "influx_identity_definer|function|identity.refuse_email_change_address(uuid)|EXECUTE",
  "influx_advertiser|function|identity.refuse_email_change_address(uuid)|EXECUTE",
  "influx_creator|function|identity.refuse_email_change_address(uuid)|EXECUTE",
  // 0124 (J7 commit 7, architecte point 2): the request whose codes did not leave (not_sent).
  "influx_identity_definer|function|identity.close_unsent_email_change(uuid)|EXECUTE",
  "influx_advertiser|function|identity.close_unsent_email_change(uuid)|EXECUTE",
  "influx_creator|function|identity.close_unsent_email_change(uuid)|EXECUTE",
  "influx_advertiser|column|identity.email_change_requests.account_id|SELECT",
  "influx_advertiser|column|identity.email_change_requests.cancel_reason|SELECT",
  "influx_advertiser|column|identity.email_change_requests.cancelled_at|SELECT",
  "influx_advertiser|column|identity.email_change_requests.completed_at|SELECT",
  "influx_advertiser|column|identity.email_change_requests.created_at|SELECT",
  "influx_advertiser|column|identity.email_change_requests.expires_at|SELECT",
  "influx_advertiser|column|identity.email_change_requests.id|SELECT",
  "influx_advertiser|column|identity.email_change_requests.new_attempts|SELECT",
  "influx_advertiser|column|identity.email_change_requests.new_confirmed_at|SELECT",
  "influx_advertiser|column|identity.email_change_requests.new_email|SELECT",
  "influx_advertiser|column|identity.email_change_requests.old_attempts|SELECT",
  "influx_advertiser|column|identity.email_change_requests.old_confirmed_at|SELECT",
  "influx_creator|column|identity.email_change_requests.account_id|SELECT",
  "influx_creator|column|identity.email_change_requests.cancel_reason|SELECT",
  "influx_creator|column|identity.email_change_requests.cancelled_at|SELECT",
  "influx_creator|column|identity.email_change_requests.completed_at|SELECT",
  "influx_creator|column|identity.email_change_requests.created_at|SELECT",
  "influx_creator|column|identity.email_change_requests.expires_at|SELECT",
  "influx_creator|column|identity.email_change_requests.id|SELECT",
  "influx_creator|column|identity.email_change_requests.new_attempts|SELECT",
  "influx_creator|column|identity.email_change_requests.new_confirmed_at|SELECT",
  "influx_creator|column|identity.email_change_requests.new_email|SELECT",
  "influx_creator|column|identity.email_change_requests.old_attempts|SELECT",
  "influx_creator|column|identity.email_change_requests.old_confirmed_at|SELECT",
  "influx_agent|column|identity.email_change_requests.account_id|SELECT",
  "influx_agent|column|identity.email_change_requests.cancel_reason|SELECT",
  "influx_agent|column|identity.email_change_requests.cancelled_at|SELECT",
  "influx_agent|column|identity.email_change_requests.completed_at|SELECT",
  "influx_agent|column|identity.email_change_requests.created_at|SELECT",
  "influx_agent|column|identity.email_change_requests.expires_at|SELECT",
  "influx_agent|column|identity.email_change_requests.id|SELECT",
  "influx_agent|column|identity.email_change_requests.new_attempts|SELECT",
  "influx_agent|column|identity.email_change_requests.new_confirmed_at|SELECT",
  "influx_agent|column|identity.email_change_requests.new_email|SELECT",
  "influx_agent|column|identity.email_change_requests.old_attempts|SELECT",
  "influx_agent|column|identity.email_change_requests.old_confirmed_at|SELECT",
  "influx_agent|column|identity.email_change_requests.old_email|SELECT",
  "influx_agent|column|identity.email_change_requests.updated_at|SELECT",
  "influx_admin|column|identity.email_change_requests.account_id|SELECT",
  "influx_admin|column|identity.email_change_requests.cancel_reason|SELECT",
  "influx_admin|column|identity.email_change_requests.cancelled_at|SELECT",
  "influx_admin|column|identity.email_change_requests.completed_at|SELECT",
  "influx_admin|column|identity.email_change_requests.created_at|SELECT",
  "influx_admin|column|identity.email_change_requests.expires_at|SELECT",
  "influx_admin|column|identity.email_change_requests.id|SELECT",
  "influx_admin|column|identity.email_change_requests.new_attempts|SELECT",
  "influx_admin|column|identity.email_change_requests.new_confirmed_at|SELECT",
  "influx_admin|column|identity.email_change_requests.new_email|SELECT",
  "influx_admin|column|identity.email_change_requests.old_attempts|SELECT",
  "influx_admin|column|identity.email_change_requests.old_confirmed_at|SELECT",
  "influx_admin|column|identity.email_change_requests.old_email|SELECT",
  "influx_admin|column|identity.email_change_requests.updated_at|SELECT",
  // 0119 (J7, EC-10, RG73): the members' consent through identity.set_marketing_consent() only
  // (their direct INSERT on identity.consent_events is revoked); the owner reads the consent in force.
  "influx_advertiser|function|identity.set_marketing_consent(identity.consent_purpose,boolean,jsonb)|EXECUTE",
  "influx_creator|function|identity.set_marketing_consent(identity.consent_purpose,boolean,jsonb)|EXECUTE",
  "influx_identity_definer|function|identity.set_marketing_consent(identity.consent_purpose,boolean,jsonb)|EXECUTE",
  "influx_identity_definer|column|identity.consent_events.occurred_at|SELECT",
  // 0122 (J7 commit 6, RG15, RG28, RG73): the members' country, language and company name through
  // identity.update_own_account() only (their direct UPDATE of preferred_language is revoked; the
  // owner reads and writes those columns, the latter of its own account under RLS); the terms of
  // service to accept read by identity.own_terms_to_accept() (SECURITY INVOKER).
  "influx_advertiser|function|identity.update_own_account(text,text,identity.declared_status,text)|EXECUTE",
  "influx_creator|function|identity.update_own_account(text,text,identity.declared_status,text)|EXECUTE",
  "influx_identity_definer|function|identity.update_own_account(text,text,identity.declared_status,text)|EXECUTE",
  "influx_advertiser|function|identity.own_terms_to_accept()|EXECUTE",
  "influx_creator|function|identity.own_terms_to_accept()|EXECUTE",
  // 0120 (J7 decision 6, EC-14, RG65): data subject requests deposited by the members (own rows),
  // rescue reports written by influx_auth (E-1); both read by agent and admin in aal2.
  "influx_advertiser|schema|backoffice|USAGE",
  "influx_creator|schema|backoffice|USAGE",
  "influx_auth|schema|backoffice|USAGE",
  "influx_identity_definer|schema|backoffice|USAGE",
  "influx_advertiser|function|backoffice.submit_data_subject_request(uuid,backoffice.data_request_type)|EXECUTE",
  "influx_creator|function|backoffice.submit_data_subject_request(uuid,backoffice.data_request_type)|EXECUTE",
  "influx_identity_definer|function|backoffice.submit_data_subject_request(uuid,backoffice.data_request_type)|EXECUTE",
  "influx_auth|function|backoffice.record_code_delivery_report(text,text,text,text)|EXECUTE",
  "influx_identity_definer|function|backoffice.record_code_delivery_report(text,text,text,text)|EXECUTE",
  "influx_identity_definer|column|backoffice.data_subject_requests.id|SELECT",
  "influx_identity_definer|column|backoffice.data_subject_requests.request_type|INSERT,SELECT",
  "influx_identity_definer|column|backoffice.data_subject_requests.requester_account_id|INSERT,SELECT",
  "influx_identity_definer|column|backoffice.data_subject_requests.status|SELECT,UPDATE",
  "influx_identity_definer|column|backoffice.code_delivery_reports.contact_email|INSERT",
  "influx_identity_definer|column|backoffice.code_delivery_reports.id|SELECT",
  "influx_identity_definer|column|backoffice.code_delivery_reports.locale|INSERT",
  "influx_identity_definer|column|backoffice.code_delivery_reports.login_email|INSERT",
  "influx_identity_definer|column|backoffice.code_delivery_reports.message|INSERT",
  "influx_advertiser|column|backoffice.data_subject_requests.channel|SELECT",
  "influx_advertiser|column|backoffice.data_subject_requests.completed_at|SELECT",
  "influx_advertiser|column|backoffice.data_subject_requests.due_at|SELECT",
  "influx_advertiser|column|backoffice.data_subject_requests.id|SELECT",
  "influx_advertiser|column|backoffice.data_subject_requests.outcome_code|SELECT",
  "influx_advertiser|column|backoffice.data_subject_requests.received_at|SELECT",
  "influx_advertiser|column|backoffice.data_subject_requests.requester_account_id|SELECT",
  "influx_advertiser|column|backoffice.data_subject_requests.request_type|SELECT",
  "influx_advertiser|column|backoffice.data_subject_requests.status|SELECT",
  "influx_creator|column|backoffice.data_subject_requests.channel|SELECT",
  "influx_creator|column|backoffice.data_subject_requests.completed_at|SELECT",
  "influx_creator|column|backoffice.data_subject_requests.due_at|SELECT",
  "influx_creator|column|backoffice.data_subject_requests.id|SELECT",
  "influx_creator|column|backoffice.data_subject_requests.outcome_code|SELECT",
  "influx_creator|column|backoffice.data_subject_requests.received_at|SELECT",
  "influx_creator|column|backoffice.data_subject_requests.requester_account_id|SELECT",
  "influx_creator|column|backoffice.data_subject_requests.request_type|SELECT",
  "influx_creator|column|backoffice.data_subject_requests.status|SELECT",
  "influx_agent|table|backoffice.code_delivery_reports|SELECT",
  "influx_agent|table|backoffice.data_subject_requests|SELECT",
  "influx_admin|table|backoffice.code_delivery_reports|SELECT",
  "influx_admin|table|backoffice.data_subject_requests|SELECT",
  // 0121 (J7 commit 4): the Brevo connector's read of the old address of a COMPLETED request
  // (email.changed, RG58); never the digests nor the new address.
  "influx_leads_definer|column|identity.email_change_requests.account_id|SELECT",
  "influx_leads_definer|column|identity.email_change_requests.completed_at|SELECT",
  "influx_leads_definer|column|identity.email_change_requests.id|SELECT",
  "influx_leads_definer|column|identity.email_change_requests.old_email|SELECT",
  // 0126 (J7 commit 8): the "new browser" signal (05 RG141, RG142), influx_auth only, and the
  // worker's read of the session named by an auth.new_device line (member sessions only; never the
  // token digest, the marker nor the country).
  "influx_auth|function|identity.signal_new_browser(uuid)|EXECUTE",
  "influx_identity_definer|function|identity.signal_new_browser(uuid)|EXECUTE",
  "influx_identity_definer|column|identity.sessions.user_agent_summary|SELECT",
  "influx_leads_definer|column|identity.sessions.account_id|SELECT",
  "influx_leads_definer|column|identity.sessions.created_at|SELECT",
  "influx_leads_definer|column|identity.sessions.id|SELECT",
  "influx_leads_definer|column|identity.sessions.surface|SELECT",
  "influx_leads_definer|column|identity.sessions.user_agent_summary|SELECT",
  // 0128 (J7 commit 8bis): the worker's read of the request named by a privacy.request_received
  // line (16 RG160; never the channel nor the closing) and of the account's time zone.
  "influx_leads_definer|schema|backoffice|USAGE",
  "influx_leads_definer|column|backoffice.data_subject_requests.due_at|SELECT",
  "influx_leads_definer|column|backoffice.data_subject_requests.id|SELECT",
  "influx_leads_definer|column|backoffice.data_subject_requests.received_at|SELECT",
  "influx_leads_definer|column|backoffice.data_subject_requests.request_type|SELECT",
  "influx_leads_definer|column|backoffice.data_subject_requests.requester_account_id|SELECT",
  "influx_leads_definer|column|backoffice.data_subject_requests.status|SELECT",
  "influx_leads_definer|column|identity.accounts.timezone|SELECT",
  // 0135 (J8 commit 7): whether the account came through a member invitation (SIGNUP_SOURCE,
  // 05 RG122); never the invitation itself.
  "influx_leads_definer|column|identity.accounts.signup_invitation_id|SELECT",
  // 0129 (J8 commit 2): the catalogue of the queues and their delays, read by agent and admin in
  // aal2; nobody writes them but the migrations.
  "influx_agent|table|backoffice.queues|SELECT",
  "influx_admin|table|backoffice.queues|SELECT",
  "influx_agent|table|backoffice.sla_policies|SELECT",
  "influx_admin|table|backoffice.sla_policies|SELECT",
  // 0206 (L2C commit 04): the operating settings, read by agent and admin in aal2, written by the
  // migrations only; backoffice.business_deadline() is executed by nobody yet (0207 grants it).
  "influx_agent|table|backoffice.operational_settings|SELECT",
  "influx_admin|table|backoffice.operational_settings|SELECT",
  // 0130 (J8 commit 2): the catalogue of alerts (agent and admin), the dual control requests
  // (admin), the three 2V functions and grant_role() rewritten (influx_admin only); their owner
  // reads and writes the requests column by column, reads the delay of dual_control_pending, the
  // second-factor freshness of a session (R) and the break-glass flag (PD7), and owns the four
  // SECURITY INVOKER helpers.
  "influx_agent|table|backoffice.alert_definitions|SELECT",
  "influx_admin|table|backoffice.alert_definitions|SELECT",
  "influx_admin|table|backoffice.dual_control_requests|SELECT",
  "influx_admin|function|backoffice.request_dual_control(text,jsonb,text,text)|EXECUTE",
  "influx_admin|function|backoffice.confirm_dual_control(uuid,uuid,text)|EXECUTE",
  "influx_admin|function|backoffice.cancel_dual_control(uuid)|EXECUTE",
  "influx_identity_definer|function|backoffice.request_dual_control(text,jsonb,text,text)|EXECUTE",
  "influx_identity_definer|function|backoffice.confirm_dual_control(uuid,uuid,text)|EXECUTE",
  "influx_identity_definer|function|backoffice.cancel_dual_control(uuid)|EXECUTE",
  "influx_identity_definer|function|backoffice.consume_dual_control(uuid,text,jsonb,text)|EXECUTE",
  "influx_identity_definer|function|backoffice.has_peer_admin(uuid)|EXECUTE",
  "influx_identity_definer|function|identity.require_active_admin()|EXECUTE",
  "influx_identity_definer|function|identity.assert_fresh_second_factor(uuid)|EXECUTE",
  "influx_identity_definer|column|backoffice.dual_control_requests.action_code|INSERT,SELECT",
  "influx_identity_definer|column|backoffice.dual_control_requests.cancelled_by_account_id|SELECT,UPDATE",
  "influx_identity_definer|column|backoffice.dual_control_requests.confirmed_by_account_id|SELECT,UPDATE",
  "influx_identity_definer|column|backoffice.dual_control_requests.consumed_at|SELECT,UPDATE",
  "influx_identity_definer|column|backoffice.dual_control_requests.degraded_justification|UPDATE",
  "influx_identity_definer|column|backoffice.dual_control_requests.expires_at|SELECT",
  "influx_identity_definer|column|backoffice.dual_control_requests.id|SELECT",
  "influx_identity_definer|column|backoffice.dual_control_requests.payload|INSERT,SELECT",
  "influx_identity_definer|column|backoffice.dual_control_requests.reason_code|INSERT,SELECT",
  "influx_identity_definer|column|backoffice.dual_control_requests.reason_note|INSERT",
  "influx_identity_definer|column|backoffice.dual_control_requests.requested_at|SELECT",
  "influx_identity_definer|column|backoffice.dual_control_requests.requested_by_account_id|INSERT,SELECT",
  "influx_identity_definer|column|backoffice.dual_control_requests.state|SELECT,UPDATE",
  "influx_identity_definer|column|backoffice.sla_policies.business_hours|SELECT",
  "influx_identity_definer|column|backoffice.sla_policies.is_active|SELECT",
  "influx_identity_definer|column|backoffice.sla_policies.queue_code|SELECT",
  "influx_identity_definer|column|backoffice.sla_policies.target_decision_minutes|SELECT",
  "influx_identity_definer|column|identity.agent_profiles.is_break_glass|SELECT",
  "influx_identity_definer|column|identity.sessions.mfa_method|SELECT",
  "influx_identity_definer|column|identity.sessions.mfa_verified_at|SELECT",
  // 0131 and 0132 (J8 commit 3): the two invitations (EC-J8-2), their functions (internal:
  // influx_admin and influx_auth; member: agent and admin, redemption by influx_auth), the
  // corrections RG108, the member role change (2V + R), correct_email() with R, the replay
  // (influx_leads_definer, agent and admin) and the history read EC-31 (influx_identity_definer
  // reads the register column by column). Each line checked against its migration.
  "influx_admin|column|backoffice.member_invitations.account_id|SELECT",
  "influx_admin|column|backoffice.member_invitations.created_at|SELECT",
  "influx_admin|column|backoffice.member_invitations.created_by_account_id|SELECT",
  "influx_admin|column|backoffice.member_invitations.email|SELECT",
  "influx_admin|column|backoffice.member_invitations.expires_at|SELECT",
  "influx_admin|column|backoffice.member_invitations.id|SELECT",
  "influx_admin|column|backoffice.member_invitations.preferred_language|SELECT",
  "influx_admin|column|backoffice.member_invitations.proposed_role|SELECT",
  "influx_admin|column|backoffice.member_invitations.redeemed_at|SELECT",
  "influx_admin|column|backoffice.member_invitations.revoke_reason_code|SELECT",
  "influx_admin|column|backoffice.member_invitations.revoked_at|SELECT",
  "influx_admin|column|backoffice.member_invitations.revoked_by_account_id|SELECT",
  "influx_admin|column|backoffice.member_invitations.updated_at|SELECT",
  "influx_admin|column|identity.internal_invitations.accepted_at|SELECT",
  "influx_admin|column|identity.internal_invitations.account_id|SELECT",
  "influx_admin|column|identity.internal_invitations.confirmed_at|SELECT",
  "influx_admin|column|identity.internal_invitations.created_at|SELECT",
  "influx_admin|column|identity.internal_invitations.created_by_account_id|SELECT",
  "influx_admin|column|identity.internal_invitations.dual_control_request_id|SELECT",
  "influx_admin|column|identity.internal_invitations.email|SELECT",
  "influx_admin|column|identity.internal_invitations.expires_at|SELECT",
  "influx_admin|column|identity.internal_invitations.id|SELECT",
  "influx_admin|column|identity.internal_invitations.proposed_role|SELECT",
  "influx_admin|column|identity.internal_invitations.reason_code|SELECT",
  "influx_admin|column|identity.internal_invitations.requires_dual_control|SELECT",
  "influx_admin|column|identity.internal_invitations.revoke_reason_code|SELECT",
  "influx_admin|column|identity.internal_invitations.revoked_at|SELECT",
  "influx_admin|column|identity.internal_invitations.revoked_by_account_id|SELECT",
  "influx_admin|column|identity.internal_invitations.updated_at|SELECT",
  "influx_admin|function|backoffice.create_member_invitation(text,identity.account_role,text,bytea)|EXECUTE",
  "influx_admin|function|backoffice.read_subject_history(text,uuid,integer,bigint)|EXECUTE",
  "influx_admin|function|backoffice.reserve_account_search(integer)|EXECUTE",
  "influx_admin|function|backoffice.revoke_member_invitation(uuid,text)|EXECUTE",
  "influx_admin|function|identity.approve_admin_invitation(uuid,uuid,uuid,text)|EXECUTE",
  "influx_admin|function|identity.change_member_role(uuid,uuid,uuid,identity.account_role,text,text)|EXECUTE",
  "influx_admin|function|identity.correct_member_account(uuid,text,identity.declared_status,text,text,text)|EXECUTE",
  "influx_admin|function|identity.create_internal_invitation(uuid,text,identity.account_role,bytea,text)|EXECUTE",
  "influx_admin|function|identity.revoke_internal_invitation(uuid,text)|EXECUTE",
  "influx_admin|function|leads.replay_outbox_lines(bigint[],text)|EXECUTE",
  "influx_agent|column|backoffice.member_invitations.account_id|SELECT",
  "influx_agent|column|backoffice.member_invitations.created_at|SELECT",
  "influx_agent|column|backoffice.member_invitations.created_by_account_id|SELECT",
  "influx_agent|column|backoffice.member_invitations.email|SELECT",
  "influx_agent|column|backoffice.member_invitations.expires_at|SELECT",
  "influx_agent|column|backoffice.member_invitations.id|SELECT",
  "influx_agent|column|backoffice.member_invitations.preferred_language|SELECT",
  "influx_agent|column|backoffice.member_invitations.proposed_role|SELECT",
  "influx_agent|column|backoffice.member_invitations.redeemed_at|SELECT",
  "influx_agent|column|backoffice.member_invitations.revoke_reason_code|SELECT",
  "influx_agent|column|backoffice.member_invitations.revoked_at|SELECT",
  "influx_agent|column|backoffice.member_invitations.revoked_by_account_id|SELECT",
  "influx_agent|column|backoffice.member_invitations.updated_at|SELECT",
  "influx_agent|function|backoffice.create_member_invitation(text,identity.account_role,text,bytea)|EXECUTE",
  "influx_agent|function|backoffice.read_subject_history(text,uuid,integer,bigint)|EXECUTE",
  "influx_agent|function|backoffice.reserve_account_search(integer)|EXECUTE",
  "influx_agent|function|backoffice.revoke_member_invitation(uuid,text)|EXECUTE",
  "influx_agent|function|identity.correct_member_account(uuid,text,identity.declared_status,text,text,text)|EXECUTE",
  "influx_agent|function|leads.replay_outbox_lines(bigint[],text)|EXECUTE",
  "influx_auth|function|backoffice.redeem_member_invitation(uuid,bytea)|EXECUTE",
  "influx_auth|function|identity.accept_internal_invitation(bytea,uuid,text,text,text,text)|EXECUTE",
  "influx_auth|function|identity.internal_invitation_is_valid(bytea,text)|EXECUTE",
  "influx_identity_definer|column|audit.audit_events.actor_account_id|SELECT",
  "influx_identity_definer|column|audit.audit_events.actor_type|SELECT",
  "influx_identity_definer|column|audit.audit_events.event_type|SELECT",
  "influx_identity_definer|column|audit.audit_events.occurred_at|SELECT",
  "influx_identity_definer|column|audit.audit_events.payload|SELECT",
  "influx_identity_definer|column|audit.audit_events.seq|SELECT",
  "influx_identity_definer|column|audit.audit_events.subject_id|SELECT",
  "influx_identity_definer|column|audit.audit_events.subject_type|SELECT",
  "influx_identity_definer|column|backoffice.member_invitations.account_id|UPDATE",
  "influx_identity_definer|column|backoffice.member_invitations.code_hash|INSERT,SELECT",
  "influx_identity_definer|column|backoffice.member_invitations.created_by_account_id|INSERT,SELECT",
  "influx_identity_definer|column|backoffice.member_invitations.email|INSERT,SELECT",
  "influx_identity_definer|column|backoffice.member_invitations.expires_at|SELECT",
  "influx_identity_definer|column|backoffice.member_invitations.id|SELECT",
  "influx_identity_definer|column|backoffice.member_invitations.preferred_language|INSERT",
  "influx_identity_definer|column|backoffice.member_invitations.proposed_role|INSERT",
  "influx_identity_definer|column|backoffice.member_invitations.redeemed_at|SELECT,UPDATE",
  "influx_identity_definer|column|backoffice.member_invitations.revoke_reason_code|UPDATE",
  "influx_identity_definer|column|backoffice.member_invitations.revoked_at|SELECT,UPDATE",
  "influx_identity_definer|column|backoffice.member_invitations.revoked_by_account_id|UPDATE",
  "influx_identity_definer|column|backoffice.ownership_assignments.account_id|INSERT",
  "influx_identity_definer|column|backoffice.ownership_assignments.agent_account_id|INSERT",
  "influx_identity_definer|column|backoffice.ownership_assignments.reason_code|INSERT",
  "influx_identity_definer|column|identity.accounts.created_at|SELECT",
  "influx_identity_definer|column|identity.accounts.display_name|INSERT",
  "influx_identity_definer|column|identity.accounts.owner_agent_id|SELECT,UPDATE",
  "influx_identity_definer|column|identity.accounts.signup_invitation_id|SELECT,UPDATE",
  "influx_identity_definer|column|identity.agent_profiles.first_name|INSERT,SELECT",
  "influx_identity_definer|column|identity.agent_profiles.invited_at|INSERT",
  "influx_identity_definer|column|identity.agent_profiles.invited_by_account_id|INSERT",
  "influx_identity_definer|column|identity.internal_invitations.accepted_at|SELECT,UPDATE",
  "influx_identity_definer|column|identity.internal_invitations.account_id|UPDATE",
  "influx_identity_definer|column|identity.internal_invitations.confirmed_at|SELECT,UPDATE",
  "influx_identity_definer|column|identity.internal_invitations.created_by_account_id|INSERT,SELECT",
  "influx_identity_definer|column|identity.internal_invitations.dual_control_request_id|SELECT,UPDATE",
  "influx_identity_definer|column|identity.internal_invitations.email|INSERT,SELECT",
  "influx_identity_definer|column|identity.internal_invitations.expires_at|SELECT",
  "influx_identity_definer|column|identity.internal_invitations.id|SELECT",
  "influx_identity_definer|column|identity.internal_invitations.proposed_role|INSERT,SELECT",
  "influx_identity_definer|column|identity.internal_invitations.reason_code|INSERT",
  "influx_identity_definer|column|identity.internal_invitations.requires_dual_control|SELECT",
  "influx_identity_definer|column|identity.internal_invitations.revoke_reason_code|UPDATE",
  "influx_identity_definer|column|identity.internal_invitations.revoked_at|SELECT,UPDATE",
  "influx_identity_definer|column|identity.internal_invitations.revoked_by_account_id|UPDATE",
  "influx_identity_definer|column|identity.internal_invitations.token_hash|INSERT,SELECT",
  "influx_identity_definer|column|identity.mfa_enrollment_tokens.created_by_account_id|INSERT",
  "influx_identity_definer|function|backoffice.canonical_dual_control_payload(text,jsonb,uuid)|EXECUTE",
  "influx_identity_definer|function|backoffice.create_member_invitation(text,identity.account_role,text,bytea)|EXECUTE",
  "influx_identity_definer|function|backoffice.read_subject_history(text,uuid,integer,bigint)|EXECUTE",
  "influx_identity_definer|function|backoffice.reserve_account_search(integer)|EXECUTE",
  "influx_identity_definer|function|backoffice.redeem_member_invitation(uuid,bytea)|EXECUTE",
  "influx_identity_definer|function|backoffice.revoke_member_invitation(uuid,text)|EXECUTE",
  "influx_identity_definer|function|identity.accept_internal_invitation(bytea,uuid,text,text,text,text)|EXECUTE",
  "influx_identity_definer|function|identity.approve_admin_invitation(uuid,uuid,uuid,text)|EXECUTE",
  "influx_identity_definer|function|identity.change_member_role(uuid,uuid,uuid,identity.account_role,text,text)|EXECUTE",
  "influx_identity_definer|function|identity.correct_member_account(uuid,text,identity.declared_status,text,text,text)|EXECUTE",
  "influx_identity_definer|function|identity.create_internal_invitation(uuid,text,identity.account_role,bytea,text)|EXECUTE",
  "influx_identity_definer|function|identity.internal_invitation_is_valid(bytea,text)|EXECUTE",
  "influx_identity_definer|function|identity.revoke_internal_invitation(uuid,text)|EXECUTE",
  "influx_identity_definer|table|identity.account_roles|DELETE",
  "influx_leads_definer|column|identity.agent_profiles.account_id|SELECT",
  "influx_leads_definer|column|identity.agent_profiles.is_active|SELECT",
  "influx_leads_definer|function|audit.append(text,text,uuid,jsonb)|EXECUTE",
  "influx_leads_definer|function|influx.current_aal()|EXECUTE",
  "influx_leads_definer|function|influx.current_account_id()|EXECUTE",
  "influx_leads_definer|function|influx.current_account_role()|EXECUTE",
  "influx_leads_definer|function|influx.has_aal2()|EXECUTE",
  "influx_leads_definer|function|leads.replay_outbox_lines(bigint[],text)|EXECUTE",
  "influx_leads_definer|schema|audit|USAGE",
  "influx_leads_definer|schema|influx|USAGE",
  // 0134 (J8 commit 6): the Apollo keys under 2V + R (RG81), the suppression lift (RG93), the
  // trace of a refused attempt (CA63), the last reconciliation (AL27); each line checked against
  // its migration.
  "influx_admin|function|backoffice.change_apollo_setting(uuid,uuid,text,jsonb,text)|EXECUTE",
  "influx_admin|function|backoffice.last_brevo_reconciliation()|EXECUTE",
  "influx_admin|function|backoffice.lift_brevo_suppression(uuid,uuid,text,text)|EXECUTE",
  "influx_admin|function|backoffice.read_apollo_settings()|EXECUTE",
  "influx_agent|function|backoffice.record_refused_action(text)|EXECUTE",
  // 0229 (L2F commit 03, EC-L2C-fix-2-2): an administrator journals his conflict of interest only
  "influx_admin|function|backoffice.record_refused_action(text)|EXECUTE",
  "influx_identity_definer|column|leads.contact_sync_states.account_id|SELECT",
  "influx_identity_definer|column|leads.contact_sync_states.destination|SELECT",
  "influx_identity_definer|column|leads.contact_sync_states.last_error_code|SELECT",
  "influx_identity_definer|column|leads.contact_sync_states.last_status|SELECT",
  "influx_identity_definer|column|leads.contact_sync_states.suppressed_reason|SELECT,UPDATE",
  "influx_identity_definer|column|leads.contact_sync_states.unsubscribed_at|SELECT",
  "influx_identity_definer|column|leads.sync_settings.updated_at|SELECT",
  "influx_identity_definer|column|leads.sync_settings.updated_by_account_id|SELECT,UPDATE",
  "influx_identity_definer|column|reference.countries.code|SELECT",
  "influx_identity_definer|function|backoffice.change_apollo_setting(uuid,uuid,text,jsonb,text)|EXECUTE",
  "influx_identity_definer|function|backoffice.lift_brevo_suppression(uuid,uuid,text,text)|EXECUTE",
  "influx_identity_definer|function|backoffice.read_apollo_settings()|EXECUTE",
  "influx_identity_definer|function|backoffice.record_refused_action(text)|EXECUTE",
  "influx_identity_definer|schema|reference|USAGE",
  "influx_maintenance_definer|function|backoffice.last_brevo_reconciliation()|EXECUTE",
  // 0148 (J9 commit 9): the "Santé technique" screen, read only, influx_admin only; the owner
  // reads the columns added above for these functions.
  "influx_admin|function|backoffice.ops_error_group(uuid)|EXECUTE",
  "influx_admin|function|backoffice.ops_error_groups(text,text,integer)|EXECUTE",
  "influx_admin|function|backoffice.ops_health_status()|EXECUTE",
  "influx_admin|function|backoffice.ops_processes()|EXECUTE",
  "influx_admin|function|backoffice.ops_traffic(text)|EXECUTE",
  "influx_maintenance_definer|function|backoffice.ops_error_group(uuid)|EXECUTE",
  "influx_maintenance_definer|function|backoffice.ops_error_groups(text,text,integer)|EXECUTE",
  "influx_maintenance_definer|function|backoffice.ops_health_status()|EXECUTE",
  "influx_maintenance_definer|function|backoffice.ops_processes()|EXECUTE",
  "influx_maintenance_definer|function|backoffice.ops_traffic(text)|EXECUTE",
  // 0136 and 0137 (J8 commit 8, E-5 minimal, 03 P7): influx_privacy executes its four functions and
  // writes its register line through audit.append_elevated() only, no table right; its owner
  // influx_privacy_definer reads what the export restitutes and writes the anonymisation of 04 §9.2,
  // column by column (EC-J8-36); influx_identity_definer approves (2V + R; the request in_progress)
  // and serves the member's own export (content of the session's account only, a download counted);
  // the leads owner reads the expiry of an announced export, the maintenance owner purges the
  // content; agent and admin read the two tables in aal2 (never the held address, the messageId, the
  // content nor the digest); the members execute their two functions. Each line checked against
  // its migration.
  "influx_admin|column|privacy.data_exports.account_id|SELECT",
  "influx_admin|column|privacy.data_exports.downloads_count|SELECT",
  "influx_admin|column|privacy.data_exports.expires_at|SELECT",
  "influx_admin|column|privacy.data_exports.id|SELECT",
  "influx_admin|column|privacy.data_exports.published_at|SELECT",
  "influx_admin|column|privacy.data_exports.purged_at|SELECT",
  "influx_admin|column|privacy.data_exports.request_id|SELECT",
  "influx_admin|column|privacy.request_executions.account_id|SELECT",
  "influx_admin|column|privacy.request_executions.approved_at|SELECT",
  "influx_admin|column|privacy.request_executions.approved_by_account_id|SELECT",
  "influx_admin|column|privacy.request_executions.auth_user_deleted_at|SELECT",
  "influx_admin|column|privacy.request_executions.completed_at|SELECT",
  "influx_admin|column|privacy.request_executions.executed_at|SELECT",
  "influx_admin|column|privacy.request_executions.request_id|SELECT",
  "influx_admin|column|privacy.request_executions.request_type|SELECT",
  "influx_admin|function|backoffice.approve_data_request_execution(uuid,uuid,uuid,backoffice.data_request_type,text)|EXECUTE",
  "influx_admin|schema|privacy|USAGE",
  "influx_advertiser|function|privacy.download_own_export(uuid,uuid)|EXECUTE",
  "influx_advertiser|function|privacy.read_own_export()|EXECUTE",
  "influx_advertiser|schema|privacy|USAGE",
  "influx_agent|column|privacy.data_exports.account_id|SELECT",
  "influx_agent|column|privacy.data_exports.downloads_count|SELECT",
  "influx_agent|column|privacy.data_exports.expires_at|SELECT",
  "influx_agent|column|privacy.data_exports.id|SELECT",
  "influx_agent|column|privacy.data_exports.published_at|SELECT",
  "influx_agent|column|privacy.data_exports.purged_at|SELECT",
  "influx_agent|column|privacy.data_exports.request_id|SELECT",
  "influx_agent|column|privacy.request_executions.account_id|SELECT",
  "influx_agent|column|privacy.request_executions.approved_at|SELECT",
  "influx_agent|column|privacy.request_executions.approved_by_account_id|SELECT",
  "influx_agent|column|privacy.request_executions.auth_user_deleted_at|SELECT",
  "influx_agent|column|privacy.request_executions.completed_at|SELECT",
  "influx_agent|column|privacy.request_executions.executed_at|SELECT",
  "influx_agent|column|privacy.request_executions.request_id|SELECT",
  "influx_agent|column|privacy.request_executions.request_type|SELECT",
  "influx_agent|schema|privacy|USAGE",
  "influx_creator|function|privacy.download_own_export(uuid,uuid)|EXECUTE",
  "influx_creator|function|privacy.read_own_export()|EXECUTE",
  "influx_creator|schema|privacy|USAGE",
  "influx_identity_definer|column|backoffice.data_subject_requests.channel|SELECT",
  "influx_identity_definer|column|privacy.data_exports.account_id|SELECT",
  "influx_identity_definer|column|privacy.data_exports.content|SELECT",
  "influx_identity_definer|column|privacy.data_exports.downloads_count|SELECT,UPDATE",
  "influx_identity_definer|column|privacy.data_exports.expires_at|SELECT",
  "influx_identity_definer|column|privacy.data_exports.id|SELECT",
  "influx_identity_definer|column|privacy.data_exports.published_at|SELECT",
  "influx_identity_definer|column|privacy.data_exports.purged_at|SELECT",
  "influx_identity_definer|column|privacy.data_exports.request_id|SELECT",
  "influx_identity_definer|column|privacy.data_exports.sha256|SELECT",
  "influx_identity_definer|column|privacy.data_exports.size_bytes|SELECT",
  "influx_identity_definer|column|privacy.request_executions.account_id|INSERT",
  "influx_identity_definer|column|privacy.request_executions.approved_by_account_id|INSERT",
  "influx_identity_definer|column|privacy.request_executions.dual_control_request_id|INSERT",
  "influx_identity_definer|column|privacy.request_executions.request_id|INSERT,SELECT",
  "influx_identity_definer|column|privacy.request_executions.request_type|INSERT",
  "influx_identity_definer|function|backoffice.approve_data_request_execution(uuid,uuid,uuid,backoffice.data_request_type,text)|EXECUTE",
  "influx_identity_definer|function|privacy.download_own_export(uuid,uuid)|EXECUTE",
  "influx_identity_definer|function|privacy.read_own_export()|EXECUTE",
  "influx_identity_definer|schema|privacy|USAGE",
  "influx_leads_definer|column|privacy.data_exports.account_id|SELECT",
  "influx_leads_definer|column|privacy.data_exports.expires_at|SELECT",
  "influx_leads_definer|column|privacy.data_exports.id|SELECT",
  "influx_leads_definer|schema|privacy|USAGE",
  "influx_maintenance_definer|column|privacy.data_exports.content|UPDATE",
  "influx_maintenance_definer|column|privacy.data_exports.downloads_count|SELECT",
  "influx_maintenance_definer|column|privacy.data_exports.expires_at|SELECT",
  "influx_maintenance_definer|column|privacy.data_exports.id|SELECT",
  "influx_maintenance_definer|column|privacy.data_exports.purged_at|SELECT",
  "influx_maintenance_definer|function|ops.purge_data_exports(uuid,smallint,integer)|EXECUTE",
  "influx_maintenance_definer|schema|privacy|USAGE",
  "influx_privacy_definer|column|audit.audit_events.actor_account_id|SELECT",
  "influx_privacy_definer|column|audit.audit_events.actor_type|SELECT",
  "influx_privacy_definer|column|audit.audit_events.event_type|SELECT",
  "influx_privacy_definer|column|audit.audit_events.occurred_at|SELECT",
  "influx_privacy_definer|column|audit.audit_events.seq|SELECT",
  "influx_privacy_definer|column|audit.audit_events.subject_id|SELECT",
  "influx_privacy_definer|column|audit.audit_events.subject_type|SELECT",
  "influx_privacy_definer|column|audit.event_types.code|SELECT",
  "influx_privacy_definer|column|audit.event_types.export_class|SELECT",
  "influx_privacy_definer|column|backoffice.code_delivery_reports.contact_email|SELECT,UPDATE",
  "influx_privacy_definer|column|backoffice.code_delivery_reports.id|SELECT",
  "influx_privacy_definer|column|backoffice.code_delivery_reports.login_email|SELECT,UPDATE",
  "influx_privacy_definer|column|backoffice.code_delivery_reports.message|SELECT,UPDATE",
  "influx_privacy_definer|column|backoffice.code_delivery_reports.received_at|SELECT",
  "influx_privacy_definer|column|backoffice.code_delivery_reports.status|SELECT",
  "influx_privacy_definer|column|backoffice.data_subject_requests.channel|SELECT",
  "influx_privacy_definer|column|backoffice.data_subject_requests.completed_at|SELECT",
  "influx_privacy_definer|column|backoffice.data_subject_requests.due_at|SELECT",
  "influx_privacy_definer|column|backoffice.data_subject_requests.id|SELECT",
  "influx_privacy_definer|column|backoffice.data_subject_requests.outcome_code|SELECT,UPDATE",
  "influx_privacy_definer|column|backoffice.data_subject_requests.received_at|SELECT",
  "influx_privacy_definer|column|backoffice.data_subject_requests.request_type|SELECT",
  "influx_privacy_definer|column|backoffice.data_subject_requests.requester_account_id|SELECT",
  "influx_privacy_definer|column|backoffice.data_subject_requests.status|SELECT,UPDATE",
  "influx_privacy_definer|column|backoffice.member_invitations.account_id|SELECT",
  "influx_privacy_definer|column|backoffice.member_invitations.email|SELECT,UPDATE",
  "influx_privacy_definer|column|backoffice.member_invitations.id|SELECT",
  "influx_privacy_definer|column|identity.account_roles.account_id|SELECT",
  "influx_privacy_definer|column|identity.account_roles.granted_at|SELECT",
  "influx_privacy_definer|column|identity.account_roles.role|SELECT",
  "influx_privacy_definer|column|identity.accounts.adult_attested_at|SELECT",
  "influx_privacy_definer|column|identity.accounts.anonymized_at|UPDATE",
  "influx_privacy_definer|column|identity.accounts.auth_user_id|SELECT",
  "influx_privacy_definer|column|identity.accounts.country_code|SELECT",
  "influx_privacy_definer|column|identity.accounts.created_at|SELECT",
  "influx_privacy_definer|column|identity.accounts.declared_status|SELECT",
  "influx_privacy_definer|column|identity.accounts.deleted_at|UPDATE",
  "influx_privacy_definer|column|identity.accounts.display_name|SELECT,UPDATE",
  "influx_privacy_definer|column|identity.accounts.email_status|SELECT",
  "influx_privacy_definer|column|identity.accounts.email_undeliverable_at|SELECT",
  "influx_privacy_definer|column|identity.accounts.email_verified_at|SELECT",
  "influx_privacy_definer|column|identity.accounts.email|SELECT,UPDATE",
  "influx_privacy_definer|column|identity.accounts.id|SELECT",
  "influx_privacy_definer|column|identity.accounts.is_adult_attested|SELECT",
  "influx_privacy_definer|column|identity.accounts.last_seen_at|SELECT",
  "influx_privacy_definer|column|identity.accounts.owner_agent_id|SELECT",
  "influx_privacy_definer|column|identity.accounts.preferred_language|SELECT",
  "influx_privacy_definer|column|identity.accounts.signup_heard_from|SELECT",
  "influx_privacy_definer|column|identity.accounts.signup_invitation_id|SELECT",
  "influx_privacy_definer|column|identity.accounts.signup_referrer_domain|SELECT",
  "influx_privacy_definer|column|identity.accounts.signup_utm_campaign|SELECT",
  "influx_privacy_definer|column|identity.accounts.signup_utm_medium|SELECT",
  "influx_privacy_definer|column|identity.accounts.signup_utm_source|SELECT",
  "influx_privacy_definer|column|identity.accounts.status|SELECT,UPDATE",
  "influx_privacy_definer|column|identity.accounts.timezone|SELECT",
  "influx_privacy_definer|column|identity.agent_profiles.account_id|SELECT",
  "influx_privacy_definer|column|identity.agent_profiles.first_name|SELECT",
  "influx_privacy_definer|column|identity.consent_events.account_id|SELECT",
  "influx_privacy_definer|column|identity.consent_events.evidence|SELECT",
  "influx_privacy_definer|column|identity.consent_events.granted|SELECT",
  "influx_privacy_definer|column|identity.consent_events.id|SELECT",
  "influx_privacy_definer|column|identity.consent_events.occurred_at|SELECT",
  "influx_privacy_definer|column|identity.consent_events.purpose|SELECT",
  "influx_privacy_definer|column|identity.consent_events.source|SELECT",
  "influx_privacy_definer|column|identity.email_change_requests.account_id|SELECT",
  "influx_privacy_definer|column|identity.email_change_requests.cancel_reason|SELECT,UPDATE",
  "influx_privacy_definer|column|identity.email_change_requests.cancelled_at|SELECT,UPDATE",
  "influx_privacy_definer|column|identity.email_change_requests.completed_at|SELECT",
  "influx_privacy_definer|column|identity.email_change_requests.created_at|SELECT",
  "influx_privacy_definer|column|identity.email_change_requests.id|SELECT",
  "influx_privacy_definer|column|identity.email_change_requests.new_code_hash|UPDATE",
  "influx_privacy_definer|column|identity.email_change_requests.new_email|SELECT,UPDATE",
  "influx_privacy_definer|column|identity.email_change_requests.old_code_hash|UPDATE",
  "influx_privacy_definer|column|identity.email_change_requests.old_email|SELECT,UPDATE",
  "influx_privacy_definer|column|identity.email_delivery_incidents.account_id|SELECT",
  "influx_privacy_definer|column|identity.email_delivery_incidents.channel|SELECT",
  "influx_privacy_definer|column|identity.email_delivery_incidents.email_address|SELECT,UPDATE",
  "influx_privacy_definer|column|identity.email_delivery_incidents.id|SELECT",
  "influx_privacy_definer|column|identity.email_delivery_incidents.incident_type|SELECT",
  "influx_privacy_definer|column|identity.email_delivery_incidents.occurred_at|SELECT",
  "influx_privacy_definer|column|identity.email_delivery_incidents.payload|SELECT,UPDATE",
  "influx_privacy_definer|column|identity.sessions.account_id|SELECT",
  "influx_privacy_definer|column|identity.sessions.country_code|SELECT",
  "influx_privacy_definer|column|identity.sessions.created_at|SELECT",
  "influx_privacy_definer|column|identity.sessions.id|SELECT",
  "influx_privacy_definer|column|identity.sessions.last_activity_at|SELECT",
  "influx_privacy_definer|column|identity.sessions.revocation_reason|SELECT",
  "influx_privacy_definer|column|identity.sessions.revoked_at|SELECT",
  "influx_privacy_definer|column|identity.sessions.surface|SELECT",
  "influx_privacy_definer|column|identity.sessions.user_agent_summary|SELECT",
  "influx_privacy_definer|column|identity.terms_acceptances.accepted_at|SELECT",
  "influx_privacy_definer|column|identity.terms_acceptances.account_id|SELECT",
  "influx_privacy_definer|column|identity.terms_acceptances.channel|SELECT",
  "influx_privacy_definer|column|identity.terms_acceptances.id|SELECT",
  "influx_privacy_definer|column|identity.terms_acceptances.ip_address|SELECT",
  "influx_privacy_definer|column|identity.terms_acceptances.locale|SELECT",
  "influx_privacy_definer|column|identity.terms_acceptances.nature|SELECT",
  "influx_privacy_definer|column|identity.terms_acceptances.terms_version_id|SELECT",
  "influx_privacy_definer|column|identity.terms_acceptances.user_agent|SELECT",
  "influx_privacy_definer|column|identity.terms_versions.document_kind|SELECT",
  "influx_privacy_definer|column|identity.terms_versions.id|SELECT",
  "influx_privacy_definer|column|identity.terms_versions.locale|SELECT",
  "influx_privacy_definer|column|identity.terms_versions.version_label|SELECT",
  "influx_privacy_definer|column|leads.brevo_inbound_events.account_ref|SELECT",
  "influx_privacy_definer|column|leads.brevo_inbound_events.email|SELECT,UPDATE",
  "influx_privacy_definer|column|leads.brevo_inbound_events.event|SELECT",
  "influx_privacy_definer|column|leads.brevo_inbound_events.id|SELECT",
  "influx_privacy_definer|column|leads.brevo_inbound_events.occurred_at|SELECT",
  "influx_privacy_definer|column|leads.brevo_inbound_outcomes.account_id|SELECT",
  "influx_privacy_definer|column|leads.brevo_inbound_outcomes.event_id|SELECT",
  "influx_privacy_definer|column|leads.brevo_inbound_outcomes.outcome|SELECT",
  "influx_privacy_definer|column|leads.brevo_inbound_outcomes.processed_at|SELECT",
  "influx_privacy_definer|column|leads.contact_sync_states.account_id|SELECT",
  "influx_privacy_definer|column|leads.contact_sync_states.destination|SELECT",
  "influx_privacy_definer|column|leads.contact_sync_states.external_contact_id|SELECT",
  "influx_privacy_definer|column|leads.contact_sync_states.last_attempt_at|SELECT",
  "influx_privacy_definer|column|leads.contact_sync_states.last_status|SELECT",
  "influx_privacy_definer|column|leads.contact_sync_states.last_success_at|SELECT",
  "influx_privacy_definer|column|leads.contact_sync_states.suppressed_reason|SELECT",
  "influx_privacy_definer|column|leads.contact_sync_states.unsubscribed_at|SELECT",
  "influx_privacy_definer|column|leads.outbox_events.created_at|SELECT",
  "influx_privacy_definer|column|leads.outbox_events.destination|INSERT,SELECT",
  "influx_privacy_definer|column|leads.outbox_events.dry_run|SELECT",
  "influx_privacy_definer|column|leads.outbox_events.event_id|INSERT",
  "influx_privacy_definer|column|leads.outbox_events.event_type|INSERT,SELECT",
  "influx_privacy_definer|column|leads.outbox_events.idempotency_key|INSERT",
  "influx_privacy_definer|column|leads.outbox_events.id|SELECT",
  "influx_privacy_definer|column|leads.outbox_events.locked_by|SELECT",
  "influx_privacy_definer|column|leads.outbox_events.payload|INSERT,SELECT",
  "influx_privacy_definer|column|leads.outbox_events.priority|INSERT",
  "influx_privacy_definer|column|leads.outbox_events.provider_message_id|SELECT",
  "influx_privacy_definer|column|leads.outbox_events.skip_reason|SELECT",
  "influx_privacy_definer|column|leads.outbox_events.status|SELECT",
  "influx_privacy_definer|column|leads.outbox_events.subject_key|INSERT,SELECT",
  "influx_privacy_definer|column|leads.transactional_sends.account_id|SELECT",
  "influx_privacy_definer|column|leads.transactional_sends.created_at|SELECT",
  "influx_privacy_definer|column|leads.transactional_sends.delivered_at|SELECT",
  "influx_privacy_definer|column|leads.transactional_sends.email_code|SELECT",
  "influx_privacy_definer|column|leads.transactional_sends.failed_at|SELECT",
  "influx_privacy_definer|column|leads.transactional_sends.id|SELECT",
  "influx_privacy_definer|column|leads.transactional_sends.locale|SELECT",
  "influx_privacy_definer|column|leads.transactional_sends.priority|SELECT",
  "influx_privacy_definer|column|leads.transactional_sends.recipient_email|SELECT,UPDATE",
  "influx_privacy_definer|column|leads.transactional_sends.sent_at|SELECT",
  "influx_privacy_definer|column|leads.transactional_sends.status|SELECT",
  "influx_privacy_definer|column|ops.error_occurrences.account_id|SELECT",
  "influx_privacy_definer|column|ops.error_occurrences.id|SELECT",
  "influx_privacy_definer|column|ops.error_occurrences.message|SELECT",
  "influx_privacy_definer|column|ops.error_occurrences.occurred_at|SELECT",
  "influx_privacy_definer|column|ops.error_occurrences.route|SELECT",
  "influx_privacy_definer|column|ops.error_occurrences.service|SELECT",
  "influx_privacy_definer|column|ops.error_occurrences.user_agent_summary|SELECT",
  "influx_privacy_definer|column|privacy.data_exports.account_id|INSERT,SELECT",
  "influx_privacy_definer|column|privacy.data_exports.categories|INSERT",
  "influx_privacy_definer|column|privacy.data_exports.content|INSERT,UPDATE",
  "influx_privacy_definer|column|privacy.data_exports.expires_at|SELECT",
  "influx_privacy_definer|column|privacy.data_exports.id|SELECT",
  "influx_privacy_definer|column|privacy.data_exports.purged_at|SELECT",
  "influx_privacy_definer|column|privacy.data_exports.request_id|INSERT,SELECT",
  "influx_privacy_definer|column|privacy.data_exports.sha256|INSERT",
  "influx_privacy_definer|column|privacy.data_exports.size_bytes|INSERT",
  "influx_privacy_definer|column|privacy.request_executions.account_id|SELECT",
  "influx_privacy_definer|column|privacy.request_executions.approved_at|SELECT",
  "influx_privacy_definer|column|privacy.request_executions.approved_by_account_id|SELECT",
  "influx_privacy_definer|column|privacy.request_executions.auth_user_deleted_at|SELECT,UPDATE",
  "influx_privacy_definer|column|privacy.request_executions.completed_at|SELECT,UPDATE",
  "influx_privacy_definer|column|privacy.request_executions.dual_control_request_id|SELECT",
  "influx_privacy_definer|column|privacy.request_executions.executed_at|SELECT,UPDATE",
  "influx_privacy_definer|column|privacy.request_executions.notification_message_id|SELECT,UPDATE",
  "influx_privacy_definer|column|privacy.request_executions.propagation_email|SELECT,UPDATE",
  "influx_privacy_definer|column|privacy.request_executions.request_id|SELECT",
  "influx_privacy_definer|column|privacy.request_executions.request_type|SELECT",
  "influx_privacy_definer|column|profiles.advertiser_profiles.account_id|SELECT",
  "influx_privacy_definer|column|profiles.advertiser_profiles.created_at|SELECT",
  "influx_privacy_definer|column|profiles.advertiser_profiles.legal_name|SELECT,UPDATE",
  "influx_privacy_definer|function|audit.append(text,text,uuid,jsonb)|EXECUTE",
  "influx_privacy_definer|function|leads.read_brevo_erasure_subject(bigint,text)|EXECUTE",
  "influx_privacy_definer|function|privacy.account_addresses(uuid)|EXECUTE",
  "influx_privacy_definer|function|privacy.complete_request(uuid)|EXECUTE",
  "influx_privacy_definer|function|privacy.execute_request(uuid,jsonb)|EXECUTE",
  "influx_privacy_definer|function|privacy.export_categories()|EXECUTE",
  "influx_privacy_definer|function|privacy.export_document(uuid,text[],jsonb)|EXECUTE",
  "influx_privacy_definer|function|privacy.iso_utc(timestamp with time zone)|EXECUTE",
  "influx_privacy_definer|function|privacy.pending_work(integer)|EXECUTE",
  "influx_privacy_definer|function|privacy.record_auth_user_deleted(uuid)|EXECUTE",
  "influx_privacy_definer|schema|audit|USAGE",
  "influx_privacy_definer|schema|backoffice|USAGE",
  "influx_privacy_definer|schema|identity|USAGE",
  "influx_privacy_definer|schema|leads|USAGE",
  "influx_privacy_definer|schema|ops|USAGE",
  "influx_privacy_definer|schema|privacy|USAGE",
  "influx_privacy_definer|schema|profiles|USAGE",
  "influx_privacy_definer|table|identity.sessions|DELETE",
  "influx_privacy|function|audit.append_elevated(text,uuid)|EXECUTE",
  "influx_privacy|function|privacy.complete_request(uuid)|EXECUTE",
  "influx_privacy|function|privacy.execute_request(uuid,jsonb)|EXECUTE",
  "influx_privacy|function|privacy.pending_work(integer)|EXECUTE",
  "influx_privacy|function|privacy.record_auth_user_deleted(uuid)|EXECUTE",
  "influx_privacy|schema|audit|USAGE",
  "influx_privacy|schema|privacy|USAGE",
  "influx_worker|function|leads.read_brevo_erasure_subject(bigint,text)|EXECUTE",
  "influx_worker|function|ops.purge_data_exports(uuid,smallint,integer)|EXECUTE",
  // 0138 (J8 commit 9: the reads of the backoffice screens): the factor of the caller's own
  // session (J3S-6), the "new browser" signal of a backoffice sign-in (B-7, influx_auth only) and
  // its list for the admins; the first name of the agent profiles for that list.
  "influx_agent|function|identity.backoffice_session_state(uuid)|EXECUTE",
  "influx_admin|function|identity.backoffice_session_state(uuid)|EXECUTE",
  "influx_identity_definer|function|identity.backoffice_session_state(uuid)|EXECUTE",
  "influx_auth|function|identity.signal_new_backoffice_browser(uuid)|EXECUTE",
  "influx_identity_definer|function|identity.signal_new_backoffice_browser(uuid)|EXECUTE",
  "influx_admin|function|backoffice.new_browser_sign_ins(integer)|EXECUTE",
  "influx_identity_definer|function|backoffice.new_browser_sign_ins(integer)|EXECUTE",
  // 0142 (J9 commit 1): the session of the request read by R (J8S-3), for the owner of R only;
  // the admin role grants of the last days for the admins (J8S-4).
  "influx_identity_definer|function|influx.current_session_id()|EXECUTE",
  "influx_admin|function|backoffice.admin_role_grants(integer)|EXECUTE",
  "influx_identity_definer|function|backoffice.admin_role_grants(integer)|EXECUTE",
  // 0144 (J9 commit 3, C5.c): may the GoTrue user holding the new address be deleted.
  "influx_identity_definer|function|identity.email_change_holder_is_orphan(uuid,uuid)|EXECUTE",
  "influx_advertiser|function|identity.email_change_holder_is_orphan(uuid,uuid)|EXECUTE",
  "influx_creator|function|identity.email_change_holder_is_orphan(uuid,uuid)|EXECUTE",
  // 0147 (J9 commit 8, D60 active monitoring): the worker executes its E-4 functions of ops, the api
  // (influx_ops, E-6) its two-scope round functions, worker_liveness() and INSERT on the signals; the
  // owner influx_maintenance_definer reads and purges the ops tables (never a message, a stack nor the
  // account of an occurrence), the catalogue of alerts, the admin recipients, the member sessions and
  // login codes of AL48, the open executions of AL63; influx_identity_definer writes the AL59 tallies,
  // influx_auth executes identity.record_code_failure().
  "influx_auth|function|identity.record_code_failure(bytea)|EXECUTE",
  "influx_identity_definer|column|identity.code_failure_tallies.failure_count|SELECT,UPDATE",
  "influx_identity_definer|column|identity.code_failure_tallies.hour|INSERT,SELECT",
  "influx_identity_definer|column|identity.code_failure_tallies.key_hash|INSERT,SELECT",
  "influx_identity_definer|function|identity.record_code_failure(bytea)|EXECUTE",
  "influx_maintenance_definer|column|backoffice.alert_definitions.code|SELECT",
  "influx_maintenance_definer|column|backoffice.alert_definitions.is_active|SELECT",
  "influx_maintenance_definer|column|backoffice.alert_definitions.nature|SELECT",
  "influx_maintenance_definer|column|backoffice.alert_definitions.recipient_roles|SELECT",
  "influx_maintenance_definer|column|backoffice.alert_definitions.threshold_value|SELECT",
  "influx_maintenance_definer|column|identity.account_roles.account_id|SELECT",
  "influx_maintenance_definer|column|identity.account_roles.role|SELECT",
  "influx_maintenance_definer|column|identity.agent_profiles.account_id|SELECT",
  "influx_maintenance_definer|column|identity.agent_profiles.is_active|SELECT",
  "influx_maintenance_definer|column|identity.agent_profiles.is_break_glass|SELECT",
  "influx_maintenance_definer|column|identity.code_failure_tallies.failure_count|SELECT",
  "influx_maintenance_definer|column|identity.code_failure_tallies.hour|SELECT",
  "influx_maintenance_definer|column|identity.code_failure_tallies.key_hash|SELECT",
  "influx_maintenance_definer|column|identity.sessions.account_id|SELECT",
  "influx_maintenance_definer|column|identity.sessions.created_at|SELECT",
  "influx_maintenance_definer|column|identity.sessions.surface|SELECT",
  "influx_maintenance_definer|column|leads.transactional_sends.account_id|SELECT",
  "influx_maintenance_definer|column|leads.transactional_sends.created_at|SELECT",
  "influx_maintenance_definer|column|leads.transactional_sends.delivered_at|SELECT",
  "influx_maintenance_definer|column|leads.transactional_sends.email_code|SELECT",
  "influx_maintenance_definer|column|leads.transactional_sends.priority|SELECT",
  "influx_maintenance_definer|column|leads.transactional_sends.status|SELECT",
  "influx_maintenance_definer|column|ops.alert_states.code|INSERT,SELECT",
  "influx_maintenance_definer|column|ops.alert_states.last_notified_at|INSERT,SELECT,UPDATE",
  "influx_maintenance_definer|column|ops.alert_states.last_value|INSERT,SELECT,UPDATE",
  "influx_maintenance_definer|column|ops.alert_states.notified_count|INSERT,SELECT,UPDATE",
  "influx_maintenance_definer|column|ops.alert_states.opened_at|INSERT,SELECT,UPDATE",
  "influx_maintenance_definer|column|ops.alert_states.resolved_at|INSERT,SELECT,UPDATE",
  "influx_maintenance_definer|column|ops.alert_states.scope|INSERT,SELECT",
  "influx_maintenance_definer|column|ops.alert_states.state|INSERT,SELECT,UPDATE",
  "influx_maintenance_definer|column|ops.alert_states.subject_key|INSERT,SELECT",
  "influx_maintenance_definer|column|ops.database_samples.connections|INSERT,SELECT",
  "influx_maintenance_definer|column|ops.database_samples.max_connections|INSERT,SELECT",
  "influx_maintenance_definer|column|ops.database_samples.minute|INSERT,SELECT",
  "influx_maintenance_definer|column|ops.error_groups.error_type|SELECT",
  "influx_maintenance_definer|column|ops.error_groups.fingerprint|SELECT",
  "influx_maintenance_definer|column|ops.error_groups.first_seen_at|SELECT",
  "influx_maintenance_definer|column|ops.error_groups.first_version|SELECT",
  "influx_maintenance_definer|column|ops.error_groups.id|SELECT",
  "influx_maintenance_definer|column|ops.error_groups.last_regressed_at|SELECT",
  "influx_maintenance_definer|column|ops.error_groups.last_seen_at|SELECT",
  "influx_maintenance_definer|column|ops.error_groups.last_version|SELECT",
  "influx_maintenance_definer|column|ops.error_groups.message|SELECT",
  "influx_maintenance_definer|column|ops.error_groups.occurrence_count|SELECT",
  "influx_maintenance_definer|column|ops.error_groups.regression_count|SELECT",
  "influx_maintenance_definer|column|ops.error_groups.route|SELECT",
  "influx_maintenance_definer|column|ops.error_groups.service|SELECT",
  "influx_maintenance_definer|column|ops.error_groups.source|SELECT",
  "influx_maintenance_definer|column|ops.error_groups.status|SELECT",
  "influx_maintenance_definer|column|ops.error_occurrences.account_id|SELECT",
  "influx_maintenance_definer|column|ops.error_occurrences.group_fingerprint|SELECT",
  "influx_maintenance_definer|column|ops.error_occurrences.id|SELECT",
  "influx_maintenance_definer|column|ops.error_occurrences.message|SELECT",
  "influx_maintenance_definer|column|ops.error_occurrences.occurred_at|SELECT",
  "influx_maintenance_definer|column|ops.error_occurrences.request_id|SELECT",
  "influx_maintenance_definer|column|ops.error_occurrences.route|SELECT",
  "influx_maintenance_definer|column|ops.error_occurrences.service|SELECT",
  "influx_maintenance_definer|column|ops.error_occurrences.stack|SELECT",
  "influx_maintenance_definer|column|ops.error_occurrences.user_agent_summary|SELECT",
  "influx_maintenance_definer|column|ops.error_occurrences.version|SELECT",
  "influx_maintenance_definer|column|ops.probe_results.checked_at|INSERT,SELECT",
  "influx_maintenance_definer|column|ops.probe_results.duration_ms|INSERT,SELECT",
  "influx_maintenance_definer|column|ops.probe_results.failure_code|INSERT,SELECT",
  "influx_maintenance_definer|column|ops.probe_results.instance|INSERT,SELECT",
  "influx_maintenance_definer|column|ops.probe_results.outcome|INSERT,SELECT",
  "influx_maintenance_definer|column|ops.probe_results.status_code|INSERT,SELECT",
  "influx_maintenance_definer|column|ops.probe_results.target|INSERT,SELECT",
  "influx_maintenance_definer|column|ops.probe_results_hourly.checks|INSERT,SELECT",
  "influx_maintenance_definer|column|ops.probe_results_hourly.duration_buckets|INSERT",
  "influx_maintenance_definer|column|ops.probe_results_hourly.failures|INSERT,SELECT",
  "influx_maintenance_definer|column|ops.probe_results_hourly.hour|INSERT,SELECT",
  "influx_maintenance_definer|column|ops.probe_results_hourly.target|INSERT,SELECT",
  "influx_maintenance_definer|column|ops.process_metrics.cpu_percent|SELECT",
  "influx_maintenance_definer|column|ops.process_metrics.event_loop_delay_max_ms|SELECT",
  "influx_maintenance_definer|column|ops.process_metrics.event_loop_delay_p99_ms|SELECT",
  "influx_maintenance_definer|column|ops.process_metrics.heap_used_bytes|SELECT",
  "influx_maintenance_definer|column|ops.process_metrics.instance|SELECT",
  "influx_maintenance_definer|column|ops.process_metrics.minute|SELECT",
  "influx_maintenance_definer|column|ops.process_metrics.rss_bytes|SELECT",
  "influx_maintenance_definer|column|ops.process_metrics.service|SELECT",
  "influx_maintenance_definer|column|ops.process_metrics_hourly.cpu_avg_percent|INSERT",
  "influx_maintenance_definer|column|ops.process_metrics_hourly.cpu_max_percent|INSERT",
  "influx_maintenance_definer|column|ops.process_metrics_hourly.event_loop_delay_max_ms|INSERT",
  "influx_maintenance_definer|column|ops.process_metrics_hourly.event_loop_delay_p99_avg_ms|INSERT",
  "influx_maintenance_definer|column|ops.process_metrics_hourly.heap_used_avg_bytes|INSERT",
  "influx_maintenance_definer|column|ops.process_metrics_hourly.hour|INSERT,SELECT",
  "influx_maintenance_definer|column|ops.process_metrics_hourly.instance|INSERT,SELECT",
  "influx_maintenance_definer|column|ops.process_metrics_hourly.minutes|INSERT",
  "influx_maintenance_definer|column|ops.process_metrics_hourly.rss_avg_bytes|INSERT",
  "influx_maintenance_definer|column|ops.process_metrics_hourly.rss_max_bytes|INSERT",
  "influx_maintenance_definer|column|ops.process_metrics_hourly.service|INSERT,SELECT",
  "influx_maintenance_definer|column|ops.request_metrics.duration_buckets|SELECT",
  "influx_maintenance_definer|column|ops.request_metrics.instance|SELECT",
  "influx_maintenance_definer|column|ops.request_metrics.method|SELECT",
  "influx_maintenance_definer|column|ops.request_metrics.minute|SELECT",
  "influx_maintenance_definer|column|ops.request_metrics.request_count|SELECT",
  "influx_maintenance_definer|column|ops.request_metrics.route|SELECT",
  "influx_maintenance_definer|column|ops.request_metrics.server_error_count|SELECT",
  "influx_maintenance_definer|column|ops.request_metrics.service|SELECT",
  "influx_maintenance_definer|column|ops.request_metrics.throttled_count|SELECT",
  "influx_maintenance_definer|column|ops.request_metrics_hourly.duration_buckets|INSERT",
  "influx_maintenance_definer|column|ops.request_metrics_hourly.hour|INSERT,SELECT",
  "influx_maintenance_definer|column|ops.request_metrics_hourly.method|INSERT,SELECT",
  "influx_maintenance_definer|column|ops.request_metrics_hourly.request_count|INSERT,SELECT",
  "influx_maintenance_definer|column|ops.request_metrics_hourly.route|INSERT,SELECT",
  "influx_maintenance_definer|column|ops.request_metrics_hourly.server_error_count|INSERT",
  "influx_maintenance_definer|column|ops.request_metrics_hourly.service|INSERT,SELECT",
  "influx_maintenance_definer|column|ops.request_metrics_hourly.throttled_count|INSERT",
  "influx_maintenance_definer|column|ops.signal_counts.count|SELECT",
  "influx_maintenance_definer|column|ops.signal_counts.instance|SELECT",
  "influx_maintenance_definer|column|ops.signal_counts.minute|SELECT",
  "influx_maintenance_definer|column|ops.signal_counts.service|SELECT",
  "influx_maintenance_definer|column|ops.signal_counts.signal|SELECT",
  "influx_maintenance_definer|column|ops.worker_heartbeats.beat_at|SELECT,UPDATE",
  "influx_maintenance_definer|column|ops.worker_heartbeats.instance|INSERT,SELECT",
  "influx_maintenance_definer|column|ops.worker_heartbeats.loop_turn_at|SELECT,UPDATE",
  "influx_maintenance_definer|column|ops.worker_heartbeats.started_at|INSERT,SELECT",
  "influx_maintenance_definer|column|ops.worker_heartbeats.version|INSERT,SELECT",
  "influx_maintenance_definer|column|ops.worker_heartbeats.worker_id|INSERT,SELECT",
  "influx_maintenance_definer|column|privacy.request_executions.completed_at|SELECT",
  "influx_maintenance_definer|column|privacy.request_executions.executed_at|SELECT",
  "influx_maintenance_definer|column|privacy.request_executions.request_id|SELECT",
  "influx_maintenance_definer|function|ops.admin_alert_recipients()|EXECUTE",
  "influx_maintenance_definer|function|ops.begin_alert_round(text)|EXECUTE",
  "influx_maintenance_definer|function|ops.iso_utc(timestamp with time zone)|EXECUTE",
  "influx_maintenance_definer|function|ops.record_database_sample()|EXECUTE",
  "influx_maintenance_definer|function|ops.record_probe_results(text,jsonb)|EXECUTE",
  "influx_maintenance_definer|function|ops.record_worker_heartbeat(text,text,text,timestamp with time zone,boolean)|EXECUTE",
  "influx_maintenance_definer|function|ops.run_ops_retention(uuid,smallint)|EXECUTE",
  "influx_maintenance_definer|function|ops.save_alert_states(text,jsonb)|EXECUTE",
  "influx_maintenance_definer|function|ops.technical_alert_snapshot(timestamp with time zone)|EXECUTE",
  "influx_maintenance_definer|function|ops.threshold_int(jsonb,text,integer,integer,integer)|EXECUTE",
  "influx_maintenance_definer|function|ops.worker_liveness()|EXECUTE",
  "influx_maintenance_definer|schema|backoffice|USAGE",
  "influx_maintenance_definer|table|identity.code_failure_tallies|DELETE",
  "influx_maintenance_definer|table|ops.alert_states|DELETE",
  "influx_maintenance_definer|table|ops.database_samples|DELETE",
  "influx_maintenance_definer|table|ops.error_groups|DELETE",
  "influx_maintenance_definer|table|ops.error_occurrences|DELETE",
  "influx_maintenance_definer|table|ops.probe_results_hourly|DELETE",
  "influx_maintenance_definer|table|ops.probe_results|DELETE",
  "influx_maintenance_definer|table|ops.process_metrics_hourly|DELETE",
  "influx_maintenance_definer|table|ops.process_metrics|DELETE",
  "influx_maintenance_definer|table|ops.request_metrics_hourly|DELETE",
  "influx_maintenance_definer|table|ops.request_metrics|DELETE",
  "influx_maintenance_definer|table|ops.signal_counts|DELETE",
  "influx_maintenance_definer|table|ops.worker_heartbeats|DELETE",
  "influx_ops|function|ops.begin_alert_round(text)|EXECUTE",
  "influx_ops|function|ops.save_alert_states(text,jsonb)|EXECUTE",
  "influx_ops|function|ops.worker_liveness()|EXECUTE",
  "influx_ops|table|ops.signal_counts|INSERT",
  "influx_worker|function|ops.admin_alert_recipients()|EXECUTE",
  "influx_worker|function|ops.begin_alert_round(text)|EXECUTE",
  "influx_worker|function|ops.record_database_sample()|EXECUTE",
  "influx_worker|function|ops.record_probe_results(text,jsonb)|EXECUTE",
  "influx_worker|function|ops.record_worker_heartbeat(text,text,text,timestamp with time zone,boolean)|EXECUTE",
  "influx_worker|function|ops.run_ops_retention(uuid,smallint)|EXECUTE",
  "influx_worker|function|ops.save_alert_states(text,jsonb)|EXECUTE",
  "influx_worker|function|ops.technical_alert_snapshot(timestamp with time zone)|EXECUTE",
  // 0150 (D72, D72 §2.4): the member authorises the erasure of his own account
  // through identity.submit_member_erasure() only (no right on the table for any member role); its
  // owner inserts the execution with authorised_by (never UPDATE nor DELETE); agent and admin read
  // who authorised it (account sheet, §2.5); influx_privacy reads the held address of the e-mail
  // privacy.erasure_completed through its own function (DZ-3), never the column.
  "influx_admin|column|privacy.request_executions.authorised_by|SELECT",
  "influx_agent|column|privacy.request_executions.authorised_by|SELECT",
  "influx_identity_definer|column|privacy.request_executions.authorised_by|INSERT",
  "influx_identity_definer|function|identity.submit_member_erasure()|EXECUTE",
  "influx_advertiser|function|identity.submit_member_erasure()|EXECUTE",
  "influx_creator|function|identity.submit_member_erasure()|EXECUTE",
  "influx_privacy_definer|function|privacy.read_erasure_notification_subject(uuid)|EXECUTE",
  "influx_privacy|function|privacy.read_erasure_notification_subject(uuid)|EXECUTE",
  // 0201 (L2A commit 09, 04 §4.2): the fourteen Lot 2 reference lists, SELECT to the four
  // business roles as 0003, nothing else (price_bands included, empty at L2A, D78)
  "influx_admin|table|reference.age_bands|SELECT",
  "influx_admin|table|reference.audience_bands|SELECT",
  "influx_admin|table|reference.audience_genders|SELECT",
  "influx_admin|table|reference.comment_bands|SELECT",
  "influx_admin|table|reference.editorial_tones|SELECT",
  "influx_admin|table|reference.engagement_bands|SELECT",
  "influx_admin|table|reference.formats|SELECT",
  "influx_admin|table|reference.networks|SELECT",
  "influx_admin|table|reference.price_bands|SELECT",
  "influx_admin|table|reference.publication_frequencies|SELECT",
  "influx_admin|table|reference.regions|SELECT",
  "influx_admin|table|reference.sectors|SELECT",
  "influx_admin|table|reference.topics|SELECT",
  "influx_admin|table|reference.usage_rights|SELECT",
  "influx_advertiser|table|reference.age_bands|SELECT",
  "influx_advertiser|table|reference.audience_bands|SELECT",
  "influx_advertiser|table|reference.audience_genders|SELECT",
  "influx_advertiser|table|reference.comment_bands|SELECT",
  "influx_advertiser|table|reference.editorial_tones|SELECT",
  "influx_advertiser|table|reference.engagement_bands|SELECT",
  "influx_advertiser|table|reference.formats|SELECT",
  "influx_advertiser|table|reference.networks|SELECT",
  "influx_advertiser|table|reference.price_bands|SELECT",
  "influx_advertiser|table|reference.publication_frequencies|SELECT",
  "influx_advertiser|table|reference.regions|SELECT",
  "influx_advertiser|table|reference.sectors|SELECT",
  "influx_advertiser|table|reference.topics|SELECT",
  "influx_advertiser|table|reference.usage_rights|SELECT",
  "influx_agent|table|reference.age_bands|SELECT",
  "influx_agent|table|reference.audience_bands|SELECT",
  "influx_agent|table|reference.audience_genders|SELECT",
  "influx_agent|table|reference.comment_bands|SELECT",
  "influx_agent|table|reference.editorial_tones|SELECT",
  "influx_agent|table|reference.engagement_bands|SELECT",
  "influx_agent|table|reference.formats|SELECT",
  "influx_agent|table|reference.networks|SELECT",
  "influx_agent|table|reference.price_bands|SELECT",
  "influx_agent|table|reference.publication_frequencies|SELECT",
  "influx_agent|table|reference.regions|SELECT",
  "influx_agent|table|reference.sectors|SELECT",
  "influx_agent|table|reference.topics|SELECT",
  "influx_agent|table|reference.usage_rights|SELECT",
  "influx_creator|table|reference.age_bands|SELECT",
  "influx_creator|table|reference.audience_bands|SELECT",
  "influx_creator|table|reference.audience_genders|SELECT",
  "influx_creator|table|reference.comment_bands|SELECT",
  "influx_creator|table|reference.editorial_tones|SELECT",
  "influx_creator|table|reference.engagement_bands|SELECT",
  "influx_creator|table|reference.formats|SELECT",
  "influx_creator|table|reference.networks|SELECT",
  "influx_creator|table|reference.price_bands|SELECT",
  "influx_creator|table|reference.publication_frequencies|SELECT",
  "influx_creator|table|reference.regions|SELECT",
  "influx_creator|table|reference.sectors|SELECT",
  "influx_creator|table|reference.topics|SELECT",
  "influx_creator|table|reference.usage_rights|SELECT",
  // 0202 (L2B commit 05, 06 blocks 1 to 3): the owner updates the profile columns of blocks 1 to 3
  // (never status nor legal_name), adds and removes the rows of his eight lists, reads and writes
  // his contact person; agent and admin read the nine new tables (aal2 by policy); influx_creator
  // NOTHING (D40, D46). influx_privacy_definer reads what the export carries and empties or deletes
  // what the erasure clears (04 §9.2, EC-L2B-05-6).
  "influx_admin|table|profiles.advertiser_audience_countries|SELECT",
  "influx_admin|table|profiles.advertiser_contact_details|SELECT",
  "influx_admin|table|profiles.advertiser_formats|SELECT",
  "influx_admin|table|profiles.advertiser_networks|SELECT",
  "influx_admin|table|profiles.advertiser_secondary_sectors|SELECT",
  "influx_admin|table|profiles.advertiser_target_markets|SELECT",
  "influx_admin|table|profiles.advertiser_topics|SELECT",
  "influx_admin|table|profiles.advertiser_usage_rights|SELECT",
  "influx_admin|table|profiles.advertiser_working_languages|SELECT",
  "influx_advertiser|column|profiles.advertiser_audience_countries.account_id|INSERT",
  "influx_advertiser|column|profiles.advertiser_audience_countries.country_code|INSERT",
  "influx_advertiser|column|profiles.advertiser_audience_countries.slot|INSERT",
  "influx_advertiser|column|profiles.advertiser_contact_details.account_id|INSERT",
  "influx_advertiser|column|profiles.advertiser_contact_details.contact_email|INSERT,UPDATE",
  "influx_advertiser|column|profiles.advertiser_contact_details.contact_first_name|INSERT,UPDATE",
  "influx_advertiser|column|profiles.advertiser_contact_details.contact_phone|INSERT,UPDATE",
  "influx_advertiser|column|profiles.advertiser_contact_details.contact_url|INSERT,UPDATE",
  "influx_advertiser|column|profiles.advertiser_formats.account_id|INSERT",
  "influx_advertiser|column|profiles.advertiser_formats.format_code|INSERT",
  "influx_advertiser|column|profiles.advertiser_networks.account_id|INSERT",
  "influx_advertiser|column|profiles.advertiser_networks.network_code|INSERT",
  "influx_advertiser|column|profiles.advertiser_profiles.collaboration_rhythm|UPDATE",
  "influx_advertiser|column|profiles.advertiser_profiles.company_size_band|UPDATE",
  "influx_advertiser|column|profiles.advertiser_profiles.completeness_percent|UPDATE",
  "influx_advertiser|column|profiles.advertiser_profiles.contact_role|UPDATE",
  "influx_advertiser|column|profiles.advertiser_profiles.exclusivity_band|UPDATE",
  "influx_advertiser|column|profiles.advertiser_profiles.offers_non_monetary|UPDATE",
  "influx_advertiser|column|profiles.advertiser_profiles.presentation|UPDATE",
  "influx_advertiser|column|profiles.advertiser_profiles.primary_sector_code|UPDATE",
  "influx_advertiser|column|profiles.advertiser_profiles.website_domain|UPDATE",
  "influx_advertiser|column|profiles.advertiser_secondary_sectors.account_id|INSERT",
  "influx_advertiser|column|profiles.advertiser_secondary_sectors.sector_code|INSERT",
  "influx_advertiser|column|profiles.advertiser_secondary_sectors.slot|INSERT",
  "influx_advertiser|column|profiles.advertiser_target_markets.account_id|INSERT",
  "influx_advertiser|column|profiles.advertiser_target_markets.country_code|INSERT",
  "influx_advertiser|column|profiles.advertiser_target_markets.slot|INSERT",
  "influx_advertiser|column|profiles.advertiser_topics.account_id|INSERT",
  "influx_advertiser|column|profiles.advertiser_topics.slot|INSERT",
  "influx_advertiser|column|profiles.advertiser_topics.topic_code|INSERT",
  "influx_advertiser|column|profiles.advertiser_usage_rights.account_id|INSERT",
  "influx_advertiser|column|profiles.advertiser_usage_rights.usage_right_code|INSERT",
  "influx_advertiser|column|profiles.advertiser_working_languages.account_id|INSERT",
  "influx_advertiser|column|profiles.advertiser_working_languages.language_code|INSERT",
  "influx_advertiser|table|profiles.advertiser_audience_countries|DELETE,SELECT",
  "influx_advertiser|table|profiles.advertiser_contact_details|SELECT",
  "influx_advertiser|table|profiles.advertiser_formats|DELETE,SELECT",
  "influx_advertiser|table|profiles.advertiser_networks|DELETE,SELECT",
  "influx_advertiser|table|profiles.advertiser_secondary_sectors|DELETE,SELECT",
  "influx_advertiser|table|profiles.advertiser_target_markets|DELETE,SELECT",
  "influx_advertiser|table|profiles.advertiser_topics|DELETE,SELECT",
  "influx_advertiser|table|profiles.advertiser_usage_rights|DELETE,SELECT",
  "influx_advertiser|table|profiles.advertiser_working_languages|DELETE,SELECT",
  "influx_agent|table|profiles.advertiser_audience_countries|SELECT",
  "influx_agent|table|profiles.advertiser_contact_details|SELECT",
  "influx_agent|table|profiles.advertiser_formats|SELECT",
  "influx_agent|table|profiles.advertiser_networks|SELECT",
  "influx_agent|table|profiles.advertiser_secondary_sectors|SELECT",
  "influx_agent|table|profiles.advertiser_target_markets|SELECT",
  "influx_agent|table|profiles.advertiser_topics|SELECT",
  "influx_agent|table|profiles.advertiser_usage_rights|SELECT",
  "influx_agent|table|profiles.advertiser_working_languages|SELECT",
  "influx_privacy_definer|column|profiles.advertiser_audience_countries.account_id|SELECT",
  "influx_privacy_definer|column|profiles.advertiser_audience_countries.country_code|SELECT",
  "influx_privacy_definer|column|profiles.advertiser_audience_countries.slot|SELECT",
  "influx_privacy_definer|column|profiles.advertiser_contact_details.account_id|SELECT",
  "influx_privacy_definer|column|profiles.advertiser_contact_details.contact_email|SELECT,UPDATE",
  "influx_privacy_definer|column|profiles.advertiser_contact_details.contact_first_name|SELECT,UPDATE",
  "influx_privacy_definer|column|profiles.advertiser_contact_details.contact_phone|SELECT,UPDATE",
  "influx_privacy_definer|column|profiles.advertiser_contact_details.contact_url|SELECT,UPDATE",
  "influx_privacy_definer|column|profiles.advertiser_contact_details.updated_at|SELECT",
  "influx_privacy_definer|column|profiles.advertiser_formats.account_id|SELECT",
  "influx_privacy_definer|column|profiles.advertiser_formats.format_code|SELECT",
  "influx_privacy_definer|column|profiles.advertiser_networks.account_id|SELECT",
  "influx_privacy_definer|column|profiles.advertiser_networks.network_code|SELECT",
  "influx_privacy_definer|column|profiles.advertiser_profiles.collaboration_rhythm|SELECT,UPDATE",
  "influx_privacy_definer|column|profiles.advertiser_profiles.company_size_band|SELECT,UPDATE",
  "influx_privacy_definer|column|profiles.advertiser_profiles.completeness_percent|SELECT,UPDATE",
  "influx_privacy_definer|column|profiles.advertiser_profiles.contact_role|SELECT,UPDATE",
  "influx_privacy_definer|column|profiles.advertiser_profiles.exclusivity_band|SELECT,UPDATE",
  "influx_privacy_definer|column|profiles.advertiser_profiles.offers_non_monetary|SELECT,UPDATE",
  "influx_privacy_definer|column|profiles.advertiser_profiles.presentation|SELECT,UPDATE",
  "influx_privacy_definer|column|profiles.advertiser_profiles.primary_sector_code|SELECT,UPDATE",
  "influx_privacy_definer|column|profiles.advertiser_profiles.status|SELECT",
  "influx_privacy_definer|column|profiles.advertiser_profiles.updated_at|SELECT",
  "influx_privacy_definer|column|profiles.advertiser_profiles.website_domain|SELECT,UPDATE",
  "influx_privacy_definer|column|profiles.advertiser_secondary_sectors.account_id|SELECT",
  "influx_privacy_definer|column|profiles.advertiser_secondary_sectors.sector_code|SELECT",
  "influx_privacy_definer|column|profiles.advertiser_secondary_sectors.slot|SELECT",
  "influx_privacy_definer|column|profiles.advertiser_target_markets.account_id|SELECT",
  "influx_privacy_definer|column|profiles.advertiser_target_markets.country_code|SELECT",
  "influx_privacy_definer|column|profiles.advertiser_target_markets.slot|SELECT",
  "influx_privacy_definer|column|profiles.advertiser_topics.account_id|SELECT",
  "influx_privacy_definer|column|profiles.advertiser_topics.slot|SELECT",
  "influx_privacy_definer|column|profiles.advertiser_topics.topic_code|SELECT",
  "influx_privacy_definer|column|profiles.advertiser_usage_rights.account_id|SELECT",
  "influx_privacy_definer|column|profiles.advertiser_usage_rights.usage_right_code|SELECT",
  "influx_privacy_definer|column|profiles.advertiser_working_languages.account_id|SELECT",
  "influx_privacy_definer|column|profiles.advertiser_working_languages.language_code|SELECT",
  "influx_privacy_definer|table|profiles.advertiser_audience_countries|DELETE",
  "influx_privacy_definer|table|profiles.advertiser_formats|DELETE",
  "influx_privacy_definer|table|profiles.advertiser_networks|DELETE",
  "influx_privacy_definer|table|profiles.advertiser_secondary_sectors|DELETE",
  "influx_privacy_definer|table|profiles.advertiser_target_markets|DELETE",
  "influx_privacy_definer|table|profiles.advertiser_topics|DELETE",
  "influx_privacy_definer|table|profiles.advertiser_usage_rights|DELETE",
  "influx_privacy_definer|table|profiles.advertiser_working_languages|DELETE",
  // 0203 (L2B commit 06, 06 RG5): the brand submits through profiles.submit_own_advertiser_profile()
  // only (EXECUTE for influx_advertiser); its owner influx_identity_definer reads the required
  // fields of the caller's profile and lists, writes status and submitted_at (RLS: own row), and
  // owns the pure helper profiles.advertiser_missing_required_fields() (no grant).
  "influx_advertiser|function|profiles.submit_own_advertiser_profile()|EXECUTE",
  "influx_identity_definer|column|profiles.advertiser_audience_countries.account_id|SELECT",
  "influx_identity_definer|column|profiles.advertiser_audience_countries.country_code|SELECT",
  "influx_identity_definer|column|profiles.advertiser_formats.account_id|SELECT",
  "influx_identity_definer|column|profiles.advertiser_formats.format_code|SELECT",
  "influx_identity_definer|column|profiles.advertiser_networks.account_id|SELECT",
  "influx_identity_definer|column|profiles.advertiser_networks.network_code|SELECT",
  "influx_identity_definer|column|profiles.advertiser_profiles.company_size_band|SELECT",
  "influx_identity_definer|column|profiles.advertiser_profiles.contact_role|SELECT",
  "influx_identity_definer|column|profiles.advertiser_profiles.presentation|SELECT",
  "influx_identity_definer|column|profiles.advertiser_profiles.primary_sector_code|SELECT",
  "influx_identity_definer|column|profiles.advertiser_profiles.status|SELECT,UPDATE",
  "influx_identity_definer|column|profiles.advertiser_profiles.submitted_at|SELECT,UPDATE",
  "influx_identity_definer|column|profiles.advertiser_target_markets.account_id|SELECT",
  "influx_identity_definer|column|profiles.advertiser_target_markets.country_code|SELECT",
  "influx_identity_definer|column|profiles.advertiser_topics.account_id|SELECT",
  "influx_identity_definer|column|profiles.advertiser_topics.topic_code|SELECT",
  "influx_identity_definer|column|profiles.advertiser_working_languages.account_id|SELECT",
  "influx_identity_definer|column|profiles.advertiser_working_languages.language_code|SELECT",
  "influx_identity_definer|function|profiles.advertiser_missing_required_fields(jsonb)|EXECUTE",
  "influx_identity_definer|function|profiles.submit_own_advertiser_profile()|EXECUTE",
  // 0204 (L2B commit 08, stockage.md §3 to §7): the owner reads his logo rows, agent and admin in
  // aal2; nobody writes them but the five doors (EXECUTE for influx_advertiser), owned by
  // influx_identity_definer, which reads and writes the caller's rows and usage and reads the
  // quotas; influx_privacy_definer reads what the export carries, moves the rows of an erased
  // account to purging and deletes its usage.
  "influx_admin|table|profiles.brand_logo_objects|SELECT",
  "influx_advertiser|function|profiles.activate_brand_logo(uuid,integer,integer,integer)|EXECUTE",
  "influx_advertiser|function|profiles.begin_brand_logo_upload(integer)|EXECUTE",
  "influx_advertiser|function|profiles.discard_brand_logo_upload(uuid)|EXECUTE",
  "influx_advertiser|function|profiles.fail_brand_logo_upload(uuid)|EXECUTE",
  "influx_advertiser|function|profiles.remove_own_brand_logo()|EXECUTE",
  "influx_advertiser|table|profiles.brand_logo_objects|SELECT",
  "influx_agent|table|profiles.brand_logo_objects|SELECT",
  "influx_identity_definer|column|profiles.brand_logo_objects.account_id|INSERT,SELECT",
  "influx_identity_definer|column|profiles.brand_logo_objects.activated_at|SELECT,UPDATE",
  "influx_identity_definer|column|profiles.brand_logo_objects.byte_size|SELECT,UPDATE",
  "influx_identity_definer|column|profiles.brand_logo_objects.height|SELECT,UPDATE",
  "influx_identity_definer|column|profiles.brand_logo_objects.id|SELECT",
  "influx_identity_definer|column|profiles.brand_logo_objects.object_key|SELECT",
  "influx_identity_definer|column|profiles.brand_logo_objects.purge_requested_at|SELECT,UPDATE",
  "influx_identity_definer|column|profiles.brand_logo_objects.received_bytes|INSERT,SELECT",
  "influx_identity_definer|column|profiles.brand_logo_objects.state|SELECT,UPDATE",
  "influx_identity_definer|column|profiles.brand_logo_objects.width|SELECT,UPDATE",
  "influx_identity_definer|column|profiles.storage_daily_usage.account_id|INSERT,SELECT",
  "influx_identity_definer|column|profiles.storage_daily_usage.bucket_id|INSERT,SELECT",
  "influx_identity_definer|column|profiles.storage_daily_usage.received_bytes|SELECT,UPDATE",
  "influx_identity_definer|column|profiles.storage_daily_usage.upload_count|SELECT,UPDATE",
  "influx_identity_definer|column|profiles.storage_daily_usage.usage_day|INSERT,SELECT",
  "influx_identity_definer|column|profiles.storage_quotas.bucket_id|SELECT",
  "influx_identity_definer|column|profiles.storage_quotas.max_bytes_per_day|SELECT",
  "influx_identity_definer|column|profiles.storage_quotas.max_uploads_per_day|SELECT",
  "influx_identity_definer|function|profiles.activate_brand_logo(uuid,integer,integer,integer)|EXECUTE",
  "influx_identity_definer|function|profiles.begin_brand_logo_upload(integer)|EXECUTE",
  "influx_identity_definer|function|profiles.discard_brand_logo_upload(uuid)|EXECUTE",
  "influx_identity_definer|function|profiles.fail_brand_logo_upload(uuid)|EXECUTE",
  "influx_identity_definer|function|profiles.remove_own_brand_logo()|EXECUTE",
  "influx_identity_definer|table|profiles.brand_logo_objects|DELETE",
  "influx_privacy_definer|column|profiles.brand_logo_objects.account_id|SELECT",
  "influx_privacy_definer|column|profiles.brand_logo_objects.activated_at|SELECT",
  "influx_privacy_definer|column|profiles.brand_logo_objects.byte_size|SELECT",
  "influx_privacy_definer|column|profiles.brand_logo_objects.created_at|SELECT",
  "influx_privacy_definer|column|profiles.brand_logo_objects.height|SELECT",
  "influx_privacy_definer|column|profiles.brand_logo_objects.id|SELECT",
  "influx_privacy_definer|column|profiles.brand_logo_objects.purge_requested_at|UPDATE",
  "influx_privacy_definer|column|profiles.brand_logo_objects.state|SELECT,UPDATE",
  "influx_privacy_definer|column|profiles.brand_logo_objects.width|SELECT",
  "influx_privacy_definer|column|profiles.storage_daily_usage.account_id|SELECT",
  "influx_privacy_definer|table|profiles.storage_daily_usage|DELETE",
  // 0205 (L2B commit 09, stockage.md §7): the hourly task storage_purge of E-4, owned by
  // influx_maintenance_definer, executed by influx_worker: the rows to purge (never an account, a
  // size nor an active row), the usage after 7 days.
  "influx_maintenance_definer|column|profiles.brand_logo_objects.created_at|SELECT",
  "influx_maintenance_definer|column|profiles.brand_logo_objects.id|SELECT",
  "influx_maintenance_definer|column|profiles.brand_logo_objects.last_purge_attempt_at|SELECT,UPDATE",
  "influx_maintenance_definer|column|profiles.brand_logo_objects.object_key|SELECT",
  "influx_maintenance_definer|column|profiles.brand_logo_objects.purge_attempts|SELECT,UPDATE",
  "influx_maintenance_definer|column|profiles.brand_logo_objects.purge_requested_at|SELECT,UPDATE",
  "influx_maintenance_definer|column|profiles.brand_logo_objects.state|SELECT,UPDATE",
  "influx_maintenance_definer|column|profiles.storage_daily_usage.usage_day|SELECT",
  "influx_maintenance_definer|function|ops.claim_storage_purges(uuid,smallint,integer)|EXECUTE",
  "influx_maintenance_definer|function|ops.complete_storage_purges(uuid,smallint,uuid[])|EXECUTE",
  "influx_maintenance_definer|function|ops.purge_storage_usage(uuid,smallint)|EXECUTE",
  "influx_maintenance_definer|schema|profiles|USAGE",
  "influx_maintenance_definer|table|profiles.brand_logo_objects|DELETE",
  "influx_maintenance_definer|table|profiles.storage_daily_usage|DELETE",
  "influx_worker|function|ops.claim_storage_purges(uuid,smallint,integer)|EXECUTE",
  "influx_worker|function|ops.complete_storage_purges(uuid,smallint,uuid[])|EXECUTE",
  "influx_worker|function|ops.purge_storage_usage(uuid,smallint)|EXECUTE",
  // 0207 (L2C commit 05, file.md A1, A4, A6): the two catalogues and the entries of queue 1 read
  // by agent and admin in aal2; the brand reads its own entries without the lock, the agents, the
  // deadlines nor the internal comment, and its own revisions; nobody writes them directly. The
  // owner of the member doors opens an entry (account, kind) of the caller's row, reads the delay
  // of queue 1 and executes business_deadline() through the trigger of the entries;
  // influx_privacy_definer reads what the export carries, deletes the revisions and empties the
  // entries of an erased account.
  "influx_admin|table|profiles.advertiser_rejection_reasons|SELECT",
  "influx_admin|table|profiles.advertiser_review_entries|SELECT",
  "influx_admin|table|profiles.moderated_fields|SELECT",
  "influx_admin|table|profiles.profile_field_revisions|SELECT",
  "influx_agent|table|profiles.advertiser_rejection_reasons|SELECT",
  "influx_agent|table|profiles.advertiser_review_entries|SELECT",
  "influx_agent|table|profiles.moderated_fields|SELECT",
  "influx_agent|table|profiles.profile_field_revisions|SELECT",
  "influx_advertiser|table|profiles.profile_field_revisions|SELECT",
  "influx_advertiser|column|profiles.advertiser_review_entries.account_id|SELECT",
  "influx_advertiser|column|profiles.advertiser_review_entries.closed_at|SELECT",
  "influx_advertiser|column|profiles.advertiser_review_entries.created_at|SELECT",
  "influx_advertiser|column|profiles.advertiser_review_entries.decided_at|SELECT",
  "influx_advertiser|column|profiles.advertiser_review_entries.id|SELECT",
  "influx_advertiser|column|profiles.advertiser_review_entries.kind|SELECT",
  "influx_advertiser|column|profiles.advertiser_review_entries.member_message|SELECT",
  "influx_advertiser|column|profiles.advertiser_review_entries.rejection_reason_code|SELECT",
  "influx_advertiser|column|profiles.advertiser_review_entries.state|SELECT",
  "influx_advertiser|column|profiles.advertiser_review_entries.updated_at|SELECT",
  "influx_identity_definer|column|profiles.advertiser_review_entries.account_id|INSERT,SELECT",
  "influx_identity_definer|column|profiles.advertiser_review_entries.id|SELECT",
  "influx_identity_definer|column|profiles.advertiser_review_entries.kind|INSERT,SELECT",
  "influx_identity_definer|column|profiles.advertiser_review_entries.state|SELECT,UPDATE",
  "influx_identity_definer|column|backoffice.sla_policies.escalate_after_minutes|SELECT",
  "influx_identity_definer|function|backoffice.business_deadline(text,timestamp with time zone,integer)|EXECUTE",
  // 0209 (L2C commit 06, file.md A3, A4): the member door of RG9 reads the catalogue, deposits and
  // replaces the revisions of the caller and withdraws his open entry (the policies refuse any
  // decision, RG6); the brand asks the guard's question and calls the door, never the catalogue.
  "influx_identity_definer|column|profiles.advertiser_profiles.website_domain|SELECT",
  "influx_identity_definer|column|profiles.advertiser_review_entries.closed_at|UPDATE",
  "influx_identity_definer|column|profiles.moderated_fields.code|SELECT",
  "influx_identity_definer|column|profiles.moderated_fields.is_active|SELECT",
  "influx_identity_definer|column|profiles.moderated_fields.profile_kind|SELECT",
  "influx_identity_definer|column|profiles.profile_field_revisions.account_id|INSERT,SELECT",
  "influx_identity_definer|column|profiles.profile_field_revisions.advertiser_review_entry_id|INSERT,SELECT",
  "influx_identity_definer|column|profiles.profile_field_revisions.closed_at|UPDATE",
  "influx_identity_definer|column|profiles.profile_field_revisions.field_code|INSERT,SELECT",
  "influx_identity_definer|column|profiles.profile_field_revisions.id|SELECT",
  "influx_identity_definer|column|profiles.profile_field_revisions.proposed_value|INSERT,SELECT",
  "influx_identity_definer|column|profiles.profile_field_revisions.status|SELECT,UPDATE",
  "influx_advertiser|function|profiles.moderated_field_is_active(text)|EXECUTE",
  "influx_advertiser|function|profiles.record_own_advertiser_profile_change()|EXECUTE",
  "influx_advertiser|function|profiles.submit_own_advertiser_revision(text,jsonb)|EXECUTE",
  "influx_identity_definer|function|profiles.moderated_field_is_active(text)|EXECUTE",
  "influx_identity_definer|function|profiles.record_own_advertiser_profile_change()|EXECUTE",
  "influx_identity_definer|function|profiles.submit_own_advertiser_revision(text,jsonb)|EXECUTE",
  "influx_privacy_definer|column|profiles.advertiser_review_entries.account_id|SELECT",
  "influx_privacy_definer|column|profiles.advertiser_review_entries.closed_at|SELECT,UPDATE",
  "influx_privacy_definer|column|profiles.advertiser_review_entries.created_at|SELECT",
  "influx_privacy_definer|column|profiles.advertiser_review_entries.decided_at|SELECT",
  "influx_privacy_definer|column|profiles.advertiser_review_entries.id|SELECT",
  "influx_privacy_definer|column|profiles.advertiser_review_entries.internal_comment|UPDATE",
  "influx_privacy_definer|column|profiles.advertiser_review_entries.kind|SELECT",
  "influx_privacy_definer|column|profiles.advertiser_review_entries.member_message|SELECT,UPDATE",
  "influx_privacy_definer|column|profiles.advertiser_review_entries.rejection_reason_code|SELECT",
  "influx_privacy_definer|column|profiles.advertiser_review_entries.state|SELECT,UPDATE",
  "influx_privacy_definer|column|profiles.profile_field_revisions.account_id|SELECT",
  "influx_privacy_definer|column|profiles.profile_field_revisions.closed_at|SELECT",
  "influx_privacy_definer|column|profiles.profile_field_revisions.field_code|SELECT",
  "influx_privacy_definer|column|profiles.profile_field_revisions.proposed_value|SELECT",
  "influx_privacy_definer|column|profiles.profile_field_revisions.row_key|SELECT",
  "influx_privacy_definer|column|profiles.profile_field_revisions.status|SELECT",
  "influx_privacy_definer|column|profiles.profile_field_revisions.submitted_at|SELECT",
  "influx_privacy_definer|table|profiles.profile_field_revisions|DELETE",
  // 0210 (L2C commit 07, file.md A5, A7, A8): influx_moderation_definer owns the six decisions of
  // queue 1 (EXECUTE to agent and admin): it reads what the version token hashes and the caller's
  // internal account, claims, releases and decides the entries, applies or refuses the revisions,
  // activates or purges a logo, writes the state and the moderated columns of the profile, queues
  // profile.decision, profile.completed or lead.updated, and writes the register; never the caller's
  // own account (its policies). Agent and admin read the forced release reasons and execute the two
  // duplicate helpers of RG25, RG70 (invoker).
  "influx_admin|function|profiles.advertiser_duplicate_candidates(uuid,text,text)|EXECUTE",
  "influx_admin|function|profiles.extend_advertiser_review_claim(uuid)|EXECUTE",
  "influx_admin|function|profiles.force_release_advertiser_review_claim(uuid,text)|EXECUTE",
  "influx_admin|function|profiles.normalized_brand_name(text)|EXECUTE",
  "influx_admin|function|profiles.open_advertiser_review_entry(uuid)|EXECUTE",
  "influx_admin|function|profiles.publish_advertiser_review_entry(uuid,text,text)|EXECUTE",
  "influx_admin|function|profiles.reject_advertiser_review_entry(uuid,text,text,text,text)|EXECUTE",
  "influx_admin|function|profiles.release_advertiser_review_entry(uuid)|EXECUTE",
  "influx_admin|table|backoffice.claim_release_reasons|SELECT",
  "influx_agent|function|profiles.advertiser_duplicate_candidates(uuid,text,text)|EXECUTE",
  "influx_agent|function|profiles.extend_advertiser_review_claim(uuid)|EXECUTE",
  "influx_agent|function|profiles.force_release_advertiser_review_claim(uuid,text)|EXECUTE",
  "influx_agent|function|profiles.normalized_brand_name(text)|EXECUTE",
  "influx_agent|function|profiles.open_advertiser_review_entry(uuid)|EXECUTE",
  "influx_agent|function|profiles.publish_advertiser_review_entry(uuid,text,text)|EXECUTE",
  "influx_agent|function|profiles.reject_advertiser_review_entry(uuid,text,text,text,text)|EXECUTE",
  "influx_agent|function|profiles.release_advertiser_review_entry(uuid)|EXECUTE",
  "influx_agent|table|backoffice.claim_release_reasons|SELECT",
  "influx_moderation_definer|column|backoffice.claim_release_reasons.code|SELECT",
  "influx_moderation_definer|column|backoffice.claim_release_reasons.is_active|SELECT",
  "influx_moderation_definer|column|backoffice.operational_settings.key|SELECT",
  "influx_moderation_definer|column|backoffice.operational_settings.value|SELECT",
  "influx_moderation_definer|column|identity.account_roles.account_id|SELECT",
  "influx_moderation_definer|column|identity.account_roles.role|SELECT",
  "influx_moderation_definer|column|identity.accounts.country_code|SELECT",
  "influx_moderation_definer|column|identity.accounts.id|SELECT",
  // 0215 (L2C fix-2, L2CS-2): the responsible agent, read to refuse an account the caller holds
  "influx_moderation_definer|column|identity.accounts.owner_agent_id|SELECT",
  "influx_moderation_definer|column|identity.accounts.status|SELECT",
  "influx_moderation_definer|column|identity.agent_profiles.account_id|SELECT",
  "influx_moderation_definer|column|identity.agent_profiles.is_active|SELECT",
  "influx_moderation_definer|column|leads.outbox_events.destination|INSERT",
  "influx_moderation_definer|column|leads.outbox_events.event_id|INSERT",
  "influx_moderation_definer|column|leads.outbox_events.event_type|INSERT",
  "influx_moderation_definer|column|leads.outbox_events.idempotency_key|INSERT",
  "influx_moderation_definer|column|leads.outbox_events.payload|INSERT",
  "influx_moderation_definer|column|leads.outbox_events.priority|INSERT",
  "influx_moderation_definer|column|leads.outbox_events.subject_key|INSERT",
  "influx_moderation_definer|column|profiles.advertiser_audience_countries.account_id|SELECT",
  "influx_moderation_definer|column|profiles.advertiser_audience_countries.country_code|SELECT",
  "influx_moderation_definer|column|profiles.advertiser_audience_countries.slot|SELECT",
  "influx_moderation_definer|column|profiles.advertiser_contact_details.account_id|SELECT",
  "influx_moderation_definer|column|profiles.advertiser_contact_details.contact_email|SELECT",
  "influx_moderation_definer|column|profiles.advertiser_contact_details.contact_first_name|SELECT",
  "influx_moderation_definer|column|profiles.advertiser_contact_details.contact_phone|SELECT",
  "influx_moderation_definer|column|profiles.advertiser_contact_details.contact_url|SELECT",
  "influx_moderation_definer|column|profiles.advertiser_formats.account_id|SELECT",
  "influx_moderation_definer|column|profiles.advertiser_formats.format_code|SELECT",
  "influx_moderation_definer|column|profiles.advertiser_networks.account_id|SELECT",
  "influx_moderation_definer|column|profiles.advertiser_networks.network_code|SELECT",
  "influx_moderation_definer|column|profiles.advertiser_profiles.account_id|SELECT",
  "influx_moderation_definer|column|profiles.advertiser_profiles.collaboration_rhythm|SELECT",
  "influx_moderation_definer|column|profiles.advertiser_profiles.company_size_band|SELECT",
  "influx_moderation_definer|column|profiles.advertiser_profiles.contact_role|SELECT,UPDATE",
  "influx_moderation_definer|column|profiles.advertiser_profiles.exclusivity_band|SELECT",
  "influx_moderation_definer|column|profiles.advertiser_profiles.first_published_at|SELECT,UPDATE",
  "influx_moderation_definer|column|profiles.advertiser_profiles.legal_name|SELECT,UPDATE",
  "influx_moderation_definer|column|profiles.advertiser_profiles.offers_non_monetary|SELECT",
  "influx_moderation_definer|column|profiles.advertiser_profiles.presentation|SELECT,UPDATE",
  "influx_moderation_definer|column|profiles.advertiser_profiles.primary_sector_code|SELECT,UPDATE",
  "influx_moderation_definer|column|profiles.advertiser_profiles.status|SELECT,UPDATE",
  "influx_moderation_definer|column|profiles.advertiser_profiles.website_domain|SELECT,UPDATE",
  "influx_moderation_definer|column|profiles.advertiser_rejection_reasons.code|SELECT",
  "influx_moderation_definer|column|profiles.advertiser_rejection_reasons.is_active|SELECT",
  "influx_moderation_definer|column|profiles.advertiser_rejection_reasons.requires_member_message|SELECT",
  "influx_moderation_definer|column|profiles.advertiser_review_entries.account_id|SELECT",
  "influx_moderation_definer|column|profiles.advertiser_review_entries.claim_expires_at|SELECT,UPDATE",
  "influx_moderation_definer|column|profiles.advertiser_review_entries.claimed_at|SELECT,UPDATE",
  "influx_moderation_definer|column|profiles.advertiser_review_entries.claimed_by_account_id|SELECT,UPDATE",
  "influx_moderation_definer|column|profiles.advertiser_review_entries.closed_at|UPDATE",
  "influx_moderation_definer|column|profiles.advertiser_review_entries.decided_at|SELECT,UPDATE",
  "influx_moderation_definer|column|profiles.advertiser_review_entries.decided_by_account_id|UPDATE",
  "influx_moderation_definer|column|profiles.advertiser_review_entries.forced_release_at|UPDATE",
  "influx_moderation_definer|column|profiles.advertiser_review_entries.forced_release_by_account_id|UPDATE",
  "influx_moderation_definer|column|profiles.advertiser_review_entries.forced_release_holder_account_id|UPDATE",
  "influx_moderation_definer|column|profiles.advertiser_review_entries.forced_release_reason_code|UPDATE",
  "influx_moderation_definer|column|profiles.advertiser_review_entries.id|SELECT",
  "influx_moderation_definer|column|profiles.advertiser_review_entries.internal_comment|UPDATE",
  "influx_moderation_definer|column|profiles.advertiser_review_entries.kind|SELECT",
  "influx_moderation_definer|column|profiles.advertiser_review_entries.member_message|UPDATE",
  "influx_moderation_definer|column|profiles.advertiser_review_entries.rejection_reason_code|UPDATE",
  "influx_moderation_definer|column|profiles.advertiser_review_entries.sla_breached|SELECT",
  "influx_moderation_definer|column|profiles.advertiser_review_entries.state|SELECT,UPDATE",
  "influx_moderation_definer|column|profiles.advertiser_secondary_sectors.account_id|SELECT",
  "influx_moderation_definer|column|profiles.advertiser_secondary_sectors.sector_code|SELECT",
  "influx_moderation_definer|column|profiles.advertiser_secondary_sectors.slot|SELECT",
  "influx_moderation_definer|column|profiles.advertiser_target_markets.account_id|SELECT",
  "influx_moderation_definer|column|profiles.advertiser_target_markets.country_code|SELECT",
  "influx_moderation_definer|column|profiles.advertiser_target_markets.slot|SELECT",
  "influx_moderation_definer|column|profiles.advertiser_topics.account_id|SELECT",
  "influx_moderation_definer|column|profiles.advertiser_topics.slot|SELECT",
  "influx_moderation_definer|column|profiles.advertiser_topics.topic_code|SELECT",
  "influx_moderation_definer|column|profiles.advertiser_usage_rights.account_id|SELECT",
  "influx_moderation_definer|column|profiles.advertiser_usage_rights.usage_right_code|SELECT",
  "influx_moderation_definer|column|profiles.advertiser_working_languages.account_id|SELECT",
  "influx_moderation_definer|column|profiles.advertiser_working_languages.language_code|SELECT",
  "influx_moderation_definer|column|profiles.brand_logo_objects.account_id|SELECT",
  "influx_moderation_definer|column|profiles.brand_logo_objects.activated_at|SELECT,UPDATE",
  "influx_moderation_definer|column|profiles.brand_logo_objects.id|SELECT",
  "influx_moderation_definer|column|profiles.brand_logo_objects.purge_requested_at|UPDATE",
  "influx_moderation_definer|column|profiles.brand_logo_objects.state|SELECT,UPDATE",
  "influx_moderation_definer|column|profiles.profile_field_revisions.account_id|SELECT",
  "influx_moderation_definer|column|profiles.profile_field_revisions.advertiser_review_entry_id|SELECT",
  "influx_moderation_definer|column|profiles.profile_field_revisions.closed_at|UPDATE",
  "influx_moderation_definer|column|profiles.profile_field_revisions.field_code|SELECT",
  "influx_moderation_definer|column|profiles.profile_field_revisions.id|SELECT",
  "influx_moderation_definer|column|profiles.profile_field_revisions.proposed_value|SELECT",
  "influx_moderation_definer|column|profiles.profile_field_revisions.row_key|SELECT",
  "influx_moderation_definer|column|profiles.profile_field_revisions.status|SELECT,UPDATE",
  "influx_moderation_definer|function|audit.append(text,text,uuid,jsonb)|EXECUTE",
  "influx_moderation_definer|function|influx.current_aal()|EXECUTE",
  "influx_moderation_definer|function|influx.current_account_id()|EXECUTE",
  "influx_moderation_definer|function|influx.current_account_role()|EXECUTE",
  "influx_moderation_definer|function|influx.has_aal2()|EXECUTE",
  "influx_moderation_definer|function|profiles.advertiser_missing_required_fields(jsonb)|EXECUTE",
  "influx_moderation_definer|function|profiles.advertiser_review_token(uuid)|EXECUTE",
  "influx_moderation_definer|function|profiles.extend_advertiser_review_claim(uuid)|EXECUTE",
  "influx_moderation_definer|function|profiles.force_release_advertiser_review_claim(uuid,text)|EXECUTE",
  "influx_moderation_definer|function|profiles.open_advertiser_review_entry(uuid)|EXECUTE",
  "influx_moderation_definer|function|profiles.publish_advertiser_review_entry(uuid,text,text)|EXECUTE",
  "influx_moderation_definer|function|profiles.reject_advertiser_review_entry(uuid,text,text,text,text)|EXECUTE",
  "influx_moderation_definer|function|profiles.release_advertiser_review_entry(uuid)|EXECUTE",
  "influx_moderation_definer|function|profiles.require_review_agent(boolean)|EXECUTE",
  "influx_moderation_definer|schema|audit|USAGE",
  "influx_moderation_definer|schema|backoffice|USAGE",
  "influx_moderation_definer|schema|identity|USAGE",
  "influx_moderation_definer|schema|influx|USAGE",
  "influx_moderation_definer|schema|leads|USAGE",
  "influx_moderation_definer|schema|profiles|USAGE",
  // 0211 (L2C commit 09a): the worker's read of the brand decision e-mail,
  // leads.read_brevo_profile_decision() (E-3): the decision, its reason and the agent's message of
  // a decided entry, never the internal comment, the agent nor the claim.
  "influx_leads_definer|column|profiles.advertiser_review_entries.account_id|SELECT",
  "influx_leads_definer|column|profiles.advertiser_review_entries.id|SELECT",
  "influx_leads_definer|column|profiles.advertiser_review_entries.member_message|SELECT",
  "influx_leads_definer|column|profiles.advertiser_review_entries.rejection_reason_code|SELECT",
  "influx_leads_definer|column|profiles.advertiser_review_entries.state|SELECT",
  "influx_leads_definer|function|leads.read_brevo_profile_decision(bigint,text)|EXECUTE",
  "influx_worker|function|leads.read_brevo_profile_decision(bigint,text)|EXECUTE",
  // 0212 (L2C commit 10): the worker's read of the brand attributes of a Brevo or Apollo contact,
  // leads.read_brand_profile_attributes() (E-3): the state, completeness, sector, size band, domain,
  // first topic and target markets of the live row; never the legal name, the presentation nor the
  // contact person.
  "influx_leads_definer|column|profiles.advertiser_profiles.company_size_band|SELECT",
  "influx_leads_definer|column|profiles.advertiser_profiles.completeness_percent|SELECT",
  "influx_leads_definer|column|profiles.advertiser_profiles.first_published_at|SELECT",
  "influx_leads_definer|column|profiles.advertiser_profiles.primary_sector_code|SELECT",
  "influx_leads_definer|column|profiles.advertiser_profiles.status|SELECT",
  "influx_leads_definer|column|profiles.advertiser_profiles.website_domain|SELECT",
  "influx_leads_definer|column|profiles.advertiser_target_markets.account_id|SELECT",
  "influx_leads_definer|column|profiles.advertiser_target_markets.country_code|SELECT",
  "influx_leads_definer|column|profiles.advertiser_target_markets.slot|SELECT",
  "influx_leads_definer|column|profiles.advertiser_topics.account_id|SELECT",
  "influx_leads_definer|column|profiles.advertiser_topics.slot|SELECT",
  "influx_leads_definer|column|profiles.advertiser_topics.topic_code|SELECT",
  "influx_leads_definer|function|leads.read_brand_profile_attributes(bigint,text)|EXECUTE",
  "influx_worker|function|leads.read_brand_profile_attributes(bigint,text)|EXECUTE",
  // 0213 (L2C commit 18a): the journaled read of a brand logo by an internal reader of queue 1,
  // profiles.read_advertiser_review_logo(): the object key and the metadata of a logo; no right on
  // Storage for any role (apps/api relays the object).
  "influx_admin|function|profiles.read_advertiser_review_logo(uuid,uuid)|EXECUTE",
  "influx_agent|function|profiles.read_advertiser_review_logo(uuid,uuid)|EXECUTE",
  "influx_moderation_definer|column|profiles.brand_logo_objects.byte_size|SELECT",
  "influx_moderation_definer|column|profiles.brand_logo_objects.created_at|SELECT",
  "influx_moderation_definer|column|profiles.brand_logo_objects.height|SELECT",
  "influx_moderation_definer|column|profiles.brand_logo_objects.object_key|SELECT",
  "influx_moderation_definer|column|profiles.brand_logo_objects.width|SELECT",
  "influx_moderation_definer|function|profiles.read_advertiser_review_logo(uuid,uuid)|EXECUTE",
  // 0216 (L2D commit 03, l2d/modele.md « Droits »): the creator storefront and its five lists. The
  // creator reads his own rows, writes the ten entered columns of the storefront and adds or removes
  // his list rows; agent and admin read in aal2; influx_identity_definer inserts the row of a creator
  // at sign-up and draws its alias; NOTHING for influx_advertiser (EC-L2D-1, P5).
  "influx_admin|table|profiles.creator_formats|SELECT",
  "influx_admin|table|profiles.creator_public_profiles|SELECT",
  "influx_admin|table|profiles.creator_publication_languages|SELECT",
  "influx_admin|table|profiles.creator_tones|SELECT",
  "influx_admin|table|profiles.creator_topics|SELECT",
  "influx_admin|table|profiles.creator_usage_rights|SELECT",
  "influx_agent|table|profiles.creator_formats|SELECT",
  "influx_agent|table|profiles.creator_public_profiles|SELECT",
  "influx_agent|table|profiles.creator_publication_languages|SELECT",
  "influx_agent|table|profiles.creator_tones|SELECT",
  "influx_agent|table|profiles.creator_topics|SELECT",
  "influx_agent|table|profiles.creator_usage_rights|SELECT",
  "influx_creator|column|profiles.creator_formats.account_id|INSERT",
  "influx_creator|column|profiles.creator_formats.format_code|INSERT",
  "influx_creator|column|profiles.creator_public_profiles.accepts_non_monetary|UPDATE",
  "influx_creator|column|profiles.creator_public_profiles.availability_band|UPDATE",
  "influx_creator|column|profiles.creator_public_profiles.bio|UPDATE",
  "influx_creator|column|profiles.creator_public_profiles.collaboration_experience_band|UPDATE",
  "influx_creator|column|profiles.creator_public_profiles.delivery_lead_band|UPDATE",
  "influx_creator|column|profiles.creator_public_profiles.headline|UPDATE",
  "influx_creator|column|profiles.creator_public_profiles.max_exclusivity_band|UPDATE",
  "influx_creator|column|profiles.creator_public_profiles.primary_topic_code|UPDATE",
  "influx_creator|column|profiles.creator_public_profiles.residence_region_code|UPDATE",
  "influx_creator|column|profiles.creator_public_profiles.travel_scope|UPDATE",
  "influx_creator|column|profiles.creator_publication_languages.account_id|INSERT",
  "influx_creator|column|profiles.creator_publication_languages.language_code|INSERT",
  "influx_creator|column|profiles.creator_publication_languages.slot|INSERT",
  "influx_creator|column|profiles.creator_tones.account_id|INSERT",
  "influx_creator|column|profiles.creator_tones.slot|INSERT",
  "influx_creator|column|profiles.creator_tones.tone_code|INSERT",
  "influx_creator|column|profiles.creator_topics.account_id|INSERT",
  "influx_creator|column|profiles.creator_topics.slot|INSERT",
  "influx_creator|column|profiles.creator_topics.topic_code|INSERT",
  "influx_creator|column|profiles.creator_usage_rights.account_id|INSERT",
  "influx_creator|column|profiles.creator_usage_rights.inclusion|INSERT",
  "influx_creator|column|profiles.creator_usage_rights.usage_right_code|INSERT",
  "influx_creator|schema|profiles|USAGE",
  "influx_creator|table|profiles.creator_formats|DELETE,SELECT",
  "influx_creator|table|profiles.creator_public_profiles|SELECT",
  "influx_creator|table|profiles.creator_publication_languages|DELETE,SELECT",
  "influx_creator|table|profiles.creator_tones|DELETE,SELECT",
  "influx_creator|table|profiles.creator_topics|DELETE,SELECT",
  "influx_creator|table|profiles.creator_usage_rights|DELETE,SELECT",
  "influx_identity_definer|column|profiles.creator_public_profiles.account_id|INSERT,SELECT",
  "influx_identity_definer|column|profiles.creator_public_profiles.alias|INSERT",
  "influx_identity_definer|column|profiles.creator_public_profiles.residence_country_code|INSERT,UPDATE",
  "influx_identity_definer|function|profiles.new_creator_alias()|EXECUTE",
  // 0217 (L2D commit 04, l2d/modele.md « Droits »): the identifying objects of a creator. The creator
  // reads his own rows, writes the nine entered columns of his identity, declares and corrects his
  // network lines (never their source, date nor network), adds and removes his exact audience and
  // refused sectors; agent and admin read every table in aal2, the history included; nobody writes
  // the history yet (0218); influx_identity_definer inserts the identity row with the storefront;
  // the four business roles read the hosts of the networks; NOTHING for influx_advertiser on any
  // creator object (P5, 04 §11.3, non reversible).
  "influx_admin|table|profiles.creator_audience_ages|SELECT",
  "influx_admin|table|profiles.creator_audience_countries|SELECT",
  "influx_admin|table|profiles.creator_audience_genders|SELECT",
  "influx_admin|table|profiles.creator_identities|SELECT",
  "influx_admin|table|profiles.creator_network_metrics_history|SELECT",
  "influx_admin|table|profiles.creator_refused_sectors|SELECT",
  "influx_admin|table|profiles.creator_social_accounts|SELECT",
  "influx_admin|table|reference.network_url_hosts|SELECT",
  "influx_advertiser|table|reference.network_url_hosts|SELECT",
  "influx_agent|table|profiles.creator_audience_ages|SELECT",
  "influx_agent|table|profiles.creator_audience_countries|SELECT",
  "influx_agent|table|profiles.creator_audience_genders|SELECT",
  "influx_agent|table|profiles.creator_identities|SELECT",
  "influx_agent|table|profiles.creator_network_metrics_history|SELECT",
  "influx_agent|table|profiles.creator_refused_sectors|SELECT",
  "influx_agent|table|profiles.creator_social_accounts|SELECT",
  "influx_agent|table|reference.network_url_hosts|SELECT",
  "influx_creator|column|profiles.creator_audience_ages.account_id|INSERT",
  "influx_creator|column|profiles.creator_audience_ages.age_band_code|INSERT",
  "influx_creator|column|profiles.creator_audience_ages.share_percent|INSERT",
  "influx_creator|column|profiles.creator_audience_ages.social_account_id|INSERT",
  "influx_creator|column|profiles.creator_audience_countries.account_id|INSERT",
  "influx_creator|column|profiles.creator_audience_countries.country_code|INSERT",
  "influx_creator|column|profiles.creator_audience_countries.share_percent|INSERT",
  "influx_creator|column|profiles.creator_audience_countries.slot|INSERT",
  "influx_creator|column|profiles.creator_audience_countries.social_account_id|INSERT",
  "influx_creator|column|profiles.creator_audience_genders.account_id|INSERT",
  "influx_creator|column|profiles.creator_audience_genders.gender_code|INSERT",
  "influx_creator|column|profiles.creator_audience_genders.share_percent|INSERT",
  "influx_creator|column|profiles.creator_audience_genders.social_account_id|INSERT",
  "influx_creator|column|profiles.creator_identities.address_line|UPDATE",
  "influx_creator|column|profiles.creator_identities.city|UPDATE",
  "influx_creator|column|profiles.creator_identities.contact_email|UPDATE",
  "influx_creator|column|profiles.creator_identities.contact_phone|UPDATE",
  "influx_creator|column|profiles.creator_identities.country_code|UPDATE",
  "influx_creator|column|profiles.creator_identities.legal_first_name|UPDATE",
  "influx_creator|column|profiles.creator_identities.legal_last_name|UPDATE",
  "influx_creator|column|profiles.creator_identities.postal_code|UPDATE",
  "influx_creator|column|profiles.creator_refused_sectors.account_id|INSERT",
  "influx_creator|column|profiles.creator_refused_sectors.sector_code|INSERT",
  "influx_creator|column|profiles.creator_social_accounts.account_id|INSERT",
  "influx_creator|column|profiles.creator_social_accounts.avg_comments_per_post|INSERT,UPDATE",
  "influx_creator|column|profiles.creator_social_accounts.avg_reach_per_post|INSERT,UPDATE",
  "influx_creator|column|profiles.creator_social_accounts.engagement_rate_bp|INSERT,UPDATE",
  "influx_creator|column|profiles.creator_social_accounts.followers_count|INSERT,UPDATE",
  "influx_creator|column|profiles.creator_social_accounts.handle|INSERT,UPDATE",
  "influx_creator|column|profiles.creator_social_accounts.is_primary|INSERT,UPDATE",
  "influx_creator|column|profiles.creator_social_accounts.network_code|INSERT",
  "influx_creator|column|profiles.creator_social_accounts.posts_last_30_days|INSERT,UPDATE",
  "influx_creator|column|profiles.creator_social_accounts.profile_url|INSERT,UPDATE",
  "influx_creator|column|profiles.creator_social_accounts.pseudonym|INSERT,UPDATE",
  "influx_creator|table|profiles.creator_audience_ages|DELETE,SELECT",
  "influx_creator|table|profiles.creator_audience_countries|DELETE,SELECT",
  "influx_creator|table|profiles.creator_audience_genders|DELETE,SELECT",
  "influx_creator|table|profiles.creator_identities|SELECT",
  "influx_creator|table|profiles.creator_refused_sectors|DELETE,SELECT",
  "influx_creator|table|profiles.creator_social_accounts|DELETE,SELECT",
  "influx_creator|table|reference.network_url_hosts|SELECT",
  "influx_identity_definer|column|profiles.creator_identities.account_id|INSERT",
  // 0218 (L2D commit 05, l2d/modele.md « Droits »): the bands derived from the exact figures. The
  // creator, agent and admin read the two derived tables; the creator executes the door « Confirmer
  // mes chiffres »; influx_identity_definer owns the derivations and the door: it reads the bounds
  // of three reference lists, the figures of a line (never its handle, pseudonym, URL nor
  // engagement) and its exact audience, writes the derived rows (EC-L2D-05-5), the derived and
  // residence columns of the storefront, the three metrics, source and date of a line, and appends
  // the history. Two lines of 0216 above gained SELECT (account_id) and UPDATE
  // (residence_country_code) here. NOTHING for influx_advertiser (P5, EC-L2D-1).
  "influx_admin|table|profiles.creator_public_audience|SELECT",
  "influx_admin|table|profiles.creator_public_networks|SELECT",
  "influx_agent|table|profiles.creator_public_audience|SELECT",
  "influx_agent|table|profiles.creator_public_networks|SELECT",
  "influx_creator|function|profiles.confirm_own_creator_figures(uuid,bigint,integer,bigint)|EXECUTE",
  "influx_creator|table|profiles.creator_public_audience|SELECT",
  "influx_creator|table|profiles.creator_public_networks|SELECT",
  "influx_identity_definer|column|profiles.creator_audience_ages.account_id|SELECT",
  "influx_identity_definer|column|profiles.creator_audience_ages.age_band_code|SELECT",
  "influx_identity_definer|column|profiles.creator_audience_ages.share_percent|SELECT",
  "influx_identity_definer|column|profiles.creator_audience_ages.social_account_id|SELECT",
  "influx_identity_definer|column|profiles.creator_audience_countries.account_id|SELECT",
  "influx_identity_definer|column|profiles.creator_audience_countries.country_code|SELECT",
  "influx_identity_definer|column|profiles.creator_audience_countries.share_percent|SELECT",
  "influx_identity_definer|column|profiles.creator_audience_countries.slot|SELECT",
  "influx_identity_definer|column|profiles.creator_audience_countries.social_account_id|SELECT",
  "influx_identity_definer|column|profiles.creator_audience_genders.account_id|SELECT",
  "influx_identity_definer|column|profiles.creator_audience_genders.gender_code|SELECT",
  "influx_identity_definer|column|profiles.creator_audience_genders.share_percent|SELECT",
  "influx_identity_definer|column|profiles.creator_audience_genders.social_account_id|SELECT",
  "influx_identity_definer|column|profiles.creator_network_metrics_history.account_id|INSERT",
  "influx_identity_definer|column|profiles.creator_network_metrics_history.avg_comments_per_post|INSERT",
  "influx_identity_definer|column|profiles.creator_network_metrics_history.confirmed|INSERT",
  "influx_identity_definer|column|profiles.creator_network_metrics_history.figures_source|INSERT",
  "influx_identity_definer|column|profiles.creator_network_metrics_history.followers_count|INSERT",
  "influx_identity_definer|column|profiles.creator_network_metrics_history.network_code|INSERT",
  "influx_identity_definer|column|profiles.creator_network_metrics_history.posts_last_30_days|INSERT",
  "influx_identity_definer|column|profiles.creator_network_metrics_history.recorded_by_account_id|INSERT",
  "influx_identity_definer|column|profiles.creator_network_metrics_history.social_account_id|INSERT",
  "influx_identity_definer|column|profiles.creator_public_profiles.audience_gender_band|UPDATE",
  "influx_identity_definer|column|profiles.creator_public_profiles.main_audience_country|UPDATE",
  "influx_identity_definer|column|profiles.creator_public_profiles.main_audience_share_band|UPDATE",
  "influx_identity_definer|column|profiles.creator_public_profiles.residence_region_code|UPDATE",
  "influx_identity_definer|column|profiles.creator_social_accounts.account_id|SELECT",
  "influx_identity_definer|column|profiles.creator_social_accounts.avg_comments_per_post|SELECT,UPDATE",
  "influx_identity_definer|column|profiles.creator_social_accounts.avg_reach_per_post|SELECT",
  "influx_identity_definer|column|profiles.creator_social_accounts.figures_measured_at|SELECT,UPDATE",
  "influx_identity_definer|column|profiles.creator_social_accounts.figures_source|SELECT,UPDATE",
  "influx_identity_definer|column|profiles.creator_social_accounts.followers_count|SELECT,UPDATE",
  "influx_identity_definer|column|profiles.creator_social_accounts.id|SELECT",
  "influx_identity_definer|column|profiles.creator_social_accounts.is_primary|SELECT",
  "influx_identity_definer|column|profiles.creator_social_accounts.network_code|SELECT",
  "influx_identity_definer|column|profiles.creator_social_accounts.posts_last_30_days|SELECT,UPDATE",
  "influx_identity_definer|column|reference.audience_bands.code|SELECT",
  "influx_identity_definer|column|reference.audience_bands.max_followers|SELECT",
  "influx_identity_definer|column|reference.audience_bands.min_followers|SELECT",
  "influx_identity_definer|column|reference.audience_bands.retired_at|SELECT",
  "influx_identity_definer|column|reference.comment_bands.code|SELECT",
  "influx_identity_definer|column|reference.comment_bands.max_comments|SELECT",
  "influx_identity_definer|column|reference.comment_bands.min_comments|SELECT",
  "influx_identity_definer|column|reference.comment_bands.retired_at|SELECT",
  "influx_identity_definer|column|reference.publication_frequencies.code|SELECT",
  "influx_identity_definer|column|reference.publication_frequencies.max_posts_30d|SELECT",
  "influx_identity_definer|column|reference.publication_frequencies.min_posts_30d|SELECT",
  "influx_identity_definer|column|reference.publication_frequencies.retired_at|SELECT",
  "influx_identity_definer|function|profiles.audience_gender_band(integer,integer)|EXECUTE",
  "influx_identity_definer|function|profiles.audience_share_band(integer)|EXECUTE",
  "influx_identity_definer|function|profiles.confirm_own_creator_figures(uuid,bigint,integer,bigint)|EXECUTE",
  "influx_identity_definer|function|profiles.copy_creator_residence_country()|EXECUTE",
  "influx_identity_definer|function|profiles.derive_creator_public_audience()|EXECUTE",
  "influx_identity_definer|function|profiles.derive_creator_public_network()|EXECUTE",
  "influx_identity_definer|function|profiles.main_audience_share_band(integer)|EXECUTE",
  "influx_identity_definer|function|profiles.record_creator_metrics_history()|EXECUTE",
  "influx_identity_definer|function|profiles.refresh_creator_public_audience(uuid)|EXECUTE",
  "influx_identity_definer|function|profiles.refresh_creator_public_network(uuid)|EXECUTE",
  "influx_identity_definer|table|profiles.creator_public_audience|DELETE,INSERT,SELECT",
  "influx_identity_definer|table|profiles.creator_public_networks|INSERT,SELECT,UPDATE",
  // 0219 (L2D commit 06, l2d/modele.md §0219 and « Droits »): influx_privacy_definer reads what the
  // export restitutes on the fifteen creator tables (never public_ref), deletes the five lists, the
  // two derived tables, the exact audience, the refused sectors and the history, empties the
  // storefront, the identity and the network lines (never a key, the alias, the country, the
  // network, the primary flag nor the source); its write policies name an erased account.
  "influx_privacy_definer|column|profiles.creator_audience_ages.account_id|SELECT",
  "influx_privacy_definer|column|profiles.creator_audience_ages.age_band_code|SELECT",
  "influx_privacy_definer|column|profiles.creator_audience_ages.share_percent|SELECT",
  "influx_privacy_definer|column|profiles.creator_audience_ages.social_account_id|SELECT",
  "influx_privacy_definer|column|profiles.creator_audience_countries.account_id|SELECT",
  "influx_privacy_definer|column|profiles.creator_audience_countries.country_code|SELECT",
  "influx_privacy_definer|column|profiles.creator_audience_countries.share_percent|SELECT",
  "influx_privacy_definer|column|profiles.creator_audience_countries.slot|SELECT",
  "influx_privacy_definer|column|profiles.creator_audience_countries.social_account_id|SELECT",
  "influx_privacy_definer|column|profiles.creator_audience_genders.account_id|SELECT",
  "influx_privacy_definer|column|profiles.creator_audience_genders.gender_code|SELECT",
  "influx_privacy_definer|column|profiles.creator_audience_genders.share_percent|SELECT",
  "influx_privacy_definer|column|profiles.creator_audience_genders.social_account_id|SELECT",
  "influx_privacy_definer|column|profiles.creator_formats.account_id|SELECT",
  "influx_privacy_definer|column|profiles.creator_formats.format_code|SELECT",
  "influx_privacy_definer|column|profiles.creator_identities.account_id|SELECT",
  "influx_privacy_definer|column|profiles.creator_identities.address_line|SELECT,UPDATE",
  "influx_privacy_definer|column|profiles.creator_identities.city|SELECT,UPDATE",
  "influx_privacy_definer|column|profiles.creator_identities.completeness_percent|SELECT,UPDATE",
  "influx_privacy_definer|column|profiles.creator_identities.contact_email|SELECT,UPDATE",
  "influx_privacy_definer|column|profiles.creator_identities.contact_phone|SELECT,UPDATE",
  "influx_privacy_definer|column|profiles.creator_identities.country_code|SELECT,UPDATE",
  "influx_privacy_definer|column|profiles.creator_identities.legal_first_name|SELECT,UPDATE",
  "influx_privacy_definer|column|profiles.creator_identities.legal_last_name|SELECT,UPDATE",
  "influx_privacy_definer|column|profiles.creator_identities.postal_code|SELECT,UPDATE",
  "influx_privacy_definer|column|profiles.creator_identities.updated_at|SELECT",
  "influx_privacy_definer|column|profiles.creator_network_metrics_history.account_id|SELECT",
  "influx_privacy_definer|column|profiles.creator_network_metrics_history.avg_comments_per_post|SELECT",
  "influx_privacy_definer|column|profiles.creator_network_metrics_history.confirmed|SELECT",
  "influx_privacy_definer|column|profiles.creator_network_metrics_history.figures_source|SELECT",
  "influx_privacy_definer|column|profiles.creator_network_metrics_history.followers_count|SELECT",
  "influx_privacy_definer|column|profiles.creator_network_metrics_history.id|SELECT",
  "influx_privacy_definer|column|profiles.creator_network_metrics_history.network_code|SELECT",
  "influx_privacy_definer|column|profiles.creator_network_metrics_history.posts_last_30_days|SELECT",
  "influx_privacy_definer|column|profiles.creator_network_metrics_history.recorded_at|SELECT",
  "influx_privacy_definer|column|profiles.creator_network_metrics_history.recorded_by_account_id|SELECT",
  "influx_privacy_definer|column|profiles.creator_public_audience.account_id|SELECT",
  "influx_privacy_definer|column|profiles.creator_public_audience.bucket|SELECT",
  "influx_privacy_definer|column|profiles.creator_public_audience.dimension|SELECT",
  "influx_privacy_definer|column|profiles.creator_public_audience.share_band|SELECT",
  "influx_privacy_definer|column|profiles.creator_public_networks.account_id|SELECT",
  "influx_privacy_definer|column|profiles.creator_public_networks.audience_band|SELECT",
  "influx_privacy_definer|column|profiles.creator_public_networks.comment_band|SELECT",
  "influx_privacy_definer|column|profiles.creator_public_networks.engagement_band|SELECT",
  "influx_privacy_definer|column|profiles.creator_public_networks.publication_frequency_code|SELECT",
  "influx_privacy_definer|column|profiles.creator_public_networks.reach_band|SELECT",
  "influx_privacy_definer|column|profiles.creator_public_networks.social_account_id|SELECT",
  "influx_privacy_definer|column|profiles.creator_public_profiles.accepts_non_monetary|SELECT,UPDATE",
  "influx_privacy_definer|column|profiles.creator_public_profiles.account_id|SELECT",
  "influx_privacy_definer|column|profiles.creator_public_profiles.alias|SELECT",
  "influx_privacy_definer|column|profiles.creator_public_profiles.audience_gender_band|SELECT,UPDATE",
  "influx_privacy_definer|column|profiles.creator_public_profiles.availability_band|SELECT,UPDATE",
  "influx_privacy_definer|column|profiles.creator_public_profiles.availability_declared_at|SELECT,UPDATE",
  "influx_privacy_definer|column|profiles.creator_public_profiles.bio|SELECT,UPDATE",
  "influx_privacy_definer|column|profiles.creator_public_profiles.collaboration_experience_band|SELECT,UPDATE",
  "influx_privacy_definer|column|profiles.creator_public_profiles.created_at|SELECT",
  "influx_privacy_definer|column|profiles.creator_public_profiles.delivery_lead_band|SELECT,UPDATE",
  "influx_privacy_definer|column|profiles.creator_public_profiles.headline|SELECT,UPDATE",
  "influx_privacy_definer|column|profiles.creator_public_profiles.is_searchable|SELECT,UPDATE",
  "influx_privacy_definer|column|profiles.creator_public_profiles.main_audience_country|SELECT,UPDATE",
  "influx_privacy_definer|column|profiles.creator_public_profiles.main_audience_share_band|SELECT,UPDATE",
  "influx_privacy_definer|column|profiles.creator_public_profiles.max_exclusivity_band|SELECT,UPDATE",
  "influx_privacy_definer|column|profiles.creator_public_profiles.primary_topic_code|SELECT,UPDATE",
  "influx_privacy_definer|column|profiles.creator_public_profiles.published_at|SELECT,UPDATE",
  "influx_privacy_definer|column|profiles.creator_public_profiles.residence_country_code|SELECT",
  "influx_privacy_definer|column|profiles.creator_public_profiles.residence_region_code|SELECT,UPDATE",
  "influx_privacy_definer|column|profiles.creator_public_profiles.status|SELECT,UPDATE",
  "influx_privacy_definer|column|profiles.creator_public_profiles.travel_scope|SELECT,UPDATE",
  "influx_privacy_definer|column|profiles.creator_public_profiles.updated_at|SELECT",
  "influx_privacy_definer|column|profiles.creator_publication_languages.account_id|SELECT",
  "influx_privacy_definer|column|profiles.creator_publication_languages.language_code|SELECT",
  "influx_privacy_definer|column|profiles.creator_publication_languages.slot|SELECT",
  "influx_privacy_definer|column|profiles.creator_refused_sectors.account_id|SELECT",
  "influx_privacy_definer|column|profiles.creator_refused_sectors.sector_code|SELECT",
  "influx_privacy_definer|column|profiles.creator_social_accounts.account_id|SELECT",
  "influx_privacy_definer|column|profiles.creator_social_accounts.avg_comments_per_post|SELECT,UPDATE",
  "influx_privacy_definer|column|profiles.creator_social_accounts.avg_reach_per_post|SELECT,UPDATE",
  "influx_privacy_definer|column|profiles.creator_social_accounts.created_at|SELECT",
  "influx_privacy_definer|column|profiles.creator_social_accounts.engagement_rate_bp|SELECT,UPDATE",
  "influx_privacy_definer|column|profiles.creator_social_accounts.figures_measured_at|SELECT,UPDATE",
  "influx_privacy_definer|column|profiles.creator_social_accounts.figures_source|SELECT",
  "influx_privacy_definer|column|profiles.creator_social_accounts.followers_count|SELECT,UPDATE",
  "influx_privacy_definer|column|profiles.creator_social_accounts.handle|SELECT,UPDATE",
  "influx_privacy_definer|column|profiles.creator_social_accounts.id|SELECT",
  "influx_privacy_definer|column|profiles.creator_social_accounts.is_primary|SELECT",
  "influx_privacy_definer|column|profiles.creator_social_accounts.network_code|SELECT",
  "influx_privacy_definer|column|profiles.creator_social_accounts.posts_last_30_days|SELECT,UPDATE",
  "influx_privacy_definer|column|profiles.creator_social_accounts.profile_url|SELECT,UPDATE",
  "influx_privacy_definer|column|profiles.creator_social_accounts.pseudonym|SELECT,UPDATE",
  "influx_privacy_definer|column|profiles.creator_social_accounts.updated_at|SELECT",
  "influx_privacy_definer|column|profiles.creator_tones.account_id|SELECT",
  "influx_privacy_definer|column|profiles.creator_tones.slot|SELECT",
  "influx_privacy_definer|column|profiles.creator_tones.tone_code|SELECT",
  "influx_privacy_definer|column|profiles.creator_topics.account_id|SELECT",
  "influx_privacy_definer|column|profiles.creator_topics.slot|SELECT",
  "influx_privacy_definer|column|profiles.creator_topics.topic_code|SELECT",
  "influx_privacy_definer|column|profiles.creator_usage_rights.account_id|SELECT",
  "influx_privacy_definer|column|profiles.creator_usage_rights.inclusion|SELECT",
  "influx_privacy_definer|column|profiles.creator_usage_rights.usage_right_code|SELECT",
  "influx_privacy_definer|table|profiles.creator_audience_ages|DELETE",
  "influx_privacy_definer|table|profiles.creator_audience_countries|DELETE",
  "influx_privacy_definer|table|profiles.creator_audience_genders|DELETE",
  "influx_privacy_definer|table|profiles.creator_formats|DELETE",
  "influx_privacy_definer|table|profiles.creator_network_metrics_history|DELETE",
  "influx_privacy_definer|table|profiles.creator_public_audience|DELETE",
  "influx_privacy_definer|table|profiles.creator_public_networks|DELETE",
  "influx_privacy_definer|table|profiles.creator_publication_languages|DELETE",
  "influx_privacy_definer|table|profiles.creator_refused_sectors|DELETE",
  "influx_privacy_definer|table|profiles.creator_tones|DELETE",
  "influx_privacy_definer|table|profiles.creator_topics|DELETE",
  "influx_privacy_definer|table|profiles.creator_usage_rights|DELETE",
  // 0221 (L2E commit 05): the schema verification. Creator: his own rows, column by column (never
  // the lock, an agent, the internal comment, the finding, the key nor the checksum); agent and
  // admin: every column but the object key; NO line of influx_advertiser (EC-L2E-18), no write.
  "influx_admin|column|verification.evidence_files.account_id|SELECT",
  "influx_admin|column|verification.evidence_files.activated_at|SELECT",
  "influx_admin|column|verification.evidence_files.byte_size|SELECT",
  "influx_admin|column|verification.evidence_files.checksum|SELECT",
  "influx_admin|column|verification.evidence_files.created_at|SELECT",
  "influx_admin|column|verification.evidence_files.deleted_at|SELECT",
  "influx_admin|column|verification.evidence_files.height|SELECT",
  "influx_admin|column|verification.evidence_files.id|SELECT",
  "influx_admin|column|verification.evidence_files.last_purge_attempt_at|SELECT",
  "influx_admin|column|verification.evidence_files.purge_attempts|SELECT",
  "influx_admin|column|verification.evidence_files.purge_requested_at|SELECT",
  "influx_admin|column|verification.evidence_files.received_bytes|SELECT",
  "influx_admin|column|verification.evidence_files.request_id|SELECT",
  "influx_admin|column|verification.evidence_files.retention_due_at|SELECT",
  "influx_admin|column|verification.evidence_files.state|SELECT",
  "influx_admin|column|verification.evidence_files.width|SELECT",
  "influx_admin|schema|verification|USAGE",
  "influx_admin|table|verification.badges|SELECT",
  "influx_admin|table|verification.ownership_codes|SELECT",
  "influx_admin|table|verification.registry_sources|SELECT",
  "influx_admin|table|verification.rejection_reasons|SELECT",
  "influx_admin|table|verification.revocation_reasons|SELECT",
  "influx_admin|table|verification.verification_requests|SELECT",
  "influx_agent|column|verification.evidence_files.account_id|SELECT",
  "influx_agent|column|verification.evidence_files.activated_at|SELECT",
  "influx_agent|column|verification.evidence_files.byte_size|SELECT",
  "influx_agent|column|verification.evidence_files.checksum|SELECT",
  "influx_agent|column|verification.evidence_files.created_at|SELECT",
  "influx_agent|column|verification.evidence_files.deleted_at|SELECT",
  "influx_agent|column|verification.evidence_files.height|SELECT",
  "influx_agent|column|verification.evidence_files.id|SELECT",
  "influx_agent|column|verification.evidence_files.last_purge_attempt_at|SELECT",
  "influx_agent|column|verification.evidence_files.purge_attempts|SELECT",
  "influx_agent|column|verification.evidence_files.purge_requested_at|SELECT",
  "influx_agent|column|verification.evidence_files.received_bytes|SELECT",
  "influx_agent|column|verification.evidence_files.request_id|SELECT",
  "influx_agent|column|verification.evidence_files.retention_due_at|SELECT",
  "influx_agent|column|verification.evidence_files.state|SELECT",
  "influx_agent|column|verification.evidence_files.width|SELECT",
  "influx_agent|schema|verification|USAGE",
  "influx_agent|table|verification.badges|SELECT",
  "influx_agent|table|verification.ownership_codes|SELECT",
  "influx_agent|table|verification.registry_sources|SELECT",
  "influx_agent|table|verification.rejection_reasons|SELECT",
  "influx_agent|table|verification.revocation_reasons|SELECT",
  "influx_agent|table|verification.verification_requests|SELECT",
  "influx_creator|column|verification.badges.account_id|SELECT",
  "influx_creator|column|verification.badges.created_at|SELECT",
  "influx_creator|column|verification.badges.evidence_source|SELECT",
  "influx_creator|column|verification.badges.expires_at|SELECT",
  "influx_creator|column|verification.badges.granted_at|SELECT",
  "influx_creator|column|verification.badges.id|SELECT",
  "influx_creator|column|verification.badges.level|SELECT",
  "influx_creator|column|verification.badges.network_code|SELECT",
  "influx_creator|column|verification.badges.observed_period_end|SELECT",
  "influx_creator|column|verification.badges.observed_period_start|SELECT",
  "influx_creator|column|verification.badges.request_id|SELECT",
  "influx_creator|column|verification.badges.revocation_reason_code|SELECT",
  "influx_creator|column|verification.badges.revoked_at|SELECT",
  "influx_creator|column|verification.badges.social_account_id|SELECT",
  "influx_creator|column|verification.badges.state|SELECT",
  "influx_creator|column|verification.badges.updated_at|SELECT",
  "influx_creator|column|verification.evidence_files.account_id|SELECT",
  "influx_creator|column|verification.evidence_files.activated_at|SELECT",
  "influx_creator|column|verification.evidence_files.byte_size|SELECT",
  "influx_creator|column|verification.evidence_files.created_at|SELECT",
  "influx_creator|column|verification.evidence_files.deleted_at|SELECT",
  "influx_creator|column|verification.evidence_files.height|SELECT",
  "influx_creator|column|verification.evidence_files.id|SELECT",
  "influx_creator|column|verification.evidence_files.request_id|SELECT",
  "influx_creator|column|verification.evidence_files.retention_due_at|SELECT",
  "influx_creator|column|verification.evidence_files.state|SELECT",
  "influx_creator|column|verification.evidence_files.width|SELECT",
  "influx_creator|column|verification.ownership_codes.account_id|SELECT",
  "influx_creator|column|verification.ownership_codes.code|SELECT",
  "influx_creator|column|verification.ownership_codes.created_at|SELECT",
  "influx_creator|column|verification.ownership_codes.expires_at|SELECT",
  "influx_creator|column|verification.ownership_codes.id|SELECT",
  "influx_creator|column|verification.ownership_codes.kind|SELECT",
  "influx_creator|column|verification.ownership_codes.request_id|SELECT",
  "influx_creator|column|verification.ownership_codes.revoked_at|SELECT",
  "influx_creator|column|verification.verification_requests.account_id|SELECT",
  "influx_creator|column|verification.verification_requests.cancelled_at|SELECT",
  "influx_creator|column|verification.verification_requests.closed_at|SELECT",
  "influx_creator|column|verification.verification_requests.created_at|SELECT",
  "influx_creator|column|verification.verification_requests.decided_at|SELECT",
  "influx_creator|column|verification.verification_requests.id|SELECT",
  "influx_creator|column|verification.verification_requests.level|SELECT",
  "influx_creator|column|verification.verification_requests.member_message|SELECT",
  "influx_creator|column|verification.verification_requests.network_code|SELECT",
  "influx_creator|column|verification.verification_requests.population|SELECT",
  "influx_creator|column|verification.verification_requests.rejection_reason_code|SELECT",
  "influx_creator|column|verification.verification_requests.social_account_id|SELECT",
  "influx_creator|column|verification.verification_requests.status|SELECT",
  "influx_creator|column|verification.verification_requests.submitted_at|SELECT",
  "influx_creator|column|verification.verification_requests.updated_at|SELECT",
  "influx_creator|schema|verification|USAGE",
  // 0222 (L2E commit 06): the member doors. influx_creator_verification_definer (new owner of the
  // creator doors, the code generator and the helpers) reads and writes the caller's own creator
  // rows, column by column; influx_identity_definer the same for the brand, plus the internal
  // block, never the evidence (EC-L2E-18); EXECUTE of the doors to influx_creator and
  // influx_advertiser only (the advertiser still holds nothing on the schema verification).
  "influx_admin|table|profiles.advertiser_internal_details|SELECT",
  "influx_advertiser|function|profiles.cancel_own_brand_verification()|EXECUTE",
  "influx_advertiser|function|profiles.open_own_brand_verification()|EXECUTE",
  "influx_advertiser|function|profiles.read_own_brand_verification()|EXECUTE",
  // 0237 (L2F commit 13): the days of grace a member reads to serve the end of a badge « à rafraîchir ».
  "influx_advertiser|function|profiles.read_badge_grace_days()|EXECUTE",
  "influx_creator|function|profiles.read_badge_grace_days()|EXECUTE",
  // 0240 (L2F fix-1, L2FU-2 answer A): the days of the reminder window a member reads to serve `renewable`.
  "influx_advertiser|function|profiles.read_badge_reminder_days()|EXECUTE",
  "influx_creator|function|profiles.read_badge_reminder_days()|EXECUTE",
  "influx_advertiser|function|profiles.renew_own_brand_verification_code()|EXECUTE",
  "influx_advertiser|function|profiles.save_own_brand_internal_details(text,text,text)|EXECUTE",
  "influx_advertiser|function|profiles.submit_own_brand_verification()|EXECUTE",
  "influx_agent|table|profiles.advertiser_internal_details|SELECT",
  "influx_creator_verification_definer|column|backoffice.operational_settings.key|SELECT",
  "influx_creator_verification_definer|column|backoffice.operational_settings.value|SELECT",
  "influx_creator_verification_definer|column|backoffice.sla_policies.business_hours|SELECT",
  "influx_creator_verification_definer|column|backoffice.sla_policies.escalate_after_minutes|SELECT",
  "influx_creator_verification_definer|column|backoffice.sla_policies.is_active|SELECT",
  "influx_creator_verification_definer|column|backoffice.sla_policies.queue_code|SELECT",
  "influx_creator_verification_definer|column|backoffice.sla_policies.target_decision_minutes|SELECT",
  "influx_creator_verification_definer|column|identity.account_roles.account_id|SELECT",
  "influx_creator_verification_definer|column|identity.account_roles.role|SELECT",
  "influx_creator_verification_definer|column|identity.accounts.id|SELECT",
  "influx_creator_verification_definer|column|identity.accounts.status|SELECT",
  "influx_creator_verification_definer|column|leads.outbox_events.destination|INSERT",
  "influx_creator_verification_definer|column|leads.outbox_events.event_id|INSERT",
  "influx_creator_verification_definer|column|leads.outbox_events.event_type|INSERT",
  "influx_creator_verification_definer|column|leads.outbox_events.idempotency_key|INSERT",
  "influx_creator_verification_definer|column|leads.outbox_events.payload|INSERT",
  "influx_creator_verification_definer|column|leads.outbox_events.priority|INSERT",
  "influx_creator_verification_definer|column|leads.outbox_events.subject_key|INSERT",
  "influx_creator_verification_definer|column|profiles.creator_social_accounts.account_id|SELECT",
  "influx_creator_verification_definer|column|profiles.creator_social_accounts.id|SELECT",
  "influx_creator_verification_definer|column|profiles.creator_social_accounts.network_code|SELECT",
  "influx_creator_verification_definer|column|verification.badges.account_id|SELECT",
  "influx_creator_verification_definer|column|verification.badges.level|SELECT",
  "influx_creator_verification_definer|column|verification.badges.social_account_id|SELECT",
  "influx_creator_verification_definer|column|verification.badges.state|SELECT",
  "influx_creator_verification_definer|column|verification.ownership_codes.account_id|INSERT,SELECT",
  "influx_creator_verification_definer|column|verification.ownership_codes.code|INSERT,SELECT",
  "influx_creator_verification_definer|column|verification.ownership_codes.created_at|SELECT",
  "influx_creator_verification_definer|column|verification.ownership_codes.expires_at|INSERT,SELECT",
  "influx_creator_verification_definer|column|verification.ownership_codes.id|SELECT",
  "influx_creator_verification_definer|column|verification.ownership_codes.kind|INSERT,SELECT",
  "influx_creator_verification_definer|column|verification.ownership_codes.request_id|INSERT,SELECT",
  "influx_creator_verification_definer|column|verification.ownership_codes.revoked_at|SELECT,UPDATE",
  "influx_creator_verification_definer|column|verification.verification_requests.account_id|INSERT,SELECT",
  "influx_creator_verification_definer|column|verification.verification_requests.cancelled_at|SELECT,UPDATE",
  "influx_creator_verification_definer|column|verification.verification_requests.closed_at|SELECT,UPDATE",
  "influx_creator_verification_definer|column|verification.verification_requests.created_at|SELECT",
  "influx_creator_verification_definer|column|verification.verification_requests.decided_at|SELECT",
  "influx_creator_verification_definer|column|verification.verification_requests.id|SELECT",
  "influx_creator_verification_definer|column|verification.verification_requests.level|INSERT,SELECT",
  "influx_creator_verification_definer|column|verification.verification_requests.network_code|INSERT,SELECT",
  "influx_creator_verification_definer|column|verification.verification_requests.population|SELECT",
  "influx_creator_verification_definer|column|verification.verification_requests.rejection_reason_code|SELECT",
  "influx_creator_verification_definer|column|verification.verification_requests.social_account_id|INSERT,SELECT",
  "influx_creator_verification_definer|column|verification.verification_requests.status|SELECT,UPDATE",
  "influx_creator_verification_definer|column|verification.verification_requests.submitted_at|SELECT",
  "influx_creator_verification_definer|function|audit.append(text,text,uuid,jsonb)|EXECUTE",
  "influx_creator_verification_definer|function|backoffice.business_deadline(text,timestamp with time zone,integer)|EXECUTE",
  "influx_creator_verification_definer|function|influx.current_account_id()|EXECUTE",
  "influx_creator_verification_definer|function|influx.current_account_role()|EXECUTE",
  "influx_creator_verification_definer|function|verification.cancel_open_requests_of_line()|EXECUTE",
  "influx_creator_verification_definer|function|verification.cancel_own_request(uuid)|EXECUTE",
  "influx_creator_verification_definer|function|verification.cancel_request_of(uuid,uuid,text)|EXECUTE",
  "influx_creator_verification_definer|function|verification.issue_ownership_code(uuid,uuid,text)|EXECUTE",
  "influx_creator_verification_definer|function|verification.new_ownership_code()|EXECUTE",
  "influx_creator_verification_definer|function|verification.open_own_request(uuid,verification.badge_level)|EXECUTE",
  "influx_creator_verification_definer|function|verification.open_request_of(uuid,uuid,text,verification.badge_level)|EXECUTE",
  "influx_creator_verification_definer|function|verification.renew_own_code(uuid)|EXECUTE",
  "influx_creator_verification_definer|function|verification.submit_own_request(uuid)|EXECUTE",
  "influx_creator_verification_definer|function|verification.submit_request_of(uuid,uuid)|EXECUTE",
  "influx_creator_verification_definer|schema|audit|USAGE",
  "influx_creator_verification_definer|schema|backoffice|USAGE",
  "influx_creator_verification_definer|schema|identity|USAGE",
  "influx_creator_verification_definer|schema|influx|USAGE",
  "influx_creator_verification_definer|schema|leads|USAGE",
  "influx_creator_verification_definer|schema|profiles|USAGE",
  "influx_creator_verification_definer|schema|verification|USAGE",
  "influx_creator|function|verification.cancel_own_request(uuid)|EXECUTE",
  "influx_creator|function|verification.open_own_request(uuid,verification.badge_level)|EXECUTE",
  "influx_creator|function|verification.renew_own_code(uuid)|EXECUTE",
  "influx_creator|function|verification.submit_own_request(uuid)|EXECUTE",
  "influx_identity_definer|column|backoffice.operational_settings.key|SELECT",
  "influx_identity_definer|column|backoffice.operational_settings.value|SELECT",
  "influx_identity_definer|column|profiles.advertiser_internal_details.account_id|INSERT,SELECT",
  "influx_identity_definer|column|profiles.advertiser_internal_details.created_at|SELECT",
  "influx_identity_definer|column|profiles.advertiser_internal_details.legal_name|INSERT,SELECT,UPDATE",
  "influx_identity_definer|column|profiles.advertiser_internal_details.registration_country_code|INSERT,SELECT,UPDATE",
  "influx_identity_definer|column|profiles.advertiser_internal_details.registration_number|INSERT,SELECT,UPDATE",
  "influx_identity_definer|column|profiles.advertiser_internal_details.updated_at|SELECT",
  "influx_identity_definer|column|verification.badges.account_id|SELECT",
  "influx_identity_definer|column|verification.badges.expires_at|SELECT",
  "influx_identity_definer|column|verification.badges.granted_at|SELECT",
  "influx_identity_definer|column|verification.badges.level|SELECT",
  "influx_identity_definer|column|verification.badges.social_account_id|SELECT",
  "influx_identity_definer|column|verification.badges.state|SELECT",
  "influx_identity_definer|column|verification.ownership_codes.account_id|INSERT,SELECT",
  "influx_identity_definer|column|verification.ownership_codes.code|INSERT,SELECT",
  "influx_identity_definer|column|verification.ownership_codes.created_at|SELECT",
  "influx_identity_definer|column|verification.ownership_codes.expires_at|INSERT,SELECT",
  "influx_identity_definer|column|verification.ownership_codes.id|SELECT",
  "influx_identity_definer|column|verification.ownership_codes.kind|INSERT,SELECT",
  "influx_identity_definer|column|verification.ownership_codes.request_id|INSERT,SELECT",
  "influx_identity_definer|column|verification.ownership_codes.revoked_at|SELECT,UPDATE",
  "influx_identity_definer|column|verification.verification_requests.account_id|INSERT,SELECT",
  "influx_identity_definer|column|verification.verification_requests.cancelled_at|SELECT,UPDATE",
  "influx_identity_definer|column|verification.verification_requests.closed_at|SELECT,UPDATE",
  "influx_identity_definer|column|verification.verification_requests.created_at|SELECT",
  "influx_identity_definer|column|verification.verification_requests.decided_at|SELECT",
  "influx_identity_definer|column|verification.verification_requests.id|SELECT",
  "influx_identity_definer|column|verification.verification_requests.level|INSERT,SELECT",
  "influx_identity_definer|column|verification.verification_requests.member_message|SELECT",
  "influx_identity_definer|column|verification.verification_requests.network_code|INSERT,SELECT",
  "influx_identity_definer|column|verification.verification_requests.population|SELECT",
  "influx_identity_definer|column|verification.verification_requests.rejection_reason_code|SELECT",
  "influx_identity_definer|column|verification.verification_requests.social_account_id|INSERT,SELECT",
  "influx_identity_definer|column|verification.verification_requests.status|SELECT,UPDATE",
  "influx_identity_definer|column|verification.verification_requests.submitted_at|SELECT",
  "influx_identity_definer|function|profiles.cancel_own_brand_verification()|EXECUTE",
  "influx_identity_definer|function|profiles.open_own_brand_verification()|EXECUTE",
  "influx_identity_definer|function|profiles.read_own_brand_verification()|EXECUTE",
  "influx_identity_definer|function|profiles.read_badge_grace_days()|EXECUTE",
  "influx_identity_definer|function|profiles.read_badge_reminder_days()|EXECUTE",
  "influx_identity_definer|function|profiles.renew_own_brand_verification_code()|EXECUTE",
  "influx_identity_definer|function|profiles.save_own_brand_internal_details(text,text,text)|EXECUTE",
  "influx_identity_definer|function|profiles.submit_own_brand_verification()|EXECUTE",
  "influx_identity_definer|function|verification.cancel_request_of(uuid,uuid,text)|EXECUTE",
  "influx_identity_definer|function|verification.issue_ownership_code(uuid,uuid,text)|EXECUTE",
  "influx_identity_definer|function|verification.new_ownership_code()|EXECUTE",
  "influx_identity_definer|function|verification.open_request_of(uuid,uuid,text,verification.badge_level)|EXECUTE",
  "influx_identity_definer|function|verification.submit_request_of(uuid,uuid)|EXECUTE",
  "influx_identity_definer|schema|verification|USAGE",
  // 0223 (L2E commit 07, D82): the deposit doors of influx_creator_verification_definer (the
  // caller's own evidence, quotas and usage of the bucket verification-evidence; the key handed to
  // apps/api, EC-L2E-07-6), EXECUTE to influx_creator; influx_maintenance_definer: the retention of
  // the evidence (never an account, a size nor a checksum), the expiry of the draft requests and its
  // e-mail, the trigger that follows a request; ops.expire_verification_requests() to influx_worker.
  "influx_creator_verification_definer|column|profiles.storage_daily_usage.account_id|INSERT,SELECT",
  "influx_creator_verification_definer|column|profiles.storage_daily_usage.bucket_id|INSERT,SELECT",
  "influx_creator_verification_definer|column|profiles.storage_daily_usage.received_bytes|SELECT,UPDATE",
  "influx_creator_verification_definer|column|profiles.storage_daily_usage.upload_count|SELECT,UPDATE",
  "influx_creator_verification_definer|column|profiles.storage_daily_usage.usage_day|INSERT,SELECT",
  "influx_creator_verification_definer|column|profiles.storage_quotas.bucket_id|SELECT",
  "influx_creator_verification_definer|column|profiles.storage_quotas.max_bytes_per_day|SELECT",
  "influx_creator_verification_definer|column|profiles.storage_quotas.max_uploads_per_day|SELECT",
  "influx_creator_verification_definer|column|verification.evidence_files.account_id|INSERT,SELECT",
  "influx_creator_verification_definer|column|verification.evidence_files.activated_at|UPDATE",
  "influx_creator_verification_definer|column|verification.evidence_files.byte_size|UPDATE",
  "influx_creator_verification_definer|column|verification.evidence_files.checksum|SELECT,UPDATE",
  "influx_creator_verification_definer|column|verification.evidence_files.height|UPDATE",
  "influx_creator_verification_definer|column|verification.evidence_files.id|SELECT",
  "influx_creator_verification_definer|column|verification.evidence_files.object_key|SELECT",
  "influx_creator_verification_definer|column|verification.evidence_files.purge_requested_at|UPDATE",
  "influx_creator_verification_definer|column|verification.evidence_files.received_bytes|INSERT",
  "influx_creator_verification_definer|column|verification.evidence_files.request_id|INSERT,SELECT",
  "influx_creator_verification_definer|column|verification.evidence_files.retention_due_at|INSERT",
  "influx_creator_verification_definer|column|verification.evidence_files.state|SELECT,UPDATE",
  "influx_creator_verification_definer|column|verification.evidence_files.width|UPDATE",
  "influx_creator_verification_definer|function|verification.activate_evidence(uuid,integer,integer,integer,bytea)|EXECUTE",
  "influx_creator_verification_definer|function|verification.begin_evidence_upload(uuid,integer)|EXECUTE",
  "influx_creator_verification_definer|function|verification.discard_evidence_upload(uuid)|EXECUTE",
  "influx_creator_verification_definer|function|verification.fail_evidence_upload(uuid)|EXECUTE",
  "influx_creator_verification_definer|function|verification.remove_own_evidence(uuid)|EXECUTE",
  "influx_creator_verification_definer|table|verification.evidence_files|DELETE",
  "influx_creator|function|verification.activate_evidence(uuid,integer,integer,integer,bytea)|EXECUTE",
  "influx_creator|function|verification.begin_evidence_upload(uuid,integer)|EXECUTE",
  "influx_creator|function|verification.discard_evidence_upload(uuid)|EXECUTE",
  "influx_creator|function|verification.fail_evidence_upload(uuid)|EXECUTE",
  "influx_creator|function|verification.remove_own_evidence(uuid)|EXECUTE",
  "influx_maintenance_definer|column|backoffice.operational_settings.key|SELECT",
  "influx_maintenance_definer|column|backoffice.operational_settings.value|SELECT",
  "influx_maintenance_definer|column|leads.outbox_events.destination|INSERT",
  "influx_maintenance_definer|column|leads.outbox_events.event_id|INSERT",
  "influx_maintenance_definer|column|leads.outbox_events.event_type|INSERT",
  "influx_maintenance_definer|column|leads.outbox_events.idempotency_key|INSERT",
  "influx_maintenance_definer|column|leads.outbox_events.payload|INSERT",
  "influx_maintenance_definer|column|leads.outbox_events.priority|INSERT",
  "influx_maintenance_definer|column|leads.outbox_events.subject_key|INSERT",
  "influx_maintenance_definer|column|verification.evidence_files.created_at|SELECT",
  "influx_maintenance_definer|column|verification.evidence_files.deleted_at|UPDATE",
  "influx_maintenance_definer|column|verification.evidence_files.id|SELECT",
  "influx_maintenance_definer|column|verification.evidence_files.last_purge_attempt_at|SELECT,UPDATE",
  "influx_maintenance_definer|column|verification.evidence_files.object_key|SELECT",
  "influx_maintenance_definer|column|verification.evidence_files.purge_attempts|SELECT,UPDATE",
  "influx_maintenance_definer|column|verification.evidence_files.purge_requested_at|SELECT,UPDATE",
  "influx_maintenance_definer|column|verification.evidence_files.request_id|SELECT",
  "influx_maintenance_definer|column|verification.evidence_files.retention_due_at|SELECT,UPDATE",
  "influx_maintenance_definer|column|verification.evidence_files.state|SELECT,UPDATE",
  "influx_maintenance_definer|column|verification.ownership_codes.expires_at|SELECT",
  "influx_maintenance_definer|column|verification.ownership_codes.request_id|SELECT",
  "influx_maintenance_definer|column|verification.ownership_codes.revoked_at|SELECT",
  "influx_maintenance_definer|column|verification.rejection_reasons.code|SELECT",
  "influx_maintenance_definer|column|verification.rejection_reasons.population|SELECT",
  "influx_maintenance_definer|column|verification.rejection_reasons.purges_evidence|SELECT",
  "influx_maintenance_definer|column|verification.verification_requests.account_id|SELECT",
  // 0230: also read, for the retention of a closed request
  "influx_maintenance_definer|column|verification.verification_requests.closed_at|SELECT,UPDATE",
  "influx_maintenance_definer|column|verification.verification_requests.id|SELECT",
  "influx_maintenance_definer|column|verification.verification_requests.level|SELECT",
  "influx_maintenance_definer|column|verification.verification_requests.status|SELECT,UPDATE",
  "influx_maintenance_definer|function|ops.expire_verification_requests(uuid,smallint)|EXECUTE",
  "influx_maintenance_definer|function|verification.follow_request_evidence()|EXECUTE",
  "influx_maintenance_definer|schema|verification|USAGE",
  "influx_worker|function|ops.expire_verification_requests(uuid,smallint)|EXECUTE",
  // 0224 (L2E commit 08, modele §1 point 3, §4 "Agent"): influx_verification_definer (new owner of
  // the claims, the decisions, the journalled read of an evidence and the registry sources) reads the
  // requests, codes, evidence rows (the key, D82 (5)), badges, lines and brand blocks of other accounts,
  // column by column; writes the claim and decision of a request, the finding of a code, a badge, a
  // registry source; EXECUTE of the thirteen functions to influx_agent and influx_admin.
  "influx_admin|function|verification.compare_request_figures(uuid,text,bigint,integer,bigint,integer)|EXECUTE",
  "influx_admin|function|verification.extend_request_claim(uuid)|EXECUTE",
  "influx_admin|function|verification.force_release_request_claim(uuid,text)|EXECUTE",
  "influx_admin|function|verification.grant_account_verified(uuid,text,text,text,text,text)|EXECUTE",
  "influx_admin|function|verification.grant_audience_verified(uuid,text,bigint,integer,bigint,integer,date,date,text,text)|EXECUTE",
  "influx_admin|function|verification.grant_brand_verified(uuid,text,text,text,text,uuid,text)|EXECUTE",
  "influx_admin|function|verification.open_request(uuid)|EXECUTE",
  "influx_admin|function|verification.read_evidence(uuid)|EXECUTE",
  "influx_admin|function|verification.read_request_dossier(uuid)|EXECUTE",
  "influx_admin|function|verification.reexamine_request(uuid,text,text)|EXECUTE",
  "influx_admin|function|verification.reject_request(uuid,text,text,text,text)|EXECUTE",
  "influx_admin|function|verification.release_request(uuid)|EXECUTE",
  "influx_admin|function|verification.set_registry_source(uuid,text,text,date,boolean)|EXECUTE",
  // 0229 (L2F commit 03, L2E-US): an administrator adds a source (the function refuses the agent)
  "influx_admin|function|verification.add_registry_source(text,text,text,text,date,boolean)|EXECUTE",
  "influx_agent|function|verification.compare_request_figures(uuid,text,bigint,integer,bigint,integer)|EXECUTE",
  "influx_agent|function|verification.extend_request_claim(uuid)|EXECUTE",
  "influx_agent|function|verification.force_release_request_claim(uuid,text)|EXECUTE",
  "influx_agent|function|verification.grant_account_verified(uuid,text,text,text,text,text)|EXECUTE",
  "influx_agent|function|verification.grant_audience_verified(uuid,text,bigint,integer,bigint,integer,date,date,text,text)|EXECUTE",
  "influx_agent|function|verification.grant_brand_verified(uuid,text,text,text,text,uuid,text)|EXECUTE",
  "influx_agent|function|verification.open_request(uuid)|EXECUTE",
  "influx_agent|function|verification.read_evidence(uuid)|EXECUTE",
  "influx_agent|function|verification.read_request_dossier(uuid)|EXECUTE",
  "influx_agent|function|verification.reexamine_request(uuid,text,text)|EXECUTE",
  "influx_agent|function|verification.reject_request(uuid,text,text,text,text)|EXECUTE",
  "influx_agent|function|verification.release_request(uuid)|EXECUTE",
  "influx_agent|function|verification.set_registry_source(uuid,text,text,date,boolean)|EXECUTE",
  "influx_agent|function|verification.add_registry_source(text,text,text,text,date,boolean)|EXECUTE",
  "influx_verification_definer|column|backoffice.claim_release_reasons.code|SELECT",
  "influx_verification_definer|column|backoffice.claim_release_reasons.is_active|SELECT",
  "influx_verification_definer|column|backoffice.operational_settings.key|SELECT",
  "influx_verification_definer|column|backoffice.operational_settings.value|SELECT",
  "influx_verification_definer|column|identity.account_roles.account_id|SELECT",
  "influx_verification_definer|column|identity.account_roles.role|SELECT",
  "influx_verification_definer|column|identity.accounts.id|SELECT",
  "influx_verification_definer|column|identity.accounts.owner_agent_id|SELECT",
  "influx_verification_definer|column|identity.accounts.status|SELECT",
  "influx_verification_definer|column|identity.agent_profiles.account_id|SELECT",
  "influx_verification_definer|column|identity.agent_profiles.is_active|SELECT",
  "influx_verification_definer|column|leads.outbox_events.destination|INSERT",
  "influx_verification_definer|column|leads.outbox_events.event_id|INSERT",
  "influx_verification_definer|column|leads.outbox_events.event_type|INSERT",
  "influx_verification_definer|column|leads.outbox_events.idempotency_key|INSERT",
  "influx_verification_definer|column|leads.outbox_events.payload|INSERT",
  "influx_verification_definer|column|leads.outbox_events.priority|INSERT",
  "influx_verification_definer|column|leads.outbox_events.subject_key|INSERT",
  "influx_verification_definer|column|profiles.advertiser_internal_details.account_id|INSERT,SELECT",
  "influx_verification_definer|column|profiles.advertiser_internal_details.legal_name|INSERT,SELECT",
  "influx_verification_definer|column|profiles.advertiser_internal_details.registration_country_code|INSERT,SELECT",
  "influx_verification_definer|column|profiles.advertiser_internal_details.registration_number|INSERT,SELECT",
  "influx_verification_definer|column|profiles.advertiser_profiles.account_id|SELECT",
  "influx_verification_definer|column|profiles.advertiser_profiles.legal_name|SELECT",
  "influx_verification_definer|column|profiles.advertiser_profiles.website_domain|SELECT",
  "influx_verification_definer|column|profiles.creator_social_accounts.account_id|SELECT",
  "influx_verification_definer|column|profiles.creator_social_accounts.avg_comments_per_post|SELECT",
  "influx_verification_definer|column|profiles.creator_social_accounts.engagement_rate_bp|SELECT",
  "influx_verification_definer|column|profiles.creator_social_accounts.followers_count|SELECT",
  "influx_verification_definer|column|profiles.creator_social_accounts.handle|SELECT",
  "influx_verification_definer|column|profiles.creator_social_accounts.id|SELECT",
  "influx_verification_definer|column|profiles.creator_social_accounts.network_code|SELECT",
  "influx_verification_definer|column|profiles.creator_social_accounts.posts_last_30_days|SELECT",
  "influx_verification_definer|column|profiles.creator_social_accounts.profile_url|SELECT",
  "influx_verification_definer|column|profiles.creator_social_accounts.pseudonym|SELECT",
  "influx_verification_definer|column|verification.badges.account_id|INSERT,SELECT",
  "influx_verification_definer|column|verification.badges.expires_at|INSERT,SELECT,UPDATE",
  "influx_verification_definer|column|verification.badges.granted_at|INSERT,SELECT",
  "influx_verification_definer|column|verification.badges.granted_by_account_id|INSERT",
  "influx_verification_definer|column|verification.badges.id|SELECT",
  "influx_verification_definer|column|verification.badges.level|INSERT,SELECT",
  "influx_verification_definer|column|verification.badges.network_code|INSERT,SELECT",
  "influx_verification_definer|column|verification.badges.observed_handle_at_decision|INSERT,SELECT,UPDATE",
  "influx_verification_definer|column|verification.badges.observed_platform_account_ref|INSERT,SELECT,UPDATE",
  "influx_verification_definer|column|verification.badges.request_id|INSERT,SELECT",
  "influx_verification_definer|column|verification.badges.social_account_id|INSERT,SELECT",
  "influx_verification_definer|column|verification.badges.state|SELECT,UPDATE",
  "influx_verification_definer|column|verification.evidence_files.account_id|SELECT",
  "influx_verification_definer|column|verification.evidence_files.activated_at|SELECT",
  "influx_verification_definer|column|verification.evidence_files.byte_size|SELECT",
  "influx_verification_definer|column|verification.evidence_files.checksum|SELECT",
  "influx_verification_definer|column|verification.evidence_files.height|SELECT",
  "influx_verification_definer|column|verification.evidence_files.id|SELECT",
  "influx_verification_definer|column|verification.evidence_files.object_key|SELECT",
  "influx_verification_definer|column|verification.evidence_files.request_id|SELECT",
  "influx_verification_definer|column|verification.evidence_files.state|SELECT",
  "influx_verification_definer|column|verification.evidence_files.width|SELECT",
  "influx_verification_definer|column|verification.ownership_codes.account_id|INSERT,SELECT",
  "influx_verification_definer|column|verification.ownership_codes.code|INSERT,SELECT",
  "influx_verification_definer|column|verification.ownership_codes.expires_at|INSERT,SELECT",
  "influx_verification_definer|column|verification.ownership_codes.id|SELECT",
  "influx_verification_definer|column|verification.ownership_codes.kind|INSERT,SELECT",
  "influx_verification_definer|column|verification.ownership_codes.observed_at|SELECT,UPDATE",
  "influx_verification_definer|column|verification.ownership_codes.observed_by_account_id|UPDATE",
  "influx_verification_definer|column|verification.ownership_codes.observed_channel|UPDATE",
  "influx_verification_definer|column|verification.ownership_codes.observed_domain|UPDATE",
  "influx_verification_definer|column|verification.ownership_codes.observed_handle|UPDATE",
  "influx_verification_definer|column|verification.ownership_codes.observed_platform_account_ref|UPDATE",
  "influx_verification_definer|column|verification.ownership_codes.request_id|INSERT,SELECT",
  "influx_verification_definer|column|verification.ownership_codes.revoked_at|SELECT,UPDATE",
  "influx_verification_definer|column|verification.registry_sources.checked_on|INSERT,SELECT,UPDATE",
  "influx_verification_definer|column|verification.registry_sources.country_code|INSERT,SELECT",
  "influx_verification_definer|column|verification.registry_sources.id|SELECT",
  "influx_verification_definer|column|verification.registry_sources.is_active|INSERT,SELECT,UPDATE",
  "influx_verification_definer|column|verification.registry_sources.name|INSERT,SELECT,UPDATE",
  "influx_verification_definer|column|verification.registry_sources.source_type|INSERT,SELECT",
  // 0229 (L2F commit 03, L2E-US): the subdivision of a source, read and written by add_registry_source
  "influx_verification_definer|column|verification.registry_sources.subdivision_code|INSERT,SELECT",
  "influx_verification_definer|column|verification.registry_sources.updated_at|SELECT",
  "influx_verification_definer|column|verification.registry_sources.updated_by_account_id|INSERT,UPDATE",
  "influx_verification_definer|column|verification.registry_sources.url|INSERT,SELECT,UPDATE",
  "influx_verification_definer|column|verification.rejection_reasons.code|SELECT",
  "influx_verification_definer|column|verification.rejection_reasons.escalates_to_admin|SELECT",
  "influx_verification_definer|column|verification.rejection_reasons.is_active|SELECT",
  "influx_verification_definer|column|verification.rejection_reasons.population|SELECT",
  "influx_verification_definer|column|verification.rejection_reasons.requires_member_message|SELECT",
  "influx_verification_definer|column|verification.verification_requests.account_id|INSERT,SELECT",
  "influx_verification_definer|column|verification.verification_requests.claim_expires_at|SELECT,UPDATE",
  "influx_verification_definer|column|verification.verification_requests.claimed_at|SELECT,UPDATE",
  "influx_verification_definer|column|verification.verification_requests.claimed_by_account_id|SELECT,UPDATE",
  "influx_verification_definer|column|verification.verification_requests.closed_at|UPDATE",
  "influx_verification_definer|column|verification.verification_requests.created_at|SELECT",
  "influx_verification_definer|column|verification.verification_requests.decided_at|SELECT,UPDATE",
  "influx_verification_definer|column|verification.verification_requests.escalate_at|SELECT",
  "influx_verification_definer|column|verification.verification_requests.escalated_at|SELECT,UPDATE",
  "influx_verification_definer|column|verification.verification_requests.forced_release_at|UPDATE",
  "influx_verification_definer|column|verification.verification_requests.forced_release_by_account_id|UPDATE",
  "influx_verification_definer|column|verification.verification_requests.forced_release_holder_account_id|UPDATE",
  "influx_verification_definer|column|verification.verification_requests.forced_release_reason_code|UPDATE",
  "influx_verification_definer|column|verification.verification_requests.id|SELECT",
  "influx_verification_definer|column|verification.verification_requests.internal_comment|UPDATE",
  "influx_verification_definer|column|verification.verification_requests.level|INSERT,SELECT",
  "influx_verification_definer|column|verification.verification_requests.network_code|INSERT,SELECT",
  "influx_verification_definer|column|verification.verification_requests.population|SELECT",
  "influx_verification_definer|column|verification.verification_requests.reexamine_reason_code|SELECT,UPDATE",
  "influx_verification_definer|column|verification.verification_requests.reexamined_at|SELECT,UPDATE",
  "influx_verification_definer|column|verification.verification_requests.rejection_reason_code|SELECT,UPDATE",
  "influx_verification_definer|column|verification.verification_requests.sla_breached|SELECT",
  "influx_verification_definer|column|verification.verification_requests.sla_due_at|SELECT",
  "influx_verification_definer|column|verification.verification_requests.social_account_id|INSERT,SELECT",
  "influx_verification_definer|column|verification.verification_requests.status|SELECT,UPDATE",
  "influx_verification_definer|column|verification.verification_requests.submitted_at|SELECT",
  "influx_verification_definer|function|audit.append(text,text,uuid,jsonb)|EXECUTE",
  "influx_verification_definer|function|influx.current_aal()|EXECUTE",
  "influx_verification_definer|function|influx.current_account_id()|EXECUTE",
  "influx_verification_definer|function|influx.current_account_role()|EXECUTE",
  "influx_verification_definer|function|influx.has_aal2()|EXECUTE",
  "influx_verification_definer|function|verification.check_internal_comment(text)|EXECUTE",
  "influx_verification_definer|function|verification.check_observed_figures(bigint,integer,bigint,integer)|EXECUTE",
  "influx_verification_definer|function|verification.check_observed_period(date,date)|EXECUTE",
  "influx_verification_definer|function|verification.compare_request_figures(uuid,text,bigint,integer,bigint,integer)|EXECUTE",
  "influx_verification_definer|function|verification.extend_request_claim(uuid)|EXECUTE",
  "influx_verification_definer|function|verification.force_release_request_claim(uuid,text)|EXECUTE",
  "influx_verification_definer|function|verification.grant_account_verified(uuid,text,text,text,text,text)|EXECUTE",
  "influx_verification_definer|function|verification.grant_audience_verified(uuid,text,bigint,integer,bigint,integer,date,date,text,text)|EXECUTE",
  "influx_verification_definer|function|verification.grant_brand_verified(uuid,text,text,text,text,uuid,text)|EXECUTE",
  "influx_verification_definer|function|verification.lock_held_request(uuid,uuid)|EXECUTE",
  // 0228 (L2F commit 02, L2ES-2): the one normalisation of a handle, SECURITY INVOKER, same owner
  "influx_verification_definer|function|verification.normalize_handle(text)|EXECUTE",
  "influx_verification_definer|function|verification.open_request(uuid)|EXECUTE",
  "influx_verification_definer|function|verification.queue_decision(uuid,uuid,boolean)|EXECUTE",
  "influx_verification_definer|function|verification.read_evidence(uuid)|EXECUTE",
  "influx_verification_definer|function|verification.read_request_dossier(uuid)|EXECUTE",
  "influx_verification_definer|function|verification.reexamine_request(uuid,text,text)|EXECUTE",
  "influx_verification_definer|function|verification.reject_request(uuid,text,text,text,text)|EXECUTE",
  "influx_verification_definer|function|verification.release_request(uuid)|EXECUTE",
  "influx_verification_definer|function|verification.request_review_token(uuid)|EXECUTE",
  "influx_verification_definer|function|verification.require_agent(boolean)|EXECUTE",
  "influx_verification_definer|function|verification.set_registry_source(uuid,text,text,date,boolean)|EXECUTE",
  "influx_verification_definer|function|verification.add_registry_source(text,text,text,text,date,boolean)|EXECUTE",
  "influx_verification_definer|schema|audit|USAGE",
  "influx_verification_definer|schema|backoffice|USAGE",
  "influx_verification_definer|schema|identity|USAGE",
  "influx_verification_definer|schema|influx|USAGE",
  "influx_verification_definer|schema|leads|USAGE",
  "influx_verification_definer|schema|profiles|USAGE",
  "influx_verification_definer|schema|verification|USAGE",
  // 0225 (L2E commit 09, modele §1 point 4, §4 "Dérivation"): the derivation reads the observed
  // figures of an audience badge (never its handle nor the declared values) and the engagement
  // bounds; the audience grant historises the observed figures and calls the derivation.
  "influx_identity_definer|column|reference.engagement_bands.code|SELECT",
  "influx_identity_definer|column|reference.engagement_bands.max_rate_bp|SELECT",
  "influx_identity_definer|column|reference.engagement_bands.min_rate_bp|SELECT",
  "influx_identity_definer|column|reference.engagement_bands.retired_at|SELECT",
  "influx_identity_definer|column|verification.badges.observed_avg_comments|SELECT",
  "influx_identity_definer|column|verification.badges.observed_engagement_bp|SELECT",
  "influx_identity_definer|column|verification.badges.observed_followers|SELECT",
  "influx_identity_definer|column|verification.badges.observed_posts_last_30_days|SELECT",
  "influx_verification_definer|column|profiles.creator_network_metrics_history.account_id|INSERT",
  "influx_verification_definer|column|profiles.creator_network_metrics_history.avg_comments_per_post|INSERT",
  "influx_verification_definer|column|profiles.creator_network_metrics_history.confirmed|INSERT",
  "influx_verification_definer|column|profiles.creator_network_metrics_history.figures_source|INSERT",
  "influx_verification_definer|column|profiles.creator_network_metrics_history.followers_count|INSERT",
  "influx_verification_definer|column|profiles.creator_network_metrics_history.network_code|INSERT",
  "influx_verification_definer|column|profiles.creator_network_metrics_history.posts_last_30_days|INSERT",
  "influx_verification_definer|column|profiles.creator_network_metrics_history.recorded_by_account_id|INSERT",
  "influx_verification_definer|column|profiles.creator_network_metrics_history.social_account_id|INSERT",
  "influx_verification_definer|function|profiles.refresh_creator_public_network(uuid)|EXECUTE",
  // 0226 (L2E commit 10, fiche invariant 16, 03 P7 clause « L2E »): influx_privacy_definer reads
  // what the export restitutes of the requests, the badges and the internal block (never a code, a
  // finding, an agent, the internal comment, a declared value at a decision, a key nor a checksum);
  // on an erased account only: withdraws and empties the requests, deletes the codes, revokes and
  // empties the badges (0459: every official one without its findings), puts the evidence to
  // purging, deletes the internal block.
  "influx_privacy_definer|column|profiles.advertiser_internal_details.account_id|SELECT",
  "influx_privacy_definer|column|profiles.advertiser_internal_details.created_at|SELECT",
  "influx_privacy_definer|column|profiles.advertiser_internal_details.legal_name|SELECT",
  "influx_privacy_definer|column|profiles.advertiser_internal_details.registration_country_code|SELECT",
  "influx_privacy_definer|column|profiles.advertiser_internal_details.registration_number|SELECT",
  "influx_privacy_definer|column|profiles.advertiser_internal_details.updated_at|SELECT",
  "influx_privacy_definer|column|verification.badges.account_id|SELECT",
  "influx_privacy_definer|column|verification.badges.declared_comments_at_decision|UPDATE",
  "influx_privacy_definer|column|verification.badges.declared_engagement_bp_at_decision|UPDATE",
  "influx_privacy_definer|column|verification.badges.declared_followers_at_decision|UPDATE",
  "influx_privacy_definer|column|verification.badges.declared_posts_at_decision|UPDATE",
  "influx_privacy_definer|column|verification.badges.evidence_source|SELECT",
  "influx_privacy_definer|column|verification.badges.expires_at|SELECT",
  "influx_privacy_definer|column|verification.badges.findings_erased_at|UPDATE",
  "influx_privacy_definer|column|verification.badges.granted_at|SELECT",
  "influx_privacy_definer|column|verification.badges.id|SELECT",
  "influx_privacy_definer|column|verification.badges.level|SELECT",
  "influx_privacy_definer|column|verification.badges.network_code|SELECT",
  "influx_privacy_definer|column|verification.badges.observed_avg_comments|SELECT,UPDATE",
  "influx_privacy_definer|column|verification.badges.observed_engagement_bp|SELECT,UPDATE",
  "influx_privacy_definer|column|verification.badges.observed_followers|SELECT,UPDATE",
  "influx_privacy_definer|column|verification.badges.observed_handle_at_decision|UPDATE",
  "influx_privacy_definer|column|verification.badges.observed_period_end|SELECT,UPDATE",
  "influx_privacy_definer|column|verification.badges.observed_period_start|SELECT,UPDATE",
  "influx_privacy_definer|column|verification.badges.observed_platform_account_ref|UPDATE",
  "influx_privacy_definer|column|verification.badges.observed_posts_last_30_days|SELECT,UPDATE",
  "influx_privacy_definer|column|verification.badges.revocation_reason_code|SELECT,UPDATE",
  "influx_privacy_definer|column|verification.badges.revoked_at|SELECT,UPDATE",
  "influx_privacy_definer|column|verification.badges.state|SELECT,UPDATE",
  "influx_privacy_definer|column|verification.evidence_files.account_id|SELECT",
  "influx_privacy_definer|column|verification.evidence_files.purge_requested_at|UPDATE",
  "influx_privacy_definer|column|verification.evidence_files.state|SELECT,UPDATE",
  "influx_privacy_definer|column|verification.ownership_codes.account_id|SELECT",
  "influx_privacy_definer|column|verification.verification_requests.account_id|SELECT",
  "influx_privacy_definer|column|verification.verification_requests.cancelled_at|SELECT,UPDATE",
  "influx_privacy_definer|column|verification.verification_requests.claim_expires_at|UPDATE",
  "influx_privacy_definer|column|verification.verification_requests.claimed_at|UPDATE",
  "influx_privacy_definer|column|verification.verification_requests.claimed_by_account_id|UPDATE",
  "influx_privacy_definer|column|verification.verification_requests.closed_at|SELECT,UPDATE",
  "influx_privacy_definer|column|verification.verification_requests.created_at|SELECT",
  "influx_privacy_definer|column|verification.verification_requests.decided_at|SELECT",
  "influx_privacy_definer|column|verification.verification_requests.id|SELECT",
  "influx_privacy_definer|column|verification.verification_requests.internal_comment|UPDATE",
  "influx_privacy_definer|column|verification.verification_requests.level|SELECT",
  "influx_privacy_definer|column|verification.verification_requests.member_message|SELECT,UPDATE",
  "influx_privacy_definer|column|verification.verification_requests.network_code|SELECT",
  "influx_privacy_definer|column|verification.verification_requests.population|SELECT",
  "influx_privacy_definer|column|verification.verification_requests.rejection_reason_code|SELECT",
  "influx_privacy_definer|column|verification.verification_requests.status|SELECT,UPDATE",
  "influx_privacy_definer|column|verification.verification_requests.submitted_at|SELECT",
  "influx_privacy_definer|schema|verification|USAGE",
  "influx_privacy_definer|table|profiles.advertiser_internal_details|DELETE",
  "influx_privacy_definer|table|verification.ownership_codes|DELETE",
  // 0227 (L2E commit 16, fiche invariants 14 and 17, modele §4 "Outbox"): the worker's reads of the
  // verification e-mails and of the badge level of a Brevo contact. influx_leads_definer reads named
  // columns of the requests, the codes (never the code) and the badges (never a figure, a handle nor
  // an agent), its policies limited to an account not erased; nothing on the evidence, the registry
  // sources, the reasons nor the internal block of a brand (06 RG48).
  "influx_leads_definer|column|verification.badges.account_id|SELECT",
  "influx_leads_definer|column|verification.badges.evidence_source|SELECT",
  "influx_leads_definer|column|verification.badges.expires_at|SELECT",
  "influx_leads_definer|column|verification.badges.granted_at|SELECT",
  "influx_leads_definer|column|verification.badges.level|SELECT",
  "influx_leads_definer|column|verification.badges.network_code|SELECT",
  "influx_leads_definer|column|verification.badges.request_id|SELECT",
  "influx_leads_definer|column|verification.badges.state|SELECT",
  "influx_leads_definer|column|verification.ownership_codes.account_id|SELECT",
  "influx_leads_definer|column|verification.ownership_codes.expires_at|SELECT",
  "influx_leads_definer|column|verification.ownership_codes.id|SELECT",
  "influx_leads_definer|column|verification.ownership_codes.kind|SELECT",
  "influx_leads_definer|column|verification.ownership_codes.request_id|SELECT",
  "influx_leads_definer|column|verification.ownership_codes.revoked_at|SELECT",
  "influx_leads_definer|column|verification.verification_requests.account_id|SELECT",
  "influx_leads_definer|column|verification.verification_requests.id|SELECT",
  "influx_leads_definer|column|verification.verification_requests.level|SELECT",
  "influx_leads_definer|column|verification.verification_requests.member_message|SELECT",
  "influx_leads_definer|column|verification.verification_requests.network_code|SELECT",
  "influx_leads_definer|column|verification.verification_requests.population|SELECT",
  "influx_leads_definer|column|verification.verification_requests.rejection_reason_code|SELECT",
  "influx_leads_definer|column|verification.verification_requests.status|SELECT",
  "influx_leads_definer|function|leads.read_brevo_verification_email(bigint,text)|EXECUTE",
  "influx_leads_definer|function|leads.read_verified_badge(bigint,text)|EXECUTE",
  "influx_leads_definer|schema|verification|USAGE",
  "influx_worker|function|leads.read_brevo_verification_email(bigint,text)|EXECUTE",
  "influx_worker|function|leads.read_verified_badge(bigint,text)|EXECUTE",
  // 0236 (L2F commit 12, l2f/modele.md §4 "Outbox", fiche invariants 10 and 12): the worker's read of the
  // eight e-mails of the life of the badge. influx_leads_definer reads named columns of the withdrawal
  // requests (request, badge, account, reason, message), the disputes (never the creator's text, the
  // deciders, the lock nor the comment), the identifier reviews (never a handle) and the two
  // parameters it names (badge_grace_days, dispute_window_days); nothing for influx_advertiser.
  "influx_leads_definer|column|backoffice.operational_settings.key|SELECT",
  "influx_leads_definer|column|backoffice.operational_settings.value|SELECT",
  "influx_leads_definer|column|verification.badge_revocation_requests.account_id|SELECT",
  "influx_leads_definer|column|verification.badge_revocation_requests.badge_id|SELECT",
  "influx_leads_definer|column|verification.badge_revocation_requests.dual_control_request_id|SELECT",
  "influx_leads_definer|column|verification.badge_revocation_requests.member_message|SELECT",
  "influx_leads_definer|column|verification.badge_revocation_requests.reason_code|SELECT",
  "influx_leads_definer|column|verification.badges.dispute_id|SELECT",
  "influx_leads_definer|column|verification.badges.id|SELECT",
  "influx_leads_definer|column|verification.badges.revocation_request_id|SELECT",
  "influx_leads_definer|column|verification.disputes.account_id|SELECT",
  "influx_leads_definer|column|verification.disputes.badge_id|SELECT",
  "influx_leads_definer|column|verification.disputes.id|SELECT",
  "influx_leads_definer|column|verification.disputes.level|SELECT",
  "influx_leads_definer|column|verification.disputes.member_message|SELECT",
  "influx_leads_definer|column|verification.disputes.network_code|SELECT",
  "influx_leads_definer|column|verification.disputes.outcome_reason_code|SELECT",
  "influx_leads_definer|column|verification.disputes.request_id|SELECT",
  "influx_leads_definer|column|verification.disputes.state|SELECT",
  "influx_leads_definer|column|verification.identifier_change_reviews.account_id|SELECT",
  "influx_leads_definer|column|verification.identifier_change_reviews.id|SELECT",
  "influx_leads_definer|column|verification.identifier_change_reviews.network_code|SELECT",
  "influx_leads_definer|column|verification.identifier_change_reviews.state|SELECT",
  "influx_leads_definer|function|leads.read_brevo_badge_email(bigint,text)|EXECUTE",
  "influx_worker|function|leads.read_brevo_badge_email(bigint,text)|EXECUTE",
  // 0230 (L2F commit 05, l2f/modele.md §2, §3 "0230", fiche invariants 1, 10, 12): the daily task
  // badge_lifecycle. influx_maintenance_definer reads the state and dates of the badges (never a
  // handle, a figure, a reference nor an agent), writes their state and reminder and erases their
  // findings after the retention; reads the id of a network line; deletes the purged evidence rows
  // and the codes of a closed request; empties its texts without reading them; executes the
  // derivation of a line.
  "influx_maintenance_definer|column|profiles.creator_social_accounts.id|SELECT",
  "influx_maintenance_definer|column|verification.badges.account_id|SELECT",
  "influx_maintenance_definer|column|verification.badges.declared_comments_at_decision|UPDATE",
  "influx_maintenance_definer|column|verification.badges.declared_engagement_bp_at_decision|UPDATE",
  "influx_maintenance_definer|column|verification.badges.declared_followers_at_decision|UPDATE",
  "influx_maintenance_definer|column|verification.badges.declared_posts_at_decision|UPDATE",
  "influx_maintenance_definer|column|verification.badges.ended_at|SELECT",
  "influx_maintenance_definer|column|verification.badges.expires_at|SELECT",
  "influx_maintenance_definer|column|verification.badges.findings_erased_at|SELECT,UPDATE",
  "influx_maintenance_definer|column|verification.badges.id|SELECT",
  "influx_maintenance_definer|column|verification.badges.level|SELECT",
  "influx_maintenance_definer|column|verification.badges.observed_avg_comments|UPDATE",
  "influx_maintenance_definer|column|verification.badges.observed_engagement_bp|UPDATE",
  "influx_maintenance_definer|column|verification.badges.observed_followers|UPDATE",
  "influx_maintenance_definer|column|verification.badges.observed_handle_at_decision|UPDATE",
  "influx_maintenance_definer|column|verification.badges.observed_period_end|UPDATE",
  "influx_maintenance_definer|column|verification.badges.observed_period_start|UPDATE",
  "influx_maintenance_definer|column|verification.badges.observed_platform_account_ref|UPDATE",
  "influx_maintenance_definer|column|verification.badges.observed_posts_last_30_days|UPDATE",
  "influx_maintenance_definer|column|verification.badges.reminder_sent_at|SELECT,UPDATE",
  "influx_maintenance_definer|column|verification.badges.social_account_id|SELECT",
  "influx_maintenance_definer|column|verification.badges.state|SELECT,UPDATE",
  "influx_maintenance_definer|column|verification.ownership_codes.id|SELECT",
  "influx_maintenance_definer|column|verification.verification_requests.internal_comment|UPDATE",
  "influx_maintenance_definer|column|verification.verification_requests.member_message|UPDATE",
  "influx_maintenance_definer|function|ops.purge_verification_findings(uuid,smallint)|EXECUTE",
  "influx_maintenance_definer|function|ops.queue_badge_change(uuid,uuid,text,boolean)|EXECUTE",
  "influx_maintenance_definer|function|ops.run_badge_lifecycle(uuid,smallint)|EXECUTE",
  "influx_maintenance_definer|function|profiles.refresh_creator_public_network(uuid)|EXECUTE",
  "influx_maintenance_definer|table|verification.evidence_files|DELETE",
  "influx_maintenance_definer|table|verification.ownership_codes|DELETE",
  "influx_worker|function|ops.purge_verification_findings(uuid,smallint)|EXECUTE",
  "influx_worker|function|ops.run_badge_lifecycle(uuid,smallint)|EXECUTE",
  // 0231 (L2F commit 06, l2f/modele.md point 4, §3 "0231", fiche invariants 3, 10): the withdrawal
  // under 2V. Three wrappers of influx_identity_definer (open, consume, status of a 2V of
  // verification.revoke_badge only), EXECUTE for influx_verification_definer ONLY: no right of it
  // on backoffice.dual_control_requests. influx_verification_definer reads the reasons and their
  // levels, writes the request of a withdrawal and its execution, withdraws a holding badge; four
  // functions for influx_agent and influx_admin (read_badge_revocation and revoke_badge refuse
  // the agent).
  "influx_admin|function|verification.read_account_badges(uuid)|EXECUTE",
  "influx_admin|function|verification.read_badge_revocation(uuid)|EXECUTE",
  "influx_admin|function|verification.request_badge_revocation(uuid,text,text)|EXECUTE",
  "influx_admin|function|verification.revoke_badge(uuid,uuid,uuid,text)|EXECUTE",
  "influx_agent|function|verification.read_account_badges(uuid)|EXECUTE",
  "influx_agent|function|verification.read_badge_revocation(uuid)|EXECUTE",
  "influx_agent|function|verification.request_badge_revocation(uuid,text,text)|EXECUTE",
  "influx_agent|function|verification.revoke_badge(uuid,uuid,uuid,text)|EXECUTE",
  "influx_identity_definer|function|backoffice.consume_dual_control_for(uuid,uuid,text,jsonb,text)|EXECUTE",
  "influx_identity_definer|function|backoffice.dual_control_status_for(uuid)|EXECUTE",
  "influx_identity_definer|function|backoffice.open_dual_control_for(text,jsonb,text)|EXECUTE",
  "influx_verification_definer|column|verification.badge_revocation_requests.account_id|INSERT,SELECT",
  "influx_verification_definer|column|verification.badge_revocation_requests.badge_id|INSERT,SELECT",
  "influx_verification_definer|column|verification.badge_revocation_requests.dual_control_request_id|INSERT,SELECT",
  "influx_verification_definer|column|verification.badge_revocation_requests.executed_at|SELECT,UPDATE",
  "influx_verification_definer|column|verification.badge_revocation_requests.executed_by_account_id|SELECT,UPDATE",
  "influx_verification_definer|column|verification.badge_revocation_requests.member_message|INSERT,SELECT",
  "influx_verification_definer|column|verification.badge_revocation_requests.reason_code|INSERT,SELECT",
  "influx_verification_definer|column|verification.badge_revocation_requests.requested_at|SELECT",
  "influx_verification_definer|column|verification.badge_revocation_requests.requested_by_account_id|INSERT,SELECT",
  "influx_verification_definer|column|verification.badges.ended_at|SELECT",
  "influx_verification_definer|column|verification.badges.revocation_reason_code|SELECT,UPDATE",
  "influx_verification_definer|column|verification.badges.revocation_request_id|SELECT,UPDATE",
  "influx_verification_definer|column|verification.badges.revoked_at|SELECT,UPDATE",
  "influx_verification_definer|column|verification.revocation_reasons.code|SELECT",
  "influx_verification_definer|column|verification.revocation_reasons.escalates_to_admin|SELECT",
  "influx_verification_definer|column|verification.revocation_reasons.is_active|SELECT",
  "influx_verification_definer|column|verification.revocation_reasons.levels|SELECT",
  "influx_verification_definer|column|verification.revocation_reasons.position|SELECT",
  "influx_verification_definer|column|verification.revocation_reasons.requires_member_message|SELECT",
  "influx_verification_definer|function|backoffice.consume_dual_control_for(uuid,uuid,text,jsonb,text)|EXECUTE",
  "influx_verification_definer|function|backoffice.dual_control_status_for(uuid)|EXECUTE",
  "influx_verification_definer|function|backoffice.open_dual_control_for(text,jsonb,text)|EXECUTE",
  "influx_verification_definer|function|verification.check_revocation_reason(verification.badge_level,text,text)|EXECUTE",
  "influx_verification_definer|function|verification.read_account_badges(uuid)|EXECUTE",
  "influx_verification_definer|function|verification.read_badge_revocation(uuid)|EXECUTE",
  "influx_verification_definer|function|verification.request_badge_revocation(uuid,text,text)|EXECUTE",
  "influx_verification_definer|function|verification.revoke_badge(uuid,uuid,uuid,text)|EXECUTE",
  // 0232 (L2F commit 07, l2f/modele.md §2, §3 "0232", fiche invariants 6, 8, 10): queue 5, the
  // contests. influx_creator reads his own contests (never the lock, an agent, the deadlines, the
  // deciders, the internal comment nor review_mode) and executes his door; agent and admin read
  // the two catalogues and queue 5 in aal2 and execute ten functions (force_release refuses the
  // agent). The creator owner reads the decider of a refusal and the 2V of a withdrawal, writes the
  // contest; the verification owner reads the finding of a withdrawn badge (copied by an
  // overturn), the break-glass flag (« autre personne »), writes the claim and the decision.
  "influx_admin|function|verification.extend_dispute_claim(uuid)|EXECUTE",
  "influx_admin|function|verification.force_release_dispute_claim(uuid,text)|EXECUTE",
  "influx_admin|function|verification.open_dispute(uuid)|EXECUTE",
  "influx_admin|function|verification.overturn_refusal_account(uuid,text,text,text,text,text)|EXECUTE",
  "influx_admin|function|verification.overturn_refusal_audience(uuid,text,bigint,integer,bigint,integer,date,date,text,text)|EXECUTE",
  "influx_admin|function|verification.overturn_revocation(uuid,text,text,text)|EXECUTE",
  "influx_admin|function|verification.read_dispute_dossier(uuid)|EXECUTE",
  "influx_admin|function|verification.read_dispute_evidence(uuid,uuid)|EXECUTE",
  "influx_admin|function|verification.release_dispute(uuid)|EXECUTE",
  "influx_admin|function|verification.uphold_dispute(uuid,text,text,text,text)|EXECUTE",
  "influx_admin|table|verification.dispute_outcome_reasons|SELECT",
  "influx_admin|table|verification.dispute_reasons|SELECT",
  "influx_admin|table|verification.disputes|SELECT",
  "influx_agent|function|verification.extend_dispute_claim(uuid)|EXECUTE",
  "influx_agent|function|verification.force_release_dispute_claim(uuid,text)|EXECUTE",
  "influx_agent|function|verification.open_dispute(uuid)|EXECUTE",
  "influx_agent|function|verification.overturn_refusal_account(uuid,text,text,text,text,text)|EXECUTE",
  "influx_agent|function|verification.overturn_refusal_audience(uuid,text,bigint,integer,bigint,integer,date,date,text,text)|EXECUTE",
  "influx_agent|function|verification.overturn_revocation(uuid,text,text,text)|EXECUTE",
  "influx_agent|function|verification.read_dispute_dossier(uuid)|EXECUTE",
  "influx_agent|function|verification.read_dispute_evidence(uuid,uuid)|EXECUTE",
  "influx_agent|function|verification.release_dispute(uuid)|EXECUTE",
  "influx_agent|function|verification.uphold_dispute(uuid,text,text,text,text)|EXECUTE",
  "influx_agent|table|verification.dispute_outcome_reasons|SELECT",
  "influx_agent|table|verification.dispute_reasons|SELECT",
  "influx_agent|table|verification.disputes|SELECT",
  "influx_creator_verification_definer|column|verification.badge_revocation_requests.account_id|SELECT",
  "influx_creator_verification_definer|column|verification.badge_revocation_requests.badge_id|SELECT",
  "influx_creator_verification_definer|column|verification.badge_revocation_requests.dual_control_request_id|SELECT",
  "influx_creator_verification_definer|column|verification.badge_revocation_requests.executed_at|SELECT",
  "influx_creator_verification_definer|column|verification.badge_revocation_requests.executed_by_account_id|SELECT",
  "influx_creator_verification_definer|column|verification.badge_revocation_requests.requested_by_account_id|SELECT",
  "influx_creator_verification_definer|column|verification.badges.id|SELECT",
  "influx_creator_verification_definer|column|verification.badges.network_code|SELECT",
  "influx_creator_verification_definer|column|verification.badges.revocation_request_id|SELECT",
  "influx_creator_verification_definer|column|verification.badges.revoked_at|SELECT",
  "influx_creator_verification_definer|column|verification.dispute_reasons.code|SELECT",
  "influx_creator_verification_definer|column|verification.dispute_reasons.is_active|SELECT",
  "influx_creator_verification_definer|column|verification.dispute_reasons.requires_text|SELECT",
  "influx_creator_verification_definer|column|verification.disputes.account_id|INSERT,SELECT",
  "influx_creator_verification_definer|column|verification.disputes.badge_id|INSERT,SELECT",
  "influx_creator_verification_definer|column|verification.disputes.id|SELECT",
  "influx_creator_verification_definer|column|verification.disputes.level|INSERT",
  "influx_creator_verification_definer|column|verification.disputes.network_code|INSERT",
  "influx_creator_verification_definer|column|verification.disputes.original_decider_ids|INSERT",
  "influx_creator_verification_definer|column|verification.disputes.reason_code|INSERT",
  "influx_creator_verification_definer|column|verification.disputes.request_id|INSERT,SELECT",
  "influx_creator_verification_definer|column|verification.disputes.text|INSERT",
  "influx_creator_verification_definer|column|verification.verification_requests.decided_by_account_id|SELECT",
  "influx_creator_verification_definer|function|verification.submit_own_dispute(uuid,uuid,text,text)|EXECUTE",
  // 0238 (L2F commit 14): the decisions a creator may still contest, read by his own door.
  "influx_creator_verification_definer|column|verification.badge_revocation_requests.member_message|SELECT",
  "influx_creator_verification_definer|column|verification.badge_revocation_requests.reason_code|SELECT",
  "influx_creator_verification_definer|column|verification.badges.revocation_reason_code|SELECT",
  "influx_creator_verification_definer|function|verification.read_own_contestable_decisions()|EXECUTE",
  "influx_creator|column|verification.disputes.account_id|SELECT",
  "influx_creator|column|verification.disputes.badge_id|SELECT",
  "influx_creator|column|verification.disputes.closed_at|SELECT",
  "influx_creator|column|verification.disputes.decided_at|SELECT",
  "influx_creator|column|verification.disputes.id|SELECT",
  "influx_creator|column|verification.disputes.level|SELECT",
  "influx_creator|column|verification.disputes.member_message|SELECT",
  "influx_creator|column|verification.disputes.network_code|SELECT",
  "influx_creator|column|verification.disputes.outcome_reason_code|SELECT",
  "influx_creator|column|verification.disputes.reason_code|SELECT",
  "influx_creator|column|verification.disputes.request_id|SELECT",
  "influx_creator|column|verification.disputes.state|SELECT",
  "influx_creator|column|verification.disputes.submitted_at|SELECT",
  "influx_creator|column|verification.disputes.text|SELECT",
  "influx_creator|column|verification.disputes.updated_at|SELECT",
  "influx_creator|column|verification.disputes.withdrawn_cause|SELECT",
  "influx_creator|function|verification.submit_own_dispute(uuid,uuid,text,text)|EXECUTE",
  "influx_creator|function|verification.read_own_contestable_decisions()|EXECUTE",
  "influx_verification_definer|column|identity.agent_profiles.is_break_glass|SELECT",
  "influx_verification_definer|column|verification.badges.declared_comments_at_decision|INSERT,SELECT,UPDATE",
  "influx_verification_definer|column|verification.badges.declared_engagement_bp_at_decision|INSERT,SELECT,UPDATE",
  "influx_verification_definer|column|verification.badges.declared_followers_at_decision|INSERT,SELECT,UPDATE",
  "influx_verification_definer|column|verification.badges.declared_posts_at_decision|INSERT,SELECT,UPDATE",
  "influx_verification_definer|column|verification.badges.dispute_id|INSERT,SELECT",
  "influx_verification_definer|column|verification.badges.evidence_source|INSERT,SELECT",
  "influx_verification_definer|column|verification.badges.findings_erased_at|SELECT,UPDATE",
  "influx_verification_definer|column|verification.badges.observed_avg_comments|INSERT,SELECT,UPDATE",
  "influx_verification_definer|column|verification.badges.observed_engagement_bp|INSERT,SELECT,UPDATE",
  "influx_verification_definer|column|verification.badges.observed_followers|INSERT,SELECT,UPDATE",
  "influx_verification_definer|column|verification.badges.observed_period_end|INSERT,SELECT,UPDATE",
  "influx_verification_definer|column|verification.badges.observed_period_start|INSERT,SELECT,UPDATE",
  "influx_verification_definer|column|verification.badges.observed_posts_last_30_days|INSERT,SELECT,UPDATE",
  "influx_verification_definer|column|verification.badges.registry_source_id|INSERT,SELECT",
  "influx_verification_definer|column|verification.dispute_outcome_reasons.code|SELECT",
  "influx_verification_definer|column|verification.dispute_outcome_reasons.is_active|SELECT",
  "influx_verification_definer|column|verification.dispute_outcome_reasons.outcome|SELECT",
  "influx_verification_definer|column|verification.dispute_outcome_reasons.requires_member_message|SELECT",
  "influx_verification_definer|column|verification.disputes.claim_expires_at|UPDATE",
  "influx_verification_definer|column|verification.disputes.claimed_at|UPDATE",
  "influx_verification_definer|column|verification.disputes.claimed_by_account_id|UPDATE",
  "influx_verification_definer|column|verification.disputes.closed_at|UPDATE",
  "influx_verification_definer|column|verification.disputes.decided_at|UPDATE",
  "influx_verification_definer|column|verification.disputes.decided_by_account_id|UPDATE",
  "influx_verification_definer|column|verification.disputes.forced_release_at|UPDATE",
  "influx_verification_definer|column|verification.disputes.forced_release_by_account_id|UPDATE",
  "influx_verification_definer|column|verification.disputes.forced_release_holder_account_id|UPDATE",
  "influx_verification_definer|column|verification.disputes.forced_release_reason_code|UPDATE",
  "influx_verification_definer|column|verification.disputes.internal_comment|UPDATE",
  "influx_verification_definer|column|verification.disputes.member_message|UPDATE",
  "influx_verification_definer|column|verification.disputes.outcome_reason_code|UPDATE",
  "influx_verification_definer|column|verification.disputes.review_mode|UPDATE",
  "influx_verification_definer|column|verification.disputes.state|UPDATE",
  "influx_verification_definer|column|verification.disputes.withdrawn_cause|UPDATE",
  "influx_verification_definer|column|verification.verification_requests.decided_by_account_id|SELECT,UPDATE",
  "influx_verification_definer|column|verification.verification_requests.member_message|SELECT,UPDATE",
  "influx_verification_definer|function|verification.close_dispute(uuid,uuid,uuid,verification.dispute_state,text,text,text,text,uuid)|EXECUTE",
  "influx_verification_definer|function|verification.dispute_other_reviewer_exists(uuid[])|EXECUTE",
  "influx_verification_definer|function|verification.dispute_review_token(uuid)|EXECUTE",
  "influx_verification_definer|function|verification.extend_dispute_claim(uuid)|EXECUTE",
  "influx_verification_definer|function|verification.force_release_dispute_claim(uuid,text)|EXECUTE",
  "influx_verification_definer|function|verification.gate_dispute_decision(uuid,uuid,text)|EXECUTE",
  "influx_verification_definer|function|verification.lock_held_dispute(uuid,uuid)|EXECUTE",
  "influx_verification_definer|function|verification.open_dispute(uuid)|EXECUTE",
  "influx_verification_definer|function|verification.overturn_refusal_account(uuid,text,text,text,text,text)|EXECUTE",
  "influx_verification_definer|function|verification.overturn_refusal_audience(uuid,text,bigint,integer,bigint,integer,date,date,text,text)|EXECUTE",
  "influx_verification_definer|function|verification.overturn_revocation(uuid,text,text,text)|EXECUTE",
  "influx_verification_definer|function|verification.read_dispute_dossier(uuid)|EXECUTE",
  "influx_verification_definer|function|verification.read_dispute_evidence(uuid,uuid)|EXECUTE",
  "influx_verification_definer|function|verification.release_dispute(uuid)|EXECUTE",
  "influx_verification_definer|function|verification.uphold_dispute(uuid,text,text,text,text)|EXECUTE",
  "influx_verification_definer|function|verification.withdraw_superseded_disputes()|EXECUTE",
  "influx_verification_definer|table|verification.disputes|SELECT",
  // 0233 (L2F commit 08, l2f/modele.md §2, §3 "0233", fiche invariants 7, 8, 10, 12): queue 6,
  // the identifier changes. Agent and admin read queue 6 in aal2 and execute seven functions
  // (force_release refuses the agent); no member reads it. The creator owner (the triggers of the
  // line) reads the handle of the badge at the decision, opens, updates and withdraws the entries of
  // the caller's lines, withdraws the open contests of a deleted line, executes the normalisation of
  // 0228 (granted by its owner); the verification owner claims, decides, withdraws on an ended badge.
  "influx_admin|function|verification.confirm_identifier_change(uuid,text,text,text)|EXECUTE",
  "influx_admin|function|verification.extend_identifier_change_claim(uuid)|EXECUTE",
  "influx_admin|function|verification.force_release_identifier_change_claim(uuid,text)|EXECUTE",
  "influx_admin|function|verification.open_identifier_change(uuid)|EXECUTE",
  "influx_admin|function|verification.read_identifier_change_dossier(uuid)|EXECUTE",
  "influx_admin|function|verification.release_identifier_change(uuid)|EXECUTE",
  "influx_admin|function|verification.require_identifier_proof(uuid,text,text)|EXECUTE",
  "influx_admin|table|verification.identifier_change_reviews|SELECT",
  "influx_agent|function|verification.confirm_identifier_change(uuid,text,text,text)|EXECUTE",
  "influx_agent|function|verification.extend_identifier_change_claim(uuid)|EXECUTE",
  "influx_agent|function|verification.force_release_identifier_change_claim(uuid,text)|EXECUTE",
  "influx_agent|function|verification.open_identifier_change(uuid)|EXECUTE",
  "influx_agent|function|verification.read_identifier_change_dossier(uuid)|EXECUTE",
  "influx_agent|function|verification.release_identifier_change(uuid)|EXECUTE",
  "influx_agent|function|verification.require_identifier_proof(uuid,text,text)|EXECUTE",
  "influx_agent|table|verification.identifier_change_reviews|SELECT",
  "influx_creator_verification_definer|column|verification.badges.observed_handle_at_decision|SELECT",
  "influx_creator_verification_definer|column|verification.disputes.claim_expires_at|UPDATE",
  "influx_creator_verification_definer|column|verification.disputes.claimed_at|UPDATE",
  "influx_creator_verification_definer|column|verification.disputes.claimed_by_account_id|UPDATE",
  "influx_creator_verification_definer|column|verification.disputes.closed_at|UPDATE",
  "influx_creator_verification_definer|column|verification.disputes.state|SELECT,UPDATE",
  "influx_creator_verification_definer|column|verification.disputes.withdrawn_cause|UPDATE",
  "influx_creator_verification_definer|column|verification.identifier_change_reviews.account_id|INSERT,SELECT",
  "influx_creator_verification_definer|column|verification.identifier_change_reviews.badge_id|INSERT,SELECT",
  "influx_creator_verification_definer|column|verification.identifier_change_reviews.change_count|SELECT,UPDATE",
  "influx_creator_verification_definer|column|verification.identifier_change_reviews.claim_expires_at|UPDATE",
  "influx_creator_verification_definer|column|verification.identifier_change_reviews.claimed_at|UPDATE",
  "influx_creator_verification_definer|column|verification.identifier_change_reviews.claimed_by_account_id|UPDATE",
  "influx_creator_verification_definer|column|verification.identifier_change_reviews.closed_at|UPDATE",
  "influx_creator_verification_definer|column|verification.identifier_change_reviews.decided_at|SELECT",
  "influx_creator_verification_definer|column|verification.identifier_change_reviews.id|SELECT",
  "influx_creator_verification_definer|column|verification.identifier_change_reviews.last_changed_at|UPDATE",
  "influx_creator_verification_definer|column|verification.identifier_change_reviews.network_code|INSERT",
  "influx_creator_verification_definer|column|verification.identifier_change_reviews.new_handle|INSERT,UPDATE",
  "influx_creator_verification_definer|column|verification.identifier_change_reviews.observed_handle|SELECT",
  "influx_creator_verification_definer|column|verification.identifier_change_reviews.previous_handle|INSERT,SELECT",
  "influx_creator_verification_definer|column|verification.identifier_change_reviews.social_account_id|INSERT,SELECT",
  "influx_creator_verification_definer|column|verification.identifier_change_reviews.state|SELECT,UPDATE",
  "influx_creator_verification_definer|column|verification.identifier_change_reviews.withdrawn_cause|UPDATE",
  "influx_creator_verification_definer|function|verification.normalize_handle(text)|EXECUTE",
  "influx_creator_verification_definer|function|verification.track_identifier_change()|EXECUTE",
  "influx_creator_verification_definer|function|verification.withdraw_entries_of_line()|EXECUTE",
  "influx_verification_definer|column|verification.identifier_change_reviews.claim_expires_at|UPDATE",
  "influx_verification_definer|column|verification.identifier_change_reviews.claimed_at|UPDATE",
  "influx_verification_definer|column|verification.identifier_change_reviews.claimed_by_account_id|UPDATE",
  "influx_verification_definer|column|verification.identifier_change_reviews.closed_at|UPDATE",
  "influx_verification_definer|column|verification.identifier_change_reviews.decided_at|UPDATE",
  "influx_verification_definer|column|verification.identifier_change_reviews.decided_by_account_id|UPDATE",
  "influx_verification_definer|column|verification.identifier_change_reviews.forced_release_at|UPDATE",
  "influx_verification_definer|column|verification.identifier_change_reviews.forced_release_by_account_id|UPDATE",
  "influx_verification_definer|column|verification.identifier_change_reviews.forced_release_holder_account_id|UPDATE",
  "influx_verification_definer|column|verification.identifier_change_reviews.forced_release_reason_code|UPDATE",
  "influx_verification_definer|column|verification.identifier_change_reviews.internal_comment|UPDATE",
  "influx_verification_definer|column|verification.identifier_change_reviews.observed_handle|UPDATE",
  "influx_verification_definer|column|verification.identifier_change_reviews.state|UPDATE",
  "influx_verification_definer|column|verification.identifier_change_reviews.withdrawn_cause|UPDATE",
  "influx_verification_definer|function|verification.confirm_identifier_change(uuid,text,text,text)|EXECUTE",
  "influx_verification_definer|function|verification.extend_identifier_change_claim(uuid)|EXECUTE",
  "influx_verification_definer|function|verification.force_release_identifier_change_claim(uuid,text)|EXECUTE",
  "influx_verification_definer|function|verification.gate_identifier_change_decision(uuid,uuid,text)|EXECUTE",
  "influx_verification_definer|function|verification.guard_audience_identifier()|EXECUTE",
  "influx_verification_definer|function|verification.identifier_change_review_token(uuid)|EXECUTE",
  "influx_verification_definer|function|verification.lock_held_identifier_change(uuid,uuid)|EXECUTE",
  "influx_verification_definer|function|verification.open_identifier_change(uuid)|EXECUTE",
  "influx_verification_definer|function|verification.read_identifier_change_dossier(uuid)|EXECUTE",
  "influx_verification_definer|function|verification.release_identifier_change(uuid)|EXECUTE",
  "influx_verification_definer|function|verification.require_identifier_proof(uuid,text,text)|EXECUTE",
  "influx_verification_definer|function|verification.restore_reconfirmed_audience()|EXECUTE",
  "influx_verification_definer|function|verification.withdraw_identifier_reviews()|EXECUTE",
  "influx_verification_definer|table|verification.identifier_change_reviews|SELECT",
  // 0234 (L2F commit 09, l2f/modele.md §2, §6; D83 A + A-bis; fiche invariants 9, 10): the
  // verification opened by an agent. Agent and admin read the reasons of an opening in aal2 and
  // execute the opening and the A-bis grant. The verification owner creates the draft through the
  // helper of 0222 (granted by its owner, with the code generator), makes it pending (the delay of
  // queue 4), writes the origin once, draws and revokes a code, writes a missing brand block, reads
  // the reasons and the consumer mailboxes; the identity owner reads the verification instant of the
  // login address for identity.login_domain_of(), executed by the verification owner only.
  // 0239 (L2F commit 20, D83 A): what the opening offers on an account (the lines of a creator, the
  // brand): one read of the verification owner, EXECUTE for agent and admin, nothing for a member role.
  "influx_admin|function|verification.read_account_openings(uuid)|EXECUTE",
  "influx_agent|function|verification.read_account_openings(uuid)|EXECUTE",
  "influx_verification_definer|function|verification.read_account_openings(uuid)|EXECUTE",
  "influx_admin|function|verification.grant_brand_verified_by_login(uuid,text,uuid,text)|EXECUTE",
  "influx_admin|function|verification.open_request_for_member(uuid,uuid,verification.badge_level,text,text,text,text,text)|EXECUTE",
  "influx_admin|table|verification.opening_reasons|SELECT",
  "influx_agent|function|verification.grant_brand_verified_by_login(uuid,text,uuid,text)|EXECUTE",
  "influx_agent|function|verification.open_request_for_member(uuid,uuid,verification.badge_level,text,text,text,text,text)|EXECUTE",
  "influx_agent|table|verification.opening_reasons|SELECT",
  "influx_identity_definer|function|identity.login_domain_of(uuid)|EXECUTE",
  "influx_verification_definer|column|backoffice.sla_policies.business_hours|SELECT",
  "influx_verification_definer|column|backoffice.sla_policies.escalate_after_minutes|SELECT",
  "influx_verification_definer|column|backoffice.sla_policies.is_active|SELECT",
  "influx_verification_definer|column|backoffice.sla_policies.queue_code|SELECT",
  "influx_verification_definer|column|backoffice.sla_policies.target_decision_minutes|SELECT",
  "influx_verification_definer|column|verification.consumer_email_domains.domain|SELECT",
  "influx_verification_definer|column|verification.opening_reasons.code|SELECT",
  "influx_verification_definer|column|verification.opening_reasons.is_active|SELECT",
  "influx_verification_definer|column|verification.opening_reasons.requires_comment|SELECT",
  "influx_verification_definer|column|verification.verification_requests.opened_by_account_id|SELECT,UPDATE",
  "influx_verification_definer|column|verification.verification_requests.opened_by|SELECT,UPDATE",
  "influx_verification_definer|column|verification.verification_requests.opening_comment|SELECT,UPDATE",
  "influx_verification_definer|column|verification.verification_requests.opening_reason_code|SELECT,UPDATE",
  "influx_verification_definer|function|backoffice.business_deadline(text,timestamp with time zone,integer)|EXECUTE",
  "influx_verification_definer|function|identity.login_domain_of(uuid)|EXECUTE",
  "influx_verification_definer|function|verification.grant_brand_verified_by_login(uuid,text,uuid,text)|EXECUTE",
  "influx_verification_definer|function|verification.login_address_ineligibility(uuid,text)|EXECUTE",
  "influx_verification_definer|function|verification.new_ownership_code()|EXECUTE",
  "influx_verification_definer|function|verification.open_request_for_member(uuid,uuid,verification.badge_level,text,text,text,text,text)|EXECUTE",
  "influx_verification_definer|function|verification.open_request_of(uuid,uuid,text,verification.badge_level)|EXECUTE",
  // 0235 (L2F commit 10, l2f/modele.md §3 "0235", fiche invariants 12 to 14): the data of L2F in the
  // export, the erasure and the retention. influx_privacy_definer reads the origin of a request (never
  // the agent nor his comment), the message of an executed withdrawal, the contests (never a decider,
  // the lock, the deadlines, review_mode nor the internal comment) and the entries of queue 6 (never
  // the previous handle, the handle the agent read, an agent nor the internal comment); on an erased
  // account only, empties their texts and withdraws the open ones. influx_maintenance_definer empties
  // the same texts after the retention without reading them.
  "influx_maintenance_definer|column|verification.badge_revocation_requests.dual_control_request_id|SELECT",
  "influx_maintenance_definer|column|verification.badge_revocation_requests.executed_at|SELECT",
  "influx_maintenance_definer|column|verification.badge_revocation_requests.member_message|UPDATE",
  "influx_maintenance_definer|column|verification.badge_revocation_requests.requested_at|SELECT",
  "influx_maintenance_definer|column|verification.badge_revocation_requests.texts_erased_at|SELECT,UPDATE",
  "influx_maintenance_definer|column|verification.disputes.closed_at|SELECT",
  "influx_maintenance_definer|column|verification.disputes.id|SELECT",
  "influx_maintenance_definer|column|verification.disputes.internal_comment|UPDATE",
  "influx_maintenance_definer|column|verification.disputes.member_message|UPDATE",
  "influx_maintenance_definer|column|verification.disputes.text|UPDATE",
  "influx_maintenance_definer|column|verification.disputes.texts_erased_at|SELECT,UPDATE",
  "influx_maintenance_definer|column|verification.identifier_change_reviews.closed_at|SELECT",
  "influx_maintenance_definer|column|verification.identifier_change_reviews.id|SELECT",
  "influx_maintenance_definer|column|verification.identifier_change_reviews.internal_comment|UPDATE",
  "influx_maintenance_definer|column|verification.identifier_change_reviews.new_handle|UPDATE",
  "influx_maintenance_definer|column|verification.identifier_change_reviews.observed_handle|UPDATE",
  "influx_maintenance_definer|column|verification.identifier_change_reviews.previous_handle|UPDATE",
  "influx_maintenance_definer|column|verification.identifier_change_reviews.texts_erased_at|SELECT,UPDATE",
  "influx_maintenance_definer|column|verification.verification_requests.opening_comment|UPDATE",
  "influx_privacy_definer|column|verification.badge_revocation_requests.account_id|SELECT",
  "influx_privacy_definer|column|verification.badge_revocation_requests.badge_id|SELECT",
  "influx_privacy_definer|column|verification.badge_revocation_requests.dual_control_request_id|SELECT",
  "influx_privacy_definer|column|verification.badge_revocation_requests.executed_at|SELECT",
  "influx_privacy_definer|column|verification.badge_revocation_requests.member_message|SELECT,UPDATE",
  "influx_privacy_definer|column|verification.badge_revocation_requests.texts_erased_at|SELECT,UPDATE",
  "influx_privacy_definer|column|verification.badges.revocation_request_id|SELECT",
  "influx_privacy_definer|column|verification.disputes.account_id|SELECT",
  "influx_privacy_definer|column|verification.disputes.badge_id|SELECT",
  "influx_privacy_definer|column|verification.disputes.claim_expires_at|UPDATE",
  "influx_privacy_definer|column|verification.disputes.claimed_at|UPDATE",
  "influx_privacy_definer|column|verification.disputes.claimed_by_account_id|UPDATE",
  "influx_privacy_definer|column|verification.disputes.closed_at|SELECT,UPDATE",
  "influx_privacy_definer|column|verification.disputes.decided_at|SELECT",
  "influx_privacy_definer|column|verification.disputes.id|SELECT",
  "influx_privacy_definer|column|verification.disputes.internal_comment|UPDATE",
  "influx_privacy_definer|column|verification.disputes.level|SELECT",
  "influx_privacy_definer|column|verification.disputes.member_message|SELECT,UPDATE",
  "influx_privacy_definer|column|verification.disputes.network_code|SELECT",
  "influx_privacy_definer|column|verification.disputes.outcome_reason_code|SELECT",
  "influx_privacy_definer|column|verification.disputes.reason_code|SELECT",
  "influx_privacy_definer|column|verification.disputes.request_id|SELECT",
  "influx_privacy_definer|column|verification.disputes.state|SELECT,UPDATE",
  "influx_privacy_definer|column|verification.disputes.submitted_at|SELECT",
  "influx_privacy_definer|column|verification.disputes.text|SELECT,UPDATE",
  "influx_privacy_definer|column|verification.disputes.texts_erased_at|SELECT,UPDATE",
  "influx_privacy_definer|column|verification.disputes.withdrawn_cause|SELECT,UPDATE",
  "influx_privacy_definer|column|verification.identifier_change_reviews.account_id|SELECT",
  "influx_privacy_definer|column|verification.identifier_change_reviews.change_count|SELECT",
  "influx_privacy_definer|column|verification.identifier_change_reviews.claim_expires_at|UPDATE",
  "influx_privacy_definer|column|verification.identifier_change_reviews.claimed_at|UPDATE",
  "influx_privacy_definer|column|verification.identifier_change_reviews.claimed_by_account_id|UPDATE",
  "influx_privacy_definer|column|verification.identifier_change_reviews.closed_at|SELECT,UPDATE",
  "influx_privacy_definer|column|verification.identifier_change_reviews.created_at|SELECT",
  "influx_privacy_definer|column|verification.identifier_change_reviews.decided_at|SELECT",
  "influx_privacy_definer|column|verification.identifier_change_reviews.id|SELECT",
  "influx_privacy_definer|column|verification.identifier_change_reviews.internal_comment|UPDATE",
  "influx_privacy_definer|column|verification.identifier_change_reviews.last_changed_at|SELECT",
  "influx_privacy_definer|column|verification.identifier_change_reviews.network_code|SELECT",
  "influx_privacy_definer|column|verification.identifier_change_reviews.new_handle|SELECT,UPDATE",
  "influx_privacy_definer|column|verification.identifier_change_reviews.observed_handle|UPDATE",
  "influx_privacy_definer|column|verification.identifier_change_reviews.previous_handle|UPDATE",
  "influx_privacy_definer|column|verification.identifier_change_reviews.state|SELECT,UPDATE",
  "influx_privacy_definer|column|verification.identifier_change_reviews.texts_erased_at|SELECT,UPDATE",
  "influx_privacy_definer|column|verification.identifier_change_reviews.withdrawn_cause|SELECT,UPDATE",
  "influx_privacy_definer|column|verification.verification_requests.opened_by|SELECT",
  "influx_privacy_definer|column|verification.verification_requests.opening_comment|UPDATE",
  "influx_privacy_definer|column|verification.verification_requests.opening_reason_code|SELECT",
  // 0242 (L2G commit 02, l2g/modele.md §2, §3 "0242", fiche invariants 1, 14, 16): the portfolio.
  // The creator reads his visuals (never the lock, the agent, the deadlines, the comment nor the
  // checksum) and his statements, and executes the six deposit doors; agent and admin read queue 3
  // in aal2 (never the key) and the grid. influx_creator_profile_definer (new owner of the doors)
  // reads and writes the caller's own visuals, his quota and usage of the bucket, the delay of queue
  // 3 and the retention, the creator role rows (a former creator); influx_maintenance_definer purges
  // the uploads left, the refused and withdrawn visuals at their date. Nothing for influx_advertiser
  // nor influx_identity_definer.
  "influx_admin|column|profiles.portfolio_items.account_id|SELECT",
  "influx_admin|column|profiles.portfolio_items.brand_declaration_id|SELECT",
  "influx_admin|column|profiles.portfolio_items.byte_size|SELECT",
  "influx_admin|column|profiles.portfolio_items.caption|SELECT",
  "influx_admin|column|profiles.portfolio_items.checksum|SELECT",
  "influx_admin|column|profiles.portfolio_items.claim_expires_at|SELECT",
  "influx_admin|column|profiles.portfolio_items.claimed_at|SELECT",
  "influx_admin|column|profiles.portfolio_items.claimed_by_account_id|SELECT",
  "influx_admin|column|profiles.portfolio_items.created_at|SELECT",
  "influx_admin|column|profiles.portfolio_items.decided_at|SELECT",
  "influx_admin|column|profiles.portfolio_items.decided_by_account_id|SELECT",
  "influx_admin|column|profiles.portfolio_items.display_order|SELECT",
  "influx_admin|column|profiles.portfolio_items.escalate_at|SELECT",
  "influx_admin|column|profiles.portfolio_items.exif_stripped|SELECT",
  "influx_admin|column|profiles.portfolio_items.forced_release_at|SELECT",
  "influx_admin|column|profiles.portfolio_items.forced_release_by_account_id|SELECT",
  "influx_admin|column|profiles.portfolio_items.forced_release_holder_account_id|SELECT",
  "influx_admin|column|profiles.portfolio_items.forced_release_reason_code|SELECT",
  "influx_admin|column|profiles.portfolio_items.height|SELECT",
  "influx_admin|column|profiles.portfolio_items.id|SELECT",
  "influx_admin|column|profiles.portfolio_items.internal_comment|SELECT",
  "influx_admin|column|profiles.portfolio_items.last_purge_attempt_at|SELECT",
  "influx_admin|column|profiles.portfolio_items.purge_attempts|SELECT",
  "influx_admin|column|profiles.portfolio_items.purge_requested_at|SELECT",
  "influx_admin|column|profiles.portfolio_items.purged_at|SELECT",
  "influx_admin|column|profiles.portfolio_items.received_bytes|SELECT",
  "influx_admin|column|profiles.portfolio_items.rejection_reason_code|SELECT",
  "influx_admin|column|profiles.portfolio_items.replaces_item_id|SELECT",
  "influx_admin|column|profiles.portfolio_items.retention_due_at|SELECT",
  "influx_admin|column|profiles.portfolio_items.sla_breached|SELECT",
  "influx_admin|column|profiles.portfolio_items.sla_due_at|SELECT",
  "influx_admin|column|profiles.portfolio_items.state|SELECT",
  "influx_admin|column|profiles.portfolio_items.stored_at|SELECT",
  "influx_admin|column|profiles.portfolio_items.updated_at|SELECT",
  "influx_admin|column|profiles.portfolio_items.width|SELECT",
  "influx_admin|column|profiles.portfolio_items.withdrawn_at|SELECT",
  "influx_admin|table|profiles.portfolio_brand_declarations|SELECT",
  "influx_admin|table|profiles.portfolio_rejection_reasons|SELECT",
  "influx_agent|column|profiles.portfolio_items.account_id|SELECT",
  "influx_agent|column|profiles.portfolio_items.brand_declaration_id|SELECT",
  "influx_agent|column|profiles.portfolio_items.byte_size|SELECT",
  "influx_agent|column|profiles.portfolio_items.caption|SELECT",
  "influx_agent|column|profiles.portfolio_items.checksum|SELECT",
  "influx_agent|column|profiles.portfolio_items.claim_expires_at|SELECT",
  "influx_agent|column|profiles.portfolio_items.claimed_at|SELECT",
  "influx_agent|column|profiles.portfolio_items.claimed_by_account_id|SELECT",
  "influx_agent|column|profiles.portfolio_items.created_at|SELECT",
  "influx_agent|column|profiles.portfolio_items.decided_at|SELECT",
  "influx_agent|column|profiles.portfolio_items.decided_by_account_id|SELECT",
  "influx_agent|column|profiles.portfolio_items.display_order|SELECT",
  "influx_agent|column|profiles.portfolio_items.escalate_at|SELECT",
  "influx_agent|column|profiles.portfolio_items.exif_stripped|SELECT",
  "influx_agent|column|profiles.portfolio_items.forced_release_at|SELECT",
  "influx_agent|column|profiles.portfolio_items.forced_release_by_account_id|SELECT",
  "influx_agent|column|profiles.portfolio_items.forced_release_holder_account_id|SELECT",
  "influx_agent|column|profiles.portfolio_items.forced_release_reason_code|SELECT",
  "influx_agent|column|profiles.portfolio_items.height|SELECT",
  "influx_agent|column|profiles.portfolio_items.id|SELECT",
  "influx_agent|column|profiles.portfolio_items.internal_comment|SELECT",
  "influx_agent|column|profiles.portfolio_items.last_purge_attempt_at|SELECT",
  "influx_agent|column|profiles.portfolio_items.purge_attempts|SELECT",
  "influx_agent|column|profiles.portfolio_items.purge_requested_at|SELECT",
  "influx_agent|column|profiles.portfolio_items.purged_at|SELECT",
  "influx_agent|column|profiles.portfolio_items.received_bytes|SELECT",
  "influx_agent|column|profiles.portfolio_items.rejection_reason_code|SELECT",
  "influx_agent|column|profiles.portfolio_items.replaces_item_id|SELECT",
  "influx_agent|column|profiles.portfolio_items.retention_due_at|SELECT",
  "influx_agent|column|profiles.portfolio_items.sla_breached|SELECT",
  "influx_agent|column|profiles.portfolio_items.sla_due_at|SELECT",
  "influx_agent|column|profiles.portfolio_items.state|SELECT",
  "influx_agent|column|profiles.portfolio_items.stored_at|SELECT",
  "influx_agent|column|profiles.portfolio_items.updated_at|SELECT",
  "influx_agent|column|profiles.portfolio_items.width|SELECT",
  "influx_agent|column|profiles.portfolio_items.withdrawn_at|SELECT",
  "influx_agent|table|profiles.portfolio_brand_declarations|SELECT",
  "influx_agent|table|profiles.portfolio_rejection_reasons|SELECT",
  "influx_creator_profile_definer|column|backoffice.operational_settings.key|SELECT",
  "influx_creator_profile_definer|column|backoffice.operational_settings.value|SELECT",
  "influx_creator_profile_definer|column|backoffice.sla_policies.business_hours|SELECT",
  "influx_creator_profile_definer|column|backoffice.sla_policies.escalate_after_minutes|SELECT",
  "influx_creator_profile_definer|column|backoffice.sla_policies.is_active|SELECT",
  "influx_creator_profile_definer|column|backoffice.sla_policies.queue_code|SELECT",
  "influx_creator_profile_definer|column|backoffice.sla_policies.target_decision_minutes|SELECT",
  "influx_creator_profile_definer|column|identity.account_roles.account_id|SELECT",
  "influx_creator_profile_definer|column|identity.account_roles.role|SELECT",
  "influx_creator_profile_definer|column|identity.accounts.id|SELECT",
  "influx_creator_profile_definer|column|identity.accounts.status|SELECT",
  "influx_creator_profile_definer|column|profiles.creator_public_profiles.account_id|SELECT",
  "influx_creator_profile_definer|column|profiles.portfolio_items.account_id|INSERT,SELECT",
  "influx_creator_profile_definer|column|profiles.portfolio_items.byte_size|SELECT,UPDATE",
  "influx_creator_profile_definer|column|profiles.portfolio_items.checksum|SELECT,UPDATE",
  "influx_creator_profile_definer|column|profiles.portfolio_items.created_at|SELECT",
  "influx_creator_profile_definer|column|profiles.portfolio_items.display_order|SELECT,UPDATE",
  "influx_creator_profile_definer|column|profiles.portfolio_items.exif_stripped|UPDATE",
  "influx_creator_profile_definer|column|profiles.portfolio_items.height|UPDATE",
  "influx_creator_profile_definer|column|profiles.portfolio_items.id|SELECT",
  "influx_creator_profile_definer|column|profiles.portfolio_items.object_key|SELECT",
  "influx_creator_profile_definer|column|profiles.portfolio_items.received_bytes|INSERT,SELECT",
  "influx_creator_profile_definer|column|profiles.portfolio_items.replaces_item_id|INSERT,SELECT",
  "influx_creator_profile_definer|column|profiles.portfolio_items.state|SELECT,UPDATE",
  "influx_creator_profile_definer|column|profiles.portfolio_items.stored_at|SELECT,UPDATE",
  "influx_creator_profile_definer|column|profiles.portfolio_items.width|UPDATE",
  "influx_creator_profile_definer|column|profiles.storage_daily_usage.account_id|INSERT,SELECT",
  "influx_creator_profile_definer|column|profiles.storage_daily_usage.bucket_id|INSERT,SELECT",
  "influx_creator_profile_definer|column|profiles.storage_daily_usage.received_bytes|SELECT,UPDATE",
  "influx_creator_profile_definer|column|profiles.storage_daily_usage.upload_count|SELECT,UPDATE",
  "influx_creator_profile_definer|column|profiles.storage_daily_usage.usage_day|INSERT,SELECT",
  "influx_creator_profile_definer|column|profiles.storage_quotas.bucket_id|SELECT",
  "influx_creator_profile_definer|column|profiles.storage_quotas.max_bytes_per_day|SELECT",
  "influx_creator_profile_definer|column|profiles.storage_quotas.max_uploads_per_day|SELECT",
  "influx_creator_profile_definer|function|audit.append(text,text,uuid,jsonb)|EXECUTE",
  "influx_creator_profile_definer|function|backoffice.business_deadline(text,timestamp with time zone,integer)|EXECUTE",
  "influx_creator_profile_definer|function|influx.current_account_id()|EXECUTE",
  "influx_creator_profile_definer|function|influx.current_account_role()|EXECUTE",
  "influx_creator_profile_definer|function|profiles.begin_portfolio_upload(integer,uuid)|EXECUTE",
  "influx_creator_profile_definer|function|profiles.deposited_portfolio_count(uuid)|EXECUTE",
  "influx_creator_profile_definer|function|profiles.discard_portfolio_upload(uuid)|EXECUTE",
  "influx_creator_profile_definer|function|profiles.fail_portfolio_upload(uuid)|EXECUTE",
  "influx_creator_profile_definer|function|profiles.remove_own_portfolio_item(uuid)|EXECUTE",
  "influx_creator_profile_definer|function|profiles.reorder_own_portfolio(uuid[])|EXECUTE",
  "influx_creator_profile_definer|function|profiles.store_portfolio_item(uuid,integer,integer,integer,text)|EXECUTE",
  "influx_creator_profile_definer|function|profiles.withdraw_portfolio_of_former_creator()|EXECUTE",
  "influx_creator_profile_definer|schema|audit|USAGE",
  "influx_creator_profile_definer|schema|backoffice|USAGE",
  "influx_creator_profile_definer|schema|identity|USAGE",
  "influx_creator_profile_definer|schema|influx|USAGE",
  "influx_creator_profile_definer|schema|profiles|USAGE",
  "influx_creator_profile_definer|table|profiles.portfolio_items|DELETE",
  "influx_creator|column|profiles.portfolio_items.account_id|SELECT",
  "influx_creator|column|profiles.portfolio_items.brand_declaration_id|SELECT",
  "influx_creator|column|profiles.portfolio_items.byte_size|SELECT",
  "influx_creator|column|profiles.portfolio_items.caption|SELECT",
  "influx_creator|column|profiles.portfolio_items.created_at|SELECT",
  "influx_creator|column|profiles.portfolio_items.decided_at|SELECT",
  "influx_creator|column|profiles.portfolio_items.display_order|SELECT",
  "influx_creator|column|profiles.portfolio_items.exif_stripped|SELECT",
  "influx_creator|column|profiles.portfolio_items.height|SELECT",
  "influx_creator|column|profiles.portfolio_items.id|SELECT",
  "influx_creator|column|profiles.portfolio_items.object_key|SELECT",
  "influx_creator|column|profiles.portfolio_items.purged_at|SELECT",
  "influx_creator|column|profiles.portfolio_items.received_bytes|SELECT",
  "influx_creator|column|profiles.portfolio_items.rejection_reason_code|SELECT",
  "influx_creator|column|profiles.portfolio_items.replaces_item_id|SELECT",
  "influx_creator|column|profiles.portfolio_items.retention_due_at|SELECT",
  "influx_creator|column|profiles.portfolio_items.state|SELECT",
  "influx_creator|column|profiles.portfolio_items.stored_at|SELECT",
  "influx_creator|column|profiles.portfolio_items.updated_at|SELECT",
  "influx_creator|column|profiles.portfolio_items.width|SELECT",
  "influx_creator|column|profiles.portfolio_items.withdrawn_at|SELECT",
  "influx_creator|function|profiles.begin_portfolio_upload(integer,uuid)|EXECUTE",
  "influx_creator|function|profiles.discard_portfolio_upload(uuid)|EXECUTE",
  "influx_creator|function|profiles.fail_portfolio_upload(uuid)|EXECUTE",
  "influx_creator|function|profiles.remove_own_portfolio_item(uuid)|EXECUTE",
  "influx_creator|function|profiles.reorder_own_portfolio(uuid[])|EXECUTE",
  "influx_creator|function|profiles.store_portfolio_item(uuid,integer,integer,integer,text)|EXECUTE",
  "influx_creator|table|profiles.portfolio_brand_declarations|SELECT",
  "influx_maintenance_definer|column|profiles.portfolio_items.created_at|SELECT",
  "influx_maintenance_definer|column|profiles.portfolio_items.id|SELECT",
  "influx_maintenance_definer|column|profiles.portfolio_items.last_purge_attempt_at|SELECT,UPDATE",
  "influx_maintenance_definer|column|profiles.portfolio_items.object_key|SELECT",
  "influx_maintenance_definer|column|profiles.portfolio_items.purge_attempts|SELECT,UPDATE",
  "influx_maintenance_definer|column|profiles.portfolio_items.purge_requested_at|SELECT",
  "influx_maintenance_definer|column|profiles.portfolio_items.retention_due_at|SELECT",
  "influx_maintenance_definer|column|profiles.portfolio_items.state|SELECT,UPDATE",
  // 0243 (L2G commit 03, l2g/modele §2, §3 "0243", §3 bis, fiche invariants 7 to 9, 16): the
  // submission and the regime of a published creator profile. The creator reads his entries of queue
  // 2 (never the lock, the agent, the deadlines nor the comment) and his revisions, executes the five
  // doors, writes is_searchable (RG8) and no longer the score (L2DS-4); agent and admin read queue 2
  // and the grid of RG96 in aal2. influx_creator_profile_definer reads what the rules read on the
  // caller's own rows, stores the score, opens the entry, writes the revisions, the caption and the
  // statement of RG83, lead.updated. Nothing for influx_advertiser nor influx_identity_definer.
  "influx_admin|table|profiles.creator_field_revisions|SELECT",
  "influx_admin|table|profiles.creator_rejection_reasons|SELECT",
  "influx_admin|table|profiles.creator_review_entries|SELECT",
  "influx_agent|table|profiles.creator_field_revisions|SELECT",
  "influx_agent|table|profiles.creator_rejection_reasons|SELECT",
  "influx_agent|table|profiles.creator_review_entries|SELECT",
  "influx_creator_profile_definer|column|leads.outbox_events.destination|INSERT",
  "influx_creator_profile_definer|column|leads.outbox_events.event_id|INSERT",
  "influx_creator_profile_definer|column|leads.outbox_events.event_type|INSERT",
  "influx_creator_profile_definer|column|leads.outbox_events.idempotency_key|INSERT",
  "influx_creator_profile_definer|column|leads.outbox_events.payload|INSERT",
  "influx_creator_profile_definer|column|leads.outbox_events.priority|INSERT",
  "influx_creator_profile_definer|column|leads.outbox_events.subject_key|INSERT",
  "influx_creator_profile_definer|column|profiles.creator_audience_ages.account_id|SELECT",
  "influx_creator_profile_definer|column|profiles.creator_audience_ages.age_band_code|SELECT",
  "influx_creator_profile_definer|column|profiles.creator_audience_ages.share_percent|SELECT",
  "influx_creator_profile_definer|column|profiles.creator_audience_ages.social_account_id|SELECT",
  "influx_creator_profile_definer|column|profiles.creator_audience_countries.account_id|SELECT",
  "influx_creator_profile_definer|column|profiles.creator_audience_countries.country_code|SELECT",
  "influx_creator_profile_definer|column|profiles.creator_audience_countries.share_percent|SELECT",
  "influx_creator_profile_definer|column|profiles.creator_audience_countries.slot|SELECT",
  "influx_creator_profile_definer|column|profiles.creator_audience_countries.social_account_id|SELECT",
  "influx_creator_profile_definer|column|profiles.creator_audience_genders.account_id|SELECT",
  "influx_creator_profile_definer|column|profiles.creator_audience_genders.gender_code|SELECT",
  "influx_creator_profile_definer|column|profiles.creator_audience_genders.share_percent|SELECT",
  "influx_creator_profile_definer|column|profiles.creator_audience_genders.social_account_id|SELECT",
  "influx_creator_profile_definer|column|profiles.creator_field_revisions.account_id|INSERT,SELECT",
  "influx_creator_profile_definer|column|profiles.creator_field_revisions.closed_at|UPDATE",
  "influx_creator_profile_definer|column|profiles.creator_field_revisions.creator_review_entry_id|INSERT,SELECT",
  "influx_creator_profile_definer|column|profiles.creator_field_revisions.field_code|INSERT,SELECT",
  "influx_creator_profile_definer|column|profiles.creator_field_revisions.id|SELECT",
  "influx_creator_profile_definer|column|profiles.creator_field_revisions.proposed_value|INSERT,SELECT",
  "influx_creator_profile_definer|column|profiles.creator_field_revisions.row_key|INSERT,SELECT",
  "influx_creator_profile_definer|column|profiles.creator_field_revisions.status|SELECT,UPDATE",
  "influx_creator_profile_definer|column|profiles.creator_formats.account_id|SELECT",
  "influx_creator_profile_definer|column|profiles.creator_formats.format_code|SELECT",
  "influx_creator_profile_definer|column|profiles.creator_identities.account_id|SELECT",
  "influx_creator_profile_definer|column|profiles.creator_identities.completeness_percent|SELECT,UPDATE",
  "influx_creator_profile_definer|column|profiles.creator_public_networks.account_id|SELECT",
  "influx_creator_profile_definer|column|profiles.creator_public_networks.listed_at|SELECT",
  "influx_creator_profile_definer|column|profiles.creator_public_networks.social_account_id|SELECT",
  "influx_creator_profile_definer|column|profiles.creator_public_profiles.availability_band|SELECT",
  "influx_creator_profile_definer|column|profiles.creator_public_profiles.bio|SELECT",
  "influx_creator_profile_definer|column|profiles.creator_public_profiles.headline|SELECT",
  "influx_creator_profile_definer|column|profiles.creator_public_profiles.max_exclusivity_band|SELECT",
  "influx_creator_profile_definer|column|profiles.creator_public_profiles.primary_topic_code|SELECT",
  "influx_creator_profile_definer|column|profiles.creator_public_profiles.residence_country_code|SELECT",
  "influx_creator_profile_definer|column|profiles.creator_public_profiles.status|SELECT,UPDATE",
  "influx_creator_profile_definer|column|profiles.creator_public_profiles.travel_scope|SELECT",
  "influx_creator_profile_definer|column|profiles.creator_publication_languages.account_id|SELECT",
  "influx_creator_profile_definer|column|profiles.creator_publication_languages.language_code|SELECT",
  "influx_creator_profile_definer|column|profiles.creator_publication_languages.slot|SELECT",
  "influx_creator_profile_definer|column|profiles.creator_review_entries.account_id|INSERT,SELECT",
  "influx_creator_profile_definer|column|profiles.creator_review_entries.closed_at|UPDATE",
  "influx_creator_profile_definer|column|profiles.creator_review_entries.id|SELECT",
  "influx_creator_profile_definer|column|profiles.creator_review_entries.kind|INSERT,SELECT",
  "influx_creator_profile_definer|column|profiles.creator_review_entries.state|SELECT,UPDATE",
  "influx_creator_profile_definer|column|profiles.creator_social_accounts.account_id|SELECT",
  "influx_creator_profile_definer|column|profiles.creator_social_accounts.avg_comments_per_post|SELECT",
  "influx_creator_profile_definer|column|profiles.creator_social_accounts.avg_reach_per_post|SELECT",
  "influx_creator_profile_definer|column|profiles.creator_social_accounts.created_at|SELECT",
  "influx_creator_profile_definer|column|profiles.creator_social_accounts.figures_measured_at|SELECT",
  "influx_creator_profile_definer|column|profiles.creator_social_accounts.followers_count|SELECT",
  "influx_creator_profile_definer|column|profiles.creator_social_accounts.handle|SELECT",
  "influx_creator_profile_definer|column|profiles.creator_social_accounts.id|SELECT",
  "influx_creator_profile_definer|column|profiles.creator_social_accounts.is_primary|SELECT",
  "influx_creator_profile_definer|column|profiles.creator_social_accounts.network_code|SELECT",
  "influx_creator_profile_definer|column|profiles.creator_social_accounts.posts_last_30_days|SELECT",
  "influx_creator_profile_definer|column|profiles.creator_social_accounts.profile_url|SELECT",
  "influx_creator_profile_definer|column|profiles.creator_tones.account_id|SELECT",
  "influx_creator_profile_definer|column|profiles.creator_tones.slot|SELECT",
  "influx_creator_profile_definer|column|profiles.creator_tones.tone_code|SELECT",
  "influx_creator_profile_definer|column|profiles.creator_topics.account_id|SELECT",
  "influx_creator_profile_definer|column|profiles.creator_topics.slot|SELECT",
  "influx_creator_profile_definer|column|profiles.creator_topics.topic_code|SELECT",
  "influx_creator_profile_definer|column|profiles.creator_usage_rights.account_id|SELECT",
  "influx_creator_profile_definer|column|profiles.creator_usage_rights.inclusion|SELECT",
  "influx_creator_profile_definer|column|profiles.creator_usage_rights.usage_right_code|SELECT",
  "influx_creator_profile_definer|column|profiles.moderated_fields.code|SELECT",
  "influx_creator_profile_definer|column|profiles.moderated_fields.is_active|SELECT",
  "influx_creator_profile_definer|column|profiles.moderated_fields.profile_kind|SELECT",
  "influx_creator_profile_definer|column|profiles.portfolio_brand_declarations.account_id|INSERT,SELECT",
  "influx_creator_profile_definer|column|profiles.portfolio_brand_declarations.caption|INSERT",
  "influx_creator_profile_definer|column|profiles.portfolio_brand_declarations.id|SELECT",
  "influx_creator_profile_definer|column|profiles.portfolio_brand_declarations.portfolio_item_id|INSERT,SELECT",
  "influx_creator_profile_definer|column|profiles.portfolio_brand_declarations.statement_key|INSERT",
  "influx_creator_profile_definer|column|profiles.portfolio_items.brand_declaration_id|SELECT,UPDATE",
  "influx_creator_profile_definer|column|profiles.portfolio_items.caption|SELECT,UPDATE",
  "influx_creator_profile_definer|column|verification.badges.account_id|SELECT",
  "influx_creator_profile_definer|column|verification.badges.level|SELECT",
  "influx_creator_profile_definer|column|verification.badges.social_account_id|SELECT",
  "influx_creator_profile_definer|column|verification.badges.state|SELECT",
  "influx_creator_profile_definer|column|verification.verification_requests.account_id|SELECT",
  "influx_creator_profile_definer|column|verification.verification_requests.population|SELECT",
  "influx_creator_profile_definer|column|verification.verification_requests.status|SELECT",
  "influx_creator_profile_definer|column|verification.verification_requests.submitted_at|SELECT",
  "influx_creator_profile_definer|function|profiles.creator_completeness_percent(jsonb)|EXECUTE",
  "influx_creator_profile_definer|function|profiles.creator_missing_required_fields(jsonb)|EXECUTE",
  "influx_creator_profile_definer|function|profiles.creator_moderated_field_is_active(text)|EXECUTE",
  "influx_creator_profile_definer|function|profiles.creator_profile_input(uuid)|EXECUTE",
  "influx_creator_profile_definer|function|profiles.record_own_creator_profile_change()|EXECUTE",
  "influx_creator_profile_definer|function|profiles.refuse_creator_role_removal()|EXECUTE",
  "influx_creator_profile_definer|function|profiles.set_own_portfolio_caption(uuid,text,boolean)|EXECUTE",
  "influx_creator_profile_definer|function|profiles.submit_own_creator_profile()|EXECUTE",
  "influx_creator_profile_definer|function|profiles.submit_own_creator_revision(text,text,jsonb)|EXECUTE",
  "influx_creator_profile_definer|function|profiles.trimmed_char_length(text)|EXECUTE",
  "influx_creator_profile_definer|function|profiles.withdraw_creator_revisions_of_line()|EXECUTE",
  "influx_creator_profile_definer|schema|leads|USAGE",
  "influx_creator_profile_definer|schema|verification|USAGE",
  "influx_creator|column|profiles.creator_public_profiles.is_searchable|UPDATE",
  "influx_creator|column|profiles.creator_review_entries.account_id|SELECT",
  "influx_creator|column|profiles.creator_review_entries.closed_at|SELECT",
  "influx_creator|column|profiles.creator_review_entries.created_at|SELECT",
  "influx_creator|column|profiles.creator_review_entries.decided_at|SELECT",
  "influx_creator|column|profiles.creator_review_entries.id|SELECT",
  "influx_creator|column|profiles.creator_review_entries.kind|SELECT",
  "influx_creator|column|profiles.creator_review_entries.member_message|SELECT",
  "influx_creator|column|profiles.creator_review_entries.rejection_reason_code|SELECT",
  "influx_creator|column|profiles.creator_review_entries.state|SELECT",
  "influx_creator|column|profiles.creator_review_entries.updated_at|SELECT",
  "influx_creator|function|profiles.creator_moderated_field_is_active(text)|EXECUTE",
  "influx_creator|function|profiles.record_own_creator_profile_change()|EXECUTE",
  "influx_creator|function|profiles.set_own_portfolio_caption(uuid,text,boolean)|EXECUTE",
  // 0344 (RUH commit 11, S-5: one path): profiles.submit_own_creator_profile() withdrawn from the
  // creator; the submission goes through verification.submit_own_profile_and_requests() (below)
  "influx_creator|function|profiles.submit_own_creator_revision(text,text,jsonb)|EXECUTE",
  "influx_creator|table|profiles.creator_field_revisions|SELECT",
  // 0244 (L2G commit 04, l2g/modele §3 "0244", fiche invariants 5, 7, 8, 10, 11): the claims and the
  // decisions of queues 2 and 3. Agent and admin execute the fourteen functions (aal2 checked inside);
  // influx_moderation_definer owns them and their six helpers, reads what the token and the rules read
  // (other accounts only), applies the revisions (headline, bio, handle, URL, listing, caption), writes
  // the state, the claim and the decision of an entry or a visual, stores the score. Nothing for
  // influx_advertiser nor influx_identity_definer.
  "influx_admin|function|profiles.approve_portfolio_item(uuid,text,text)|EXECUTE",
  "influx_admin|function|profiles.extend_creator_review_claim(uuid)|EXECUTE",
  "influx_admin|function|profiles.extend_portfolio_item_claim(uuid)|EXECUTE",
  "influx_admin|function|profiles.force_release_creator_review_claim(uuid,text)|EXECUTE",
  "influx_admin|function|profiles.force_release_portfolio_item_claim(uuid,text)|EXECUTE",
  "influx_admin|function|profiles.open_creator_review_entry(uuid)|EXECUTE",
  "influx_admin|function|profiles.open_portfolio_item(uuid)|EXECUTE",
  "influx_admin|function|profiles.publish_creator_review_entry(uuid,text,text)|EXECUTE",
  "influx_admin|function|profiles.read_creator_review_portfolio_item(uuid,uuid)|EXECUTE",
  "influx_admin|function|profiles.read_portfolio_item_for_review(uuid)|EXECUTE",
  "influx_admin|function|profiles.reject_creator_review_entry(uuid,text,text,text,text)|EXECUTE",
  "influx_admin|function|profiles.reject_portfolio_item(uuid,text,text,text)|EXECUTE",
  "influx_admin|function|profiles.release_creator_review_entry(uuid)|EXECUTE",
  "influx_admin|function|profiles.release_portfolio_item(uuid)|EXECUTE",
  "influx_agent|function|profiles.approve_portfolio_item(uuid,text,text)|EXECUTE",
  "influx_agent|function|profiles.extend_creator_review_claim(uuid)|EXECUTE",
  "influx_agent|function|profiles.extend_portfolio_item_claim(uuid)|EXECUTE",
  "influx_agent|function|profiles.force_release_creator_review_claim(uuid,text)|EXECUTE",
  "influx_agent|function|profiles.force_release_portfolio_item_claim(uuid,text)|EXECUTE",
  "influx_agent|function|profiles.open_creator_review_entry(uuid)|EXECUTE",
  "influx_agent|function|profiles.open_portfolio_item(uuid)|EXECUTE",
  "influx_agent|function|profiles.publish_creator_review_entry(uuid,text,text)|EXECUTE",
  "influx_agent|function|profiles.read_creator_review_portfolio_item(uuid,uuid)|EXECUTE",
  "influx_agent|function|profiles.read_portfolio_item_for_review(uuid)|EXECUTE",
  "influx_agent|function|profiles.reject_creator_review_entry(uuid,text,text,text,text)|EXECUTE",
  "influx_agent|function|profiles.reject_portfolio_item(uuid,text,text,text)|EXECUTE",
  "influx_agent|function|profiles.release_creator_review_entry(uuid)|EXECUTE",
  "influx_agent|function|profiles.release_portfolio_item(uuid)|EXECUTE",
  "influx_moderation_definer|column|profiles.creator_audience_ages.account_id|SELECT",
  "influx_moderation_definer|column|profiles.creator_audience_ages.age_band_code|SELECT",
  "influx_moderation_definer|column|profiles.creator_audience_ages.share_percent|SELECT",
  "influx_moderation_definer|column|profiles.creator_audience_ages.social_account_id|SELECT",
  "influx_moderation_definer|column|profiles.creator_audience_countries.account_id|SELECT",
  "influx_moderation_definer|column|profiles.creator_audience_countries.country_code|SELECT",
  "influx_moderation_definer|column|profiles.creator_audience_countries.share_percent|SELECT",
  "influx_moderation_definer|column|profiles.creator_audience_countries.slot|SELECT",
  "influx_moderation_definer|column|profiles.creator_audience_countries.social_account_id|SELECT",
  "influx_moderation_definer|column|profiles.creator_audience_genders.account_id|SELECT",
  "influx_moderation_definer|column|profiles.creator_audience_genders.gender_code|SELECT",
  "influx_moderation_definer|column|profiles.creator_audience_genders.share_percent|SELECT",
  "influx_moderation_definer|column|profiles.creator_audience_genders.social_account_id|SELECT",
  "influx_moderation_definer|column|profiles.creator_field_revisions.account_id|SELECT",
  "influx_moderation_definer|column|profiles.creator_field_revisions.closed_at|UPDATE",
  "influx_moderation_definer|column|profiles.creator_field_revisions.creator_review_entry_id|SELECT",
  "influx_moderation_definer|column|profiles.creator_field_revisions.field_code|SELECT",
  "influx_moderation_definer|column|profiles.creator_field_revisions.id|SELECT",
  "influx_moderation_definer|column|profiles.creator_field_revisions.proposed_value|SELECT",
  "influx_moderation_definer|column|profiles.creator_field_revisions.row_key|SELECT",
  "influx_moderation_definer|column|profiles.creator_field_revisions.status|SELECT,UPDATE",
  "influx_moderation_definer|column|profiles.creator_formats.account_id|SELECT",
  "influx_moderation_definer|column|profiles.creator_formats.format_code|SELECT",
  "influx_moderation_definer|column|profiles.creator_identities.account_id|SELECT",
  "influx_moderation_definer|column|profiles.creator_identities.completeness_percent|SELECT,UPDATE",
  "influx_moderation_definer|column|profiles.creator_public_networks.account_id|SELECT",
  "influx_moderation_definer|column|profiles.creator_public_networks.listed_at|SELECT,UPDATE",
  "influx_moderation_definer|column|profiles.creator_public_networks.social_account_id|SELECT",
  "influx_moderation_definer|column|profiles.creator_public_profiles.accepts_non_monetary|SELECT",
  "influx_moderation_definer|column|profiles.creator_public_profiles.account_id|SELECT",
  "influx_moderation_definer|column|profiles.creator_public_profiles.availability_band|SELECT",
  "influx_moderation_definer|column|profiles.creator_public_profiles.bio|SELECT,UPDATE",
  "influx_moderation_definer|column|profiles.creator_public_profiles.collaboration_experience_band|SELECT",
  "influx_moderation_definer|column|profiles.creator_public_profiles.delivery_lead_band|SELECT",
  "influx_moderation_definer|column|profiles.creator_public_profiles.headline|SELECT,UPDATE",
  "influx_moderation_definer|column|profiles.creator_public_profiles.max_exclusivity_band|SELECT",
  "influx_moderation_definer|column|profiles.creator_public_profiles.primary_topic_code|SELECT",
  "influx_moderation_definer|column|profiles.creator_public_profiles.published_at|SELECT,UPDATE",
  "influx_moderation_definer|column|profiles.creator_public_profiles.residence_country_code|SELECT",
  "influx_moderation_definer|column|profiles.creator_public_profiles.residence_region_code|SELECT",
  "influx_moderation_definer|column|profiles.creator_public_profiles.status|SELECT,UPDATE",
  "influx_moderation_definer|column|profiles.creator_public_profiles.travel_scope|SELECT",
  "influx_moderation_definer|column|profiles.creator_publication_languages.account_id|SELECT",
  "influx_moderation_definer|column|profiles.creator_publication_languages.language_code|SELECT",
  "influx_moderation_definer|column|profiles.creator_publication_languages.slot|SELECT",
  "influx_moderation_definer|column|profiles.creator_refused_sectors.account_id|SELECT",
  "influx_moderation_definer|column|profiles.creator_refused_sectors.sector_code|SELECT",
  "influx_moderation_definer|column|profiles.creator_rejection_reasons.code|SELECT",
  "influx_moderation_definer|column|profiles.creator_rejection_reasons.is_active|SELECT",
  "influx_moderation_definer|column|profiles.creator_rejection_reasons.requires_member_message|SELECT",
  "influx_moderation_definer|column|profiles.creator_review_entries.account_id|SELECT",
  "influx_moderation_definer|column|profiles.creator_review_entries.claim_expires_at|SELECT,UPDATE",
  "influx_moderation_definer|column|profiles.creator_review_entries.claimed_at|SELECT,UPDATE",
  "influx_moderation_definer|column|profiles.creator_review_entries.claimed_by_account_id|SELECT,UPDATE",
  "influx_moderation_definer|column|profiles.creator_review_entries.closed_at|UPDATE",
  "influx_moderation_definer|column|profiles.creator_review_entries.decided_at|SELECT,UPDATE",
  "influx_moderation_definer|column|profiles.creator_review_entries.decided_by_account_id|UPDATE",
  "influx_moderation_definer|column|profiles.creator_review_entries.forced_release_at|UPDATE",
  "influx_moderation_definer|column|profiles.creator_review_entries.forced_release_by_account_id|UPDATE",
  "influx_moderation_definer|column|profiles.creator_review_entries.forced_release_holder_account_id|UPDATE",
  "influx_moderation_definer|column|profiles.creator_review_entries.forced_release_reason_code|UPDATE",
  "influx_moderation_definer|column|profiles.creator_review_entries.id|SELECT",
  "influx_moderation_definer|column|profiles.creator_review_entries.internal_comment|UPDATE",
  "influx_moderation_definer|column|profiles.creator_review_entries.kind|SELECT",
  "influx_moderation_definer|column|profiles.creator_review_entries.member_message|UPDATE",
  "influx_moderation_definer|column|profiles.creator_review_entries.rejection_reason_code|UPDATE",
  "influx_moderation_definer|column|profiles.creator_review_entries.sla_breached|SELECT",
  "influx_moderation_definer|column|profiles.creator_review_entries.state|SELECT,UPDATE",
  "influx_moderation_definer|column|profiles.creator_social_accounts.account_id|SELECT",
  "influx_moderation_definer|column|profiles.creator_social_accounts.avg_comments_per_post|SELECT",
  "influx_moderation_definer|column|profiles.creator_social_accounts.avg_reach_per_post|SELECT",
  "influx_moderation_definer|column|profiles.creator_social_accounts.created_at|SELECT",
  "influx_moderation_definer|column|profiles.creator_social_accounts.engagement_rate_bp|SELECT",
  "influx_moderation_definer|column|profiles.creator_social_accounts.figures_measured_at|SELECT",
  "influx_moderation_definer|column|profiles.creator_social_accounts.followers_count|SELECT",
  "influx_moderation_definer|column|profiles.creator_social_accounts.handle|SELECT,UPDATE",
  "influx_moderation_definer|column|profiles.creator_social_accounts.id|SELECT",
  "influx_moderation_definer|column|profiles.creator_social_accounts.is_primary|SELECT",
  "influx_moderation_definer|column|profiles.creator_social_accounts.network_code|SELECT",
  "influx_moderation_definer|column|profiles.creator_social_accounts.posts_last_30_days|SELECT",
  "influx_moderation_definer|column|profiles.creator_social_accounts.profile_url|SELECT,UPDATE",
  "influx_moderation_definer|column|profiles.creator_social_accounts.pseudonym|SELECT",
  "influx_moderation_definer|column|profiles.creator_tones.account_id|SELECT",
  "influx_moderation_definer|column|profiles.creator_tones.slot|SELECT",
  "influx_moderation_definer|column|profiles.creator_tones.tone_code|SELECT",
  "influx_moderation_definer|column|profiles.creator_topics.account_id|SELECT",
  "influx_moderation_definer|column|profiles.creator_topics.slot|SELECT",
  "influx_moderation_definer|column|profiles.creator_topics.topic_code|SELECT",
  "influx_moderation_definer|column|profiles.creator_usage_rights.account_id|SELECT",
  "influx_moderation_definer|column|profiles.creator_usage_rights.inclusion|SELECT",
  "influx_moderation_definer|column|profiles.creator_usage_rights.usage_right_code|SELECT",
  "influx_moderation_definer|column|profiles.portfolio_items.account_id|SELECT",
  "influx_moderation_definer|column|profiles.portfolio_items.brand_declaration_id|SELECT,UPDATE",
  "influx_moderation_definer|column|profiles.portfolio_items.byte_size|SELECT",
  "influx_moderation_definer|column|profiles.portfolio_items.caption|SELECT,UPDATE",
  "influx_moderation_definer|column|profiles.portfolio_items.checksum|SELECT",
  "influx_moderation_definer|column|profiles.portfolio_items.claim_expires_at|SELECT,UPDATE",
  "influx_moderation_definer|column|profiles.portfolio_items.claimed_at|SELECT,UPDATE",
  "influx_moderation_definer|column|profiles.portfolio_items.claimed_by_account_id|SELECT,UPDATE",
  "influx_moderation_definer|column|profiles.portfolio_items.decided_at|SELECT,UPDATE",
  "influx_moderation_definer|column|profiles.portfolio_items.decided_by_account_id|UPDATE",
  "influx_moderation_definer|column|profiles.portfolio_items.display_order|SELECT,UPDATE",
  "influx_moderation_definer|column|profiles.portfolio_items.exif_stripped|SELECT",
  "influx_moderation_definer|column|profiles.portfolio_items.forced_release_at|UPDATE",
  "influx_moderation_definer|column|profiles.portfolio_items.forced_release_by_account_id|UPDATE",
  "influx_moderation_definer|column|profiles.portfolio_items.forced_release_holder_account_id|UPDATE",
  "influx_moderation_definer|column|profiles.portfolio_items.forced_release_reason_code|UPDATE",
  "influx_moderation_definer|column|profiles.portfolio_items.height|SELECT",
  "influx_moderation_definer|column|profiles.portfolio_items.id|SELECT",
  "influx_moderation_definer|column|profiles.portfolio_items.internal_comment|UPDATE",
  "influx_moderation_definer|column|profiles.portfolio_items.object_key|SELECT",
  "influx_moderation_definer|column|profiles.portfolio_items.rejection_reason_code|UPDATE",
  "influx_moderation_definer|column|profiles.portfolio_items.replaces_item_id|SELECT",
  "influx_moderation_definer|column|profiles.portfolio_items.sla_breached|SELECT",
  "influx_moderation_definer|column|profiles.portfolio_items.state|SELECT,UPDATE",
  "influx_moderation_definer|column|profiles.portfolio_items.width|SELECT",
  "influx_moderation_definer|column|profiles.portfolio_rejection_reasons.code|SELECT",
  "influx_moderation_definer|column|profiles.portfolio_rejection_reasons.is_active|SELECT",
  "influx_moderation_definer|column|reference.network_url_hosts.host|SELECT",
  "influx_moderation_definer|column|reference.network_url_hosts.network_code|SELECT",
  "influx_moderation_definer|column|reference.networks.code|SELECT",
  "influx_moderation_definer|column|verification.badges.account_id|SELECT",
  "influx_moderation_definer|column|verification.badges.level|SELECT",
  "influx_moderation_definer|column|verification.badges.social_account_id|SELECT",
  "influx_moderation_definer|column|verification.badges.state|SELECT",
  "influx_moderation_definer|column|verification.verification_requests.account_id|SELECT",
  "influx_moderation_definer|column|verification.verification_requests.population|SELECT",
  "influx_moderation_definer|column|verification.verification_requests.status|SELECT",
  "influx_moderation_definer|column|verification.verification_requests.submitted_at|SELECT",
  "influx_moderation_definer|function|profiles.approve_portfolio_item(uuid,text,text)|EXECUTE",
  "influx_moderation_definer|function|profiles.check_review_internal_comment(text)|EXECUTE",
  "influx_moderation_definer|function|profiles.creator_completeness_percent(jsonb)|EXECUTE",
  "influx_moderation_definer|function|profiles.creator_missing_required_fields(jsonb)|EXECUTE",
  "influx_moderation_definer|function|profiles.creator_profile_input(uuid)|EXECUTE",
  "influx_moderation_definer|function|profiles.creator_review_token(uuid)|EXECUTE",
  "influx_moderation_definer|function|profiles.deposited_portfolio_count(uuid)|EXECUTE",
  "influx_moderation_definer|function|profiles.extend_creator_review_claim(uuid)|EXECUTE",
  "influx_moderation_definer|function|profiles.extend_portfolio_item_claim(uuid)|EXECUTE",
  "influx_moderation_definer|function|profiles.force_release_creator_review_claim(uuid,text)|EXECUTE",
  "influx_moderation_definer|function|profiles.force_release_portfolio_item_claim(uuid,text)|EXECUTE",
  "influx_moderation_definer|function|profiles.lock_held_creator_review_entry(uuid,uuid)|EXECUTE",
  "influx_moderation_definer|function|profiles.lock_held_portfolio_item(uuid,uuid)|EXECUTE",
  "influx_moderation_definer|function|profiles.open_creator_review_entry(uuid)|EXECUTE",
  "influx_moderation_definer|function|profiles.open_portfolio_item(uuid)|EXECUTE",
  "influx_moderation_definer|function|profiles.portfolio_item_review_token(uuid)|EXECUTE",
  "influx_moderation_definer|function|profiles.publish_creator_review_entry(uuid,text,text)|EXECUTE",
  "influx_moderation_definer|function|profiles.read_creator_review_portfolio_item(uuid,uuid)|EXECUTE",
  "influx_moderation_definer|function|profiles.read_portfolio_item_for_review(uuid)|EXECUTE",
  "influx_moderation_definer|function|profiles.reject_creator_review_entry(uuid,text,text,text,text)|EXECUTE",
  "influx_moderation_definer|function|profiles.reject_portfolio_item(uuid,text,text,text)|EXECUTE",
  "influx_moderation_definer|function|profiles.release_creator_review_entry(uuid)|EXECUTE",
  "influx_moderation_definer|function|profiles.release_portfolio_item(uuid)|EXECUTE",
  "influx_moderation_definer|function|profiles.store_creator_completeness(uuid)|EXECUTE",
  "influx_moderation_definer|function|profiles.trimmed_char_length(text)|EXECUTE",
  "influx_moderation_definer|schema|reference|USAGE",
  "influx_moderation_definer|schema|verification|USAGE",
  // 0245 (L2G commit 05, l2g/modele §1 point 14, §3 "0245", fiche invariants 11, 13, 15): the export
  // and the erasure of the data of L2G, influx_privacy_definer column by column (the visuals without
  // the key, the checksum, an agent, the lock, the deadlines nor the internal comment; the statements
  // of RG83; the entries of queue 2 without an agent nor the internal comment; the revisions without
  // the row key), its writes bound to an erased account; the three E-3 reads of the worker,
  // influx_leads_definer reading the decided entries and visuals, the storefront codes of RG107, the
  // stored score and the listed lines, never a column of RG108.
  "influx_leads_definer|column|profiles.creator_identities.account_id|SELECT",
  "influx_leads_definer|column|profiles.creator_identities.completeness_percent|SELECT",
  "influx_leads_definer|column|profiles.creator_public_networks.account_id|SELECT",
  "influx_leads_definer|column|profiles.creator_public_networks.audience_band|SELECT",
  "influx_leads_definer|column|profiles.creator_public_networks.is_primary|SELECT",
  "influx_leads_definer|column|profiles.creator_public_networks.listed_at|SELECT",
  "influx_leads_definer|column|profiles.creator_public_networks.network_code|SELECT",
  "influx_leads_definer|column|profiles.creator_public_profiles.account_id|SELECT",
  "influx_leads_definer|column|profiles.creator_public_profiles.main_audience_country|SELECT",
  "influx_leads_definer|column|profiles.creator_public_profiles.primary_topic_code|SELECT",
  "influx_leads_definer|column|profiles.creator_public_profiles.published_at|SELECT",
  "influx_leads_definer|column|profiles.creator_public_profiles.status|SELECT",
  "influx_leads_definer|column|profiles.creator_review_entries.account_id|SELECT",
  "influx_leads_definer|column|profiles.creator_review_entries.id|SELECT",
  "influx_leads_definer|column|profiles.creator_review_entries.kind|SELECT",
  "influx_leads_definer|column|profiles.creator_review_entries.member_message|SELECT",
  "influx_leads_definer|column|profiles.creator_review_entries.rejection_reason_code|SELECT",
  "influx_leads_definer|column|profiles.creator_review_entries.state|SELECT",
  "influx_leads_definer|column|profiles.portfolio_items.account_id|SELECT",
  "influx_leads_definer|column|profiles.portfolio_items.decided_at|SELECT",
  "influx_leads_definer|column|profiles.portfolio_items.id|SELECT",
  "influx_leads_definer|column|profiles.portfolio_items.rejection_reason_code|SELECT",
  "influx_leads_definer|column|profiles.portfolio_items.replaces_item_id|SELECT",
  "influx_leads_definer|column|profiles.portfolio_items.stored_at|SELECT",
  "influx_leads_definer|function|leads.read_brevo_creator_profile_decision(bigint,text)|EXECUTE",
  "influx_leads_definer|function|leads.read_brevo_portfolio_decision(bigint,text)|EXECUTE",
  "influx_leads_definer|function|leads.read_creator_profile_attributes(bigint,text)|EXECUTE",
  "influx_privacy_definer|column|profiles.creator_field_revisions.account_id|SELECT",
  "influx_privacy_definer|column|profiles.creator_field_revisions.closed_at|SELECT",
  "influx_privacy_definer|column|profiles.creator_field_revisions.field_code|SELECT",
  "influx_privacy_definer|column|profiles.creator_field_revisions.proposed_value|SELECT",
  "influx_privacy_definer|column|profiles.creator_field_revisions.status|SELECT",
  "influx_privacy_definer|column|profiles.creator_field_revisions.submitted_at|SELECT",
  "influx_privacy_definer|column|profiles.creator_review_entries.account_id|SELECT",
  "influx_privacy_definer|column|profiles.creator_review_entries.closed_at|SELECT,UPDATE",
  "influx_privacy_definer|column|profiles.creator_review_entries.created_at|SELECT",
  "influx_privacy_definer|column|profiles.creator_review_entries.decided_at|SELECT",
  "influx_privacy_definer|column|profiles.creator_review_entries.id|SELECT",
  "influx_privacy_definer|column|profiles.creator_review_entries.internal_comment|UPDATE",
  "influx_privacy_definer|column|profiles.creator_review_entries.kind|SELECT",
  "influx_privacy_definer|column|profiles.creator_review_entries.member_message|SELECT,UPDATE",
  "influx_privacy_definer|column|profiles.creator_review_entries.rejection_reason_code|SELECT",
  "influx_privacy_definer|column|profiles.creator_review_entries.state|SELECT,UPDATE",
  "influx_privacy_definer|column|profiles.portfolio_brand_declarations.account_id|SELECT",
  "influx_privacy_definer|column|profiles.portfolio_brand_declarations.caption|SELECT",
  "influx_privacy_definer|column|profiles.portfolio_brand_declarations.declared_at|SELECT",
  "influx_privacy_definer|column|profiles.portfolio_brand_declarations.id|SELECT",
  "influx_privacy_definer|column|profiles.portfolio_brand_declarations.portfolio_item_id|SELECT",
  "influx_privacy_definer|column|profiles.portfolio_brand_declarations.statement_key|SELECT",
  "influx_privacy_definer|column|profiles.portfolio_items.account_id|SELECT",
  "influx_privacy_definer|column|profiles.portfolio_items.brand_declaration_id|UPDATE",
  "influx_privacy_definer|column|profiles.portfolio_items.byte_size|SELECT",
  "influx_privacy_definer|column|profiles.portfolio_items.caption|SELECT,UPDATE",
  "influx_privacy_definer|column|profiles.portfolio_items.created_at|SELECT",
  "influx_privacy_definer|column|profiles.portfolio_items.decided_at|SELECT",
  "influx_privacy_definer|column|profiles.portfolio_items.display_order|SELECT",
  "influx_privacy_definer|column|profiles.portfolio_items.height|SELECT",
  "influx_privacy_definer|column|profiles.portfolio_items.id|SELECT",
  "influx_privacy_definer|column|profiles.portfolio_items.internal_comment|UPDATE",
  "influx_privacy_definer|column|profiles.portfolio_items.purged_at|SELECT",
  "influx_privacy_definer|column|profiles.portfolio_items.rejection_reason_code|SELECT",
  "influx_privacy_definer|column|profiles.portfolio_items.replaces_item_id|SELECT",
  "influx_privacy_definer|column|profiles.portfolio_items.state|SELECT,UPDATE",
  "influx_privacy_definer|column|profiles.portfolio_items.stored_at|SELECT",
  "influx_privacy_definer|column|profiles.portfolio_items.width|SELECT",
  "influx_privacy_definer|column|profiles.portfolio_items.withdrawn_at|SELECT",
  "influx_privacy_definer|table|profiles.creator_field_revisions|DELETE",
  "influx_privacy_definer|table|profiles.portfolio_brand_declarations|DELETE",
  "influx_worker|function|leads.read_brevo_creator_profile_decision(bigint,text)|EXECUTE",
  "influx_worker|function|leads.read_brevo_portfolio_decision(bigint,text)|EXECUTE",
  "influx_worker|function|leads.read_creator_profile_attributes(bigint,text)|EXECUTE",
  // 0301 (L3A commit 05, L2CS-6, EC-L3A-05-1): the partial index on
  // profiles.normalized_brand_name(legal_name) is evaluated with the rights of the writer: the four
  // roles writing advertiser_profiles execute that IMMUTABLE invoker function (it reads no table)
  "influx_advertiser|function|profiles.normalized_brand_name(text)|EXECUTE",
  "influx_identity_definer|function|profiles.normalized_brand_name(text)|EXECUTE",
  "influx_moderation_definer|function|profiles.normalized_brand_name(text)|EXECUTE",
  "influx_privacy_definer|function|profiles.normalized_brand_name(text)|EXECUTE",
  // 0303 (L3B commit 02, jalons/l3b/modele.md §4): the brand reads its campaigns (never the suspended
  // range, D78), creates them and writes the entry columns (never the state, the cycle, the declaration
  // of RG85 nor the owner); reads, adds and removes the rows of its nine lists; reads the requested
  // items. influx_creator, influx_agent, influx_admin: NOTHING on campaigns.* (TM5.6; L3C for the two
  // last, EC-L3B-02-1). reference.campaign_types: SELECT to the four business roles, as 0201.
  "influx_admin|table|reference.campaign_types|SELECT",
  "influx_advertiser|column|campaigns.campaign_audience_age_bands.age_band_code|INSERT",
  "influx_advertiser|column|campaigns.campaign_audience_age_bands.campaign_id|INSERT",
  "influx_advertiser|column|campaigns.campaign_audience_bands.audience_band_code|INSERT",
  "influx_advertiser|column|campaigns.campaign_audience_bands.campaign_id|INSERT",
  "influx_advertiser|column|campaigns.campaign_audience_countries.campaign_id|INSERT",
  "influx_advertiser|column|campaigns.campaign_audience_countries.country_code|INSERT",
  "influx_advertiser|column|campaigns.campaign_audience_countries.slot|INSERT",
  "influx_advertiser|column|campaigns.campaign_audience_languages.campaign_id|INSERT",
  "influx_advertiser|column|campaigns.campaign_audience_languages.language_code|INSERT",
  "influx_advertiser|column|campaigns.campaign_deliverables.campaign_id|INSERT",
  "influx_advertiser|column|campaigns.campaign_deliverables.format_code|INSERT",
  "influx_advertiser|column|campaigns.campaign_deliverables.network_code|INSERT",
  "influx_advertiser|column|campaigns.campaign_deliverables.quantity|INSERT",
  "influx_advertiser|column|campaigns.campaign_deliverables.slot|INSERT",
  "influx_advertiser|column|campaigns.campaign_key_messages.body|INSERT",
  "influx_advertiser|column|campaigns.campaign_key_messages.campaign_id|INSERT",
  "influx_advertiser|column|campaigns.campaign_key_messages.position|INSERT",
  "influx_advertiser|column|campaigns.campaign_requested_items.campaign_id|INSERT",
  "influx_advertiser|column|campaigns.campaign_requested_items.item_code|INSERT",
  "influx_advertiser|column|campaigns.campaign_requested_items.slot|INSERT",
  "influx_advertiser|column|campaigns.campaign_topics.campaign_id|INSERT",
  "influx_advertiser|column|campaigns.campaign_topics.slot|INSERT",
  "influx_advertiser|column|campaigns.campaign_topics.topic_code|INSERT",
  "influx_advertiser|column|campaigns.campaign_usage_territories.campaign_id|INSERT",
  "influx_advertiser|column|campaigns.campaign_usage_territories.country_code|INSERT",
  "influx_advertiser|column|campaigns.campaign_usage_territories.slot|INSERT",
  "influx_advertiser|column|campaigns.campaigns.advertiser_account_id|INSERT,SELECT",
  "influx_advertiser|column|campaigns.campaigns.applications_close_on|INSERT,SELECT,UPDATE",
  "influx_advertiser|column|campaigns.campaigns.audience_gender_code|INSERT,SELECT,UPDATE",
  "influx_advertiser|column|campaigns.campaigns.authorizations_declaration_hash|SELECT",
  "influx_advertiser|column|campaigns.campaigns.authorizations_declaration_locale|SELECT",
  "influx_advertiser|column|campaigns.campaigns.authorizations_declared_at|SELECT",
  "influx_advertiser|column|campaigns.campaigns.authorizations_declared_by_account_id|SELECT",
  "influx_advertiser|column|campaigns.campaigns.brief|INSERT,SELECT,UPDATE",
  "influx_advertiser|column|campaigns.campaigns.campaign_type_code|INSERT,SELECT,UPDATE",
  "influx_advertiser|column|campaigns.campaigns.content_due_on|INSERT,SELECT,UPDATE",
  "influx_advertiser|column|campaigns.campaigns.content_review_delay|INSERT,SELECT,UPDATE",
  "influx_advertiser|column|campaigns.campaigns.created_at|SELECT",
  "influx_advertiser|column|campaigns.campaigns.creator_keeps_product|INSERT,SELECT,UPDATE",
  "influx_advertiser|column|campaigns.campaigns.creators_wanted|INSERT,SELECT,UPDATE",
  "influx_advertiser|column|campaigns.campaigns.currency|INSERT,SELECT,UPDATE",
  "influx_advertiser|column|campaigns.campaigns.ends_on|INSERT,SELECT,UPDATE",
  "influx_advertiser|column|campaigns.campaigns.erased_at|SELECT",
  "influx_advertiser|column|campaigns.campaigns.exclusivity_band|INSERT,SELECT,UPDATE",
  "influx_advertiser|column|campaigns.campaigns.id|SELECT",
  "influx_advertiser|column|campaigns.campaigns.internal_reference|INSERT,SELECT,UPDATE",
  "influx_advertiser|column|campaigns.campaigns.max_applications|INSERT,SELECT,UPDATE",
  "influx_advertiser|column|campaigns.campaigns.per_creator_budget_band_code|INSERT,SELECT,UPDATE",
  "influx_advertiser|column|campaigns.campaigns.product_description|INSERT,SELECT,UPDATE",
  "influx_advertiser|column|campaigns.campaigns.product_is_sent|INSERT,SELECT,UPDATE",
  "influx_advertiser|column|campaigns.campaigns.product_value_band_code|INSERT,SELECT,UPDATE",
  "influx_advertiser|column|campaigns.campaigns.public_summary|INSERT,SELECT,UPDATE",
  "influx_advertiser|column|campaigns.campaigns.remuneration_kind|INSERT,SELECT,UPDATE",
  "influx_advertiser|column|campaigns.campaigns.restrictions|INSERT,SELECT,UPDATE",
  "influx_advertiser|column|campaigns.campaigns.sector_code|INSERT,SELECT,UPDATE",
  "influx_advertiser|column|campaigns.campaigns.shipping_costs_borne_by|INSERT,SELECT,UPDATE",
  "influx_advertiser|column|campaigns.campaigns.starts_on|INSERT,SELECT,UPDATE",
  "influx_advertiser|column|campaigns.campaigns.status|SELECT",
  "influx_advertiser|column|campaigns.campaigns.submitted_at|SELECT",
  "influx_advertiser|column|campaigns.campaigns.title|INSERT,SELECT,UPDATE",
  "influx_advertiser|column|campaigns.campaigns.total_budget_minor|INSERT,SELECT,UPDATE",
  "influx_advertiser|column|campaigns.campaigns.updated_at|SELECT",
  "influx_advertiser|column|campaigns.campaigns.usage_rights_code|INSERT,SELECT,UPDATE",
  "influx_advertiser|column|campaigns.campaigns.usage_rights_duration_band|INSERT,SELECT,UPDATE",
  "influx_advertiser|column|campaigns.campaigns.usage_rights_territory_scope|INSERT,SELECT,UPDATE",
  "influx_advertiser|schema|campaigns|USAGE",
  "influx_advertiser|table|campaigns.campaign_audience_age_bands|DELETE,SELECT",
  "influx_advertiser|table|campaigns.campaign_audience_bands|DELETE,SELECT",
  "influx_advertiser|table|campaigns.campaign_audience_countries|DELETE,SELECT",
  "influx_advertiser|table|campaigns.campaign_audience_languages|DELETE,SELECT",
  "influx_advertiser|table|campaigns.campaign_deliverables|DELETE,SELECT",
  "influx_advertiser|table|campaigns.campaign_key_messages|DELETE,SELECT",
  "influx_advertiser|table|campaigns.campaign_requested_items|DELETE,SELECT",
  "influx_advertiser|table|campaigns.campaign_topics|DELETE,SELECT",
  "influx_advertiser|table|campaigns.campaign_usage_territories|DELETE,SELECT",
  "influx_advertiser|table|campaigns.requested_items|SELECT",
  "influx_advertiser|table|reference.campaign_types|SELECT",
  "influx_agent|table|reference.campaign_types|SELECT",
  "influx_creator|table|reference.campaign_types|SELECT",
  // 0305 (L3B commit 05, jalons/l3b/modele.md §5, §6): the brand executes the submission door and
  // the creator view of its campaign, and reads the texts of the declaration of RG85.
  // influx_campaign_definer (NOLOGIN NOINHERIT, no member) owns the door and its two rules; it reads
  // the caller's account status, profile status, the sensitivity of a sector, the columns and six
  // lists campaign_input() reads on the caller's campaigns, the hash of the texts; it writes the
  // state, the instant and the declaration (pending_review only, EC-L3B-05-6); audit.append().
  "influx_advertiser|function|campaigns.campaign_creator_view(uuid)|EXECUTE",
  "influx_advertiser|function|campaigns.submit_own_campaign(uuid,text)|EXECUTE",
  "influx_advertiser|table|campaigns.authorization_declaration_texts|SELECT",
  "influx_campaign_definer|column|campaigns.authorization_declaration_texts.body_sha256|SELECT",
  "influx_campaign_definer|column|campaigns.authorization_declaration_texts.locale|SELECT",
  "influx_campaign_definer|column|campaigns.campaign_audience_countries.campaign_id|SELECT",
  "influx_campaign_definer|column|campaigns.campaign_audience_countries.country_code|SELECT",
  "influx_campaign_definer|column|campaigns.campaign_audience_countries.slot|SELECT",
  "influx_campaign_definer|column|campaigns.campaign_audience_languages.campaign_id|SELECT",
  "influx_campaign_definer|column|campaigns.campaign_audience_languages.language_code|SELECT",
  "influx_campaign_definer|column|campaigns.campaign_deliverables.campaign_id|SELECT",
  "influx_campaign_definer|column|campaigns.campaign_deliverables.format_code|SELECT",
  "influx_campaign_definer|column|campaigns.campaign_deliverables.network_code|SELECT",
  "influx_campaign_definer|column|campaigns.campaign_deliverables.quantity|SELECT",
  "influx_campaign_definer|column|campaigns.campaign_deliverables.slot|SELECT",
  "influx_campaign_definer|column|campaigns.campaign_key_messages.body|SELECT",
  "influx_campaign_definer|column|campaigns.campaign_key_messages.campaign_id|SELECT",
  "influx_campaign_definer|column|campaigns.campaign_key_messages.position|SELECT",
  "influx_campaign_definer|column|campaigns.campaign_topics.campaign_id|SELECT",
  "influx_campaign_definer|column|campaigns.campaign_topics.slot|SELECT",
  "influx_campaign_definer|column|campaigns.campaign_topics.topic_code|SELECT",
  "influx_campaign_definer|column|campaigns.campaign_usage_territories.campaign_id|SELECT",
  "influx_campaign_definer|column|campaigns.campaign_usage_territories.country_code|SELECT",
  "influx_campaign_definer|column|campaigns.campaign_usage_territories.slot|SELECT",
  "influx_campaign_definer|column|campaigns.campaigns.advertiser_account_id|SELECT",
  "influx_campaign_definer|column|campaigns.campaigns.applications_close_on|SELECT,UPDATE",
  "influx_campaign_definer|column|campaigns.campaigns.authorizations_declaration_hash|UPDATE",
  "influx_campaign_definer|column|campaigns.campaigns.authorizations_declaration_locale|UPDATE",
  "influx_campaign_definer|column|campaigns.campaigns.authorizations_declared_at|UPDATE",
  "influx_campaign_definer|column|campaigns.campaigns.authorizations_declared_by_account_id|UPDATE",
  "influx_campaign_definer|column|campaigns.campaigns.brief|SELECT,UPDATE",
  "influx_campaign_definer|column|campaigns.campaigns.campaign_type_code|SELECT,UPDATE",
  "influx_campaign_definer|column|campaigns.campaigns.content_review_delay|SELECT,UPDATE",
  "influx_campaign_definer|column|campaigns.campaigns.creator_keeps_product|SELECT,UPDATE",
  "influx_campaign_definer|column|campaigns.campaigns.creators_wanted|SELECT,UPDATE",
  "influx_campaign_definer|column|campaigns.campaigns.currency|SELECT,UPDATE",
  "influx_campaign_definer|column|campaigns.campaigns.ends_on|SELECT,UPDATE",
  "influx_campaign_definer|column|campaigns.campaigns.exclusivity_band|SELECT,UPDATE",
  "influx_campaign_definer|column|campaigns.campaigns.id|SELECT",
  "influx_campaign_definer|column|campaigns.campaigns.per_creator_budget_band_code|SELECT,UPDATE",
  "influx_campaign_definer|column|campaigns.campaigns.product_description|SELECT,UPDATE",
  "influx_campaign_definer|column|campaigns.campaigns.product_is_sent|SELECT,UPDATE",
  "influx_campaign_definer|column|campaigns.campaigns.product_value_band_code|SELECT,UPDATE",
  "influx_campaign_definer|column|campaigns.campaigns.public_summary|SELECT,UPDATE",
  "influx_campaign_definer|column|campaigns.campaigns.remuneration_kind|SELECT,UPDATE",
  "influx_campaign_definer|column|campaigns.campaigns.sector_code|SELECT,UPDATE",
  "influx_campaign_definer|column|campaigns.campaigns.shipping_costs_borne_by|SELECT,UPDATE",
  "influx_campaign_definer|column|campaigns.campaigns.starts_on|SELECT,UPDATE",
  "influx_campaign_definer|column|campaigns.campaigns.status|SELECT,UPDATE",
  "influx_campaign_definer|column|campaigns.campaigns.submitted_at|SELECT,UPDATE",
  "influx_campaign_definer|column|campaigns.campaigns.title|SELECT,UPDATE",
  "influx_campaign_definer|column|campaigns.campaigns.usage_rights_code|SELECT,UPDATE",
  "influx_campaign_definer|column|campaigns.campaigns.usage_rights_duration_band|SELECT,UPDATE",
  "influx_campaign_definer|column|campaigns.campaigns.usage_rights_territory_scope|SELECT,UPDATE",
  "influx_campaign_definer|column|identity.accounts.id|SELECT",
  "influx_campaign_definer|column|identity.accounts.status|SELECT",
  "influx_campaign_definer|column|profiles.advertiser_profiles.account_id|SELECT",
  "influx_campaign_definer|column|profiles.advertiser_profiles.status|SELECT",
  "influx_campaign_definer|column|reference.sectors.code|SELECT",
  "influx_campaign_definer|column|reference.sectors.is_sensitive|SELECT",
  "influx_campaign_definer|function|audit.append(text,text,uuid,jsonb)|EXECUTE",
  "influx_campaign_definer|function|campaigns.campaign_input(uuid)|EXECUTE",
  "influx_campaign_definer|function|campaigns.campaign_missing_required_fields(jsonb)|EXECUTE",
  "influx_campaign_definer|function|campaigns.submit_own_campaign(uuid,text)|EXECUTE",
  "influx_campaign_definer|function|influx.current_account_id()|EXECUTE",
  "influx_campaign_definer|function|influx.current_account_role()|EXECUTE",
  "influx_campaign_definer|schema|audit|USAGE",
  "influx_campaign_definer|schema|campaigns|USAGE",
  "influx_campaign_definer|schema|identity|USAGE",
  "influx_campaign_definer|schema|influx|USAGE",
  "influx_campaign_definer|schema|profiles|USAGE",
  "influx_campaign_definer|schema|reference|USAGE",
  // 0306 (L3B commit 06, jalons/l3b/modele.md §7): influx_privacy_definer reads what the export
  // restitutes of a campaign (never the author of the declaration, the suspended range nor
  // erased_at) and of its nine lists; on an erased account only, closes the campaign, writes
  // erased_at, empties its five free texts, its reference and its total budget, deletes its key
  // messages.
  "influx_privacy_definer|column|campaigns.campaign_audience_age_bands.age_band_code|SELECT",
  "influx_privacy_definer|column|campaigns.campaign_audience_age_bands.campaign_id|SELECT",
  "influx_privacy_definer|column|campaigns.campaign_audience_bands.audience_band_code|SELECT",
  "influx_privacy_definer|column|campaigns.campaign_audience_bands.campaign_id|SELECT",
  "influx_privacy_definer|column|campaigns.campaign_audience_countries.campaign_id|SELECT",
  "influx_privacy_definer|column|campaigns.campaign_audience_countries.country_code|SELECT",
  "influx_privacy_definer|column|campaigns.campaign_audience_countries.slot|SELECT",
  "influx_privacy_definer|column|campaigns.campaign_audience_languages.campaign_id|SELECT",
  "influx_privacy_definer|column|campaigns.campaign_audience_languages.language_code|SELECT",
  "influx_privacy_definer|column|campaigns.campaign_deliverables.campaign_id|SELECT",
  "influx_privacy_definer|column|campaigns.campaign_deliverables.format_code|SELECT",
  "influx_privacy_definer|column|campaigns.campaign_deliverables.network_code|SELECT",
  "influx_privacy_definer|column|campaigns.campaign_deliverables.quantity|SELECT",
  "influx_privacy_definer|column|campaigns.campaign_deliverables.slot|SELECT",
  "influx_privacy_definer|column|campaigns.campaign_key_messages.body|SELECT",
  "influx_privacy_definer|column|campaigns.campaign_key_messages.campaign_id|SELECT",
  "influx_privacy_definer|column|campaigns.campaign_key_messages.position|SELECT",
  "influx_privacy_definer|column|campaigns.campaign_requested_items.campaign_id|SELECT",
  "influx_privacy_definer|column|campaigns.campaign_requested_items.item_code|SELECT",
  "influx_privacy_definer|column|campaigns.campaign_requested_items.slot|SELECT",
  "influx_privacy_definer|column|campaigns.campaign_topics.campaign_id|SELECT",
  "influx_privacy_definer|column|campaigns.campaign_topics.slot|SELECT",
  "influx_privacy_definer|column|campaigns.campaign_topics.topic_code|SELECT",
  "influx_privacy_definer|column|campaigns.campaign_usage_territories.campaign_id|SELECT",
  "influx_privacy_definer|column|campaigns.campaign_usage_territories.country_code|SELECT",
  "influx_privacy_definer|column|campaigns.campaign_usage_territories.slot|SELECT",
  "influx_privacy_definer|column|campaigns.campaigns.advertiser_account_id|SELECT",
  "influx_privacy_definer|column|campaigns.campaigns.applications_close_on|SELECT",
  "influx_privacy_definer|column|campaigns.campaigns.audience_gender_code|SELECT",
  "influx_privacy_definer|column|campaigns.campaigns.authorizations_declaration_hash|SELECT",
  "influx_privacy_definer|column|campaigns.campaigns.authorizations_declaration_locale|SELECT",
  "influx_privacy_definer|column|campaigns.campaigns.authorizations_declared_at|SELECT",
  "influx_privacy_definer|column|campaigns.campaigns.brief|SELECT,UPDATE",
  "influx_privacy_definer|column|campaigns.campaigns.campaign_type_code|SELECT",
  "influx_privacy_definer|column|campaigns.campaigns.content_due_on|SELECT",
  "influx_privacy_definer|column|campaigns.campaigns.content_review_delay|SELECT",
  "influx_privacy_definer|column|campaigns.campaigns.created_at|SELECT",
  "influx_privacy_definer|column|campaigns.campaigns.creator_keeps_product|SELECT",
  "influx_privacy_definer|column|campaigns.campaigns.creators_wanted|SELECT",
  "influx_privacy_definer|column|campaigns.campaigns.currency|SELECT",
  "influx_privacy_definer|column|campaigns.campaigns.ends_on|SELECT",
  "influx_privacy_definer|column|campaigns.campaigns.erased_at|UPDATE",
  "influx_privacy_definer|column|campaigns.campaigns.exclusivity_band|SELECT",
  "influx_privacy_definer|column|campaigns.campaigns.id|SELECT",
  "influx_privacy_definer|column|campaigns.campaigns.internal_reference|SELECT,UPDATE",
  "influx_privacy_definer|column|campaigns.campaigns.max_applications|SELECT",
  "influx_privacy_definer|column|campaigns.campaigns.per_creator_budget_band_code|SELECT",
  "influx_privacy_definer|column|campaigns.campaigns.product_description|SELECT,UPDATE",
  "influx_privacy_definer|column|campaigns.campaigns.product_is_sent|SELECT",
  "influx_privacy_definer|column|campaigns.campaigns.product_value_band_code|SELECT",
  "influx_privacy_definer|column|campaigns.campaigns.public_summary|SELECT,UPDATE",
  "influx_privacy_definer|column|campaigns.campaigns.remuneration_kind|SELECT",
  "influx_privacy_definer|column|campaigns.campaigns.restrictions|SELECT,UPDATE",
  "influx_privacy_definer|column|campaigns.campaigns.sector_code|SELECT",
  "influx_privacy_definer|column|campaigns.campaigns.shipping_costs_borne_by|SELECT",
  "influx_privacy_definer|column|campaigns.campaigns.starts_on|SELECT",
  "influx_privacy_definer|column|campaigns.campaigns.status|SELECT,UPDATE",
  "influx_privacy_definer|column|campaigns.campaigns.submitted_at|SELECT",
  "influx_privacy_definer|column|campaigns.campaigns.title|SELECT,UPDATE",
  "influx_privacy_definer|column|campaigns.campaigns.total_budget_minor|SELECT,UPDATE",
  "influx_privacy_definer|column|campaigns.campaigns.updated_at|SELECT",
  "influx_privacy_definer|column|campaigns.campaigns.usage_rights_code|SELECT",
  "influx_privacy_definer|column|campaigns.campaigns.usage_rights_duration_band|SELECT",
  "influx_privacy_definer|column|campaigns.campaigns.usage_rights_territory_scope|SELECT",
  "influx_privacy_definer|schema|campaigns|USAGE",
  "influx_privacy_definer|table|campaigns.campaign_key_messages|DELETE",
  // 0307 (L3C commit 02, jalons/l3c/modele.md §1, §7, §9): queue 7. The brand reads its own entries
  // (state, dates, reason, message); agent and admin read every column but the opinion and the
  // internal comment, and execute the four functions of the queue. influx_campaign_definer opens the
  // entry (and reads what its invoker trigger reads: the policy of queue 7, the two settings it names,
  // business_deadline()), executes normalized_title() and assert_live_campaign_cap().
  // influx_campaign_review_definer (NOLOGIN NOINHERIT, no member) owns the queue: the caller, the
  // holder of the brand, the claim columns, the reasons of a forced release, claim_expiry_minutes,
  // what the version token hashes (never the suspended range), audit.append().
  "influx_admin|column|campaigns.campaign_review_entries.advertiser_account_id|SELECT",
  "influx_admin|column|campaigns.campaign_review_entries.campaign_id|SELECT",
  "influx_admin|column|campaigns.campaign_review_entries.claim_expires_at|SELECT",
  "influx_admin|column|campaigns.campaign_review_entries.claimed_at|SELECT",
  "influx_admin|column|campaigns.campaign_review_entries.claimed_by_account_id|SELECT",
  "influx_admin|column|campaigns.campaign_review_entries.closed_at|SELECT",
  "influx_admin|column|campaigns.campaign_review_entries.created_at|SELECT",
  "influx_admin|column|campaigns.campaign_review_entries.decided_at|SELECT",
  "influx_admin|column|campaigns.campaign_review_entries.decided_by_account_id|SELECT",
  "influx_admin|column|campaigns.campaign_review_entries.duplicate_of_campaign_id|SELECT",
  "influx_admin|column|campaigns.campaign_review_entries.escalate_at|SELECT",
  "influx_admin|column|campaigns.campaign_review_entries.first_reviewed_at|SELECT",
  "influx_admin|column|campaigns.campaign_review_entries.first_reviewed_by_account_id|SELECT",
  "influx_admin|column|campaigns.campaign_review_entries.forced_release_at|SELECT",
  "influx_admin|column|campaigns.campaign_review_entries.forced_release_by_account_id|SELECT",
  "influx_admin|column|campaigns.campaign_review_entries.forced_release_holder_account_id|SELECT",
  "influx_admin|column|campaigns.campaign_review_entries.forced_release_reason_code|SELECT",
  "influx_admin|column|campaigns.campaign_review_entries.id|SELECT",
  "influx_admin|column|campaigns.campaign_review_entries.member_message|SELECT",
  "influx_admin|column|campaigns.campaign_review_entries.rejection_reason_code|SELECT",
  "influx_admin|column|campaigns.campaign_review_entries.sla_breached|SELECT",
  "influx_admin|column|campaigns.campaign_review_entries.sla_due_at|SELECT",
  "influx_admin|column|campaigns.campaign_review_entries.state|SELECT",
  "influx_admin|column|campaigns.campaign_review_entries.updated_at|SELECT",
  "influx_admin|function|campaigns.extend_campaign_review_claim(uuid)|EXECUTE",
  "influx_admin|function|campaigns.force_release_campaign_review_claim(uuid,text)|EXECUTE",
  "influx_admin|function|campaigns.open_campaign_review_entry(uuid)|EXECUTE",
  "influx_admin|function|campaigns.release_campaign_review_entry(uuid)|EXECUTE",
  "influx_admin|schema|campaigns|USAGE",
  "influx_advertiser|column|campaigns.campaign_review_entries.advertiser_account_id|SELECT",
  "influx_advertiser|column|campaigns.campaign_review_entries.campaign_id|SELECT",
  "influx_advertiser|column|campaigns.campaign_review_entries.closed_at|SELECT",
  "influx_advertiser|column|campaigns.campaign_review_entries.created_at|SELECT",
  "influx_advertiser|column|campaigns.campaign_review_entries.decided_at|SELECT",
  "influx_advertiser|column|campaigns.campaign_review_entries.id|SELECT",
  "influx_advertiser|column|campaigns.campaign_review_entries.member_message|SELECT",
  "influx_advertiser|column|campaigns.campaign_review_entries.rejection_reason_code|SELECT",
  "influx_advertiser|column|campaigns.campaign_review_entries.state|SELECT",
  "influx_advertiser|column|campaigns.campaign_review_entries.updated_at|SELECT",
  "influx_agent|column|campaigns.campaign_review_entries.advertiser_account_id|SELECT",
  "influx_agent|column|campaigns.campaign_review_entries.campaign_id|SELECT",
  "influx_agent|column|campaigns.campaign_review_entries.claim_expires_at|SELECT",
  "influx_agent|column|campaigns.campaign_review_entries.claimed_at|SELECT",
  "influx_agent|column|campaigns.campaign_review_entries.claimed_by_account_id|SELECT",
  "influx_agent|column|campaigns.campaign_review_entries.closed_at|SELECT",
  "influx_agent|column|campaigns.campaign_review_entries.created_at|SELECT",
  "influx_agent|column|campaigns.campaign_review_entries.decided_at|SELECT",
  "influx_agent|column|campaigns.campaign_review_entries.decided_by_account_id|SELECT",
  "influx_agent|column|campaigns.campaign_review_entries.duplicate_of_campaign_id|SELECT",
  "influx_agent|column|campaigns.campaign_review_entries.escalate_at|SELECT",
  "influx_agent|column|campaigns.campaign_review_entries.first_reviewed_at|SELECT",
  "influx_agent|column|campaigns.campaign_review_entries.first_reviewed_by_account_id|SELECT",
  "influx_agent|column|campaigns.campaign_review_entries.forced_release_at|SELECT",
  "influx_agent|column|campaigns.campaign_review_entries.forced_release_by_account_id|SELECT",
  "influx_agent|column|campaigns.campaign_review_entries.forced_release_holder_account_id|SELECT",
  "influx_agent|column|campaigns.campaign_review_entries.forced_release_reason_code|SELECT",
  "influx_agent|column|campaigns.campaign_review_entries.id|SELECT",
  "influx_agent|column|campaigns.campaign_review_entries.member_message|SELECT",
  "influx_agent|column|campaigns.campaign_review_entries.rejection_reason_code|SELECT",
  "influx_agent|column|campaigns.campaign_review_entries.sla_breached|SELECT",
  "influx_agent|column|campaigns.campaign_review_entries.sla_due_at|SELECT",
  "influx_agent|column|campaigns.campaign_review_entries.state|SELECT",
  "influx_agent|column|campaigns.campaign_review_entries.updated_at|SELECT",
  "influx_agent|function|campaigns.extend_campaign_review_claim(uuid)|EXECUTE",
  "influx_agent|function|campaigns.force_release_campaign_review_claim(uuid,text)|EXECUTE",
  "influx_agent|function|campaigns.open_campaign_review_entry(uuid)|EXECUTE",
  "influx_agent|function|campaigns.release_campaign_review_entry(uuid)|EXECUTE",
  "influx_agent|schema|campaigns|USAGE",
  "influx_campaign_definer|column|backoffice.operational_settings.key|SELECT",
  "influx_campaign_definer|column|backoffice.operational_settings.value|SELECT",
  "influx_campaign_definer|column|backoffice.sla_policies.business_hours|SELECT",
  "influx_campaign_definer|column|backoffice.sla_policies.escalate_after_minutes|SELECT",
  "influx_campaign_definer|column|backoffice.sla_policies.is_active|SELECT",
  "influx_campaign_definer|column|backoffice.sla_policies.queue_code|SELECT",
  "influx_campaign_definer|column|backoffice.sla_policies.target_decision_minutes|SELECT",
  "influx_campaign_definer|column|campaigns.campaign_review_entries.advertiser_account_id|INSERT,SELECT",
  "influx_campaign_definer|column|campaigns.campaign_review_entries.campaign_id|INSERT,SELECT",
  "influx_campaign_definer|column|campaigns.campaign_review_entries.duplicate_of_campaign_id|INSERT",
  "influx_campaign_definer|column|campaigns.campaign_review_entries.id|SELECT",
  // 0339 (RUG fix-5, D99): the withdrawal door also writes the state of the open entry
  "influx_campaign_definer|column|campaigns.campaign_review_entries.state|SELECT,UPDATE",
  "influx_campaign_definer|function|backoffice.business_deadline(text,timestamp with time zone,integer)|EXECUTE",
  "influx_campaign_definer|function|campaigns.assert_live_campaign_cap(uuid)|EXECUTE",
  "influx_campaign_definer|function|campaigns.normalized_title(text)|EXECUTE",
  "influx_campaign_definer|schema|backoffice|USAGE",
  "influx_campaign_review_definer|column|backoffice.claim_release_reasons.code|SELECT",
  "influx_campaign_review_definer|column|backoffice.claim_release_reasons.is_active|SELECT",
  "influx_campaign_review_definer|column|backoffice.operational_settings.key|SELECT",
  "influx_campaign_review_definer|column|backoffice.operational_settings.value|SELECT",
  "influx_campaign_review_definer|column|campaigns.campaign_review_entries.advertiser_account_id|INSERT,SELECT",
  "influx_campaign_review_definer|column|campaigns.campaign_review_entries.campaign_id|INSERT,SELECT",
  "influx_campaign_review_definer|column|campaigns.campaign_review_entries.claim_expires_at|SELECT,UPDATE",
  "influx_campaign_review_definer|column|campaigns.campaign_review_entries.claimed_at|SELECT,UPDATE",
  "influx_campaign_review_definer|column|campaigns.campaign_review_entries.claimed_by_account_id|SELECT,UPDATE",
  "influx_campaign_review_definer|column|campaigns.campaign_review_entries.forced_release_at|UPDATE",
  "influx_campaign_review_definer|column|campaigns.campaign_review_entries.forced_release_by_account_id|UPDATE",
  "influx_campaign_review_definer|column|campaigns.campaign_review_entries.forced_release_holder_account_id|UPDATE",
  "influx_campaign_review_definer|column|campaigns.campaign_review_entries.forced_release_reason_code|UPDATE",
  "influx_campaign_review_definer|column|campaigns.campaign_review_entries.id|SELECT",
  "influx_campaign_review_definer|column|campaigns.campaigns.authorizations_declaration_hash|SELECT",
  "influx_campaign_review_definer|column|campaigns.campaigns.authorizations_declaration_locale|SELECT",
  "influx_campaign_review_definer|column|campaigns.campaigns.id|SELECT",
  "influx_campaign_review_definer|column|identity.account_roles.account_id|SELECT",
  "influx_campaign_review_definer|column|identity.account_roles.role|SELECT",
  "influx_campaign_review_definer|column|identity.accounts.id|SELECT",
  "influx_campaign_review_definer|column|identity.accounts.owner_agent_id|SELECT",
  "influx_campaign_review_definer|column|identity.accounts.status|SELECT",
  "influx_campaign_review_definer|column|identity.agent_profiles.account_id|SELECT",
  "influx_campaign_review_definer|column|identity.agent_profiles.is_active|SELECT",
  "influx_campaign_review_definer|column|reference.sectors.code|SELECT",
  "influx_campaign_review_definer|column|reference.sectors.is_sensitive|SELECT",
  "influx_campaign_review_definer|function|audit.append(text,text,uuid,jsonb)|EXECUTE",
  "influx_campaign_review_definer|function|campaigns.campaign_review_token(uuid)|EXECUTE",
  "influx_campaign_review_definer|function|campaigns.extend_campaign_review_claim(uuid)|EXECUTE",
  "influx_campaign_review_definer|function|campaigns.force_release_campaign_review_claim(uuid,text)|EXECUTE",
  "influx_campaign_review_definer|function|campaigns.lock_held_campaign_review_entry(uuid,uuid)|EXECUTE",
  "influx_campaign_review_definer|function|campaigns.open_campaign_review_entry(uuid)|EXECUTE",
  "influx_campaign_review_definer|function|campaigns.release_campaign_review_entry(uuid)|EXECUTE",
  "influx_campaign_review_definer|function|campaigns.require_campaign_agent(boolean)|EXECUTE",
  "influx_campaign_review_definer|function|influx.current_aal()|EXECUTE",
  "influx_campaign_review_definer|function|influx.current_account_id()|EXECUTE",
  "influx_campaign_review_definer|function|influx.current_account_role()|EXECUTE",
  "influx_campaign_review_definer|function|influx.has_aal2()|EXECUTE",
  "influx_campaign_review_definer|schema|audit|USAGE",
  "influx_campaign_review_definer|schema|backoffice|USAGE",
  "influx_campaign_review_definer|schema|campaigns|USAGE",
  "influx_campaign_review_definer|schema|identity|USAGE",
  "influx_campaign_review_definer|schema|influx|USAGE",
  "influx_campaign_review_definer|schema|reference|USAGE",
  // 0308 (L3C commit 03, jalons/l3c/modele.md §2 to §4, §9): the decisions of queue 7. Agent and
  // admin read the campaign (every column but the suspended range of D78), its nine lists, its
  // snapshots and the refusal reasons, and execute the first examination, the publication and the
  // refusal. influx_campaign_review_definer writes the state, the owner, the snapshot pointer and the
  // first publication of a campaign, the decision and first review columns of an entry, inserts a
  // snapshot (never updates nor deletes one), reads the reasons and the brand profile status,
  // executes the creator view and the cap of RG15, and queues campaign.decision and
  // campaign.published.
  "influx_admin|column|campaigns.campaigns.advertiser_account_id|SELECT",
  "influx_admin|column|campaigns.campaigns.applications_close_on|SELECT",
  "influx_admin|column|campaigns.campaigns.audience_gender_code|SELECT",
  "influx_admin|column|campaigns.campaigns.authorizations_declaration_hash|SELECT",
  "influx_admin|column|campaigns.campaigns.authorizations_declaration_locale|SELECT",
  "influx_admin|column|campaigns.campaigns.authorizations_declared_at|SELECT",
  "influx_admin|column|campaigns.campaigns.authorizations_declared_by_account_id|SELECT",
  "influx_admin|column|campaigns.campaigns.brief|SELECT",
  "influx_admin|column|campaigns.campaigns.campaign_type_code|SELECT",
  "influx_admin|column|campaigns.campaigns.content_due_on|SELECT",
  "influx_admin|column|campaigns.campaigns.content_review_delay|SELECT",
  "influx_admin|column|campaigns.campaigns.created_at|SELECT",
  "influx_admin|column|campaigns.campaigns.creator_keeps_product|SELECT",
  "influx_admin|column|campaigns.campaigns.creators_wanted|SELECT",
  "influx_admin|column|campaigns.campaigns.currency|SELECT",
  "influx_admin|column|campaigns.campaigns.current_snapshot_id|SELECT",
  "influx_admin|column|campaigns.campaigns.ends_on|SELECT",
  "influx_admin|column|campaigns.campaigns.erased_at|SELECT",
  "influx_admin|column|campaigns.campaigns.exclusivity_band|SELECT",
  "influx_admin|column|campaigns.campaigns.first_published_at|SELECT",
  "influx_admin|column|campaigns.campaigns.id|SELECT",
  "influx_admin|column|campaigns.campaigns.internal_reference|SELECT",
  "influx_admin|column|campaigns.campaigns.max_applications|SELECT",
  "influx_admin|column|campaigns.campaigns.owner_agent_id|SELECT",
  "influx_admin|column|campaigns.campaigns.owner_agent_is_internal|SELECT",
  "influx_admin|column|campaigns.campaigns.per_creator_budget_band_code|SELECT",
  "influx_admin|column|campaigns.campaigns.product_description|SELECT",
  "influx_admin|column|campaigns.campaigns.product_is_sent|SELECT",
  "influx_admin|column|campaigns.campaigns.product_value_band_code|SELECT",
  "influx_admin|column|campaigns.campaigns.public_summary|SELECT",
  "influx_admin|column|campaigns.campaigns.remuneration_kind|SELECT",
  "influx_admin|column|campaigns.campaigns.restrictions|SELECT",
  "influx_admin|column|campaigns.campaigns.sector_code|SELECT",
  "influx_admin|column|campaigns.campaigns.shipping_costs_borne_by|SELECT",
  "influx_admin|column|campaigns.campaigns.starts_on|SELECT",
  "influx_admin|column|campaigns.campaigns.status|SELECT",
  "influx_admin|column|campaigns.campaigns.submitted_at|SELECT",
  "influx_admin|column|campaigns.campaigns.title|SELECT",
  "influx_admin|column|campaigns.campaigns.total_budget_minor|SELECT",
  "influx_admin|column|campaigns.campaigns.updated_at|SELECT",
  "influx_admin|column|campaigns.campaigns.usage_rights_code|SELECT",
  "influx_admin|column|campaigns.campaigns.usage_rights_duration_band|SELECT",
  "influx_admin|column|campaigns.campaigns.usage_rights_territory_scope|SELECT",
  "influx_admin|function|campaigns.first_review_campaign_entry(uuid,text,text)|EXECUTE",
  "influx_admin|function|campaigns.publish_campaign_review_entry(uuid,text,uuid,text)|EXECUTE",
  "influx_admin|function|campaigns.reject_campaign_review_entry(uuid,text,text,text,text)|EXECUTE",
  "influx_admin|table|campaigns.campaign_audience_age_bands|SELECT",
  "influx_admin|table|campaigns.campaign_audience_bands|SELECT",
  "influx_admin|table|campaigns.campaign_audience_countries|SELECT",
  "influx_admin|table|campaigns.campaign_audience_languages|SELECT",
  "influx_admin|table|campaigns.campaign_deliverables|SELECT",
  "influx_admin|table|campaigns.campaign_key_messages|SELECT",
  "influx_admin|table|campaigns.campaign_published_snapshots|SELECT",
  "influx_admin|table|campaigns.campaign_requested_items|SELECT",
  "influx_admin|table|campaigns.campaign_topics|SELECT",
  "influx_admin|table|campaigns.campaign_usage_territories|SELECT",
  "influx_admin|table|campaigns.rejection_reasons|SELECT",
  "influx_agent|column|campaigns.campaigns.advertiser_account_id|SELECT",
  "influx_agent|column|campaigns.campaigns.applications_close_on|SELECT",
  "influx_agent|column|campaigns.campaigns.audience_gender_code|SELECT",
  "influx_agent|column|campaigns.campaigns.authorizations_declaration_hash|SELECT",
  "influx_agent|column|campaigns.campaigns.authorizations_declaration_locale|SELECT",
  "influx_agent|column|campaigns.campaigns.authorizations_declared_at|SELECT",
  "influx_agent|column|campaigns.campaigns.authorizations_declared_by_account_id|SELECT",
  "influx_agent|column|campaigns.campaigns.brief|SELECT",
  "influx_agent|column|campaigns.campaigns.campaign_type_code|SELECT",
  "influx_agent|column|campaigns.campaigns.content_due_on|SELECT",
  "influx_agent|column|campaigns.campaigns.content_review_delay|SELECT",
  "influx_agent|column|campaigns.campaigns.created_at|SELECT",
  "influx_agent|column|campaigns.campaigns.creator_keeps_product|SELECT",
  "influx_agent|column|campaigns.campaigns.creators_wanted|SELECT",
  "influx_agent|column|campaigns.campaigns.currency|SELECT",
  "influx_agent|column|campaigns.campaigns.current_snapshot_id|SELECT",
  "influx_agent|column|campaigns.campaigns.ends_on|SELECT",
  "influx_agent|column|campaigns.campaigns.erased_at|SELECT",
  "influx_agent|column|campaigns.campaigns.exclusivity_band|SELECT",
  "influx_agent|column|campaigns.campaigns.first_published_at|SELECT",
  "influx_agent|column|campaigns.campaigns.id|SELECT",
  "influx_agent|column|campaigns.campaigns.internal_reference|SELECT",
  "influx_agent|column|campaigns.campaigns.max_applications|SELECT",
  "influx_agent|column|campaigns.campaigns.owner_agent_id|SELECT",
  "influx_agent|column|campaigns.campaigns.owner_agent_is_internal|SELECT",
  "influx_agent|column|campaigns.campaigns.per_creator_budget_band_code|SELECT",
  "influx_agent|column|campaigns.campaigns.product_description|SELECT",
  "influx_agent|column|campaigns.campaigns.product_is_sent|SELECT",
  "influx_agent|column|campaigns.campaigns.product_value_band_code|SELECT",
  "influx_agent|column|campaigns.campaigns.public_summary|SELECT",
  "influx_agent|column|campaigns.campaigns.remuneration_kind|SELECT",
  "influx_agent|column|campaigns.campaigns.restrictions|SELECT",
  "influx_agent|column|campaigns.campaigns.sector_code|SELECT",
  "influx_agent|column|campaigns.campaigns.shipping_costs_borne_by|SELECT",
  "influx_agent|column|campaigns.campaigns.starts_on|SELECT",
  "influx_agent|column|campaigns.campaigns.status|SELECT",
  "influx_agent|column|campaigns.campaigns.submitted_at|SELECT",
  "influx_agent|column|campaigns.campaigns.title|SELECT",
  "influx_agent|column|campaigns.campaigns.total_budget_minor|SELECT",
  "influx_agent|column|campaigns.campaigns.updated_at|SELECT",
  "influx_agent|column|campaigns.campaigns.usage_rights_code|SELECT",
  "influx_agent|column|campaigns.campaigns.usage_rights_duration_band|SELECT",
  "influx_agent|column|campaigns.campaigns.usage_rights_territory_scope|SELECT",
  "influx_agent|function|campaigns.first_review_campaign_entry(uuid,text,text)|EXECUTE",
  "influx_agent|function|campaigns.publish_campaign_review_entry(uuid,text,uuid,text)|EXECUTE",
  "influx_agent|function|campaigns.reject_campaign_review_entry(uuid,text,text,text,text)|EXECUTE",
  "influx_agent|table|campaigns.campaign_audience_age_bands|SELECT",
  "influx_agent|table|campaigns.campaign_audience_bands|SELECT",
  "influx_agent|table|campaigns.campaign_audience_countries|SELECT",
  "influx_agent|table|campaigns.campaign_audience_languages|SELECT",
  "influx_agent|table|campaigns.campaign_deliverables|SELECT",
  "influx_agent|table|campaigns.campaign_key_messages|SELECT",
  "influx_agent|table|campaigns.campaign_published_snapshots|SELECT",
  "influx_agent|table|campaigns.campaign_requested_items|SELECT",
  "influx_agent|table|campaigns.campaign_topics|SELECT",
  "influx_agent|table|campaigns.campaign_usage_territories|SELECT",
  "influx_agent|table|campaigns.rejection_reasons|SELECT",
  "influx_campaign_review_definer|column|campaigns.campaign_published_snapshots.campaign_id|INSERT,SELECT",
  "influx_campaign_review_definer|column|campaigns.campaign_published_snapshots.content_hash|INSERT",
  "influx_campaign_review_definer|column|campaigns.campaign_published_snapshots.first_reviewed_by_account_id|INSERT,SELECT",
  "influx_campaign_review_definer|column|campaigns.campaign_published_snapshots.id|SELECT",
  "influx_campaign_review_definer|column|campaigns.campaign_published_snapshots.payload|INSERT,SELECT",
  "influx_campaign_review_definer|column|campaigns.campaign_published_snapshots.published_at|INSERT",
  "influx_campaign_review_definer|column|campaigns.campaign_published_snapshots.published_by_account_id|INSERT",
  "influx_campaign_review_definer|column|campaigns.campaign_published_snapshots.review_entry_id|INSERT",
  "influx_campaign_review_definer|column|campaigns.campaign_published_snapshots.version|INSERT,SELECT",
  "influx_campaign_review_definer|column|campaigns.campaign_review_entries.closed_at|UPDATE",
  "influx_campaign_review_definer|column|campaigns.campaign_review_entries.decided_at|SELECT,UPDATE",
  "influx_campaign_review_definer|column|campaigns.campaign_review_entries.decided_by_account_id|UPDATE",
  "influx_campaign_review_definer|column|campaigns.campaign_review_entries.first_review_opinion|SELECT,UPDATE",
  "influx_campaign_review_definer|column|campaigns.campaign_review_entries.first_reviewed_at|SELECT,UPDATE",
  "influx_campaign_review_definer|column|campaigns.campaign_review_entries.first_reviewed_by_account_id|SELECT,UPDATE",
  "influx_campaign_review_definer|column|campaigns.campaign_review_entries.internal_comment|UPDATE",
  "influx_campaign_review_definer|column|campaigns.campaign_review_entries.member_message|UPDATE",
  "influx_campaign_review_definer|column|campaigns.campaign_review_entries.rejection_reason_code|UPDATE",
  "influx_campaign_review_definer|column|campaigns.campaign_review_entries.sla_breached|SELECT",
  "influx_campaign_review_definer|column|campaigns.campaign_review_entries.state|SELECT,UPDATE",
  "influx_campaign_review_definer|column|campaigns.campaigns.current_snapshot_id|SELECT,UPDATE",
  "influx_campaign_review_definer|column|campaigns.campaigns.first_published_at|SELECT,UPDATE",
  "influx_campaign_review_definer|column|campaigns.campaigns.owner_agent_id|SELECT,UPDATE",
  "influx_campaign_review_definer|column|campaigns.campaigns.status|SELECT,UPDATE",
  "influx_campaign_review_definer|column|campaigns.campaigns.submitted_at|SELECT",
  "influx_campaign_review_definer|column|campaigns.rejection_reasons.code|SELECT",
  "influx_campaign_review_definer|column|campaigns.rejection_reasons.is_active|SELECT",
  "influx_campaign_review_definer|column|campaigns.rejection_reasons.requires_member_message|SELECT",
  "influx_campaign_review_definer|column|leads.outbox_events.destination|INSERT",
  "influx_campaign_review_definer|column|leads.outbox_events.event_id|INSERT",
  "influx_campaign_review_definer|column|leads.outbox_events.event_type|INSERT",
  "influx_campaign_review_definer|column|leads.outbox_events.idempotency_key|INSERT",
  "influx_campaign_review_definer|column|leads.outbox_events.payload|INSERT",
  "influx_campaign_review_definer|column|leads.outbox_events.priority|INSERT",
  "influx_campaign_review_definer|column|leads.outbox_events.subject_key|INSERT",
  "influx_campaign_review_definer|column|profiles.advertiser_profiles.account_id|SELECT",
  "influx_campaign_review_definer|column|profiles.advertiser_profiles.status|SELECT",
  "influx_campaign_review_definer|function|campaigns.assert_live_campaign_cap(uuid)|EXECUTE",
  "influx_campaign_review_definer|function|campaigns.campaign_creator_view(uuid)|EXECUTE",
  "influx_campaign_review_definer|function|campaigns.check_campaign_review_text(text,integer,integer,boolean,text)|EXECUTE",
  "influx_campaign_review_definer|function|campaigns.first_review_campaign_entry(uuid,text,text)|EXECUTE",
  "influx_campaign_review_definer|function|campaigns.publish_campaign_review_entry(uuid,text,uuid,text)|EXECUTE",
  "influx_campaign_review_definer|function|campaigns.reject_campaign_review_entry(uuid,text,text,text,text)|EXECUTE",
  "influx_campaign_review_definer|schema|leads|USAGE",
  "influx_campaign_review_definer|schema|profiles|USAGE",
  // 0309 (L3C commit 04, jalons/l3c/modele.md §5, §6, §9): the life of a campaign and the
  // interventions of an agent. The brand reads its cycle and executes its three passages; agent and
  // admin read the cycle and the interventions (never the comment) and execute the passages, the
  // creation, the correction and the record. influx_campaign_definer reads the origin of a pause;
  // influx_campaign_review_definer writes the entry columns and the nine lists (a correction),
  // inserts a draft (a creation) and an intervention (never updates nor deletes one), reads the
  // formats, the requested items and the campaign types its writes check; influx_maintenance_definer
  // closes the ended campaigns (id, brand, end, state) for influx_worker.
  "influx_admin|column|campaigns.agent_interventions.advertiser_account_id|SELECT",
  "influx_admin|column|campaigns.agent_interventions.agent_account_id|SELECT",
  "influx_admin|column|campaigns.agent_interventions.agent_is_internal|SELECT",
  "influx_admin|column|campaigns.agent_interventions.campaign_id|SELECT",
  "influx_admin|column|campaigns.agent_interventions.created_at|SELECT",
  "influx_admin|column|campaigns.agent_interventions.field_code|SELECT",
  "influx_admin|column|campaigns.agent_interventions.id|SELECT",
  "influx_admin|column|campaigns.agent_interventions.kind|SELECT",
  "influx_admin|column|campaigns.agent_interventions.new_value|SELECT",
  "influx_admin|column|campaigns.agent_interventions.old_value|SELECT",
  "influx_admin|column|campaigns.agent_interventions.reason_code|SELECT",
  "influx_admin|column|campaigns.agent_interventions.review_entry_id|SELECT",
  "influx_admin|column|campaigns.campaigns.closed_at|SELECT",
  "influx_admin|column|campaigns.campaigns.pause_origin|SELECT",
  "influx_admin|column|campaigns.campaigns.paused_at|SELECT",
  "influx_admin|function|campaigns.close_campaign(uuid,text,text)|EXECUTE",
  "influx_admin|function|campaigns.correct_campaign_field(uuid,text,jsonb,text,text)|EXECUTE",
  "influx_admin|function|campaigns.create_campaign_for_brand(uuid,text,text)|EXECUTE",
  "influx_admin|function|campaigns.open_campaign_record(uuid)|EXECUTE",
  "influx_admin|function|campaigns.pause_campaign(uuid,text,text)|EXECUTE",
  "influx_admin|function|campaigns.resume_campaign(uuid,text,text)|EXECUTE",
  "influx_advertiser|column|campaigns.campaigns.closed_at|SELECT",
  "influx_advertiser|column|campaigns.campaigns.pause_origin|SELECT",
  "influx_advertiser|column|campaigns.campaigns.paused_at|SELECT",
  "influx_advertiser|function|campaigns.close_own_campaign(uuid)|EXECUTE",
  "influx_advertiser|function|campaigns.pause_own_campaign(uuid)|EXECUTE",
  "influx_advertiser|function|campaigns.resume_own_campaign(uuid)|EXECUTE",
  "influx_agent|column|campaigns.agent_interventions.advertiser_account_id|SELECT",
  "influx_agent|column|campaigns.agent_interventions.agent_account_id|SELECT",
  "influx_agent|column|campaigns.agent_interventions.agent_is_internal|SELECT",
  "influx_agent|column|campaigns.agent_interventions.campaign_id|SELECT",
  "influx_agent|column|campaigns.agent_interventions.created_at|SELECT",
  "influx_agent|column|campaigns.agent_interventions.field_code|SELECT",
  "influx_agent|column|campaigns.agent_interventions.id|SELECT",
  "influx_agent|column|campaigns.agent_interventions.kind|SELECT",
  "influx_agent|column|campaigns.agent_interventions.new_value|SELECT",
  "influx_agent|column|campaigns.agent_interventions.old_value|SELECT",
  "influx_agent|column|campaigns.agent_interventions.reason_code|SELECT",
  "influx_agent|column|campaigns.agent_interventions.review_entry_id|SELECT",
  "influx_agent|column|campaigns.campaigns.closed_at|SELECT",
  "influx_agent|column|campaigns.campaigns.pause_origin|SELECT",
  "influx_agent|column|campaigns.campaigns.paused_at|SELECT",
  "influx_agent|function|campaigns.close_campaign(uuid,text,text)|EXECUTE",
  "influx_agent|function|campaigns.correct_campaign_field(uuid,text,jsonb,text,text)|EXECUTE",
  "influx_agent|function|campaigns.create_campaign_for_brand(uuid,text,text)|EXECUTE",
  "influx_agent|function|campaigns.open_campaign_record(uuid)|EXECUTE",
  "influx_agent|function|campaigns.pause_campaign(uuid,text,text)|EXECUTE",
  "influx_agent|function|campaigns.resume_campaign(uuid,text,text)|EXECUTE",
  "influx_campaign_definer|column|campaigns.campaigns.pause_origin|SELECT",
  "influx_campaign_definer|function|campaigns.close_own_campaign(uuid)|EXECUTE",
  "influx_campaign_definer|function|campaigns.lock_own_campaign(uuid)|EXECUTE",
  "influx_campaign_definer|function|campaigns.pause_own_campaign(uuid)|EXECUTE",
  "influx_campaign_definer|function|campaigns.resume_own_campaign(uuid)|EXECUTE",
  "influx_campaign_review_definer|column|campaigns.agent_interventions.advertiser_account_id|INSERT",
  "influx_campaign_review_definer|column|campaigns.agent_interventions.agent_account_id|INSERT",
  "influx_campaign_review_definer|column|campaigns.agent_interventions.campaign_id|INSERT",
  "influx_campaign_review_definer|column|campaigns.agent_interventions.field_code|INSERT",
  "influx_campaign_review_definer|column|campaigns.agent_interventions.id|SELECT",
  "influx_campaign_review_definer|column|campaigns.agent_interventions.internal_comment|INSERT",
  "influx_campaign_review_definer|column|campaigns.agent_interventions.kind|INSERT",
  "influx_campaign_review_definer|column|campaigns.agent_interventions.new_value|INSERT",
  "influx_campaign_review_definer|column|campaigns.agent_interventions.old_value|INSERT",
  "influx_campaign_review_definer|column|campaigns.agent_interventions.reason_code|INSERT",
  "influx_campaign_review_definer|column|campaigns.agent_interventions.review_entry_id|INSERT",
  "influx_campaign_review_definer|column|campaigns.campaign_audience_age_bands.age_band_code|INSERT,SELECT",
  "influx_campaign_review_definer|column|campaigns.campaign_audience_age_bands.campaign_id|INSERT,SELECT",
  "influx_campaign_review_definer|column|campaigns.campaign_audience_bands.audience_band_code|INSERT,SELECT",
  "influx_campaign_review_definer|column|campaigns.campaign_audience_bands.campaign_id|INSERT,SELECT",
  "influx_campaign_review_definer|column|campaigns.campaign_audience_countries.campaign_id|INSERT,SELECT",
  "influx_campaign_review_definer|column|campaigns.campaign_audience_countries.country_code|INSERT,SELECT",
  "influx_campaign_review_definer|column|campaigns.campaign_audience_countries.slot|INSERT,SELECT",
  "influx_campaign_review_definer|column|campaigns.campaign_audience_languages.campaign_id|INSERT,SELECT",
  "influx_campaign_review_definer|column|campaigns.campaign_audience_languages.language_code|INSERT,SELECT",
  "influx_campaign_review_definer|column|campaigns.campaign_deliverables.campaign_id|INSERT,SELECT",
  "influx_campaign_review_definer|column|campaigns.campaign_deliverables.format_code|INSERT,SELECT",
  "influx_campaign_review_definer|column|campaigns.campaign_deliverables.network_code|INSERT,SELECT",
  "influx_campaign_review_definer|column|campaigns.campaign_deliverables.quantity|INSERT,SELECT",
  "influx_campaign_review_definer|column|campaigns.campaign_deliverables.slot|INSERT,SELECT",
  "influx_campaign_review_definer|column|campaigns.campaign_key_messages.body|INSERT,SELECT",
  "influx_campaign_review_definer|column|campaigns.campaign_key_messages.campaign_id|INSERT,SELECT",
  "influx_campaign_review_definer|column|campaigns.campaign_key_messages.position|INSERT,SELECT",
  "influx_campaign_review_definer|column|campaigns.campaign_requested_items.campaign_id|INSERT,SELECT",
  "influx_campaign_review_definer|column|campaigns.campaign_requested_items.item_code|INSERT,SELECT",
  "influx_campaign_review_definer|column|campaigns.campaign_requested_items.slot|INSERT,SELECT",
  "influx_campaign_review_definer|column|campaigns.campaign_topics.campaign_id|INSERT,SELECT",
  "influx_campaign_review_definer|column|campaigns.campaign_topics.slot|INSERT,SELECT",
  "influx_campaign_review_definer|column|campaigns.campaign_topics.topic_code|INSERT,SELECT",
  "influx_campaign_review_definer|column|campaigns.campaign_usage_territories.campaign_id|INSERT,SELECT",
  "influx_campaign_review_definer|column|campaigns.campaign_usage_territories.country_code|INSERT,SELECT",
  "influx_campaign_review_definer|column|campaigns.campaign_usage_territories.slot|INSERT,SELECT",
  "influx_campaign_review_definer|column|campaigns.campaigns.advertiser_account_id|INSERT,SELECT",
  "influx_campaign_review_definer|column|campaigns.campaigns.applications_close_on|SELECT,UPDATE",
  "influx_campaign_review_definer|column|campaigns.campaigns.audience_gender_code|SELECT,UPDATE",
  "influx_campaign_review_definer|column|campaigns.campaigns.brief|SELECT,UPDATE",
  "influx_campaign_review_definer|column|campaigns.campaigns.campaign_type_code|INSERT,SELECT,UPDATE",
  "influx_campaign_review_definer|column|campaigns.campaigns.content_due_on|SELECT,UPDATE",
  "influx_campaign_review_definer|column|campaigns.campaigns.content_review_delay|SELECT,UPDATE",
  "influx_campaign_review_definer|column|campaigns.campaigns.creator_keeps_product|SELECT,UPDATE",
  "influx_campaign_review_definer|column|campaigns.campaigns.creators_wanted|SELECT,UPDATE",
  "influx_campaign_review_definer|column|campaigns.campaigns.currency|SELECT,UPDATE",
  "influx_campaign_review_definer|column|campaigns.campaigns.ends_on|SELECT,UPDATE",
  "influx_campaign_review_definer|column|campaigns.campaigns.exclusivity_band|SELECT,UPDATE",
  "influx_campaign_review_definer|column|campaigns.campaigns.internal_reference|SELECT,UPDATE",
  "influx_campaign_review_definer|column|campaigns.campaigns.max_applications|SELECT,UPDATE",
  "influx_campaign_review_definer|column|campaigns.campaigns.per_creator_budget_band_code|SELECT,UPDATE",
  "influx_campaign_review_definer|column|campaigns.campaigns.product_description|SELECT,UPDATE",
  "influx_campaign_review_definer|column|campaigns.campaigns.product_is_sent|SELECT,UPDATE",
  "influx_campaign_review_definer|column|campaigns.campaigns.product_value_band_code|SELECT,UPDATE",
  "influx_campaign_review_definer|column|campaigns.campaigns.public_summary|SELECT,UPDATE",
  "influx_campaign_review_definer|column|campaigns.campaigns.remuneration_kind|SELECT,UPDATE",
  "influx_campaign_review_definer|column|campaigns.campaigns.restrictions|SELECT,UPDATE",
  "influx_campaign_review_definer|column|campaigns.campaigns.sector_code|SELECT,UPDATE",
  "influx_campaign_review_definer|column|campaigns.campaigns.shipping_costs_borne_by|SELECT,UPDATE",
  "influx_campaign_review_definer|column|campaigns.campaigns.starts_on|SELECT,UPDATE",
  "influx_campaign_review_definer|column|campaigns.campaigns.title|INSERT,SELECT,UPDATE",
  "influx_campaign_review_definer|column|campaigns.campaigns.total_budget_minor|SELECT,UPDATE",
  "influx_campaign_review_definer|column|campaigns.campaigns.usage_rights_code|SELECT,UPDATE",
  "influx_campaign_review_definer|column|campaigns.campaigns.usage_rights_duration_band|SELECT,UPDATE",
  "influx_campaign_review_definer|column|campaigns.campaigns.usage_rights_territory_scope|SELECT,UPDATE",
  "influx_campaign_review_definer|column|campaigns.requested_items.code|SELECT",
  "influx_campaign_review_definer|column|campaigns.requested_items.is_active|SELECT",
  "influx_campaign_review_definer|column|reference.campaign_types.code|SELECT",
  "influx_campaign_review_definer|column|reference.campaign_types.retired_at|SELECT",
  "influx_campaign_review_definer|column|reference.formats.code|SELECT",
  "influx_campaign_review_definer|column|reference.formats.network_code|SELECT",
  "influx_campaign_review_definer|function|campaigns.campaign_field_value(uuid,text)|EXECUTE",
  "influx_campaign_review_definer|function|campaigns.check_intervention_reason(text,text)|EXECUTE",
  "influx_campaign_review_definer|function|campaigns.close_campaign(uuid,text,text)|EXECUTE",
  "influx_campaign_review_definer|function|campaigns.correct_campaign_field(uuid,text,jsonb,text,text)|EXECUTE",
  "influx_campaign_review_definer|function|campaigns.create_campaign_for_brand(uuid,text,text)|EXECUTE",
  "influx_campaign_review_definer|function|campaigns.json_code_list(jsonb)|EXECUTE",
  "influx_campaign_review_definer|function|campaigns.lock_campaign_for_agent(uuid,uuid)|EXECUTE",
  "influx_campaign_review_definer|function|campaigns.open_campaign_record(uuid)|EXECUTE",
  "influx_campaign_review_definer|function|campaigns.pause_campaign(uuid,text,text)|EXECUTE",
  "influx_campaign_review_definer|function|campaigns.record_campaign_intervention(uuid,uuid,text,text,jsonb,jsonb,text,text,uuid,text,text,jsonb)|EXECUTE",
  "influx_campaign_review_definer|function|campaigns.resume_campaign(uuid,text,text)|EXECUTE",
  "influx_campaign_review_definer|table|campaigns.campaign_audience_age_bands|DELETE",
  "influx_campaign_review_definer|table|campaigns.campaign_audience_bands|DELETE",
  "influx_campaign_review_definer|table|campaigns.campaign_audience_countries|DELETE",
  "influx_campaign_review_definer|table|campaigns.campaign_audience_languages|DELETE",
  "influx_campaign_review_definer|table|campaigns.campaign_deliverables|DELETE",
  "influx_campaign_review_definer|table|campaigns.campaign_key_messages|DELETE",
  "influx_campaign_review_definer|table|campaigns.campaign_requested_items|DELETE",
  "influx_campaign_review_definer|table|campaigns.campaign_topics|DELETE",
  "influx_campaign_review_definer|table|campaigns.campaign_usage_territories|DELETE",
  "influx_maintenance_definer|column|campaigns.campaigns.advertiser_account_id|SELECT",
  "influx_maintenance_definer|column|campaigns.campaigns.ends_on|SELECT",
  "influx_maintenance_definer|column|campaigns.campaigns.id|SELECT",
  "influx_maintenance_definer|column|campaigns.campaigns.status|SELECT,UPDATE",
  "influx_maintenance_definer|function|ops.close_ended_campaigns(uuid,smallint)|EXECUTE",
  "influx_maintenance_definer|schema|campaigns|USAGE",
  "influx_worker|function|ops.close_ended_campaigns(uuid,smallint)|EXECUTE",
  // 0310 (L3C commit 05, jalons/l3c/modele.md §8, §9): influx_privacy_definer reads the cycle of a
  // campaign, its entries, snapshots and interventions (never an agent, a lock, the opinion nor a
  // comment) and empties their texts on an erased account; influx_leads_definer reads the codes,
  // dates and counters of RG104, RG105 and the facts of a decision e-mail, for its two E-3 reads.
  "influx_leads_definer|column|campaigns.agent_interventions.advertiser_account_id|SELECT",
  "influx_leads_definer|column|campaigns.agent_interventions.campaign_id|SELECT",
  "influx_leads_definer|column|campaigns.agent_interventions.created_at|SELECT",
  "influx_leads_definer|column|campaigns.agent_interventions.field_code|SELECT",
  "influx_leads_definer|column|campaigns.agent_interventions.id|SELECT",
  "influx_leads_definer|column|campaigns.agent_interventions.kind|SELECT",
  "influx_leads_definer|column|campaigns.agent_interventions.reason_code|SELECT",
  "influx_leads_definer|column|campaigns.campaign_audience_countries.campaign_id|SELECT",
  "influx_leads_definer|column|campaigns.campaign_audience_countries.country_code|SELECT",
  "influx_leads_definer|column|campaigns.campaign_audience_countries.slot|SELECT",
  "influx_leads_definer|column|campaigns.campaign_deliverables.campaign_id|SELECT",
  "influx_leads_definer|column|campaigns.campaign_deliverables.network_code|SELECT",
  "influx_leads_definer|column|campaigns.campaign_deliverables.slot|SELECT",
  "influx_leads_definer|column|campaigns.campaign_review_entries.advertiser_account_id|SELECT",
  "influx_leads_definer|column|campaigns.campaign_review_entries.campaign_id|SELECT",
  "influx_leads_definer|column|campaigns.campaign_review_entries.decided_at|SELECT",
  "influx_leads_definer|column|campaigns.campaign_review_entries.id|SELECT",
  "influx_leads_definer|column|campaigns.campaign_review_entries.member_message|SELECT",
  "influx_leads_definer|column|campaigns.campaign_review_entries.rejection_reason_code|SELECT",
  "influx_leads_definer|column|campaigns.campaign_review_entries.state|SELECT",
  "influx_leads_definer|column|campaigns.campaigns.advertiser_account_id|SELECT",
  "influx_leads_definer|column|campaigns.campaigns.campaign_type_code|SELECT",
  "influx_leads_definer|column|campaigns.campaigns.closed_at|SELECT",
  "influx_leads_definer|column|campaigns.campaigns.currency|SELECT",
  "influx_leads_definer|column|campaigns.campaigns.first_published_at|SELECT",
  "influx_leads_definer|column|campaigns.campaigns.id|SELECT",
  "influx_leads_definer|column|campaigns.campaigns.sector_code|SELECT",
  "influx_leads_definer|function|leads.read_brevo_campaign_decision(bigint,text)|EXECUTE",
  "influx_leads_definer|function|leads.read_campaign_attributes(bigint,text)|EXECUTE",
  "influx_leads_definer|schema|campaigns|USAGE",
  "influx_privacy_definer|column|campaigns.agent_interventions.advertiser_account_id|SELECT",
  "influx_privacy_definer|column|campaigns.agent_interventions.campaign_id|SELECT",
  "influx_privacy_definer|column|campaigns.agent_interventions.created_at|SELECT",
  "influx_privacy_definer|column|campaigns.agent_interventions.field_code|SELECT",
  "influx_privacy_definer|column|campaigns.agent_interventions.id|SELECT",
  "influx_privacy_definer|column|campaigns.agent_interventions.internal_comment|UPDATE",
  "influx_privacy_definer|column|campaigns.agent_interventions.kind|SELECT",
  "influx_privacy_definer|column|campaigns.agent_interventions.new_value|SELECT,UPDATE",
  "influx_privacy_definer|column|campaigns.agent_interventions.old_value|SELECT,UPDATE",
  "influx_privacy_definer|column|campaigns.agent_interventions.reason_code|SELECT",
  "influx_privacy_definer|column|campaigns.campaign_published_snapshots.campaign_id|SELECT",
  "influx_privacy_definer|column|campaigns.campaign_published_snapshots.content_hash|SELECT",
  "influx_privacy_definer|column|campaigns.campaign_published_snapshots.id|SELECT",
  "influx_privacy_definer|column|campaigns.campaign_published_snapshots.payload|SELECT,UPDATE",
  "influx_privacy_definer|column|campaigns.campaign_published_snapshots.published_at|SELECT",
  "influx_privacy_definer|column|campaigns.campaign_published_snapshots.version|SELECT",
  "influx_privacy_definer|column|campaigns.campaign_review_entries.advertiser_account_id|SELECT",
  "influx_privacy_definer|column|campaigns.campaign_review_entries.campaign_id|SELECT",
  "influx_privacy_definer|column|campaigns.campaign_review_entries.claim_expires_at|UPDATE",
  "influx_privacy_definer|column|campaigns.campaign_review_entries.claimed_at|UPDATE",
  "influx_privacy_definer|column|campaigns.campaign_review_entries.claimed_by_account_id|UPDATE",
  "influx_privacy_definer|column|campaigns.campaign_review_entries.closed_at|SELECT,UPDATE",
  "influx_privacy_definer|column|campaigns.campaign_review_entries.created_at|SELECT",
  "influx_privacy_definer|column|campaigns.campaign_review_entries.decided_at|SELECT",
  "influx_privacy_definer|column|campaigns.campaign_review_entries.first_review_opinion|UPDATE",
  "influx_privacy_definer|column|campaigns.campaign_review_entries.id|SELECT",
  "influx_privacy_definer|column|campaigns.campaign_review_entries.internal_comment|UPDATE",
  "influx_privacy_definer|column|campaigns.campaign_review_entries.member_message|SELECT,UPDATE",
  "influx_privacy_definer|column|campaigns.campaign_review_entries.rejection_reason_code|SELECT",
  "influx_privacy_definer|column|campaigns.campaign_review_entries.state|SELECT,UPDATE",
  "influx_privacy_definer|column|campaigns.campaign_review_entries.texts_erased_at|SELECT,UPDATE",
  "influx_privacy_definer|column|campaigns.campaigns.closed_at|SELECT",
  "influx_privacy_definer|column|campaigns.campaigns.first_published_at|SELECT",
  "influx_privacy_definer|column|campaigns.campaigns.pause_origin|SELECT",
  "influx_privacy_definer|column|campaigns.campaigns.paused_at|SELECT",
  "influx_worker|function|leads.read_brevo_campaign_decision(bigint,text)|EXECUTE",
  "influx_worker|function|leads.read_campaign_attributes(bigint,text)|EXECUTE",
  // 0314 (L3D commit 02, jalons/l3d/modele.md §1, §5, §6): influx_campaign_feed_definer reads the eight
  // live columns of a published campaign, its current snapshot, the public row of a published brand
  // (never its contact nor its internal block), its active logo and holding badge, the caller and
  // the advertiser accounts, the caller's storefront and refused sectors, the five keys of the feed,
  // and inserts and counts the caller's journal lines; influx_creator executes the three doors
  // only; influx_privacy_definer reads the journal and deletes the lines of an erased account.
  "influx_campaign_feed_definer|column|backoffice.operational_settings.key|SELECT",
  "influx_campaign_feed_definer|column|backoffice.operational_settings.value|SELECT",
  "influx_campaign_feed_definer|column|campaigns.campaign_published_snapshots.campaign_id|SELECT",
  "influx_campaign_feed_definer|column|campaigns.campaign_published_snapshots.id|SELECT",
  "influx_campaign_feed_definer|column|campaigns.campaign_published_snapshots.payload|SELECT",
  "influx_campaign_feed_definer|column|campaigns.campaigns.advertiser_account_id|SELECT",
  "influx_campaign_feed_definer|column|campaigns.campaigns.applications_close_on|SELECT",
  "influx_campaign_feed_definer|column|campaigns.campaigns.current_snapshot_id|SELECT",
  "influx_campaign_feed_definer|column|campaigns.campaigns.ends_on|SELECT",
  "influx_campaign_feed_definer|column|campaigns.campaigns.first_published_at|SELECT",
  "influx_campaign_feed_definer|column|campaigns.campaigns.id|SELECT",
  "influx_campaign_feed_definer|column|campaigns.campaigns.sector_code|SELECT",
  "influx_campaign_feed_definer|column|campaigns.campaigns.status|SELECT",
  "influx_campaign_feed_definer|column|identity.account_roles.account_id|SELECT",
  "influx_campaign_feed_definer|column|identity.account_roles.role|SELECT",
  "influx_campaign_feed_definer|column|identity.accounts.country_code|SELECT",
  "influx_campaign_feed_definer|column|identity.accounts.id|SELECT",
  "influx_campaign_feed_definer|column|identity.accounts.status|SELECT",
  "influx_campaign_feed_definer|column|profiles.advertiser_audience_countries.account_id|SELECT",
  "influx_campaign_feed_definer|column|profiles.advertiser_audience_countries.country_code|SELECT",
  "influx_campaign_feed_definer|column|profiles.advertiser_audience_countries.slot|SELECT",
  "influx_campaign_feed_definer|column|profiles.advertiser_formats.account_id|SELECT",
  "influx_campaign_feed_definer|column|profiles.advertiser_formats.format_code|SELECT",
  "influx_campaign_feed_definer|column|profiles.advertiser_networks.account_id|SELECT",
  "influx_campaign_feed_definer|column|profiles.advertiser_networks.network_code|SELECT",
  "influx_campaign_feed_definer|column|profiles.advertiser_profiles.account_id|SELECT",
  "influx_campaign_feed_definer|column|profiles.advertiser_profiles.collaboration_rhythm|SELECT",
  "influx_campaign_feed_definer|column|profiles.advertiser_profiles.company_size_band|SELECT",
  "influx_campaign_feed_definer|column|profiles.advertiser_profiles.contact_role|SELECT",
  "influx_campaign_feed_definer|column|profiles.advertiser_profiles.exclusivity_band|SELECT",
  "influx_campaign_feed_definer|column|profiles.advertiser_profiles.legal_name|SELECT",
  "influx_campaign_feed_definer|column|profiles.advertiser_profiles.offers_non_monetary|SELECT",
  "influx_campaign_feed_definer|column|profiles.advertiser_profiles.presentation|SELECT",
  "influx_campaign_feed_definer|column|profiles.advertiser_profiles.primary_sector_code|SELECT",
  "influx_campaign_feed_definer|column|profiles.advertiser_profiles.status|SELECT",
  "influx_campaign_feed_definer|column|profiles.advertiser_profiles.website_domain|SELECT",
  "influx_campaign_feed_definer|column|profiles.advertiser_secondary_sectors.account_id|SELECT",
  "influx_campaign_feed_definer|column|profiles.advertiser_secondary_sectors.sector_code|SELECT",
  "influx_campaign_feed_definer|column|profiles.advertiser_secondary_sectors.slot|SELECT",
  "influx_campaign_feed_definer|column|profiles.advertiser_target_markets.account_id|SELECT",
  "influx_campaign_feed_definer|column|profiles.advertiser_target_markets.country_code|SELECT",
  "influx_campaign_feed_definer|column|profiles.advertiser_target_markets.slot|SELECT",
  "influx_campaign_feed_definer|column|profiles.advertiser_topics.account_id|SELECT",
  "influx_campaign_feed_definer|column|profiles.advertiser_topics.slot|SELECT",
  "influx_campaign_feed_definer|column|profiles.advertiser_topics.topic_code|SELECT",
  "influx_campaign_feed_definer|column|profiles.advertiser_usage_rights.account_id|SELECT",
  "influx_campaign_feed_definer|column|profiles.advertiser_usage_rights.usage_right_code|SELECT",
  "influx_campaign_feed_definer|column|profiles.advertiser_working_languages.account_id|SELECT",
  "influx_campaign_feed_definer|column|profiles.advertiser_working_languages.language_code|SELECT",
  "influx_campaign_feed_definer|column|profiles.brand_logo_objects.account_id|SELECT",
  "influx_campaign_feed_definer|column|profiles.brand_logo_objects.activated_at|SELECT",
  "influx_campaign_feed_definer|column|profiles.brand_logo_objects.created_at|SELECT",
  "influx_campaign_feed_definer|column|profiles.brand_logo_objects.height|SELECT",
  "influx_campaign_feed_definer|column|profiles.brand_logo_objects.object_key|SELECT",
  "influx_campaign_feed_definer|column|profiles.brand_logo_objects.state|SELECT",
  "influx_campaign_feed_definer|column|profiles.brand_logo_objects.width|SELECT",
  "influx_campaign_feed_definer|column|profiles.creator_public_profiles.account_id|SELECT",
  "influx_campaign_feed_definer|column|profiles.creator_public_profiles.status|SELECT",
  "influx_campaign_feed_definer|column|profiles.creator_refused_sectors.account_id|SELECT",
  "influx_campaign_feed_definer|column|profiles.creator_refused_sectors.sector_code|SELECT",
  "influx_campaign_feed_definer|column|search.creator_campaign_reads.campaign_id|INSERT",
  "influx_campaign_feed_definer|column|search.creator_campaign_reads.creator_account_id|INSERT,SELECT",
  "influx_campaign_feed_definer|column|search.creator_campaign_reads.feed_page|INSERT",
  "influx_campaign_feed_definer|column|search.creator_campaign_reads.feed_sort|INSERT",
  "influx_campaign_feed_definer|column|search.creator_campaign_reads.kind|INSERT",
  "influx_campaign_feed_definer|column|search.creator_campaign_reads.outcome|INSERT,SELECT",
  "influx_campaign_feed_definer|column|search.creator_campaign_reads.read_at|SELECT",
  "influx_campaign_feed_definer|column|verification.badges.account_id|SELECT",
  "influx_campaign_feed_definer|column|verification.badges.granted_at|SELECT",
  "influx_campaign_feed_definer|column|verification.badges.level|SELECT",
  "influx_campaign_feed_definer|column|verification.badges.state|SELECT",
  "influx_campaign_feed_definer|function|influx.current_account_id()|EXECUTE",
  "influx_campaign_feed_definer|function|influx.current_account_role()|EXECUTE",
  "influx_campaign_feed_definer|function|search.brand_public_row(uuid)|EXECUTE",
  "influx_campaign_feed_definer|function|search.campaign_read_retry_after(uuid)|EXECUTE",
  "influx_campaign_feed_definer|function|search.read_open_campaign(uuid)|EXECUTE",
  "influx_campaign_feed_definer|function|search.read_open_campaign_brand_logo(uuid)|EXECUTE",
  "influx_campaign_feed_definer|function|search.read_open_campaigns(text,integer,jsonb)|EXECUTE",
  "influx_campaign_feed_definer|function|search.require_campaign_reader()|EXECUTE",
  "influx_campaign_feed_definer|function|search.visible_campaigns(uuid)|EXECUTE",
  "influx_campaign_feed_definer|schema|backoffice|USAGE",
  "influx_campaign_feed_definer|schema|campaigns|USAGE",
  "influx_campaign_feed_definer|schema|identity|USAGE",
  "influx_campaign_feed_definer|schema|influx|USAGE",
  "influx_campaign_feed_definer|schema|profiles|USAGE",
  "influx_campaign_feed_definer|schema|search|USAGE",
  "influx_campaign_feed_definer|schema|verification|USAGE",
  "influx_creator|function|search.read_open_campaign(uuid)|EXECUTE",
  "influx_creator|function|search.read_open_campaign_brand_logo(uuid)|EXECUTE",
  "influx_creator|function|search.read_open_campaigns(text,integer,jsonb)|EXECUTE",
  "influx_creator|schema|search|USAGE",
  "influx_privacy_definer|column|search.creator_campaign_reads.campaign_id|SELECT",
  "influx_privacy_definer|column|search.creator_campaign_reads.creator_account_id|SELECT",
  "influx_privacy_definer|column|search.creator_campaign_reads.feed_page|SELECT",
  "influx_privacy_definer|column|search.creator_campaign_reads.feed_sort|SELECT",
  "influx_privacy_definer|column|search.creator_campaign_reads.id|SELECT",
  "influx_privacy_definer|column|search.creator_campaign_reads.kind|SELECT",
  "influx_privacy_definer|column|search.creator_campaign_reads.outcome|SELECT",
  "influx_privacy_definer|column|search.creator_campaign_reads.read_at|SELECT",
  "influx_privacy_definer|schema|search|USAGE",
  "influx_privacy_definer|table|search.creator_campaign_reads|DELETE",
  // 0316 (L3E commit 03, l3e/modele.md §9): influx_search_admin_definer owns the two writers of an
  // administrator (EXECUTE influx_admin only, who reaches the schema for them and nothing else in it);
  // it reads its caller (account, roles, agent profile: its own rows), reads and updates the settings
  // and the facets, inserts a version, executes audit.append() and the snapshot of a version. 0332
  // (L3G-08): the two writers recreated with the signatures of a peer's 2V.
  "influx_admin|function|search.write_facet_setting(uuid,uuid,text,boolean,integer,text,text)|EXECUTE",
  "influx_admin|function|search.write_search_setting(uuid,uuid,text,jsonb,text)|EXECUTE",
  // 0321 (L3E commit 10, l3e/modele.md §10): AL21, the volume alert derived from the journal; the
  // owner of the writers reads the journal (no creator but through a count), the AL21 row of the
  // catalogue and the caps; the admin executes the function (an active admin in aal2 inside)
  "influx_admin|function|search.creator_search_volume_alerts()|EXECUTE",
  "influx_search_admin_definer|column|backoffice.alert_definitions.code|SELECT",
  "influx_search_admin_definer|column|backoffice.alert_definitions.is_active|SELECT",
  "influx_search_admin_definer|column|backoffice.alert_definitions.threshold_value|SELECT",
  "influx_search_admin_definer|column|search.search_impressions.creator_account_id|SELECT",
  "influx_search_admin_definer|column|search.search_impressions.search_query_id|SELECT",
  "influx_search_admin_definer|column|search.search_queries.account_id|SELECT",
  "influx_search_admin_definer|column|search.search_queries.created_at|SELECT",
  "influx_search_admin_definer|column|search.search_queries.id|SELECT",
  "influx_search_admin_definer|column|search.search_queries.outcome|SELECT",
  "influx_search_admin_definer|function|search.creator_search_volume_alerts()|EXECUTE",
  "influx_search_admin_definer|schema|backoffice|USAGE",
  "influx_admin|schema|search|USAGE",
  "influx_search_admin_definer|column|identity.account_roles.account_id|SELECT",
  "influx_search_admin_definer|column|identity.account_roles.role|SELECT",
  "influx_search_admin_definer|column|identity.accounts.id|SELECT",
  "influx_search_admin_definer|column|identity.accounts.status|SELECT",
  "influx_search_admin_definer|column|identity.agent_profiles.account_id|SELECT",
  "influx_search_admin_definer|column|identity.agent_profiles.is_active|SELECT",
  "influx_search_admin_definer|column|search.facet_config_versions.changed_by_account_id|INSERT",
  "influx_search_admin_definer|column|search.facet_config_versions.note|INSERT",
  "influx_search_admin_definer|column|search.facet_config_versions.snapshot|INSERT",
  "influx_search_admin_definer|column|search.facet_config_versions.version|SELECT",
  "influx_search_admin_definer|column|search.facet_settings.display_order|SELECT,UPDATE",
  "influx_search_admin_definer|column|search.facet_settings.facet_code|SELECT",
  "influx_search_admin_definer|column|search.facet_settings.is_open|SELECT,UPDATE",
  "influx_search_admin_definer|column|search.facet_settings.updated_at|UPDATE",
  "influx_search_admin_definer|column|search.facet_settings.updated_by_account_id|UPDATE",
  "influx_search_admin_definer|column|search.facet_settings.wave|SELECT",
  "influx_search_admin_definer|column|search.search_settings.key|SELECT",
  "influx_search_admin_definer|column|search.search_settings.updated_at|UPDATE",
  "influx_search_admin_definer|column|search.search_settings.updated_by_account_id|UPDATE",
  "influx_search_admin_definer|column|search.search_settings.value|SELECT,UPDATE",
  "influx_search_admin_definer|function|audit.append(text,text,uuid,jsonb)|EXECUTE",
  "influx_search_admin_definer|function|influx.current_aal()|EXECUTE",
  "influx_search_admin_definer|function|influx.current_account_id()|EXECUTE",
  "influx_search_admin_definer|function|influx.current_account_role()|EXECUTE",
  "influx_search_admin_definer|function|influx.has_aal2()|EXECUTE",
  "influx_search_admin_definer|function|search.facet_config_snapshot()|EXECUTE",
  "influx_search_admin_definer|function|search.require_search_admin()|EXECUTE",
  "influx_search_admin_definer|function|search.write_facet_setting(uuid,uuid,text,boolean,integer,text,text)|EXECUTE",
  "influx_search_admin_definer|function|search.write_search_setting(uuid,uuid,text,jsonb,text)|EXECUTE",
  "influx_search_admin_definer|schema|audit|USAGE",
  "influx_search_admin_definer|schema|identity|USAGE",
  "influx_search_admin_definer|schema|influx|USAGE",
  "influx_search_admin_definer|schema|search|USAGE",
  // 0317 (L3E commit 04, l3e/modele.md §9): the owner of the creator's doors reads the pair and
  // lifted_at of the caller's active blocks, for search.visible_campaigns() (10 RG28 to RG30)
  "influx_campaign_feed_definer|column|matching.party_blocks.advertiser_account_id|SELECT",
  "influx_campaign_feed_definer|column|matching.party_blocks.creator_account_id|SELECT",
  "influx_campaign_feed_definer|column|matching.party_blocks.lifted_at|SELECT",
  "influx_campaign_feed_definer|schema|matching|USAGE",
  // 0318 (L3E commit 05, l3e/modele.md §9; 04 §9): influx_privacy_definer reads what the export
  // restitutes of the searches, the shortlists and the blocks the member posed (never who lifted a
  // block, its lift reason, the rank nor the reasons of an impression), deletes the lines of an
  // erased account, and executes the band of a count (RG59, one source with 0319)
  "influx_privacy_definer|column|matching.party_blocks.advertiser_account_id|SELECT",
  "influx_privacy_definer|column|matching.party_blocks.blocked_by_side|SELECT",
  "influx_privacy_definer|column|matching.party_blocks.comment|SELECT",
  "influx_privacy_definer|column|matching.party_blocks.created_at|SELECT",
  "influx_privacy_definer|column|matching.party_blocks.creator_account_id|SELECT",
  "influx_privacy_definer|column|matching.party_blocks.id|SELECT",
  "influx_privacy_definer|column|matching.party_blocks.lifted_at|SELECT",
  "influx_privacy_definer|column|matching.party_blocks.reason_code|SELECT",
  "influx_privacy_definer|column|search.creator_exposures.creator_account_id|SELECT",
  "influx_privacy_definer|column|search.impression_reasons.creator_account_id|SELECT",
  "influx_privacy_definer|column|search.impression_reasons.search_query_id|SELECT",
  "influx_privacy_definer|column|search.search_impressions.creator_account_id|SELECT",
  "influx_privacy_definer|column|search.search_impressions.search_query_id|SELECT",
  "influx_privacy_definer|column|search.search_queries.account_id|SELECT",
  "influx_privacy_definer|column|search.search_queries.blocked_by_k_anonymity|SELECT",
  "influx_privacy_definer|column|search.search_queries.campaign_id|SELECT",
  "influx_privacy_definer|column|search.search_queries.created_at|SELECT",
  "influx_privacy_definer|column|search.search_queries.filters|SELECT",
  "influx_privacy_definer|column|search.search_queries.id|SELECT",
  "influx_privacy_definer|column|search.search_queries.outcome|SELECT",
  "influx_privacy_definer|column|search.search_queries.page_reached|SELECT",
  "influx_privacy_definer|column|search.search_queries.result_count|SELECT",
  "influx_privacy_definer|column|search.search_queries.sort_code|SELECT",
  "influx_privacy_definer|column|search.shortlist_items.added_at|SELECT",
  "influx_privacy_definer|column|search.shortlist_items.creator_account_id|SELECT",
  "influx_privacy_definer|column|search.shortlist_items.note|SELECT",
  "influx_privacy_definer|column|search.shortlist_items.shortlist_id|SELECT",
  "influx_privacy_definer|column|search.shortlists.advertiser_account_id|SELECT",
  "influx_privacy_definer|column|search.shortlists.campaign_id|SELECT",
  "influx_privacy_definer|column|search.shortlists.created_at|SELECT",
  "influx_privacy_definer|column|search.shortlists.id|SELECT",
  "influx_privacy_definer|column|search.shortlists.name|SELECT",
  "influx_privacy_definer|function|search.result_count_band(integer)|EXECUTE",
  "influx_privacy_definer|schema|matching|USAGE",
  "influx_privacy_definer|table|matching.party_blocks|DELETE",
  "influx_privacy_definer|table|search.creator_exposures|DELETE",
  "influx_privacy_definer|table|search.impression_reasons|DELETE",
  "influx_privacy_definer|table|search.search_impressions|DELETE",
  "influx_privacy_definer|table|search.search_queries|DELETE",
  "influx_privacy_definer|table|search.shortlist_items|DELETE",
  "influx_privacy_definer|table|search.shortlists|DELETE",
  // 0319 (L3E commit 06, l3e/modele.md §1 to §3, §8, §9): influx_creator_search_definer owns the
  // brand door search.search_creators() (EXECUTE influx_advertiser only, which reaches the schema
  // search for it and nothing else in it) and its four invoker helpers; it reads its caller, the
  // creator accounts (status, majority), its brand profile and sectors, its campaigns (four columns),
  // layer A of the published and searchable storefronts (the approved visuals by reference, the
  // holding badges of their lines), their refused sectors (E6), the pair and lifted_at of its active
  // blocks (E5), five settings, the open facets, the latest version, the reasons; it inserts its
  // journal lines, their impressions and the exposures. profiles.creator_layer_a() (THE source of
  // layer A, migration role, invoker) is executed by it and by influx_creator (the preview).
  // 0323 (L3F-03, l3f/modele.md §2, §3; EC-L3F-03-8): the doors of the anonymous profile and of a
  // visual (its object relayed by apps/api), executed by the brand alone
  "influx_advertiser|function|search.open_creator_profile(text)|EXECUTE",
  "influx_advertiser|function|search.read_creator_visual(text,uuid)|EXECUTE",
  // 0324 (L3F-04, l3f/modele.md §5; EC-L3F-04-8): the eight doors of the shortlists, by alias,
  // executed by the brand alone
  "influx_advertiser|function|search.add_to_shortlist(uuid,text)|EXECUTE",
  "influx_advertiser|function|search.create_shortlist(text,uuid)|EXECUTE",
  "influx_advertiser|function|search.delete_shortlist(uuid)|EXECUTE",
  "influx_advertiser|function|search.list_shortlists()|EXECUTE",
  "influx_advertiser|function|search.read_shortlist(uuid)|EXECUTE",
  "influx_advertiser|function|search.remove_from_shortlist(uuid,text)|EXECUTE",
  "influx_advertiser|function|search.set_shortlist_note(uuid,text,text)|EXECUTE",
  "influx_advertiser|function|search.update_shortlist(uuid,text,uuid)|EXECUTE",
  "influx_advertiser|function|search.search_creators(jsonb,text,integer,uuid)|EXECUTE",
  "influx_advertiser|schema|search|USAGE",
  // 0320 (L3E commit 07, l3e/modele.md §6, §7): tier 2 reads the deliverables and the targeted
  // countries of the caller's own campaigns
  "influx_creator_search_definer|column|campaigns.campaign_audience_countries.campaign_id|SELECT",
  "influx_creator_search_definer|column|campaigns.campaign_audience_countries.country_code|SELECT",
  "influx_creator_search_definer|column|campaigns.campaign_deliverables.campaign_id|SELECT",
  "influx_creator_search_definer|column|campaigns.campaign_deliverables.format_code|SELECT",
  "influx_creator_search_definer|column|campaigns.campaign_deliverables.network_code|SELECT",
  "influx_creator_search_definer|column|campaigns.campaign_deliverables.slot|SELECT",
  "influx_creator_search_definer|column|campaigns.campaigns.advertiser_account_id|SELECT",
  "influx_creator_search_definer|column|campaigns.campaigns.erased_at|SELECT",
  "influx_creator_search_definer|column|campaigns.campaigns.id|SELECT",
  "influx_creator_search_definer|column|campaigns.campaigns.sector_code|SELECT",
  // 0322 (L3F-02, EC-L3F-02-1): the state of a campaign of origin (L3ES-1)
  "influx_creator_search_definer|column|campaigns.campaigns.status|SELECT",
  "influx_creator_search_definer|column|identity.account_roles.account_id|SELECT",
  "influx_creator_search_definer|column|identity.account_roles.role|SELECT",
  "influx_creator_search_definer|column|identity.accounts.id|SELECT",
  "influx_creator_search_definer|column|identity.accounts.is_adult_attested|SELECT",
  "influx_creator_search_definer|column|identity.accounts.status|SELECT",
  "influx_creator_search_definer|column|matching.party_blocks.advertiser_account_id|SELECT",
  "influx_creator_search_definer|column|matching.party_blocks.creator_account_id|SELECT",
  "influx_creator_search_definer|column|matching.party_blocks.lifted_at|SELECT",
  "influx_creator_search_definer|column|profiles.advertiser_profiles.account_id|SELECT",
  "influx_creator_search_definer|column|profiles.advertiser_profiles.primary_sector_code|SELECT",
  "influx_creator_search_definer|column|profiles.advertiser_profiles.status|SELECT",
  "influx_creator_search_definer|column|profiles.advertiser_secondary_sectors.account_id|SELECT",
  "influx_creator_search_definer|column|profiles.advertiser_secondary_sectors.sector_code|SELECT",
  "influx_creator_search_definer|column|profiles.creator_formats.account_id|SELECT",
  "influx_creator_search_definer|column|profiles.creator_formats.format_code|SELECT",
  "influx_creator_search_definer|column|profiles.creator_public_audience.account_id|SELECT",
  "influx_creator_search_definer|column|profiles.creator_public_audience.bucket|SELECT",
  "influx_creator_search_definer|column|profiles.creator_public_audience.dimension|SELECT",
  "influx_creator_search_definer|column|profiles.creator_public_audience.share_band|SELECT",
  "influx_creator_search_definer|column|profiles.creator_public_networks.account_id|SELECT",
  "influx_creator_search_definer|column|profiles.creator_public_networks.audience_band|SELECT",
  "influx_creator_search_definer|column|profiles.creator_public_networks.comment_band|SELECT",
  "influx_creator_search_definer|column|profiles.creator_public_networks.created_at|SELECT",
  "influx_creator_search_definer|column|profiles.creator_public_networks.engagement_band|SELECT",
  "influx_creator_search_definer|column|profiles.creator_public_networks.figures_measured_at|SELECT",
  "influx_creator_search_definer|column|profiles.creator_public_networks.figures_source|SELECT",
  "influx_creator_search_definer|column|profiles.creator_public_networks.is_primary|SELECT",
  "influx_creator_search_definer|column|profiles.creator_public_networks.listed_at|SELECT",
  "influx_creator_search_definer|column|profiles.creator_public_networks.network_code|SELECT",
  "influx_creator_search_definer|column|profiles.creator_public_networks.publication_frequency_code|SELECT",
  "influx_creator_search_definer|column|profiles.creator_public_networks.reach_band|SELECT",
  "influx_creator_search_definer|column|profiles.creator_public_networks.social_account_id|SELECT",
  "influx_creator_search_definer|column|profiles.creator_public_profiles.accepts_non_monetary|SELECT",
  "influx_creator_search_definer|column|profiles.creator_public_profiles.account_id|SELECT",
  "influx_creator_search_definer|column|profiles.creator_public_profiles.alias|SELECT",
  "influx_creator_search_definer|column|profiles.creator_public_profiles.audience_gender_band|SELECT",
  "influx_creator_search_definer|column|profiles.creator_public_profiles.availability_band|SELECT",
  "influx_creator_search_definer|column|profiles.creator_public_profiles.bio|SELECT",
  "influx_creator_search_definer|column|profiles.creator_public_profiles.collaboration_experience_band|SELECT",
  "influx_creator_search_definer|column|profiles.creator_public_profiles.delivery_lead_band|SELECT",
  "influx_creator_search_definer|column|profiles.creator_public_profiles.headline|SELECT",
  "influx_creator_search_definer|column|profiles.creator_public_profiles.is_searchable|SELECT",
  "influx_creator_search_definer|column|profiles.creator_public_profiles.main_audience_country|SELECT",
  "influx_creator_search_definer|column|profiles.creator_public_profiles.main_audience_share_band|SELECT",
  "influx_creator_search_definer|column|profiles.creator_public_profiles.max_exclusivity_band|SELECT",
  "influx_creator_search_definer|column|profiles.creator_public_profiles.primary_topic_code|SELECT",
  "influx_creator_search_definer|column|profiles.creator_public_profiles.published_at|SELECT",
  "influx_creator_search_definer|column|profiles.creator_public_profiles.residence_country_code|SELECT",
  // 0323 (L3F-03, l3f/modele.md §4): the region, shown on the profile above its threshold (RG15)
  "influx_creator_search_definer|column|profiles.creator_public_profiles.residence_region_code|SELECT",
  "influx_creator_search_definer|column|profiles.creator_public_profiles.status|SELECT",
  "influx_creator_search_definer|column|profiles.creator_public_profiles.travel_scope|SELECT",
  "influx_creator_search_definer|column|profiles.creator_publication_languages.account_id|SELECT",
  "influx_creator_search_definer|column|profiles.creator_publication_languages.language_code|SELECT",
  "influx_creator_search_definer|column|profiles.creator_publication_languages.slot|SELECT",
  "influx_creator_search_definer|column|profiles.creator_refused_sectors.account_id|SELECT",
  "influx_creator_search_definer|column|profiles.creator_refused_sectors.sector_code|SELECT",
  "influx_creator_search_definer|column|profiles.creator_tones.account_id|SELECT",
  "influx_creator_search_definer|column|profiles.creator_tones.slot|SELECT",
  "influx_creator_search_definer|column|profiles.creator_tones.tone_code|SELECT",
  "influx_creator_search_definer|column|profiles.creator_topics.account_id|SELECT",
  "influx_creator_search_definer|column|profiles.creator_topics.slot|SELECT",
  "influx_creator_search_definer|column|profiles.creator_topics.topic_code|SELECT",
  "influx_creator_search_definer|column|profiles.creator_usage_rights.account_id|SELECT",
  "influx_creator_search_definer|column|profiles.creator_usage_rights.inclusion|SELECT",
  "influx_creator_search_definer|column|profiles.creator_usage_rights.usage_right_code|SELECT",
  "influx_creator_search_definer|column|profiles.portfolio_items.account_id|SELECT",
  "influx_creator_search_definer|column|profiles.portfolio_items.caption|SELECT",
  "influx_creator_search_definer|column|profiles.portfolio_items.created_at|SELECT",
  "influx_creator_search_definer|column|profiles.portfolio_items.display_order|SELECT",
  // 0323 (L3F-03, l3f/modele.md §3, -1): the object of an approved visual, read for the relay of
  // apps/api, never served (T9.6 widened)
  "influx_creator_search_definer|column|profiles.portfolio_items.height|SELECT",
  "influx_creator_search_definer|column|profiles.portfolio_items.id|SELECT",
  "influx_creator_search_definer|column|profiles.portfolio_items.object_key|SELECT",
  "influx_creator_search_definer|column|profiles.portfolio_items.state|SELECT",
  "influx_creator_search_definer|column|profiles.portfolio_items.width|SELECT",
  "influx_creator_search_definer|column|search.creator_exposures.creator_account_id|INSERT,SELECT",
  // 0320: first_page_at read (cold before the UTC day), the reasons of its impressions inserted
  "influx_creator_search_definer|column|search.creator_exposures.first_page_at|INSERT,SELECT",
  "influx_creator_search_definer|column|search.impression_reasons.creator_account_id|INSERT",
  "influx_creator_search_definer|column|search.impression_reasons.position|INSERT",
  "influx_creator_search_definer|column|search.impression_reasons.reason_code|INSERT",
  "influx_creator_search_definer|column|search.impression_reasons.reason_params|INSERT",
  "influx_creator_search_definer|column|search.impression_reasons.search_query_id|INSERT",
  "influx_creator_search_definer|column|search.explanation_reasons.code|SELECT",
  "influx_creator_search_definer|column|search.explanation_reasons.is_active|SELECT",
  "influx_creator_search_definer|column|search.explanation_reasons.kind|SELECT",
  "influx_creator_search_definer|column|search.explanation_reasons.param_keys|SELECT",
  "influx_creator_search_definer|column|search.explanation_reasons.tier|SELECT",
  "influx_creator_search_definer|column|search.facet_config_versions.version|SELECT",
  "influx_creator_search_definer|column|search.facet_settings.facet_code|SELECT",
  "influx_creator_search_definer|column|search.facet_settings.is_open|SELECT",
  "influx_creator_search_definer|column|search.facet_settings.wave|SELECT",
  // 0323 (L3F-03, l3f/modele.md §2): its openings of a profile, counted by the bucket and inserted;
  // the origin of an opening (the filters and the campaign of its own searches, their impressions
  // read and opened once)
  "influx_creator_search_definer|column|search.profile_openings.account_id|INSERT,SELECT",
  "influx_creator_search_definer|column|search.profile_openings.created_at|SELECT",
  // 0324 (L3F-04, modele -5): the creator of its openings read (an alias already served)
  "influx_creator_search_definer|column|search.profile_openings.creator_account_id|INSERT,SELECT",
  "influx_creator_search_definer|column|search.profile_openings.id|SELECT",
  "influx_creator_search_definer|column|search.profile_openings.outcome|INSERT,SELECT",
  "influx_creator_search_definer|column|search.profile_openings.request_id|INSERT",
  "influx_creator_search_definer|column|search.profile_openings.search_query_id|INSERT",
  "influx_creator_search_definer|column|search.search_impressions.cold_quota|INSERT",
  "influx_creator_search_definer|column|search.search_impressions.creator_account_id|INSERT,SELECT",
  "influx_creator_search_definer|column|search.search_impressions.opened_at|UPDATE",
  "influx_creator_search_definer|column|search.search_impressions.rank|INSERT",
  "influx_creator_search_definer|column|search.search_impressions.search_query_id|INSERT,SELECT",
  "influx_creator_search_definer|column|search.search_impressions.vigilance_code|INSERT",
  "influx_creator_search_definer|column|search.search_impressions.was_opened|SELECT,UPDATE",
  "influx_creator_search_definer|column|search.search_queries.account_id|INSERT,SELECT",
  "influx_creator_search_definer|column|search.search_queries.actor_role|INSERT",
  "influx_creator_search_definer|column|search.search_queries.blocked_by_k_anonymity|INSERT",
  "influx_creator_search_definer|column|search.search_queries.campaign_id|INSERT,SELECT",
  "influx_creator_search_definer|column|search.search_queries.created_at|SELECT",
  "influx_creator_search_definer|column|search.search_queries.facet_config_version|INSERT",
  "influx_creator_search_definer|column|search.search_queries.filters|INSERT,SELECT",
  "influx_creator_search_definer|column|search.search_queries.id|SELECT",
  "influx_creator_search_definer|column|search.search_queries.outcome|INSERT,SELECT",
  "influx_creator_search_definer|column|search.search_queries.page_reached|INSERT",
  "influx_creator_search_definer|column|search.search_queries.request_id|INSERT",
  "influx_creator_search_definer|column|search.search_queries.result_count|INSERT",
  "influx_creator_search_definer|column|search.search_queries.sort_code|INSERT",
  "influx_creator_search_definer|column|search.search_queries.view_mode|INSERT",
  "influx_creator_search_definer|column|search.search_settings.key|SELECT",
  // 0324 (L3F-04, l3f/modele.md §5): the caller's own shortlists and their items, by its doors
  "influx_creator_search_definer|column|search.shortlist_items.added_at|SELECT",
  "influx_creator_search_definer|column|search.shortlist_items.creator_account_id|INSERT,SELECT",
  "influx_creator_search_definer|column|search.shortlist_items.note|SELECT,UPDATE",
  "influx_creator_search_definer|column|search.shortlist_items.shortlist_id|INSERT,SELECT",
  "influx_creator_search_definer|column|search.shortlists.advertiser_account_id|INSERT,SELECT",
  "influx_creator_search_definer|column|search.shortlists.campaign_id|INSERT,SELECT,UPDATE",
  "influx_creator_search_definer|column|search.shortlists.created_at|SELECT",
  "influx_creator_search_definer|column|search.shortlists.id|SELECT",
  "influx_creator_search_definer|column|search.shortlists.name|INSERT,SELECT,UPDATE",
  "influx_creator_search_definer|table|search.shortlist_items|DELETE",
  "influx_creator_search_definer|table|search.shortlists|DELETE",
  "influx_creator_search_definer|column|search.search_settings.value|SELECT",
  "influx_creator_search_definer|column|verification.badges.account_id|SELECT",
  "influx_creator_search_definer|column|verification.badges.granted_at|SELECT",
  "influx_creator_search_definer|column|verification.badges.level|SELECT",
  "influx_creator_search_definer|column|verification.badges.social_account_id|SELECT",
  "influx_creator_search_definer|column|verification.badges.state|SELECT",
  "influx_creator_search_definer|function|influx.current_account_id()|EXECUTE",
  "influx_creator_search_definer|function|influx.current_account_role()|EXECUTE",
  "influx_creator_search_definer|function|profiles.creator_layer_a(uuid)|EXECUTE",
  "influx_creator_search_definer|function|search.check_creator_search_filters(jsonb)|EXECUTE",
  // 0324 (L3F-04): the eight doors of the shortlists and their six invoker helpers
  "influx_creator_search_definer|function|search.add_to_shortlist(uuid,text)|EXECUTE",
  "influx_creator_search_definer|function|search.anonymous_card(uuid)|EXECUTE",
  "influx_creator_search_definer|function|search.check_shortlist_name(text)|EXECUTE",
  "influx_creator_search_definer|function|search.create_shortlist(text,uuid)|EXECUTE",
  "influx_creator_search_definer|function|search.delete_shortlist(uuid)|EXECUTE",
  "influx_creator_search_definer|function|search.list_shortlists()|EXECUTE",
  "influx_creator_search_definer|function|search.read_shortlist(uuid)|EXECUTE",
  "influx_creator_search_definer|function|search.remove_from_shortlist(uuid,text)|EXECUTE",
  "influx_creator_search_definer|function|search.selection_limit(text)|EXECUTE",
  "influx_creator_search_definer|function|search.set_shortlist_note(uuid,text,text)|EXECUTE",
  "influx_creator_search_definer|function|search.shortlist_creator(uuid,text,uuid)|EXECUTE",
  "influx_creator_search_definer|function|search.shortlist_gate()|EXECUTE",
  "influx_creator_search_definer|function|search.shortlist_summaries(uuid,uuid)|EXECUTE",
  "influx_creator_search_definer|function|search.update_shortlist(uuid,text,uuid)|EXECUTE",
  "influx_creator_search_definer|function|search.creator_candidates(text,uuid,jsonb,uuid)|EXECUTE",
  // 0323 (L3F-03): the bucket of the openings, the region, the doors of the profile and of a visual
  "influx_creator_search_definer|function|search.creator_open_retry_after(uuid)|EXECUTE",
  "influx_creator_search_definer|function|search.creator_order(uuid[],jsonb,text,uuid,integer,integer,date)|EXECUTE",
  "influx_creator_search_definer|function|search.creator_search_retry_after(uuid)|EXECUTE",
  "influx_creator_search_definer|function|search.displayed_region(uuid)|EXECUTE",
  // 0322 (L3F-02, EC-L3F-02-1): the admission of a campaign of origin (L3ES-1)
  "influx_creator_search_definer|function|search.is_admitted_campaign(uuid,uuid)|EXECUTE",
  "influx_creator_search_definer|function|search.open_creator_profile(text)|EXECUTE",
  "influx_creator_search_definer|function|search.read_creator_visual(text,uuid)|EXECUTE",
  "influx_creator_search_definer|function|search.require_creator_searcher()|EXECUTE",
  "influx_creator_search_definer|function|search.result_count_band(integer)|EXECUTE",
  "influx_creator_search_definer|function|search.search_creators(jsonb,text,integer,uuid)|EXECUTE",
  "influx_creator_search_definer|schema|campaigns|USAGE",
  "influx_creator_search_definer|schema|identity|USAGE",
  "influx_creator_search_definer|schema|influx|USAGE",
  "influx_creator_search_definer|schema|matching|USAGE",
  "influx_creator_search_definer|schema|profiles|USAGE",
  "influx_creator_search_definer|schema|search|USAGE",
  "influx_creator_search_definer|schema|verification|USAGE",
  "influx_creator|function|profiles.creator_layer_a(uuid)|EXECUTE",
  // 0325 (L3F-05, l3f/modele.md §6; EC-L3F-05-4, -7): the request for a selection by the team. The
  // brand executes its door; the owner reads its caller's language, the policy of queue 9 and its
  // requests (the bound), inserts the deposit, computes the deadline and writes the register
  "influx_advertiser|function|search.request_team_selection(jsonb,uuid,text,uuid)|EXECUTE",
  "influx_creator_search_definer|column|backoffice.sla_policies.business_hours|SELECT",
  "influx_creator_search_definer|column|backoffice.sla_policies.is_active|SELECT",
  "influx_creator_search_definer|column|backoffice.sla_policies.queue_code|SELECT",
  "influx_creator_search_definer|column|backoffice.sla_policies.target_decision_minutes|SELECT",
  "influx_creator_search_definer|column|identity.accounts.preferred_language|SELECT",
  "influx_creator_search_definer|column|search.selection_requests.advertiser_account_id|INSERT,SELECT",
  "influx_creator_search_definer|column|search.selection_requests.campaign_id|INSERT",
  "influx_creator_search_definer|column|search.selection_requests.created_at|SELECT",
  "influx_creator_search_definer|column|search.selection_requests.filters|INSERT",
  "influx_creator_search_definer|column|search.selection_requests.id|SELECT",
  "influx_creator_search_definer|column|search.selection_requests.language|INSERT",
  "influx_creator_search_definer|column|search.selection_requests.message|INSERT",
  "influx_creator_search_definer|column|search.selection_requests.sla_due_at|INSERT,SELECT",
  "influx_creator_search_definer|function|audit.append(text,text,uuid,jsonb)|EXECUTE",
  "influx_creator_search_definer|function|backoffice.business_deadline(text,timestamp with time zone,integer)|EXECUTE",
  "influx_creator_search_definer|function|search.request_team_selection(jsonb,uuid,text,uuid)|EXECUTE",
  "influx_creator_search_definer|schema|audit|USAGE",
  "influx_creator_search_definer|schema|backoffice|USAGE",
  // 0325 (L3F-05, 04 §9): the erasure of the openings and of the requests; the export of the requests
  "influx_privacy_definer|column|search.profile_openings.account_id|SELECT",
  "influx_privacy_definer|column|search.profile_openings.creator_account_id|SELECT",
  "influx_privacy_definer|column|search.selection_requests.advertiser_account_id|SELECT",
  "influx_privacy_definer|column|search.selection_requests.campaign_id|SELECT",
  "influx_privacy_definer|column|search.selection_requests.created_at|SELECT",
  "influx_privacy_definer|column|search.selection_requests.filters|SELECT",
  "influx_privacy_definer|column|search.selection_requests.id|SELECT",
  "influx_privacy_definer|column|search.selection_requests.language|SELECT",
  "influx_privacy_definer|column|search.selection_requests.message|SELECT",
  "influx_privacy_definer|column|search.selection_requests.state|SELECT",
  "influx_privacy_definer|table|search.profile_openings|DELETE",
  "influx_privacy_definer|table|search.selection_requests|DELETE",
  // 0326 (L3F-06, l3f/modele.md §7): CA45, CA46 and the openings in AL21; the owner of the alert reads
  // the filters of a search (compared, never served), the openings, whether a list gained a creator
  // and whether a request was made: never a name, a note, a message nor a creator of a list
  "influx_search_admin_definer|column|search.profile_openings.account_id|SELECT",
  "influx_search_admin_definer|column|search.profile_openings.created_at|SELECT",
  "influx_search_admin_definer|column|search.profile_openings.creator_account_id|SELECT",
  "influx_search_admin_definer|column|search.profile_openings.outcome|SELECT",
  "influx_search_admin_definer|column|search.search_queries.blocked_by_k_anonymity|SELECT",
  "influx_search_admin_definer|column|search.search_queries.filters|SELECT",
  "influx_search_admin_definer|column|search.search_queries.page_reached|SELECT",
  "influx_search_admin_definer|column|search.selection_requests.advertiser_account_id|SELECT",
  "influx_search_admin_definer|column|search.selection_requests.created_at|SELECT",
  "influx_search_admin_definer|column|search.shortlist_items.added_at|SELECT",
  "influx_search_admin_definer|column|search.shortlist_items.shortlist_id|SELECT",
  "influx_search_admin_definer|column|search.shortlists.advertiser_account_id|SELECT",
  "influx_search_admin_definer|column|search.shortlists.id|SELECT",
  // 0328 (L3G-04, l3g/modele.md §1 to §3): influx_agent_search_definer owns the agents' identified door
  // search.search_creators_identified() (EXECUTE influx_agent and influx_admin; USAGE on search to
  // influx_agent) and its three invoker helpers; it executes the engine, the order, the closed entry of
  // the base and the admission of the brand's owner (one engine, RG4); it reads its caller, the creator
  // accounts (status, majority, declared status, agent in charge), the first name of an agent, the
  // admitted campaigns of every brand, their deliverables and countries and the sectors of their brand,
  // layer A of the searchable storefronts with their residence, their refused sectors, the names and
  // city of the identity (never a contact detail), the network lines with their exact figures, the
  // exact audience by country, the holding badges and what an agent observed, the pair of the active
  // blocks, two settings, the facets, the version, the reasons and the exposures (read, RG87); it
  // inserts its identified journal lines, their impressions and reasons. AL21 reads view_mode (EC-L3G-5).
  "influx_admin|function|search.search_creators_identified(jsonb,text,integer,uuid,uuid)|EXECUTE",
  "influx_agent_search_definer|column|campaigns.campaign_audience_countries.campaign_id|SELECT",
  "influx_agent_search_definer|column|campaigns.campaign_audience_countries.country_code|SELECT",
  "influx_agent_search_definer|column|campaigns.campaign_deliverables.campaign_id|SELECT",
  "influx_agent_search_definer|column|campaigns.campaign_deliverables.format_code|SELECT",
  "influx_agent_search_definer|column|campaigns.campaign_deliverables.network_code|SELECT",
  "influx_agent_search_definer|column|campaigns.campaign_deliverables.slot|SELECT",
  "influx_agent_search_definer|column|campaigns.campaigns.advertiser_account_id|SELECT",
  "influx_agent_search_definer|column|campaigns.campaigns.erased_at|SELECT",
  "influx_agent_search_definer|column|campaigns.campaigns.id|SELECT",
  "influx_agent_search_definer|column|campaigns.campaigns.sector_code|SELECT",
  "influx_agent_search_definer|column|campaigns.campaigns.status|SELECT",
  "influx_agent_search_definer|column|identity.account_roles.account_id|SELECT",
  "influx_agent_search_definer|column|identity.account_roles.role|SELECT",
  "influx_agent_search_definer|column|identity.accounts.declared_status|SELECT",
  "influx_agent_search_definer|column|identity.accounts.id|SELECT",
  "influx_agent_search_definer|column|identity.accounts.is_adult_attested|SELECT",
  "influx_agent_search_definer|column|identity.accounts.owner_agent_id|SELECT",
  "influx_agent_search_definer|column|identity.accounts.status|SELECT",
  "influx_agent_search_definer|column|identity.agent_profiles.account_id|SELECT",
  "influx_agent_search_definer|column|identity.agent_profiles.first_name|SELECT",
  "influx_agent_search_definer|column|identity.agent_profiles.is_active|SELECT",
  "influx_agent_search_definer|column|matching.party_blocks.advertiser_account_id|SELECT",
  "influx_agent_search_definer|column|matching.party_blocks.creator_account_id|SELECT",
  "influx_agent_search_definer|column|matching.party_blocks.lifted_at|SELECT",
  "influx_agent_search_definer|column|profiles.advertiser_profiles.account_id|SELECT",
  "influx_agent_search_definer|column|profiles.advertiser_profiles.primary_sector_code|SELECT",
  "influx_agent_search_definer|column|profiles.advertiser_secondary_sectors.account_id|SELECT",
  "influx_agent_search_definer|column|profiles.advertiser_secondary_sectors.sector_code|SELECT",
  "influx_agent_search_definer|column|profiles.creator_audience_countries.account_id|SELECT",
  "influx_agent_search_definer|column|profiles.creator_audience_countries.country_code|SELECT",
  "influx_agent_search_definer|column|profiles.creator_audience_countries.share_percent|SELECT",
  "influx_agent_search_definer|column|profiles.creator_audience_countries.slot|SELECT",
  "influx_agent_search_definer|column|profiles.creator_audience_countries.social_account_id|SELECT",
  "influx_agent_search_definer|column|profiles.creator_formats.account_id|SELECT",
  "influx_agent_search_definer|column|profiles.creator_formats.format_code|SELECT",
  "influx_agent_search_definer|column|profiles.creator_identities.account_id|SELECT",
  "influx_agent_search_definer|column|profiles.creator_identities.city|SELECT",
  "influx_agent_search_definer|column|profiles.creator_identities.legal_first_name|SELECT",
  "influx_agent_search_definer|column|profiles.creator_identities.legal_last_name|SELECT",
  "influx_agent_search_definer|column|profiles.creator_public_networks.account_id|SELECT",
  "influx_agent_search_definer|column|profiles.creator_public_networks.audience_band|SELECT",
  "influx_agent_search_definer|column|profiles.creator_public_networks.created_at|SELECT",
  "influx_agent_search_definer|column|profiles.creator_public_networks.figures_measured_at|SELECT",
  "influx_agent_search_definer|column|profiles.creator_public_networks.is_primary|SELECT",
  "influx_agent_search_definer|column|profiles.creator_public_networks.listed_at|SELECT",
  "influx_agent_search_definer|column|profiles.creator_public_networks.network_code|SELECT",
  "influx_agent_search_definer|column|profiles.creator_public_networks.social_account_id|SELECT",
  "influx_agent_search_definer|column|profiles.creator_public_profiles.account_id|SELECT",
  "influx_agent_search_definer|column|profiles.creator_public_profiles.alias|SELECT",
  "influx_agent_search_definer|column|profiles.creator_public_profiles.availability_band|SELECT",
  "influx_agent_search_definer|column|profiles.creator_public_profiles.is_searchable|SELECT",
  "influx_agent_search_definer|column|profiles.creator_public_profiles.main_audience_country|SELECT",
  "influx_agent_search_definer|column|profiles.creator_public_profiles.main_audience_share_band|SELECT",
  "influx_agent_search_definer|column|profiles.creator_public_profiles.primary_topic_code|SELECT",
  "influx_agent_search_definer|column|profiles.creator_public_profiles.published_at|SELECT",
  "influx_agent_search_definer|column|profiles.creator_public_profiles.residence_country_code|SELECT",
  "influx_agent_search_definer|column|profiles.creator_public_profiles.residence_region_code|SELECT",
  "influx_agent_search_definer|column|profiles.creator_public_profiles.status|SELECT",
  "influx_agent_search_definer|column|profiles.creator_publication_languages.account_id|SELECT",
  "influx_agent_search_definer|column|profiles.creator_publication_languages.language_code|SELECT",
  "influx_agent_search_definer|column|profiles.creator_publication_languages.slot|SELECT",
  "influx_agent_search_definer|column|profiles.creator_refused_sectors.account_id|SELECT",
  "influx_agent_search_definer|column|profiles.creator_refused_sectors.sector_code|SELECT",
  "influx_agent_search_definer|column|profiles.creator_social_accounts.account_id|SELECT",
  "influx_agent_search_definer|column|profiles.creator_social_accounts.avg_comments_per_post|SELECT",
  "influx_agent_search_definer|column|profiles.creator_social_accounts.engagement_rate_bp|SELECT",
  "influx_agent_search_definer|column|profiles.creator_social_accounts.figures_measured_at|SELECT",
  "influx_agent_search_definer|column|profiles.creator_social_accounts.followers_count|SELECT",
  "influx_agent_search_definer|column|profiles.creator_social_accounts.handle|SELECT",
  "influx_agent_search_definer|column|profiles.creator_social_accounts.id|SELECT",
  "influx_agent_search_definer|column|profiles.creator_social_accounts.is_primary|SELECT",
  "influx_agent_search_definer|column|profiles.creator_social_accounts.network_code|SELECT",
  "influx_agent_search_definer|column|profiles.creator_social_accounts.posts_last_30_days|SELECT",
  "influx_agent_search_definer|column|profiles.creator_social_accounts.profile_url|SELECT",
  "influx_agent_search_definer|column|profiles.creator_social_accounts.pseudonym|SELECT",
  "influx_agent_search_definer|column|search.creator_exposures.creator_account_id|SELECT",
  "influx_agent_search_definer|column|search.creator_exposures.first_page_at|SELECT",
  "influx_agent_search_definer|column|search.explanation_reasons.code|SELECT",
  "influx_agent_search_definer|column|search.explanation_reasons.is_active|SELECT",
  "influx_agent_search_definer|column|search.explanation_reasons.kind|SELECT",
  "influx_agent_search_definer|column|search.explanation_reasons.param_keys|SELECT",
  "influx_agent_search_definer|column|search.facet_config_versions.version|SELECT",
  "influx_agent_search_definer|column|search.facet_settings.facet_code|SELECT",
  "influx_agent_search_definer|column|search.facet_settings.is_open|SELECT",
  "influx_agent_search_definer|column|search.facet_settings.wave|SELECT",
  "influx_agent_search_definer|column|search.impression_reasons.creator_account_id|INSERT",
  "influx_agent_search_definer|column|search.impression_reasons.position|INSERT",
  "influx_agent_search_definer|column|search.impression_reasons.reason_code|INSERT",
  "influx_agent_search_definer|column|search.impression_reasons.reason_params|INSERT",
  "influx_agent_search_definer|column|search.impression_reasons.search_query_id|INSERT",
  "influx_agent_search_definer|column|search.search_impressions.cold_quota|INSERT",
  "influx_agent_search_definer|column|search.search_impressions.creator_account_id|INSERT",
  "influx_agent_search_definer|column|search.search_impressions.rank|INSERT",
  "influx_agent_search_definer|column|search.search_impressions.search_query_id|INSERT",
  "influx_agent_search_definer|column|search.search_impressions.vigilance_code|INSERT",
  "influx_agent_search_definer|column|search.search_queries.account_id|INSERT,SELECT",
  "influx_agent_search_definer|column|search.search_queries.actor_role|INSERT",
  "influx_agent_search_definer|column|search.search_queries.blocked_by_k_anonymity|INSERT",
  "influx_agent_search_definer|column|search.search_queries.campaign_id|INSERT",
  "influx_agent_search_definer|column|search.search_queries.facet_config_version|INSERT",
  "influx_agent_search_definer|column|search.search_queries.filters|INSERT",
  "influx_agent_search_definer|column|search.search_queries.id|SELECT",
  "influx_agent_search_definer|column|search.search_queries.outcome|INSERT",
  "influx_agent_search_definer|column|search.search_queries.page_reached|INSERT",
  "influx_agent_search_definer|column|search.search_queries.request_id|INSERT",
  "influx_agent_search_definer|column|search.search_queries.result_count|INSERT",
  "influx_agent_search_definer|column|search.search_queries.sort_code|INSERT",
  "influx_agent_search_definer|column|search.search_queries.view_mode|INSERT,SELECT",
  "influx_agent_search_definer|column|search.search_settings.key|SELECT",
  "influx_agent_search_definer|column|search.search_settings.value|SELECT",
  "influx_agent_search_definer|column|verification.badges.account_id|SELECT",
  "influx_agent_search_definer|column|verification.badges.granted_at|SELECT",
  "influx_agent_search_definer|column|verification.badges.level|SELECT",
  "influx_agent_search_definer|column|verification.badges.observed_avg_comments|SELECT",
  "influx_agent_search_definer|column|verification.badges.observed_engagement_bp|SELECT",
  "influx_agent_search_definer|column|verification.badges.observed_followers|SELECT",
  "influx_agent_search_definer|column|verification.badges.observed_posts_last_30_days|SELECT",
  "influx_agent_search_definer|column|verification.badges.social_account_id|SELECT",
  "influx_agent_search_definer|column|verification.badges.state|SELECT",
  "influx_agent_search_definer|function|influx.current_aal()|EXECUTE",
  "influx_agent_search_definer|function|influx.current_account_id()|EXECUTE",
  "influx_agent_search_definer|function|influx.current_account_role()|EXECUTE",
  "influx_agent_search_definer|function|influx.has_aal2()|EXECUTE",
  "influx_agent_search_definer|function|search.check_creator_search_filters(jsonb)|EXECUTE",
  "influx_agent_search_definer|function|search.check_identified_search_filters(jsonb)|EXECUTE",
  "influx_agent_search_definer|function|search.creator_candidates(text,uuid,jsonb,uuid)|EXECUTE",
  "influx_agent_search_definer|function|search.creator_order(uuid[],jsonb,text,uuid,integer,integer,date)|EXECUTE",
  "influx_agent_search_definer|function|search.identified_creator_row(uuid,uuid)|EXECUTE",
  "influx_agent_search_definer|function|search.is_admitted_campaign(uuid,uuid)|EXECUTE",
  "influx_agent_search_definer|function|search.require_identified_searcher()|EXECUTE",
  "influx_agent_search_definer|function|search.search_creators_identified(jsonb,text,integer,uuid,uuid)|EXECUTE",
  "influx_agent_search_definer|schema|campaigns|USAGE",
  "influx_agent_search_definer|schema|identity|USAGE",
  "influx_agent_search_definer|schema|influx|USAGE",
  "influx_agent_search_definer|schema|matching|USAGE",
  "influx_agent_search_definer|schema|profiles|USAGE",
  "influx_agent_search_definer|schema|search|USAGE",
  "influx_agent_search_definer|schema|verification|USAGE",
  "influx_agent|function|search.search_creators_identified(jsonb,text,integer,uuid,uuid)|EXECUTE",
  "influx_agent|schema|search|USAGE",
  "influx_search_admin_definer|column|search.search_queries.view_mode|SELECT",
  // 0329 (L3G-05, l3g/modele.md §4): influx_agent_search_definer owns the prefill of « Compatible
  // creators », search.prefill_campaign_filters() (EXECUTE influx_agent and influx_admin), and
  // search.prefill_diff() (invoker, no right); it reads the title of an admitted campaign, the rank of
  // its audience countries, its topics, audience bands and languages; it inserts and reads back its own
  // prefills and writes the link of a search to its prefill (prefill_id).
  "influx_admin|function|search.prefill_campaign_filters(uuid)|EXECUTE",
  "influx_agent|function|search.prefill_campaign_filters(uuid)|EXECUTE",
  "influx_agent_search_definer|column|campaigns.campaign_audience_bands.audience_band_code|SELECT",
  "influx_agent_search_definer|column|campaigns.campaign_audience_bands.campaign_id|SELECT",
  "influx_agent_search_definer|column|campaigns.campaign_audience_countries.slot|SELECT",
  "influx_agent_search_definer|column|campaigns.campaign_audience_languages.campaign_id|SELECT",
  "influx_agent_search_definer|column|campaigns.campaign_audience_languages.language_code|SELECT",
  "influx_agent_search_definer|column|campaigns.campaign_topics.campaign_id|SELECT",
  "influx_agent_search_definer|column|campaigns.campaign_topics.slot|SELECT",
  "influx_agent_search_definer|column|campaigns.campaign_topics.topic_code|SELECT",
  "influx_agent_search_definer|column|campaigns.campaigns.title|SELECT",
  "influx_agent_search_definer|column|search.campaign_prefills.account_id|INSERT,SELECT",
  "influx_agent_search_definer|column|search.campaign_prefills.campaign_id|INSERT,SELECT",
  "influx_agent_search_definer|column|search.campaign_prefills.created_at|SELECT",
  "influx_agent_search_definer|column|search.campaign_prefills.id|SELECT",
  "influx_agent_search_definer|column|search.campaign_prefills.proposed|INSERT,SELECT",
  "influx_agent_search_definer|column|search.search_queries.prefill_id|INSERT",
  "influx_agent_search_definer|function|search.prefill_campaign_filters(uuid)|EXECUTE",
  "influx_agent_search_definer|function|search.prefill_diff(jsonb,jsonb)|EXECUTE",
  // 0330 (L3G-06, l3g/modele.md §5): queue 9. Agent and admin read every column of the requests in
  // aal2; influx_agent_search_definer owns the four doors (EXECUTE influx_agent and influx_admin) and
  // the invoker gate search.lock_held_team_selection_request(); it reads the length of a lock
  // (claim_expiry_minutes), the claim of a request and the agent holding its brand (15 RG36), writes
  // the claim and the closure, and the register through audit.append().
  ...[
    "id",
    "advertiser_account_id",
    "campaign_id",
    "filters",
    "language",
    "message",
    "state",
    "sla_due_at",
    "created_at",
    "claimed_by_account_id",
    "claimed_at",
    "claim_expires_at",
    "closed_at",
    "closed_by_account_id",
    "close_reason_code",
    "close_note",
  ].flatMap((column) => [
    `influx_admin|column|search.selection_requests.${column}|SELECT`,
    `influx_agent|column|search.selection_requests.${column}|SELECT`,
  ]),
  ...[
    "search.close_team_selection_request(uuid,text,text)",
    "search.extend_team_selection_claim(uuid)",
    "search.open_team_selection_request(uuid)",
    "search.release_team_selection_request(uuid)",
  ].flatMap((door) => [
    `influx_admin|function|${door}|EXECUTE`,
    `influx_agent|function|${door}|EXECUTE`,
    `influx_agent_search_definer|function|${door}|EXECUTE`,
  ]),
  "influx_agent_search_definer|column|backoffice.operational_settings.key|SELECT",
  "influx_agent_search_definer|column|backoffice.operational_settings.value|SELECT",
  "influx_agent_search_definer|column|search.selection_requests.advertiser_account_id|SELECT",
  "influx_agent_search_definer|column|search.selection_requests.claim_expires_at|SELECT,UPDATE",
  "influx_agent_search_definer|column|search.selection_requests.claimed_at|SELECT,UPDATE",
  "influx_agent_search_definer|column|search.selection_requests.claimed_by_account_id|SELECT,UPDATE",
  "influx_agent_search_definer|column|search.selection_requests.close_note|UPDATE",
  "influx_agent_search_definer|column|search.selection_requests.close_reason_code|UPDATE",
  "influx_agent_search_definer|column|search.selection_requests.closed_at|UPDATE",
  "influx_agent_search_definer|column|search.selection_requests.closed_by_account_id|UPDATE",
  "influx_agent_search_definer|column|search.selection_requests.id|SELECT",
  "influx_agent_search_definer|column|search.selection_requests.state|SELECT,UPDATE",
  "influx_agent_search_definer|function|audit.append(text,text,uuid,jsonb)|EXECUTE",
  "influx_agent_search_definer|function|search.lock_held_team_selection_request(uuid,uuid)|EXECUTE",
  "influx_agent_search_definer|schema|audit|USAGE",
  "influx_agent_search_definer|schema|backoffice|USAGE",
  // 0331 (L3G-07, l3g/modele.md §6): the daily counters of critical mass. influx_maintenance_definer
  // owns ops.compute_supply_counters() (EXECUTE influx_worker): it reads the published storefronts
  // (layer A) and the attestation of their account, replaces the rows of the UTC day; never layer I
  // nor search_settings. influx_search_admin_definer owns the two readers of the admins
  // (search.critical_mass_alerts(), search.read_supply_counters(); EXECUTE influx_admin) and reads
  // the counters.
  "influx_admin|function|search.critical_mass_alerts()|EXECUTE",
  "influx_admin|function|search.read_supply_counters()|EXECUTE",
  "influx_worker|function|ops.compute_supply_counters(uuid,smallint)|EXECUTE",
  "influx_maintenance_definer|column|identity.accounts.is_adult_attested|SELECT",
  "influx_maintenance_definer|column|profiles.creator_public_profiles.account_id|SELECT",
  "influx_maintenance_definer|column|profiles.creator_public_profiles.is_searchable|SELECT",
  "influx_maintenance_definer|column|profiles.creator_public_profiles.main_audience_country|SELECT",
  "influx_maintenance_definer|column|profiles.creator_public_profiles.primary_topic_code|SELECT",
  // UPDATE from 0344 (RUH commit 11): a profile waiting for its ownership sent back to draft
  "influx_maintenance_definer|column|profiles.creator_public_profiles.status|SELECT,UPDATE",
  "influx_maintenance_definer|column|search.supply_counters.computed_at|INSERT",
  "influx_maintenance_definer|column|search.supply_counters.dimension|INSERT",
  "influx_maintenance_definer|column|search.supply_counters.dimension_value|INSERT",
  "influx_maintenance_definer|column|search.supply_counters.published_profiles_count|INSERT",
  "influx_maintenance_definer|column|search.supply_counters.searchable_profiles_count|INSERT",
  "influx_maintenance_definer|column|search.supply_counters.snapshot_on|INSERT,SELECT",
  "influx_maintenance_definer|function|ops.compute_supply_counters(uuid,smallint)|EXECUTE",
  "influx_maintenance_definer|schema|search|USAGE",
  "influx_maintenance_definer|table|search.supply_counters|DELETE",
  ...[
    "snapshot_on",
    "dimension",
    "dimension_value",
    "published_profiles_count",
    "searchable_profiles_count",
    "computed_at",
  ].map(
    (column) =>
      `influx_search_admin_definer|column|search.supply_counters.${column}|SELECT`,
  ),
  "influx_search_admin_definer|function|search.critical_mass_alerts()|EXECUTE",
  "influx_search_admin_definer|function|search.read_supply_counters()|EXECUTE",
  // 0332 (L3G-08, l3g/modele.md §7; D84, D38 Q2): the two writers of the settings (new signatures
  // above) consume a peer's 2V through the wrapper of 0231, now executed by their owner too (no right
  // of it on backoffice.dual_control_requests)
  "influx_search_admin_definer|function|backoffice.consume_dual_control_for(uuid,uuid,text,jsonb,text)|EXECUTE",
  // 0333 (L3G-08b, l3g/modele.md §7): the reader of the settings of the admins, (key, value) of the
  // ten keys; no right of table nor of column widened (EC-L3G-08b-1: who and when stay in audit.*)
  "influx_admin|function|search.read_search_settings()|EXECUTE",
  "influx_search_admin_definer|function|search.read_search_settings()|EXECUTE",
  // 0335 (RUD-03, modele-secu.md S-1): the journaled door of a visual of the creator record (RU-42);
  // its owner already reads what it returns (0244): no right of table nor of column widened
  "influx_admin|function|profiles.read_creator_visual_for_agent(uuid,uuid,text)|EXECUTE",
  "influx_agent|function|profiles.read_creator_visual_for_agent(uuid,uuid,text)|EXECUTE",
  "influx_moderation_definer|function|profiles.read_creator_visual_for_agent(uuid,uuid,text)|EXECUTE",
  // 0337 (RUD-07, modele-secu.md S-3): the door of the brand page, the creator alone; its owner already
  // reads and writes what it needs (0314, 0317): no right of table nor of column widened
  "influx_campaign_feed_definer|function|search.read_open_campaigns_of_brand(uuid)|EXECUTE",
  "influx_creator|function|search.read_open_campaigns_of_brand(uuid)|EXECUTE",
  // 0337 (RUD-07, S-6): layer A of a creator read by an agent for the anonymous view of a record, the
  // invoker function of 0319 under the policies of the agent: no right of table nor of column widened
  "influx_admin|function|profiles.creator_layer_a(uuid)|EXECUTE",
  "influx_agent|function|profiles.creator_layer_a(uuid)|EXECUTE",
  // 0338 (RUD-08, RU-22, modele-secu.md S-4): the shortlist joined to a request. Agent and admin read the
  // frozen creators and the flag in aal2; the owner of the door inserts both for its caller; the
  // erasure reads and deletes them, the export counts them. Never a right of a member role (S-4 (4))
  ...["request_id", "creator_account_id", "position"].flatMap((column) => [
    `influx_admin|column|search.selection_request_creators.${column}|SELECT`,
    `influx_agent|column|search.selection_request_creators.${column}|SELECT`,
    `influx_creator_search_definer|column|search.selection_request_creators.${column}|INSERT`,
  ]),
  "influx_admin|column|search.selection_requests.selection_joined|SELECT",
  "influx_agent|column|search.selection_requests.selection_joined|SELECT",
  "influx_creator_search_definer|column|search.selection_requests.selection_joined|INSERT",
  "influx_privacy_definer|column|search.selection_request_creators.creator_account_id|SELECT",
  "influx_privacy_definer|column|search.selection_request_creators.request_id|SELECT",
  "influx_privacy_definer|column|search.selection_requests.selection_joined|SELECT",
  "influx_privacy_definer|table|search.selection_request_creators|DELETE",
  // 0339 (RUG fix-5, D99, 09 RG3 note): the brand withdraws its campaign never published. The owner of
  // its doors reads the first publication and the withdrawal, writes the withdrawal and its author,
  // withdraws the open entry of queue 7 and lifts its claim (the state: above); EXECUTE to the brand only
  "influx_advertiser|function|campaigns.withdraw_own_campaign(uuid)|EXECUTE",
  "influx_campaign_definer|function|campaigns.withdraw_own_campaign(uuid)|EXECUTE",
  "influx_campaign_definer|column|campaigns.campaigns.first_published_at|SELECT",
  "influx_campaign_definer|column|campaigns.campaigns.withdrawn_at|SELECT,UPDATE",
  "influx_campaign_definer|column|campaigns.campaigns.withdrawn_by_account_id|UPDATE",
  "influx_campaign_definer|column|campaigns.campaign_review_entries.closed_at|UPDATE",
  "influx_campaign_definer|column|campaigns.campaign_review_entries.claimed_by_account_id|UPDATE",
  "influx_campaign_definer|column|campaigns.campaign_review_entries.claimed_at|UPDATE",
  "influx_campaign_definer|column|campaigns.campaign_review_entries.claim_expires_at|UPDATE",
  // 0340 (RUG fix-7, D99, 09 RG45): the photos of a campaign. The brand reads its own (never the
  // checksum nor the purge) and executes the five doors; their owner writes the caller's photos and
  // its daily usage of the bucket portfolio, reads the quota of that bucket; the purge takes the
  // uploads and the withdrawn photos; the export reads them without their key, the erasure purges them.
  // Never a right of influx_creator; agent and admin from 0341 (below)
  ...[
    "advertiser_account_id",
    "byte_size",
    "campaign_id",
    "created_at",
    "exif_stripped",
    "height",
    "id",
    "object_key",
    "position",
    "purged_at",
    "received_bytes",
    "retention_due_at",
    "state",
    "stored_at",
    "updated_at",
    "width",
    "withdrawn_at",
  ].map(
    (column) =>
      `influx_advertiser|column|campaigns.campaign_photos.${column}|SELECT`,
  ),
  ...[
    "begin_campaign_photo_upload(uuid,integer)",
    "discard_campaign_photo_upload(uuid)",
    "fail_campaign_photo_upload(uuid)",
    "remove_own_campaign_photo(uuid)",
    "store_campaign_photo(uuid,integer,integer,integer,text)",
  ].flatMap((door) => [
    `influx_advertiser|function|campaigns.${door}|EXECUTE`,
    `influx_campaign_definer|function|campaigns.${door}|EXECUTE`,
  ]),
  ...(
    [
      ["advertiser_account_id", "INSERT,SELECT"],
      ["byte_size", "SELECT,UPDATE"],
      ["campaign_id", "INSERT,SELECT"],
      ["checksum", "SELECT,UPDATE"],
      ["created_at", "SELECT"],
      ["exif_stripped", "UPDATE"],
      ["height", "UPDATE"],
      ["id", "SELECT"],
      ["object_key", "SELECT"],
      ["position", "SELECT,UPDATE"],
      ["received_bytes", "INSERT,SELECT"],
      ["state", "SELECT,UPDATE"],
      ["stored_at", "SELECT,UPDATE"],
      ["width", "UPDATE"],
    ] as const
  ).map(
    ([column, privileges]) =>
      `influx_campaign_definer|column|campaigns.campaign_photos.${column}|${privileges}`,
  ),
  "influx_campaign_definer|table|campaigns.campaign_photos|DELETE",
  "influx_campaign_definer|column|profiles.storage_daily_usage.account_id|INSERT,SELECT",
  "influx_campaign_definer|column|profiles.storage_daily_usage.bucket_id|INSERT,SELECT",
  "influx_campaign_definer|column|profiles.storage_daily_usage.received_bytes|SELECT,UPDATE",
  "influx_campaign_definer|column|profiles.storage_daily_usage.upload_count|SELECT,UPDATE",
  "influx_campaign_definer|column|profiles.storage_daily_usage.usage_day|INSERT,SELECT",
  "influx_campaign_definer|column|profiles.storage_quotas.bucket_id|SELECT",
  "influx_campaign_definer|column|profiles.storage_quotas.max_bytes_per_day|SELECT",
  "influx_campaign_definer|column|profiles.storage_quotas.max_uploads_per_day|SELECT",
  ...(
    [
      ["created_at", "SELECT"],
      ["id", "SELECT"],
      ["last_purge_attempt_at", "SELECT,UPDATE"],
      ["object_key", "SELECT"],
      ["purge_attempts", "SELECT,UPDATE"],
      ["purge_requested_at", "SELECT"],
      ["retention_due_at", "SELECT"],
      ["state", "SELECT,UPDATE"],
    ] as const
  ).map(
    ([column, privileges]) =>
      `influx_maintenance_definer|column|campaigns.campaign_photos.${column}|${privileges}`,
  ),
  ...(
    [
      ["advertiser_account_id", "SELECT"],
      ["byte_size", "SELECT"],
      ["campaign_id", "SELECT"],
      ["created_at", "SELECT"],
      ["height", "SELECT"],
      ["id", "SELECT"],
      ["position", "SELECT,UPDATE"],
      ["purged_at", "SELECT"],
      ["state", "SELECT,UPDATE"],
      ["stored_at", "SELECT"],
      ["width", "SELECT"],
      ["withdrawn_at", "SELECT"],
    ] as const
  ).map(
    ([column, privileges]) =>
      `influx_privacy_definer|column|campaigns.campaign_photos.${column}|${privileges}`,
  ),
  // 0341 (RUG fix-9, D99 (b), (c)): the photos read beyond their brand. Agent and admin read four
  // columns in aal2, never the key; the owner of queue 7 reads what the creator view and the agent's
  // door need; the owner of the creator's doors a stored photo of the current snapshot, never its
  // place, size, checksum, account nor date. The two doors: EXECUTE to their callers alone
  ...["campaign_id", "id", "position", "state"].flatMap((column) => [
    `influx_admin|column|campaigns.campaign_photos.${column}|SELECT`,
    `influx_agent|column|campaigns.campaign_photos.${column}|SELECT`,
  ]),
  ...[
    "campaign_id",
    "height",
    "id",
    "object_key",
    "position",
    "state",
    "width",
  ].map(
    (column) =>
      `influx_campaign_review_definer|column|campaigns.campaign_photos.${column}|SELECT`,
  ),
  ...["campaign_id", "height", "id", "object_key", "state", "width"].map(
    (column) =>
      `influx_campaign_feed_definer|column|campaigns.campaign_photos.${column}|SELECT`,
  ),
  "influx_campaign_feed_definer|function|search.read_open_campaign_photo(uuid,uuid)|EXECUTE",
  "influx_creator|function|search.read_open_campaign_photo(uuid,uuid)|EXECUTE",
  "influx_admin|function|campaigns.read_campaign_photo_for_agent(uuid,uuid,text)|EXECUTE",
  "influx_agent|function|campaigns.read_campaign_photo_for_agent(uuid,uuid,text)|EXECUTE",
  "influx_campaign_review_definer|function|campaigns.read_campaign_photo_for_agent(uuid,uuid,text)|EXECUTE",
  // 0344 (RUH commit 11, jalons/ruh/modele-archi.md §7, modele-secu.md S-5): the grouped submission,
  // EXECUTE to the creator alone; its three helpers of the profile, EXECUTE to the owner of the door
  // alone; awaits_ownership() to agent and admin, never a member (S-7)
  "influx_creator|function|verification.submit_own_profile_and_requests(uuid[])|EXECUTE",
  "influx_creator_verification_definer|function|verification.submit_own_profile_and_requests(uuid[])|EXECUTE",
  ...[
    "profiles.complete_own_creator_submission()",
    "profiles.lock_own_creator_submission()",
    "profiles.own_creator_missing_fields(boolean)",
  ].flatMap((fn) => [
    `influx_creator_profile_definer|function|${fn}|EXECUTE`,
    `influx_creator_verification_definer|function|${fn}|EXECUTE`,
  ]),
  "influx_admin|function|verification.awaits_ownership(uuid)|EXECUTE",
  "influx_agent|function|verification.awaits_ownership(uuid)|EXECUTE",
  "influx_verification_definer|function|verification.awaits_ownership(uuid)|EXECUTE",
  // 0344: the two triggers of influx_maintenance_definer (EC-RUH-11-1), no EXECUTE for anyone else.
  // The way out of an ownership: the audiences of its line released or closed by consequence, a
  // profile waiting without its entry back to draft; the opening of queue 2 by the badge, its delays
  "influx_maintenance_definer|function|verification.follow_ownership_outcome()|EXECUTE",
  "influx_maintenance_definer|function|profiles.open_review_after_ownership()|EXECUTE",
  "influx_maintenance_definer|column|verification.verification_requests.decided_at|UPDATE",
  "influx_maintenance_definer|column|verification.verification_requests.rejection_reason_code|UPDATE",
  "influx_maintenance_definer|column|verification.verification_requests.social_account_id|SELECT",
  "influx_maintenance_definer|column|profiles.creator_review_entries.account_id|INSERT,SELECT",
  "influx_maintenance_definer|column|profiles.creator_review_entries.kind|INSERT",
  "influx_maintenance_definer|column|profiles.creator_review_entries.state|SELECT",
  ...[
    "business_hours",
    "escalate_after_minutes",
    "is_active",
    "queue_code",
    "target_decision_minutes",
  ].map(
    (column) =>
      `influx_maintenance_definer|column|backoffice.sla_policies.${column}|SELECT`,
  ),
  "influx_maintenance_definer|function|backoffice.business_deadline(text,timestamp with time zone,integer)|EXECUTE",
  // 0349 (RUH-R4g, D106): the tagline of a brand, the rights of the presentation column for column (the
  // brand writes it, the doors of submission and revision read it, moderation and privacy read and
  // write it, the creator's door reads it); never influx_leads_definer (no lead, no e-mail). The
  // creator's door reads the date of the first publication for the year on INFLUXX, never more.
  "influx_advertiser|column|profiles.advertiser_profiles.tagline|UPDATE",
  "influx_identity_definer|column|profiles.advertiser_profiles.tagline|SELECT",
  "influx_moderation_definer|column|profiles.advertiser_profiles.tagline|SELECT,UPDATE",
  "influx_privacy_definer|column|profiles.advertiser_profiles.tagline|SELECT,UPDATE",
  "influx_campaign_feed_definer|column|profiles.advertiser_profiles.tagline|SELECT",
  "influx_campaign_feed_definer|column|profiles.advertiser_profiles.first_published_at|SELECT",
  // 0350 (D110, B2, AC-7): the audience of each line, four derived columns read by the owner of the
  // opened profile's door alone (influx_creator, agent and admin by their table SELECT of 0218); the
  // derivation of a line to influx_identity_definer, executed by nobody else; the read of the served
  // lines' audiences to the creator (preview) and the door's owner, never a brand
  ...[
    "main_audience_country",
    "main_audience_share_band",
    "audience_gender_band",
    "audience_bands",
  ].map(
    (column) =>
      `influx_creator_search_definer|column|profiles.creator_public_networks.${column}|SELECT`,
  ),
  "influx_identity_definer|function|profiles.refresh_creator_public_line_audience(uuid)|EXECUTE",
  "influx_creator|function|profiles.creator_line_audiences(uuid)|EXECUTE",
  "influx_creator_search_definer|function|profiles.creator_line_audiences(uuid)|EXECUTE",
  // 0352 (D110, 15 RG81): the same four columns read by the owner of the export of an access request
  ...[
    "main_audience_country",
    "main_audience_share_band",
    "audience_gender_band",
    "audience_bands",
  ].map(
    (column) =>
      `influx_privacy_definer|column|profiles.creator_public_networks.${column}|SELECT`,
  ),
  // 0401 (L4A line 01, l4a/modele.md §3, §12 avis 2): agents and admins read in aal2 the queue
  // columns of an introduction and the two lists of reasons; no write, nothing to any member
  ...["influx_agent", "influx_admin"].flatMap((role) => [
    `${role}|schema|matching|USAGE`,
    `${role}|table|matching.rejection_reasons|SELECT`,
    `${role}|table|matching.decline_reasons|SELECT`,
    ...INTRODUCTION_QUEUE_COLUMNS.map(
      (column) => `${role}|column|matching.introductions.${column}|SELECT`,
    ),
  ]),
  // 0402 (L4A line 02, l4a/modele.md §3, §9): no member right on a submission (EC-L4A-02-8); the
  // creator reads and deletes its own drafts (its INSERT and UPDATE withdrawn by 0418, l4b/modele.md
  // §3: written by matching.save_application_draft()); the counter (influx_intro_owner) reads four
  // keys and max_applications, writes the quota of a creator and the counter of a campaign
  "influx_creator|schema|matching|USAGE",
  ...["creator_account_id", "campaign_id", "network_code", "format_code"].map(
    (column) =>
      `influx_creator|column|matching.application_draft_formats.${column}|SELECT`,
  ),
  "influx_creator|table|matching.application_draft_formats|DELETE",
  ...[
    "pitch",
    "concept",
    "accepts_gift",
    "available_on_period",
    "creator_account_id",
    "campaign_id",
    "created_at",
    "updated_at",
  ].map(
    (column) =>
      `influx_creator|column|matching.application_drafts.${column}|SELECT`,
  ),
  "influx_creator|table|matching.application_drafts|DELETE",
  "influx_intro_owner|schema|matching|USAGE",
  "influx_intro_owner|schema|campaigns|USAGE",
  "influx_intro_owner|schema|backoffice|USAGE",
  "influx_intro_owner|column|backoffice.operational_settings.key|SELECT",
  "influx_intro_owner|column|backoffice.operational_settings.value|SELECT",
  "influx_intro_owner|column|campaigns.campaigns.id|SELECT",
  "influx_intro_owner|column|campaigns.campaigns.max_applications|SELECT",
  "influx_intro_owner|column|campaigns.campaigns.active_applications_count|SELECT,UPDATE",
  "influx_intro_owner|column|matching.application_quotas.creator_account_id|INSERT,SELECT",
  "influx_intro_owner|column|matching.application_quotas.active_applications_count|SELECT,UPDATE",
  "influx_intro_owner|column|matching.application_quotas.recent_submitted_at|SELECT,UPDATE",
  "influx_intro_owner|column|matching.application_quotas.updated_at|UPDATE",
  "influx_intro_owner|function|matching.count_application()|EXECUTE",
  // 0403 (L4A line 03, 04 §5.9, D50): agents and admins read the deals, their journal and the three
  // lists in aal2, write nothing; influx_intro_owner gives birth to a deal (three columns) and owns
  // the journal trigger, which writes the journal columns; nothing to any member
  "influx_agent|schema|billing|USAGE",
  ...["influx_agent", "influx_admin"].flatMap((role) =>
    [
      "deals",
      "deal_field_changes",
      "lost_reasons",
      "cancellation_reasons",
      "non_monetary_reasons",
    ].map((table) => `${role}|table|billing.${table}|SELECT`),
  ),
  "influx_intro_owner|schema|billing|USAGE",
  // 0410 (L4A line 10, modele §2): the move of a deal's owner at a reassignment, nothing else read
  "influx_intro_owner|column|billing.deals.id|SELECT",
  "influx_intro_owner|column|billing.deals.introduction_id|INSERT,SELECT",
  "influx_intro_owner|column|billing.deals.owner_agent_id|INSERT,UPDATE",
  "influx_intro_owner|column|billing.deals.revealed_at|INSERT",
  ...[
    "deal_id",
    "field_name",
    "old_value",
    "new_value",
    "changed_by_account_id",
    "changed_at",
    "reason",
  ].map(
    (column) =>
      `influx_intro_owner|column|billing.deal_field_changes.${column}|INSERT`,
  ),
  "influx_intro_owner|function|billing.journal_deal_field_changes()|EXECUTE",
  // 0404 (L4A line 04, 04 §5.7, l4a/modele.md §8, 12 RG32): members read their conversation without
  // any reason, comment, internal author nor counter, and their own participant row without its
  // adder; agents and admins read in aal2 every column but the subject, the participants and the two
  // lists; influx_intro_owner gives birth to a conversation and its participants; nothing writes else
  ...[
    "influx_advertiser",
    "influx_creator",
    "influx_agent",
    "influx_admin",
    "influx_intro_owner",
  ].map((role) => `${role}|schema|messaging|USAGE`),
  ...["influx_advertiser", "influx_creator"].flatMap((role) => [
    ...[
      "id",
      "kind",
      "introduction_id",
      "direct_account_id",
      "subject",
      "state",
      "opened_at",
      "paused_at",
      "closed_at",
      "reopened_at",
      "archived_at",
      "created_at",
      "updated_at",
    ].map(
      (column) => `${role}|column|messaging.conversations.${column}|SELECT`,
    ),
    ...[
      "id",
      "conversation_id",
      "account_id",
      "participant_role",
      "joined_at",
      "left_at",
      "created_at",
    ].map(
      (column) =>
        `${role}|column|messaging.conversation_participants.${column}|SELECT`,
    ),
  ]),
  // 0435 (L4G X1) revokes the reads of agents and admins on conversations and participants: the
  // two lists remain
  ...["influx_agent", "influx_admin"].flatMap((role) =>
    ["pause_reasons", "closure_reasons"].map(
      (table) => `${role}|table|messaging.${table}|SELECT`,
    ),
  ),
  // 0405 widens the reads of influx_intro_owner for its message triggers (EC-L4A-05-7): the
  // introduction of a conversation, the role of a participant
  ...["id", "kind", "introduction_id", "direct_account_id"].map(
    (column) =>
      `influx_intro_owner|column|messaging.conversations.${column}|INSERT,SELECT`,
  ),
  "influx_intro_owner|column|messaging.conversations.subject|INSERT",
  ...["conversation_id", "account_id", "participant_role"].map(
    (column) =>
      `influx_intro_owner|column|messaging.conversation_participants.${column}|INSERT,SELECT`,
  ),
  "influx_intro_owner|column|messaging.conversation_participants.added_by_account_id|INSERT",
  // 0405 (L4A line 05, 04 §5.7, §5.7.1, 12 RG120): a member reads the messages of its two channels
  // without their author's account id, writes as itself, reads the activity of the same channels and
  // its own cursors; agents and admins write in aal2 without reading a message, and read the dates;
  // influx_intro_owner writes the system messages and owns the two definers, with what they read
  ...["influx_advertiser", "influx_creator"].flatMap((role) => [
    ...["id", "conversation_id", "channel", "kind", "sender_role", "body"].map(
      (column) => `${role}|column|messaging.messages.${column}|INSERT,SELECT`,
    ),
    `${role}|column|messaging.messages.sender_account_id|INSERT`,
    ...["system_event_code", "system_params", "created_at"].map(
      (column) => `${role}|column|messaging.messages.${column}|SELECT`,
    ),
    ...["conversation_id", "channel", "last_message_at"].map(
      (column) =>
        `${role}|column|messaging.conversation_channel_activity.${column}|SELECT`,
    ),
    ...["conversation_id", "account_id", "channel"].map(
      (column) =>
        `${role}|column|messaging.conversation_reads.${column}|INSERT,SELECT`,
    ),
    `${role}|column|messaging.conversation_reads.last_read_message_id|INSERT,SELECT,UPDATE`,
    ...["last_read_at", "updated_at"].map(
      (column) =>
        `${role}|column|messaging.conversation_reads.${column}|SELECT`,
    ),
  ]),
  // the INSERT of agents and admins on messages and their SELECT on the activity: revoked by 0435
  "influx_intro_owner|column|messaging.conversations.state|SELECT,UPDATE",
  "influx_intro_owner|column|messaging.conversation_participants.left_at|SELECT",
  ...["from_state", "to_state", "is_active"].map(
    (column) =>
      `influx_intro_owner|column|messaging.conversation_state_transitions.${column}|SELECT`,
  ),
  ...[
    "id",
    "conversation_id",
    "channel",
    "kind",
    "system_event_code",
    "system_params",
  ].map(
    // 0433 adds SELECT (the member doors of L4F read the visible messages)
    (column) =>
      `influx_intro_owner|column|messaging.messages.${column}|INSERT,SELECT`,
  ),
  ...["conversation_id", "channel"].map(
    (column) =>
      `influx_intro_owner|column|messaging.conversation_channel_activity.${column}|INSERT,SELECT`,
  ),
  "influx_intro_owner|column|messaging.conversation_channel_activity.last_message_at|INSERT,SELECT,UPDATE",
  // the SELECT of 0405 on introductions.id, advertiser_account_id and creator_account_id became
  // INSERT,SELECT with 0407 (listed in its block); its SELECT on party_blocks (advertiser_account_id,
  // creator_account_id, lifted_at) is widened by 0440 (listed in its block)
  "influx_intro_owner|schema|identity|USAGE",
  ...["id", "status"].map(
    (column) => `influx_intro_owner|column|identity.accounts.${column}|SELECT`,
  ),
  "influx_intro_owner|function|messaging.assert_message_writable()|EXECUTE",
  "influx_intro_owner|function|messaging.on_message_inserted()|EXECUTE",
  // 0406 (L4A line 06, l4a/modele.md §10): agents and admins read the journal of the e-mails in
  // aal2; influx_intro_owner writes a queued journal line and its queue line (RETURNING its id),
  // reads the owner and the reveal of an introduction and the language of a recipient, and owns
  // the helper that does both
  ...["influx_agent", "influx_admin"].map(
    (role) => `${role}|table|matching.introduction_emails|SELECT`,
  ),
  "influx_intro_owner|column|matching.introduction_emails.id|INSERT",
  // 0429 adds SELECT (the language recorded with the send, read by the e-mail context, 16 RG101)
  "influx_intro_owner|column|matching.introduction_emails.locale|INSERT,SELECT",
  // 0428 adds SELECT to the three below (the stage reached, the line held by a queue event)
  ...["recipient_side", "reminder_stage", "outbox_event_id"].map(
    (column) =>
      `influx_intro_owner|column|matching.introduction_emails.${column}|INSERT,SELECT`,
  ),
  // 0426 adds SELECT to the three below (the instant of the session's own invitation line)
  ...["introduction_id", "recipient_account_id", "email_kind"].map(
    (column) =>
      `influx_intro_owner|column|matching.introduction_emails.${column}|INSERT,SELECT`,
  ),
  "influx_intro_owner|schema|leads|USAGE",
  ...["event_id", "event_type", "subject_key", "priority"].map(
    (column) =>
      `influx_intro_owner|column|leads.outbox_events.${column}|INSERT`,
  ),
  // the INSERT of 0428 on destination, payload and idempotency_key became INSERT,SELECT with 0434
  // (the reminders and the context of a message e-mail), which adds available_at and created_at
  ...["destination", "payload", "idempotency_key"].map(
    (column) =>
      `influx_intro_owner|column|leads.outbox_events.${column}|INSERT,SELECT`,
  ),
  "influx_intro_owner|column|leads.outbox_events.available_at|INSERT",
  "influx_intro_owner|column|leads.outbox_events.created_at|SELECT",
  "influx_intro_owner|column|leads.outbox_events.id|SELECT",
  // the SELECT of 0406 on introductions.owner_agent_id became INSERT,SELECT with 0407
  // the SELECT of 0406 on identity_revealed_at became SELECT,UPDATE with 0408 (the reveal)
  "influx_intro_owner|column|matching.introductions.identity_revealed_at|SELECT,UPDATE",
  "influx_intro_owner|column|identity.accounts.preferred_language|SELECT",
  "influx_intro_owner|function|matching.queue_introduction_email(uuid,matching.introduction_email_kind,uuid,uuid,smallint)|EXECUTE",
  // 0407 (L4A line 07, l4a/modele.md §4, §9, §12): the four member and internal roles call the door
  // and the withdrawal (the advertiser gains USAGE on matching for them); influx_intro_owner owns
  // the door, its two inner functions and the withdrawal, writes the birth of an introduction, its
  // submission and formats, the acceptance of the initiator, the reference counter, the daily
  // proposals of an agent and the register of the refusals, and reads what it judges; the lock of
  // the parties belongs to influx_identity_definer, the openness of a campaign to
  // influx_campaign_feed_definer
  ...[
    "influx_advertiser",
    "influx_creator",
    "influx_agent",
    "influx_admin",
  ].flatMap((role) => [
    `${role}|function|matching.open_introduction(matching.introduction_origin,uuid,uuid,text,uuid[],text,text,text,boolean,boolean,jsonb,jsonb)|EXECUTE`,
  ]),
  // 0431 (L4E line 01): an agent or an admin withdraws a proposal through withdraw_proposal alone
  ...["influx_advertiser", "influx_creator"].map(
    (role) => `${role}|function|matching.withdraw_introduction(uuid)|EXECUTE`,
  ),
  "influx_advertiser|schema|matching|USAGE",
  "influx_identity_definer|function|identity.lock_introduction_parties(uuid[])|EXECUTE",
  "influx_campaign_feed_definer|function|search.campaign_open_to_applicant(uuid)|EXECUTE",
  ...[
    "matching.open_introduction(matching.introduction_origin,uuid,uuid,text,uuid[],text,text,text,boolean,boolean,jsonb,jsonb)",
    "matching.open_member_introduction(uuid,identity.account_role,matching.introduction_origin,uuid,uuid,text,text,text,boolean,boolean,jsonb)",
    "matching.open_proposal_batch(uuid,uuid,uuid[],text,jsonb)",
    "matching.withdraw_introduction(uuid)",
    "identity.lock_introduction_parties(uuid[])",
    "search.campaign_open_to_applicant(uuid)",
    "identity.terms_in_force(identity.document_kind,text)",
    "audit.append(text,text,uuid,jsonb)",
    "backoffice.business_deadline(text,timestamp with time zone,integer)",
    "influx.current_aal()",
    "influx.current_account_id()",
    "influx.current_account_role()",
    "influx.has_aal2()",
  ].map((name) => `influx_intro_owner|function|${name}|EXECUTE`),
  ...["audit", "influx", "profiles", "reference", "search"].map(
    (schema) => `influx_intro_owner|schema|${schema}|USAGE`,
  ),
  // 0408 (L4A line 08, l4a/modele.md §3, §5, §7, §8, §12): the two members call the acceptance, the
  // refusal B and their projection; nobody executes the reveal; influx_intro_owner owns the four,
  // writes the reveal and the refusal B by column, reads the reasons of list B and the caller's own
  // submission (the column grants of 0407 below widened accordingly). 0430 (L4DS-2) revokes the
  // acceptance from the two members: they accept through matching.accept_introduction (0426) alone
  ...["influx_advertiser", "influx_creator"].flatMap((role) => [
    `${role}|function|matching.record_introduction_decline(uuid,text,text)|EXECUTE`,
    `${role}|function|matching.read_own_introductions(uuid)|EXECUTE`,
  ]),
  ...[
    "matching.reveal_identity(uuid)",
    "matching.record_introduction_acceptance(uuid)",
    "matching.record_introduction_decline(uuid,text,text)",
    "matching.read_own_introductions(uuid)",
  ].map((name) => `influx_intro_owner|function|${name}|EXECUTE`),
  ...[
    "backoffice.sla_policies.business_hours|SELECT",
    "backoffice.sla_policies.is_active|SELECT",
    "backoffice.sla_policies.queue_code|SELECT",
    "backoffice.sla_policies.target_decision_minutes|SELECT",
    "campaigns.campaigns.advertiser_account_id|SELECT",
    "campaigns.campaigns.erased_at|SELECT",
    "campaigns.campaigns.status|SELECT",
    "identity.account_roles.account_id|SELECT",
    "identity.account_roles.is_internal|SELECT",
    "identity.account_roles.role|SELECT",
    // 0433 adds SELECT to four (the acknowledgement of the supervision notice, l4f/modele.md §3)
    "identity.terms_acceptances.account_id|INSERT,SELECT",
    "identity.terms_acceptances.channel|INSERT,SELECT",
    "identity.terms_acceptances.introduction_id|INSERT",
    "identity.terms_acceptances.locale|INSERT",
    "identity.terms_acceptances.nature|INSERT,SELECT",
    "identity.terms_acceptances.terms_version_id|INSERT,SELECT",
    "identity.terms_versions.content_hash|SELECT",
    "identity.terms_versions.effective_from|SELECT",
    "identity.terms_versions.effective_to|SELECT",
    "identity.terms_versions.id|SELECT",
    "identity.terms_versions.locale|SELECT",
    "matching.decline_reasons.available_to_side|SELECT",
    "matching.decline_reasons.code|SELECT",
    "matching.decline_reasons.is_active|SELECT",
    "matching.decline_reasons.requires_comment|SELECT",
    "matching.interest_submission_formats.format_code|INSERT,SELECT",
    "matching.interest_submission_formats.network_code|INSERT,SELECT",
    "matching.interest_submission_formats.submission_id|INSERT,SELECT",
    "matching.interest_submissions.accepts_gift|INSERT,SELECT",
    "matching.interest_submissions.attempt_no|INSERT,SELECT",
    "matching.interest_submissions.available_on_period|INSERT,SELECT",
    "matching.interest_submissions.campaign_id|INSERT,SELECT",
    "matching.interest_submissions.concept|INSERT,SELECT",
    "matching.interest_submissions.created_at|SELECT",
    "matching.interest_submissions.id|INSERT,SELECT",
    "matching.interest_submissions.introduction_id|INSERT,SELECT",
    "matching.interest_submissions.kind|INSERT,SELECT",
    "matching.interest_submissions.pitch|INSERT,SELECT",
    "matching.interest_submissions.submitted_by_account_id|INSERT,SELECT",
    "matching.interest_submissions.submitted_by_role|INSERT",
    "matching.interest_submissions.terms_version_id|INSERT",
    "matching.introduction_transitions.allowed_actor|SELECT",
    "matching.introduction_transitions.from_status|SELECT",
    "matching.introduction_transitions.is_active|SELECT",
    "matching.introduction_transitions.to_status|SELECT",
    "matching.introductions.advertiser_accepted_at|INSERT,SELECT,UPDATE",
    "matching.introductions.advertiser_account_id|INSERT,SELECT",
    "matching.introductions.advertiser_country_at_intro|INSERT",
    "matching.introductions.advertiser_terms_version_id|INSERT,SELECT,UPDATE",
    "matching.introductions.campaign_id|INSERT,SELECT",
    "matching.introductions.creator_accepted_at|INSERT,SELECT,UPDATE",
    "matching.introductions.creator_account_id|INSERT,SELECT",
    "matching.introductions.creator_country_at_intro|INSERT",
    "matching.introductions.creator_terms_version_id|INSERT,SELECT,UPDATE",
    "matching.introductions.created_at|SELECT",
    "matching.introductions.decided_at|SELECT,UPDATE",
    "matching.introductions.decline_comment|UPDATE",
    // 0421 adds SELECT to the three below (the history, the dates of the measures)
    "matching.introductions.decline_reason_code|SELECT,UPDATE",
    "matching.introductions.declined_at|SELECT,UPDATE",
    "matching.introductions.declined_by_account_id|SELECT,UPDATE",
    "matching.introductions.declining_side|SELECT,UPDATE",
    // 0428 adds UPDATE (the closure at the deadline writes its sub-reason)
    "matching.introductions.expiry_reason|SELECT,UPDATE",
    "matching.introductions.id|INSERT,SELECT",
    // 0426 adds SELECT (the motif of a proposal, quoted in the invitation)
    "matching.introductions.origin_reason|INSERT,SELECT",
    "matching.introductions.origin|INSERT,SELECT",
    "matching.introductions.owner_agent_id|INSERT,SELECT,UPDATE",
    // 0432 adds SELECT (the batch that closes a request of queue 9)
    "matching.introductions.proposal_batch_id|INSERT,SELECT",
    "matching.introductions.reference|INSERT,SELECT",
    "matching.introductions.rejection_comment|UPDATE",
    "matching.introductions.rejection_reason_code|SELECT,UPDATE",
    "matching.introductions.sla_due_at|INSERT,SELECT",
    "matching.introductions.status|INSERT,SELECT,UPDATE",
    "matching.open_refusals.account_id|INSERT,SELECT",
    "matching.open_refusals.last_journaled_at|INSERT,SELECT,UPDATE",
    "matching.open_refusals.refusal_code|INSERT,SELECT",
    "matching.proposal_quotas.agent_account_id|INSERT,SELECT",
    "matching.proposal_quotas.counted_on|INSERT,SELECT,UPDATE",
    "matching.proposal_quotas.proposals_count|INSERT,SELECT,UPDATE",
    "matching.proposal_quotas.updated_at|UPDATE",
    "matching.reference_counters.last_value|INSERT,SELECT,UPDATE",
    "matching.reference_counters.year|INSERT,SELECT",
    "matching.rejection_reasons.applies_to|SELECT",
    "matching.rejection_reasons.code|SELECT",
    "matching.rejection_reasons.is_active|SELECT",
    "matching.rejection_reasons.is_correctable|SELECT",
    "matching.rejection_reasons.requires_comment|SELECT",
    "profiles.creator_public_profiles.account_id|SELECT",
    "profiles.creator_public_profiles.alias|SELECT",
    "profiles.creator_public_profiles.status|SELECT",
    "reference.formats.code|SELECT",
    "reference.formats.network_code|SELECT",
    "reference.formats.retired_at|SELECT",
    "reference.networks.code|SELECT",
    "reference.networks.retired_at|SELECT",
  ].map((grant) => `influx_intro_owner|column|${grant}`),
  // 0409 (L4A line 09, l4a/modele.md §2, §3): agents and admins open, release and extend a claim of
  // queue 8, the admin alone lifts one; influx_intro_owner owns the six functions, reads and writes
  // the lock by column, reads the session's own agent profile and the reasons of a forced release
  ...["influx_agent", "influx_admin"].flatMap((role) => [
    `${role}|function|matching.open_introduction_review(uuid)|EXECUTE`,
    `${role}|function|matching.release_introduction_claim(uuid)|EXECUTE`,
    `${role}|function|matching.extend_introduction_claim(uuid)|EXECUTE`,
  ]),
  "influx_admin|function|matching.force_release_introduction_claim(uuid,text)|EXECUTE",
  ...[
    "matching.require_introduction_agent(boolean)",
    "matching.lock_held_introduction(uuid,uuid)",
    "matching.open_introduction_review(uuid)",
    "matching.release_introduction_claim(uuid)",
    "matching.extend_introduction_claim(uuid)",
    "matching.force_release_introduction_claim(uuid,text)",
  ].map((name) => `influx_intro_owner|function|${name}|EXECUTE`),
  ...[
    "matching.introductions.claimed_by_agent_id|SELECT,UPDATE",
    "matching.introductions.claimed_at|SELECT,UPDATE",
    "matching.introductions.claim_expires_at|SELECT,UPDATE",
    "identity.agent_profiles.account_id|SELECT",
    "identity.agent_profiles.is_active|SELECT",
    "backoffice.claim_release_reasons.code|SELECT",
    "backoffice.claim_release_reasons.is_active|SELECT",
  ].map((grant) => `influx_intro_owner|column|${grant}`),
  // 0410 (L4A line 10, l4a/modele.md §2, §7): agents and admins approve, reject and reassign an
  // introduction; influx_intro_owner owns the three, writes the history of the owners of an
  // introduction or a deal by column; the fresh second factor and the lock of a new owner belong to
  // influx_identity_definer
  ...["influx_agent", "influx_admin"].flatMap((role) => [
    `${role}|function|matching.approve_introduction(uuid,uuid,boolean)|EXECUTE`,
    `${role}|function|matching.reject_introduction(uuid,text,text)|EXECUTE`,
    `${role}|function|matching.reassign_introduction(uuid,uuid,text,text)|EXECUTE`,
  ]),
  ...[
    "identity.fresh_second_factor_at(uuid)",
    "identity.lock_introduction_agent(uuid)",
  ].map((name) => `influx_identity_definer|function|${name}|EXECUTE`),
  ...[
    "matching.approve_introduction(uuid,uuid,boolean)",
    "matching.reject_introduction(uuid,text,text)",
    "matching.reassign_introduction(uuid,uuid,text,text)",
    "identity.fresh_second_factor_at(uuid)",
    "identity.lock_introduction_agent(uuid)",
  ].map((name) => `influx_intro_owner|function|${name}|EXECUTE`),
  ...[
    "backoffice.ownership_assignments.agent_account_id|INSERT",
    "backoffice.ownership_assignments.assigned_at|INSERT",
    "backoffice.ownership_assignments.assigned_by_account_id|INSERT",
    "backoffice.ownership_assignments.deal_id|INSERT,SELECT",
    "backoffice.ownership_assignments.introduction_id|INSERT,SELECT",
    "backoffice.ownership_assignments.reason_code|INSERT",
    "backoffice.ownership_assignments.reason_comment|INSERT",
    "backoffice.ownership_assignments.unassigned_at|SELECT,UPDATE",
  ].map((grant) => `influx_intro_owner|column|${grant}`),
  // 0411 (L4A line 11, l4a/modele.md §11, 04 §9 amended): the export and the erasure of an account
  // reach its introductions, submissions, drafts and conversations; influx_intro_owner owns the
  // projection introductions_of, executed by influx_privacy_definer alone; the privacy owner reads
  // by column, empties free texts, deletes drafts, closes a conversation and writes one system
  // message, never deletes nor changes a message, never reads an acceptance or a reason B
  "influx_intro_owner|function|matching.introductions_of(uuid,matching.party_side,uuid)|EXECUTE",
  ...[
    "matching.introductions_of(uuid,matching.party_side,uuid)",
    "matching.queue_introduction_email(uuid,matching.introduction_email_kind,uuid,uuid,smallint)",
  ].map((name) => `influx_privacy_definer|function|${name}|EXECUTE`),
  "influx_privacy_definer|schema|messaging|USAGE",
  ...[
    "matching.application_draft_formats|DELETE",
    "matching.application_drafts|DELETE",
    "matching.introduction_transitions|SELECT",
    "messaging.closure_reasons|SELECT",
    "messaging.conversation_state_transitions|SELECT",
  ].map((grant) => `influx_privacy_definer|table|${grant}`),
  ...[
    "matching.application_draft_formats.campaign_id|SELECT",
    "matching.application_draft_formats.creator_account_id|SELECT",
    "matching.application_draft_formats.format_code|SELECT",
    "matching.application_draft_formats.network_code|SELECT",
    "matching.application_drafts.accepts_gift|SELECT",
    "matching.application_drafts.available_on_period|SELECT",
    "matching.application_drafts.campaign_id|SELECT",
    "matching.application_drafts.concept|SELECT",
    "matching.application_drafts.created_at|SELECT",
    "matching.application_drafts.creator_account_id|SELECT",
    "matching.application_drafts.pitch|SELECT",
    "matching.application_drafts.updated_at|SELECT",
    "matching.interest_submissions.concept|UPDATE",
    "matching.interest_submissions.erased_at|SELECT,UPDATE",
    "matching.interest_submissions.id|SELECT",
    "matching.interest_submissions.pitch|UPDATE",
    "matching.interest_submissions.submitted_by_account_id|SELECT",
    "matching.introductions.advertiser_account_id|SELECT",
    "matching.introductions.creator_account_id|SELECT",
    "matching.introductions.decline_comment|SELECT,UPDATE",
    "matching.introductions.declined_by_account_id|SELECT",
    "matching.introductions.expiry_reason|SELECT,UPDATE",
    "matching.introductions.identity_revealed_at|SELECT",
    "matching.introductions.id|SELECT",
    "matching.introductions.owner_agent_id|SELECT",
    "matching.introductions.rejection_comment|SELECT,UPDATE",
    "matching.introductions.status|SELECT,UPDATE",
    "messaging.conversation_participants.account_id|SELECT",
    "messaging.conversation_participants.conversation_id|SELECT",
    "messaging.conversation_participants.joined_at|SELECT",
    "messaging.conversation_participants.left_at|SELECT",
    "messaging.conversation_participants.participant_role|SELECT",
    "messaging.conversations.archived_at|SELECT",
    "messaging.conversations.closed_at|SELECT",
    "messaging.conversations.closed_by_account_id|UPDATE",
    "messaging.conversations.closure_reason_code|UPDATE",
    "messaging.conversations.created_at|SELECT",
    "messaging.conversations.direct_account_id|SELECT",
    "messaging.conversations.id|SELECT",
    "messaging.conversations.introduction_id|SELECT",
    "messaging.conversations.kind|SELECT",
    "messaging.conversations.opened_at|SELECT",
    "messaging.conversations.paused_at|SELECT",
    "messaging.conversations.reopened_at|SELECT",
    "messaging.conversations.state|SELECT,UPDATE",
    "messaging.conversations.subject|SELECT",
    "messaging.conversations.updated_at|SELECT",
    "messaging.messages.body|SELECT",
    "messaging.messages.channel|INSERT,SELECT",
    "messaging.messages.conversation_id|INSERT,SELECT",
    "messaging.messages.created_at|SELECT",
    "messaging.messages.id|INSERT,SELECT",
    "messaging.messages.kind|INSERT,SELECT",
    "messaging.messages.sender_role|SELECT",
    "messaging.messages.system_event_code|INSERT,SELECT",
    "messaging.messages.system_params|INSERT,SELECT",
  ].map((grant) => `influx_privacy_definer|column|${grant}`),
  // 0413 (SAA-01, DG-5): social schema foundation, influx_social_definer and OAuth token vault.
  // ZERO right for influx_advertiser; influx_worker added in 0414 (SAA-02).
  "influx_admin|schema|social|USAGE",
  "influx_agent|schema|social|USAGE",
  "influx_creator|schema|social|USAGE",
  "influx_social_definer|schema|identity|USAGE",
  "influx_social_definer|schema|influx|USAGE",
  "influx_social_definer|schema|social|USAGE",
  ...[
    "api_version",
    "capabilities",
    "created_at",
    "demographics_interval_hours",
    "is_enabled",
    "network_code",
    "retention_max_days",
    "sync_interval_hours",
    "updated_at",
  ].map((column) => `influx_creator|column|social.providers.${column}|SELECT`),
  "influx_creator|table|social.connections|SELECT",
  "influx_social_definer|column|identity.accounts.id|SELECT",
  "influx_social_definer|column|identity.accounts.status|SELECT",
  // 0415 (SAB-01, DG-5): 13 SECURITY DEFINER OAuth/worker doors, audit.append, reference URL guard,
  // creator profile/line writes, and full social.* access for influx_social_definer.
  // ZERO right for influx_advertiser; ZERO table/sequence right for influx_worker.
  "influx_social_definer|schema|audit|USAGE",
  "influx_social_definer|schema|profiles|USAGE",
  "influx_social_definer|schema|reference|USAGE",
  "influx_social_definer|function|audit.append(text,text,uuid,jsonb)|EXECUTE",
  "influx_social_definer|column|identity.account_roles.account_id|SELECT",
  "influx_social_definer|column|identity.account_roles.role|SELECT",
  "influx_social_definer|column|reference.networks.code|SELECT",
  "influx_social_definer|column|reference.network_url_hosts.host|SELECT",
  "influx_social_definer|column|reference.network_url_hosts.network_code|SELECT",
  "influx_social_definer|column|profiles.creator_public_profiles.account_id|SELECT",
  "influx_social_definer|column|profiles.creator_public_profiles.status|SELECT",
  "influx_social_definer|column|profiles.creator_social_accounts.account_id|INSERT,SELECT",
  "influx_social_definer|column|profiles.creator_social_accounts.handle|INSERT,SELECT,UPDATE",
  "influx_social_definer|column|profiles.creator_social_accounts.id|SELECT",
  "influx_social_definer|column|profiles.creator_social_accounts.is_primary|INSERT,SELECT",
  "influx_social_definer|column|profiles.creator_social_accounts.network_code|INSERT,SELECT",
  "influx_social_definer|column|profiles.creator_social_accounts.profile_url|INSERT,SELECT,UPDATE",
  "influx_social_definer|table|social.providers|SELECT",
  "influx_social_definer|table|social.oauth_states|DELETE,INSERT,SELECT,UPDATE",
  "influx_social_definer|table|social.connections|INSERT,SELECT,UPDATE",
  "influx_social_definer|table|social.connection_history|INSERT,SELECT",
  "influx_social_definer|table|social.oauth_tokens|DELETE,INSERT,SELECT,UPDATE",
  "influx_social_definer|table|social.sync_jobs|INSERT,SELECT,UPDATE",
  "influx_social_definer|table|social.quota_usage_buckets|INSERT,SELECT,UPDATE",
  "influx_social_definer|table|social.account_snapshots|DELETE,INSERT,SELECT,UPDATE",
  "influx_social_definer|table|social.content_items|DELETE,INSERT,SELECT,UPDATE",
  "influx_social_definer|table|social.content_metric_snapshots|DELETE,INSERT,SELECT",
  "influx_social_definer|table|social.audience_demographics_snapshots|DELETE,INSERT,SELECT",
  "influx_social_definer|function|influx.current_account_id()|EXECUTE",
  "influx_social_definer|function|influx.current_account_role()|EXECUTE",
  "influx_social_definer|function|social.read_for_sync(uuid)|EXECUTE",
  "influx_social_definer|function|social.upsert_tokens(uuid,smallint,bytea,bytea,bytea,timestamp with time zone,bytea,bytea,bytea,timestamp with time zone,text[])|EXECUTE",
  "influx_creator|function|social.upsert_tokens(uuid,smallint,bytea,bytea,bytea,timestamp with time zone,bytea,bytea,bytea,timestamp with time zone,text[])|EXECUTE",
  "influx_social_definer|function|social.wipe_tokens(uuid)|EXECUTE",
  "influx_creator|function|social.wipe_tokens(uuid)|EXECUTE",
  ...[
    "social.create_oauth_state(bytea,bytea,text,uuid,text[],text,smallint,bytea,bytea,bytea,integer)",
    "social.consume_oauth_state(bytea,bytea,text)",
    "social.complete_oauth_connection(text,uuid,text,text,text,text,text,text,text[])",
    "social.disconnect_own_connection(uuid,text)",
    "social.enqueue_own_on_demand_sync(uuid,integer)",
  ].flatMap((door) => [
    `influx_social_definer|function|${door}|EXECUTE`,
    `influx_creator|function|${door}|EXECUTE`,
  ]),
  ...[
    "social.recover_stale_sync_jobs(integer)",
    "social.schedule_due_periodic_syncs(integer)",
    "social.claim_sync_jobs(text,integer,jsonb)",
    "social.record_quota_usage(text,text,integer,integer,timestamp with time zone)",
    "social.complete_sync_job(bigint,text,text,integer,text,integer,boolean,jsonb,text)",
    "social.persist_sync_snapshots(uuid,timestamp with time zone,jsonb,jsonb,jsonb)",
    "social.purge_expired_retention(uuid,integer)",
    "social.purge_expired_oauth_states(integer,integer)",
  ].flatMap((door) => [
    `influx_social_definer|function|${door}|EXECUTE`,
    `influx_worker|function|${door}|EXECUTE`,
  ]),
  // 0414 (SAA-02, DG-5): E-7/E-9 worker token vault grants and internal/creator reads on the six
  // sync and snapshot tables. ZERO right for influx_advertiser; ZERO table right for influx_worker.
  "influx_worker|schema|social|USAGE",
  "influx_worker|function|social.read_for_sync(uuid)|EXECUTE",
  "influx_worker|function|social.upsert_tokens(uuid,smallint,bytea,bytea,bytea,timestamp with time zone,bytea,bytea,bytea,timestamp with time zone,text[])|EXECUTE",
  "influx_worker|function|social.wipe_tokens(uuid)|EXECUTE",
  "influx_creator|table|social.account_snapshots|SELECT",
  "influx_creator|table|social.audience_demographics_snapshots|SELECT",
  // 0423 (SAC 06, sac/modele.md §2, §5): the official provenance of the badges. The verification
  // owner also UPDATEs the figures, period, declared figures, handle, reference, expiry and erasure
  // of a badge (merged into its 0224/0232 entries above); it reads six columns of a connection; the
  // social owner executes its two doors; the maintenance owner reads the source (branch e). ZERO
  // right for influx_advertiser, influx_creator, influx_agent, influx_admin.
  "influx_maintenance_definer|column|verification.badges.evidence_source|SELECT",
  // SAC fix-3 (SACS-2), right (a) chosen by the founder on 2026-12-22: track_identifier_change keeps
  // the official badges out of queue 6 (its 0222 policy unchanged).
  "influx_creator_verification_definer|column|verification.badges.evidence_source|SELECT",
  "influx_verification_definer|schema|social|USAGE",
  ...[
    "account_id",
    "external_account_id",
    "id",
    "network_code",
    "social_account_id",
    "status",
  ].map(
    (column) =>
      `influx_verification_definer|column|social.connections.${column}|SELECT`,
  ),
  "influx_social_definer|schema|verification|USAGE",
  ...[
    "verification.apply_official_account(uuid,text,text,text)",
    "verification.apply_official_audience(uuid,timestamp with time zone,bigint,integer,bigint,timestamp with time zone)",
  ].flatMap((door) => [
    `influx_verification_definer|function|${door}|EXECUTE`,
    `influx_social_definer|function|${door}|EXECUTE`,
  ]),
  "influx_social_definer|function|social.apply_official_projection(uuid,bigint)|EXECUTE",
  "influx_worker|function|social.apply_official_projection(uuid,bigint)|EXECUTE",
  "influx_social_definer|function|social.on_connection_status_change()|EXECUTE",
  // 0456 (SAD-02, sad/modele.md §1): the demographic display consents. The creator reads his own rows
  // and executes the two doors; agent and admin read in aal2; the social owner writes the two tables;
  // the identity owner holds the trigger that refreshes the line (no EXECUTE for anyone, EC-SAD-02-5).
  // ZERO right for influx_advertiser (invariant 6).
  // 0466 (SAI-03, SA1-JOURNAL): agent and admin no longer read these tables directly.
  "influx_creator|table|social.audience_sharing_consents|SELECT",
  "influx_creator|table|social.audience_sharing_consent_events|SELECT",
  "influx_social_definer|table|social.audience_sharing_consents|INSERT,SELECT,UPDATE",
  "influx_social_definer|table|social.audience_sharing_consent_events|INSERT,SELECT",
  "influx_identity_definer|function|profiles.derive_line_audience_after_consent()|EXECUTE",
  ...[
    "social.read_own_audience_sharing_consents(uuid)",
    "social.set_own_audience_sharing_consents(uuid,boolean,boolean,boolean,boolean,text,uuid)",
  ].flatMap((door) => [
    `influx_social_definer|function|${door}|EXECUTE`,
    `influx_creator|function|${door}|EXECUTE`,
  ]),
  // 0457 (SAD-03, sad/modele.md §2, §3, §5, EC-SAD-01-2): the public audience filtered by the
  // consents. influx_audience_definer (new) reads, by a policy each, the columns of the rule and of the
  // official figures and owns social.shareable_line_audience (executed by the identity owner, USAGE on
  // social and no table, and the introduction owner, line 04) and verification.official_line_figures
  // (the identity owner only); three trigger functions with no EXECUTE for anyone. ZERO right for
  // influx_advertiser (invariant 6).
  ...["social", "profiles", "reference", "verification"].map(
    (schema) => `influx_audience_definer|schema|${schema}|USAGE`,
  ),
  ...[
    "social.audience_sharing_consents.social_account_id",
    "social.audience_sharing_consents.dimension",
    "social.audience_sharing_consents.is_shared_with_brands",
    "social.audience_sharing_consents.includes_official_api",
    "social.audience_demographics_snapshots.id",
    "social.audience_demographics_snapshots.connection_id",
    "social.audience_demographics_snapshots.social_account_id",
    "social.audience_demographics_snapshots.dimension",
    "social.audience_demographics_snapshots.availability",
    "social.audience_demographics_snapshots.provenance",
    "social.audience_demographics_snapshots.distribution",
    "social.audience_demographics_snapshots.collected_at",
    "social.audience_demographics_snapshots.retention_expires_at",
    "social.connections.id",
    "social.connections.status",
    "profiles.creator_audience_countries.social_account_id",
    "profiles.creator_audience_countries.slot",
    "profiles.creator_audience_countries.country_code",
    "profiles.creator_audience_countries.share_percent",
    "profiles.creator_audience_countries.created_at",
    "profiles.creator_audience_ages.social_account_id",
    "profiles.creator_audience_ages.age_band_code",
    "profiles.creator_audience_ages.share_percent",
    "profiles.creator_audience_ages.created_at",
    "profiles.creator_audience_genders.social_account_id",
    "profiles.creator_audience_genders.gender_code",
    "profiles.creator_audience_genders.share_percent",
    "profiles.creator_audience_genders.created_at",
    "reference.countries.code",
    "reference.age_bands.code",
    "reference.age_bands.min_age",
    "verification.badges.id",
    "verification.badges.social_account_id",
    "verification.badges.level",
    "verification.badges.evidence_source",
    "verification.badges.state",
    "verification.badges.granted_at",
    "verification.badges.observed_followers",
    "verification.badges.observed_posts_last_30_days",
    "verification.badges.observed_avg_comments",
    "verification.badges.observed_period_end",
    "verification.badges.findings_erased_at",
  ].map((column) => `influx_audience_definer|column|${column}|SELECT`),
  "influx_identity_definer|schema|social|USAGE",
  ...[
    "influx_audience_definer",
    "influx_identity_definer",
    "influx_intro_owner",
  ].map(
    (role) => `${role}|function|social.shareable_line_audience(uuid)|EXECUTE`,
  ),
  ...["influx_audience_definer", "influx_identity_definer"].map(
    (role) =>
      `${role}|function|verification.official_line_figures(uuid)|EXECUTE`,
  ),
  "influx_social_definer|function|social.end_official_sharing_on_disconnect()|EXECUTE",
  "influx_identity_definer|function|profiles.derive_line_audience_after_snapshots()|EXECUTE",
  "influx_identity_definer|function|profiles.derive_public_network_after_official_badge()|EXECUTE",
  // 0458 (SAD-04, sad/modele.md §4, §6): the revealed audience and the GDPR export and erasure of the
  // social data. influx_advertiser executes matching.read_revealed_audience (its only new right, no
  // USAGE on social); influx_intro_owner gains USAGE on social (no table there) and the key of a network
  // line (EC-SAD-04-1); influx_privacy_definer reads what the export serves and writes, gated on an
  // erased account, the pseudonymisation of its connections, its consents turned false, its jobs and
  // the deletion of its snapshots and contents. Nothing on the tokens nor the OAuth states.
  ...["influx_advertiser", "influx_intro_owner"].map(
    (role) => `${role}|function|matching.read_revealed_audience(uuid)|EXECUTE`,
  ),
  "influx_intro_owner|column|profiles.creator_social_accounts.id|SELECT",
  "influx_intro_owner|schema|social|USAGE",
  "influx_privacy_definer|schema|social|USAGE",
  ...["social.sync_jobs.status"].map(
    (column) => `influx_privacy_definer|column|${column}|INSERT,SELECT,UPDATE`,
  ),
  ...[
    "social.audience_sharing_consent_events.account_id",
    "social.audience_sharing_consent_events.dimension",
    "social.audience_sharing_consent_events.includes_official_api",
    "social.audience_sharing_consent_events.is_shared_with_brands",
    "social.audience_sharing_consent_events.network_code",
    "social.audience_sharing_consent_events.social_account_id",
    "social.audience_sharing_consent_events.source",
    "social.connection_history.account_id",
    "social.connection_history.actor_type",
    "social.connection_history.event_kind",
    "social.connection_history.network_code",
    "social.connection_history.reason_code",
    "social.sync_jobs.account_id",
    "social.sync_jobs.connection_id",
    "social.sync_jobs.idempotency_key",
    "social.sync_jobs.job_kind",
  ].map((column) => `influx_privacy_definer|column|${column}|INSERT,SELECT`),
  ...[
    "social.connection_history.connection_id",
    "social.connection_history.metadata",
    "social.sync_jobs.network_code",
    "social.sync_jobs.priority",
  ].map((column) => `influx_privacy_definer|column|${column}|INSERT`),
  ...[
    "social.audience_sharing_consents.includes_official_api",
    "social.audience_sharing_consents.is_shared_with_brands",
    "social.connections.disconnect_reason",
    "social.connections.disconnected_at",
    "social.connections.external_account_id",
    "social.connections.external_display_name",
    "social.connections.external_handle",
    "social.connections.external_profile_url",
    "social.connections.status",
  ].map((column) => `influx_privacy_definer|column|${column}|SELECT,UPDATE`),
  ...[
    "social.account_snapshots.account_id",
    "social.account_snapshots.avg_comments_last_12",
    "social.account_snapshots.avg_view_duration_sec",
    "social.account_snapshots.avg_view_percentage_bp",
    "social.account_snapshots.collected_at",
    "social.account_snapshots.followers_availability",
    "social.account_snapshots.followers_count",
    "social.account_snapshots.followers_is_rounded",
    "social.account_snapshots.id",
    "social.account_snapshots.is_instantaneous",
    "social.account_snapshots.metric_availability",
    "social.account_snapshots.network_code",
    "social.account_snapshots.period_comments",
    "social.account_snapshots.period_end_date",
    "social.account_snapshots.period_impressions",
    "social.account_snapshots.period_likes",
    "social.account_snapshots.period_reach",
    "social.account_snapshots.period_saves",
    "social.account_snapshots.period_shares",
    "social.account_snapshots.period_start_date",
    "social.account_snapshots.period_views",
    "social.account_snapshots.platform_extras",
    "social.account_snapshots.posts_last_30_days",
    "social.account_snapshots.provenance",
    "social.account_snapshots.total_content_count",
    "social.account_snapshots.total_views",
    "social.audience_demographics_snapshots.account_id",
    "social.audience_demographics_snapshots.availability",
    "social.audience_demographics_snapshots.collected_at",
    "social.audience_demographics_snapshots.dimension",
    "social.audience_demographics_snapshots.distribution",
    "social.audience_demographics_snapshots.id",
    "social.audience_demographics_snapshots.network_code",
    "social.audience_demographics_snapshots.provenance",
    "social.audience_demographics_snapshots.window_end_date",
    "social.audience_demographics_snapshots.window_start_date",
    "social.audience_sharing_consent_events.id",
    "social.audience_sharing_consent_events.label_version",
    "social.audience_sharing_consent_events.occurred_at",
    "social.audience_sharing_consents.account_id",
    "social.audience_sharing_consents.dimension",
    "social.audience_sharing_consents.label_version",
    "social.audience_sharing_consents.social_account_id",
    "social.audience_sharing_consents.updated_at",
    "social.connection_history.id",
    "social.connection_history.occurred_at",
    "social.connections.account_id",
    "social.connections.connected_at",
    "social.connections.external_account_type",
    "social.connections.granted_scopes",
    "social.connections.id",
    "social.connections.last_synced_at",
    "social.connections.last_verified_at",
    "social.connections.network_code",
    "social.content_items.account_id",
    "social.sync_jobs.id",
  ].map((column) => `influx_privacy_definer|column|${column}|SELECT`),
  ...[
    "social.audience_sharing_consents.last_event_id",
    "social.connections.next_sync_at",
    "social.sync_jobs.finished_at",
  ].map((column) => `influx_privacy_definer|column|${column}|UPDATE`),
  ...[
    "social.account_snapshots",
    "social.audience_demographics_snapshots",
    "social.content_items",
  ].map((table) => `influx_privacy_definer|table|${table}|DELETE`),
  // 0460 (SAG-03, sag/modele.md §1, §3): the scores, the signals, the priors, the cohort values and
  // the score queue. The creator reads its own scores; agent and admin read scores and signals in
  // aal2; influx_worker executes the seven E-8 doors and holds no table right; influx_social_definer
  // owns the doors and the triggers, writes the five tables and reads the badges, the identifier
  // alerts, the tier and the topic (EC-SAG-03-2). ZERO right for influx_advertiser.
  // 0466 (SAI-03, SA1-JOURNAL): agent and admin no longer read signals and scores directly.
  "influx_creator|table|social.score_snapshots|SELECT",
  ...[
    "profiles.creator_public_networks.audience_band",
    "profiles.creator_public_networks.social_account_id",
    "profiles.creator_public_profiles.primary_topic_code",
    "verification.badges.declared_comments_at_decision",
    "verification.badges.declared_followers_at_decision",
    "verification.badges.evidence_source",
    "verification.badges.expires_at",
    "verification.badges.findings_erased_at",
    "verification.badges.granted_at",
    "verification.badges.id",
    "verification.badges.level",
    "verification.badges.observed_avg_comments",
    "verification.badges.observed_followers",
    "verification.badges.social_account_id",
    "verification.badges.state",
    "verification.identifier_change_reviews.closed_at",
    "verification.identifier_change_reviews.created_at",
    "verification.identifier_change_reviews.social_account_id",
  ].map((column) => `influx_social_definer|column|${column}|SELECT`),
  ...[
    "social.anomaly_signals.deduction",
    "social.anomaly_signals.last_detected_at",
    "social.anomaly_signals.requires_review",
    "social.anomaly_signals.window_end",
    "social.anomaly_signals.window_start",
    "social.score_snapshots.is_current",
  ].map((column) => `influx_social_definer|column|${column}|UPDATE`),
  // 0462 (SAG-07): DELETE on the scores and the signals, gated on an account already deleted
  "influx_social_definer|table|social.anomaly_signals|DELETE,INSERT,SELECT",
  "influx_social_definer|table|social.benchmark_cohort_samples|DELETE,INSERT,SELECT",
  "influx_social_definer|table|social.benchmark_priors|SELECT",
  "influx_social_definer|table|social.score_jobs|DELETE,INSERT,SELECT,UPDATE",
  "influx_social_definer|table|social.score_snapshots|DELETE,INSERT,SELECT",
  ...[
    "social.enqueue_score_job(uuid,text)",
    "social.enqueue_scores_after_badge()",
    "social.enqueue_scores_after_connection()",
    "social.enqueue_scores_after_publication()",
    "social.enqueue_scores_after_review()",
    "social.enqueue_scores_after_sync()",
  ].map((fn) => `influx_social_definer|function|${fn}|EXECUTE`),
  ...[
    "social.claim_score_jobs(text,integer,integer)",
    "social.enqueue_all_score_jobs(text)",
    "social.fail_score_job(uuid,text,integer)",
    "social.persist_scores(uuid,bigint,jsonb)",
    "social.read_benchmarks(text,integer)",
    "social.read_scoring_inputs(uuid,integer,integer)",
    "social.replace_cohort_samples(uuid,jsonb)",
  ].flatMap((fn) => [
    `influx_social_definer|function|${fn}|EXECUTE`,
    `influx_worker|function|${fn}|EXECUTE`,
  ]),
  // 0461 (SAG-04, sag/modele.md §4): the current Trust and Performance scores of layer A. The owner of
  // the opened profile's door reads the 15 line columns and the 9 composite columns (influx_creator,
  // agent and admin by their table SELECT of 0216 and 0218); influx_identity_definer writes the
  // composite (its table rights of 0218 cover the line columns) and owns the two writers, executed by
  // influx_social_definer (social.persist_scores) alone; profiles.creator_open_scores() is SECURITY
  // INVOKER, owned by the migration role. ZERO right for influx_advertiser
  ...[
    "trust_value",
    "trust_status",
    "trust_confidence",
    "trust_codes",
    "trust_formula_version",
    "trust_period_start",
    "trust_period_end",
    "performance_value",
    "performance_status",
    "performance_confidence",
    "performance_codes",
    "performance_formula_version",
    "performance_period_start",
    "performance_period_end",
    "scores_as_of",
  ].map(
    (column) =>
      `influx_creator_search_definer|column|profiles.creator_public_networks.${column}|SELECT`,
  ),
  ...[
    "composite_value",
    "composite_status",
    "composite_confidence",
    "composite_codes",
    "composite_formula_version",
    "composite_period_start",
    "composite_period_end",
    "composite_as_of",
    "composite_disparity",
  ].flatMap((column) => [
    `influx_creator_search_definer|column|profiles.creator_public_profiles.${column}|SELECT`,
    `influx_identity_definer|column|profiles.creator_public_profiles.${column}|UPDATE`,
  ]),
  ...[
    "profiles.apply_line_scores(uuid,jsonb,jsonb)",
    "profiles.apply_account_composite(uuid,jsonb)",
  ].flatMap((fn) => [
    `influx_identity_definer|function|${fn}|EXECUTE`,
    `influx_social_definer|function|${fn}|EXECUTE`,
  ]),
  "influx_creator_search_definer|function|profiles.creator_open_scores(uuid)|EXECUTE",
  // 0465 (SAH-03, sah/donnees.md §1): the preview of the creator reads the layer A scores of his own
  // storefront through the same read, SECURITY INVOKER, bounded to his account by his policies
  "influx_creator|function|profiles.creator_open_scores(uuid)|EXECUTE",
  // 0462 (SAG-07, sag/modele.md §7): influx_privacy_definer reads the exported columns of the scores
  // (never a sub-score, a format breakdown, a signal, a job nor a cohort value) and executes the
  // erasure door of their owner
  ...[
    "id",
    "account_id",
    "network_code",
    "score_type",
    "formula_version",
    "status",
    "value",
    "confidence",
    "period_start",
    "period_end",
    "as_of",
    "computed_at",
    "explanation_codes",
    "advice_codes",
    "is_current",
  ].map(
    (column) =>
      `influx_privacy_definer|column|social.score_snapshots.${column}|SELECT`,
  ),
  ...["influx_privacy_definer", "influx_social_definer"].map(
    (role) => `${role}|function|social.erase_account_scores(uuid)|EXECUTE`,
  ),
  // 0418 (L4B line 01, l4b/modele.md §1 to §3): the member reads its own counters; the creator writes
  // its draft through two functions; influx_intro_owner holds P5, reads the caller's storefront state
  // and writes the session creator's drafts; influx_maintenance_definer purges the drafts for the
  // worker (three columns and DELETE, never a pitch)
  ...["influx_advertiser", "influx_creator", "influx_intro_owner"].map(
    (role) => `${role}|function|matching.read_own_counters()|EXECUTE`,
  ),
  ...[
    "matching.save_application_draft(uuid,text,text,boolean,boolean,jsonb)",
    "matching.read_application_draft(uuid)",
  ].flatMap((name) => [
    `influx_creator|function|${name}|EXECUTE`,
    `influx_intro_owner|function|${name}|EXECUTE`,
  ]),
  "influx_intro_owner|function|matching.count_contact_request()|EXECUTE",
  ...[
    "matching.contact_request_quotas.advertiser_account_id|INSERT,SELECT",
    "matching.contact_request_quotas.active_count|SELECT,UPDATE",
    "matching.contact_request_quotas.updated_at|UPDATE",
    "profiles.advertiser_profiles.account_id|SELECT",
    "profiles.advertiser_profiles.status|SELECT",
    "matching.application_drafts.creator_account_id|INSERT,SELECT",
    "matching.application_drafts.campaign_id|INSERT,SELECT",
    "matching.application_drafts.pitch|INSERT,SELECT,UPDATE",
    "matching.application_drafts.concept|INSERT,SELECT,UPDATE",
    "matching.application_drafts.accepts_gift|INSERT,SELECT,UPDATE",
    "matching.application_drafts.available_on_period|INSERT,SELECT,UPDATE",
    "matching.application_drafts.created_at|SELECT",
    "matching.application_drafts.updated_at|SELECT",
    "matching.application_draft_formats.creator_account_id|INSERT,SELECT",
    "matching.application_draft_formats.campaign_id|INSERT,SELECT",
    "matching.application_draft_formats.network_code|INSERT,SELECT",
    "matching.application_draft_formats.format_code|INSERT,SELECT",
  ].map((grant) => `influx_intro_owner|column|${grant}`),
  "influx_intro_owner|table|matching.application_draft_formats|DELETE",
  "influx_maintenance_definer|schema|matching|USAGE",
  ...[
    "matching.application_drafts.creator_account_id|SELECT",
    "matching.application_drafts.campaign_id|SELECT",
    "matching.application_drafts.updated_at|SELECT",
  ].map((grant) => `influx_maintenance_definer|column|${grant}`),
  "influx_maintenance_definer|table|matching.application_drafts|DELETE",
  ...["influx_maintenance_definer", "influx_worker"].map(
    (role) =>
      `${role}|function|ops.purge_application_drafts(uuid,smallint)|EXECUTE`,
  ),
  // 0419 (L4B line 02, l4b/modele.md §5): the member's cards (both members) and the brand's pair state
  // (the advertiser alone); influx_intro_owner reads the current snapshot's title and the brand's name
  // of its own introductions; the feed definer reads the cap and the counter of a campaign (RG65) and
  // executes the creator's own applications (RG8), a set of identifiers, never a row
  ...["influx_advertiser", "influx_creator", "influx_intro_owner"].map(
    (role) =>
      `${role}|function|matching.read_own_introduction_cards(uuid)|EXECUTE`,
  ),
  ...["influx_advertiser", "influx_intro_owner"].map(
    (role) => `${role}|function|matching.read_pair_state(text)|EXECUTE`,
  ),
  ...["influx_campaign_feed_definer", "influx_intro_owner"].map(
    (role) =>
      `${role}|function|matching.own_application_campaign_ids()|EXECUTE`,
  ),
  ...[
    "campaigns.campaigns.current_snapshot_id|SELECT",
    "campaigns.campaign_published_snapshots.id|SELECT",
    "campaigns.campaign_published_snapshots.campaign_id|SELECT",
    "campaigns.campaign_published_snapshots.payload|SELECT",
    "profiles.advertiser_profiles.legal_name|SELECT",
    // 0442 (L4H line 05): the website of the brand of a conversation, for the contact detector
    "profiles.advertiser_profiles.website_domain|SELECT",
  ].map((grant) => `influx_intro_owner|column|${grant}`),
  ...["max_applications", "active_applications_count"].map(
    (column) =>
      `influx_campaign_feed_definer|column|campaigns.campaigns.${column}|SELECT`,
  ),
  // 0420 (L4B fix-3, l4b/modele.md §10): influx_intro_owner writes who withdrew (the withdrawal) and
  // reads it (the projection, the attempts of P4)
  "influx_intro_owner|column|matching.introductions.withdrawn_by_side|SELECT,UPDATE",
  // 0421 (L4C line 01, l4c/modele.md §1, §2, §4, §6, §7, §9): agents and admins list, count, measure
  // and read queue 8, see the candidates of a reassignment and reserve a read; influx_intro_owner owns
  // the six doors and the mask, reads the stored durations, the targets and AL1 to AL3, the campaign's
  // title and reference, the owner agent of an account and a CGU label, reserves through
  // identity.reserve_auth_attempt() and calls the candidates helper of influx_identity_definer
  ...["influx_agent", "influx_admin"].flatMap((role) =>
    [
      "matching.list_introduction_queue(matching.introduction_origin,boolean,text,timestamp with time zone,timestamp with time zone,uuid)",
      "matching.introduction_queue_counters()",
      "matching.introduction_queue_measures()",
      "matching.introduction_review_context(uuid)",
      "matching.introduction_reassign_candidates(uuid)",
      "matching.reserve_introduction_queue_read(text)",
    ].map((name) => `${role}|function|${name}|EXECUTE`),
  ),
  "influx_identity_definer|function|identity.introduction_agent_candidates(uuid[])|EXECUTE",
  ...[
    "matching.introduction_masked(uuid,uuid,uuid)",
    "matching.list_introduction_queue(matching.introduction_origin,boolean,text,timestamp with time zone,timestamp with time zone,uuid)",
    "matching.introduction_queue_counters()",
    "matching.introduction_queue_measures()",
    "matching.introduction_review_context(uuid)",
    "matching.introduction_reassign_candidates(uuid)",
    "matching.reserve_introduction_queue_read(text)",
    "identity.introduction_agent_candidates(uuid[])",
    "identity.reserve_auth_attempt(identity.throttle_scope,bytea,identity.throttle_window,integer)",
  ].map((name) => `influx_intro_owner|function|${name}|EXECUTE`),
  ...[
    "matching.introductions.seconds_to_claim|SELECT",
    "matching.introductions.seconds_to_decision|SELECT",
    "matching.introductions.sla_breached|SELECT",
    "identity.accounts.owner_agent_id|SELECT",
    "identity.terms_versions.version_label|SELECT",
    "campaigns.campaigns.title|SELECT",
    "campaigns.campaigns.internal_reference|SELECT",
    "backoffice.sla_policies.target_claim_minutes|SELECT",
    "backoffice.sla_policies.escalate_after_minutes|SELECT",
    "backoffice.alert_definitions.code|SELECT",
    "backoffice.alert_definitions.threshold_value|SELECT",
    "backoffice.alert_definitions.is_active|SELECT",
  ].map((grant) => `influx_intro_owner|column|${grant}`),
  // 0425 (D129, 11 RG7, RG27, RG32): the owner of the feed reads the code of the four closed lists of
  // its filters and inserts its caller's line of the journal of searches (never reads it back)
  "influx_campaign_feed_definer|schema|reference|USAGE",
  ...["topics", "networks", "formats", "countries"].map(
    (table) =>
      `influx_campaign_feed_definer|column|reference.${table}.code|SELECT`,
  ),
  ...[
    "account_id",
    "actor_role",
    "view_mode",
    "outcome",
    "filters",
    "sort_code",
    "result_count",
    "page_reached",
    "request_id",
  ].map(
    (column) =>
      `influx_campaign_feed_definer|column|search.search_queries.${column}|INSERT`,
  ),
  // 0426 (L4D line 01, l4d/modele.md §1, §2, §4): both members read their invitation and accept
  // through its door; influx_intro_owner reads the creator's public line, the brand's sector and size,
  // the first name of the owner agent of the session's introductions and the instant of the session's
  // own invitation line (the origin_reason and the three columns above: INSERT,SELECT)
  ...["influx_advertiser", "influx_creator", "influx_intro_owner"].flatMap(
    (role) =>
      [
        "matching.read_invitation(uuid)",
        "matching.accept_introduction(uuid,boolean,uuid)",
      ].map((name) => `${role}|function|${name}|EXECUTE`),
  ),
  ...[
    "profiles.creator_public_profiles.headline|SELECT",
    "profiles.advertiser_profiles.primary_sector_code|SELECT",
    "profiles.advertiser_profiles.company_size_band|SELECT",
    "identity.agent_profiles.first_name|SELECT",
    "matching.introduction_emails.created_at|SELECT",
  ].map((grant) => `influx_intro_owner|column|${grant}`),
  // 0427 (L4D line 02, l4d/modele.md §3): both members read the other party of a revealed
  // introduction through one door; influx_intro_owner reads the creator's network lines and the
  // brand's contact first name, each under a policy carrying the reveal (never an e-mail, a phone,
  // a contact page nor layer N; nothing to influx_advertiser on profiles.creator_%)
  ...["influx_advertiser", "influx_creator", "influx_intro_owner"].map(
    (role) => `${role}|function|matching.read_revealed_party(uuid)|EXECUTE`,
  ),
  ...[
    "account_id",
    "network_code",
    "is_primary",
    "handle",
    "pseudonym",
    "profile_url",
    "followers_count",
    "posts_last_30_days",
    "avg_comments_per_post",
    "avg_reach_per_post",
    "engagement_rate_bp",
    "figures_source",
    "figures_measured_at",
    "created_at",
  ].map(
    (column) =>
      `influx_intro_owner|column|profiles.creator_social_accounts.${column}|SELECT`,
  ),
  ...["account_id", "contact_first_name"].map(
    (column) =>
      `influx_intro_owner|column|profiles.advertiser_contact_details.${column}|SELECT`,
  ),
  // 0428 (L4D line 03, l4d/modele.md §4, §5): the worker calls the two doors of the deadlines
  // (USAGE on matching, nothing on a table); agents and admins read the counters of AL6 and AL10;
  // the leads definer records the outcome of an introduction e-mail from the drain; influx_intro_owner
  // owns the five, reads the open run of its task, writes the sub-reason and the outcome of a line
  "influx_worker|schema|matching|USAGE",
  "influx_leads_definer|schema|matching|USAGE",
  ...[
    "matching.send_acceptance_reminders(uuid,smallint)",
    "matching.expire_unanswered_introductions(uuid,smallint)",
  ].flatMap((name) =>
    ["influx_worker", "influx_intro_owner"].map(
      (role) => `${role}|function|${name}|EXECUTE`,
    ),
  ),
  ...["influx_agent", "influx_admin", "influx_intro_owner"].map(
    (role) =>
      `${role}|function|matching.introduction_acceptance_alerts()|EXECUTE`,
  ),
  ...["influx_leads_definer", "influx_intro_owner"].map(
    (role) =>
      `${role}|function|matching.record_introduction_email_outcome(bigint,leads.email_send_status,text,text)|EXECUTE`,
  ),
  "influx_intro_owner|function|matching.acceptance_parties(uuid)|EXECUTE",
  "influx_intro_owner|schema|ops|USAGE",
  ...["id", "attempt", "finished_at", "task_code"].map(
    (column) => `influx_intro_owner|column|ops.periodic_runs.${column}|SELECT`,
  ),
  ...[
    "matching.introduction_emails.failed_at|SELECT",
    "matching.introduction_emails.status|SELECT,UPDATE",
    "matching.introduction_emails.provider_message_id|UPDATE",
    "matching.introduction_emails.failure_code|UPDATE",
  ].map((grant) => `influx_intro_owner|column|${grant}`),
  // 0429 (L4D line 04, l4d/modele.md §6, D130): the worker reads the facts of an introduction e-mail
  // through one door owned by influx_intro_owner, which reads the recipient's time zone and the state
  // and holder of its own kind of queue line (the names: policies carrying the reveal, rows only).
  // 0455 (L4K fix-3, L4KS-1) recreates it to name the campaign by its current snapshot: no grant
  // added (snapshot columns of 0419), one policy carrying the reveal, rows only
  ...["influx_worker", "influx_intro_owner"].map(
    (role) =>
      `${role}|function|matching.introduction_email_context(bigint,text)|EXECUTE`,
  ),
  ...[
    "identity.accounts.timezone|SELECT",
    "leads.outbox_events.status|SELECT",
    "leads.outbox_events.locked_by|SELECT",
  ].map((grant) => `influx_intro_owner|column|${grant}`),
  // 0431 (L4E line 01, l4e/modele.md §1 to §3): agents and admins withdraw a proposal with a reason
  // and read the panel of a proposal, an admin alone authorises a renewal; influx_intro_owner owns the
  // three doors, writes the withdrawal columns and the authorisations (by column, its policies)
  ...["influx_agent", "influx_admin"].flatMap((role) =>
    [
      "matching.withdraw_proposal(uuid,text)",
      "matching.proposal_context(uuid)",
    ].map((name) => `${role}|function|${name}|EXECUTE`),
  ),
  "influx_admin|function|matching.authorise_proposal_renewal(uuid,text)|EXECUTE",
  ...[
    "matching.withdraw_proposal(uuid,text)",
    "matching.authorise_proposal_renewal(uuid,text)",
    "matching.proposal_context(uuid)",
  ].map((name) => `influx_intro_owner|function|${name}|EXECUTE`),
  ...[
    "matching.introductions.withdrawn_at|SELECT,UPDATE",
    "matching.introductions.withdrawn_by_account_id|SELECT,UPDATE",
    "matching.introductions.withdrawal_reason|SELECT,UPDATE",
    "matching.proposal_renewals.id|SELECT",
    "matching.proposal_renewals.declined_introduction_id|INSERT,SELECT",
    "matching.proposal_renewals.campaign_id|INSERT,SELECT",
    "matching.proposal_renewals.creator_account_id|INSERT,SELECT",
    "matching.proposal_renewals.reason|INSERT,SELECT",
    "matching.proposal_renewals.authorised_by_account_id|INSERT,SELECT",
    "matching.proposal_renewals.authorised_at|SELECT",
    "matching.proposal_renewals.consumed_by_introduction_id|SELECT,UPDATE",
    "matching.proposal_renewals.consumed_at|SELECT,UPDATE",
  ].map((grant) => `influx_intro_owner|column|${grant}`),
  // 0432 (L4E line 02, l4e/modele.md §4, §5): the proposal facts of the identified view and the
  // batch of a closure, owned by influx_intro_owner and executed by the identified door's owner
  // alone; queue 9 closed by a proposal batch, the agents' door, which reads the campaign and the
  // deposit date of a request and writes its batch
  ...[
    "matching.creator_proposal_facts(uuid[],uuid)",
    "matching.proposal_batch_count(uuid,uuid,timestamp with time zone)",
  ].flatMap((name) => [
    `influx_intro_owner|function|${name}|EXECUTE`,
    `influx_agent_search_definer|function|${name}|EXECUTE`,
  ]),
  ...["influx_admin", "influx_agent", "influx_agent_search_definer"].map(
    (role) =>
      `${role}|function|search.close_team_selection_request_by_proposal(uuid,uuid)|EXECUTE`,
  ),
  "influx_agent_search_definer|column|search.selection_requests.campaign_id|SELECT",
  "influx_agent_search_definer|column|search.selection_requests.created_at|SELECT",
  "influx_agent_search_definer|column|search.selection_requests.proposal_batch_id|UPDATE",
  // 0433 (L4F line 01, l4f/modele.md §2, §3): the two members read and write a conversation through
  // five doors of influx_intro_owner, an admin reads the refusals of the caps; the owner reads the
  // visible messages, the cursors and the notice under the policies of a member session, and writes
  // a member message, a cursor, a send key and a refusal; nothing for an agent
  ...[
    "messaging.list_my_conversations(timestamp with time zone,uuid)",
    "messaging.mark_channel_read(uuid,messaging.message_channel,uuid)",
    "messaging.read_channel_messages(uuid,messaging.message_channel,uuid,uuid,integer)",
    "messaging.read_my_conversation(uuid)",
    // 0439 (L4H line 02) recreated it with its detections
    "messaging.send_message(uuid,messaging.message_channel,text,uuid,jsonb,boolean)",
  ].flatMap((name) => [
    `influx_advertiser|function|${name}|EXECUTE`,
    `influx_creator|function|${name}|EXECUTE`,
    `influx_intro_owner|function|${name}|EXECUTE`,
  ]),
  "influx_admin|function|messaging.message_cap_alerts()|EXECUTE",
  ...[
    "messaging.member_agent_first_name(uuid)",
    "messaging.member_other_party_name(uuid,uuid)",
    "messaging.member_system_params(jsonb)",
    "messaging.member_unread_count(uuid,messaging.message_channel)",
    "messaging.member_write_refusal(uuid,messaging.message_channel)",
    "messaging.message_cap_alerts()",
    "messaging.require_member_conversation(uuid,messaging.message_channel)",
    "messaging.require_member_side()",
    "messaging.supervision_notice_due()",
  ].map((name) => `influx_intro_owner|function|${name}|EXECUTE`),
  ...[
    "identity.terms_versions.document_kind|SELECT",
    "messaging.conversation_reads.account_id|INSERT,SELECT",
    "messaging.conversation_reads.channel|INSERT,SELECT",
    "messaging.conversation_reads.conversation_id|INSERT,SELECT",
    "messaging.conversation_reads.last_read_at|SELECT",
    "messaging.conversation_reads.last_read_message_id|INSERT,SELECT,UPDATE",
    "messaging.conversation_reads.updated_at|SELECT",
    "messaging.conversations.opened_at|SELECT",
    "messaging.message_cap_refusals.account_id|INSERT,SELECT",
    "messaging.message_cap_refusals.first_refused_at|INSERT,SELECT,UPDATE",
    "messaging.message_cap_refusals.last_refused_at|INSERT,SELECT,UPDATE",
    "messaging.message_cap_refusals.refused_count|INSERT,SELECT,UPDATE",
    "messaging.message_cap_refusals.scope|INSERT,SELECT",
    "messaging.message_cap_refusals.updated_at|UPDATE",
    "messaging.message_send_keys.account_id|INSERT,SELECT",
    "messaging.message_send_keys.channel|INSERT,SELECT",
    "messaging.message_send_keys.conversation_id|INSERT,SELECT",
    "messaging.message_send_keys.idempotency_key|INSERT,SELECT",
    "messaging.message_send_keys.message_id|INSERT,SELECT",
    "messaging.messages.body|INSERT,SELECT",
    "messaging.messages.created_at|SELECT",
    "messaging.messages.sender_account_id|INSERT,SELECT",
    "messaging.messages.sender_role|INSERT,SELECT",
  ].map((grant) => `influx_intro_owner|column|${grant}`),
  // 0434 (L4F line 02, l4f/modele.md §4, §6): the members read and acknowledge the notice through two
  // doors, the worker reads the facts of a message e-mail and runs the reminders (USAGE on messaging,
  // nothing on a table); the owner queues its lines, reads the text of the notice and purges the send
  // keys older than 24 h; nothing for an agent
  ...[
    "messaging.acknowledge_supervision_notice(uuid)",
    "messaging.read_supervision_notice()",
  ].flatMap((name) => [
    `influx_advertiser|function|${name}|EXECUTE`,
    `influx_creator|function|${name}|EXECUTE`,
  ]),
  "influx_worker|schema|messaging|USAGE",
  ...[
    "messaging.message_notification_context(bigint,text)",
    "messaging.send_message_reminders(uuid,smallint)",
  ].map((name) => `influx_worker|function|${name}|EXECUTE`),
  ...[
    "messaging.acknowledge_supervision_notice(uuid)",
    "messaging.message_notification_context(bigint,text)",
    "messaging.message_notification_cycle(uuid,uuid,messaging.message_channel)",
    "messaging.notify_member_message()",
    "messaging.queue_message_notification(uuid,uuid,uuid,messaging.message_channel,text)",
    "messaging.read_supervision_notice()",
    "messaging.send_message_reminders(uuid,smallint)",
  ].map((name) => `influx_intro_owner|function|${name}|EXECUTE`),
  "influx_intro_owner|column|identity.terms_versions.content|SELECT",
  "influx_intro_owner|column|messaging.message_send_keys.created_at|SELECT",
  "influx_intro_owner|table|messaging.message_send_keys|DELETE",
  // 0435 (L4G line 01, l4g/modele.md §1, X1): agents and admins read a conversation through
  // read_conversation alone and the reasons in aal2; its owner influx_read_definer reads the
  // messages, the participants, the reasons and its own account under its policies, writes the log
  // and its own cursors; nothing for an agent on a conversation table
  ...["influx_agent", "influx_admin"].flatMap((role) => [
    `${role}|function|messaging.read_conversation(uuid,messaging.message_channel,messaging.access_surface,uuid,text,text,uuid,uuid,integer)|EXECUTE`,
    `${role}|table|messaging.access_reasons|SELECT`,
  ]),
  ...["identity", "influx", "messaging"].map(
    (schema) => `influx_read_definer|schema|${schema}|USAGE`,
  ),
  ...[
    "influx.current_aal()",
    "influx.current_account_id()",
    "influx.current_account_role()",
    "influx.has_aal2()",
    "messaging.read_conversation(uuid,messaging.message_channel,messaging.access_surface,uuid,text,text,uuid,uuid,integer)",
  ].map((name) => `influx_read_definer|function|${name}|EXECUTE`),
  ...[
    "identity.account_roles.account_id|SELECT",
    "identity.account_roles.role|SELECT",
    "identity.accounts.id|SELECT",
    "identity.accounts.status|SELECT",
    "identity.agent_profiles.account_id|SELECT",
    "identity.agent_profiles.first_name|SELECT",
    "messaging.access_reasons.code|SELECT",
    "messaging.access_reasons.is_active|SELECT",
    "messaging.access_reasons.requires_comment|SELECT",
    "messaging.access_reasons.requires_participation|SELECT",
    "messaging.conversation_access_log.accessed_at|SELECT",
    "messaging.conversation_access_log.after_message_id|INSERT",
    "messaging.conversation_access_log.agent_account_id|INSERT,SELECT",
    "messaging.conversation_access_log.agent_role|INSERT,SELECT",
    "messaging.conversation_access_log.before_message_id|INSERT",
    "messaging.conversation_access_log.channel|INSERT,SELECT",
    "messaging.conversation_access_log.conversation_id|INSERT,SELECT",
    "messaging.conversation_access_log.id|SELECT",
    "messaging.conversation_access_log.message_count_returned|INSERT,SELECT",
    "messaging.conversation_access_log.page_limit|INSERT,SELECT",
    "messaging.conversation_access_log.read_session_id|INSERT,SELECT",
    "messaging.conversation_access_log.reason_code|INSERT,SELECT",
    "messaging.conversation_access_log.reason_comment|INSERT,SELECT",
    "messaging.conversation_access_log.request_id|INSERT,SELECT",
    "messaging.conversation_access_log.surface|INSERT,SELECT",
    "messaging.conversation_access_log.was_participant|INSERT,SELECT",
    "messaging.conversation_participants.account_id|SELECT",
    "messaging.conversation_participants.conversation_id|SELECT",
    "messaging.conversation_participants.left_at|SELECT",
    "messaging.conversation_participants.participant_role|SELECT",
    "messaging.conversation_reads.account_id|INSERT,SELECT",
    "messaging.conversation_reads.channel|INSERT,SELECT",
    "messaging.conversation_reads.conversation_id|INSERT,SELECT",
    "messaging.conversation_reads.last_read_message_id|INSERT,SELECT,UPDATE",
    "messaging.conversations.id|SELECT",
    "messaging.conversations.kind|SELECT",
    ...[
      "body",
      "channel",
      "conversation_id",
      "created_at",
      "id",
      "kind",
      "sender_account_id",
      "sender_role",
      "system_event_code",
      "system_params",
    ].map((column) => `messaging.messages.${column}|SELECT`),
  ].map((grant) => `influx_read_definer|column|${grant}`),
  // 0436 (L4G line 02, l4g/modele.md §2, §3): the agent's list, frame, activity and send, four
  // doors of influx_intro_owner for agents and admins; their body-free metadata from three helpers
  // of influx_read_definer executable by influx_intro_owner alone; no new table right (X1 intact)
  ...["influx_agent", "influx_admin", "influx_intro_owner"].flatMap((role) =>
    [
      "messaging.list_agent_conversations(text,boolean,timestamp with time zone,uuid)",
      "messaging.read_agent_conversation(uuid)",
      "messaging.read_agent_conversation_activity(uuid)",
      // 0439 (L4H line 02) recreated it with its detections
      "messaging.send_agent_message(uuid,messaging.message_channel,text,uuid,jsonb,boolean)",
    ].map((name) => `${role}|function|${name}|EXECUTE`),
  ),
  "influx_intro_owner|function|messaging.require_internal_session()|EXECUTE",
  ...["influx_intro_owner", "influx_read_definer"].flatMap((role) =>
    [
      "messaging.agent_channel_metadata(uuid[])",
      "messaging.agent_first_names(uuid[])",
      "messaging.agent_message_cap_counts(integer,integer)",
    ].map((name) => `${role}|function|${name}|EXECUTE`),
  ),
  // 0437 (L4G line 03, l4g/modele.md §4, P9): the gestures of an agent on a thread, six doors of
  // influx_intro_owner for agents and admins; the owner reads the codes and flags of the four lists
  // and writes the pause, closure and reopening columns and the gestures; the two new lists read by
  // agents and admins (X1 intact)
  ...["influx_agent", "influx_admin", "influx_intro_owner"].flatMap((role) =>
    [
      "messaging.add_conversation_agent(uuid,uuid,text,text)",
      "messaging.archive_conversation(uuid)",
      "messaging.close_conversation(uuid,text,text)",
      "messaging.pause_conversation(uuid,text,text)",
      "messaging.reopen_conversation(uuid,text,text)",
      "messaging.resume_conversation(uuid)",
    ].map((name) => `${role}|function|${name}|EXECUTE`),
  ),
  ...[
    "messaging.gesture_comment(text,boolean)",
    "messaging.lock_gesture_conversation(uuid,identity.account_role,messaging.conversation_state[])",
  ].map((name) => `influx_intro_owner|function|${name}|EXECUTE`),
  ...["influx_agent", "influx_admin"].flatMap((role) =>
    ["reopen_reasons", "agent_addition_reasons"].map(
      (table) => `${role}|table|messaging.${table}|SELECT`,
    ),
  ),
  ...[
    "messaging.agent_addition_reasons.code|SELECT",
    "messaging.agent_addition_reasons.is_active|SELECT",
    "messaging.agent_addition_reasons.requires_comment|SELECT",
    "messaging.closure_reasons.code|SELECT",
    "messaging.closure_reasons.is_active|SELECT",
    "messaging.closure_reasons.requires_comment|SELECT",
    "messaging.closure_reasons.reserved_kind|SELECT",
    "messaging.pause_reasons.code|SELECT",
    "messaging.pause_reasons.is_active|SELECT",
    "messaging.pause_reasons.requires_comment|SELECT",
    "messaging.reopen_reasons.allowed_after_signed|SELECT",
    "messaging.reopen_reasons.code|SELECT",
    "messaging.reopen_reasons.is_active|SELECT",
    "messaging.reopen_reasons.requires_comment|SELECT",
    "messaging.conversations.closure_reason_code|SELECT,UPDATE",
    ...[
      "closed_by_account_id",
      "closure_comment",
      "pause_comment",
      "pause_reason_code",
      "paused_by_account_id",
      "reopened_by_account_id",
    ].map((column) => `messaging.conversations.${column}|UPDATE`),
    ...[
      "actor_account_id",
      "added_account_id",
      "comment",
      "conversation_id",
      "from_state",
      "gesture",
      "previous_closure_reason_code",
      "reason_code",
      "to_state",
    ].map((column) => `messaging.conversation_gestures.${column}|INSERT`),
  ].map((grant) => `influx_intro_owner|column|${grant}`),
  // 0438 (L4G line 04, l4g/modele.md §5, §6): the reading log (agent: his own; admin: all), the X4
  // ranking and the alerts AL13 and AL74 through four doors of influx_read_definer, journaled by
  // audit.append; the X3 cross-check of influx_stats_definer and the archive of influx_intro_owner
  // for influx_worker alone (X1 intact)
  ...["influx_agent", "influx_admin", "influx_read_definer"].map(
    (role) =>
      `${role}|function|messaging.read_access_log(uuid,uuid,bigint,integer)|EXECUTE`,
  ),
  ...["influx_admin", "influx_read_definer"].flatMap((role) =>
    [
      "messaging.read_access_ranking()",
      "messaging.read_crosscheck_alerts()",
      "messaging.read_volume_alerts()",
    ].map((name) => `${role}|function|${name}|EXECUTE`),
  ),
  "influx_read_definer|function|audit.append(text,text,uuid,jsonb)|EXECUTE",
  ...["audit", "backoffice"].map(
    (schema) => `influx_read_definer|schema|${schema}|USAGE`,
  ),
  ...[
    "backoffice.alert_definitions.code|SELECT",
    "backoffice.alert_definitions.is_active|SELECT",
    "backoffice.alert_definitions.threshold_value|SELECT",
    ...[
      "direct_calls",
      "door_calls",
      "door_gap",
      "excluded_roles",
      "id",
      "logged_reads",
      "max_door_gap",
      "outcome",
      "periodic_run_id",
      "ran_at",
      "stats_dealloc",
      "stats_reset",
      "unavailable_reason",
    ].map((column) => `messaging.read_crosscheck_runs.${column}|SELECT`),
  ].map((grant) => `influx_read_definer|column|${grant}`),
  ...["influx_stats_definer", "influx_worker"].map(
    (role) =>
      `${role}|function|messaging.run_read_crosscheck(uuid,smallint)|EXECUTE`,
  ),
  "influx_stats_definer|function|influx.current_account_id()|EXECUTE",
  ...["backoffice", "influx", "messaging", "ops"].map(
    (schema) => `influx_stats_definer|schema|${schema}|USAGE`,
  ),
  ...[
    "backoffice.alert_definitions.code|SELECT",
    "backoffice.alert_definitions.threshold_value|SELECT",
    "messaging.conversation_access_log.accessed_at|SELECT",
    "messaging.read_crosscheck_runs.id|SELECT",
    "messaging.read_crosscheck_runs.outcome|INSERT,SELECT",
    "messaging.read_crosscheck_runs.stats_reset|INSERT,SELECT",
    ...[
      "direct_calls",
      "door_calls",
      "door_gap",
      "excluded_roles",
      "logged_reads",
      "max_door_gap",
      "periodic_run_id",
      "stats_dealloc",
      "unavailable_reason",
    ].map((column) => `messaging.read_crosscheck_runs.${column}|INSERT`),
    ...["attempt", "finished_at", "id", "task_code"].map(
      (column) => `ops.periodic_runs.${column}|SELECT`,
    ),
  ].map((grant) => `influx_stats_definer|column|${grant}`),
  ...["influx_intro_owner", "influx_worker"].map(
    (role) =>
      `${role}|function|messaging.archive_closed_conversations(uuid,smallint)|EXECUTE`,
  ),
  "influx_intro_owner|column|messaging.conversations.closed_at|SELECT",
  // 0439 (L4H line 02, l4h/modele.md §2 to §4): the detections and AL9 written by the send doors,
  // the logged read and the review of the detections, the list and the closure of the event alerts,
  // four doors of influx_intro_owner for agents and admins; the facts of a message without its body
  // from a helper of influx_read_definer; the closure reasons read by agents and admins (X1 intact)
  ...["influx_agent", "influx_admin", "influx_intro_owner"].flatMap((role) =>
    [
      "messaging.read_message_detections(uuid)",
      "messaging.review_contact_detection(uuid,messaging.review_outcome)",
      "backoffice.list_event_alerts()",
      "backoffice.close_event_alert(uuid,text,text)",
    ].map((name) => `${role}|function|${name}|EXECUTE`),
  ),
  // 0442 (L4H line 05): the brand of a conversation, read by the two send routes
  ...[
    "influx_advertiser",
    "influx_creator",
    "influx_agent",
    "influx_admin",
    "influx_intro_owner",
  ].map(
    (role) => `${role}|function|messaging.message_brand_context(uuid)|EXECUTE`,
  ),
  ...[
    "messaging.rebase_detections(text,jsonb)",
    "messaging.detection_visible(identity.account_role,uuid,uuid,messaging.participant_role)",
    "backoffice.event_alert_visible(identity.account_role,uuid,text,text,text)",
  ].map((name) => `influx_intro_owner|function|${name}|EXECUTE`),
  ...["influx_intro_owner", "influx_read_definer"].map(
    (role) =>
      `${role}|function|messaging.detection_message_facts(uuid[])|EXECUTE`,
  ),
  ...["influx_agent", "influx_admin"].map(
    (role) => `${role}|table|backoffice.alert_closure_reasons|SELECT`,
  ),
  ...[
    ...["code", "is_active", "requires_comment"].map(
      (column) => `backoffice.alert_closure_reasons.${column}|SELECT`,
    ),
    ...[
      "detection_type",
      "detector_version",
      "match_end",
      "match_start",
      "message_id",
      "sent_despite_warning",
      "warned_before_send",
    ].map((column) => `messaging.contact_detections.${column}|INSERT,SELECT`),
    ...["created_at", "id"].map(
      (column) => `messaging.contact_detections.${column}|SELECT`,
    ),
    ...["review_outcome", "reviewed_at", "reviewed_by_agent_id"].map(
      (column) => `messaging.contact_detections.${column}|SELECT,UPDATE`,
    ),
    ...["alert_code", "subject_id", "subject_type"].map(
      (column) => `backoffice.alert_instances.${column}|INSERT,SELECT`,
    ),
    ...["id", "opened_at"].map(
      (column) => `backoffice.alert_instances.${column}|SELECT`,
    ),
    ...[
      "acknowledged_at",
      "acknowledged_by_account_id",
      "closed_at",
      "closure_comment",
      "closure_reason_code",
    ].map((column) => `backoffice.alert_instances.${column}|SELECT,UPDATE`),
  ].map((grant) => `influx_intro_owner|column|${grant}`),
  // 0440 (L4H line 03, l4h/modele.md §5, §6; 12 RG79-RG89, RG126; 03 C(27)): the reports, their
  // queue and the blocks from a thread, doors of influx_intro_owner; no execution role holds a right
  // on a report or a reason list (X1 extended); the person reported reads nothing (RG83)
  ...[
    "influx_advertiser",
    "influx_creator",
    "influx_agent",
    "influx_admin",
  ].flatMap((role) =>
    [
      "messaging.list_safety_reasons()",
      "messaging.block_conversation_pair(uuid,text,text)",
      "messaging.lift_conversation_block(uuid,text)",
      "messaging.read_conversation_block(uuid)",
    ].map((name) => `${role}|function|${name}|EXECUTE`),
  ),
  ...["influx_advertiser", "influx_creator"].flatMap((role) =>
    [
      "messaging.report_conversation(uuid,uuid,text,text)",
      "messaging.list_my_reports()",
    ].map((name) => `${role}|function|${name}|EXECUTE`),
  ),
  ...["influx_agent", "influx_admin"].flatMap((role) =>
    [
      "messaging.list_reports(boolean)",
      "messaging.open_report(uuid)",
      "messaging.release_report(uuid)",
      "messaging.decide_report(uuid,text,text,text)",
    ].map((name) => `${role}|function|${name}|EXECUTE`),
  ),
  "influx_worker|function|messaging.count_reports_without_instructor()|EXECUTE",
  ...[
    "messaging.list_safety_reasons()",
    "messaging.block_reason_allowed(text,text,text)",
    "messaging.report_conversation(uuid,uuid,text,text)",
    "messaging.list_my_reports()",
    "messaging.list_reports(boolean)",
    "messaging.open_report(uuid)",
    "messaging.release_report(uuid)",
    "messaging.pose_pair_block(uuid,text,text,text,text)",
    "messaging.internal_thread_introduction(identity.account_role,uuid,uuid)",
    "messaging.decide_report(uuid,text,text,text)",
    "messaging.block_conversation_pair(uuid,text,text)",
    "messaging.lift_conversation_block(uuid,text)",
    "messaging.read_conversation_block(uuid)",
    "messaging.count_reports_without_instructor()",
    "messaging.set_report_agent_author()",
  ].map((name) => `influx_intro_owner|function|${name}|EXECUTE`),
  ...[
    ...["code", "is_active", "requires_comment", "sort_order"].map(
      (column) => `messaging.report_reasons.${column}|SELECT`,
    ),
    ...["code", "is_active", "sort_order"].map(
      (column) => `matching.block_lift_reasons.${column}|SELECT`,
    ),
    ...["available_to_side", "code", "is_active", "requires_comment"].map(
      (column) => `matching.block_reasons.${column}|SELECT`,
    ),
    ...[
      "comment",
      "conversation_id",
      "message_id",
      "reason_code",
      "reporter_account_id",
      "sla_due_at",
    ].map((column) => `messaging.reports.${column}|INSERT,SELECT`),
    ...["agent_author_account_id", "created_at", "id"].map(
      (column) => `messaging.reports.${column}|SELECT`,
    ),
    ...[
      "claim_expires_at",
      "claimed_at",
      "claimed_by_agent_id",
      "decided_at",
      "outcome_code",
      "status",
    ].map((column) => `messaging.reports.${column}|SELECT,UPDATE`),
    // the SELECT of 0405 on advertiser_account_id, creator_account_id and lifted_at is widened here
    ...[
      "advertiser_account_id",
      "blocked_by_account_id",
      "blocked_by_side",
      "creator_account_id",
      "reason_code",
    ].map((column) => `matching.party_blocks.${column}|INSERT,SELECT`),
    "matching.party_blocks.comment|INSERT",
    ...["created_at", "id"].map(
      (column) => `matching.party_blocks.${column}|SELECT`,
    ),
    ...["lift_reason_code", "lifted_at", "lifted_by_account_id"].map(
      (column) => `matching.party_blocks.${column}|SELECT,UPDATE`,
    ),
  ].map((grant) => `influx_intro_owner|column|${grant}`),
  // 0441 (L4H line 04, 03 I-3, l4h/modele.md §7): the nightly chain check and the audit head, doors
  // of influx_maintenance_definer executed by influx_worker (03 P7); the worker reads no audit row
  "influx_maintenance_definer|table|audit.audit_events|SELECT",
  "influx_maintenance_definer|table|audit.chain_checks|SELECT",
  ...[
    "anomaly",
    "broken_at_seq",
    "chain_key",
    "duration_ms",
    "from_seq",
    "head_row_hash",
    "is_full",
    "status",
    "to_seq",
  ].map(
    (column) =>
      `influx_maintenance_definer|column|audit.chain_checks.${column}|INSERT`,
  ),
  "influx_maintenance_definer|table|audit.nightly_chain_checks|INSERT,SELECT",
  // 0466 (SAI-03): the social opener also reads these three columns (dedup of its instances).
  ...["alert_code", "subject_id", "subject_type"].map(
    (column) =>
      `influx_maintenance_definer|column|backoffice.alert_instances.${column}|INSERT,SELECT`,
  ),
  "influx_maintenance_definer|function|audit.verify_chain(text,boolean,boolean)|EXECUTE",
  "influx_maintenance_definer|function|audit.payload_hash(text,bigint,timestamp with time zone,timestamp with time zone,text,audit.actor_type,uuid,text,uuid,jsonb,text)|EXECUTE",
  ...[
    "audit.run_nightly_chain_check(uuid,smallint)",
    "audit.latest_ok_chain_head(uuid,smallint)",
  ].flatMap((fn) => [
    `influx_maintenance_definer|function|${fn}|EXECUTE`,
    `influx_worker|function|${fn}|EXECUTE`,
  ]),
  // 0444 (L4I line 01, l4i/modele.md §2 to §6; 04 §5.7.2 (2)): the documents of a conversation. Six
  // member doors; influx_intro_owner never reads documents.original_filename (TB7), never changes a
  // document nor a download; the session of the request on the download line (EC-L4I-01-4)
  ...[
    "messaging.begin_document_upload(uuid,messaging.message_channel,text,text,text,integer,uuid)",
    "messaging.discard_document_upload(uuid)",
    "messaging.fail_document_upload(uuid)",
    "messaging.store_document(uuid,text,integer,integer,integer,text)",
    "messaging.list_my_documents(uuid,messaging.message_channel)",
    "messaging.open_my_document(uuid)",
  ].flatMap((fn) => [
    `influx_advertiser|function|${fn}|EXECUTE`,
    `influx_creator|function|${fn}|EXECUTE`,
    `influx_intro_owner|function|${fn}|EXECUTE`,
  ]),
  "influx_intro_owner|function|influx.current_session_id()|EXECUTE",
  "influx_intro_owner|table|messaging.document_uploads|DELETE",
  ...[
    "messaging.document_downloads.channel|INSERT",
    "messaging.document_downloads.conversation_id|INSERT",
    "messaging.document_downloads.document_id|INSERT",
    "messaging.document_downloads.downloaded_by_account_id|INSERT",
    "messaging.document_downloads.downloader_role|INSERT",
    "messaging.document_downloads.purpose|INSERT",
    "messaging.document_downloads.reason_code|INSERT",
    "messaging.document_downloads.request_id|INSERT",
    "messaging.document_downloads.session_id|INSERT",
    ...["code", "is_active", "requires_comment", "sort_order"].flatMap(
      (column) => [
        `messaging.document_labels.${column}|SELECT`,
        `messaging.document_rejection_reasons.${column}|SELECT`,
      ],
    ),
    "messaging.document_uploads.channel|INSERT,SELECT",
    "messaging.document_uploads.conversation_id|INSERT,SELECT",
    "messaging.document_uploads.created_at|SELECT",
    "messaging.document_uploads.idempotency_key|INSERT,SELECT",
    "messaging.document_uploads.id|SELECT",
    "messaging.document_uploads.label_code|INSERT,SELECT",
    "messaging.document_uploads.label_comment|INSERT,SELECT,UPDATE",
    "messaging.document_uploads.object_key|SELECT",
    "messaging.document_uploads.original_filename|INSERT,SELECT,UPDATE",
    "messaging.document_uploads.received_bytes|INSERT,SELECT",
    "messaging.document_uploads.state|SELECT,UPDATE",
    "messaging.document_uploads.uploaded_by_account_id|INSERT,SELECT",
    "messaging.document_uploads.uploader_role|INSERT,SELECT",
    "messaging.documents.available_at|INSERT,SELECT,UPDATE",
    "messaging.documents.byte_size|INSERT,SELECT",
    "messaging.documents.channel|INSERT,SELECT",
    "messaging.documents.content_type|INSERT,SELECT",
    "messaging.documents.conversation_id|INSERT,SELECT",
    "messaging.documents.created_at|SELECT",
    "messaging.documents.height|INSERT,SELECT",
    "messaging.documents.id|INSERT,SELECT",
    "messaging.documents.label_code|INSERT,SELECT",
    "messaging.documents.label_comment|INSERT,SELECT",
    "messaging.documents.claim_expires_at|SELECT,UPDATE",
    "messaging.documents.claimed_at|SELECT,UPDATE",
    "messaging.documents.claimed_by_agent_id|SELECT,UPDATE",
    "messaging.documents.moderated_at|SELECT,UPDATE",
    "messaging.documents.moderated_by_agent_id|SELECT,UPDATE",
    "messaging.documents.moderation_status|INSERT,SELECT,UPDATE",
    "messaging.documents.object_key|SELECT",
    // TB7: written at storage, never read back by the member doors
    "messaging.documents.original_filename|INSERT",
    "messaging.documents.rejection_reason_code|SELECT,UPDATE",
    "messaging.documents.review_due_at|INSERT,SELECT",
    "messaging.documents.sha256|INSERT",
    "messaging.documents.uploaded_by_account_id|INSERT,SELECT",
    "messaging.documents.uploader_role|INSERT,SELECT",
    "messaging.documents.width|INSERT,SELECT",
    // modele §2: the quota of message-documents and the session's daily usage of it
    "profiles.storage_daily_usage.account_id|INSERT,SELECT",
    "profiles.storage_daily_usage.bucket_id|INSERT,SELECT",
    "profiles.storage_daily_usage.received_bytes|SELECT,UPDATE",
    "profiles.storage_daily_usage.upload_count|SELECT,UPDATE",
    "profiles.storage_daily_usage.usage_day|INSERT,SELECT",
    "profiles.storage_quotas.bucket_id|SELECT",
    "profiles.storage_quotas.max_bytes_per_day|SELECT",
    "profiles.storage_quotas.max_uploads_per_day|SELECT",
  ].map((grant) => `influx_intro_owner|column|${grant}`),
  // 0445 (L4I line 02, l4i/modele.md §4 to §6): an agent's deposit, the review of queue 11 and the
  // agent's logged download; the original name reaches the agents through influx_read_definer alone
  ...[
    "messaging.begin_agent_document_upload(uuid,messaging.message_channel,text,text,text,integer,uuid)",
    "messaging.discard_agent_document_upload(uuid)",
    "messaging.fail_agent_document_upload(uuid)",
    "messaging.store_agent_document(uuid,text,integer,integer,integer,text)",
    "messaging.list_document_reviews()",
    "messaging.open_document_review(uuid)",
    "messaging.release_document_review(uuid)",
    "messaging.decide_document(uuid,text,text)",
    "messaging.document_queue_counters()",
    "messaging.list_agent_documents(uuid,messaging.message_channel,uuid)",
    "messaging.open_agent_document(uuid,uuid)",
  ].flatMap((fn) => [
    `influx_admin|function|${fn}|EXECUTE`,
    `influx_agent|function|${fn}|EXECUTE`,
    `influx_intro_owner|function|${fn}|EXECUTE`,
  ]),
  "influx_intro_owner|function|messaging.require_agent_deposit(uuid)|EXECUTE",
  ...[
    "messaging.agent_document_filenames(uuid[])",
    "messaging.agent_read_reason(uuid,messaging.message_channel,uuid)",
  ].flatMap((fn) => [
    `influx_intro_owner|function|${fn}|EXECUTE`,
    `influx_read_definer|function|${fn}|EXECUTE`,
  ]),
  "influx_read_definer|column|messaging.documents.id|SELECT",
  "influx_read_definer|column|messaging.documents.original_filename|SELECT",
  // 0447 (L4J line 02, l4j/modele.md §1 to §3): the direct exchange, its owner and queue 16; the
  // owner written by the opening and the take, its date by the base
  "influx_intro_owner|column|messaging.conversations.owner_agent_id|INSERT,SELECT,UPDATE",
  "influx_intro_owner|column|messaging.conversations.owner_assigned_at|SELECT",
  ...[
    "influx_admin",
    "influx_advertiser",
    "influx_agent",
    "influx_creator",
    "influx_intro_owner",
  ].map((role) => `${role}|function|messaging.open_direct(text,uuid)|EXECUTE`),
  ...[
    "messaging.take_direct_exchange(uuid)",
    "messaging.list_direct_queue()",
    "messaging.direct_queue_counters()",
  ].flatMap((fn) => [
    `influx_admin|function|${fn}|EXECUTE`,
    `influx_agent|function|${fn}|EXECUTE`,
    `influx_intro_owner|function|${fn}|EXECUTE`,
  ]),
  "influx_intro_owner|function|messaging.direct_dormant_before()|EXECUTE",
  // the subject reaches the agents through influx_read_definer alone, never influx_intro_owner
  "influx_intro_owner|function|messaging.direct_exchange_reads(uuid[])|EXECUTE",
  "influx_read_definer|function|messaging.direct_exchange_reads(uuid[])|EXECUTE",
  "influx_read_definer|column|messaging.conversations.subject|SELECT",
  // 0448, 0449 (L4J line 03, l4j/modele.md §4): the subject of the member's own direct exchange through
  // influx_read_definer alone; the channel of a gesture's system message, an invoker helper
  "influx_read_definer|column|messaging.conversations.direct_account_id|SELECT",
  "influx_intro_owner|function|messaging.member_direct_subject(uuid)|EXECUTE",
  "influx_read_definer|function|messaging.member_direct_subject(uuid)|EXECUTE",
  "influx_intro_owner|function|messaging.thread_system_channel(uuid)|EXECUTE",
  // 0450 (L4J line 04, l4j/modele.md §5, §6): the amount confided in private. The rule amt-1 and the
  // tokens of the session's own message reach influx_intro_owner alone; the source answers a role to the
  // agents; the override writes the register and AL78 through influx_intro_owner
  ...[
    "messaging.extract_amounts(text)",
    "messaging.message_amounts(uuid)",
  ].flatMap((fn) => [
    `influx_intro_owner|function|${fn}|EXECUTE`,
    `influx_read_definer|function|${fn}|EXECUTE`,
  ]),
  ...[
    "influx_admin",
    "influx_agent",
    "influx_intro_owner",
    "influx_read_definer",
  ].map(
    (role) =>
      `${role}|function|messaging.private_amount_source(uuid,messaging.message_channel,text[])|EXECUTE`,
  ),
  ...["influx_admin", "influx_agent", "influx_intro_owner"].map(
    (role) =>
      `${role}|function|messaging.record_amount_warning_override(uuid)|EXECUTE`,
  ),
  // 0451 (L4J line 05, l4j/modele.md §7): the agreement recap. The agents propose, read and prefill, the
  // parties agree and read; influx_intro_owner inserts a recap and an agreement, never their rank nor date,
  // never updates nor deletes them; the lock helper is its own
  ...[
    "messaging.propose_recap(uuid,text,text,text,text)",
    "messaging.read_agent_recaps(uuid,uuid)",
    "messaging.recap_prefill(uuid)",
  ].flatMap((fn) => [
    `influx_admin|function|${fn}|EXECUTE`,
    `influx_agent|function|${fn}|EXECUTE`,
    `influx_intro_owner|function|${fn}|EXECUTE`,
  ]),
  ...[
    "messaging.agree_recap(uuid,integer)",
    "messaging.read_my_recaps(uuid)",
  ].flatMap((fn) => [
    `influx_advertiser|function|${fn}|EXECUTE`,
    `influx_creator|function|${fn}|EXECUTE`,
    `influx_intro_owner|function|${fn}|EXECUTE`,
  ]),
  "influx_intro_owner|function|messaging.lock_conversation_recaps(uuid)|EXECUTE",
  ...[
    "messaging.recaps.conversation_id|INSERT,SELECT",
    "messaging.recaps.created_at|SELECT",
    "messaging.recaps.deliverables|INSERT,SELECT",
    "messaging.recaps.id|SELECT",
    "messaging.recaps.proposed_by_account_id|INSERT,SELECT",
    "messaging.recaps.schedule|INSERT,SELECT",
    "messaging.recaps.seq|SELECT",
    "messaging.recaps.usage_rights|INSERT,SELECT",
    "messaging.recaps.validation|INSERT,SELECT",
    "messaging.recap_agreements.account_id|INSERT,SELECT",
    "messaging.recap_agreements.agreed_at|SELECT",
    "messaging.recap_agreements.participant_role|INSERT,SELECT",
    "messaging.recap_agreements.recap_id|INSERT,SELECT",
  ].map((grant) => `influx_intro_owner|column|${grant}`),
  // 0446 (L4I fix-1, L4IT-1): the purge of the uploads by E-4 storage_purge; the free texts emptied
  // without being read, never a stored upload (policies), never a document nor a download
  "influx_maintenance_definer|schema|messaging|USAGE",
  ...(
    [
      ["created_at", "SELECT"],
      ["id", "SELECT"],
      ["label_comment", "UPDATE"],
      ["last_purge_attempt_at", "SELECT,UPDATE"],
      ["object_key", "SELECT"],
      ["original_filename", "UPDATE"],
      ["purge_attempts", "SELECT,UPDATE"],
      ["purge_requested_at", "SELECT"],
      ["state", "SELECT,UPDATE"],
    ] as const
  ).map(
    ([column, privileges]) =>
      `influx_maintenance_definer|column|messaging.document_uploads.${column}|${privileges}`,
  ),
  // 0452 (L4K line 01, l4k/modele.md §2): the correction of a published campaign. The brand saves through
  // save_published_campaign (its lists and the editable columns, the served snapshot read); queue 7 opens
  // and decides a revision entry (kind, revised_fields, pending_revision_fields) and tells the candidates
  // (Q12) through matching; the worker and the erasure withdraw an open revision on closure
  "influx_admin|column|campaigns.campaign_review_entries.kind|SELECT",
  "influx_admin|column|campaigns.campaign_review_entries.revised_fields|SELECT",
  "influx_admin|column|campaigns.campaigns.pending_revision_fields|SELECT",
  "influx_advertiser|column|campaigns.campaign_review_entries.kind|SELECT",
  "influx_advertiser|column|campaigns.campaign_review_entries.revised_fields|SELECT",
  "influx_advertiser|column|campaigns.campaigns.pending_revision_fields|SELECT",
  "influx_advertiser|function|campaigns.save_published_campaign(uuid,jsonb)|EXECUTE",
  "influx_agent|column|campaigns.campaign_review_entries.kind|SELECT",
  "influx_agent|column|campaigns.campaign_review_entries.revised_fields|SELECT",
  "influx_agent|column|campaigns.campaigns.pending_revision_fields|SELECT",
  "influx_campaign_definer|column|campaigns.campaign_published_snapshots.campaign_id|SELECT",
  "influx_campaign_definer|column|campaigns.campaign_published_snapshots.id|SELECT",
  "influx_campaign_definer|column|campaigns.campaign_published_snapshots.payload|SELECT",
  "influx_campaign_definer|column|campaigns.campaign_review_entries.created_at|SELECT",
  "influx_campaign_definer|column|campaigns.campaign_review_entries.kind|INSERT,SELECT",
  "influx_campaign_definer|column|campaigns.campaign_review_entries.revised_fields|INSERT,SELECT",
  "influx_campaign_definer|column|campaigns.campaigns.audience_gender_code|SELECT,UPDATE",
  "influx_campaign_definer|column|campaigns.campaigns.content_due_on|SELECT,UPDATE",
  "influx_campaign_definer|column|campaigns.campaigns.current_snapshot_id|SELECT",
  "influx_campaign_definer|column|campaigns.campaigns.internal_reference|SELECT,UPDATE",
  "influx_campaign_definer|column|campaigns.campaigns.max_applications|SELECT,UPDATE",
  "influx_campaign_definer|column|campaigns.campaigns.pending_revision_fields|SELECT,UPDATE",
  "influx_campaign_definer|column|campaigns.campaigns.restrictions|SELECT,UPDATE",
  "influx_campaign_definer|column|campaigns.campaigns.total_budget_minor|SELECT,UPDATE",
  "influx_campaign_definer|column|campaigns.requested_items.code|SELECT",
  "influx_campaign_definer|column|campaigns.requested_items.is_active|SELECT",
  "influx_campaign_definer|column|reference.formats.code|SELECT",
  "influx_campaign_definer|column|reference.formats.network_code|SELECT",
  "influx_campaign_definer|function|campaigns.apply_campaign_field(uuid,text,jsonb)|EXECUTE",
  "influx_campaign_definer|function|campaigns.campaign_field_regime(text)|EXECUTE",
  "influx_campaign_definer|function|campaigns.campaign_field_value(uuid,text)|EXECUTE",
  "influx_campaign_definer|function|campaigns.check_immediate_change(uuid,text,jsonb)|EXECUTE",
  "influx_campaign_definer|function|campaigns.json_code_list(jsonb)|EXECUTE",
  "influx_campaign_definer|function|campaigns.save_published_campaign(uuid,jsonb)|EXECUTE",
  "influx_campaign_definer|table|campaigns.campaign_audience_age_bands|DELETE,INSERT,SELECT",
  "influx_campaign_definer|table|campaigns.campaign_audience_bands|DELETE,INSERT,SELECT",
  "influx_campaign_definer|table|campaigns.campaign_audience_countries|DELETE,INSERT,SELECT",
  "influx_campaign_definer|table|campaigns.campaign_audience_languages|DELETE,INSERT,SELECT",
  "influx_campaign_definer|table|campaigns.campaign_deliverables|DELETE,INSERT,SELECT",
  "influx_campaign_definer|table|campaigns.campaign_key_messages|DELETE,INSERT,SELECT",
  "influx_campaign_definer|table|campaigns.campaign_requested_items|DELETE,INSERT,SELECT",
  "influx_campaign_definer|table|campaigns.campaign_topics|DELETE,INSERT,SELECT",
  "influx_campaign_definer|table|campaigns.campaign_usage_territories|DELETE,INSERT,SELECT",
  "influx_campaign_feed_definer|column|campaigns.campaigns.creators_wanted|SELECT",
  "influx_campaign_feed_definer|function|campaigns.served_creator_view(jsonb,uuid)|EXECUTE",
  "influx_campaign_review_definer|column|backoffice.sla_policies.business_hours|SELECT",
  "influx_campaign_review_definer|column|backoffice.sla_policies.escalate_after_minutes|SELECT",
  "influx_campaign_review_definer|column|backoffice.sla_policies.is_active|SELECT",
  "influx_campaign_review_definer|column|backoffice.sla_policies.queue_code|SELECT",
  "influx_campaign_review_definer|column|backoffice.sla_policies.target_decision_minutes|SELECT",
  "influx_campaign_review_definer|column|campaigns.campaign_review_entries.created_at|SELECT",
  "influx_campaign_review_definer|column|campaigns.campaign_review_entries.kind|INSERT,SELECT",
  "influx_campaign_review_definer|column|campaigns.campaign_review_entries.revised_fields|INSERT,SELECT,UPDATE",
  "influx_campaign_review_definer|column|campaigns.campaigns.pending_revision_fields|SELECT,UPDATE",
  "influx_campaign_review_definer|function|backoffice.business_deadline(text,timestamp with time zone,integer)|EXECUTE",
  "influx_campaign_review_definer|function|campaigns.apply_campaign_field(uuid,text,jsonb)|EXECUTE",
  "influx_campaign_review_definer|function|campaigns.campaign_field_regime(text)|EXECUTE",
  "influx_campaign_review_definer|function|campaigns.check_immediate_change(uuid,text,jsonb)|EXECUTE",
  "influx_campaign_review_definer|function|matching.queue_campaign_revised_emails(uuid)|EXECUTE",
  "influx_campaign_review_definer|schema|matching|USAGE",
  "influx_intro_owner|function|matching.queue_campaign_revised_emails(uuid)|EXECUTE",
  "influx_maintenance_definer|column|campaigns.campaign_published_snapshots.id|SELECT",
  "influx_maintenance_definer|column|campaigns.campaign_published_snapshots.payload|SELECT",
  "influx_maintenance_definer|column|campaigns.campaign_review_entries.campaign_id|SELECT",
  "influx_maintenance_definer|column|campaigns.campaign_review_entries.claim_expires_at|UPDATE",
  "influx_maintenance_definer|column|campaigns.campaign_review_entries.claimed_at|UPDATE",
  "influx_maintenance_definer|column|campaigns.campaign_review_entries.claimed_by_account_id|UPDATE",
  "influx_maintenance_definer|column|campaigns.campaign_review_entries.closed_at|UPDATE",
  "influx_maintenance_definer|column|campaigns.campaign_review_entries.id|SELECT",
  "influx_maintenance_definer|column|campaigns.campaign_review_entries.kind|SELECT",
  "influx_maintenance_definer|column|campaigns.campaign_review_entries.state|SELECT,UPDATE",
  "influx_maintenance_definer|column|campaigns.campaigns.current_snapshot_id|SELECT",
  "influx_privacy_definer|column|campaigns.campaign_review_entries.kind|SELECT",
  // 0453 (L4K line 06, l4k/modele.md §5; 10 RG54): the birth of a contact request keeps the search it
  // came from; influx_intro_owner reads the caller's own searches and their impressions (policies bound
  // to the session's account) and writes the link once; no member nor internal role reads it
  "influx_intro_owner|column|matching.introductions.source_search_query_id|INSERT",
  ...[
    "account_id",
    "actor_role",
    "created_at",
    "id",
    "outcome",
    "view_mode",
  ].map(
    (column) =>
      `influx_intro_owner|column|search.search_queries.${column}|SELECT`,
  ),
  ...["creator_account_id", "search_query_id"].map(
    (column) =>
      `influx_intro_owner|column|search.search_impressions.${column}|SELECT`,
  ),
  // 0454 (L4K fix-1, l4k/modele.md §3; 09 Q12; 17 C8): the day of the last e-mail campaign_revised of the
  // creator's own applications; the door is the creator's alone, no member right on the journal (its
  // owner reads it under a policy bound to the session's account and to the kind)
  ...["influx_creator", "influx_intro_owner"].map(
    (role) =>
      `${role}|function|matching.read_own_campaign_revised_on()|EXECUTE`,
  ),
  // 0466 (SAI-03, sai/modele.md §1, §3): the social backoffice doors, owned by influx_social_definer
  // and executed by agent and admin (read_social_health: admin) or the worker; the social event
  // alerts opener, owned by influx_maintenance_definer and executed by the worker (EC-SAI-03-9); the
  // creator account of an instance (EC-SAI-03-10). ZERO right for influx_advertiser, influx_creator.
  ...[
    "social.read_account_social(uuid)",
    "social.read_accounts_scores(uuid[])",
    "social.request_agent_sync(uuid)",
    "social.review_anomaly_signal(bigint,text)",
  ].flatMap((door) => [
    `influx_admin|function|${door}|EXECUTE`,
    `influx_agent|function|${door}|EXECUTE`,
    `influx_social_definer|function|${door}|EXECUTE`,
  ]),
  "influx_admin|function|social.read_social_health()|EXECUTE",
  "influx_social_definer|function|social.read_social_health()|EXECUTE",
  "influx_social_definer|function|social.provider_health_measures()|EXECUTE",
  "influx_social_definer|function|social.require_internal_caller(boolean)|EXECUTE",
  "influx_social_definer|function|social.technical_alert_measures()|EXECUTE",
  "influx_worker|function|social.technical_alert_measures()|EXECUTE",
  "influx_social_definer|function|influx.current_aal()|EXECUTE",
  "influx_social_definer|function|influx.has_aal2()|EXECUTE",
  "influx_social_definer|schema|backoffice|USAGE",
  "influx_social_definer|column|identity.accounts.owner_agent_id|SELECT",
  ...["code", "is_active", "threshold_value"].map(
    (column) =>
      `influx_social_definer|column|backoffice.alert_definitions.${column}|SELECT`,
  ),
  ...["acknowledged_at", "acknowledged_by_account_id", "closed_at"].map(
    (column) =>
      `influx_social_definer|column|backoffice.alert_instances.${column}|SELECT,UPDATE`,
  ),
  "influx_social_definer|column|backoffice.alert_instances.closure_reason_code|UPDATE",
  ...["alert_code", "id", "subject_id", "subject_type"].map(
    (column) =>
      `influx_social_definer|column|backoffice.alert_instances.${column}|SELECT`,
  ),
  ...["reviewed_at", "reviewed_by_account_id", "status"].map(
    (column) =>
      `influx_social_definer|column|social.anomaly_signals.${column}|UPDATE`,
  ),
  // SAI fix-3 (SAIS-1): the rate of an agent's resync, its two settings and the caller's own
  // social.agent_sync_requested lines (three columns; the policies bind the keys, the caller and the code)
  "influx_social_definer|column|backoffice.operational_settings.key|SELECT",
  "influx_social_definer|column|backoffice.operational_settings.value|SELECT",
  ...["actor_account_id", "event_type", "occurred_at"].map(
    (column) =>
      `influx_social_definer|column|audit.audit_events.${column}|SELECT`,
  ),
  "influx_maintenance_definer|schema|social|USAGE",
  "influx_maintenance_definer|function|backoffice.open_social_event_alerts()|EXECUTE",
  "influx_maintenance_definer|column|backoffice.alert_instances.closed_at|SELECT",
  "influx_maintenance_definer|column|backoffice.alert_instances.id|SELECT",
  "influx_maintenance_definer|column|backoffice.alert_instances.creator_account_id|INSERT",
  ...["account_id", "id", "last_detected_at", "requires_review", "status"].map(
    (column) =>
      `influx_maintenance_definer|column|social.anomaly_signals.${column}|SELECT`,
  ),
  ...["account_id", "id"].map(
    (column) =>
      `influx_maintenance_definer|column|social.connections.${column}|SELECT`,
  ),
  "influx_intro_owner|column|backoffice.alert_instances.creator_account_id|SELECT",
  "influx_worker|schema|backoffice|USAGE",
  "influx_worker|function|backoffice.open_social_event_alerts()|EXECUTE",
];

/**
 * T4.2, T4.3: the closed list of 03 P7 (twelve roles at J2, fourteen from J4, fifteen from J6 with
 * influx_leads_definer, 0111, sixteen from J7 with influx_maintenance_definer, 0117, nineteen from
 * J8 with influx_privacy, influx_privacy_login and influx_privacy_definer, 0136, twenty from L2C with
 * influx_moderation_definer, 0210, twenty-one from L2E with influx_creator_verification_definer,
 * 0222, twenty-two with influx_verification_definer, 0224, twenty-three from L2G with
 * influx_creator_profile_definer, 0242, twenty-four from L3B with influx_campaign_definer, 0305,
 * twenty-five from L3C with influx_campaign_review_definer, 0307, twenty-six from L3D with
 * influx_campaign_feed_definer, 0314, twenty-seven from L3E with influx_search_admin_definer, 0316,
 * twenty-eight with influx_creator_search_definer, 0319, twenty-nine from L3G with
 * influx_agent_search_definer, 0328, thirty from L4A with influx_intro_owner, 0401),
 * memberships.
 */
export const EXPECTED_ROLES: Readonly<
  Record<string, { login: boolean; memberOf: readonly string[] }>
> = {
  influx_app: {
    login: true,
    memberOf: [
      "influx_admin",
      "influx_advertiser",
      "influx_agent",
      "influx_creator",
    ],
  },
  influx_auth_login: { login: true, memberOf: ["influx_auth"] },
  influx_worker_login: { login: true, memberOf: ["influx_worker"] },
  influx_ops_login: { login: true, memberOf: ["influx_ops"] },
  // 0136 (03 P7 E-5): influx_privacy ONLY, never influx_worker (and never the reverse)
  influx_privacy_login: { login: true, memberOf: ["influx_privacy"] },
  influx_advertiser: { login: false, memberOf: [] },
  influx_creator: { login: false, memberOf: [] },
  influx_agent: { login: false, memberOf: [] },
  influx_admin: { login: false, memberOf: [] },
  influx_auth: { login: false, memberOf: [] },
  influx_worker: { login: false, memberOf: [] },
  influx_ops: { login: false, memberOf: [] },
  influx_privacy: { login: false, memberOf: [] },
  influx_audit_writer: { login: false, memberOf: [] },
  influx_session_resolver: { login: false, memberOf: [] },
  influx_identity_definer: { login: false, memberOf: [] },
  influx_leads_definer: { login: false, memberOf: [] },
  influx_maintenance_definer: { login: false, memberOf: [] },
  influx_privacy_definer: { login: false, memberOf: [] },
  // 0210 (L2C, file.md A5): the owner of the decisions of queue 1
  influx_moderation_definer: { login: false, memberOf: [] },
  // 0222 (L2E, modele §1 point 3): the owner of the creator doors of the verification
  influx_creator_verification_definer: { login: false, memberOf: [] },
  // 0224 (L2E, modele §1 point 3): the owner of the claims and decisions of queue 4
  influx_verification_definer: { login: false, memberOf: [] },
  // 0242 (L2G, l2g/modele -4): the owner of the creator doors of the portfolio and of the profile
  influx_creator_profile_definer: { login: false, memberOf: [] },
  // 0305 (L3B, l3b/modele §5): the owner of the submission door of a campaign
  influx_campaign_definer: { login: false, memberOf: [] },
  // 0307 (L3C, l3c/modele §4): the owner of queue 7 and, from 0308, of the decisions
  influx_campaign_review_definer: { login: false, memberOf: [] },
  // 0314 (L3D, l3d/modele §1): the owner of the creator's doors on the open campaigns
  influx_campaign_feed_definer: { login: false, memberOf: [] },
  // 0316 (L3E, l3e/modele §9): the owner of the two writers of the search settings
  influx_search_admin_definer: { login: false, memberOf: [] },
  // 0319 (L3E, l3e/modele §1): the owner of the brand door of the creator search
  influx_creator_search_definer: { login: false, memberOf: [] },
  // 0328 (L3G, l3g/modele §1): the owner of the agents' identified door of the creator search
  influx_agent_search_definer: { login: false, memberOf: [] },
  // 0401 (L4A, l4a/modele.md §12 avis 8): the owner of the cycle of an introduction
  influx_intro_owner: { login: false, memberOf: [] },
  // 0413 (SAA-01, DG-5): owner of the OAuth token vault and social doors
  influx_social_definer: { login: false, memberOf: [] },
  // 0435 (L4G, l4g/modele.md §1): the owner of the logged read of a conversation by an agent
  influx_read_definer: { login: false, memberOf: [] },
  // 0438 (L4G, l4g/modele.md §6, EC-L4G-04-1): the owner of the X3 cross-check, member of
  // pg_monitor (INHERIT TRUE, SET FALSE, the named exception of T4.3) and, through it, of the three
  // statistics roles it holds
  influx_stats_definer: {
    login: false,
    memberOf: [
      "pg_monitor",
      "pg_read_all_settings",
      "pg_read_all_stats",
      "pg_stat_scan_tables",
    ],
  },
  // 0457 (SAD-03, sad/modele.md §3, EC-SAD-01-2): the owner of the shareable audience of a line and of
  // the official figures, reads by policy only, executes no definer function of another owner
  influx_audience_definer: { login: false, memberOf: [] },
};

/** Owners of SECURITY DEFINER functions: no login, NO member (only C-9 tolerance). */
export const FUNCTION_OWNER_ROLES = [
  "influx_audit_writer",
  "influx_session_resolver",
  "influx_identity_definer",
  "influx_leads_definer",
  "influx_maintenance_definer",
  "influx_privacy_definer",
  "influx_moderation_definer",
  "influx_creator_verification_definer",
  "influx_verification_definer",
  "influx_creator_profile_definer",
  "influx_campaign_definer",
  "influx_campaign_review_definer",
  "influx_campaign_feed_definer",
  "influx_search_admin_definer",
  "influx_creator_search_definer",
  "influx_agent_search_definer",
  "influx_intro_owner",
  "influx_social_definer",
  "influx_read_definer",
  "influx_stats_definer",
  "influx_audience_definer",
] as const;

/** Execution roles (T4.4: own nothing). */
export const EXECUTION_ROLES = [
  "influx_app",
  "influx_auth_login",
  "influx_worker_login",
  "influx_ops_login",
  "influx_privacy_login",
  "influx_advertiser",
  "influx_creator",
  "influx_agent",
  "influx_admin",
  "influx_auth",
  "influx_worker",
  "influx_ops",
  "influx_privacy",
] as const;

/** T4.4: every SECURITY DEFINER function of our schemas, with its owner. */
export const SECURITY_DEFINER_FUNCTIONS: Readonly<Record<string, string>> = {
  "audit.append(text,text,uuid,jsonb)": "influx_audit_writer",
  "identity.resolve_session(bytea)": "influx_session_resolver",
  // 0130 (J8): the 0004 signature dropped, 2V and R enforced in the function
  "identity.grant_role(uuid,uuid,uuid,identity.account_role,text)":
    "influx_identity_definer",
  // 0011 (EC-36, EC-44)
  "audit.append_elevated(text,uuid)": "influx_audit_writer",
  "audit.append_auth_event(text,uuid)": "influx_audit_writer",
  // 0012 (EC-29)
  "identity.touch_session(uuid)": "influx_identity_definer",
  "identity.revoke_own_session(uuid,identity.session_revocation_reason)":
    "influx_identity_definer",
  // 0013 (EC-17, EC-39, G-1)
  "identity.enrollment_token_is_valid(uuid,bytea)": "influx_identity_definer",
  "identity.pin_mfa_factor(uuid,uuid,bytea,bytea[])": "influx_identity_definer",
  "identity.consume_recovery_code(uuid,bytea)": "influx_identity_definer",
  "identity.accept_totp_code(uuid,bytea)": "influx_identity_definer",
  // 0014 (EC-3, EC-47)
  "identity.reserve_auth_attempt(identity.throttle_scope,bytea,identity.throttle_window,integer)":
    "influx_identity_definer",
  "identity.record_auth_failure(identity.throttle_scope,bytea,identity.throttle_window)":
    "influx_identity_definer",
  "identity.auth_failure_count(identity.throttle_scope,bytea,identity.throttle_window)":
    "influx_identity_definer",
  // 0104, 0106 (J5: 04 §5.1, EC-30)
  "identity.set_declared_status(uuid,identity.declared_status,text,text)":
    "influx_identity_definer",
  // 0132 (J8 commit 3): R enforced in the function, the 0104 signature dropped
  "identity.correct_email(uuid,uuid,text,text,text)": "influx_identity_definer",
  "identity.provision_account(uuid,text,identity.account_role,text,text,identity.declared_status,boolean,text,uuid,boolean,text,text,text,text,text,text,text,identity.heard_from)":
    "influx_identity_definer",
  // 0108 (J5, EC-62)
  "identity.terms_in_force(identity.document_kind,text)":
    "influx_identity_definer",
  // 0111 (J6, E-3 leads.drain_outbox)
  "leads.claim_outbox_batch(text,integer)": "influx_leads_definer",
  "leads.begin_outbox_attempt(bigint,text)": "influx_leads_definer",
  "leads.complete_outbox_attempt(bigint,text,leads.outbox_status,boolean,text,text,text,integer,text,text,text,integer)":
    "influx_leads_definer",
  "leads.read_apollo_subject(bigint,text)": "influx_leads_definer",
  "leads.read_brevo_subject(bigint,text)": "influx_leads_definer",
  "leads.recover_stale_outbox_lines(integer)": "influx_leads_definer",
  // 0139 (D68), 0140 (D69): the Brevo list ids of the worker's environment
  "leads.apply_brevo_ids_from_environment(jsonb)": "influx_leads_definer",
  // 0116 (J7 decision 2: E-1 receive, E-3 processing, transactional hard bounce).
  // leads.insert_brevo_inbound_event() is SECURITY INVOKER (helper of the two record functions).
  "leads.record_brevo_event(text,timestamp with time zone,text,text,bigint,bigint,text)":
    "influx_leads_definer",
  "leads.record_brevo_reconciliation_event(text,timestamp with time zone,text,text,uuid,bigint,bigint,text)":
    "influx_leads_definer",
  "leads.process_brevo_inbound_event()": "influx_leads_definer",
  "identity.record_transactional_hard_bounce(uuid,text,text,timestamp with time zone,text)":
    "influx_identity_definer",
  // 0117 (J7 decision 3: E-4 maintenance.run_periodic)
  "ops.claim_periodic_run(ops.periodic_task,text)":
    "influx_maintenance_definer",
  "ops.finish_periodic_run(uuid,smallint,ops.periodic_run_outcome,jsonb)":
    "influx_maintenance_definer",
  "ops.filter_auth_orphans(uuid,smallint,uuid[])": "influx_maintenance_definer",
  // 0125
  "ops.gotrue_realignment_candidates(uuid,smallint,uuid)":
    "influx_maintenance_definer",
  "ops.record_retention_purge(uuid,smallint,text,integer)":
    "influx_maintenance_definer",
  "ops.purge_brevo_inbound_events(uuid,smallint,integer)":
    "influx_maintenance_definer",
  // 0118 (J7 decisions 4 and 5). identity.consume_member_reauthentication() is SECURITY INVOKER
  // (called by the identity functions only).
  "identity.mark_member_reauthenticated(uuid,identity.reauth_purpose)":
    "influx_identity_definer",
  "identity.request_email_change(uuid,uuid,text,bytea,bytea)":
    "influx_identity_definer",
  "identity.confirm_email_change(uuid,identity.email_change_side,bytea)":
    "influx_identity_definer",
  "identity.complete_email_change(uuid,uuid)": "influx_identity_definer",
  "identity.cancel_email_change(uuid)": "influx_identity_definer",
  // 0123 (J7 commit 7)
  "identity.refuse_email_change_address(uuid)": "influx_identity_definer",
  // 0124
  "identity.close_unsent_email_change(uuid)": "influx_identity_definer",
  // 0119 (J7, EC-10)
  "identity.set_marketing_consent(identity.consent_purpose,boolean,jsonb)":
    "influx_identity_definer",
  // 0122 (J7 commit 6)
  "identity.update_own_account(text,text,identity.declared_status,text)":
    "influx_identity_definer",
  // 0120 (J7 decision 6)
  "backoffice.submit_data_subject_request(uuid,backoffice.data_request_type)":
    "influx_identity_definer",
  "backoffice.record_code_delivery_report(text,text,text,text)":
    "influx_identity_definer",
  // 0126 (J7 commit 8)
  "identity.signal_new_browser(uuid)": "influx_identity_definer",
  // 0130 (J8 commit 2: the dual control, 03 PD1 to PD7). The four helpers
  // identity.require_active_admin(), identity.assert_fresh_second_factor(),
  // backoffice.has_peer_admin() and backoffice.consume_dual_control() are SECURITY INVOKER.
  "backoffice.request_dual_control(text,jsonb,text,text)":
    "influx_identity_definer",
  "backoffice.confirm_dual_control(uuid,uuid,text)": "influx_identity_definer",
  "backoffice.cancel_dual_control(uuid)": "influx_identity_definer",
  // 0131 (J8 commit 3: the two invitations, EC-J8-2). The helper
  // backoffice.canonical_dual_control_payload() is SECURITY INVOKER.
  "identity.create_internal_invitation(uuid,text,identity.account_role,bytea,text)":
    "influx_identity_definer",
  "identity.approve_admin_invitation(uuid,uuid,uuid,text)":
    "influx_identity_definer",
  "identity.revoke_internal_invitation(uuid,text)": "influx_identity_definer",
  "identity.internal_invitation_is_valid(bytea,text)":
    "influx_identity_definer",
  "identity.accept_internal_invitation(bytea,uuid,text,text,text,text)":
    "influx_identity_definer",
  "backoffice.create_member_invitation(text,identity.account_role,text,bytea)":
    "influx_identity_definer",
  "backoffice.revoke_member_invitation(uuid,text)": "influx_identity_definer",
  "backoffice.redeem_member_invitation(uuid,bytea)": "influx_identity_definer",
  // 0132 (J8 commit 3: corrections RG108, member role change, replay, history read EC-31)
  "identity.correct_member_account(uuid,text,identity.declared_status,text,text,text)":
    "influx_identity_definer",
  "identity.change_member_role(uuid,uuid,uuid,identity.account_role,text,text)":
    "influx_identity_definer",
  "backoffice.read_subject_history(text,uuid,integer,bigint)":
    "influx_identity_definer",
  "leads.replay_outbox_lines(bigint[],text)": "influx_leads_definer",
  // 0133 (J8 commit 5: partial search of member accounts, RG98)
  "backoffice.reserve_account_search(integer)": "influx_identity_definer",
  // 0134 (J8 commit 6: Apollo keys, suppression lift, refused attempts, last reconciliation)
  "backoffice.change_apollo_setting(uuid,uuid,text,jsonb,text)":
    "influx_identity_definer",
  "backoffice.read_apollo_settings()": "influx_identity_definer",
  "backoffice.lift_brevo_suppression(uuid,uuid,text,text)":
    "influx_identity_definer",
  "backoffice.record_refused_action(text)": "influx_identity_definer",
  "backoffice.last_brevo_reconciliation()": "influx_maintenance_definer",
  "backoffice.ops_error_group(uuid)": "influx_maintenance_definer",
  "backoffice.ops_error_groups(text,text,integer)":
    "influx_maintenance_definer",
  "backoffice.ops_health_status()": "influx_maintenance_definer",
  "backoffice.ops_processes()": "influx_maintenance_definer",
  "backoffice.ops_traffic(text)": "influx_maintenance_definer",
  // 0137 (J8 commit 8, E-5 minimal). The helpers privacy.iso_utc(), privacy.export_categories(),
  // privacy.account_addresses() and privacy.export_document() are SECURITY INVOKER.
  "privacy.pending_work(integer)": "influx_privacy_definer",
  "privacy.execute_request(uuid,jsonb)": "influx_privacy_definer",
  "privacy.record_auth_user_deleted(uuid)": "influx_privacy_definer",
  "privacy.complete_request(uuid)": "influx_privacy_definer",
  "leads.read_brevo_erasure_subject(bigint,text)": "influx_privacy_definer",
  "ops.purge_data_exports(uuid,smallint,integer)": "influx_maintenance_definer",
  "backoffice.approve_data_request_execution(uuid,uuid,uuid,backoffice.data_request_type,text)":
    "influx_identity_definer",
  "privacy.read_own_export()": "influx_identity_definer",
  "privacy.download_own_export(uuid,uuid)": "influx_identity_definer",
  // 0138 (J8 commit 9: the reads of the backoffice screens, B-7, J3S-6)
  "identity.backoffice_session_state(uuid)": "influx_identity_definer",
  "identity.signal_new_backoffice_browser(uuid)": "influx_identity_definer",
  "backoffice.new_browser_sign_ins(integer)": "influx_identity_definer",
  // 0142 (J9 commit 1, J8S-4). influx.current_session_id() and the rewritten
  // identity.assert_fresh_second_factor() are SECURITY INVOKER.
  "backoffice.admin_role_grants(integer)": "influx_identity_definer",
  // 0144 (J9 commit 3, C5.c). The restated identity.consume_member_reauthentication() stays
  // SECURITY INVOKER; ops.filter_auth_orphans() keeps its 0117 line.
  "identity.email_change_holder_is_orphan(uuid,uuid)":
    "influx_identity_definer",
  // 0145 (J9 D67-a, 05 RG163): the journal trigger of leads.sync_settings, the only writer of
  // settings.changed for it; leads.guard_sync_setting_write() is SECURITY INVOKER (migration role).
  "leads.journal_sync_setting_change()": "influx_leads_definer",
  // 0147 (J9 commit 8, D60). ops.iso_utc() and ops.threshold_int() are SECURITY INVOKER helpers
  // of the same owner; ops.guard_worker_heartbeat_update() is a trigger of the migration role.
  "ops.record_worker_heartbeat(text,text,text,timestamp with time zone,boolean)":
    "influx_maintenance_definer",
  "ops.record_probe_results(text,jsonb)": "influx_maintenance_definer",
  "ops.record_database_sample()": "influx_maintenance_definer",
  "ops.begin_alert_round(text)": "influx_maintenance_definer",
  "ops.save_alert_states(text,jsonb)": "influx_maintenance_definer",
  "ops.worker_liveness()": "influx_maintenance_definer",
  "ops.technical_alert_snapshot(timestamp with time zone)":
    "influx_maintenance_definer",
  "ops.admin_alert_recipients()": "influx_maintenance_definer",
  "ops.run_ops_retention(uuid,smallint)": "influx_maintenance_definer",
  "identity.record_code_failure(bytea)": "influx_identity_definer",
  // 0150 (D72): the member authorisation of an erasure; the read of the address of its e-mail
  "identity.submit_member_erasure()": "influx_identity_definer",
  "privacy.read_erasure_notification_subject(uuid)": "influx_privacy_definer",
  // 0203 (L2B commit 06): the brand's submission (EC-L2B-06-1); the helper
  // profiles.advertiser_missing_required_fields() is SECURITY INVOKER, same owner.
  "profiles.submit_own_advertiser_profile()": "influx_identity_definer",
  // 0204 (L2B commit 08): the five doors of the brand logo (stockage.md §3)
  "profiles.begin_brand_logo_upload(integer)": "influx_identity_definer",
  "profiles.discard_brand_logo_upload(uuid)": "influx_identity_definer",
  "profiles.fail_brand_logo_upload(uuid)": "influx_identity_definer",
  "profiles.activate_brand_logo(uuid,integer,integer,integer)":
    "influx_identity_definer",
  "profiles.remove_own_brand_logo()": "influx_identity_definer",
  // 0209 (L2C commit 06, file.md A4): the member door of RG9, the lead.updated of an immediate
  // change, and what the guard asks; the guard itself is SECURITY INVOKER.
  "profiles.moderated_field_is_active(text)": "influx_identity_definer",
  "profiles.submit_own_advertiser_revision(text,jsonb)":
    "influx_identity_definer",
  "profiles.record_own_advertiser_profile_change()": "influx_identity_definer",
  // 0205 (L2B commit 09): the task storage_purge (stockage.md §7); ops.claim_periodic_run() keeps
  // its 0117 line.
  "ops.claim_storage_purges(uuid,smallint,integer)":
    "influx_maintenance_definer",
  "ops.complete_storage_purges(uuid,smallint,uuid[])":
    "influx_maintenance_definer",
  "ops.purge_storage_usage(uuid,smallint)": "influx_maintenance_definer",
  // 0210 (L2C commit 07, file.md A5): the six decisions of queue 1.
  // profiles.require_review_agent() is SECURITY INVOKER, same owner.
  "profiles.open_advertiser_review_entry(uuid)": "influx_moderation_definer",
  "profiles.release_advertiser_review_entry(uuid)": "influx_moderation_definer",
  "profiles.extend_advertiser_review_claim(uuid)": "influx_moderation_definer",
  "profiles.force_release_advertiser_review_claim(uuid,text)":
    "influx_moderation_definer",
  "profiles.publish_advertiser_review_entry(uuid,text,text)":
    "influx_moderation_definer",
  "profiles.reject_advertiser_review_entry(uuid,text,text,text,text)":
    "influx_moderation_definer",
  // 0211 (L2C commit 09a): the worker's read of the brand decision e-mail.
  "leads.read_brevo_profile_decision(bigint,text)": "influx_leads_definer",
  // 0212 (L2C commit 10): the worker's read of the brand attributes of a contact.
  "leads.read_brand_profile_attributes(bigint,text)": "influx_leads_definer",
  // 0213 (L2C commit 18a): the journaled read of a brand logo by an internal reader of queue 1.
  "profiles.read_advertiser_review_logo(uuid,uuid)":
    "influx_moderation_definer",
  // 0218 (L2D commit 05): the derivations of the creator storefront and the door « Confirmer mes
  // chiffres »; the bound functions and the two guards are SECURITY INVOKER.
  "profiles.refresh_creator_public_network(uuid)": "influx_identity_definer",
  "profiles.refresh_creator_public_audience(uuid)": "influx_identity_definer",
  "profiles.derive_creator_public_network()": "influx_identity_definer",
  "profiles.derive_creator_public_audience()": "influx_identity_definer",
  "profiles.record_creator_metrics_history()": "influx_identity_definer",
  "profiles.copy_creator_residence_country()": "influx_identity_definer",
  "profiles.confirm_own_creator_figures(uuid,bigint,integer,bigint)":
    "influx_identity_definer",
  // 0222 (L2E commit 06): the creator doors and the trigger of a deleted line; the generator
  // verification.new_ownership_code() and the four helpers (open_request_of, issue_ownership_code,
  // submit_request_of, cancel_request_of) are SECURITY INVOKER, same owner. The brand doors.
  "verification.open_own_request(uuid,verification.badge_level)":
    "influx_creator_verification_definer",
  "verification.renew_own_code(uuid)": "influx_creator_verification_definer",
  "verification.submit_own_request(uuid)":
    "influx_creator_verification_definer",
  "verification.cancel_own_request(uuid)":
    "influx_creator_verification_definer",
  "verification.cancel_open_requests_of_line()":
    "influx_creator_verification_definer",
  "profiles.open_own_brand_verification()": "influx_identity_definer",
  "profiles.save_own_brand_internal_details(text,text,text)":
    "influx_identity_definer",
  "profiles.renew_own_brand_verification_code()": "influx_identity_definer",
  "profiles.submit_own_brand_verification()": "influx_identity_definer",
  "profiles.cancel_own_brand_verification()": "influx_identity_definer",
  "profiles.read_own_brand_verification()": "influx_identity_definer",
  // 0237 (L2F commit 13): the grace days a member reads (creator and advertiser).
  "profiles.read_badge_grace_days()": "influx_identity_definer",
  // 0240 (L2F fix-1): the reminder days a member reads (creator and advertiser).
  "profiles.read_badge_reminder_days()": "influx_identity_definer",
  // 0223 (L2E commit 07): the five deposit doors; the trigger that follows a request and the expiry
  // of the codes (E-4); ops.claim_storage_purges() and complete_storage_purges() keep their 0205
  // lines (recreated, same signatures).
  "verification.begin_evidence_upload(uuid,integer)":
    "influx_creator_verification_definer",
  "verification.discard_evidence_upload(uuid)":
    "influx_creator_verification_definer",
  "verification.fail_evidence_upload(uuid)":
    "influx_creator_verification_definer",
  "verification.activate_evidence(uuid,integer,integer,integer,bytea)":
    "influx_creator_verification_definer",
  "verification.remove_own_evidence(uuid)":
    "influx_creator_verification_definer",
  "verification.follow_request_evidence()": "influx_maintenance_definer",
  "ops.expire_verification_requests(uuid,smallint)":
    "influx_maintenance_definer",
  // 0224 (L2E commit 08): the claims, the dossier, the comparison, the decisions, the journalled
  // read of an evidence and the registry sources; the seven helpers (require_agent,
  // lock_held_request, request_review_token, check_internal_comment, check_observed_figures,
  // check_observed_period, queue_decision) are SECURITY INVOKER, same owner.
  "verification.open_request(uuid)": "influx_verification_definer",
  "verification.release_request(uuid)": "influx_verification_definer",
  "verification.extend_request_claim(uuid)": "influx_verification_definer",
  "verification.force_release_request_claim(uuid,text)":
    "influx_verification_definer",
  "verification.read_request_dossier(uuid)": "influx_verification_definer",
  "verification.compare_request_figures(uuid,text,bigint,integer,bigint,integer)":
    "influx_verification_definer",
  "verification.read_evidence(uuid)": "influx_verification_definer",
  "verification.reexamine_request(uuid,text,text)":
    "influx_verification_definer",
  "verification.grant_account_verified(uuid,text,text,text,text,text)":
    "influx_verification_definer",
  "verification.grant_audience_verified(uuid,text,bigint,integer,bigint,integer,date,date,text,text)":
    "influx_verification_definer",
  "verification.grant_brand_verified(uuid,text,text,text,text,uuid,text)":
    "influx_verification_definer",
  "verification.reject_request(uuid,text,text,text,text)":
    "influx_verification_definer",
  "verification.set_registry_source(uuid,text,text,date,boolean)":
    "influx_verification_definer",
  // 0229 (L2F commit 03, L2E-US): an administrator adds a source of a country or of a State.
  "verification.add_registry_source(text,text,text,text,date,boolean)":
    "influx_verification_definer",
  // 0227 (L2E commit 16): the worker's reads of the verification e-mails and of the badge level.
  "leads.read_brevo_verification_email(bigint,text)": "influx_leads_definer",
  "leads.read_verified_badge(bigint,text)": "influx_leads_definer",
  // 0236 (L2F commit 12): the worker's read of the e-mails of the life of the badge.
  "leads.read_brevo_badge_email(bigint,text)": "influx_leads_definer",
  // 0230 (L2F commit 05): the daily task badge_lifecycle (cycle, then retention); the helper
  // ops.queue_badge_change() is SECURITY INVOKER, same owner.
  "ops.run_badge_lifecycle(uuid,smallint)": "influx_maintenance_definer",
  "ops.purge_verification_findings(uuid,smallint)":
    "influx_maintenance_definer",
  // 0231 (L2F commit 06): the withdrawal under 2V; the three wrappers of the 2V are the identity
  // owner's (no right of influx_verification_definer on dual_control_requests); the helper
  // verification.check_revocation_reason() is SECURITY INVOKER, same owner as the functions.
  "backoffice.open_dual_control_for(text,jsonb,text)":
    "influx_identity_definer",
  "backoffice.consume_dual_control_for(uuid,uuid,text,jsonb,text)":
    "influx_identity_definer",
  "backoffice.dual_control_status_for(uuid)": "influx_identity_definer",
  "verification.request_badge_revocation(uuid,text,text)":
    "influx_verification_definer",
  "verification.read_badge_revocation(uuid)": "influx_verification_definer",
  "verification.revoke_badge(uuid,uuid,uuid,text)":
    "influx_verification_definer",
  "verification.read_account_badges(uuid)": "influx_verification_definer",
  // 0232 (L2F commit 07): queue 5, the contests. The creator door is the creator owner's; the
  // agent functions and the trigger withdraw_superseded_disputes() are the verification owner's;
  // the helpers (lock_held_dispute, dispute_review_token, gate_dispute_decision, close_dispute,
  // dispute_other_reviewer_exists) are SECURITY INVOKER, same owner.
  "verification.submit_own_dispute(uuid,uuid,text,text)":
    "influx_creator_verification_definer",
  // 0238 (L2F commit 14): the creator's read of the decisions he may still contest.
  "verification.read_own_contestable_decisions()":
    "influx_creator_verification_definer",
  "verification.open_dispute(uuid)": "influx_verification_definer",
  "verification.release_dispute(uuid)": "influx_verification_definer",
  "verification.extend_dispute_claim(uuid)": "influx_verification_definer",
  "verification.force_release_dispute_claim(uuid,text)":
    "influx_verification_definer",
  "verification.read_dispute_dossier(uuid)": "influx_verification_definer",
  "verification.read_dispute_evidence(uuid,uuid)":
    "influx_verification_definer",
  "verification.uphold_dispute(uuid,text,text,text,text)":
    "influx_verification_definer",
  "verification.overturn_refusal_account(uuid,text,text,text,text,text)":
    "influx_verification_definer",
  "verification.overturn_refusal_audience(uuid,text,bigint,integer,bigint,integer,date,date,text,text)":
    "influx_verification_definer",
  "verification.overturn_revocation(uuid,text,text,text)":
    "influx_verification_definer",
  "verification.withdraw_superseded_disputes()": "influx_verification_definer",
  // 0233 (L2F commit 08): queue 6, the identifier changes. The triggers of the line are the creator
  // owner's; the agent functions and the triggers of the badges are the verification owner's; the
  // helpers (lock_held_identifier_change, identifier_change_review_token,
  // gate_identifier_change_decision) are SECURITY INVOKER, same owner.
  "verification.track_identifier_change()":
    "influx_creator_verification_definer",
  "verification.withdraw_entries_of_line()":
    "influx_creator_verification_definer",
  "verification.withdraw_identifier_reviews()": "influx_verification_definer",
  "verification.guard_audience_identifier()": "influx_verification_definer",
  "verification.restore_reconfirmed_audience()": "influx_verification_definer",
  "verification.open_identifier_change(uuid)": "influx_verification_definer",
  "verification.release_identifier_change(uuid)": "influx_verification_definer",
  "verification.extend_identifier_change_claim(uuid)":
    "influx_verification_definer",
  "verification.force_release_identifier_change_claim(uuid,text)":
    "influx_verification_definer",
  "verification.read_identifier_change_dossier(uuid)":
    "influx_verification_definer",
  "verification.confirm_identifier_change(uuid,text,text,text)":
    "influx_verification_definer",
  "verification.require_identifier_proof(uuid,text,text)":
    "influx_verification_definer",
  // 0234 (L2F commit 09, D83 A + A-bis): the opening by an agent and the A-bis grant are the
  // verification owner's; the domain of the login address is the identity owner's (EXECUTE for the
  // verification owner only); login_address_ineligibility is SECURITY INVOKER.
  "identity.login_domain_of(uuid)": "influx_identity_definer",
  "verification.open_request_for_member(uuid,uuid,verification.badge_level,text,text,text,text,text)":
    "influx_verification_definer",
  "verification.grant_brand_verified_by_login(uuid,text,uuid,text)":
    "influx_verification_definer",
  // 0239 (L2F commit 20): the read of what the opening offers on an account.
  "verification.read_account_openings(uuid)": "influx_verification_definer",
  // 0242 (L2G commit 02): the six deposit doors of the portfolio and the trigger of a former
  // creator; profiles.deposited_portfolio_count() and the two triggers of the visual
  // (rereview_changed_portfolio_item, prepare_portfolio_item_entry) are SECURITY INVOKER.
  // ops.claim_storage_purges() and complete_storage_purges() keep their 0205 lines (recreated).
  "profiles.begin_portfolio_upload(integer,uuid)":
    "influx_creator_profile_definer",
  "profiles.discard_portfolio_upload(uuid)": "influx_creator_profile_definer",
  "profiles.fail_portfolio_upload(uuid)": "influx_creator_profile_definer",
  "profiles.store_portfolio_item(uuid,integer,integer,integer,text)":
    "influx_creator_profile_definer",
  "profiles.reorder_own_portfolio(uuid[])": "influx_creator_profile_definer",
  "profiles.remove_own_portfolio_item(uuid)": "influx_creator_profile_definer",
  "profiles.withdraw_portfolio_of_former_creator()":
    "influx_creator_profile_definer",
  // 0243 (L2G commit 03): the five creator doors of the submission and the two triggers (a line
  // deleted, a creator role removed); the rules (trimmed_char_length, creator_missing_required_fields,
  // creator_completeness_percent, creator_profile_input), the guard and the two other triggers of the
  // file are SECURITY INVOKER.
  "profiles.creator_moderated_field_is_active(text)":
    "influx_creator_profile_definer",
  "profiles.submit_own_creator_profile()": "influx_creator_profile_definer",
  "profiles.submit_own_creator_revision(text,text,jsonb)":
    "influx_creator_profile_definer",
  "profiles.set_own_portfolio_caption(uuid,text,boolean)":
    "influx_creator_profile_definer",
  "profiles.record_own_creator_profile_change()":
    "influx_creator_profile_definer",
  "profiles.withdraw_creator_revisions_of_line()":
    "influx_creator_profile_definer",
  "profiles.refuse_creator_role_removal()": "influx_creator_profile_definer",
  // 0244 (L2G commit 04): the claims and the decisions of queues 2 and 3; the tokens, the gates, the
  // comment check and the stored score are SECURITY INVOKER (no EXECUTE for anyone).
  "profiles.open_creator_review_entry(uuid)": "influx_moderation_definer",
  "profiles.release_creator_review_entry(uuid)": "influx_moderation_definer",
  "profiles.extend_creator_review_claim(uuid)": "influx_moderation_definer",
  "profiles.force_release_creator_review_claim(uuid,text)":
    "influx_moderation_definer",
  "profiles.publish_creator_review_entry(uuid,text,text)":
    "influx_moderation_definer",
  "profiles.reject_creator_review_entry(uuid,text,text,text,text)":
    "influx_moderation_definer",
  "profiles.read_creator_review_portfolio_item(uuid,uuid)":
    "influx_moderation_definer",
  "profiles.open_portfolio_item(uuid)": "influx_moderation_definer",
  "profiles.release_portfolio_item(uuid)": "influx_moderation_definer",
  "profiles.extend_portfolio_item_claim(uuid)": "influx_moderation_definer",
  "profiles.force_release_portfolio_item_claim(uuid,text)":
    "influx_moderation_definer",
  "profiles.approve_portfolio_item(uuid,text,text)":
    "influx_moderation_definer",
  "profiles.reject_portfolio_item(uuid,text,text,text)":
    "influx_moderation_definer",
  "profiles.read_portfolio_item_for_review(uuid)": "influx_moderation_definer",
  // 0245 (L2G commit 05): the worker's reads of the two decision e-mails and of the creator
  // attributes of a Brevo contact (E-3); E-5 keeps its 0137 lines (recreated).
  "leads.read_brevo_creator_profile_decision(bigint,text)":
    "influx_leads_definer",
  "leads.read_brevo_portfolio_decision(bigint,text)": "influx_leads_definer",
  "leads.read_creator_profile_attributes(bigint,text)": "influx_leads_definer",
  // 0305 (L3B commit 05, modele §5): the submission of a campaign, its own owner (D81 (5))
  "campaigns.submit_own_campaign(uuid,text)": "influx_campaign_definer",
  // 0307 (L3C commit 02): the four functions of queue 7
  "campaigns.open_campaign_review_entry(uuid)":
    "influx_campaign_review_definer",
  "campaigns.release_campaign_review_entry(uuid)":
    "influx_campaign_review_definer",
  "campaigns.extend_campaign_review_claim(uuid)":
    "influx_campaign_review_definer",
  "campaigns.force_release_campaign_review_claim(uuid,text)":
    "influx_campaign_review_definer",
  // 0308 (L3C commit 03): the first examination, the publication and the refusal of queue 7
  "campaigns.first_review_campaign_entry(uuid,text,text)":
    "influx_campaign_review_definer",
  "campaigns.publish_campaign_review_entry(uuid,text,uuid,text)":
    "influx_campaign_review_definer",
  "campaigns.reject_campaign_review_entry(uuid,text,text,text,text)":
    "influx_campaign_review_definer",
  // 0309 (L3C commit 04): the brand's passages (its door's owner), the agent's passages, the
  // creation, the correction and the record (the owner of queue 7), the automatic closure of the
  // worker; their helpers are SECURITY INVOKER, same owners.
  "campaigns.pause_own_campaign(uuid)": "influx_campaign_definer",
  "campaigns.resume_own_campaign(uuid)": "influx_campaign_definer",
  "campaigns.close_own_campaign(uuid)": "influx_campaign_definer",
  "campaigns.pause_campaign(uuid,text,text)": "influx_campaign_review_definer",
  "campaigns.resume_campaign(uuid,text,text)": "influx_campaign_review_definer",
  "campaigns.close_campaign(uuid,text,text)": "influx_campaign_review_definer",
  "campaigns.create_campaign_for_brand(uuid,text,text)":
    "influx_campaign_review_definer",
  "campaigns.correct_campaign_field(uuid,text,jsonb,text,text)":
    "influx_campaign_review_definer",
  "campaigns.open_campaign_record(uuid)": "influx_campaign_review_definer",
  "ops.close_ended_campaigns(uuid,smallint)": "influx_maintenance_definer",
  // 0310 (L3C commit 05): the campaign attributes of a contact, the facts of a decision e-mail
  "leads.read_campaign_attributes(bigint,text)": "influx_leads_definer",
  "leads.read_brevo_campaign_decision(bigint,text)": "influx_leads_definer",
  // 0314 (L3D commit 02): the creator's three doors on the open campaigns; their four helpers
  // (require_campaign_reader, campaign_read_retry_after, visible_campaigns, brand_public_row) are
  // SECURITY INVOKER, same owner; the guard of the journal is the migration role's.
  // 0425 (D129): recreated with the filters of the feed, a third argument
  "search.read_open_campaigns(text,integer,jsonb)":
    "influx_campaign_feed_definer",
  "search.read_open_campaign(uuid)": "influx_campaign_feed_definer",
  "search.read_open_campaign_brand_logo(uuid)": "influx_campaign_feed_definer",
  // 0316 (L3E commit 03): the two writers of an administrator; require_search_admin() is SECURITY
  // INVOKER, same owner; the snapshot, the band, the checks and the guard are the migration role's.
  // 0332 (L3G-08): recreated with the signatures of a peer's 2V.
  "search.write_search_setting(uuid,uuid,text,jsonb,text)":
    "influx_search_admin_definer",
  // 0321 (L3E commit 10): the AL21 volume alert, read by the admins
  "search.creator_search_volume_alerts()": "influx_search_admin_definer",
  "search.write_facet_setting(uuid,uuid,text,boolean,integer,text,text)":
    "influx_search_admin_definer",
  // 0319 (L3E, l3e/modele §1): the brand door of the creator search
  "search.search_creators(jsonb,text,integer,uuid)":
    "influx_creator_search_definer",
  // 0323 (L3F, l3f/modele §2, §3): the brand doors of the anonymous profile and of a visual; their
  // two helpers (displayed_region, creator_open_retry_after) are SECURITY INVOKER, same owner
  "search.open_creator_profile(text)": "influx_creator_search_definer",
  "search.read_creator_visual(text,uuid)": "influx_creator_search_definer",
  // 0324 (L3F, l3f/modele §5): the brand doors of the shortlists; their six helpers are SECURITY
  // INVOKER, same owner
  "search.add_to_shortlist(uuid,text)": "influx_creator_search_definer",
  "search.create_shortlist(text,uuid)": "influx_creator_search_definer",
  "search.delete_shortlist(uuid)": "influx_creator_search_definer",
  "search.list_shortlists()": "influx_creator_search_definer",
  "search.read_shortlist(uuid)": "influx_creator_search_definer",
  "search.remove_from_shortlist(uuid,text)": "influx_creator_search_definer",
  "search.set_shortlist_note(uuid,text,text)": "influx_creator_search_definer",
  "search.update_shortlist(uuid,text,uuid)": "influx_creator_search_definer",
  // 0325 (L3F, l3f/modele §6): the brand door of the request for a selection by the team
  "search.request_team_selection(jsonb,uuid,text,uuid)":
    "influx_creator_search_definer",
  // 0328 (L3G, l3g/modele §1): the agents' identified door of the creator search; its three helpers
  // (require_identified_searcher, check_identified_search_filters, identified_creator_row) are
  // SECURITY INVOKER, same owner
  "search.search_creators_identified(jsonb,text,integer,uuid,uuid)":
    "influx_agent_search_definer",
  // 0329 (L3G, l3g/modele §4): the prefill of « Compatible creators »; search.prefill_diff() is
  // SECURITY INVOKER, same owner, executed by nobody else
  "search.prefill_campaign_filters(uuid)": "influx_agent_search_definer",
  // 0330 (L3G, l3g/modele §5): the four doors of queue 9; their gate
  // (lock_held_team_selection_request) is SECURITY INVOKER, same owner
  "search.close_team_selection_request(uuid,text,text)":
    "influx_agent_search_definer",
  "search.extend_team_selection_claim(uuid)": "influx_agent_search_definer",
  "search.open_team_selection_request(uuid)": "influx_agent_search_definer",
  "search.release_team_selection_request(uuid)": "influx_agent_search_definer",
  // 0331 (L3G, l3g/modele §6): the daily counters of critical mass (the worker) and the two readers
  // of the admins (AL65, AL22 and the counters)
  "ops.compute_supply_counters(uuid,smallint)": "influx_maintenance_definer",
  "search.critical_mass_alerts()": "influx_search_admin_definer",
  "search.read_supply_counters()": "influx_search_admin_definer",
  // 0333 (L3G, l3g/modele §7): the reader of the settings of the admins
  "search.read_search_settings()": "influx_search_admin_definer",
  // 0335 (RUD-03, S-1): the journaled read of a visual by an agent, at the gesture (RU-42)
  "profiles.read_creator_visual_for_agent(uuid,uuid,text)":
    "influx_moderation_definer",
  // 0337 (RUD-07, S-3): the brand page of a creator under an open campaign
  "search.read_open_campaigns_of_brand(uuid)": "influx_campaign_feed_definer",
  // 0339 (RUG fix-5, D99): the withdrawal of a campaign never published, by its brand
  "campaigns.withdraw_own_campaign(uuid)": "influx_campaign_definer",
  // 0340 (RUG fix-7, D99): the photos of a campaign, by its brand
  "campaigns.begin_campaign_photo_upload(uuid,integer)":
    "influx_campaign_definer",
  "campaigns.discard_campaign_photo_upload(uuid)": "influx_campaign_definer",
  "campaigns.fail_campaign_photo_upload(uuid)": "influx_campaign_definer",
  "campaigns.store_campaign_photo(uuid,integer,integer,integer,text)":
    "influx_campaign_definer",
  "campaigns.remove_own_campaign_photo(uuid)": "influx_campaign_definer",
  // 0341 (RUG fix-9, D99): a photo of the current snapshot read by a creator; one read by an agent,
  // journaled
  "search.read_open_campaign_photo(uuid,uuid)": "influx_campaign_feed_definer",
  "campaigns.read_campaign_photo_for_agent(uuid,uuid,text)":
    "influx_campaign_review_definer",
  // 0344 (RUH commit 11, A §7): the grouped submission, its helpers of the profile, the way out of an
  // ownership and the opening of queue 2 by the badge (EC-RUH-11-1)
  "verification.submit_own_profile_and_requests(uuid[])":
    "influx_creator_verification_definer",
  "profiles.lock_own_creator_submission()": "influx_creator_profile_definer",
  "profiles.own_creator_missing_fields(boolean)":
    "influx_creator_profile_definer",
  "profiles.complete_own_creator_submission()":
    "influx_creator_profile_definer",
  "verification.follow_ownership_outcome()": "influx_maintenance_definer",
  "profiles.open_review_after_ownership()": "influx_maintenance_definer",
  // 0350 (D110, B2): the derivation of the audience of one line; profiles.creator_line_audiences() is
  // SECURITY INVOKER, owned by the migration role
  "profiles.refresh_creator_public_line_audience(uuid)":
    "influx_identity_definer",
  // 0402 (L4A line 02, modele §9): the counter of the applications, a trigger without EXECUTE
  "matching.count_application()": "influx_intro_owner",
  // 0403 (L4A line 03, 14 RG75): the journal of the field changes of a deal, a trigger without EXECUTE
  "billing.journal_deal_field_changes()": "influx_intro_owner",
  // 0405 (L4A line 05, avis S): the wall of a message and its after-insert effects, triggers without
  // EXECUTE
  "messaging.assert_message_writable()": "influx_intro_owner",
  "messaging.on_message_inserted()": "influx_intro_owner",
  // 0406 (L4A line 06, modele §10): the journal line and the queue line of an e-mail, together
  "matching.queue_introduction_email(uuid,matching.introduction_email_kind,uuid,uuid,smallint)":
    "influx_intro_owner",
  // 0407 (L4A line 07, modele §4, §5, §9, §12): the door that opens an introduction, its two bodies
  // without EXECUTE, the withdrawal; the lock of the parties and the feed's campaign, delegated
  "matching.open_introduction(matching.introduction_origin,uuid,uuid,text,uuid[],text,text,text,boolean,boolean,jsonb,jsonb)":
    "influx_intro_owner",
  "matching.open_member_introduction(uuid,identity.account_role,matching.introduction_origin,uuid,uuid,text,text,text,boolean,boolean,jsonb)":
    "influx_intro_owner",
  "matching.open_proposal_batch(uuid,uuid,uuid[],text,jsonb)":
    "influx_intro_owner",
  "matching.withdraw_introduction(uuid)": "influx_intro_owner",
  "identity.lock_introduction_parties(uuid[])": "influx_identity_definer",
  "search.campaign_open_to_applicant(uuid)": "influx_campaign_feed_definer",
  // 0408 (L4A line 08): the reveal, the acceptance, the refusal B and the member's projection
  "matching.reveal_identity(uuid)": "influx_intro_owner",
  "matching.record_introduction_acceptance(uuid)": "influx_intro_owner",
  "matching.record_introduction_decline(uuid,text,text)": "influx_intro_owner",
  "matching.read_own_introductions(uuid)": "influx_intro_owner",
  // 0409 (L4A line 09): the claim of queue 8 (its two invoker helpers are not definers)
  "matching.open_introduction_review(uuid)": "influx_intro_owner",
  "matching.release_introduction_claim(uuid)": "influx_intro_owner",
  "matching.extend_introduction_claim(uuid)": "influx_intro_owner",
  "matching.force_release_introduction_claim(uuid,text)": "influx_intro_owner",
  // 0410 (L4A line 10): the decision and the reassignment; the second factor and the new owner's lock
  "matching.approve_introduction(uuid,uuid,boolean)": "influx_intro_owner",
  "matching.reject_introduction(uuid,text,text)": "influx_intro_owner",
  "matching.reassign_introduction(uuid,uuid,text,text)": "influx_intro_owner",
  "identity.fresh_second_factor_at(uuid)": "influx_identity_definer",
  "identity.lock_introduction_agent(uuid)": "influx_identity_definer",
  // 0411 (L4A line 11): the projection of a member's introductions, read by the export of E-5
  "matching.introductions_of(uuid,matching.party_side,uuid)":
    "influx_intro_owner",
  // 0418 (L4B line 01): P5's trigger without EXECUTE, the member's counters, the creator's draft and
  // the purge of the drafts for the worker
  "matching.count_contact_request()": "influx_intro_owner",
  "matching.read_own_counters()": "influx_intro_owner",
  "matching.save_application_draft(uuid,text,text,boolean,boolean,jsonb)":
    "influx_intro_owner",
  "matching.read_application_draft(uuid)": "influx_intro_owner",
  "ops.purge_application_drafts(uuid,smallint)": "influx_maintenance_definer",
  // 0419 (L4B line 02): the member's cards, the brand's pair state and the creator's own applications
  "matching.read_own_introduction_cards(uuid)": "influx_intro_owner",
  // 0454 (L4K fix-1): the day of C8 of the creator's own applications
  "matching.read_own_campaign_revised_on()": "influx_intro_owner",
  "matching.read_pair_state(text)": "influx_intro_owner",
  "matching.own_application_campaign_ids()": "influx_intro_owner",
  // 0421 (L4C line 01): queue 8 listed, counted, measured, read; the candidates and the rate of a read
  // (the mask is an invoker, not a definer)
  "matching.list_introduction_queue(matching.introduction_origin,boolean,text,timestamp with time zone,timestamp with time zone,uuid)":
    "influx_intro_owner",
  "matching.introduction_queue_counters()": "influx_intro_owner",
  "matching.introduction_queue_measures()": "influx_intro_owner",
  "matching.introduction_review_context(uuid)": "influx_intro_owner",
  "matching.introduction_reassign_candidates(uuid)": "influx_intro_owner",
  "matching.reserve_introduction_queue_read(text)": "influx_intro_owner",
  "identity.introduction_agent_candidates(uuid[])": "influx_identity_definer",
  // 0413 (SAA-01, DG-5): OAuth token vault functions
  "social.read_for_sync(uuid)": "influx_social_definer",
  "social.upsert_tokens(uuid,smallint,bytea,bytea,bytea,timestamp with time zone,bytea,bytea,bytea,timestamp with time zone,text[])":
    "influx_social_definer",
  "social.wipe_tokens(uuid)": "influx_social_definer",
  // 0415 (SAB-01, DG-5): OAuth PKCE/connection creator doors and worker E-7/E-9 doors
  "social.create_oauth_state(bytea,bytea,text,uuid,text[],text,smallint,bytea,bytea,bytea,integer)":
    "influx_social_definer",
  "social.consume_oauth_state(bytea,bytea,text)": "influx_social_definer",
  "social.complete_oauth_connection(text,uuid,text,text,text,text,text,text,text[])":
    "influx_social_definer",
  "social.disconnect_own_connection(uuid,text)": "influx_social_definer",
  "social.enqueue_own_on_demand_sync(uuid,integer)": "influx_social_definer",
  "social.recover_stale_sync_jobs(integer)": "influx_social_definer",
  "social.schedule_due_periodic_syncs(integer)": "influx_social_definer",
  "social.claim_sync_jobs(text,integer,jsonb)": "influx_social_definer",
  "social.record_quota_usage(text,text,integer,integer,timestamp with time zone)":
    "influx_social_definer",
  "social.complete_sync_job(bigint,text,text,integer,text,integer,boolean,jsonb,text)":
    "influx_social_definer",
  "social.persist_sync_snapshots(uuid,timestamp with time zone,jsonb,jsonb,jsonb)":
    "influx_social_definer",
  "social.purge_expired_retention(uuid,integer)": "influx_social_definer",
  "social.purge_expired_oauth_states(integer,integer)": "influx_social_definer",
  // 0423 (SAC 06): the official provenance doors and the status trigger (no EXECUTE)
  "verification.apply_official_account(uuid,text,text,text)":
    "influx_verification_definer",
  "verification.apply_official_audience(uuid,timestamp with time zone,bigint,integer,bigint,timestamp with time zone)":
    "influx_verification_definer",
  "social.apply_official_projection(uuid,bigint)": "influx_social_definer",
  "social.on_connection_status_change()": "influx_social_definer",
  // 0456 (SAD-02): the demographic display consents of the session creator
  "social.read_own_audience_sharing_consents(uuid)": "influx_social_definer",
  "social.set_own_audience_sharing_consents(uuid,boolean,boolean,boolean,boolean,text,uuid)":
    "influx_social_definer",
  "profiles.derive_line_audience_after_consent()": "influx_identity_definer",
  // 0457 (SAD-03): the rule of the shareable audience, the official figures and three triggers
  "social.shareable_line_audience(uuid)": "influx_audience_definer",
  "verification.official_line_figures(uuid)": "influx_audience_definer",
  "social.end_official_sharing_on_disconnect()": "influx_social_definer",
  "profiles.derive_line_audience_after_snapshots()": "influx_identity_definer",
  "profiles.derive_public_network_after_official_badge()":
    "influx_identity_definer",
  // 0458 (SAD-04): the revealed audience of a brand (Couche I)
  "matching.read_revealed_audience(uuid)": "influx_intro_owner",
  // 0460 (SAG-03): the E-8 doors of the scores, the internal enqueue and the RG-SC03 triggers
  "social.enqueue_score_job(uuid,text)": "influx_social_definer",
  "social.claim_score_jobs(text,integer,integer)": "influx_social_definer",
  "social.read_scoring_inputs(uuid,integer,integer)": "influx_social_definer",
  "social.read_benchmarks(text,integer)": "influx_social_definer",
  "social.persist_scores(uuid,bigint,jsonb)": "influx_social_definer",
  "social.fail_score_job(uuid,text,integer)": "influx_social_definer",
  "social.replace_cohort_samples(uuid,jsonb)": "influx_social_definer",
  "social.enqueue_all_score_jobs(text)": "influx_social_definer",
  "social.enqueue_scores_after_sync()": "influx_social_definer",
  "social.enqueue_scores_after_badge()": "influx_social_definer",
  "social.enqueue_scores_after_connection()": "influx_social_definer",
  "social.enqueue_scores_after_review()": "influx_social_definer",
  "social.enqueue_scores_after_publication()": "influx_social_definer",
  // 0461 (SAG-04): the two writers of layer A, executed by social.persist_scores alone;
  // profiles.creator_open_scores() is SECURITY INVOKER, owned by the migration role
  "profiles.apply_line_scores(uuid,jsonb,jsonb)": "influx_identity_definer",
  "profiles.apply_account_composite(uuid,jsonb)": "influx_identity_definer",
  // 0462 (SAG-07): the erasure of the scores of an erased account
  "social.erase_account_scores(uuid)": "influx_social_definer",
  // 0426 (L4D line 01): the invitation and the one door of an acceptance
  "matching.read_invitation(uuid)": "influx_intro_owner",
  "matching.accept_introduction(uuid,boolean,uuid)": "influx_intro_owner",
  // 0427 (L4D line 02): the other party of a revealed introduction
  "matching.read_revealed_party(uuid)": "influx_intro_owner",
  // 0428 (L4D line 03): the reminders, the closure at the deadline, AL6 and AL10, the outcome of a send
  "matching.send_acceptance_reminders(uuid,smallint)": "influx_intro_owner",
  "matching.expire_unanswered_introductions(uuid,smallint)":
    "influx_intro_owner",
  "matching.introduction_acceptance_alerts()": "influx_intro_owner",
  "matching.record_introduction_email_outcome(bigint,leads.email_send_status,text,text)":
    "influx_intro_owner",
  // 0429 (L4D line 04): the facts of an introduction e-mail, for the worker
  "matching.introduction_email_context(bigint,text)": "influx_intro_owner",
  // 0431 (L4E line 01): the withdrawal of a proposal, the authorisation of a renewal, the panel
  "matching.withdraw_proposal(uuid,text)": "influx_intro_owner",
  "matching.authorise_proposal_renewal(uuid,text)": "influx_intro_owner",
  "matching.proposal_context(uuid)": "influx_intro_owner",
  // 0432 (L4E line 02): the proposal facts, the batch of a closure, queue 9 closed by a proposal
  "matching.creator_proposal_facts(uuid[],uuid)": "influx_intro_owner",
  "matching.proposal_batch_count(uuid,uuid,timestamp with time zone)":
    "influx_intro_owner",
  "search.close_team_selection_request_by_proposal(uuid,uuid)":
    "influx_agent_search_definer",
  // 0433 (L4F line 01): the member doors of a conversation and the refusals of the message caps
  "messaging.list_my_conversations(timestamp with time zone,uuid)":
    "influx_intro_owner",
  "messaging.read_my_conversation(uuid)": "influx_intro_owner",
  "messaging.read_channel_messages(uuid,messaging.message_channel,uuid,uuid,integer)":
    "influx_intro_owner",
  "messaging.mark_channel_read(uuid,messaging.message_channel,uuid)":
    "influx_intro_owner",
  // 0439 (L4H line 02) recreated it with its detections
  "messaging.send_message(uuid,messaging.message_channel,text,uuid,jsonb,boolean)":
    "influx_intro_owner",
  // 0442 (L4H line 05): the brand of a conversation, for the contact detector
  "messaging.message_brand_context(uuid)": "influx_intro_owner",
  "messaging.message_cap_alerts()": "influx_intro_owner",
  // 0434 (L4F line 02): the trigger of the message e-mails, their context and reminders, the notice
  "messaging.notify_member_message()": "influx_intro_owner",
  "messaging.message_notification_context(bigint,text)": "influx_intro_owner",
  "messaging.send_message_reminders(uuid,smallint)": "influx_intro_owner",
  "messaging.read_supervision_notice()": "influx_intro_owner",
  "messaging.acknowledge_supervision_notice(uuid)": "influx_intro_owner",
  // 0435 (L4G line 01): the logged read of a conversation by an agent or an admin
  "messaging.read_conversation(uuid,messaging.message_channel,messaging.access_surface,uuid,text,text,uuid,uuid,integer)":
    "influx_read_definer",
  // 0436 (L4G line 02): the agent's list, frame, activity and send; their body-free metadata
  "messaging.list_agent_conversations(text,boolean,timestamp with time zone,uuid)":
    "influx_intro_owner",
  "messaging.read_agent_conversation(uuid)": "influx_intro_owner",
  "messaging.read_agent_conversation_activity(uuid)": "influx_intro_owner",
  // 0439 (L4H line 02) recreated it with its detections
  "messaging.send_agent_message(uuid,messaging.message_channel,text,uuid,jsonb,boolean)":
    "influx_intro_owner",
  "messaging.agent_channel_metadata(uuid[])": "influx_read_definer",
  "messaging.agent_first_names(uuid[])": "influx_read_definer",
  "messaging.agent_message_cap_counts(integer,integer)": "influx_read_definer",
  // 0437 (L4G line 03): the gestures of an agent on a thread and the addition of an agent
  "messaging.pause_conversation(uuid,text,text)": "influx_intro_owner",
  "messaging.resume_conversation(uuid)": "influx_intro_owner",
  "messaging.close_conversation(uuid,text,text)": "influx_intro_owner",
  "messaging.reopen_conversation(uuid,text,text)": "influx_intro_owner",
  "messaging.archive_conversation(uuid)": "influx_intro_owner",
  "messaging.add_conversation_agent(uuid,uuid,text,text)": "influx_intro_owner",
  // 0438 (L4G line 04): the reading log, X4, AL13, AL74, the X3 cross-check and the archive
  "messaging.read_access_log(uuid,uuid,bigint,integer)": "influx_read_definer",
  "messaging.read_access_ranking()": "influx_read_definer",
  "messaging.read_volume_alerts()": "influx_read_definer",
  "messaging.read_crosscheck_alerts()": "influx_read_definer",
  "messaging.run_read_crosscheck(uuid,smallint)": "influx_stats_definer",
  "messaging.archive_closed_conversations(uuid,smallint)": "influx_intro_owner",
  // 0439 (L4H line 02): the detections of a message, their review, the event alerts
  "messaging.detection_message_facts(uuid[])": "influx_read_definer",
  "messaging.read_message_detections(uuid)": "influx_intro_owner",
  "messaging.review_contact_detection(uuid,messaging.review_outcome)":
    "influx_intro_owner",
  "backoffice.list_event_alerts()": "influx_intro_owner",
  "backoffice.close_event_alert(uuid,text,text)": "influx_intro_owner",
  // 0440 (L4H line 03): the reasons, the reports and their queue, the blocks from a thread, AL76
  "messaging.list_safety_reasons()": "influx_intro_owner",
  "messaging.report_conversation(uuid,uuid,text,text)": "influx_intro_owner",
  "messaging.list_my_reports()": "influx_intro_owner",
  "messaging.list_reports(boolean)": "influx_intro_owner",
  "messaging.open_report(uuid)": "influx_intro_owner",
  "messaging.release_report(uuid)": "influx_intro_owner",
  "messaging.decide_report(uuid,text,text,text)": "influx_intro_owner",
  "messaging.block_conversation_pair(uuid,text,text)": "influx_intro_owner",
  "messaging.lift_conversation_block(uuid,text)": "influx_intro_owner",
  "messaging.read_conversation_block(uuid)": "influx_intro_owner",
  "messaging.count_reports_without_instructor()": "influx_intro_owner",
  // 0441 (L4H line 04): the nightly chain check and the audit head
  "audit.run_nightly_chain_check(uuid,smallint)": "influx_maintenance_definer",
  "audit.latest_ok_chain_head(uuid,smallint)": "influx_maintenance_definer",
  // 0444 (L4I line 01): the member doors of the documents
  "messaging.begin_document_upload(uuid,messaging.message_channel,text,text,text,integer,uuid)":
    "influx_intro_owner",
  "messaging.discard_document_upload(uuid)": "influx_intro_owner",
  "messaging.fail_document_upload(uuid)": "influx_intro_owner",
  "messaging.store_document(uuid,text,integer,integer,integer,text)":
    "influx_intro_owner",
  "messaging.list_my_documents(uuid,messaging.message_channel)":
    "influx_intro_owner",
  "messaging.open_my_document(uuid)": "influx_intro_owner",
  // 0445 (L4I line 02): the agent doors of the documents and their two read helpers
  "messaging.begin_agent_document_upload(uuid,messaging.message_channel,text,text,text,integer,uuid)":
    "influx_intro_owner",
  "messaging.discard_agent_document_upload(uuid)": "influx_intro_owner",
  "messaging.fail_agent_document_upload(uuid)": "influx_intro_owner",
  "messaging.store_agent_document(uuid,text,integer,integer,integer,text)":
    "influx_intro_owner",
  "messaging.list_document_reviews()": "influx_intro_owner",
  "messaging.open_document_review(uuid)": "influx_intro_owner",
  "messaging.release_document_review(uuid)": "influx_intro_owner",
  "messaging.decide_document(uuid,text,text)": "influx_intro_owner",
  "messaging.document_queue_counters()": "influx_intro_owner",
  "messaging.list_agent_documents(uuid,messaging.message_channel,uuid)":
    "influx_intro_owner",
  "messaging.open_agent_document(uuid,uuid)": "influx_intro_owner",
  "messaging.agent_document_filenames(uuid[])": "influx_read_definer",
  "messaging.agent_read_reason(uuid,messaging.message_channel,uuid)":
    "influx_read_definer",
  // 0447 (L4J line 02): the direct exchange, queue 16 and the wait helper
  "messaging.open_direct(text,uuid)": "influx_intro_owner",
  "messaging.take_direct_exchange(uuid)": "influx_intro_owner",
  "messaging.list_direct_queue()": "influx_intro_owner",
  "messaging.direct_queue_counters()": "influx_intro_owner",
  "messaging.direct_exchange_reads(uuid[])": "influx_read_definer",
  // 0448 (L4J line 03): the subject of the session member's direct exchange
  "messaging.member_direct_subject(uuid)": "influx_read_definer",
  // 0450 (L4J line 04): the amount confided in private, its tokens and the override
  "messaging.message_amounts(uuid)": "influx_read_definer",
  "messaging.private_amount_source(uuid,messaging.message_channel,text[])":
    "influx_read_definer",
  "messaging.record_amount_warning_override(uuid)": "influx_intro_owner",
  // 0451 (L4J line 05): the agreement recap
  "messaging.propose_recap(uuid,text,text,text,text)": "influx_intro_owner",
  "messaging.agree_recap(uuid,integer)": "influx_intro_owner",
  "messaging.read_my_recaps(uuid)": "influx_intro_owner",
  "messaging.read_agent_recaps(uuid,uuid)": "influx_intro_owner",
  "messaging.recap_prefill(uuid)": "influx_intro_owner",
  // 0452 (L4K line 01): the brand saves a published campaign; queue 7 tells the candidates of a revision
  "campaigns.save_published_campaign(uuid,jsonb)": "influx_campaign_definer",
  "matching.queue_campaign_revised_emails(uuid)": "influx_intro_owner",
  // 0466 (SAI-03, sai/modele.md §1 to §4): the backoffice doors of the social data, the measures of
  // the technical alerts and the opener of the social event alerts
  "social.technical_alert_measures()": "influx_social_definer",
  "social.read_social_health()": "influx_social_definer",
  "social.read_account_social(uuid)": "influx_social_definer",
  "social.request_agent_sync(uuid)": "influx_social_definer",
  "social.review_anomaly_signal(bigint,text)": "influx_social_definer",
  "social.read_accounts_scores(uuid[])": "influx_social_definer",
  "backoffice.open_social_event_alerts()": "influx_maintenance_definer",
};
