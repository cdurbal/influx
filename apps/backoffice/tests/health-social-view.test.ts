// SAI-T6: the section « Connecteurs sociaux et quotas » of the health screen and the words of AL66 to AL72 (docs/mvp/jalons/
// sai/ecrans.md §2, §3; 15 RG63 to RG66; modele.md §1, §3): pure functions of src/components/health-social-view.ts,
// alert-words.ts and contact-detections-view.ts, without a browser. The panel words what apps/api serves (quota, jobs of
// the hour, connections past the delay, last error code): nothing is measured here, an absent measure is a word, never a
// zero, and no handle, URL nor token reaches a sentence.
import {
  socialHealthResponseSchema,
  type SocialHealthProvider,
} from "@influx/contracts/backoffice-social";
import { SOCIAL_NETWORK_CODES } from "@influx/contracts/social";
import { describe, expect, it } from "vitest";
import { alertLink, alertSentence } from "../src/components/alert-words";
import {
  alertDecisionLink,
  alertRecordLink,
  alertSubjectOf,
} from "../src/components/contact-detections-view";
import {
  canReadSocialHealth,
  errorOf,
  providerRowsOf,
  quotaOf,
  quotaShare,
  staleOf,
  syncOf,
} from "../src/components/health-social-view";
import { formatTime } from "../src/components/view-model";
import { messages } from "../src/messages/fr";

const t = messages.health.social;
const ACCOUNT = "6f1d6c1e-0000-4000-8000-0000000000b1";

function provider(
  changes: Partial<SocialHealthProvider> = {},
): SocialHealthProvider {
  return {
    networkCode: "youtube",
    unitsUsed: 812,
    unitsBudget: 1000,
    quotaState: "normal",
    pausedUntil: null,
    jobsFinished: 7,
    jobsFailed: 2,
    staleConnections: 3,
    lastErrorCode: "provider_unavailable",
    ...changes,
  };
}

function sentence(cause: string, count = 0, destination = null) {
  return alertSentence({ cause, destination, setting: null, count });
}

describe("SAI-T6 the panel of the social connectors", () => {
  it("words the quota with its state, the tone only reinforcing the words", () => {
    expect(quotaShare(provider())).toBe(81);
    expect(quotaOf(provider())).toEqual({
      figure: t.quota.used(
        "812",
        new Intl.NumberFormat("fr-FR").format(1000),
        "81",
      ),
      state: t.quota.states.normal,
      tone: "ok",
    });
    expect(quotaOf(provider({ quotaState: "warning" }))).toMatchObject({
      state: t.quota.states.warning,
      tone: "warn",
    });
  });

  it("says the hour of a pause, and never guesses one", () => {
    const until = "2027-01-01T13:02:00.000Z";
    const saturated = quotaOf(
      provider({ quotaState: "saturated", pausedUntil: until }),
    );
    expect(saturated.tone).toBe("bad");
    expect(saturated.state).toBe(t.quota.saturatedUntil(formatTime(until)));
    expect(quotaOf(provider({ quotaState: "saturated" })).state).toBe(
      t.quota.saturated,
    );
  });

  it("writes an absent slice as a word, never as a zero", () => {
    const none = quotaOf(provider({ unitsUsed: null, unitsBudget: null }));
    expect(none.figure).toBe(t.quota.none);
    expect(
      quotaShare(provider({ unitsUsed: null, unitsBudget: null })),
    ).toBeNull();
    expect(quotaShare(provider({ unitsUsed: 0, unitsBudget: 0 }))).toBeNull();
  });

  it("counts the jobs of the hour, and says when there is none", () => {
    expect(syncOf(provider())).toEqual({
      label: "7 terminées, 2 en échec",
      tone: "warn",
    });
    expect(syncOf(provider({ jobsFinished: 4, jobsFailed: 0 })).tone).toBe(
      "ok",
    );
    expect(syncOf(provider({ jobsFinished: 0, jobsFailed: 0 }))).toEqual({
      label: t.sync.none,
      tone: "neutral",
    });
  });

  it("counts the connections to refresh without naming any", () => {
    expect(staleOf(provider()).label).toBe(
      "3 sans synchronisation depuis plus de 25 jours",
    );
    expect(staleOf(provider({ staleConnections: 0 }))).toEqual({
      label: t.stale.none,
      tone: "ok",
    });
  });

  it("words the last error code from the closed vocabulary, and keeps the code", () => {
    expect(errorOf(provider())).toEqual({
      words: "réseau indisponible",
      code: "provider_unavailable",
    });
    expect(errorOf(provider({ lastErrorCode: null }))).toBeNull();
  });

  it("draws one row per provider in the order of the networks, with no identifier", () => {
    const response = socialHealthResponseSchema.parse({
      asOf: "2027-01-01T12:00:00.000Z",
      providers: [
        provider({ networkCode: "youtube" }),
        provider({ networkCode: "instagram", lastErrorCode: null }),
      ],
    });
    const rows = providerRowsOf(response);
    const order = SOCIAL_NETWORK_CODES.filter(
      (code) => code === "instagram" || code === "youtube",
    );
    expect(rows.map((row) => row.networkCode)).toEqual(order);
    expect(
      rows.find((row) => row.networkCode === "instagram")?.error,
    ).toBeNull();
    expect(JSON.stringify(rows)).not.toMatch(/https?:|@|token/i);
  });

  it("reads for an administrator alone", () => {
    expect(canReadSocialHealth("admin")).toBe(true);
    expect(canReadSocialHealth("agent")).toBe(false);
  });
});

