// J9T-2 (end-of-J9 review) and D71 (amended 2026-11-25): the "Migrate production" job of
// .github/workflows/ci.yml stays inert until the founder turns it on, never runs from another
// branch, never deploys, and only migrates a base that carries the production marker and not the
// staging one (runbook production, sections 1 and 3; EC-J9-8); the frozen release workflow
// (.github/workflows/release.yml) and `pnpm release:cut` enforce SemVer tags `vMAJOR.MINOR.PATCH`
// on `main` promoted through `release/vX.Y.Z → production`.
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  assertNextReleaseTag,
  buildReleaseNotes,
  compareSemVer,
  latestReleaseTag,
  parseReleaseTag,
  releaseBranchOf,
} from "../src/release.ts";

const ROOT = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../..",
);
const WORKFLOWS = path.join(ROOT, ".github/workflows");
const CI = readFileSync(path.join(WORKFLOWS, "ci.yml"), "utf8");
const RELEASE = readFileSync(path.join(WORKFLOWS, "release.yml"), "utf8");
const CUT_RELEASE_SCRIPT = path.join(
  ROOT,
  "packages/test-kit/scripts/cut-release.ts",
);

/** The jobs of the workflow, by name: the lines from `  <name>:` to the next job. */
function jobsOf(workflow: string): Map<string, string> {
  const lines = workflow.split(/\r?\n/);
  const start = lines.findIndex((line) => line === "jobs:");
  const jobs = new Map<string, string>();
  let name: string | undefined;
  let body: string[] = [];
  for (const line of lines.slice(start + 1)) {
    const match = /^ {2}([a-z0-9-]+):$/.exec(line);
    if (match) {
      if (name) jobs.set(name, body.join("\n"));
      name = match[1];
      body = [];
    } else if (name) {
      body.push(line);
    }
  }
  if (name) jobs.set(name, body.join("\n"));
  return jobs;
}

/** The lines that are not comments: a comment may name what the job must never do. */
function code(text: string): string {
  return text
    .split(/\r?\n/)
    .filter((line) => !line.trimStart().startsWith("#"))
    .join("\n");
}

const JOBS = jobsOf(CI);
const JOB = code(JOBS.get("migrate-production") ?? "");

describe("J9T-2: the Migrate production job", () => {
  it("exists, next to the job of staging", () => {
    expect(JOBS.has("migrate-staging")).toBe(true);
    expect(JOB).not.toBe("");
  });

  it("runs on a push to the production branch only, once the founder's variable is true", () => {
    const condition = /if: >-\n([\s\S]*?)\n {4}needs:/.exec(JOB)?.[1] ?? "";
    expect(condition).toContain("github.event_name == 'push'");
    expect(condition).toContain("github.ref == 'refs/heads/production'");
    expect(condition).toContain("vars.PRODUCTION_MIGRATION_ENABLED == 'true'");
    expect(condition).not.toContain("||");
  });

  it("waits for the required jobs", () => {
    expect(JOB).toMatch(/needs: \[check, db-merge, e2e-merge, relay-node-24\]/);
  });

  it("is the only job that names the production environment", () => {
    for (const [name, body] of JOBS) {
      if (name === "migrate-production") continue;
      expect(code(body), name).not.toMatch(/environment:\s*production/);
    }
    expect(JOB).toMatch(/^ {4}environment: production$/m);
  });

  it("requires the production marker and refuses the staging marker", () => {
    expect(JOB).toContain(
      "to_regclass('influx_production.environment_marker') is not null and to_regclass('influx_staging.environment_marker') is null",
    );
    expect(JOB).toContain('if [ "$marker" != "t" ]; then');
  });

  it("gives the secret to the steps, never to the install", () => {
    const install =
      /- name: Install dependencies\n([\s\S]*?)\n {6}- name:/.exec(JOB)?.[1];
    expect(install).toBeDefined();
    expect(install).not.toContain("secrets.");
  });

  it("never deploys: no `railway` command in any workflow", () => {
    for (const file of ["ci.yml", "weekly.yml", "release.yml"]) {
      const text = code(readFileSync(path.join(WORKFLOWS, file), "utf8"));
      expect(text, file).not.toMatch(/\brailway\s+(up|deploy|redeploy)\b/);
    }
  });
});

