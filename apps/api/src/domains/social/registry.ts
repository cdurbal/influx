// Social provider registry, environment kill-switch check, and per-provider circuit breaker
// (docs/social-apis/02-architecture-socle-et-connecteurs.md §2.1–2.3; 03 RG-SA01, RG-SA02, CL-8).
// Opens a provider circuit for 60 s after 5 consecutive transient (`retryable`) failures, then
// permits a single half-open probe call. Never logs URLs, tokens, or third-party payloads (D60).
import type { SocialNetworkCode } from "@influx/contracts/social";
import type { SocialConfig, SocialConnectorMode } from "../../config/schema.ts";
import type { ProviderResult, SocialProvider } from "./contracts.ts";
import { classifyProviderError, ProviderError } from "./errors.ts";

/** Consecutive transient failures required to open a provider circuit (02 §2.3, CL-8). */
export const PROVIDER_CIRCUIT_FAILURE_THRESHOLD = 5;

/** Duration in milliseconds a tripped provider circuit stays open (60 s, 02 §2.3, CL-8). */
export const PROVIDER_CIRCUIT_OPEN_MS = 60_000;

export type ProviderCircuitStatus = "closed" | "open" | "half_open";

export type ProviderCircuitSnapshot = {
  readonly state: ProviderCircuitStatus;
  readonly consecutiveFailures: number;
  readonly openUntilMs: number | null;
  readonly probeInFlight: boolean;
};

export type SocialConnectorModes = Partial<
  Readonly<Record<SocialNetworkCode, SocialConnectorMode>>
>;

export type SocialRegistryLogger = {
  warn(object: object, message: string): void;
  error(object: object, message: string): void;
};

export type SocialProviderRegistryOptions = {
  readonly modes?: SocialConnectorModes;
  readonly socialConfig?: SocialConfig;
  readonly providers?: readonly SocialProvider[];
  readonly now?: () => number;
  readonly failureThreshold?: number;
  readonly openDurationMs?: number;
  readonly logger?: SocialRegistryLogger;
};

type CircuitInternalState =
  | { readonly state: "closed"; readonly consecutiveFailures: number }
  | { readonly state: "open"; readonly openUntilMs: number }
  | { readonly state: "half_open"; readonly probeInFlight: boolean };

/** Extracts configured kill-switch modes from validated API/worker social config. */
export function socialModesFromConfig(
  socialConfig: SocialConfig,
): SocialConnectorModes {
  return {
    youtube: socialConfig.youtube.mode,
  };
}

function assertValidProviderRegistration(provider: SocialProvider): void {
  if (provider.apiVersion.trim().length === 0) {
    throw new Error(
      `Social provider ${provider.networkCode} must declare a non-empty apiVersion`,
    );
  }
  const { capabilities } = provider;
  if (capabilities.accountMetrics !== (provider.accountMetrics !== undefined)) {
    throw new Error(
      `Social provider ${provider.networkCode} accountMetrics capability mismatch`,
    );
  }
  if (capabilities.contentMetrics !== (provider.contentMetrics !== undefined)) {
    throw new Error(
      `Social provider ${provider.networkCode} contentMetrics capability mismatch`,
    );
  }
  const supportsAnyDemographics =
    capabilities.demographics.country ||
    capabilities.demographics.age ||
    capabilities.demographics.gender;
  if (supportsAnyDemographics !== (provider.demographics !== undefined)) {
    throw new Error(
      `Social provider ${provider.networkCode} demographics capability mismatch`,
    );
  }
  if (
    capabilities.supportsTokenRefresh &&
    provider.refreshAccessToken === undefined
  ) {
    throw new Error(
      `Social provider ${provider.networkCode} refresh capability requires refreshAccessToken`,
    );
  }
  if (
    capabilities.supportsRemoteRevocation &&
    provider.revokeToken === undefined
  ) {
    throw new Error(
      `Social provider ${provider.networkCode} revocation capability requires revokeToken`,
    );
  }
}

export class SocialProviderRegistry {
  readonly #providers = new Map<SocialNetworkCode, SocialProvider>();
  readonly #modes = new Map<SocialNetworkCode, SocialConnectorMode>();
  readonly #circuits = new Map<SocialNetworkCode, CircuitInternalState>();
  readonly #now: () => number;
  readonly #failureThreshold: number;
  readonly #openDurationMs: number;
  readonly #logger: SocialRegistryLogger | undefined;

