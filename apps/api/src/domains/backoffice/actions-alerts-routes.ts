// Alerts route of the backoffice v0 (docs/mvp/05 §K RG104, CA62; 15 RG101, RG145; 17b §3.11).
// Backoffice surface; the aal2 guard of server.ts runs first.
// - GET /v1/bo/alerts (RG104, CA62): the state alerts AL21 to AL27 and AL65, AL13 and AL74 (the reads of the agents,
//   L4G 06: for the admins), for their recipients (AL22 and
//   AL65, the critical mass of the search, for the admins; AL23, the requests of queue 9 past their deadline,
//   for the agents and the admins: L3G 10), and for the admins the "new browser" sign-ins of B-7 (RG145,
//   0138) and the `admin` roles granted (J8S-4, RG101, 0142). `Cache-Control: no-store`.
import {
  ADMIN_ROLE_GRANT_ALERT_DAYS,
  alertsResponseSchema,
  NEW_BROWSER_ALERT_DAYS,
  type Alert,
  type AlertsResponse,
} from "@influx/contracts/backoffice-actions";
import type { Transaction } from "../../db/index.ts";
import {
  withBackofficeSession,
  type BackofficeContext,
} from "../identity/backoffice-session.ts";
import type { IdentityApp } from "../identity/routes.ts";
import {
  alertDefinitions,
  databaseNow,
  configurationFailures,
  creatorSearchVolume,
  destinationHealth,
  failuresPastDelay,
  lastBrevoReconciliation,
  newBrowserSignIns,
  queueDelays,
  queuePolicy,
  readCrosscheckAlertRows,
  readVolumeAlertRows,
} from "./alerts/repository.ts";
import { adminRoleGrants } from "./dual-control/repository.ts";
import { readCriticalMassAlerts } from "./search-settings/repository.ts";
import { readOverdueTeamSelection } from "./team-selection-queue/repository.ts";
import { readIntroductionCounters } from "./introduction-queue/repository.ts";
import {
  businessCutoff,
  businessHoursOf,
  criticalMassAlerts,
  delayAlerts,
  configurationAlerts,
  creatorSearchVolumeAlerts,
  destinationAlerts,
  failureAlerts,
  readCrosscheckAlerts,
  readVolumeAlerts,
  reconciliationAlerts,
  teamSelectionDeadlineAlerts,
  introductionQueueAlerts,
  thresholdCodes,
  thresholdNumber,
} from "./alerts.ts";
import type { BackofficeActionsDependencies } from "./action-guards.ts";

/** RG79 objectives and RG104 starting values, used when a threshold does not read (0130). */
const AL25_IMMEDIATE = ["brevo.unauthorized", "apollo.unauthorized"];
const AL25_QUOTA = ["brevo.rate_limited", "apollo.rate_limited"];

