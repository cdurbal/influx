// Column names of the Drizzle declarations, for the tests that derive a list from them instead of
// writing it by hand (18 TM11: the identifying fields of a creator). drizzle-orm stays confined to
// src/db (02 §5 rule 6): the tests ask this module and never import the library themselves.
import { getTableConfig, type PgTable } from "drizzle-orm/pg-core";
import { isTable } from "drizzle-orm";
import * as billing from "./billing.ts";
import * as campaigns from "./campaigns.ts";
import * as matching from "./matching.ts";
import * as messaging from "./messaging.ts";
import * as profilesCreatorIdentity from "./profiles-creator-identity.ts";
import * as search from "./search.ts";
import * as social from "./social.ts";
import * as verification from "./verification.ts";

/** Database column names of every table among `exports`, by table (enums and schemas skipped). */
function columnsOf(exports: Record<string, unknown>): Record<string, string[]> {
  const columns: Record<string, string[]> = {};
  for (const exported of Object.values(exports)) {
    if (isTable(exported)) {
      const config = getTableConfig(exported as PgTable);
      columns[config.name] = config.columns.map((column) => column.name);
    }
  }
  return columns;
}

/** Database column names of every table declared in profiles-creator-identity.ts, by table. */
export function creatorIdentityColumns(): Record<string, string[]> {
  return columnsOf(profilesCreatorIdentity);
}

/**
 * Database column names of every table declared in verification.ts (the schema `verification` and
 * the brand's internal block), by table: 18 TM11 as L2E commit 17 extends it.
 */
export function verificationColumns(): Record<string, string[]> {
  return columnsOf(verification);
}

/** Database column names of every table declared in campaigns.ts (0303, L3B), by table: 18 TM11. */
export function campaignsColumns(): Record<string, string[]> {
  return columnsOf(campaigns);
}

/** Database column names of every table declared in billing.ts (0007, 0403), by table: 18 TM11. */
export function billingColumns(): Record<string, string[]> {
  return columnsOf(billing);
}

/** Database column names of every table declared in search.ts (0314, 0316), by table: 18 TM11. */
export function searchColumns(): Record<string, string[]> {
  return columnsOf(search);
}

/** Database column names of every table declared in matching.ts (0317), by table: 18 TM11. */
export function matchingColumns(): Record<string, string[]> {
  return columnsOf(matching);
}

/** Database column names of every table declared in messaging.ts (0404), by table: 18 TM11. */
export function messagingColumns(): Record<string, string[]> {
  return columnsOf(messaging);
}

/** Database column names of every table declared in social.ts (0412, 0413, SAA-05), by table. */
export function socialColumns(): Record<string, string[]> {
  return columnsOf(social);
}
