// Environment schemas of apps/api (docs/mvp/21-plan-de-developpement.md §4, J1-D and J1-F).
// Pure module: it never reads process.env (src/config/index.ts does). A variable enters these
// schemas in the commit that reads it (J1-D, point 1).
import * as z from "zod";
import {
  parseTokenEncryptionKeys,
  TokenCipherConfigError,
  type TokenEncryptionKeyring,
} from "../platform/token-cipher.ts";

/**
 * `02` §12.4 (D70): `development` is the local stack, the CI, the tests and their helpers;
 * `staging` and `production` are deployed environments. No default: absent or unknown is refused.
 */
export const INFLUX_ENVIRONMENTS = [
  "development",
  "staging",
  "production",
] as const;
export type InfluxEnvironment = (typeof INFLUX_ENVIRONMENTS)[number];

/**
 * The single predicate of D70 (`02` §12.4): every value but `development` takes the strict startup
 * requirements, so that a value added one day is strict by default. Used by these schemas only; the
 * business code never reads the environment.
 */
export function isDeployedEnvironment(environment: InfluxEnvironment): boolean {
  return environment !== "development";
}

/** `16` RG116 amended by D70: `live` in a deployed environment, `disabled` or `redirect` elsewhere. */
export const BREVO_MODES = ["disabled", "redirect", "live"] as const;
export type BrevoMode = (typeof BREVO_MODES)[number];

/** `02` §12.4 (D70): `live` in a deployed environment, `dry_run` by default in `development`. */
export const SYNC_MODES = ["live", "dry_run"] as const;
export type SyncMode = (typeof SYNC_MODES)[number];

const DEFAULT_API_PORT = 3100;
const MIN_INTERNAL_SECRET_BYTES = 32;
const LOCAL_VERSION = "local";

/** A variable set to an empty value (`NAME=`) counts as absent. */
function emptyAsAbsent(value: unknown): unknown {
  return value === "" ? undefined : value;
}

/** Comma-separated list, trimmed, empty items dropped; absent means an empty list. */
function commaSeparated<Item extends z.ZodType<string>>(item: Item) {
  return z.preprocess(
    (value) =>
      typeof value === "string"
        ? value
            .split(",")
            .map((part) => part.trim())
            .filter((part) => part.length > 0)
        : (value ?? []),
    z.array(item),
  );
}

const requiredText = z.string({
  error: (issue) =>
    issue.input === undefined ? "is required" : "must be a string",
});

/** Placeholder of the `.env.example` files: a copied template must never start (`03` PP-8). */
const PLACEHOLDER = "CHANGE_ME";

/** The placeholder, whatever its letter case: `change_me` is refused too (21 J1-J N3). */
function holdsPlaceholder(value: string): boolean {
  return value.toUpperCase().includes(PLACEHOLDER);
}

/** A secret of at least 32 bytes that is not the template's placeholder. */
const secretOf32Bytes = requiredText
  .refine(
    (value) =>
      new TextEncoder().encode(value).length >= MIN_INTERNAL_SECRET_BYTES,
    { message: `must be at least ${MIN_INTERNAL_SECRET_BYTES} bytes` },
  )
  // The length check alone accepts a padded placeholder (21 J1-J R4).
  .refine((value) => !holdsPlaceholder(value), {
    message: `must not contain the ${PLACEHOLDER} placeholder`,
  });

const internalSecret = secretOf32Bytes;

/** Hosts of the local stack and CI: plain http and TLS-less database connections allowed. */
const LOOPBACK_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);

/**
 * URL of the Supabase project (SUPABASE_URL, 21 J3-E): its origin only, https except on a
 * loopback host (local stack, CI). The api reaches GoTrue there, never a table (EC-46).
 */
const supabaseUrl = requiredText.transform((value, context) => {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    context.addIssue({ code: "custom", message: "must be an http(s) URL" });
    return z.NEVER;
  }
  const isLoopback = LOOPBACK_HOSTS.has(url.hostname);
  const hasAllowedScheme =
    url.protocol === "https:" || (url.protocol === "http:" && isLoopback);
  const isOriginOnly =
    url.username === "" &&
    url.password === "" &&
    url.pathname === "/" &&
    url.search === "" &&
    url.hash === "";
  if (!hasAllowedScheme || !isOriginOnly) {
    context.addIssue({
      code: "custom",
      message:
        "must be an https origin (http only on a loopback host), without path, query or credentials",
    });
    return z.NEVER;
  }
  return url.origin;
});

/** Prefix of a Supabase secret API key; the legacy service_role JWT is refused (21 EC-46). */
export const SUPABASE_SECRET_KEY_PREFIX = "sb_secret_";

/** SUPABASE_SECRET_KEY: a `sb_secret_…` key, never the template's placeholder. */
const supabaseSecretKey = requiredText
  .refine((value) => !holdsPlaceholder(value), {
    message: `must not contain the ${PLACEHOLDER} placeholder`,
  })
  .refine((value) => value.startsWith(SUPABASE_SECRET_KEY_PREFIX), {
    message: `must be a secret key (${SUPABASE_SECRET_KEY_PREFIX}…), never a legacy JWT key`,
  });

/** Official base URL of the Brevo API (16 §M8). Any other value is the local double only. */
export const BREVO_OFFICIAL_BASE_URL = "https://api.brevo.com/v3";

/**
 * Official base URL of the Apollo API (skill apollo-lead-sync), the only one the worker reaches: no
 * variable, so no double can be configured in any environment; the tests inject theirs.
 */
export const APOLLO_OFFICIAL_BASE_URL = "https://api.apollo.io/api/v1";

/**
 * BREVO_API_BASE_URL (21 J3-C rule 10, EC-19): the official URL, or the Brevo double of
 * @influx/test-kit on a loopback host. The loopback is refused in a deployed environment.
 */
const brevoApiBaseUrl = z.preprocess(
  emptyAsAbsent,
  z
    .string()
    .default(BREVO_OFFICIAL_BASE_URL)
    .transform((value, context) => {
      if (value === BREVO_OFFICIAL_BASE_URL) {
        return value;
      }
      let url: URL;
      try {
        url = new URL(value);
      } catch {
        context.addIssue({ code: "custom", message: "must be an http(s) URL" });
        return z.NEVER;
      }
      const isLoopbackDouble =
        (url.protocol === "http:" || url.protocol === "https:") &&
        LOOPBACK_HOSTS.has(url.hostname) &&
        url.username === "" &&
        url.password === "" &&
        url.search === "" &&
        url.hash === "";
      if (!isLoopbackDouble) {
        context.addIssue({
          code: "custom",
          message: `must be ${BREVO_OFFICIAL_BASE_URL}, or the local double on a loopback host`,
        });
        return z.NEVER;
      }
      return value.replace(/\/+$/, "");
    }),
);

/**
 * Public origin of a surface (`https://influxx-app.com`, `http://localhost:3000`): scheme, host
 * and port only, compared as is to the `origin` header of a write (03 §6.4 A4). Normalised by
 * URL (lower-case host, default port removed), as a browser serialises it.
 */
const publicOrigin = requiredText.transform((value, context) => {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    context.addIssue({ code: "custom", message: "must be an http(s) origin" });
    return z.NEVER;
  }
  const isOriginOnly =
    (url.protocol === "http:" || url.protocol === "https:") &&
    url.username === "" &&
    url.password === "" &&
    url.pathname === "/" &&
    url.search === "" &&
    url.hash === "";
  if (!isOriginOnly) {
    context.addIssue({
      code: "custom",
      message: "must be an http(s) origin, without path, query or credentials",
    });
    return z.NEVER;
  }
  return url.origin;
});

// ---------------------------------------------------------------------------------------------
// Database URLs (21 §3 EC-1 and EC-20, 03 §4 P7): one connection role per variable, one variable
// per Railway service. The user of each URL is checked here; the role actually obtained, and the
// absence of rolsuper / rolbypassrls, are checked in the database when the pool opens (src/db/).
// ---------------------------------------------------------------------------------------------

/** Connection role expected behind each database variable (03 P7, closed list). */
export const DATABASE_URL_ROLES = {
  DATABASE_URL: "influx_app",
  AUTH_DATABASE_URL: "influx_auth_login",
  WORKER_DATABASE_URL: "influx_worker_login",
  OPS_DATABASE_URL: "influx_ops_login",
  // E-5 (J8 commit 8): a pool of its own on the worker service, never influx_worker_login (03 P7).
  PRIVACY_DATABASE_URL: "influx_privacy_login",
} as const;
export type DatabaseUrlVariable = keyof typeof DATABASE_URL_ROLES;
export type ConnectionRole = (typeof DATABASE_URL_ROLES)[DatabaseUrlVariable];

/** Variables each service reads; any other one is reserved to another service. */
export const API_DATABASE_VARIABLES = [
  "DATABASE_URL",
  "AUTH_DATABASE_URL",
  "OPS_DATABASE_URL",
] as const satisfies readonly DatabaseUrlVariable[];
export const WORKER_DATABASE_VARIABLES = [
  "WORKER_DATABASE_URL",
] as const satisfies readonly DatabaseUrlVariable[];
/**
 * Read by the worker when set, required in a deployed environment (J8 commit 8): without it, no "mes données"
 * request is executed, and an approved one waits (03 P7, E-5).
 */
export const WORKER_OPTIONAL_DATABASE_VARIABLES = [
  "PRIVACY_DATABASE_URL",
] as const satisfies readonly DatabaseUrlVariable[];

export type DatabaseConnection = {
  /** Full URL, password included: never logged. */
  url: string;
  /** Postgres role the pool must obtain (current_user = session_user). */
  role: ConnectionRole;
  /**
   * TLS with certificate verification, except on a loopback host (local stack, CI).
   * `03` P7 rule 1: certificate verification is never disabled.
   */
  tls: boolean;
  /**
   * Root certificate (PEM) that the TLS of the pooler is verified against, when the system store
   * does not know it (DATABASE_CA_CERT, 21 EC-34). Absent: the system store.
   */
  ca?: string;
};

