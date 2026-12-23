// L4A-12 (L4A-T12; jalons/l4a/12.md; 03 T18; modele §12 point 8): the script that replays the whole
// cycle of an introduction through the doors alone (scripts/replay-introduction-cycle.ts), run here
// on the local stack as a real process, the way it runs on staging at the close of the milestone.
// It must reach the reveal by the three origins, print one line per step without a name, an address
// or a secret, refuse production, and leave nothing behind (one transaction, always rolled back).
// L4B-09 (jalons/l4b line 09): its `--file` mode, the one the close of the milestone runs on staging, is
// played here the same way: it COMMITS the request of a brand (A1) and the application of a creator (B1), reads
// the projection of the other party, and writes nothing else. The run is removed by the test afterwards.
import { execFile } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { describe, expect, it } from "vitest";
import { localSuperuser, sharedMigrationRole } from "./support.ts";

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

// L4B-09: the filing mode. The people and the campaign it writes carry "L4B 09" in their names.
const CHILD_TABLES = [
  "campaign_key_messages",
  "campaign_deliverables",
  "campaign_usage_territories",
  "campaign_audience_countries",
  "campaign_audience_languages",
  "campaign_audience_bands",
  "campaign_audience_age_bands",
  "campaign_topics",
  "campaign_requested_items",
] as const;

/** What a committed run of the filing mode leaves, removed: the introductions, then the campaign, then the people retired. */
async function removeTheFiling(): Promise<void> {
  const sql = localSuperuser();
  await sql.begin(async (tx) => {
    await tx`set local session_replication_role = replica`;
    const accounts = (
      await tx<{ id: string }[]>`
        select id::text from identity.accounts where display_name = 'L4B 09 Person'`
    ).map((row) => row.id);
    const ids = (
      await tx<{ id: string }[]>`
        select id::text from matching.introductions
         where advertiser_account_id = any(${accounts}::uuid[])
            or creator_account_id = any(${accounts}::uuid[])`
    ).map((row) => row.id);
    await tx`delete from identity.terms_acceptances where introduction_id = any(${ids}::uuid[])`;
    await tx`
      delete from matching.interest_submission_formats
       where submission_id in (select id from matching.interest_submissions
                                where introduction_id = any(${ids}::uuid[]))`;
    await tx`delete from matching.interest_submissions where introduction_id = any(${ids}::uuid[])`;
    await tx`delete from matching.introductions where id = any(${ids}::uuid[])`;
    await tx`delete from matching.contact_request_quotas where advertiser_account_id = any(${accounts}::uuid[])`;
    await tx`delete from matching.application_quotas where creator_account_id = any(${accounts}::uuid[])`;
    const campaigns = `(select id from campaigns.campaigns where title = 'L4B 09 campaign title')`;
    for (const table of CHILD_TABLES) {
      await tx.unsafe(
        `delete from campaigns.${table} where campaign_id in ${campaigns}`,
      );
    }
    await tx.unsafe(
      `delete from campaigns.campaign_published_snapshots where campaign_id in ${campaigns}`,
    );
    await tx.unsafe(
      `delete from campaigns.campaign_review_entries where campaign_id in ${campaigns}`,
    );
    await tx`delete from campaigns.campaigns where title = 'L4B 09 campaign title'`;
    await tx`
      update profiles.creator_public_profiles set status = 'draft'
       where status = 'published' and account_id = any(${accounts}::uuid[])`;
    await tx`
      update profiles.advertiser_profiles set status = 'draft'
       where status = 'published' and account_id = any(${accounts}::uuid[])`;
  });
}

describe("L4B-09 the filing mode: a request and an application committed, nothing at the other party (03 C(18), T14; 18 TM3.3)", () => {
  it("files A1 and B1 in the queue, reads the other party's projection, writes no conversation, deal nor e-mail, and leaves the role grant as it was", async () => {
    const sql = sharedMigrationRole();
    const grant = async () => {
      const [row] = await sql<{ allowed: boolean }[]>`
        select pg_has_role(current_user, 'influx_app', 'SET') as allowed`;
      return row?.allowed;
    };
    const before = await grant();
    try {
      const result = await play(["--local", "--file"]);
      expect(result.stdout).not.toMatch(/DEVIATION|FAILED/);
      expect(result.code).toBe(0);
      const lines = result.stdout.split("\n");
      for (const id of ["A1", "B1"]) {
        const found = lines.filter((line) => line.startsWith(`${id} `));
        expect(found, id).toHaveLength(2);
        expect(found[0], id).toMatch(
          / ok {2}status=pending_review .*revealed=no owner=no conversations=0 participants=0 messages=0 deals=0 /,
        );
        expect(found[1], id).toContain(
          "other=0 lines (list), refused 42501 (by identifier)",
        );
      }
      expect(result.stdout).toContain("A1 and B1 are in the queue");
      expect(lines.at(-2)).toBe("deposit filed: 2 entries, 5 steps");
      expect(await grant()).toBe(before);

      // the base keeps them: two entries waiting for the commercial, and nothing beside them
      const [kept] = await sql<Record<string, number>[]>`
        select (select count(distinct i.id)::int from matching.introductions i
                 join identity.accounts a on a.id in (i.advertiser_account_id, i.creator_account_id)
                where a.display_name = 'L4B 09 Person' and i.status = 'pending_review') as filed,
               (select count(*)::int from messaging.conversations c
                 join matching.introductions i on i.id = c.introduction_id
                 join identity.accounts a on a.id = i.creator_account_id
                where a.display_name = 'L4B 09 Person') as conversations,
               (select count(*)::int from billing.deals d
                 join matching.introductions i on i.id = d.introduction_id
                 join identity.accounts a on a.id = i.creator_account_id
                where a.display_name = 'L4B 09 Person') as deals,
               (select count(*)::int from matching.introduction_emails e
                 join matching.introductions i on i.id = e.introduction_id
                 join identity.accounts a on a.id = i.creator_account_id
                where a.display_name = 'L4B 09 Person') as emails`;
      expect(kept).toEqual({ filed: 2, conversations: 0, deals: 0, emails: 0 });
    } finally {
      await removeTheFiling();
    }
  });

  it("prints no name, no address, no identifier and no secret, and the replay's own words stay at zero", async () => {
    try {
      const result = await play(["--local", "--file"]);
      expect(result.code).toBe(0);
      const everything = `${result.stdout}\n${result.stderr}`;
      expect(everything).not.toMatch(
        /@|example\.test|cadaero|L4B 09|postgres:\/\//,
      );
      expect(everything).not.toMatch(
        /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/,
      );
      expect(everything).not.toMatch(/password|secret|token|key/i);
    } finally {
      await removeTheFiling();
    }
  });

  it("refuses production, a base that is neither the local stack nor staging, and the staging base without its marker, before it files anything", async () => {
    const production = await play(["--local", "--file"], {
      INFLUX_ENV: "production",
    });
    expect(production.code).not.toBe(0);
    expect(production.stdout).not.toContain("deposit filed");
    const outside = await play(["--local", "--file"], {
      SUPABASE_URL: "https://abcdefghijklmnop.supabase.co",
    });
    expect(outside.code).not.toBe(0);
    expect(outside.stdout).not.toContain("deposit filed");
    const unmarked = await play(["--file"]);
    expect(unmarked.code).not.toBe(0);
    expect(`${unmarked.stdout}${unmarked.stderr}`).not.toContain(
      "deposit filed",
    );
  });
});

