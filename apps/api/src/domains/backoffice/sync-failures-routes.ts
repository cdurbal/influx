// The failures of the synchronisation by line (RUD-08, E21-Q02; jalons/rud/modele-archi.md §8; modele-secu.md
// §1 E21-Q02, S-7, RUD-T08.1; 05 RG99 to RG101; 03 C(33); 18 T14). Backoffice surface; the aal2 guard of
// server.ts runs first, then the handler reads through withBackofficeSession() (agent and admin alike, under
// their own Postgres role).
// - POST /v1/bo/sync-failures/search  {destination?, cause?, cursor?, limit 1-50 = 20}: one line per pair
//   (member account, destination) in failure, the oldest attempt first, its cause in clear (sync-causes.ts, the
//   one correspondence table), the attempts of its last failed line, its public name; a page cut by the
//   server, never a total of the lines; the summary of every pair, the failures and the normal cases apart
//   (RG100), never a total of Brevo and Apollo. Reads only: the replay stays POST /v1/bo/leads/replays.
// - Never the provider's message nor its contact id, never an address nor a registered name (S-7).
// - Every answer is `Cache-Control: no-store`: it carries internal data.
import {
  syncFailureCauseSchema,
  syncFailuresResponseSchema,
  syncFailuresSearchSchema,
  type SyncFailureCause,
  type SyncFailuresResponse,
  type SyncFailuresSearch,
} from "@influx/contracts/backoffice-actions";
import type { SyncSetting } from "@influx/contracts/backoffice-accounts";
import * as z from "zod";
import type { ApiDatabase } from "../../db/index.ts";
import { RequestValidationError } from "../../platform/errors.ts";
import { withBackofficeSession } from "../identity/backoffice-session.ts";
import type { IdentityApp } from "../identity/routes.ts";
import { failedSyncPairs } from "./accounts/repository.ts";
import { databaseNow } from "./alerts/repository.ts";
import { syncStatusOf } from "./sync-causes.ts";
import {
  listSyncFailures,
  normalSyncCases,
  type SyncFailureCursor,
  type SyncFailureLine,
} from "./sync-failures/repository.ts";

export type SyncFailuresDependencies = { database: ApiDatabase };

export const SYNC_FAILURES_SEARCH = "/v1/bo/sync-failures/search";

/** The decoded cursor: the instant of the last line (microseconds) or '-infinity', its pair. */
const cursorSchema = z.strictObject({
  t: z.union([
    z.literal("-infinity"),
    z.string().regex(/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{6}Z$/),
  ]),
  a: z.uuid(),
  d: z.enum(["apollo_contact", "brevo_contact"]),
});

function encodeCursor(cursor: SyncFailureCursor): string {
  return Buffer.from(
    JSON.stringify({
      t: cursor.attemptAt,
      a: cursor.accountId,
      d: cursor.destination,
    }),
  ).toString("base64url");
}

/** A cursor this server did not write is a 400, never a page of other lines. */
function decodeCursor(value: string): SyncFailureCursor {
  let parsed: unknown;
  try {
    parsed = JSON.parse(Buffer.from(value, "base64url").toString("utf8"));
  } catch {
    parsed = null;
  }
  const cursor = cursorSchema.safeParse(parsed);
  if (!cursor.success) {
    throw new RequestValidationError([
      { path: "cursor", issue: "invalid_cursor" },
    ]);
  }
  return {
    attemptAt: cursor.data.t,
    accountId: cursor.data.a.toLowerCase(),
    destination: cursor.data.d,
  };
}

/**
 * The cause of a pair in failure, by the one correspondence table (RG99), and the missing setting it
 * names (RG160 point 4, RUK-06a): null outside configuration_missing.
 */
function causeOf(line: SyncFailureLine): {
  cause: SyncFailureCause;
  setting: SyncSetting | null;
} {
  const status = syncStatusOf(
    {
      liveStatus: null,
      liveAttempts: null,
      liveAvailableAt: null,
      lastStatus: "failed",
      lastCode: line.lastCode,
      lastAttemptAt: line.lastAttemptAt,
    },
    line.role,
  );
  const cause = syncFailureCauseSchema.safeParse(status.cause);
  if (!cause.success) {
    throw new Error("a pair in failure mapped to a cause outside the failures");
  }
  return {
    cause: cause.data,
    setting: cause.data === "configuration_missing" ? status.setting : null,
  };
}

export function registerSyncFailuresRoutes(
  app: IdentityApp,
  dependencies: SyncFailuresDependencies,
): void {
  const { database } = dependencies;

  app.post(
    SYNC_FAILURES_SEARCH,
    {
      schema: {
        body: syncFailuresSearchSchema,
        response: { 200: syncFailuresResponseSchema },
      },
    },
    async (request, reply): Promise<SyncFailuresResponse> => {
      void reply.header("cache-control", "no-store");
      const body = request.body as SyncFailuresSearch;
      const after =
        body.cursor === undefined ? undefined : decodeCursor(body.cursor);
      return withBackofficeSession(database, request, reply, async (tx) => {
        const asOf = await databaseNow(tx);
        // one line more than the page says whether another page exists (RG34: no total)
        const lines = await listSyncFailures(
          tx,
          {
            ...(body.destination === undefined
              ? {}
              : { destination: body.destination }),
            ...(body.cause === undefined ? {} : { cause: body.cause }),
            ...(after === undefined ? {} : { after }),
          },
          body.limit + 1,
        );
        const page = lines.slice(0, body.limit);
        const last = page.at(-1);
        const failed = await failedSyncPairs(tx);
        const normalCases = await normalSyncCases(tx);
        return {
          asOf,
          items: page.map((line) => {
            const { cause, setting } = causeOf(line);
            return {
              accountId: line.accountId,
              role: line.role,
              publicName: line.publicName,
              destination: line.destination,
              cause,
              setting,
              attempts: line.attempts,
              lastAttemptAt: line.lastAttemptAt,
            };
          }),
          nextCursor:
            lines.length > body.limit && last !== undefined
              ? encodeCursor(last.cursor)
              : null,
          summary: {
            failed: { brevo: failed.brevo, apollo: failed.apollo },
            oldestAt: failed.oldestAt,
            normalCases,
          },
        };
      });
    },
  );
}
