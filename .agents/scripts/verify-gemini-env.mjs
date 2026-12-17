// Automated verification suite for the INFLUXX Google Antigravity / Gemini environment.
// Run: node .agents/scripts/verify-gemini-env.mjs
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, resolve } from "node:path";

const ROOT = resolve(import.meta.dirname, "..", "..");
const AGENTS_DIR = join(ROOT, ".agents");
let passed = 0;
let failed = 0;

function assert(condition, label, detail = "") {
  if (condition) {
    passed += 1;
    console.log(`  PASS  ${label}`);
  } else {
    failed += 1;
    console.error(`  FAIL  ${label}${detail ? ` — ${detail}` : ""}`);
  }
}

function runHook(scriptRelPath, payload) {
  const scriptPath = join(AGENTS_DIR, scriptRelPath);
  const stdout = execFileSync(process.execPath, [scriptPath], {
    cwd: AGENTS_DIR,
    input: JSON.stringify(payload),
    encoding: "utf8",
  });
  return JSON.parse(stdout);
}

console.log("=== 1. Context rules & 24 KB Antigravity cap ===");
const geminiMd = readFileSync(join(ROOT, "GEMINI.md"), "utf8");
const claudeMdSize = statSync(join(ROOT, "CLAUDE.md")).size;
const geminiExpandedSize = Buffer.byteLength(geminiMd, "utf8") + claudeMdSize;
assert(geminiMd.includes("@[CLAUDE.md](CLAUDE.md)"), "GEMINI.md imports @[CLAUDE.md](CLAUDE.md)");
assert(
  geminiExpandedSize < 24000,
  `GEMINI.md expanded size (${geminiExpandedSize} B) < 24,000 B cap`,
);
const deltaRuleSize = statSync(join(AGENTS_DIR, "rules", "gemini-environment.md")).size;
assert(
  deltaRuleSize < 24000,
  `.agents/rules/gemini-environment.md (${deltaRuleSize} B) < 24,000 B cap`,
);

console.log("\n=== 2. JSON configs & skill mutualisation ===");
const hooksJson = JSON.parse(readFileSync(join(AGENTS_DIR, "hooks.json"), "utf8"));
assert(hooksJson["d77-read-guard"]?.enabled === true, "hooks.json defines enabled d77-read-guard");
assert(
  hooksJson["gemini-git-and-safety-guard"]?.enabled === true,
  "hooks.json defines enabled gemini-git-and-safety-guard",
);

const skillsJson = JSON.parse(readFileSync(join(AGENTS_DIR, "skills.json"), "utf8"));
const claudeSkillsEntry = skillsJson.entries?.find((e) => e.path === ".claude/skills");
assert(Boolean(claudeSkillsEntry), "skills.json mounts .claude/skills directly (zero duplication)");
assert(
  claudeSkillsEntry?.exclude?.includes("contract-commission"),
  "skills.json excludes contract-commission (hors MVP)",
);
const claudeSkillNames = readdirSync(join(ROOT, ".claude", "skills")).sort();
const mountedSkillNames = claudeSkillNames.filter(
  (name) => !(claudeSkillsEntry?.exclude ?? []).includes(name),
);
const localD77Skills = readdirSync(join(AGENTS_DIR, "skills")).sort();
assert(
  mountedSkillNames.length === 15,
  `15 shared domain skills mounted from .claude/skills (found ${mountedSkillNames.length})`,
);
assert(
  JSON.stringify(localD77Skills) ===
    JSON.stringify(["jalon-commit", "jalon-prepare", "jalon-run", "lot-decoupe"]),
  "4 adapted D77 workflow skills present in .agents/skills/",
);

for (const skill of localD77Skills) {
  const body = readFileSync(join(AGENTS_DIR, "skills", skill, "SKILL.md"), "utf8");
  assert(
    body.includes(`name: ${skill}`) && !body.includes("git push origin main"),
    `D77 skill "${skill}" valid frontmatter and never pushes to main`,
  );
}

console.log("\n=== 3. 14 specialized subagents parity ===");
const claudeAgents = readdirSync(join(ROOT, ".claude", "agents"))
  .filter((f) => f.endsWith(".md"))
  .sort();
const geminiAgents = readdirSync(join(AGENTS_DIR, "agents"))
  .filter((f) => f.endsWith(".md"))
  .sort();
