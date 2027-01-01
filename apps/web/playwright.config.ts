// The browser journeys of the J5 (docs/mvp/21 §J5 "Tests"; archives/jalons/j5-fiche.md, commit 6): the two
// nominal sign-ups, one per door, and the D66 rules that only a real browser shows (reload, change
// of language, the resume that gives up); since J7 "mon compte", since J8 the backoffice v0
// (e2e/backoffice.spec.ts). Everything runs on the loopback, against the local Supabase stack: the
// Brevo double receives the codes (16 RG148), no worker runs (the queue stays as the journeys
// leave it), no external service is ever called.
// Six servers, started here and stopped at the end, never reused: a server already on one of
// these ports is an error, not a shortcut (its configuration would not be this one).
// - The Brevo double, whose `GET /messages` is the members' inbox.
// - The social API double (SAE-08; Google OAuth, YouTube Data and Analytics, loopback only), towards
//   which apps/api talks as `live` YouTube (YOUTUBE_API_BASE_URL, development only). Still no worker
//   process: a test calls one sync turn itself (e2e/support/social.ts).
// - The S3 double of the images.
// - apps/api, from its sources, as `development` (02 §12.4, D70) in `redirect` mode towards the
//   double: only the addresses of e2e/support/mailboxes.ts receive a code (verrou 3). No env file
//   is ever loaded (16 RG148). The local stack's secret key is
//   read by e2e/start-api.ts from the Supabase CLI, never from a file.
// - apps/web and apps/backoffice, built then started (CI: started only, the `e2e` job of ci.yml
//   has just built them).
// The secrets below are fake values for this run only, like those of apps/api/tests/helpers.ts.
import { defineConfig, devices } from "@playwright/test";
import { randomUUID } from "node:crypto";
import {
  SOCIAL_API_DOUBLE_DEFAULT_CLIENT_ID,
  SOCIAL_API_DOUBLE_DEFAULT_CLIENT_SECRET,
} from "@influx/test-kit/social-api-double";
import { E2E_RUN_VARIABLE, mailboxAddresses } from "./e2e/support/mailboxes";
import {
  API_ORIGIN,
  API_PORT,
  BACKOFFICE_ORIGIN,
  BACKOFFICE_PORT,
  DOUBLE_ORIGIN,
  DOUBLE_PORT,
  S3_DOUBLE_ACCESS_KEY_ID,
  S3_DOUBLE_ORIGIN,
  S3_DOUBLE_PORT,
  S3_DOUBLE_SECRET_ACCESS_KEY,
  SOCIAL_DOUBLE_ORIGIN,
  SOCIAL_E2E_KEYRING,
  SOCIAL_DOUBLE_PORT,
  WEB_ORIGIN,
  WEB_PORT,
} from "./e2e/support/servers";

const WEB_SECRET = "e2e-web-internal-secret-0123456789abcdef";
const BACKOFFICE_SECRET = "e2e-backoffice-internal-secret-0123456789";

// One identifier per run, read again by the workers (they inherit this environment): the
// addresses of a run are new, whatever the runs before it left in the local stack.
process.env[E2E_RUN_VARIABLE] ??= randomUUID().slice(0, 8);

const SERVER_TIMEOUT_MS = 240_000;

// L2C-14a: the merge job of ci.yml runs TK3.1 alone (`--project=charter-headings --no-deps`) on the
// surveys of both shards, which it names here: no stack and no server then, and the surveys are put
// back by e2e/restore-headings.ts. Unset everywhere else, locally and in the shards.
const HEADINGS_FROM = process.env.E2E_HEADINGS_FROM;

// RUA-03 (jalons/rua/modele-archi.md §5; 22-refonte-ux-ui/05 §3): the mockup comparison tool, a
// project that exists only under E2E_VISUAL, then alone. `mockup`: the frozen mockups compared with
// themselves, from the disk, with no stack, no server and no global setup. `app` (RUB and after): the
// couples of e2e/support/visual/couples.ts (e2e/visual/app.spec.ts alone), against the servers of the
// ordinary mode and the local stack. Local only:
//   E2E_VISUAL=mockup pnpm --filter @influx/web exec playwright test
//   cd apps/web && node ../../packages/test-kit/scripts/check-case-floors.ts e2e/visual/case-floors.ts test-results/e2e-report.json
//   E2E_VISUAL=app pnpm --filter @influx/web exec playwright test
//   cd apps/web && node ../../packages/test-kit/scripts/check-case-floors.ts e2e/visual/app-case-floors.ts test-results/e2e-report.json
// Unset (CI, `pnpm test:e2e`), the project does not exist and "chromium" ignores e2e/visual/.
const VISUAL = process.env.E2E_VISUAL;
if (VISUAL !== undefined && VISUAL !== "mockup" && VISUAL !== "app") {
  throw new Error(`E2E_VISUAL is "mockup" or "app", not "${VISUAL}"`);
}
const NO_SERVER = HEADINGS_FROM !== undefined || VISUAL === "mockup";