export type DatabaseUrlCheck =
  | { ok: true; connection: DatabaseConnection; user: string }
  | { ok: false; message: string };

/**
 * Checks one database URL. The user is `<role>` on the local stack (direct connection) or
 * `<role>.<project ref>` through the Supavisor pooler: the part before the first `.` must be
 * EXACTLY the expected role (18 T4.6 b). Messages never quote the value.
 */
export function checkDatabaseUrl(
  value: string,
  expectedRole: ConnectionRole,
): DatabaseUrlCheck {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return { ok: false, message: "must be a postgresql:// URL" };
  }
  if (url.protocol !== "postgresql:" && url.protocol !== "postgres:") {
    return { ok: false, message: "must be a postgresql:// URL" };
  }
  if (holdsPlaceholder(value)) {
    return {
      ok: false,
      message: `must not contain the ${PLACEHOLDER} placeholder`,
    };
  }
  let user: string;
  try {
    user = decodeURIComponent(url.username);
  } catch {
    return { ok: false, message: "has a malformed user" };
  }
  const separator = user.indexOf(".");
  const role = separator === -1 ? user : user.slice(0, separator);
  if (role !== expectedRole) {
    return { ok: false, message: `must connect as role ${expectedRole}` };
  }
  if (separator !== -1 && user.length === separator + 1) {
    return { ok: false, message: "has an empty project reference" };
  }
  return {
    ok: true,
    user,
    connection: {
      url: value,
      role: expectedRole,
      tls: !LOOPBACK_HOSTS.has(url.hostname),
    },
  };
}

type DatabaseEnv = Partial<Record<DatabaseUrlVariable, string>> & {
  INFLUX_ENV: InfluxEnvironment;
  SUPABASE_URL?: string | undefined;
  RAILWAY_ENVIRONMENT_NAME?: string | undefined;
  DATABASE_CA_CERT?: string | undefined;
};

/**
 * The Supabase project a URL names: `<ref>` of a pooler user `<role>.<ref>`, of a direct host
 * `db.<ref>.supabase.co` or of an API origin `https://<ref>.supabase.co`; null otherwise.
 */
function supabaseProjectOf(url: URL, user: string): string | null {
  const separator = user.indexOf(".");
  if (separator !== -1) {
    return user.slice(separator + 1);
  }
  const host = /^(?:db\.)?([a-z0-9]+)\.supabase\.co$/.exec(url.hostname);
  return host?.[1] ?? null;
}

/**
 * Startup refusals of EC-20: exact role per URL, never two URLs of one process with the same
 * user, and on Railway no database variable reserved to another service (18 T4.6 a to d). In a
 * deployed environment (D70 end-of-work review, S1), never the loopback and ONE Supabase project
 * for every URL and SUPABASE_URL: a .env.local half on the local stack would otherwise send for
 * real from the local queue, and purge the staging GoTrue against a local account table.
 */
function checkDatabaseVariables(
  env: DatabaseEnv,
  required: readonly DatabaseUrlVariable[],
  context: z.RefinementCtx,
  optional: readonly DatabaseUrlVariable[] = [],
): void {
  const read = [...required, ...optional];
  const users = new Map<string, DatabaseUrlVariable>();
  const isDeployed = isDeployedEnvironment(env.INFLUX_ENV);
  const projects = new Set<string>();
  for (const variable of read) {
    const value = env[variable];
    if (value === undefined) {
      if (required.includes(variable)) {
        context.addIssue({
          code: "custom",
          path: [variable],
          message: "is required",
        });
      }
      continue;
    }
    const check = checkDatabaseUrl(value, DATABASE_URL_ROLES[variable]);
    if (!check.ok) {
      context.addIssue({
        code: "custom",
        path: [variable],
        message: check.message,
      });
      continue;
    }
    const sameUser = users.get(check.user);
    if (sameUser !== undefined) {
      context.addIssue({
        code: "custom",
        path: [variable],
        message: `must not use the same user as ${sameUser}`,
      });
      continue;
    }
    users.set(check.user, variable);
    if (isDeployed) {
      const url = new URL(value);
      const project = supabaseProjectOf(url, check.user);
      if (LOOPBACK_HOSTS.has(url.hostname) || project === null) {
        context.addIssue({
          code: "custom",
          path: [variable],
          message:
            "must reach a hosted Supabase project in a deployed environment, never the loopback",
        });
      } else if (projects.size > 0 && !projects.has(project)) {
        context.addIssue({
          code: "custom",
          path: [variable],
          message: "names another Supabase project than the other variables",
        });
      } else {
        projects.add(project);
      }
    }
  }
  if (isDeployed && env.SUPABASE_URL !== undefined) {
    const supabase = new URL(env.SUPABASE_URL);
    const project = supabaseProjectOf(supabase, "");
    if (project === null || (projects.size > 0 && !projects.has(project))) {
      context.addIssue({
        code: "custom",
        path: ["SUPABASE_URL"],
        message:
          "must be the origin of the Supabase project of the database variables",
      });
    }
  }
  // On Railway, a variable of another service is a misconfiguration that would otherwise go
  // unnoticed. Locally (shared .env.local), it is tolerated and simply never read (T4.6 d).
  if (env.RAILWAY_ENVIRONMENT_NAME !== undefined) {
    const all = Object.keys(DATABASE_URL_ROLES) as DatabaseUrlVariable[];
    for (const variable of all) {
      if (!read.includes(variable) && env[variable] !== undefined) {
        context.addIssue({
          code: "custom",
          path: [variable],
          message: "is reserved to another service and must not be set here",
        });
      }
    }
  }
}

/** Connection of a variable already accepted by checkDatabaseVariables (transform step). */
function databaseConnection(
  env: DatabaseEnv,
  variable: DatabaseUrlVariable,
): DatabaseConnection {
  const check = checkDatabaseUrl(
    env[variable] ?? "",
    DATABASE_URL_ROLES[variable],
  );
  if (!check.ok) {
    // Unreachable: superRefine refused the configuration before the transform runs.
    throw new Error(`${variable} was not validated`);
  }
  return check.connection.tls && env.DATABASE_CA_CERT !== undefined
    ? { ...check.connection, ca: env.DATABASE_CA_CERT }
    : check.connection;
}

const optionalText = z.preprocess(emptyAsAbsent, z.string().optional());

/** DATABASE_CA_CERT (EC-34): one or more PEM certificates, never a private key. */
const databaseCaCert = z.preprocess(
  emptyAsAbsent,
  z
    .string()
    .refine(
      (value) =>
        value.trim().startsWith("-----BEGIN CERTIFICATE-----") &&
        !value.includes("PRIVATE KEY"),
      { message: "must be a PEM certificate" },
    )
    .optional(),
);

const databaseEnvShape = {
  DATABASE_CA_CERT: databaseCaCert,
  DATABASE_URL: optionalText,
  AUTH_DATABASE_URL: optionalText,
  WORKER_DATABASE_URL: optionalText,
  OPS_DATABASE_URL: optionalText,
  PRIVACY_DATABASE_URL: optionalText,
  RAILWAY_ENVIRONMENT_NAME: optionalText,
};

const baseEnvShape = {
  INFLUX_ENV: z.enum(INFLUX_ENVIRONMENTS, {
    error: "must be development, staging or production",
  }),
  BREVO_MODE: z.preprocess(
    emptyAsAbsent,
    z
      .enum(BREVO_MODES, { error: "must be disabled, redirect or live" })
      .default("disabled"),
  ),
  BREVO_TEST_RECIPIENTS: commaSeparated(
    z.email({ error: "must list e-mail addresses" }),
  ),
  RAILWAY_GIT_COMMIT_SHA: z.preprocess(emptyAsAbsent, z.string().optional()),
  // Replica of the service, provided by Railway (D60: one metric line per instance).
  RAILWAY_REPLICA_ID: z.preprocess(emptyAsAbsent, z.string().optional()),
};

type BaseEnv = {
  INFLUX_ENV: InfluxEnvironment;
  BREVO_MODE: BrevoMode;
  BREVO_TEST_RECIPIENTS: string[];
  RAILWAY_ENVIRONMENT_NAME?: string | undefined;
};

/** OPS_ALERT_RECIPIENTS (02 §20.5, §20.10), api and worker: the on-call addresses of D60. */
const alertingEnvShape = {
  OPS_ALERT_RECIPIENTS: commaSeparated(
    z.email({ error: "must list e-mail addresses" }),
  ),
};

/**
 * D70: a deployed environment alerts for real (EC-J9-7); without an on-call address, an
 * unreachable base or a stopped worker would warn nobody.
 */
function checkAlertRecipients(
  env: { INFLUX_ENV: InfluxEnvironment; OPS_ALERT_RECIPIENTS: string[] },
  context: z.RefinementCtx,
): void {
  if (
    isDeployedEnvironment(env.INFLUX_ENV) &&
    env.OPS_ALERT_RECIPIENTS.length === 0
  ) {
    context.addIssue({
      code: "custom",
      path: ["OPS_ALERT_RECIPIENTS"],
      message:
        "is required in a deployed environment (availability alerts, 02 §20.5)",
    });
  }
}

/**
 * AUDIT_HEAD_RECIPIENTS (03 I-3; l4h/modele.md §7; l4h/F.md Q1 answer b), worker only, distinct from
 * OPS_ALERT_RECIPIENTS: the box outside INFLUXX, held by the founder alone, that receives the head of
 * the audit register every night and the AL36 of a broken chain. Set by the founder, never in the
 * code. Optional: empty, the publication is never claimed (the verification still runs).
 */
const auditHeadEnvShape = {
  AUDIT_HEAD_RECIPIENTS: commaSeparated(
    z.email({ error: "must list e-mail addresses" }),
  ),
};

