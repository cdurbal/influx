// The views of the social part of the backoffice (SAI line 05; jalons/sai/modele.md §3, §5; invariants 7 and 8). Nothing is
// computed here: each document of a door of 0466 is read THROUGH A STRICT SCHEMA (an unexpected key is an error, never a
// guess: the doors hold no token, no external identifier, no handle nor URL, and none may appear), then mapped field by
// field to the contract of @influx/contracts/backoffice-social, which checks the whole answer again. The scores go through
// the one mapping of ../../social/score-views.ts. Instants leave in milliseconds, as the browsers read them; the
// identifier of a job or of a signal (a bigint of the base) leaves as a string.
import {
  accountSocialResponseSchema,
  socialHealthResponseSchema,
  type AccountSocialResponse,
  type SocialHealthResponse,
} from "@influx/contracts/backoffice-social";
import * as z from "zod";
import { identifiedScoresOf } from "../../social/score-views.ts";
import type { AccountSocialDocument, SocialHealthRow } from "./repository.ts";

/** An instant of the database (microseconds, any offset) as the browsers read it (milliseconds, UTC). */
const instant = z
  .string()
  .refine((value) => !Number.isNaN(Date.parse(value)), "an instant")
  .transform((value) => new Date(value).toISOString());
const nullableInstant = instant.nullable();
const identifier = z.number().int().positive();

const connectionRow = z.strictObject({
  connectionId: z.uuid(),
  networkCode: z.string(),
  status: z.string(),
  accountType: z.string().nullable(),
  connectedAt: nullableInstant,
  lastVerifiedAt: nullableInstant,
  lastSyncedAt: nullableInstant,
  nextSyncAt: nullableInstant,
  disconnectedAt: nullableInstant,
  consecutiveFailures: z.number().int(),
  lastErrorCode: z.string().nullable(),
});

const jobRow = z.strictObject({
  jobId: identifier,
  connectionId: z.uuid().nullable(),
  networkCode: z.string(),
  jobKind: z.string(),
  status: z.string(),
  attempts: z.number().int(),
  createdAt: instant,
  finishedAt: nullableInstant,
  errorCode: z.string().nullable(),
});

const snapshotRow = z.strictObject({
  connectionId: z.uuid(),
  networkCode: z.string(),
  provenance: z.string(),
  collectedAt: instant,
  followersCount: z.number().int().nullable(),
  postsLast30Days: z.number().int().nullable(),
  avgCommentsLast12: z.number().nullable(),
});

const signalRow = z.strictObject({
  signalId: identifier,
  networkCode: z.string(),
  signalCode: z.string(),
  windowStart: z.string(),
  windowEnd: z.string(),
  requiresReview: z.boolean(),
  status: z.string(),
  detectedAt: instant,
  lastDetectedAt: instant,
  reviewedByAccountId: z.uuid().nullable(),
  reviewedAt: nullableInstant,
});

/** The record of a creator account from the document of social.read_account_social() (SAI 05). */
export function accountSocialViewOf(
  accountId: string,
  document: AccountSocialDocument,
): AccountSocialResponse {
  return accountSocialResponseSchema.parse({
    accountId,
    asOf: document.asOf,
    connections: z.array(connectionRow).parse(document.connections),
    jobs: z
      .array(jobRow)
      .parse(document.jobs)
      .map((job) => ({ ...job, jobId: String(job.jobId) })),
    snapshots: z.array(snapshotRow).parse(document.snapshots),
    scores: identifiedScoresOf(document.scores),
    signals: z
      .array(signalRow)
      .parse(document.signals)
      .map((signal) => ({ ...signal, signalId: String(signal.signalId) })),
  });
}

/** The health panel from the rows of social.read_social_health(): counts, states and codes, never an identifier. */
export function socialHealthViewOf(
  asOf: string,
  rows: readonly SocialHealthRow[],
): SocialHealthResponse {
  return socialHealthResponseSchema.parse({
    asOf,
    providers: rows.map((row) => ({
      networkCode: row.network_code,
      unitsUsed: row.units_used,
      unitsBudget: row.units_budget,
      quotaState: row.quota_state,
      pausedUntil: row.paused_until,
      jobsFinished: row.jobs_finished,
      jobsFailed: row.jobs_failed,
      staleConnections: row.stale_connections,
      lastErrorCode: row.last_error_code,
    })),
  });
}