describe("SAI-T6 AL66 to AL72 at the home and in the event alerts", () => {
  it("writes each state alert with its value and no handle, URL nor token", () => {
    expect(sentence("social_quota", 85)).toContain("85 %");
    expect(sentence("social_quota_saturated")).toContain("épuisé");
    expect(sentence("social_sync", 30)).toContain("30 % en échec sur 60 min");
    expect(sentence("social_sync_halted", 5)).toContain("5 échecs de suite");
    expect(sentence("social_stale", 1)).toBe(
      "Une connexion sociale n’a pas été synchronisée depuis plus de 25 jours.",
    );
    for (const cause of [
      "social_quota",
      "social_quota_saturated",
      "social_sync",
      "social_sync_halted",
      "social_stale",
      "social_gap",
      "social_signal",
      "social_unavailable",
      "social_duplicate",
    ]) {
      expect(sentence(cause, 2)).not.toBe(cause);
      expect(sentence(cause, 2)).not.toMatch(/https?:|@|token/i);
    }
  });

  it("leads AL66, AL67 and AL72 to the health screen for an administrator alone", () => {
    for (const code of ["AL66", "AL67", "AL72"]) {
      expect(alertLink({ code }, "admin")).toEqual({
        href: "/sante-technique",
        label: messages.alert.openHealth,
      });
      expect(alertLink({ code }, "agent")).toBeNull();
      expect(alertLink({ code })).toBeNull();
    }
  });

  it("leads AL68 to AL71 to the social block of the record, by the account alone", () => {
    for (const code of ["AL68", "AL70", "AL71"]) {
      expect(alertLink({ code, accountId: ACCOUNT }, "agent")).toEqual({
        href: `/inscrits/${ACCOUNT}#social`,
        label: messages.alert.openRecord,
      });
      expect(alertLink({ code }, "agent")).toBeNull();
    }
    expect(alertLink({ code: "AL69", accountId: ACCOUNT }, "agent")).toEqual({
      href: `/inscrits/${ACCOUNT}#social-signaux`,
      label: messages.alert.openSignal,
    });
    expect(
      alertRecordLink({ alertCode: "AL68", creatorAccountId: ACCOUNT }),
    ).toEqual({
      href: `/inscrits/${ACCOUNT}#social`,
      label: messages.alert.openRecord,
    });
    expect(
      alertRecordLink({ alertCode: "AL71", creatorAccountId: null }),
    ).toBeNull();
    expect(
      alertRecordLink({ alertCode: "AL9", creatorAccountId: ACCOUNT }),
    ).toBeNull();
  });

  it("closes AL69 from the record of the creator, and names a social subject without its content", () => {
    expect(
      alertDecisionLink({
        alertCode: "AL69",
        closedByDecisionOnly: true,
        creatorAccountId: ACCOUNT,
      }),
    ).toEqual({
      href: `/inscrits/${ACCOUNT}#social-signaux`,
      label: messages.alert.openSignal,
    });
    expect(
      alertDecisionLink({ alertCode: "AL69", closedByDecisionOnly: true }),
    ).toBeNull();
    const subject = alertSubjectOf({
      alertCode: "AL68",
      subjectType: "audit_event",
      subjectId: "f6c1d9a0-0000-4000-8000-000000000001",
      conversationId: null,
      introductionReference: null,
      messageChannel: null,
    });
    expect(subject).toEqual({
      text: messages.eventAlertsScreen.subjects.audit_event,
      href: null,
    });
    expect(messages.eventAlertsScreen.codes.AL70).toBeDefined();
  });

  it("titles AL66, AL67 and AL72 among the open technical alerts of the health screen", () => {
    for (const code of ["AL66", "AL67", "AL72"]) {
      expect(messages.health.alerts.titles[code]).toBeDefined();
    }
  });
});
