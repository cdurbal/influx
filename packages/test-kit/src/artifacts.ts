// T11 on build artifacts (docs/mvp/03-matrice-des-droits-et-rls.md §8, docs/mvp/18 §3 T11,
// docs/mvp/21-plan-de-developpement.md §4, J1-H). Run after `next build`, by the
// `test:artifacts` script of each front.
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { listFiles, relativePath } from "./guards.ts";

/** Names that must never appear in code shipped to the browser (`.next/static`). */
export const BROWSER_FORBIDDEN_NAMES: readonly string[] = [
  "SUPABASE_",
  "BREVO_",
  "APOLLO_",
  "SERVICE_ROLE",
  // Former name, kept so that a revived one is still caught (EC-24).
  "SESSION_COOKIE_SECRET",
  // J3 commit 4 (skill env-secrets, CI-2), then commit 7, which replaces SESSION_COOKIE_SECRET
  // (03 T11, EC-24).
  "AUTH_THROTTLE_PEPPER",
  "AUTH_TOKEN_SIGNING_SECRET",
  "MESSAGE_WARNING_KEY",
  // The prefix of a Supabase secret key VALUE (EC-46): a key read on the wrong side is caught
  // even under another variable name.
  "sb_secret_",
  "DATABASE_URL",
  "INFLUX_API_INTERNAL_",
  // R2 credentials and bucket config (23 RG14, T11.1): never shipped to the browser.
  "R2_",
];

/** Three base64url segments, the first two starting like a JSON object ("eyJ" encodes '{"'). */
export const JWT_PATTERN = /eyJ[\w-]{8,}\.eyJ[\w-]{8,}\.[\w-]{8,}/;

