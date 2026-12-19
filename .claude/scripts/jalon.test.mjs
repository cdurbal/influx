// Tests of jalon.mjs on a throwaway milestone: node --test .claude/scripts/jalon.test.mjs
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, beforeEach, test } from "node:test";

const SCRIPT = join(import.meta.dirname, "jalon.mjs");
const base = mkdtempSync(join(tmpdir(), "jalon-test-"));
const root = join(base, "repo");
const stone = join(root, "docs/mvp/jalons/l9a");
const logs = join(base, "projects");
const run = (...args) =>
  spawnSync(process.execPath, [SCRIPT, ...args], {
    encoding: "utf8",
    env: { ...process.env, JALON_ROOT: root, JALON_TRANSCRIPTS: logs },
  });
const table = () => readFileSync(join(stone, "run.md"), "utf8");

beforeEach(() => {
  rmSync(root, { recursive: true, force: true });
  rmSync(logs, { recursive: true, force: true });
  mkdirSync(stone, { recursive: true });
  writeFileSync(
    join(stone, "run.md"),
    [
      "# Exécution du jalon L9A",
      "| # | Fichier | Type | Modèle | Effort | Agent | État | Note |",
      "|---|---|---|---|---|---|---|---|",
      "| 01 | 01.md | commit | sonnet | high | dev-react-node | fait | base posée |",
      "| 02 | 02.md | commit | opus | high | dev-react-node | à faire | |",
      "| C | cloture.md | cloture | sonnet | medium | — | à faire | |",
      "",
    ].join("\r\n"),
  );
  writeFileSync(join(stone, "01.md"), "# un");
  writeFileSync(
    join(stone, "02.md"),
    "# L9A-02\n**Tranches :** `12:2-3` · `12@RG7` · `12#Deux` ·\n`D45`\n**Livrer :** `autre:1-2`\n",
  );
  writeFileSync(join(stone, "cloture.md"), "# fin");
  writeFileSync(join(root, "docs/mvp/jalons/l9a-fiche.md"), "CONTRAT");
  writeFileSync(
    join(root, "docs/mvp/12-messagerie.md"),
    "## 1. Un\nligne deux\nligne trois\n**RG7** — la règle\nsuite de RG7\n\n**RG8** — autre\n## 2. Deux\ncorps deux\n## 3. Trois\n",
  );
  writeFileSync(
    join(root, "docs/mvp/decisions.md"),
    "| D45 | Aucune conversation sans validation |\n",
  );
});
after(() => rmSync(base, { recursive: true, force: true }));

test("brief gathers the contract, the prompt and the cited slices, and marks the line", () => {
  const { stdout, status } = run("brief", "l9a", "2");
  assert.equal(status, 0);
  for (const part of [
    "CONTRAT",
    "ligne deux",
    "suite de RG7",
    "corps deux",
    "Aucune conversation",
  ])
    assert.ok(stdout.includes(part), part);
  assert.ok(
    !stdout.includes("autre:1-2 ("),
    "a reference outside Tranches is not read",
  );
  assert.ok(!stdout.includes("**RG8**"), "a rule stops at the next one");
  assert.match(table(), /\| 02 \|.*\| en cours \| \|\r\n/);
});

test("brief refuses a line whose predecessors are not done", () => {
  const { stderr, status } = run("brief", "l9a", "C");
  assert.equal(status, 1);
  assert.match(stderr, /ETAT: arret ordre — la ligne 02/);
  assert.match(table(), /\| C \|.*\| à faire \|/);
});

test("notes come back in the brief: own ones as a resume, « suite » for the next line", () => {
  run("note", "l9a", "02", "fait", "migration", "écrite");
  run("note", "l9a", "01", "suite", "la porte rend un alias");
  const { stdout } = run("brief", "l9a", "02");
  assert.match(stdout, /Reprise : déjà fait[\s\S]*migration écrite/);
  assert.match(
    stdout,
    /Notes des lignes précédentes[\s\S]*la porte rend un alias/,
  );
});

test("set keeps the other lines, caps the note at 160 characters", () => {
  const others = (value) =>
    value.split("\r\n").filter((line) => !line.startsWith("| 02"));
  const before = others(table());
  assert.equal(run("set", "l9a", "02", "fait", "x".repeat(161)).status, 1);
  assert.equal(run("set", "l9a", "02", "fini").status, 1);
  assert.equal(run("set", "l9a", "02", "fait", "invariant tenu").status, 0);
  assert.match(
    table(),
    /\| 02 \| 02\.md \| commit \| opus \| high \| dev-react-node \| fait \| invariant tenu \|/,
  );
  assert.deepEqual(others(table()), before);
});

