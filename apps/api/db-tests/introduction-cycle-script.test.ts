// L4A-12 (L4A-T12; jalons/l4a/12.md; 03 T18; modele §12 point 8): the script that replays the whole
// cycle of an introduction through the doors alone (scripts/replay-introduction-cycle.ts), run here
// on the local stack as a real process, the way it runs on staging at the close of the milestone.
// It must reach the reveal by the three origins, print one line per step without a name, an address
// or a secret, refuse production, and leave nothing behind (one transaction, always rolled back).
import { execFile } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { describe, expect, it } from "vitest";
import { sharedMigrationRole } from "./support.ts";

const API_ROOT = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
);
const SCRIPT = "scripts/replay-introduction-cycle.ts";
const run = promisify(execFile);

type Finished = { code: number; stdout: string; stderr: string };

/** The script as a process: its exit code and what it printed, whatever the outcome. */
async function play(
  args: readonly string[],
  env: Record<string, string> = {},
): Promise<Finished> {
  const clean = Object.fromEntries(
    Object.entries(process.env).filter(
      ([name]) => !name.startsWith("INFLUX_STAGING_"),
    ),
  );
  try {
    const done = await run(process.execPath, [SCRIPT, ...args], {
      cwd: API_ROOT,
      env: { ...clean, ...env },
      timeout: 120_000,
    });
    return { code: 0, stdout: done.stdout, stderr: done.stderr };
  } catch (error) {
    const failed = error as { code?: number; stdout?: string; stderr?: string };
    return {
      code: typeof failed.code === "number" ? failed.code : -1,
      stdout: failed.stdout ?? "",
      stderr: failed.stderr ?? "",
    };
  }
}

describe("L4A-T12 the whole cycle replayed by one script, in a transaction always rolled back (03 T18; modele §12 point 8)", () => {
  it("reaches the reveal by the three origins, one line per step, and exits 0", async () => {
    const result = await play(["--local"]);
    expect(result.stdout).not.toMatch(/DEVIATION|FAILED/);
    expect(result.code).toBe(0);
    const lines = result.stdout.split("\n");
    const stepOf = (id: string) =>
      lines.find((line) => line.startsWith(`${id} `));
    for (const id of ["A1", "A2", "A3", "B1", "B2", "B3", "C1", "C2"]) {
      expect(stepOf(id), id).toMatch(/ ok {2}status=\w+ .*revealed=no /);
    }
    for (const id of ["A4", "B4", "C3"]) {
      expect(stepOf(id), id).toMatch(
        /revealed=yes owner=yes conversations=1 participants=3 messages=1 deals=1 /,
      );
    }
    expect(stepOf("0")).toContain("sealed for the six roles");
    expect(lines.at(-2)).toBe("cycle replayed: 13 steps, 3 journeys revealed");
  });

  it("prints no name, no address and no secret: states, counts and codes only", async () => {
    const result = await play(["--local"]);
    expect(result.code).toBe(0);
    const everything = `${result.stdout}\n${result.stderr}`;
    expect(everything).not.toMatch(
      /@|example\.test|cadaero|L4A 12|postgres:\/\//,
    );
    expect(everything).not.toMatch(
      /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/,
    );
    expect(everything).not.toMatch(/password|secret|token|key/i);
  });

  it("writes nothing: the transaction is rolled back and says so, the people and the campaign are gone, the role grant too", async () => {
    const sql = sharedMigrationRole();
    const grant = async () => {
      const [row] = await sql<{ allowed: boolean }[]>`
        select pg_has_role(current_user, 'influx_app', 'SET') as allowed`;
      return row?.allowed;
    };
    const before = await grant();
    const result = await play(["--local"]);
    expect(result.code).toBe(0);
    expect(result.stdout).toContain(
      "proof: transaction rolled back, nothing remains",
    );
    const [left] = await sql<Record<string, number>[]>`
      select (select count(*)::int from matching.interest_submissions
               where pitch like 'L4A replay pitch%') as submissions,
             (select count(*)::int from campaigns.campaigns
               where title = 'L4A 12 campaign title') as campaigns,
             (select count(*)::int from identity.accounts
               where display_name = 'L4A 12 Person') as accounts`;
    expect(left).toEqual({ submissions: 0, campaigns: 0, accounts: 0 });
    expect(await grant()).toBe(before);
  });

  it("refuses production and any base that is neither the local stack nor staging, before it connects", async () => {
    const production = await play(["--local"], { INFLUX_ENV: "production" });
    expect(production.code).not.toBe(0);
    expect(production.stdout).not.toContain("0   reveal_identity");
    const outside = await play(["--local"], {
      SUPABASE_URL: "https://abcdefghijklmnop.supabase.co",
    });
    expect(outside.code).not.toBe(0);
    expect(outside.stdout).not.toContain("0   reveal_identity");
    // without --local, the base is the one of staging: its connection is required (never the local one)
    const unmarked = await play([]);
    expect(unmarked.code).not.toBe(0);
    expect(`${unmarked.stdout}${unmarked.stderr}`).not.toContain(
      "cycle replayed",
    );
  });
});