function auditHeadOf(env: {
  AUDIT_HEAD_RECIPIENTS: string[];
}): AuditHeadConfig {
  return {
    recipients: [
      ...new Set(
        env.AUDIT_HEAD_RECIPIENTS.map((address) => address.toLowerCase()),
      ),
    ],
  };
}

function alertingOf(env: { OPS_ALERT_RECIPIENTS: string[] }): AlertingConfig {
  return {
    onCallRecipients: [
      ...new Set(
        env.OPS_ALERT_RECIPIENTS.map((address) => address.toLowerCase()),
      ),
    ],
  };
}

/**
 * Startup refusals shared by api and worker (`16` RG116, `21` J1-D point 3, `02` §12.4 after D70).
 * A deployed environment sends for real: `live` only, and no redirect list, refused rather than
 * ignored (a dormant list would revive at the first change of INFLUX_ENV). `development` never
 * sends for real, and never runs on Railway.
 */
function checkBrevoMode(env: BaseEnv, context: z.RefinementCtx): void {
  const isDeployed = isDeployedEnvironment(env.INFLUX_ENV);
  if (env.BREVO_MODE === "live" && !isDeployed) {
    context.addIssue({
      code: "custom",
      path: ["BREVO_MODE"],
      message: "live is refused in development",
    });
  }
  if (env.BREVO_MODE !== "live" && isDeployed) {
    context.addIssue({
      code: "custom",
      path: ["BREVO_MODE"],
      message: "must be live in a deployed environment",
    });
  }
  if (isDeployed && env.BREVO_TEST_RECIPIENTS.length > 0) {
    context.addIssue({
      code: "custom",
      path: ["BREVO_TEST_RECIPIENTS"],
      message: "is refused in a deployed environment (development only)",
    });
  }
  if (!isDeployed && env.RAILWAY_ENVIRONMENT_NAME !== undefined) {
    context.addIssue({
      code: "custom",
      path: ["INFLUX_ENV"],
      message: "development is refused on Railway",
    });
  }
  if (env.BREVO_MODE === "redirect" && env.BREVO_TEST_RECIPIENTS.length === 0) {
    context.addIssue({
      code: "custom",
      path: ["BREVO_TEST_RECIPIENTS"],
      message: "is required when BREVO_MODE is redirect",
    });
  }
}

/** The Brevo variables of a sending service: api and worker, each its own key (21 EC-19). */
const brevoTransportShape = {
  BREVO_API_KEY: optionalText,
  BREVO_API_BASE_URL: brevoApiBaseUrl,
  BREVO_SENDER_TRANSACTIONAL: z.preprocess(
    emptyAsAbsent,
    z.email({ error: "must be an e-mail address" }).optional(),
  ),
};

type BrevoTransportEnv = BaseEnv & {
  BREVO_API_KEY?: string | undefined;
  BREVO_API_BASE_URL: string;
  BREVO_SENDER_TRANSACTIONAL?: string | undefined;
};

/**
 * EC-19 and J3-C rule 10, for api and worker: a sending mode needs its key and its sender; the key
 * is never the template's placeholder; the local double is never reached from a deployed environment.
 */
function checkBrevoTransport(
  env: BrevoTransportEnv,
  context: z.RefinementCtx,
): void {
  if (env.BREVO_MODE !== "disabled") {
    if (env.BREVO_API_KEY === undefined) {
      context.addIssue({
        code: "custom",
        path: ["BREVO_API_KEY"],
        message: "is required unless BREVO_MODE is disabled",
      });
    }
    if (env.BREVO_SENDER_TRANSACTIONAL === undefined) {
      context.addIssue({
        code: "custom",
        path: ["BREVO_SENDER_TRANSACTIONAL"],
        message: "is required unless BREVO_MODE is disabled",
      });
    }
  }
  if (env.BREVO_API_KEY !== undefined && holdsPlaceholder(env.BREVO_API_KEY)) {
    context.addIssue({
      code: "custom",
      path: ["BREVO_API_KEY"],
      message: `must not contain the ${PLACEHOLDER} placeholder`,
    });
  }
  if (
    isDeployedEnvironment(env.INFLUX_ENV) &&
    env.BREVO_API_BASE_URL !== BREVO_OFFICIAL_BASE_URL
  ) {
    context.addIssue({
      code: "custom",
      path: ["BREVO_API_BASE_URL"],
      message: "must be the official Brevo URL in a deployed environment",
    });
  }
}

/**
 * The Brevo webhook (16 RG146, decision 1 of the J7 start; skill env-secrets, rotation B): two
 * secrets, two values each (`_CURRENT`, and `_PREVIOUS` during a rotation), on the api service only.
 * - BREVO_WEBHOOK_PATH_TOKEN_*: the path segment, 43 base64url characters (32 random bytes). It
 *   routes only: Railway's edge logs paths (RG146-2).
 * - BREVO_WEBHOOK_SECRET_*: the custom header `brevo-webhook-token`, 43 to 128 base64url
 *   characters: the authentication (RG146-1).
 * Both absent: the webhook is closed (every call is refused as an unknown route), allowed in
 * development only: in a deployed environment, a closed webhook would lose unsubscriptions (RG89).
 */
export const BREVO_WEBHOOK_VARIABLES = [
  "BREVO_WEBHOOK_PATH_TOKEN_CURRENT",
  "BREVO_WEBHOOK_PATH_TOKEN_PREVIOUS",
  "BREVO_WEBHOOK_SECRET_CURRENT",
  "BREVO_WEBHOOK_SECRET_PREVIOUS",
] as const;

type BrevoWebhookVariable = (typeof BREVO_WEBHOOK_VARIABLES)[number];

const brevoWebhookPathToken = z.preprocess(
  emptyAsAbsent,
  z
    .string()
    .regex(/^[A-Za-z0-9_-]{43}$/, {
      message: "must be 43 base64url characters (32 random bytes)",
    })
    .optional(),
);

const brevoWebhookSecret = z.preprocess(
  emptyAsAbsent,
  z
    .string()
    .regex(/^[A-Za-z0-9_-]{43,128}$/, {
      message:
        "must be 43 to 128 base64url characters (at least 32 random bytes)",
    })
    .optional(),
);

const brevoWebhookShape = {
  BREVO_WEBHOOK_PATH_TOKEN_CURRENT: brevoWebhookPathToken,
  BREVO_WEBHOOK_PATH_TOKEN_PREVIOUS: brevoWebhookPathToken,
  BREVO_WEBHOOK_SECRET_CURRENT: brevoWebhookSecret,
  BREVO_WEBHOOK_SECRET_PREVIOUS: brevoWebhookSecret,
};

type BrevoWebhookEnv = BaseEnv &
  Partial<Record<BrevoWebhookVariable, string | undefined>>;

/**
 * Refusals of the webhook secrets: a placeholder; a previous value without a current one, or equal
 * to it; a path token without a header secret or the reverse; deployed, none at all; and one
 * value reused for another secret of the process (`others`): one secret, one use.
 */
function checkBrevoWebhook(
  env: BrevoWebhookEnv,
  others: readonly (string | undefined)[],
  context: z.RefinementCtx,
): void {
  for (const variable of BREVO_WEBHOOK_VARIABLES) {
    const value = env[variable];
    if (value !== undefined && holdsPlaceholder(value)) {
      context.addIssue({
        code: "custom",
        path: [variable],
        message: `must not contain the ${PLACEHOLDER} placeholder`,
      });
    }
  }
  for (const secret of ["PATH_TOKEN", "SECRET"] as const) {
    const current = env[`BREVO_WEBHOOK_${secret}_CURRENT`];
    const previous = env[`BREVO_WEBHOOK_${secret}_PREVIOUS`];
    if (previous !== undefined && current === undefined) {
      context.addIssue({
        code: "custom",
        path: [`BREVO_WEBHOOK_${secret}_PREVIOUS`],
        message: `needs BREVO_WEBHOOK_${secret}_CURRENT`,
      });
    }
    if (previous !== undefined && previous === current) {
      context.addIssue({
        code: "custom",
        path: [`BREVO_WEBHOOK_${secret}_PREVIOUS`],
        message: `must differ from BREVO_WEBHOOK_${secret}_CURRENT`,
      });
    }
  }
  const hasPath = env.BREVO_WEBHOOK_PATH_TOKEN_CURRENT !== undefined;
  const hasSecret = env.BREVO_WEBHOOK_SECRET_CURRENT !== undefined;
  if (hasPath !== hasSecret) {
    context.addIssue({
      code: "custom",
      path: [
        hasPath
          ? "BREVO_WEBHOOK_SECRET_CURRENT"
          : "BREVO_WEBHOOK_PATH_TOKEN_CURRENT",
      ],
      message:
        "BREVO_WEBHOOK_PATH_TOKEN_CURRENT and BREVO_WEBHOOK_SECRET_CURRENT go together",
    });
  }
  if (isDeployedEnvironment(env.INFLUX_ENV) && !(hasPath && hasSecret)) {
    context.addIssue({
      code: "custom",
      path: ["BREVO_WEBHOOK_SECRET_CURRENT"],
      message:
        "the Brevo webhook secrets are required in a deployed environment (unsubscriptions, 16 RG89)",
    });
  }
  const values = BREVO_WEBHOOK_VARIABLES.map((variable) => env[variable]);
  for (const variable of BREVO_WEBHOOK_VARIABLES) {
    const value = env[variable];
    if (value === undefined) {
      continue;
    }
    const reused =
      others.includes(value) ||
      values.filter((other) => other === value).length > 1;
    if (reused) {
      context.addIssue({
        code: "custom",
        path: [variable],
        message: "must differ from every other secret of the process",
      });
    }
  }
}

/**
 * Cloudflare R2 object storage configuration (D90, 23-migration-cloudflare-r2.md §3.3 A2–A3, §5.1):
 * required on `api`, all-or-nothing in `development` on `worker`, and all four required under
 * `isDeployedEnvironment`. Never read by `web` or `backoffice` (`T11.1`).
 */
