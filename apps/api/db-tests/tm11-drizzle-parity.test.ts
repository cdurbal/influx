// TM11, its source (docs/mvp/18 TM11; jalons/l2f/16.md "TM11 dérivé de Drizzle"). TM11.1 to TM11.3
// (tests/tm11-identifying-fields.test.ts) derive the forbidden names from the Drizzle declarations of
// the identifying objects, which are aligned by hand on the SQL (src/db/schema/verification.ts: "never
// generated"). A table a migration adds without its declaration, or a column the declaration misses,
// would escape the derivation silently. This file holds the declarations to the catalogue of the
// migrated base: every base table of `verification` is declared, and every declared table of
// verification.ts and profiles-creator-identity.ts has exactly the columns of its relation.
//   TM11-P1  the schema `verification`: the same tables, the L2F ones among them (0231 to 0234)
//   TM11-P2  every declared table: the same column names as the catalogue, generated ones included
//   TM11-P3  (L2G 12) the six tables of 0242 and 0243, listed in tests/zod-fields.ts for TM11.4
//   TM11-P4  (L4A 04) the schema `messaging` (0404): the same tables, the same columns
//   TM11-W   witness: a column the declaration does not know is reported
import type postgres from "postgres";
import { beforeAll, describe, expect, it } from "vitest";
import {
  creatorIdentityColumns,
  messagingColumns,
  socialColumns,
  verificationColumns,
} from "../src/db/schema/introspection.ts";
import { L2G_TABLE_COLUMNS } from "../tests/zod-fields.ts";
import { localSuperuser } from "./support.ts";

type Sql = postgres.Sql;

/** The tables of the L2F migrations (0231 to 0234), which TM11.3 must see by their declaration. */
const L2F_TABLES = [
  "badge_revocation_requests",
  "consumer_email_domains",
  "dispute_outcome_reasons",
  "dispute_reasons",
  "disputes",
  "identifier_change_reviews",
  "opening_reasons",
];

/** The base tables of `schema` and their visible columns, from the catalogue. */
async function catalogueColumns(
  sql: Sql,
  schema: string,
): Promise<Record<string, string[]>> {
  const rows = await sql<{ name: string; columns: string[] }[]>`
    select c.relname as name,
           array_agg(a.attname::text order by a.attname) as columns
      from pg_catalog.pg_class c
      join pg_catalog.pg_namespace n on n.oid = c.relnamespace
      join pg_catalog.pg_attribute a on a.attrelid = c.oid and a.attnum > 0 and not a.attisdropped
     where n.nspname = ${schema} and c.relkind in ('r', 'p')
     group by c.relname
     order by c.relname`;
  return Object.fromEntries(rows.map((row) => [row.name, row.columns]));
}

/** `table: column` for every gap between a declaration and the catalogue, in both directions. */
function gapsOf(
  declared: Record<string, string[]>,
  catalogue: Record<string, string[]>,
): string[] {
  const gaps: string[] = [];
  for (const [table, columns] of Object.entries(declared)) {
    const actual = catalogue[table];
    if (actual === undefined) {
      gaps.push(`${table}: no such relation`);
      continue;
    }
    for (const column of columns) {
      if (!actual.includes(column))
        gaps.push(`${table}.${column}: not in the base`);
    }
    for (const column of actual) {
      if (!columns.includes(column))
        gaps.push(`${table}.${column}: not declared`);
    }
  }
  return gaps.sort();
}

let verificationCatalogue: Record<string, string[]>;
let profilesCatalogue: Record<string, string[]>;
let messagingCatalogue: Record<string, string[]>;
let socialCatalogue: Record<string, string[]>;

beforeAll(async () => {
  const sql = localSuperuser();
  verificationCatalogue = await catalogueColumns(sql, "verification");
  profilesCatalogue = await catalogueColumns(sql, "profiles");
  messagingCatalogue = await catalogueColumns(sql, "messaging");
  socialCatalogue = await catalogueColumns(sql, "social");
});

describe("TM11-P1 every table of `verification` is declared in Drizzle", () => {
  it("declares exactly the base tables of the schema, the L2F ones among them", () => {
    const declared = Object.keys(verificationColumns())
      // verification.ts also declares the brand's internal block, which lives in `profiles`
      .filter(
        (table) =>
          table in verificationCatalogue || !(table in profilesCatalogue),
      )
      .sort();
    expect(declared).toEqual(Object.keys(verificationCatalogue).sort());
    expect(declared).toEqual(expect.arrayContaining(L2F_TABLES));
    // seven tables of L2E (0221, 0222), seven of L2F
    expect(declared.length).toBeGreaterThanOrEqual(14);
  });
});