  constructor(options: SocialProviderRegistryOptions = {}) {
    this.#now = options.now ?? (() => Date.now());
    this.#failureThreshold =
      options.failureThreshold ?? PROVIDER_CIRCUIT_FAILURE_THRESHOLD;
    this.#openDurationMs = options.openDurationMs ?? PROVIDER_CIRCUIT_OPEN_MS;
    if (
      !Number.isInteger(this.#failureThreshold) ||
      this.#failureThreshold < 1
    ) {
      throw new Error("failureThreshold must be a positive integer");
    }
    if (!Number.isFinite(this.#openDurationMs) || this.#openDurationMs <= 0) {
      throw new Error("openDurationMs must be a positive number");
    }
    this.#logger = options.logger;

    if (options.socialConfig !== undefined) {
      const configModes = socialModesFromConfig(options.socialConfig);
      for (const [network, mode] of Object.entries(configModes)) {
        if (mode !== undefined) {
          this.#modes.set(network as SocialNetworkCode, mode);
        }
      }
    }
    if (options.modes !== undefined) {
      for (const [network, mode] of Object.entries(options.modes)) {
        if (mode !== undefined) {
          this.#modes.set(network as SocialNetworkCode, mode);
        }
      }
    }
    for (const provider of options.providers ?? []) {
      this.register(provider);
    }
  }

  register(provider: SocialProvider): void {
    assertValidProviderRegistration(provider);
    if (this.#providers.has(provider.networkCode)) {
      throw new Error(
        `Duplicate social provider registration for ${provider.networkCode}`,
      );
    }
    this.#providers.set(provider.networkCode, provider);
    if (!this.#circuits.has(provider.networkCode)) {
      this.#circuits.set(provider.networkCode, {
        state: "closed",
        consecutiveFailures: 0,
      });
    }
  }

  get(networkCode: SocialNetworkCode): SocialProvider | null {
    return this.#providers.get(networkCode) ?? null;
  }

  listRegisteredNetworks(): readonly SocialNetworkCode[] {
    return [...this.#providers.keys()];
  }

  getMode(networkCode: SocialNetworkCode): SocialConnectorMode {
    return this.#modes.get(networkCode) ?? "disabled";
  }

  /** True iff environment kill-switch is `live`, provider is registered, and credentials are configured. */
  isLive(networkCode: SocialNetworkCode): boolean {
    if (this.getMode(networkCode) !== "live") {
      return false;
    }
    const provider = this.#providers.get(networkCode);
    return provider !== undefined && provider.isConfigured;
  }

  getLiveProvider(networkCode: SocialNetworkCode): SocialProvider | null {
    if (!this.isLive(networkCode)) {
      return null;
    }
    return this.#providers.get(networkCode) ?? null;
  }

  inspectCircuit(networkCode: SocialNetworkCode): ProviderCircuitSnapshot {
    const current = this.#circuits.get(networkCode) ?? {
      state: "closed",
      consecutiveFailures: 0,
    };
    if (current.state === "closed") {
      return {
        state: "closed",
        consecutiveFailures: current.consecutiveFailures,
        openUntilMs: null,
        probeInFlight: false,
      };
    }
    if (current.state === "open") {
      if (this.#now() >= current.openUntilMs) {
        return {
          state: "half_open",
          consecutiveFailures: this.#failureThreshold,
          openUntilMs: current.openUntilMs,
          probeInFlight: false,
        };
      }
      return {
        state: "open",
        consecutiveFailures: this.#failureThreshold,
        openUntilMs: current.openUntilMs,
        probeInFlight: false,
      };
    }
    return {
      state: "half_open",
      consecutiveFailures: this.#failureThreshold,
      openUntilMs: null,
      probeInFlight: current.probeInFlight,
    };
  }