export const R2_VARIABLES = [
  "R2_ENDPOINT",
  "R2_ACCESS_KEY_ID",
  "R2_SECRET_ACCESS_KEY",
  "R2_BUCKET_PREFIX",
] as const;
export type R2Variable = (typeof R2_VARIABLES)[number];

export type R2Config = {
  endpoint: string;
  accessKeyId: string;
  secretAccessKey: string;
  bucketPrefix: string;
};

const DEPLOYED_R2_ENDPOINT_PATTERN =
  /^https:\/\/[0-9a-f]{32}\.(?:eu\.)?r2\.cloudflarestorage\.com$/;
const DEVELOPMENT_R2_BUCKET_PREFIX_PATTERN = /^[a-z0-9][a-z0-9-]{0,30}-$/;
const DEPLOYED_R2_BUCKET_PREFIX_PATTERN = /^influx-(?:staging|production)-$/;

type ParsedR2Endpoint = {
  origin: string;
  protocol: string;
  hostname: string;
};

const r2Endpoint = z.preprocess(
  emptyAsAbsent,
  z
    .string({ error: "must be a string" })
    .transform((value, context): ParsedR2Endpoint => {
      let url: URL;
      try {
        url = new URL(value);
      } catch {
        context.addIssue({
          code: "custom",
          message: "must be an http(s) origin",
        });
        return z.NEVER;
      }
      const isOriginOnly =
        (url.protocol === "http:" || url.protocol === "https:") &&
        url.username === "" &&
        url.password === "" &&
        url.pathname === "/" &&
        url.search === "" &&
        url.hash === "";
      if (!isOriginOnly) {
        context.addIssue({
          code: "custom",
          message: "must be an origin without path, query or credentials",
        });
        return z.NEVER;
      }
      return {
        origin: url.origin,
        protocol: url.protocol,
        hostname: url.hostname,
      };
    })
    .optional(),
);

const r2EnvShape = {
  R2_ENDPOINT: r2Endpoint,
  R2_ACCESS_KEY_ID: optionalText,
  R2_SECRET_ACCESS_KEY: z.preprocess(emptyAsAbsent, secretOf32Bytes.optional()),
  R2_BUCKET_PREFIX: optionalText,
};

type R2ParsedEnv = {
  INFLUX_ENV: InfluxEnvironment;
  R2_ENDPOINT?: ParsedR2Endpoint | undefined;
  R2_ACCESS_KEY_ID?: string | undefined;
  R2_SECRET_ACCESS_KEY?: string | undefined;
  R2_BUCKET_PREFIX?: string | undefined;
};

function checkR2Config(
  env: R2ParsedEnv,
  options: {
    requiredInDevelopment: boolean;
    otherSecrets: readonly (string | undefined)[];
  },
  context: z.RefinementCtx,
): void {
  const isDeployed = isDeployedEnvironment(env.INFLUX_ENV);
  const anySet =
    env.R2_ENDPOINT !== undefined ||
    env.R2_ACCESS_KEY_ID !== undefined ||
    env.R2_SECRET_ACCESS_KEY !== undefined ||
    env.R2_BUCKET_PREFIX !== undefined;

  if (!isDeployed && !options.requiredInDevelopment && !anySet) {
    return;
  }

  for (const variable of [
    "R2_ENDPOINT",
    "R2_ACCESS_KEY_ID",
    "R2_SECRET_ACCESS_KEY",
  ] as const) {
    if (env[variable] === undefined) {
      context.addIssue({
        code: "custom",
        path: [variable],
        message: isDeployed
          ? "is required in a deployed environment"
          : options.requiredInDevelopment
            ? "is required"
            : "is required with the other R2 variables",
      });
    }
  }

  if (env.R2_ENDPOINT !== undefined) {
    if (isDeployed) {
      if (!DEPLOYED_R2_ENDPOINT_PATTERN.test(env.R2_ENDPOINT.origin)) {
        context.addIssue({
          code: "custom",
          path: ["R2_ENDPOINT"],
          message:
            "must be https://<32-hex>.(eu.)r2.cloudflarestorage.com in a deployed environment",
        });
      }
    } else if (
      env.R2_ENDPOINT.protocol !== "http:" ||
      !LOOPBACK_HOSTS.has(env.R2_ENDPOINT.hostname)
    ) {
      context.addIssue({
        code: "custom",
        path: ["R2_ENDPOINT"],
        message: "must be an http:// loopback origin in development (16 RG148)",
      });
    }
  }

  if (env.R2_ACCESS_KEY_ID !== undefined) {
    if (env.R2_ACCESS_KEY_ID.trim() === "") {
      context.addIssue({
        code: "custom",
        path: ["R2_ACCESS_KEY_ID"],
        message: "must not be empty",
      });
    } else if (holdsPlaceholder(env.R2_ACCESS_KEY_ID)) {
      context.addIssue({
        code: "custom",
        path: ["R2_ACCESS_KEY_ID"],
        message: `must not contain the ${PLACEHOLDER} placeholder`,
      });
    }
  }

  if (env.R2_SECRET_ACCESS_KEY !== undefined) {
    if (
      env.R2_ACCESS_KEY_ID !== undefined &&
      env.R2_SECRET_ACCESS_KEY === env.R2_ACCESS_KEY_ID
    ) {
      context.addIssue({
        code: "custom",
        path: ["R2_SECRET_ACCESS_KEY"],
        message: "must differ from R2_ACCESS_KEY_ID",
      });
    }
    if (options.otherSecrets.includes(env.R2_SECRET_ACCESS_KEY)) {
      context.addIssue({
        code: "custom",
        path: ["R2_SECRET_ACCESS_KEY"],
        message: "must differ from every other secret of the process",
      });
    }
  }

  if (isDeployed) {
    if (env.R2_BUCKET_PREFIX === undefined) {
      context.addIssue({
        code: "custom",
        path: ["R2_BUCKET_PREFIX"],
        message: "is required in a deployed environment",
      });
    } else if (!DEPLOYED_R2_BUCKET_PREFIX_PATTERN.test(env.R2_BUCKET_PREFIX)) {
      context.addIssue({
        code: "custom",
        path: ["R2_BUCKET_PREFIX"],
        message:
          "must be influx-staging- or influx-production- in a deployed environment",
      });
    }
  } else if (
    env.R2_BUCKET_PREFIX !== undefined &&
    !DEVELOPMENT_R2_BUCKET_PREFIX_PATTERN.test(env.R2_BUCKET_PREFIX)
  ) {
    context.addIssue({
      code: "custom",
      path: ["R2_BUCKET_PREFIX"],
      message: "must be empty or match ^[a-z0-9][a-z0-9-]{0,30}-$",
    });
  }
}

function r2ConfigOf(env: R2ParsedEnv): R2Config | null {
  if (
    env.R2_ENDPOINT === undefined ||
    env.R2_ACCESS_KEY_ID === undefined ||
    env.R2_SECRET_ACCESS_KEY === undefined
  ) {
    return null;
  }
  return {
    endpoint: env.R2_ENDPOINT.origin,
    accessKeyId: env.R2_ACCESS_KEY_ID,
    secretAccessKey: env.R2_SECRET_ACCESS_KEY,
    bucketPrefix: env.R2_BUCKET_PREFIX ?? "",
  };
}

function requiredR2ConfigOf(env: R2ParsedEnv): R2Config {
  const config = r2ConfigOf(env);
  if (config === null) {
    // Unreachable: superRefine refused missing R2 variables before transform runs.
    throw new Error("R2 configuration was not validated");
  }
  return config;
}

/**
 * Social APIs & OAuth configuration (docs/social-apis/02-architecture-socle-et-connecteurs.md
 * §4.1, §4.3; SAA-04). Shared by api (OAuth start/callback/revoke) and worker (token refresh,
 * sync). Each connector mode acts as an environment kill-switch (`disabled | live`); when live,
 * the keyring and OAuth credentials are required.
 */
export const SOCIAL_CONNECTOR_MODES = ["disabled", "live"] as const;
export type SocialConnectorMode = (typeof SOCIAL_CONNECTOR_MODES)[number];

export const SOCIAL_VARIABLES = [
  "SOCIAL_YOUTUBE_MODE",
  "SOCIAL_TOKEN_ENCRYPTION_KEYS",
  "YOUTUBE_OAUTH_CLIENT_ID",
  "YOUTUBE_OAUTH_CLIENT_SECRET",
  "YOUTUBE_API_BASE_URL",
] as const;
export type SocialVariable = (typeof SOCIAL_VARIABLES)[number];

export type SocialYoutubeConfig = {
  mode: SocialConnectorMode;
  oauthClientId: string | null;
  oauthClientSecret: string | null;
  /** Loopback override in development only; null means official Google endpoints. */
  apiBaseUrl: string | null;
};

export type SocialConfig = {
  tokenEncryptionKeys: TokenEncryptionKeyring | null;
  youtube: SocialYoutubeConfig;
};

type ParsedSocialKeyring = {
  source: string;
  keyring: TokenEncryptionKeyring;
};

type ParsedYoutubeApiBaseUrl = {
  origin: string;
  protocol: string;
  hostname: string;
};

const socialTokenEncryptionKeys = z.preprocess(
  emptyAsAbsent,
  z
    .string({ error: "must be a string" })
    .transform((value, context): ParsedSocialKeyring => {
      try {
        return { source: value, keyring: parseTokenEncryptionKeys(value) };
      } catch (error) {
        context.addIssue({
          code: "custom",
          message:
            error instanceof TokenCipherConfigError
              ? error.message
              : "is invalid",
        });
        return z.NEVER;
      }
    })
    .optional(),
);