assert(
  JSON.stringify(claudeAgents) === JSON.stringify(geminiAgents) && geminiAgents.length === 14,
  `Exact 14-agent 1-to-1 parity (${geminiAgents.length} agents)`,
);

const FORBIDDEN_CLAUDE_TOOL_LINE = /^\s*-\s*(?:Read|Write|Edit|Grep|Glob|Bash|WebSearch|WebFetch|TodoWrite)\s*$/m;
for (const file of geminiAgents) {
  const text = readFileSync(join(AGENTS_DIR, "agents", file), "utf8");
  const hasFrontmatter =
    text.startsWith("---\n") &&
    text.includes("subagent: true") &&
    text.includes("mainAgent: false") &&
    text.includes("tools:");
  const hasLegacyTool = FORBIDDEN_CLAUDE_TOOL_LINE.test(text);
  assert(hasFrontmatter && !hasLegacyTool, `Agent ${file} has valid Antigravity schema`);
}

console.log("\n=== 4. Hook tests: guard-read.mjs (D77) ===");
const BIG_DOC = join(ROOT, "docs", "mvp", "04-modele-de-donnees-mvp.md");
const SMALL_DOC = join(ROOT, "docs", "mvp", "jalons", "ruj-fiche.md");
assert(existsSync(BIG_DOC) && statSync(BIG_DOC).size > 30 * 1024, "Big test doc > 30 KB exists");

const readCases = [
  {
    label: "Deny unbounded read_file on 04-modele-de-donnees-mvp.md",
    payload: { cwd: ROOT, toolCall: { name: "read_file", args: { Path: BIG_DOC } } },
    expected: "deny",
  },
  {
    label: "Deny >400 lines read_file on 04-modele-de-donnees-mvp.md",
    payload: {
      cwd: ROOT,
      toolCall: { name: "read_file", args: { Path: BIG_DOC, StartLine: 1, EndLine: 500 } },
    },
    expected: "deny",
  },
  {
    label: "Allow bounded 50-line read_file on 04-modele-de-donnees-mvp.md",
    payload: {
      cwd: ROOT,
      toolCall: { name: "read_file", args: { Path: BIG_DOC, StartLine: 1, EndLine: 50 } },
    },
    expected: "allow",
  },
  {
    label: "Allow unbounded read_file on small fiche (<30 KB)",
    payload: { cwd: ROOT, toolCall: { name: "read_file", args: { Path: SMALL_DOC } } },
    expected: "allow",
  },
  {
    label: "Deny Get-Content whole dump of 04-modele-de-donnees-mvp.md",
    payload: {
      cwd: ROOT,
      toolCall: {
        name: "run_command",
        args: { CommandLine: "Get-Content docs/mvp/04-modele-de-donnees-mvp.md" },
      },
    },
    expected: "deny",
  },
  {
    label: "Allow filtered Select-String on 04-modele-de-donnees-mvp.md",
    payload: {
      cwd: ROOT,
      toolCall: {
        name: "run_command",
        args: { CommandLine: 'Select-String -Path docs/mvp/04-modele-de-donnees-mvp.md -Pattern "RG10"' },
      },
    },
    expected: "allow",
  },
];

for (const tc of readCases) {
  const res = runHook("hooks/guard-read.mjs", tc.payload);
  assert(res.decision === tc.expected, tc.label, `got ${JSON.stringify(res)}`);
}