/** A Postgres connection string with credentials (anything before an "@"). */
export const POSTGRES_URL_PATTERN = /postgres(?:ql)?:\/\/[^\s"'`<>]*@/;

/**
 * The VALUE of a secret, whatever the variable that held it (J9 commit 7, T11): a JWT, a Postgres
 * connection string with credentials, a Supabase secret key (EC-46), a Brevo key (`xkeysib-` then
 * hexadecimal). Apollo keys have no prefix: their name is caught in the browser bundles
 * (BROWSER_FORBIDDEN_NAMES), their value cannot be.
 */
export const SECRET_VALUE_PATTERNS: Readonly<Record<string, RegExp>> = {
  "JWT-like string": JWT_PATTERN,
  "Postgres connection string": POSTGRES_URL_PATTERN,
  "Supabase secret key": /sb_secret_[A-Za-z0-9_-]{16,}/,
  "Brevo key": /xkeysib-[0-9a-f]{32,}/,
};

/** One finding per file and secret value pattern found in it. */
export function scanSecretValues(
  files: readonly string[],
  root: string,
): string[] {
  return files.flatMap((file) => {
    // latin1 maps every byte to one character: binary files are read safely.
    const content = readFileSync(file, "latin1");
    return Object.entries(SECRET_VALUE_PATTERNS).flatMap(([label, pattern]) =>
      pattern.test(content) ? [`${relativePath(root, file)}: ${label}`] : [],
    );
  });
}

/**
 * Scans the `.next` directory of a front after its build. Returns one finding per offending
 * file and rule; an empty list means T11 holds. Throws when the build output is missing, so that
 * a skipped build can never pass for a clean one.
 */
export function scanBuildArtifacts(nextDirectory: string): string[] {
  const staticDirectory = path.join(nextDirectory, "static");
  if (!existsSync(staticDirectory)) {
    throw new Error(
      `No build output in ${nextDirectory}: run the build before test:artifacts.`,
    );
  }
  const root = path.dirname(nextDirectory);
  const findings: string[] = [];

  for (const file of listFiles(staticDirectory)) {
    // latin1 maps every byte to one character: binary files are read safely.
    const content = readFileSync(file, "latin1");
    for (const name of BROWSER_FORBIDDEN_NAMES) {
      if (content.includes(name)) {
        findings.push(`${relativePath(root, file)}: server name ${name}`);
      }
    }
  }

  findings.push(...scanSecretValues(listFiles(nextDirectory), root));
  return findings;
}

/**
 * The stylesheets a front serves, as built: every `.css` of `.next/static`, joined (G3i b). Throws
 * when there is none, so that a skipped build can never pass for a clean one.
 */
export function readBuiltStylesheets(nextDirectory: string): string {
  const staticDirectory = path.join(nextDirectory, "static");
  const sheets = existsSync(staticDirectory)
    ? listFiles(staticDirectory).filter((file) => file.endsWith(".css"))
    : [];
  if (sheets.length === 0) {
    throw new Error(
      `No built stylesheet in ${staticDirectory}: run the build before test:artifacts.`,
    );
  }
  return sheets.map((file) => readFileSync(file, "utf8")).join("\n");
}

/** The name of the component state board in a route, a file or a manifest (RUA-05). */
export const STATE_BOARD_ROUTE = "state-board";

/** The attribute the page of the board carries on its root: the mark of its modules in a bundle. */
export const STATE_BOARD_MARKER = "data-state-board";

/**
 * RUA-T8 (jalons/rua/modele-archi.md §6): what a build holds of the component state board, which a
 * deployed build must not hold at all. One finding per file whose path names the board, whose
 * content carries its marker, or, for a manifest, names its route. `.next/cache` is the build's
 * own working memory, kept from one build to the next and never served: it is left out, so that a
 * workstation that built once with the board open can still check a build without it. Throws when
 * the build output is missing, so that a skipped build can never pass for a clean one.
 */
export function findStateBoardInBuild(nextDirectory: string): string[] {
  if (!existsSync(path.join(nextDirectory, "static"))) {
    throw new Error(
      `No build output in ${nextDirectory}: run the build before test:artifacts.`,
    );
  }
  const root = path.dirname(nextDirectory);
  const cacheDirectory = path.join(nextDirectory, "cache") + path.sep;
  const findings: string[] = [];
  for (const file of listFiles(nextDirectory)) {
    if (file.startsWith(cacheDirectory)) continue;
    const where = relativePath(root, file);
    if (path.relative(nextDirectory, file).includes(STATE_BOARD_ROUTE)) {
      findings.push(`${where}: a path of the state board`);
    }
    // latin1 maps every byte to one character: binary files are read safely.
    const content = readFileSync(file, "latin1");
    if (content.includes(STATE_BOARD_MARKER)) {
      findings.push(`${where}: the marker ${STATE_BOARD_MARKER}`);
    } else if (
      /manifest[^\\/]*\.json$/.test(file) &&
      content.includes(STATE_BOARD_ROUTE)
    ) {
      findings.push(`${where}: the route ${STATE_BOARD_ROUTE} in a manifest`);
    }
  }
  return findings;
}

/**
 * The files apps/api runs, its third deployed artifact (J9 commit 7, T11): apps/api has no build,
 * Railway runs its sources with Node (deploy/railway/api.json, worker.json). Its code, its legal
 * texts, its operator scripts, the contracts it imports, the deployment files. Not the tests,
 * whose fake values are deliberate. Relative to the repository root.
 */
export const API_RUNTIME_DIRECTORIES: readonly string[] = [
  "apps/api/src",
  "apps/api/legal",
  "apps/api/scripts",
  "packages/contracts/src",
  "deploy",
];

/** T11 on the runtime files of apps/api: no secret value, whatever its variable. */
export function scanApiRuntimeFiles(repositoryRoot: string): string[] {
  const files = API_RUNTIME_DIRECTORIES.flatMap((directory) => {
    const absolute = path.join(repositoryRoot, directory);
    if (!existsSync(absolute)) {
      throw new Error(`Missing runtime directory ${directory}.`);
    }
    return listFiles(absolute);
  });
  return scanSecretValues(files, repositoryRoot);
}