const youtubeApiBaseUrl = z.preprocess(
  emptyAsAbsent,
  z
    .string({ error: "must be a string" })
    .transform((value, context): ParsedYoutubeApiBaseUrl => {
      let url: URL;
      try {
        url = new URL(value);
      } catch {
        context.addIssue({
          code: "custom",
          message: "must be an http:// origin",
        });
        return z.NEVER;
      }
      const isOriginOnly =
        (url.protocol === "http:" || url.protocol === "https:") &&
        url.username === "" &&
        url.password === "" &&
        url.pathname === "/" &&
        url.search === "" &&
        url.hash === "";
      if (!isOriginOnly) {
        context.addIssue({
          code: "custom",
          message: "must be an origin without path, query or credentials",
        });
        return z.NEVER;
      }
      return {
        origin: url.origin,
        protocol: url.protocol,
        hostname: url.hostname,
      };
    })
    .optional(),
);

const socialEnvShape = {
  SOCIAL_YOUTUBE_MODE: z.preprocess(
    emptyAsAbsent,
    z
      .enum(SOCIAL_CONNECTOR_MODES, { error: "must be disabled or live" })
      .default("disabled"),
  ),
  SOCIAL_TOKEN_ENCRYPTION_KEYS: socialTokenEncryptionKeys,
  YOUTUBE_OAUTH_CLIENT_ID: optionalText,
  YOUTUBE_OAUTH_CLIENT_SECRET: optionalText,
  YOUTUBE_API_BASE_URL: youtubeApiBaseUrl,
};

type SocialParsedEnv = {
  INFLUX_ENV: InfluxEnvironment;
  SOCIAL_YOUTUBE_MODE: SocialConnectorMode;
  SOCIAL_TOKEN_ENCRYPTION_KEYS?: ParsedSocialKeyring | undefined;
  YOUTUBE_OAUTH_CLIENT_ID?: string | undefined;
  YOUTUBE_OAUTH_CLIENT_SECRET?: string | undefined;
  YOUTUBE_API_BASE_URL?: ParsedYoutubeApiBaseUrl | undefined;
};

function socialKeyringSecretCandidates(
  parsed: ParsedSocialKeyring | undefined,
): string[] {
  if (parsed === undefined) {
    return [];
  }
  return [
    parsed.source,
    ...[...parsed.keyring.keys.values()].map((key) => key.toString("base64")),
  ];
}

function secretMatchesSocialKeyring(
  parsed: ParsedSocialKeyring,
  candidateSecret: string,
): boolean {
  if (candidateSecret === parsed.source) {
    return true;
  }
  const candidateBytes = Buffer.from(candidateSecret, "utf8");
  for (const keyBuffer of parsed.keyring.keys.values()) {
    if (
      candidateSecret === keyBuffer.toString("base64") ||
      (candidateBytes.byteLength === keyBuffer.byteLength &&
        candidateBytes.equals(keyBuffer))
    ) {
      return true;
    }
  }
  return false;
}

function checkSocialConfig(
  env: SocialParsedEnv,
  otherSecrets: readonly (string | undefined)[],
  context: z.RefinementCtx,
): void {
  const isDeployed = isDeployedEnvironment(env.INFLUX_ENV);
  const youtubeLive = env.SOCIAL_YOUTUBE_MODE === "live";

  if (youtubeLive && env.SOCIAL_TOKEN_ENCRYPTION_KEYS === undefined) {
    context.addIssue({
      code: "custom",
      path: ["SOCIAL_TOKEN_ENCRYPTION_KEYS"],
      message: "is required when a social connector is live",
    });
  }

  if (youtubeLive) {
    if (env.YOUTUBE_OAUTH_CLIENT_ID === undefined) {
      context.addIssue({
        code: "custom",
        path: ["YOUTUBE_OAUTH_CLIENT_ID"],
        message: "is required when SOCIAL_YOUTUBE_MODE is live",
      });
    }
    if (env.YOUTUBE_OAUTH_CLIENT_SECRET === undefined) {
      context.addIssue({
        code: "custom",
        path: ["YOUTUBE_OAUTH_CLIENT_SECRET"],
        message: "is required when SOCIAL_YOUTUBE_MODE is live",
      });
    }
  }

  if (env.YOUTUBE_OAUTH_CLIENT_ID !== undefined) {
    if (env.YOUTUBE_OAUTH_CLIENT_ID.trim() === "") {
      context.addIssue({
        code: "custom",
        path: ["YOUTUBE_OAUTH_CLIENT_ID"],
        message: "must not be empty",
      });
    } else if (holdsPlaceholder(env.YOUTUBE_OAUTH_CLIENT_ID)) {
      context.addIssue({
        code: "custom",
        path: ["YOUTUBE_OAUTH_CLIENT_ID"],
        message: `must not contain the ${PLACEHOLDER} placeholder`,
      });
    }
  }

  if (env.YOUTUBE_OAUTH_CLIENT_SECRET !== undefined) {
    if (env.YOUTUBE_OAUTH_CLIENT_SECRET.trim() === "") {
      context.addIssue({
        code: "custom",
        path: ["YOUTUBE_OAUTH_CLIENT_SECRET"],
        message: "must not be empty",
      });
    } else if (holdsPlaceholder(env.YOUTUBE_OAUTH_CLIENT_SECRET)) {
      context.addIssue({
        code: "custom",
        path: ["YOUTUBE_OAUTH_CLIENT_SECRET"],
        message: `must not contain the ${PLACEHOLDER} placeholder`,
      });
    }
    if (
      env.YOUTUBE_OAUTH_CLIENT_ID !== undefined &&
      env.YOUTUBE_OAUTH_CLIENT_SECRET === env.YOUTUBE_OAUTH_CLIENT_ID
    ) {
      context.addIssue({
        code: "custom",
        path: ["YOUTUBE_OAUTH_CLIENT_SECRET"],
        message: "must differ from YOUTUBE_OAUTH_CLIENT_ID",
      });
    }
    const conflictsWithKeyring =
      env.SOCIAL_TOKEN_ENCRYPTION_KEYS !== undefined &&
      secretMatchesSocialKeyring(
        env.SOCIAL_TOKEN_ENCRYPTION_KEYS,
        env.YOUTUBE_OAUTH_CLIENT_SECRET,
      );
    if (
      conflictsWithKeyring ||
      otherSecrets.includes(env.YOUTUBE_OAUTH_CLIENT_SECRET)
    ) {
      context.addIssue({
        code: "custom",
        path: ["YOUTUBE_OAUTH_CLIENT_SECRET"],
        message: "must differ from every other secret of the process",
      });
    }
  }

  if (env.SOCIAL_TOKEN_ENCRYPTION_KEYS !== undefined) {
    const parsedKeyring = env.SOCIAL_TOKEN_ENCRYPTION_KEYS;
    const allOtherSecrets = [...otherSecrets, env.YOUTUBE_OAUTH_CLIENT_SECRET];
    const reused = allOtherSecrets.some(
      (other) =>
        other !== undefined && secretMatchesSocialKeyring(parsedKeyring, other),
    );
    if (reused) {
      context.addIssue({
        code: "custom",
        path: ["SOCIAL_TOKEN_ENCRYPTION_KEYS"],
        message: "must differ from every other secret of the process",
      });
    }
  }

  if (env.YOUTUBE_API_BASE_URL !== undefined) {
    if (isDeployed) {
      context.addIssue({
        code: "custom",
        path: ["YOUTUBE_API_BASE_URL"],
        message: "is refused in a deployed environment (development only)",
      });
    } else if (
      env.YOUTUBE_API_BASE_URL.protocol !== "http:" ||
      !LOOPBACK_HOSTS.has(env.YOUTUBE_API_BASE_URL.hostname)
    ) {
      context.addIssue({
        code: "custom",
        path: ["YOUTUBE_API_BASE_URL"],
        message: "must be an http:// loopback origin in development (16 RG148)",
      });
    }
  }
}

function socialConfigOf(env: SocialParsedEnv): SocialConfig {
  return {
    tokenEncryptionKeys: env.SOCIAL_TOKEN_ENCRYPTION_KEYS?.keyring ?? null,
    youtube: {
      mode: env.SOCIAL_YOUTUBE_MODE,
      oauthClientId: env.YOUTUBE_OAUTH_CLIENT_ID ?? null,
      oauthClientSecret: env.YOUTUBE_OAUTH_CLIENT_SECRET ?? null,
      apiBaseUrl: env.YOUTUBE_API_BASE_URL?.origin ?? null,
    },
  };
}

export type BaseConfig = {
  environment: InfluxEnvironment;
  /** Deployed commit, written in every log line (D60). */
  version: string;
  /** Replica of the service (RAILWAY_REPLICA_ID, `local` otherwise): ops metric lines (D60). */
  instance: string;
  brevo: {
    mode: BrevoMode;
    testRecipients: readonly string[];
  };
};

export type InternalSecrets = {
  web: string;
  backoffice: string;
};

/** Public origins of the two surfaces (INFLUX_PUBLIC_SITE_URL, INFLUX_PUBLIC_BACKOFFICE_URL). */
export type PublicOrigins = {
  web: string;
  backoffice: string;
};

/**
 * The technical alerts of D60 (02 §20.5, 15 RG165): OPS_ALERT_RECIPIENTS, the on-call addresses
 * (recipient `on_call` of backoffice.alert_definitions), the only ones an unreachable base leaves.
 * Never an address in base (02 §20.8), never one in a log line. Required in a deployed
 * environment (D70: staging alerts for real, EC-J9-7); empty in development, where nothing is sent.
 */
export type AlertingConfig = {
  onCallRecipients: readonly string[];
};

/**
 * The publication of the head of the audit register (03 I-3; l4h/modele.md §7): AUDIT_HEAD_RECIPIENTS,
 * never an address in base nor in a log line; empty, the task audit_head_publication is never claimed.
 */
export type AuditHeadConfig = {
  recipients: readonly string[];
};

/**
 * What the worker probes every minute (02 §20.5, "Sonde interne"): the home pages FR and EN and
 * the sign-in page of the backoffice by their public origin, the /health of the api on the
 * private network. Required in a deployed environment; null in development when unset.
 */