describe("D71 (amended 2026-11-25): SemVer release freezing and promotion to production", () => {
  it("accepts strict vMAJOR.MINOR.PATCH tags and refuses malformed or v0.0.0 tags", () => {
    expect(parseReleaseTag("v0.4.0")).toEqual({
      tag: "v0.4.0",
      major: 0,
      minor: 4,
      patch: 0,
    });
    for (const bad of ["0.4.0", "v0.4", "v01.2.3", "v0.4.0-rc.1", "v0.0.0"]) {
      expect(() => parseReleaseTag(bad), bad).toThrow();
    }
  });

  it("orders SemVer tags numerically and requires a strictly greater tag than the latest one", () => {
    expect(
      compareSemVer(parseReleaseTag("v0.10.0"), parseReleaseTag("v0.9.9")),
    ).toBeGreaterThan(0);
    expect(
      latestReleaseTag(["v0.2.0", "v0.10.0", "v0.4.1", "not-a-tag"]),
    ).toEqual(parseReleaseTag("v0.10.0"));
    expect(() => assertNextReleaseTag("v0.4.0", ["v0.1.0", "v0.4.0"])).toThrow(
      /strictly greater than the latest release tag v0\.4\.0/,
    );
    const { next, previous } = assertNextReleaseTag("v0.4.1", [
      "v0.1.0",
      "v0.4.0",
    ]);
    expect(next.tag).toBe("v0.4.1");
    expect(previous?.tag).toBe("v0.4.0");
    expect(releaseBranchOf(next)).toBe("release/v0.4.1");
  });

  it("formats release notes with the frozen main commit, promotion branch, migrations and attestations", () => {
    const notes = buildReleaseNotes({
      version: parseReleaseTag("v0.4.0"),
      commitSha: "3455202000000000000000000000000000000000",
      baseLabel: "v0.3.0",
      migrations: [
        "supabase/migrations/0334_identity_owner_agent_lookup_index.sql",
      ],
      attestations: ["cea3881 chore(security): attest the end-of-PL review"],
      commits: [
        "3455202 docs(mvp): charter and architecture amended for the Lot 3bis (D88)",
      ],
    });
    expect(notes).toContain("# Release v0.4.0");
    expect(notes).toContain("`release/v0.4.0 → production`");
    expect(notes).toContain(
      "`supabase/migrations/0334_identity_owner_agent_lookup_index.sql`",
    );
    expect(notes).toContain(
      "cea3881 chore(security): attest the end-of-PL review",
    );
  });

  it("release.yml verifies the tag is on main and passes I-4 before creating the GitHub Release, without touching any database", () => {
    const releaseJob = code(jobsOf(RELEASE).get("publish-release") ?? "");
    expect(releaseJob).not.toBe("");
    expect(code(RELEASE)).toContain('- "v[0-9]+.[0-9]+.[0-9]+"');
    expect(releaseJob).toContain(
      'git merge-base --is-ancestor "$GITHUB_SHA" refs/remotes/origin/main',
    );
    expect(releaseJob).toContain(
      'node packages/test-kit/scripts/check-security-review.ts "$base" "$GITHUB_SHA" "$I4_ANCHOR"',
    );
    expect(releaseJob).toContain("gh release create");
    expect(releaseJob).not.toMatch(/\bsupabase\s+(db|start|config)\b/);
    expect(releaseJob).not.toContain("DIRECT_DATABASE_URL");
  });

  it("release:cut refuses the CI and a missing or invalid --version", () => {
    const inCi = spawnSync(
      process.execPath,
      [CUT_RELEASE_SCRIPT, "--version=v0.4.0", "--dry-run"],
      {
        cwd: ROOT,
        env: { ...process.env, CI: "true" },
        encoding: "utf8",
      },
    );
    expect(inCi.status).toBe(1);
    expect(inCi.stderr).toMatch(/never the CI/);

    const badVersion = spawnSync(
      process.execPath,
      [CUT_RELEASE_SCRIPT, "--version=0.4.0", "--dry-run"],
      {
        cwd: ROOT,
        env: { ...process.env, CI: "" },
        encoding: "utf8",
      },
    );
    expect(badVersion.status).toBe(1);
    expect(badVersion.stderr).toMatch(/not a SemVer release tag/);
  });
});

// D76: the documentation-only skip lightens a push to `main`, never `production` nor a pull request,
// and never lets staging be migrated before every check has passed.
describe("D76: the documentation-only skip", () => {
  const CHANGES = code(JOBS.get("changes") ?? "");

  it("only applies to a push to main", () => {
    expect(CHANGES).toContain(
      "MAIN_PUSH: ${{ github.event_name == 'push' && github.ref == 'refs/heads/main' }}",
    );
    expect(CHANGES).toContain('if [ "$MAIN_PUSH" = "true" ]; then');
  });

  it("compares with the last green run, and counts anything unknown as code", () => {
    expect(CHANGES).toMatch(/^ {10}code=true$/m);
    expect(CHANGES).toContain("--status success");
    expect(CHANGES).toContain(
      'git merge-base --is-ancestor "$base" "$GITHUB_SHA"',
    );
  });

  it("skips the heavy jobs only, never the cheap checks of `check`", () => {
    for (const name of ["db", "e2e", "relay-node-24"]) {
      expect(code(JOBS.get(name) ?? ""), name).toContain(
        "if: needs.changes.outputs.code == 'true'",
      );
    }
    const check = code(JOBS.get("check") ?? "");
    expect(check).not.toMatch(/^ {4}if:/m);
    for (const step of [
      "Security review markers",
      "Migration file names, order and immutability",
      "Spec index is up to date",
      "Format",
    ]) {
      const body = new RegExp(
        String.raw`- name: ${step}\n([\s\S]*?)(\n {6}- name:|$)`,
      ).exec(check)?.[1];
      expect(body, step).toBeDefined();
      expect(body, step).not.toContain("if:");
    }
  });

  it("runs the browser journeys in four shards of the chromium and social projects, merged by a job without stack", () => {
    const e2e = code(JOBS.get("e2e") ?? "");
    expect(e2e).toContain("shard: [1, 2, 3, 4]");
    expect(e2e).toContain(
      "playwright test --project=chromium --project=social --shard=${{ matrix.shard }}/4",
    );
    const merge = code(JOBS.get("e2e-merge") ?? "");
    expect(merge).toContain("    needs: [e2e]\n");
    expect(merge).toContain("--project=charter-headings --no-deps");
    expect(merge).toContain("merge-reports");
    expect(merge).toContain("check-case-floors.ts e2e/case-floors.ts");
    expect(merge).not.toContain("supabase");
  });

  it("migrates staging after every check", () => {
    expect(code(JOBS.get("migrate-staging") ?? "")).toMatch(
      /needs: \[check, db-merge, e2e-merge, relay-node-24\]/,
    );
  });
});