// SAET-1: the files of the "social" project (below), and only them.
const SOCIAL_JOURNEYS =
  /(?:^|\/)social-(?:double|screens|scores-screens|scores-journey|consent-journey)\.spec\.ts$/;

export default defineConfig({
  testDir: "e2e",
  globalSetup:
    VISUAL === "mockup"
      ? undefined
      : HEADINGS_FROM === undefined
        ? "./e2e/global-setup.ts"
        : "./e2e/restore-headings.ts",
  // RUA-03: the reference of N3 is the mockup's capture, written by the test itself under
  // test-results/ (emptied by each run, ignored by Git); never updated, `-u` stops the tool.
  ...(VISUAL === undefined
    ? {}
    : {
        snapshotPathTemplate:
          "{testDir}/../test-results/visual-reference/{testFilePath}/{arg}{ext}",
        updateSnapshots: "none" as const,
      }),
  // A journey waits for real servers (the code floor of 1 s, GoTrue, a 10 s countdown).
  timeout: 60_000,
  expect: { timeout: 10_000 },
  // Never retried: a retry would hide a flaky journey, and its address is already signed up.
  retries: 0,
  // J8T-8: two workers, but e2e/backoffice.spec.ts is serial and the only file that seeds an admin
  // (its degraded dual control deactivates every other admin for a while). A new file that needs
  // an admin joins it, never a file of its own; and no other job ever shares this local stack
  // while the journeys run (ci.yml: the `e2e` job starts a stack of its own).
  workers: 2,
  forbidOnly: process.env.CI !== undefined,
  // J8T-6: the JSON report is read after the run by the floor of executed tests (e2e/case-floors.ts,
  // `pnpm test:e2e`). Written at the end of the run, after Playwright emptied test-results/.
  reporter: [
    [process.env.CI !== undefined ? "list" : "dot"],
    ["json", { outputFile: "test-results/e2e-report.json" }],
  ],
  use: {
    baseURL: WEB_ORIGIN,
    trace: "retain-on-failure",
    // RUG-fix-16: the zone of the browser context, forced only to prove that a delay the screen counts from the
    // browser's civil day is expected from that same day: E2E_TIMEZONE_ID=Etc/GMT+12 (a day behind UTC from 00:00 to
    // 12:00 UTC) or Pacific/Kiritimati (a day ahead from 10:00 UTC). Unset, the zone of the host, as before.
    timezoneId: process.env.E2E_TIMEZONE_ID,
  },
  // TK3.1 (D75; 18 §12.6) reads what the axe passes of "chromium" and "social" recorded: a project of
  // its own, run once they all passed. Its spec navigates nowhere.
  // SAET-1: "social" holds the three files that share the social API double (one port) and the queue
  // of the sync (a turn claims every job due): one worker for the project, so they never run at the
  // same time, while "chromium" keeps its two. No `dependencies` on "chromium": a project that another
  // selected project depends on is never split by `--shard` (ci.yml runs both, `--project=chromium
  // --project=social`), and a dependency runs whole, even for a single file named on the command line.
  // What "chromium" may see of them while they run, the YouTube kill-switch they turn on, is
  // harmless (expectNoTypedLink, e2e/support/screen-guards.ts) and turned off again by each file.
  projects:
    VISUAL !== undefined
      ? [
          {
            name: "visual",
            // `mockup` ignores app.spec.ts, `app` runs it alone (archives/jalons/rub/modele-archi.md §6).
            testMatch:
              VISUAL === "app"
                ? /visual\/app\.spec\.ts$/
                : /visual\/(?!app\.spec\.ts$)[^/]*\.spec\.ts$/,
            use: {
              ...devices["Desktop Chrome"],
              locale: "fr-FR",
              reducedMotion: "reduce",
            },
          },
        ]
      : [
          {
            name: "chromium",
            use: { ...devices["Desktop Chrome"] },
            testIgnore: [
              /charter-headings\.spec\.ts$/,
              /visual\//,
              SOCIAL_JOURNEYS,
            ],
          },
          {
            name: "social",
            testMatch: SOCIAL_JOURNEYS,
            workers: 1,
            use: { ...devices["Desktop Chrome"] },
          },
          {
            name: "charter-headings",
            testMatch: /charter-headings\.spec\.ts$/,
            dependencies: ["chromium", "social"],
          },
        ],
  webServer: NO_SERVER
    ? []
    : [
        {
          command: "node ../../packages/test-kit/scripts/brevo-double.ts",
          url: `${DOUBLE_ORIGIN}/messages`,
          env: { BREVO_DOUBLE_PORT: String(DOUBLE_PORT) },
          reuseExistingServer: false,
          timeout: SERVER_TIMEOUT_MS,
        },
        {
          command: "node ../../packages/test-kit/scripts/s3-double.ts",
          url: `${S3_DOUBLE_ORIGIN}/_double/state`,
          env: {
            S3_DOUBLE_PORT: String(S3_DOUBLE_PORT),
            S3_DOUBLE_ACCESS_KEY_ID,
            S3_DOUBLE_SECRET_ACCESS_KEY,
          },
          reuseExistingServer: false,
          timeout: SERVER_TIMEOUT_MS,
        },
        {
          command: "node ../../packages/test-kit/scripts/social-api-double.ts",
          url: `${SOCIAL_DOUBLE_ORIGIN}/_double/state`,
          env: { SOCIAL_API_DOUBLE_PORT: String(SOCIAL_DOUBLE_PORT) },
          reuseExistingServer: false,
          timeout: SERVER_TIMEOUT_MS,
        },
        {
          command: "node e2e/start-api.ts",
          url: `${API_ORIGIN}/health`,
          env: {
            INFLUX_ENV: "development",
            PORT: String(API_PORT),
            INFLUX_API_INTERNAL_SECRET_WEB: WEB_SECRET,
            INFLUX_API_INTERNAL_SECRET_BACKOFFICE: BACKOFFICE_SECRET,
            INFLUX_PUBLIC_SITE_URL: WEB_ORIGIN,
            INFLUX_PUBLIC_BACKOFFICE_URL: BACKOFFICE_ORIGIN,
            AUTH_THROTTLE_PEPPER: "e2e-throttle-pepper-0123456789abcdef0123",
            AUTH_TOKEN_SIGNING_SECRET:
              "e2e-token-signing-secret-0123456789abcd",
            MESSAGE_WARNING_KEY: "e2e-message-warning-key-0123456789abcd",
            BREVO_MODE: "redirect",
            BREVO_API_BASE_URL: `${DOUBLE_ORIGIN}/v3`,
            BREVO_API_KEY: "e2e-brevo-double-key",
            BREVO_SENDER_TRANSACTIONAL: "codes@e2e.example.test",
            BREVO_TEST_RECIPIENTS: mailboxAddresses().join(","),
            R2_ENDPOINT: S3_DOUBLE_ORIGIN,
            R2_ACCESS_KEY_ID: S3_DOUBLE_ACCESS_KEY_ID,
            R2_SECRET_ACCESS_KEY: S3_DOUBLE_SECRET_ACCESS_KEY,
            R2_BUCKET_PREFIX: "e2e-",
            SOCIAL_YOUTUBE_MODE: "live",
            SOCIAL_TOKEN_ENCRYPTION_KEYS: SOCIAL_E2E_KEYRING,
            YOUTUBE_OAUTH_CLIENT_ID: SOCIAL_API_DOUBLE_DEFAULT_CLIENT_ID,
            YOUTUBE_OAUTH_CLIENT_SECRET:
              SOCIAL_API_DOUBLE_DEFAULT_CLIENT_SECRET,
            YOUTUBE_API_BASE_URL: SOCIAL_DOUBLE_ORIGIN,
          },
          reuseExistingServer: false,
          timeout: SERVER_TIMEOUT_MS,
        },
        {
          command:
            process.env.CI !== undefined
              ? `pnpm exec next start -H 127.0.0.1 -p ${WEB_PORT}`
              : `pnpm exec next build && pnpm exec next start -H 127.0.0.1 -p ${WEB_PORT}`,
          url: `${WEB_ORIGIN}/fr/connexion`,
          env: {
            INFLUX_ENV: "development",
            // RUA-05: the component state board (e2e/state-board.spec.ts) is a page extension of
            // the BUILD, open only with this flag in development (src/config/state-board.ts). The
            // build of a workstation run takes it from here; in CI, the "Build both fronts" step of
            // ci.yml sets the same two variables.
            INFLUX_STATE_BOARD: "on",
            INFLUX_API_INTERNAL_URL: API_ORIGIN,
            INFLUX_API_INTERNAL_SECRET: WEB_SECRET,
          },
          reuseExistingServer: false,
          timeout: SERVER_TIMEOUT_MS,
        },
        {
          command:
            process.env.CI !== undefined
              ? `pnpm exec next start -H 127.0.0.1 -p ${BACKOFFICE_PORT}`
              : `pnpm exec next build && pnpm exec next start -H 127.0.0.1 -p ${BACKOFFICE_PORT}`,
          cwd: "../backoffice",
          url: `${BACKOFFICE_ORIGIN}/`,
          env: {
            // RUC-01: the component state board of the backoffice, opened at build time as that of
            // apps/web; the backoffice reads INFLUX_ENV nowhere else.
            INFLUX_ENV: "development",
            INFLUX_STATE_BOARD: "on",
            INFLUX_API_INTERNAL_URL: API_ORIGIN,
            INFLUX_API_INTERNAL_SECRET: BACKOFFICE_SECRET,
          },
          reuseExistingServer: false,
          timeout: SERVER_TIMEOUT_MS,
        },
      ],
});