export type ProbeOrigins = {
  web: string;
  backoffice: string;
  api: string;
};

/**
 * The transactional sender of the api (21 EC-19): the login code only (D43). Absent key and
 * sender are allowed with BREVO_MODE=disabled only, where nothing is ever sent.
 */
export type BrevoTransportConfig = {
  apiKey: string | null;
  baseUrl: string;
  senderTransactional: string | null;
};

export type ApiConfig = BaseConfig & {
  port: number;
  /** Transport of the Brevo transactional sender (key, base URL, sender), EC-19. */
  brevoTransport: BrevoTransportConfig;
  /** Origin of each surface, expected on its writes (03 §6.4 A4, 21 J1-F). */
  publicOrigins: PublicOrigins;
  /**
   * Pepper of the rate-limiting digests: client addresses (03 §6.4 A5) and, from J3 commit 6,
   * e-mail addresses (04 §12.10 point 4). Its rotation resets the counters.
   */
  authThrottlePepper: string;
  /**
   * Signing key of the short tokens only, login journey and sign-up (21 EC-24, J3-C rule 8). The
   * session identifier is never signed.
   */
  authTokenSigningSecret: string;
  /** Signs the contact warning tokens of the send routes (l4h/modele.md §2); nothing else. */
  messageWarningKey: string;
  /** GoTrue of the Supabase project, reached with the secret key only (21 J3-C, EC-46). */
  supabase: {
    url: string;
    secretKey: string;
  };
  /**
   * DATABASE_URL (influx_app), AUTH_DATABASE_URL (influx_auth_login), EC-20, and, from J4,
   * OPS_DATABASE_URL (influx_ops_login, E-6: the monitoring of D60).
   */
  database: {
    app: DatabaseConnection;
    auth: DatabaseConnection;
    ops: DatabaseConnection;
  };
  /** One secret per front: apps/api derives the calling surface from it (J1-G). */
  internalSecrets: InternalSecrets;
  /**
   * The accepted values of the two webhook secrets, current first (J7 decision 1); both lists
   * empty when the webhook is closed.
   */
  brevoWebhook: BrevoWebhookSecrets;
  /** The recipients of the alert "worker stopped", sent by the api (02 §20.5, 15 RG165). */
  alerting: AlertingConfig;
  /** Cloudflare R2 object storage configuration (D90, 23 §5.1). */
  r2: R2Config;
  /** Social APIs OAuth & token encryption configuration (02 §4.1, §4.3; SAA-04). */
  social: SocialConfig;
};

/** D68: the sub-keys of leads.sync_settings.brevo_list_ids, as given. */
export type BrevoIdsFromEnvironment = {
  listIds: Readonly<Record<string, number>>;
};

/** D68: each optional variable of the worker and the sub-key of brevo_list_ids it sets. */
export const BREVO_ID_VARIABLES = {
  BREVO_LIST_ID_ADVERTISERS: "advertisers",
  BREVO_LIST_ID_CREATORS: "creators",
} as const;

type BrevoIdVariable = keyof typeof BREVO_ID_VARIABLES;

/**
 * D69: the template variables of D68, withdrawn with the Brevo templates (every queue e-mail is
 * written by INFLUXX). Refused when set, so that a stale configuration is noticed, never ignored.
 */
export const WITHDRAWN_BREVO_TEMPLATE_VARIABLES = [
  "BREVO_TEMPLATE_ID_WELCOME_ADVERTISER",
  "BREVO_TEMPLATE_ID_WELCOME_CREATOR",
  "BREVO_TEMPLATE_ID_EMAIL_CHANGED_NOTICE",
] as const;

export type BrevoWebhookSecrets = {
  pathTokens: readonly string[];
  headerTokens: readonly string[];
};

/**
 * The recipients a live connector may reach, resolved by the configuration (`02` §12.4, D70): the
 * allow-list of NON_PRODUCTION_RECIPIENT_ALLOWLIST in development (verrou 3), no restriction in a
 * deployed environment. Discriminated, never null: the drain never reads the environment.
 */
export type RecipientFilter =
  { kind: "allowlist"; domains: readonly string[] } | { kind: "unrestricted" };

export type WorkerConfig = BaseConfig & {
  /** The worker's OWN Brevo key (EC-19), the double in development, the exclusion list. */
  brevoTransport: BrevoTransportConfig & {
    /** BREVO_SUPPRESSION_LIST_ID: the marketing exclusion list (16 RG45), null when unset. */
    suppressionListId: number | null;
  };
  /**
   * D68: the Brevo ids of the environment, written into leads.sync_settings at start; only the
   * variables set appear, never a null (05 RG163). Empty: the base is left alone.
   */
  brevoIds: BrevoIdsFromEnvironment;
  /** APOLLO_API_KEY, the worker's only (skill env-secrets): null when absent. */
  apollo: {
    apiKey: string | null;
    baseUrl: string;
  };
  /**
   * WORKER_DATABASE_URL (influx_worker_login, E-3 and E-4, EC-20) and PRIVACY_DATABASE_URL
   * (influx_privacy_login, E-5 only, J8 commit 8): two pools, never one role for both (03 P7).
   * `privacy` is null when unset in development: no request is executed.
   */
  database: {
    worker: DatabaseConnection;
    privacy: DatabaseConnection | null;
  };
  /**
   * GoTrue of the Supabase project, with the worker's OWN secret key (skill env-secrets: one key per
   * service), for the purge of the users without an account (04 §9, J7 decision 3) and the user of
   * an erased account (E-5, J8 commit 8) only. Required in a deployed environment; null in
   * development when unset, and then neither runs (an erasure then waits, never closed).
   */
  supabase: {
    url: string;
    secretKey: string;
  } | null;
  sync: {
    mode: SyncMode;
    recipientFilter: RecipientFilter;
    /**
     * 05 RG160 (D67): deployed, a qualified line without a key fails credentials_missing; in
     * development it is skipped_no_credentials (02 §12.4 lock 1, 18 T17.1).
     */
    keyRequired: boolean;
  };
  /**
   * 05 RG162 (D67): deployed, the worker refuses to start without the settings every sign-up
   * needs; in development it starts and names them (leads.settings.missing_at_start).
   */
  settingsRequiredAtStart: boolean;
  /** The targets of the probe (02 §20.5); null in development when unset: no probe runs. */
  probe: ProbeOrigins | null;
  /** The on-call recipients of the availability alerts the worker sends (15 RG165). */
  alerting: AlertingConfig;
  /** The recipients of the nightly head of the audit register (03 I-3), the worker's alone. */
  auditHead: AuditHeadConfig;
  /** Cloudflare R2 object storage configuration (D90, 23 §5.1); null when unset in development. */
  r2: R2Config | null;
  /** Social APIs OAuth & token encryption configuration (02 §4.1, §4.3; SAA-04). */
  social: SocialConfig;
};