console.log("\n=== 5. Hook tests: guard-git.mjs (Git, secrets, production & Claude protection) ===");
const gitCases = [
  {
    label: "Deny read_file on .env",
    payload: { cwd: ROOT, toolCall: { name: "read_file", args: { Path: join(ROOT, "apps/api/.env") } } },
    expected: "deny",
  },
  {
    label: "Deny read_file on .env.trial",
    payload: {
      cwd: ROOT,
      toolCall: { name: "read_file", args: { Path: join(ROOT, "apps/api/.env.trial.local") } },
    },
    expected: "deny",
  },
  {
    label: "Deny read_file on .operator-secrets/key",
    payload: {
      cwd: ROOT,
      toolCall: { name: "read_file", args: { Path: join(ROOT, ".operator-secrets/key.txt") } },
    },
    expected: "deny",
  },
  {
    label: "Allow read_file on apps/api/.env.local (D70 staging)",
    payload: {
      cwd: ROOT,
      toolCall: { name: "read_file", args: { Path: join(ROOT, "apps/api/.env.local") } },
    },
    expected: "allow",
  },
  {
    label: "Allow read_file on apps/api/.env.example",
    payload: {
      cwd: ROOT,
      toolCall: { name: "read_file", args: { Path: join(ROOT, "apps/api/.env.example") } },
    },
    expected: "allow",
  },
  {
    label: "Deny write_file on CLAUDE.md",
    payload: { cwd: ROOT, toolCall: { name: "write_file", args: { Path: join(ROOT, "CLAUDE.md") } } },
    expected: "deny",
  },
  {
    label: "Deny edit_file on .claude/settings.json",
    payload: {
      cwd: ROOT,
      toolCall: { name: "edit_file", args: { Path: join(ROOT, ".claude/settings.json") } },
    },
    expected: "deny",
  },
  {
    label: "Deny write_file into main Claude worktree (Workspaces/influx)",
    payload: {
      cwd: ROOT,
      toolCall: {
        name: "write_file",
        args: { Path: "C:/Users/cdurb/Documents/Workspaces/influx/README.md" },
      },
    },
    expected: "deny",
  },
  {
    label: "Deny git checkout main",
    payload: { cwd: ROOT, toolCall: { name: "run_command", args: { CommandLine: "git checkout main" } } },
    expected: "deny",
  },
  {
    label: "Deny git switch main",
    payload: { cwd: ROOT, toolCall: { name: "run_command", args: { CommandLine: "git switch main" } } },
    expected: "deny",
  },
  {
    label: "Deny git merge gemini-social-apis",
    payload: {
      cwd: ROOT,
      toolCall: { name: "run_command", args: { CommandLine: "git merge gemini-social-apis" } },
    },
    expected: "deny",
  },
  {
    label: "Allow git push --force-with-lease origin gemini-social-apis",
    payload: {
      cwd: ROOT,
      toolCall: {
        name: "run_command",
        args: { CommandLine: "git push --force-with-lease origin gemini-social-apis" },
      },
    },
    expected: "allow",
  },
  {
    label: "Deny git push origin main",
    payload: {
      cwd: ROOT,
      toolCall: { name: "run_command", args: { CommandLine: "git push origin main" } },
    },
    expected: "deny",
  },
  {
    label: "Deny git push --force origin gemini-social-apis",
    payload: {
      cwd: ROOT,
      toolCall: {
        name: "run_command",
        args: { CommandLine: "git push --force origin gemini-social-apis" },
      },
    },
    expected: "deny",
  },
  {
    label: "Allow git push -u origin gemini-social-apis",
    payload: {
      cwd: ROOT,
      toolCall: {
        name: "run_command",
        args: { CommandLine: "git push -u origin gemini-social-apis" },
      },
    },
    expected: "allow",
  },
  {
    label: "Deny railway status -e production",
    payload: {
      cwd: ROOT,
      toolCall: { name: "run_command", args: { CommandLine: "railway status -e production" } },
    },
    expected: "deny",
  },
  {
    label: "Deny railway up",
    payload: { cwd: ROOT, toolCall: { name: "run_command", args: { CommandLine: "railway up" } } },
    expected: "deny",
  },
  {
    label: "Deny pnpm exec supabase db push",
    payload: {
      cwd: ROOT,
      toolCall: { name: "run_command", args: { CommandLine: "pnpm exec supabase db push" } },
    },
    expected: "deny",
  },
  {
    label: "Allow railway status (staging read-only)",
    payload: { cwd: ROOT, toolCall: { name: "run_command", args: { CommandLine: "railway status" } } },
    expected: "allow",
  },
  {
    label: "Allow pnpm check:fast",
    payload: { cwd: ROOT, toolCall: { name: "run_command", args: { CommandLine: "pnpm check:fast" } } },
    expected: "allow",
  },
];

for (const tc of gitCases) {
  const res = runHook("hooks/guard-git.mjs", tc.payload);
  assert(res.decision === tc.expected, tc.label, `got ${JSON.stringify(res)}`);
}

console.log(`\n=== Summary: ${passed} passed, ${failed} failed ===`);
if (failed > 0) process.exit(1);