// L4C-07: the decision mode. Two synthetic agents, one entry: the first takes it, the second reads it held by the first and
// cannot decide it, the first refuses it with a typed reason, the brand reads the refusal and the creator nothing. Always
// rolled back (the agents never outlive the transaction), so nothing is removed afterwards.
describe("L4C-07 the decision mode: one entry, two agents, one refusal read by its author alone (13 RG29, RG45; 18 TM3.1, TM3.6)", () => {
  it("takes, reads held, refuses, reads by the author, one line per step, and exits 0", async () => {
    const result = await play(["--local", "--decide"]);
    expect(result.stdout).not.toMatch(/DEVIATION|FAILED/);
    expect(result.code).toBe(0);
    const lines = result.stdout.split("\n");
    const stepOf = (id: string) =>
      lines.find((line) => line.startsWith(`${id} `));
    expect(stepOf("D1")).toMatch(
      / ok {2}status=pending_review accepted=brand /,
    );
    expect(stepOf("D2")).toMatch(/ ok {2}status=in_review /);
    expect(stepOf("D3")).toMatch(/ ok {2}status=in_review /);
    expect(stepOf("D4")).toMatch(/ ok {2}status=in_review .*emails=0 /);
    expect(stepOf("D5")).toMatch(
      / ok {2}status=rejected .*conversations=0 participants=0 messages=0 deals=0 emails=1 /,
    );
    expect(stepOf("D6")).toContain(
      "author=1 line (rejected) other=0 lines (list), refused 42501 (by identifier)",
    );
    expect(lines.at(-2)).toBe(
      "decision replayed: 7 steps, 1 refusal read by its author alone",
    );
  });

  it("prints no name, no address, no identifier and no secret, and writes nothing: the agents are gone with the transaction", async () => {
    const sql = sharedMigrationRole();
    const result = await play(["--local", "--decide"]);
    expect(result.code).toBe(0);
    expect(result.stdout).toContain(
      "proof: transaction rolled back, nothing remains",
    );
    const everything = `${result.stdout}\n${result.stderr}`;
    expect(everything).not.toMatch(
      /@|example\.test|cadaero|L4C 07|postgres:\/\//,
    );
    expect(everything).not.toMatch(
      /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/,
    );
    expect(everything).not.toMatch(/password|secret|token|key/i);
    const [left] = await sql<Record<string, number>[]>`
      select (select count(*)::int from identity.accounts
               where display_name = 'L4C 07 Person') as accounts,
             (select count(*)::int from campaigns.campaigns
               where title = 'L4C 07 campaign title') as campaigns,
             (select count(*)::int from identity.agent_profiles
               where first_name = 'L4C 07 agent') as agents`;
    expect(left).toEqual({ accounts: 0, campaigns: 0, agents: 0 });
  });

  it("refuses production, a base that is neither the local stack nor staging, the staging base without its marker, and the two modes together", async () => {
    const production = await play(["--local", "--decide"], {
      INFLUX_ENV: "production",
    });
    expect(production.code).not.toBe(0);
    expect(production.stdout).not.toContain("D1 ");
    const outside = await play(["--local", "--decide"], {
      SUPABASE_URL: "https://abcdefghijklmnop.supabase.co",
    });
    expect(outside.code).not.toBe(0);
    expect(outside.stdout).not.toContain("D1 ");
    const unmarked = await play(["--decide"]);
    expect(unmarked.code).not.toBe(0);
    expect(`${unmarked.stdout}${unmarked.stderr}`).not.toContain(
      "decision replayed",
    );
    const both = await play(["--local", "--decide", "--file"]);
    expect(both.code).not.toBe(0);
    expect(both.stdout).not.toContain("D1 ");
  });
});