export const apiEnvSchema = z
  .object({
    ...baseEnvShape,
    PORT: z.preprocess(
      emptyAsAbsent,
      z.coerce
        .number({ error: "must be a port number" })
        .int()
        .min(1)
        .max(65535)
        .default(DEFAULT_API_PORT),
    ),
    INFLUX_API_INTERNAL_SECRET_WEB: internalSecret,
    INFLUX_API_INTERNAL_SECRET_BACKOFFICE: internalSecret,
    INFLUX_PUBLIC_SITE_URL: publicOrigin,
    INFLUX_PUBLIC_BACKOFFICE_URL: publicOrigin,
    AUTH_THROTTLE_PEPPER: secretOf32Bytes,
    AUTH_TOKEN_SIGNING_SECRET: secretOf32Bytes,
    MESSAGE_WARNING_KEY: secretOf32Bytes,
    SUPABASE_URL: supabaseUrl,
    SUPABASE_SECRET_KEY: supabaseSecretKey,
    ...r2EnvShape,
    ...socialEnvShape,
    ...brevoTransportShape,
    ...brevoWebhookShape,
    ...databaseEnvShape,
    ...alertingEnvShape,
  })
  .superRefine((env, context) => {
    checkBrevoMode(env, context);
    checkAlertRecipients(env, context);
    checkDatabaseVariables(env, API_DATABASE_VARIABLES, context);
    checkBrevoTransport(env, context);
    checkBrevoWebhook(
      env,
      [
        env.INFLUX_API_INTERNAL_SECRET_WEB,
        env.INFLUX_API_INTERNAL_SECRET_BACKOFFICE,
        env.AUTH_THROTTLE_PEPPER,
        env.AUTH_TOKEN_SIGNING_SECRET,
        env.SUPABASE_SECRET_KEY,
        env.BREVO_API_KEY,
        env.R2_SECRET_ACCESS_KEY,
        env.YOUTUBE_OAUTH_CLIENT_SECRET,
        ...socialKeyringSecretCandidates(env.SOCIAL_TOKEN_ENCRYPTION_KEYS),
      ],
      context,
    );
    checkR2Config(
      env,
      {
        requiredInDevelopment: true,
        otherSecrets: [
          env.INFLUX_API_INTERNAL_SECRET_WEB,
          env.INFLUX_API_INTERNAL_SECRET_BACKOFFICE,
          env.AUTH_THROTTLE_PEPPER,
          env.AUTH_TOKEN_SIGNING_SECRET,
          env.SUPABASE_SECRET_KEY,
          env.BREVO_API_KEY,
          env.BREVO_WEBHOOK_PATH_TOKEN_CURRENT,
          env.BREVO_WEBHOOK_PATH_TOKEN_PREVIOUS,
          env.BREVO_WEBHOOK_SECRET_CURRENT,
          env.BREVO_WEBHOOK_SECRET_PREVIOUS,
          env.YOUTUBE_OAUTH_CLIENT_SECRET,
          ...socialKeyringSecretCandidates(env.SOCIAL_TOKEN_ENCRYPTION_KEYS),
        ],
      },
      context,
    );
    checkSocialConfig(
      env,
      [
        env.INFLUX_API_INTERNAL_SECRET_WEB,
        env.INFLUX_API_INTERNAL_SECRET_BACKOFFICE,
        env.AUTH_THROTTLE_PEPPER,
        env.AUTH_TOKEN_SIGNING_SECRET,
        env.SUPABASE_SECRET_KEY,
        env.BREVO_API_KEY,
        env.BREVO_WEBHOOK_PATH_TOKEN_CURRENT,
        env.BREVO_WEBHOOK_PATH_TOKEN_PREVIOUS,
        env.BREVO_WEBHOOK_SECRET_CURRENT,
        env.BREVO_WEBHOOK_SECRET_PREVIOUS,
        env.R2_SECRET_ACCESS_KEY,
      ],
      context,
    );
    if (
      env.INFLUX_API_INTERNAL_SECRET_WEB ===
      env.INFLUX_API_INTERNAL_SECRET_BACKOFFICE
    ) {
      context.addIssue({
        code: "custom",
        path: ["INFLUX_API_INTERNAL_SECRET_BACKOFFICE"],
        message: "must differ from INFLUX_API_INTERNAL_SECRET_WEB",
      });
    }
    // One secret, one use: a pepper equal to a relay secret would be known to the fronts.
    if (
      env.AUTH_THROTTLE_PEPPER === env.INFLUX_API_INTERNAL_SECRET_WEB ||
      env.AUTH_THROTTLE_PEPPER === env.INFLUX_API_INTERNAL_SECRET_BACKOFFICE
    ) {
      context.addIssue({
        code: "custom",
        path: ["AUTH_THROTTLE_PEPPER"],
        message: "must differ from the internal secrets",
      });
    }
    // EC-24: the signing key of the short tokens is used for nothing else. Equal to the pepper, a
    // leaked throttle digest would help forge a token; equal to a relay secret, a front would sign.
    if (
      env.AUTH_TOKEN_SIGNING_SECRET === env.AUTH_THROTTLE_PEPPER ||
      env.AUTH_TOKEN_SIGNING_SECRET === env.INFLUX_API_INTERNAL_SECRET_WEB ||
      env.AUTH_TOKEN_SIGNING_SECRET ===
        env.INFLUX_API_INTERNAL_SECRET_BACKOFFICE
    ) {
      context.addIssue({
        code: "custom",
        path: ["AUTH_TOKEN_SIGNING_SECRET"],
        message:
          "must differ from AUTH_THROTTLE_PEPPER and from the internal secrets",
      });
    }
    // l4h/modele.md §2: the key of the contact warning tokens signs nothing else, and no front may hold it.
    if (
      env.MESSAGE_WARNING_KEY === env.AUTH_TOKEN_SIGNING_SECRET ||
      env.MESSAGE_WARNING_KEY === env.AUTH_THROTTLE_PEPPER ||
      env.MESSAGE_WARNING_KEY === env.INFLUX_API_INTERNAL_SECRET_WEB ||
      env.MESSAGE_WARNING_KEY === env.INFLUX_API_INTERNAL_SECRET_BACKOFFICE
    ) {
      context.addIssue({
        code: "custom",
        path: ["MESSAGE_WARNING_KEY"],
        message:
          "must differ from AUTH_TOKEN_SIGNING_SECRET, AUTH_THROTTLE_PEPPER and the internal secrets",
      });
    }
    // Each surface is told apart by its origin: the backoffice is a host of its own (D12).
    if (env.INFLUX_PUBLIC_SITE_URL === env.INFLUX_PUBLIC_BACKOFFICE_URL) {
      context.addIssue({
        code: "custom",
        path: ["INFLUX_PUBLIC_BACKOFFICE_URL"],
        message: "must differ from INFLUX_PUBLIC_SITE_URL",
      });
    }
    if (isDeployedEnvironment(env.INFLUX_ENV)) {
      for (const variable of [
        "SUPABASE_URL",
        "INFLUX_PUBLIC_SITE_URL",
        "INFLUX_PUBLIC_BACKOFFICE_URL",
      ] as const) {
        if (!env[variable].startsWith("https://")) {
          context.addIssue({
            code: "custom",
            path: [variable],
            message: "must be an https origin in a deployed environment",
          });
        }
      }
    }
  })
  .transform((env): ApiConfig => ({
    environment: env.INFLUX_ENV,
    version: env.RAILWAY_GIT_COMMIT_SHA ?? LOCAL_VERSION,
    instance: env.RAILWAY_REPLICA_ID ?? LOCAL_VERSION,
    brevo: {
      mode: env.BREVO_MODE,
      testRecipients: env.BREVO_TEST_RECIPIENTS,
    },
    port: env.PORT,
    brevoTransport: {
      apiKey: env.BREVO_API_KEY ?? null,
      baseUrl: env.BREVO_API_BASE_URL,
      senderTransactional: env.BREVO_SENDER_TRANSACTIONAL ?? null,
    },
    publicOrigins: {
      web: env.INFLUX_PUBLIC_SITE_URL,
      backoffice: env.INFLUX_PUBLIC_BACKOFFICE_URL,
    },
    authThrottlePepper: env.AUTH_THROTTLE_PEPPER,
    authTokenSigningSecret: env.AUTH_TOKEN_SIGNING_SECRET,
    messageWarningKey: env.MESSAGE_WARNING_KEY,
    supabase: {
      url: env.SUPABASE_URL,
      secretKey: env.SUPABASE_SECRET_KEY,
    },
    database: {
      app: databaseConnection(env, "DATABASE_URL"),
      auth: databaseConnection(env, "AUTH_DATABASE_URL"),
      ops: databaseConnection(env, "OPS_DATABASE_URL"),
    },
    internalSecrets: {
      web: env.INFLUX_API_INTERNAL_SECRET_WEB,
      backoffice: env.INFLUX_API_INTERNAL_SECRET_BACKOFFICE,
    },
    brevoWebhook: {
      pathTokens: presentValues(
        env.BREVO_WEBHOOK_PATH_TOKEN_CURRENT,
        env.BREVO_WEBHOOK_PATH_TOKEN_PREVIOUS,
      ),
      headerTokens: presentValues(
        env.BREVO_WEBHOOK_SECRET_CURRENT,
        env.BREVO_WEBHOOK_SECRET_PREVIOUS,
      ),
    },
    alerting: alertingOf(env),
    r2: requiredR2ConfigOf(env),
    social: socialConfigOf(env),
  }));

function presentValues(...values: (string | undefined)[]): string[] {
  return values.filter((value): value is string => value !== undefined);
}

/** A Brevo list id (D68): a positive integer, absent when unset or empty. */
const brevoId = z.preprocess(
  emptyAsAbsent,
  z.coerce
    .number({ error: "must be a Brevo id" })
    .int({ error: "must be a Brevo id" })
    .positive({ error: "must be a Brevo id" })
    .optional(),
);

const brevoIdShape = Object.fromEntries(
  Object.keys(BREVO_ID_VARIABLES).map((variable) => [variable, brevoId]),
) as Record<BrevoIdVariable, typeof brevoId>;

const withdrawnTemplateShape = Object.fromEntries(
  WITHDRAWN_BREVO_TEMPLATE_VARIABLES.map((variable) => [
    variable,
    optionalText,
  ]),
) as Record<
  (typeof WITHDRAWN_BREVO_TEMPLATE_VARIABLES)[number],
  typeof optionalText
>;

function brevoIdsOf(
  env: Partial<Record<BrevoIdVariable, number | undefined>>,
): BrevoIdsFromEnvironment {
  const listIds: Record<string, number> = {};
  for (const [variable, key] of Object.entries(BREVO_ID_VARIABLES)) {
    const value = env[variable as BrevoIdVariable];
    if (value !== undefined) {
      listIds[key] = value;
    }
  }
  return { listIds };
}

const optionalOrigin = z.preprocess(emptyAsAbsent, publicOrigin.optional());

/** The three targets of the probe, all or none (02 §20.5). */
const PROBE_VARIABLES = [
  "INFLUX_PUBLIC_SITE_URL",
  "INFLUX_PUBLIC_BACKOFFICE_URL",
  "INFLUX_API_INTERNAL_URL",
] as const;

/**
 * D70: a deployed worker probes (an unprobed site is down unnoticed); the two public origins are
 * https there, the api is reached on the private network (http, 02 §12.1). In development, the
 * three go together or not at all.
 */
function checkProbeOrigins(
  env: { INFLUX_ENV: InfluxEnvironment } & Partial<
    Record<(typeof PROBE_VARIABLES)[number], string>
  >,
  context: z.RefinementCtx,
): void {
  const isDeployed = isDeployedEnvironment(env.INFLUX_ENV);
  const anySet = PROBE_VARIABLES.some(
    (variable) => env[variable] !== undefined,
  );
  for (const variable of PROBE_VARIABLES) {
    if (env[variable] === undefined && (isDeployed || anySet)) {
      context.addIssue({
        code: "custom",
        path: [variable],
        message: isDeployed
          ? "is required in a deployed environment (the probe, 02 §20.5)"
          : "is required with the other targets of the probe",
      });
    }
  }
  if (isDeployed) {
    for (const variable of [
      "INFLUX_PUBLIC_SITE_URL",
      "INFLUX_PUBLIC_BACKOFFICE_URL",
    ] as const) {
      if (env[variable]?.startsWith("http://") === true) {
        context.addIssue({
          code: "custom",
          path: [variable],
          message: "must be an https origin in a deployed environment",
        });
      }
    }
  }
  if (
    env.INFLUX_PUBLIC_SITE_URL !== undefined &&
    env.INFLUX_PUBLIC_SITE_URL === env.INFLUX_PUBLIC_BACKOFFICE_URL
  ) {
    context.addIssue({
      code: "custom",
      path: ["INFLUX_PUBLIC_BACKOFFICE_URL"],
      message: "must differ from INFLUX_PUBLIC_SITE_URL",
    });
  }
}