  resetCircuit(networkCode: SocialNetworkCode): void {
    this.#circuits.set(networkCode, {
      state: "closed",
      consecutiveFailures: 0,
    });
  }

  /**
   * Executes one provider call gated by kill-switch and per-provider circuit breaker.
   * Only transient (`retryable`) failures advance the circuit breaker.
   */
  async execute<T>(
    networkCode: SocialNetworkCode,
    operation: (provider: SocialProvider) => Promise<ProviderResult<T>>,
  ): Promise<ProviderResult<T>> {
    const registered = this.#providers.get(networkCode);
    if (registered === undefined) {
      return {
        ok: false,
        error: new ProviderError("provider_unavailable", {
          networkCode,
          reasonCode: "provider_not_registered",
        }),
      };
    }
    if (!this.isLive(networkCode)) {
      return {
        ok: false,
        error: new ProviderError("provider_unavailable", {
          networkCode,
          reasonCode: "provider_disabled",
        }),
      };
    }

    const permit = this.#acquirePermit(networkCode);
    if (!permit.allowed) {
      this.#logger?.warn(
        {
          networkCode,
          retryAfterSeconds: permit.retryAfterSeconds,
        },
        "Social provider circuit open",
      );
      return {
        ok: false,
        error: new ProviderError("provider_unavailable", {
          networkCode,
          reasonCode: permit.reasonCode,
          retryAfterSeconds: permit.retryAfterSeconds,
        }),
      };
    }

    let settled = false;
    try {
      const result = await operation(registered);
      settled = true;
      if (result.ok) {
        this.#recordReachable(networkCode);
      } else if (classifyProviderError(result.error) === "retryable") {
        this.#recordTransientFailure(networkCode);
      } else {
        this.#recordReachable(networkCode);
      }
      return result;
    } catch (error) {
      settled = true;
      if (error instanceof ProviderError) {
        if (classifyProviderError(error) === "retryable") {
          this.#recordTransientFailure(networkCode);
        } else {
          this.#recordReachable(networkCode);
        }
        return { ok: false, error };
      }
      this.#recordTransientFailure(networkCode);
      if (
        error instanceof Error &&
        (error.name === "TimeoutError" || error.name === "AbortError")
      ) {
        return {
          ok: false,
          error: new ProviderError("timeout", {
            networkCode,
            reasonCode: "request_timeout",
          }),
        };
      }
      return {
        ok: false,
        error: new ProviderError("provider_unavailable", {
          networkCode,
          reasonCode: "unexpected_provider_error",
        }),
      };
    } finally {
      if (!settled && permit.isProbe) {
        this.#recordTransientFailure(networkCode);
      }
    }
  }

  #acquirePermit(networkCode: SocialNetworkCode):
    | { readonly allowed: true; readonly isProbe: boolean }
    | {
        readonly allowed: false;
        readonly reasonCode: "circuit_open" | "circuit_half_open_busy";
        readonly retryAfterSeconds: number;
      } {
    const current = this.#circuits.get(networkCode) ?? {
      state: "closed",
      consecutiveFailures: 0,
    };
    if (current.state === "closed") {
      return { allowed: true, isProbe: false };
    }
    if (current.state === "open") {
      const nowMs = this.#now();
      if (nowMs >= current.openUntilMs) {
        this.#circuits.set(networkCode, {
          state: "half_open",
          probeInFlight: true,
        });
        return { allowed: true, isProbe: true };
      }
      const remainingSeconds = Math.max(
        1,
        Math.ceil((current.openUntilMs - nowMs) / 1000),
      );
      return {
        allowed: false,
        reasonCode: "circuit_open",
        retryAfterSeconds: remainingSeconds,
      };
    }
    if (current.probeInFlight) {
      return {
        allowed: false,
        reasonCode: "circuit_half_open_busy",
        retryAfterSeconds: 1,
      };
    }
    this.#circuits.set(networkCode, {
      state: "half_open",
      probeInFlight: true,
    });
    return { allowed: true, isProbe: true };
  }

  #recordReachable(networkCode: SocialNetworkCode): void {
    const current = this.#circuits.get(networkCode);
    if (
      current === undefined ||
      current.state !== "closed" ||
      current.consecutiveFailures !== 0
    ) {
      this.#circuits.set(networkCode, {
        state: "closed",
        consecutiveFailures: 0,
      });
    }
  }

  #recordTransientFailure(networkCode: SocialNetworkCode): void {
    const current = this.#circuits.get(networkCode) ?? {
      state: "closed",
      consecutiveFailures: 0,
    };
    const nowMs = this.#now();
    if (current.state === "half_open") {
      this.#circuits.set(networkCode, {
        state: "open",
        openUntilMs: nowMs + this.#openDurationMs,
      });
      this.#logger?.error(
        { networkCode, openDurationMs: this.#openDurationMs },
        "Social provider circuit reopened after failed probe",
      );
      return;
    }
    if (current.state === "closed") {
      const nextFailures = current.consecutiveFailures + 1;
      if (nextFailures >= this.#failureThreshold) {
        this.#circuits.set(networkCode, {
          state: "open",
          openUntilMs: nowMs + this.#openDurationMs,
        });
        this.#logger?.error(
          {
            networkCode,
            failures: nextFailures,
            openDurationMs: this.#openDurationMs,
          },
          "Social provider circuit opened",
        );
      } else {
        this.#circuits.set(networkCode, {
          state: "closed",
          consecutiveFailures: nextFailures,
        });
      }
    }
  }
}

export function createSocialProviderRegistry(
  options: SocialProviderRegistryOptions = {},
): SocialProviderRegistry {
  return new SocialProviderRegistry(options);
}