test("read refuses a whole large document, a secret and a path outside the repository", () => {
  writeFileSync(join(root, "docs/mvp/13-gros.md"), "x\n".repeat(20_000));
  writeFileSync(join(root, ".env.local"), "SECRET=1");
  writeFileSync(join(base, "dehors.md"), "DEHORS");
  const { stdout } = run(
    "read",
    "13",
    ".env.local",
    "../dehors.md",
    "13:1-900",
  );
  assert.match(stdout, /=== 13\nREFUSÉ/);
  assert.ok(!stdout.includes("SECRET=1") && !stdout.includes("DEHORS"));
  assert.match(stdout, /coupé à 400 lignes/);
});

test("lint reports a broken reference and an oversized sheet", () => {
  assert.equal(run("lint", "l9a").status, 0);
  writeFileSync(
    join(stone, "02.md"),
    "**Tranches :** `docs/mvp/jalons/l9a/modele.md`\n",
  );
  const later = run("lint", "l9a");
  assert.equal(
    later.status,
    0,
    "a file an earlier line will write is only a warning",
  );
  assert.match(later.stdout, /modele\.md` INTROUVABLE/);
  writeFileSync(join(stone, "02.md"), "**Tranches :** `12@RG99`\n");
  writeFileSync(join(root, "docs/mvp/jalons/l9a-fiche.md"), "x".repeat(11_000));
  const { stdout, status } = run("lint", "l9a");
  assert.equal(status, 1);
  assert.match(stdout, /RG99` INTROUVABLE/);
  assert.match(stdout, /fiche de 11 Ko/);
});

test("run only accepts checks, without shell metacharacters", () => {
  for (const args of [
    ["railway", "up"],
    ["pnpm", "exec", "supabase", "db", "push"],
    ["pnpm", "test", "a;b"],
    ["pnpm", "add", "x"],
    ["pnpm", "exec", "test"].concat("&"),
  ])
    assert.equal(run("run", "--", ...args).status, 1, args.join(" "));
});

test("resume and usage read the transcript of an interrupted line", () => {
  const dir = join(logs, root.replace(/[^a-z0-9]/gi, "-"), "s1", "subagents");
  mkdirSync(dir, { recursive: true });
  const timestamp = "2026-12-19T10:00:00.000Z";
  const usage = {
    input_tokens: 0,
    cache_creation_input_tokens: 1000,
    cache_read_input_tokens: 150_000,
    output_tokens: 100,
  };
  const say = (id, content) => ({
    type: "assistant",
    timestamp,
    message: { id, model: "claude-opus-5-5", usage, content },
  });
  const entries = [
    say("m1", [
      {
        type: "tool_use",
        id: "t1",
        name: "Edit",
        input: { file_path: "C:\\w\\influx\\apps\\api\\src\\a.ts" },
      },
    ]),
    say("m1", [
      {
        type: "tool_use",
        id: "t2",
        name: "Bash",
        input: { command: "pnpm check:fast" },
      },
    ]),
    {
      type: "user",
      timestamp,
      message: {
        content: [
          {
            type: "tool_result",
            tool_use_id: "t2",
            is_error: true,
            content: "",
          },
        ],
      },
    },
    say("m2", [
      {
        type: "tool_use",
        id: "t3",
        name: "Bash",
        input: { command: "pnpm lint | tail -5" },
      },
    ]),
    {
      type: "user",
      timestamp,
      message: {
        content: [{ type: "tool_result", tool_use_id: "t3", content: "ok" }],
      },
    },
    say("m2", [{ type: "text", text: "Reste le test de concurrence." }]),
    {
      type: "assistant",
      timestamp,
      message: {
        id: "e",
        model: "<synthetic>",
        content: [{ type: "text", text: "You've hit your limit" }],
      },
    },
  ];
  writeFileSync(
    join(dir, "agent-abc.jsonl"),
    entries.map((entry) => JSON.stringify(entry)).join("\n"),
  );
  writeFileSync(
    join(dir, "agent-abc.meta.json"),
    JSON.stringify({ description: "L9A-02", effort: "high" }),
  );
  const { stdout } = run("resume", "l9a", "02");
  for (const part of [
    "apps/api/src/a.ts",
    "en erreur : pnpm check:fast",
    "masqué par un filtre : pnpm lint",
    "Reste le test",
    "hit your limit",
    "Agent neuf",
  ])
    assert.ok(stdout.includes(part), part);
  // Two messages: 2 × (1.25 × 1000 + 0.1 × 150,000 + 5 × 100) = 33.5k.
  assert.match(
    run("usage", "l9a", "--write").stdout,
    /\| 02 \| opus-5-5 · high \| 2 \| 151 \| 151 \| 0 \| 34 \|/,
  );
  assert.match(
    readFileSync(join(stone, "conso.md"), "utf8"),
    /Total sous-agents/,
  );
});