export const workerEnvSchema = z
  .object({
    ...baseEnvShape,
    SYNC_MODE: z.preprocess(
      emptyAsAbsent,
      z
        .enum(SYNC_MODES, { error: "must be live or dry_run" })
        .default("dry_run"),
    ),
    NON_PRODUCTION_RECIPIENT_ALLOWLIST: commaSeparated(
      z.string().regex(/^[a-z0-9.-]+\.[a-z]{2,}$/i, {
        message: "must list e-mail domains",
      }),
    ),
    ...brevoTransportShape,
    BREVO_SUPPRESSION_LIST_ID: z.preprocess(
      emptyAsAbsent,
      z.coerce
        .number({ error: "must be a Brevo list id" })
        .int({ error: "must be a Brevo list id" })
        .positive({ error: "must be a Brevo list id" })
        .optional(),
    ),
    ...brevoIdShape,
    ...withdrawnTemplateShape,
    APOLLO_API_KEY: optionalText,
    SUPABASE_URL: z.preprocess(emptyAsAbsent, supabaseUrl.optional()),
    SUPABASE_SECRET_KEY: z.preprocess(
      emptyAsAbsent,
      supabaseSecretKey.optional(),
    ),
    ...r2EnvShape,
    ...socialEnvShape,
    // Read only to be refused on Railway: the webhook secrets are the api service's alone.
    ...brevoWebhookShape,
    ...databaseEnvShape,
    ...alertingEnvShape,
    ...auditHeadEnvShape,
    // 02 §20.5: the targets of the probe, by the way a visitor reaches them (web, backoffice) and
    // by the private network (api).
    INFLUX_PUBLIC_SITE_URL: optionalOrigin,
    INFLUX_PUBLIC_BACKOFFICE_URL: optionalOrigin,
    INFLUX_API_INTERNAL_URL: optionalOrigin,
  })
  .superRefine((env, context) => {
    checkBrevoMode(env, context);
    checkBrevoTransport(env, context);
    checkAlertRecipients(env, context);
    checkProbeOrigins(env, context);
    for (const variable of WITHDRAWN_BREVO_TEMPLATE_VARIABLES) {
      if (env[variable] !== undefined) {
        context.addIssue({
          code: "custom",
          path: [variable],
          message:
            "is no longer read (D69: the e-mails are written by INFLUXX, remove it)",
        });
      }
    }
    // Skill env-secrets (porteurs): never on the worker service. Locally, both processes read the
    // same apps/api/.env.local, as for the database variables (EC-20 point 4).
    if (env.RAILWAY_ENVIRONMENT_NAME !== undefined) {
      for (const variable of BREVO_WEBHOOK_VARIABLES) {
        if (env[variable] !== undefined) {
          context.addIssue({
            code: "custom",
            path: [variable],
            message: "belongs to the api service only",
          });
        }
      }
    }
    if (
      env.APOLLO_API_KEY !== undefined &&
      holdsPlaceholder(env.APOLLO_API_KEY)
    ) {
      context.addIssue({
        code: "custom",
        path: ["APOLLO_API_KEY"],
        message: `must not contain the ${PLACEHOLDER} placeholder`,
      });
    }
    checkDatabaseVariables(
      env,
      WORKER_DATABASE_VARIABLES,
      context,
      WORKER_OPTIONAL_DATABASE_VARIABLES,
    );
    const isDeployed = isDeployedEnvironment(env.INFLUX_ENV);
    // 21 §5.8, J8 commit 8: the execution of the "mes données" requests is a gate of any deployed
    // environment (D70: staging requires what production requires).
    if (isDeployed && env.PRIVACY_DATABASE_URL === undefined) {
      context.addIssue({
        code: "custom",
        path: ["PRIVACY_DATABASE_URL"],
        message:
          "is required in a deployed environment (execution of the data subject requests)",
      });
    }
    // 04 §9: the purge of GoTrue needs both; deployed, it must run (D43, 02 §18.5).
    for (const [variable, other] of [
      ["SUPABASE_URL", "SUPABASE_SECRET_KEY"],
      ["SUPABASE_SECRET_KEY", "SUPABASE_URL"],
    ] as const) {
      if (
        env[variable] === undefined &&
        (isDeployed || env[other] !== undefined)
      ) {
        context.addIssue({
          code: "custom",
          path: [variable],
          message: isDeployed
            ? "is required in a deployed environment (purge of the GoTrue users without an account)"
            : `is required with ${other}`,
        });
      }
    }
    if (
      isDeployed &&
      env.SUPABASE_URL !== undefined &&
      !env.SUPABASE_URL.startsWith("https://")
    ) {
      context.addIssue({
        code: "custom",
        path: ["SUPABASE_URL"],
        message: "must be an https origin in a deployed environment",
      });
    }
    // 02 §12.4: a silently mute deployed environment is as serious as a real send from a test.
    if (env.SYNC_MODE !== "live" && isDeployed) {
      context.addIssue({
        code: "custom",
        path: ["SYNC_MODE"],
        message: "must be live in a deployed environment",
      });
    }
    if (isDeployed && env.NON_PRODUCTION_RECIPIENT_ALLOWLIST.length > 0) {
      context.addIssue({
        code: "custom",
        path: ["NON_PRODUCTION_RECIPIENT_ALLOWLIST"],
        message: "is refused in a deployed environment (development only)",
      });
    }
    if (
      env.SYNC_MODE === "live" &&
      !isDeployed &&
      env.NON_PRODUCTION_RECIPIENT_ALLOWLIST.length === 0
    ) {
      context.addIssue({
        code: "custom",
        path: ["NON_PRODUCTION_RECIPIENT_ALLOWLIST"],
        message: "is required when SYNC_MODE is live in development",
      });
    }
    checkR2Config(
      env,
      {
        requiredInDevelopment: false,
        otherSecrets: [
          env.SUPABASE_SECRET_KEY,
          env.BREVO_API_KEY,
          env.APOLLO_API_KEY,
          env.YOUTUBE_OAUTH_CLIENT_SECRET,
          ...socialKeyringSecretCandidates(env.SOCIAL_TOKEN_ENCRYPTION_KEYS),
        ],
      },
      context,
    );
    checkSocialConfig(
      env,
      [
        env.SUPABASE_SECRET_KEY,
        env.BREVO_API_KEY,
        env.APOLLO_API_KEY,
        env.R2_SECRET_ACCESS_KEY,
      ],
      context,
    );
  })
  .transform((env): WorkerConfig => ({
    environment: env.INFLUX_ENV,
    version: env.RAILWAY_GIT_COMMIT_SHA ?? LOCAL_VERSION,
    instance: env.RAILWAY_REPLICA_ID ?? LOCAL_VERSION,
    brevo: {
      mode: env.BREVO_MODE,
      testRecipients: env.BREVO_TEST_RECIPIENTS,
    },
    brevoTransport: {
      apiKey: env.BREVO_API_KEY ?? null,
      baseUrl: env.BREVO_API_BASE_URL,
      senderTransactional: env.BREVO_SENDER_TRANSACTIONAL ?? null,
      suppressionListId: env.BREVO_SUPPRESSION_LIST_ID ?? null,
    },
    brevoIds: brevoIdsOf(env),
    apollo: {
      apiKey: env.APOLLO_API_KEY ?? null,
      baseUrl: APOLLO_OFFICIAL_BASE_URL,
    },
    database: {
      worker: databaseConnection(env, "WORKER_DATABASE_URL"),
      privacy:
        env.PRIVACY_DATABASE_URL === undefined
          ? null
          : databaseConnection(env, "PRIVACY_DATABASE_URL"),
    },
    supabase:
      env.SUPABASE_URL !== undefined && env.SUPABASE_SECRET_KEY !== undefined
        ? { url: env.SUPABASE_URL, secretKey: env.SUPABASE_SECRET_KEY }
        : null,
    sync: {
      mode: env.SYNC_MODE,
      recipientFilter: isDeployedEnvironment(env.INFLUX_ENV)
        ? { kind: "unrestricted" }
        : {
            kind: "allowlist",
            domains: env.NON_PRODUCTION_RECIPIENT_ALLOWLIST,
          },
      keyRequired: isDeployedEnvironment(env.INFLUX_ENV),
    },
    settingsRequiredAtStart: isDeployedEnvironment(env.INFLUX_ENV),
    probe:
      env.INFLUX_PUBLIC_SITE_URL !== undefined &&
      env.INFLUX_PUBLIC_BACKOFFICE_URL !== undefined &&
      env.INFLUX_API_INTERNAL_URL !== undefined
        ? {
            web: env.INFLUX_PUBLIC_SITE_URL,
            backoffice: env.INFLUX_PUBLIC_BACKOFFICE_URL,
            api: env.INFLUX_API_INTERNAL_URL,
          }
        : null,
    alerting: alertingOf(env),
    auditHead: auditHeadOf(env),
    r2: r2ConfigOf(env),
    social: socialConfigOf(env),
  }));

/** Refusal to start. Its message names variables and rules, never a value. */
export class ConfigError extends Error {
  readonly issues: readonly string[];

  constructor(service: string, issues: readonly string[]) {
    super(`Invalid ${service} configuration: ${issues.join("; ")}`);
    this.name = "ConfigError";
    this.issues = issues;
  }
}

export type Environment = Readonly<Record<string, string | undefined>>;

function parseEnvironment<Config>(
  service: string,
  schema: z.ZodType<Config>,
  env: Environment,
): Config {
  const result = schema.safeParse(env);
  if (!result.success) {
    throw new ConfigError(
      service,
      result.error.issues.map(
        (issue) => `${issue.path.map(String).join(".")} ${issue.message}`,
      ),
    );
  }
  return result.data;
}

export function parseApiEnvironment(env: Environment): ApiConfig {
  return parseEnvironment("api", apiEnvSchema, env);
}

export function parseWorkerEnvironment(env: Environment): WorkerConfig {
  return parseEnvironment("worker", workerEnvSchema, env);
}