describe("TM11-P2 every declared table has the columns of its relation", () => {
  it("verification.ts: the same column names as the catalogue, generated columns included", () => {
    const declared = verificationColumns();
    const catalogue = { ...profilesCatalogue, ...verificationCatalogue };
    expect(gapsOf(declared, catalogue)).toEqual([]);
    // the handles, the texts and the deciders of L2F are declared, so TM11.3 forbids them
    expect(declared.identifier_change_reviews).toEqual(
      expect.arrayContaining([
        "previous_handle",
        "new_handle",
        "observed_handle",
      ]),
    );
    expect(declared.disputes).toEqual(
      expect.arrayContaining([
        "text",
        "internal_comment",
        "original_decider_ids",
      ]),
    );
    expect(declared.badge_revocation_requests).toEqual(
      expect.arrayContaining(["member_message"]),
    );
  });

  it("profiles-creator-identity.ts: the same column names as the catalogue", () => {
    const declared = creatorIdentityColumns();
    expect(Object.keys(declared).length).toBeGreaterThanOrEqual(7);
    expect(gapsOf(declared, profilesCatalogue)).toEqual([]);
  });
});

// L2G commit 12: the tables of 0242 and 0243 have no Drizzle declaration; TM11.4 reads their list in
// tests/zod-fields.ts, held here to the base in both directions, every one of the six named.
describe("TM11-P3 the list of the L2G tables has the columns of their relations", () => {
  it("tests/zod-fields.ts: the six tables of 0242 and 0243, the same column names as the catalogue", () => {
    expect(Object.keys(L2G_TABLE_COLUMNS).sort()).toEqual(
      [
        "creator_field_revisions",
        "creator_rejection_reasons",
        "creator_review_entries",
        "portfolio_brand_declarations",
        "portfolio_items",
        "portfolio_rejection_reasons",
      ].sort(),
    );
    const declared = Object.fromEntries(
      Object.entries(L2G_TABLE_COLUMNS).map(([table, columns]) => [
        table,
        [...columns],
      ]),
    );
    expect(gapsOf(declared, profilesCatalogue)).toEqual([]);
  });
});

// L4A 04: the schema `messaging` (0404) is declared in messaging.ts, held here to the base in both
// directions; no conversation carries a single activity date (04 §5.7, modele §8).
describe("TM11-P4 every table of `messaging` is declared, with the columns of its relation", () => {
  it("messaging.ts: exactly the base tables of the schema, the same column names", () => {
    const declared = messagingColumns();
    expect(Object.keys(declared).sort()).toEqual(
      Object.keys(messagingCatalogue).sort(),
    );
    expect(Object.keys(declared)).toEqual(
      expect.arrayContaining([
        "closure_reasons",
        "conversation_participants",
        "conversation_state_transitions",
        "conversations",
        "pause_reasons",
      ]),
    );
    expect(gapsOf(declared, messagingCatalogue)).toEqual([]);
    expect(declared.conversations).not.toContain("last_message_at");
  });
});

describe("TM11-W witness: a gap makes the check fail", () => {
  it("reports a column of the base the declaration misses, and a declared column the base lacks", () => {
    const catalogue = { disputes: ["id", "text", "added_by_a_migration"] };
    expect(gapsOf({ disputes: ["id", "text", "dropped"] }, catalogue)).toEqual([
      "disputes.added_by_a_migration: not declared",
      "disputes.dropped: not in the base",
    ]);
    expect(gapsOf({ missing: ["id"] }, catalogue)).toEqual([
      "missing: no such relation",
    ]);
  });
});

describe("SAA-05: every table and column of `social` (0413, 0414, 0456, 0460) is declared in Drizzle", () => {
  it("declares exactly the 18 base tables of schema `social`", () => {
    const declared = Object.keys(socialColumns()).sort();
    expect(declared).toEqual(Object.keys(socialCatalogue).sort());
    expect(declared).toEqual([
      "account_snapshots",
      "anomaly_signals",
      "audience_demographics_snapshots",
      "audience_sharing_consent_events",
      "audience_sharing_consents",
      "benchmark_cohort_samples",
      "benchmark_priors",
      "connection_history",
      "connections",
      "content_items",
      "content_metric_snapshots",
      "oauth_states",
      "oauth_tokens",
      "providers",
      "quota_usage_buckets",
      "score_jobs",
      "score_snapshots",
      "sync_jobs",
    ]);
  });

  it("social.ts: the same column names as the PostgreSQL catalogue across all 18 tables", () => {
    const declared = socialColumns();
    expect(gapsOf(declared, socialCatalogue)).toEqual([]);
    expect(declared.connections).toEqual(
      expect.arrayContaining([
        "external_account_id",
        "external_handle",
        "external_profile_url",
        "status",
      ]),
    );
    expect(declared.oauth_tokens).toEqual(
      expect.arrayContaining([
        "key_version",
        "access_token_iv",
        "access_token_ciphertext",
        "access_token_tag",
      ]),
    );
    expect(declared.account_snapshots).toEqual(
      expect.arrayContaining([
        "followers_count",
        "followers_availability",
        "avg_view_percentage_bp",
        "retention_expires_at",
      ]),
    );
  });
});
