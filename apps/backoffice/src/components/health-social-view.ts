// What the section « Connecteurs sociaux et quotas » of the health screen shows (SAI-07; docs/mvp/jalons/sai/ecrans.md §2;
// 15 RG63 to RG66; 17b §3.15). Pure functions, outside the components. No rule is decided and nothing is measured here:
// apps/api serves, by provider, the units used on the current slice of the quota, its state (`normal`, `warning`,
// `saturated`, the thresholds being in the table of the alerts), the jobs finished and failed over the window of AL67,
// the connections past the delay of AL72 and the last error code; this module words them. A measure that does not exist
// is a word, never a zero (D120). The state is a word with a tone; the tone only reinforces it. No handle, no URL, no
// token, no identifier of a connection: a count and closed codes.
import type {
  SocialHealthProvider,
  SocialHealthResponse,
} from "@influx/contracts/backoffice-social";
import { SOCIAL_NETWORK_CODES } from "@influx/contracts/social";
import { messages } from "@/messages/fr";
import { causeWords } from "./account-social-view";
import { networkWords } from "./verification-queue-view";
import { formatTime } from "./view-model";

const t = messages.health.social;

const COUNT = new Intl.NumberFormat("fr-FR");

export type Tone = "ok" | "bad" | "warn" | "neutral";

/** The panel is an administrator's: no call is made for another role (modele.md §3, invariant 2). */
export function canReadSocialHealth(role: string): boolean {
  return role === "admin";
}

/** The share of the slice used, in whole percent; null when the slice has no budget (nothing to divide by). */
export function quotaShare(provider: SocialHealthProvider): number | null {
  const { unitsUsed, unitsBudget } = provider;
  if (unitsUsed === null || unitsBudget === null || unitsBudget === 0) {
    return null;
  }
  return Math.round((unitsUsed * 100) / unitsBudget);
}

export type QuotaView = {
  /** « 812 sur 1 000 (81 %) », or « Aucune tranche en cours ». */
  figure: string;
  /** « Normal », « Attention : … » or « Saturé : en pause jusqu’à 14 h 02 ». */
  state: string;
  tone: Tone;
};

export function quotaOf(provider: SocialHealthProvider): QuotaView {
  const { unitsUsed, unitsBudget } = provider;
  const share = quotaShare(provider);
  const figure =
    unitsUsed === null || unitsBudget === null
      ? t.quota.none
      : share === null
        ? `${COUNT.format(unitsUsed)} / ${COUNT.format(unitsBudget)}`
        : t.quota.used(
            COUNT.format(unitsUsed),
            COUNT.format(unitsBudget),
            COUNT.format(share),
          );
  switch (provider.quotaState) {
    case "saturated":
      return {
        figure,
        state:
          provider.pausedUntil === null
            ? t.quota.saturated
            : t.quota.saturatedUntil(formatTime(provider.pausedUntil)),
        tone: "bad",
      };
    case "warning":
      return { figure, state: t.quota.states.warning, tone: "warn" };
    default:
      return { figure, state: t.quota.states.normal, tone: "ok" };
  }
}

export type SyncView = { label: string; tone: Tone };

/** « 7 terminées, 2 en échec »; « Aucune synchronisation » before any job of the hour. */
export function syncOf(provider: SocialHealthProvider): SyncView {
  const { jobsFinished, jobsFailed } = provider;
  if (jobsFinished === 0 && jobsFailed === 0) {
    return { label: t.sync.none, tone: "neutral" };
  }
  return {
    label: t.sync.counts(jobsFinished, jobsFailed),
    tone: jobsFailed > 0 ? "warn" : "ok",
  };
}

/** The last error code in words, with the code itself under it (a closed code of the connectors); null when none. */
export function errorOf(
  provider: SocialHealthProvider,
): { words: string; code: string } | null {
  return provider.lastErrorCode === null
    ? null
    : {
        words: causeWords(provider.lastErrorCode),
        code: provider.lastErrorCode,
      };
}

export type StaleView = { label: string; tone: Tone };

/** « 3 sans synchronisation depuis plus de 25 jours »; « Aucune ». A count, never an identifier. */
export function staleOf(provider: SocialHealthProvider): StaleView {
  return provider.staleConnections === 0
    ? { label: t.stale.none, tone: "ok" }
    : {
        label: t.stale.count(COUNT.format(provider.staleConnections)),
        tone: "warn",
      };
}

export type ProviderRowView = {
  networkCode: string;
  network: string;
  quota: QuotaView;
  sync: SyncView;
  error: { words: string; code: string } | null;
  stale: StaleView;
};

/** One row per active provider, in the order of the networks of the product. */
export function providerRowsOf(
  response: SocialHealthResponse,
): ProviderRowView[] {
  return [...response.providers]
    .sort(
      (left, right) =>
        SOCIAL_NETWORK_CODES.indexOf(left.networkCode) -
        SOCIAL_NETWORK_CODES.indexOf(right.networkCode),
    )
    .map((provider) => ({
      networkCode: provider.networkCode,
      network: networkWords(provider.networkCode),
      quota: quotaOf(provider),
      sync: syncOf(provider),
      error: errorOf(provider),
      stale: staleOf(provider),
    }));
}