async function evaluateAlerts(
  tx: Transaction,
  context: BackofficeContext,
): Promise<AlertsResponse> {
  const now = await databaseNow(tx);
  const isAdmin = context.role === "admin";
  const definitions = new Map(
    (
      await alertDefinitions(tx, [
        "AL1",
        "AL2",
        "AL3",
        "AL13",
        "AL21",
        "AL22",
        "AL23",
        "AL24",
        "AL25",
        "AL26",
        "AL27",
        "AL65",
        "AL74",
      ])
    ).map((definition) => [definition.code, definition]),
  );
  const visible = (code: string): boolean => {
    const recipients = definitions.get(code)?.recipients ?? [];
    return isAdmin
      ? recipients.includes("admin")
      : recipients.includes("agent") ||
          recipients.includes("owner_agent") ||
          // AL3 (0421): the holder of an orphaned claim; the door counts the caller's own claims only
          recipients.includes("lock_holder");
  };
  const alerts: Alert[] = [];

  if (visible("AL24")) {
    const policy = await queuePolicy(tx, "lead_sync_failures");
    if (policy !== null) {
      const cutoff = businessCutoff(
        new Date(now),
        policy.targetDecisionMinutes,
        businessHoursOf(policy.businessHours),
      );
      alerts.push(
        ...failureAlerts(
          await failuresPastDelay(
            tx,
            cutoff.toISOString(),
            isAdmin ? null : context.accountId,
          ),
        ),
      );
    }
  }
  if (visible("AL25")) {
    const threshold = definitions.get("AL25")?.threshold;
    alerts.push(
      ...destinationAlerts(
        await destinationHealth(tx, {
          windowMinutes: thresholdNumber(threshold, "down_after_minutes", 15),
          immediateCodes: thresholdCodes(
            threshold,
            "immediate_error_codes",
            AL25_IMMEDIATE,
          ),
          quotaCodes: thresholdCodes(
            threshold,
            "quota_error_codes",
            AL25_QUOTA,
          ),
        }),
      ),
    );
  }
  if (visible("AL25")) {
    alerts.push(...configurationAlerts(await configurationFailures(tx)));
  }
  if (visible("AL26")) {
    const threshold = definitions.get("AL26")?.threshold;
    alerts.push(
      ...delayAlerts(
        await queueDelays(tx, {
          brevo_contact: thresholdNumber(
            threshold,
            "brevo_contact_max_minutes",
            60,
          ),
          apollo_contact: thresholdNumber(
            threshold,
            "apollo_contact_max_minutes",
            1440,
          ),
        }),
        thresholdNumber(threshold, "min_share_bp", 9900),
      ),
    );
  }
  if (visible("AL27")) {
    alerts.push(
      ...reconciliationAlerts(
        await lastBrevoReconciliation(tx),
        thresholdNumber(
          definitions.get("AL27")?.threshold,
          "max_unsubscribe_gap",
          0,
        ),
      ),
    );
  }
  // AL21 (I-9, 0321): the volume of the creator search, for the admins its recipients; the function
  // reads its own thresholds and answers an account, a cause and a count, never a filter nor a profile.
  if (visible("AL21")) {
    alerts.push(...creatorSearchVolumeAlerts(await creatorSearchVolume(tx)));
  }
  // AL23 (0330, l3g/modele.md §5): derived here from the open requests of queue 9 past their frozen deadline,
  // for the agents and the admins; the brands the caller holds are not counted (15 RG36).
  if (visible("AL23")) {
    alerts.push(
      ...teamSelectionDeadlineAlerts(
        await readOverdueTeamSelection(tx, context.accountId),
      ),
    );
  }
  // AL1 to AL3 (0421, l4c/modele.md §5): queue 8, read through its counters door, under the mask of 13 RG35
  if (visible("AL1") || visible("AL2") || visible("AL3")) {
    const introductions = await readIntroductionCounters(tx);
    if (introductions !== null) {
      alerts.push(
        ...introductionQueueAlerts(introductions, {
          al1: visible("AL1"),
          al2: visible("AL2"),
          al3: visible("AL3"),
          admin: isAdmin,
        }),
      );
    }
  }
  // AL22 and AL65 (0331, l3g/modele.md §6): the critical mass of the search, for the admins. One reader serves
  // both and answers 42501 to an agent: `visible()` is asked first, and the reader once, for either code.
  if (visible("AL22") || visible("AL65")) {
    alerts.push(
      ...criticalMassAlerts(
        (await readCriticalMassAlerts(tx)).filter((row) => visible(row.code)),
      ),
    );
  }
  // AL13 and AL74 (0438, l4g/modele.md §5, §6): the agents who read many threads (12 RG61) and the nightly cross-check
  // of the logged reads (X3), for the admins. The doors answer 42501 to an agent: `visible()` is asked first. Counts and
  // dates only, never a thread, a text nor a statement; nothing is blocked.
  if (visible("AL13")) {
    alerts.push(...readVolumeAlerts(await readVolumeAlertRows(tx)));
  }
  if (visible("AL74")) {
    alerts.push(...readCrosscheckAlerts(await readCrosscheckAlertRows(tx)));
  }
  // B-7 (05 RG145): the "new browser" sign-ins of the team, for the admins only.
  const signIns = isAdmin
    ? await newBrowserSignIns(tx, NEW_BROWSER_ALERT_DAYS)
    : [];
  // J8S-4 (15 RG101): the `admin` role granted, for the admins only (0142 refuses anyone else).
  const grants = isAdmin
    ? await adminRoleGrants(tx, ADMIN_ROLE_GRANT_ALERT_DAYS)
    : [];
  return {
    evaluatedAt: now,
    alerts,
    newBrowserSignIns: signIns,
    adminRoleGrants: grants,
  };
}

export function registerAlertRoutes(
  app: IdentityApp,
  dependencies: BackofficeActionsDependencies,
): void {
  const { database } = dependencies;

  app.get(
    "/v1/bo/alerts",
    { schema: { response: { 200: alertsResponseSchema } } },
    async (request, reply): Promise<AlertsResponse> => {
      void reply.header("cache-control", "no-store");
      return withBackofficeSession(database, request, reply, (tx, context) =>
        evaluateAlerts(tx, context),
      );
    },
  );
}
