// Gemini / Antigravity safety & Git isolation guard (PreToolUse).
// Enforces hard boundaries for the Gemini worktree:
// 1. Never switch to, modify, push to, or merge `main`, `production`, or `demo`; never force-push (`--force` / `-f`).
//    (`--force-with-lease` is only allowed when pushing a rebased `gemini-*` branch to `origin`.)
// 2. Never modify `CLAUDE.md`, `.claude/**`, or the main Claude worktree (`Workspaces/influx`).
// 3. Never read or write `.env`, `.env.trial*`, or `.operator-secrets/**` (`.env.local` and
//    `.env.example` remain allowed per D70 / env-secrets).
// 4. Never run `supabase db push` or forbidden Railway commands (`production`, `up`, `run`, `shell`,
//    `environment`, `link`, `down`, `delete`, `ssh`, `connect`, `login`).
// Strict protojson stdout contract: {"decision":"allow"} or {"decision":"deny","reason":"..."}.
import { isAbsolute, normalize, resolve } from "node:path";

const READ_TOOLS = new Set(["read_file", "view_file", "read"]);
const WRITE_TOOLS = new Set([
  "write_file",
  "write_to_file",
  "edit_file",
  "replace_file_content",
  "multi_replace_file_content",
  "write",
  "edit",
]);
const SHELL_TOOLS = new Set(["run_command", "run_shell_command", "bash", "powershell"]);

const FORBIDDEN_SECRET_PATH = /(?:^|\/)(?:\.env$|\.env\.trial[^/]*$|\.operator-secrets(?:\/|$))/i;
const FORBIDDEN_CLAUDE_PATH = /(?:^|\/)(?:CLAUDE\.md$|\.claude(?:\/|$))/i;
const MAIN_WORKTREE_PATH = /\/workspaces\/influx(?:\/|$)/i;

const FORBIDDEN_SHELL_RULES = [
  {
    pattern: /\bgit\s+(?:checkout|switch)\b[^;|&]*\b(?:main|production|demo)\b/i,
    reason: "Gemini agents never switch to `main`, `production`, or `demo`. Stay on your `gemini-*` worktree branch.",
  },
  {
    pattern: /\bgit\s+merge\b/i,
    reason: "Gemini agents never run `git merge`. Integration into `main` is performed by Claude agents after review; use `git rebase origin/main` on `gemini-*`.",
  },
  {
    pattern: /\bgit\s+push\b[^;|&]*(?:--force\b(?!-with-lease)|\s-f\b)/i,
    reason: "Force-pushing (`git push --force` / `-f`) is forbidden.",
  },
  {
    pattern: /\bgit\s+push\b[^;|&]*--force-with-lease\b(?![^;|&]*\borigin\s+gemini-[a-z0-9._-]+\b)/i,
    reason: "`--force-with-lease` is only allowed when pushing explicitly to `origin gemini-*`.",
  },
  {
    pattern: /\bgit\s+push\b[^;|&]*\b(?:main|production|demo)\b/i,
    reason: "Gemini agents never push to `main`, `production`, or `demo`. Push only to your `gemini-*` branch.",
  },
  {
    pattern: /\bgit\s+push\b[^;|&]*:(?:refs\/heads\/)?(?:main|production|demo)\b/i,
    reason: "Gemini agents never push a refspec targeting `main`, `production`, or `demo`.",
  },
  {
    pattern: /\bgit\s+branch\b[^;|&]*\s-[dDmM]\s+(?:main|production|demo)\b/i,
    reason: "Deleting or renaming `main`, `production`, or `demo` is forbidden.",
  },
  {
    pattern: /\bsupabase\s+db\s+push\b/i,
    reason: "`supabase db push` is forbidden for agents (migrations are applied by CI only).",
  },
  {
    pattern: /\brailway\b[^;|&]*(?:(?:-e|--environment)\s+production\b|production\b|\b(?:up|run|shell|environment|link|down|delete|ssh|connect|login)\b)/i,
    reason: "Forbidden Railway command (production access or disallowed subcommand per CLAUDE.md §7 rule 4 & railway-deploy).",
  },
  {
    pattern: /--env\s+production\b/i,
    reason: "Targeting the `production` environment is forbidden without explicit founder action.",
  },
  {
    pattern: /(?:^|[\s"'`\/\\])\.operator-secrets(?:[\/\\]|$)/i,
    reason: "Accessing `.operator-secrets/` is forbidden.",
  },
  {
    pattern: /(?:^|[\s"'`\/\\])\.env(?:\.trial[^\s"'`;|&]*)?(?:[\s"'`;|&]|$)/i,
    reason: "Reading or modifying `.env` or `.env.trial*` is forbidden (only `.env.local` staging and `.env.example` are allowed).",
  },
  {
    pattern: /[\/\\]workspaces[\/\\]influx(?:[\/\\]|$)/i,
    reason: "Accessing the main Claude worktree (`Workspaces/influx`) from the Gemini environment is forbidden.",
  },
  {
    pattern:
      /(?:>|>>|\b(?:rm|del|remove-item|mv|move-item|ren|rename-item|set-content|add-content|out-file|cp|copy-item)\b)[^;|&]*(?:[\/\\]|\s)(?:\.claude\b|CLAUDE\.md\b)/i,
    reason: "Modifying `.claude/` or `CLAUDE.md` from the Gemini environment is forbidden.",
  },
];

function allow() {
  process.stdout.write(JSON.stringify({ decision: "allow" }));
  process.exit(0);
}

function deny(reason) {
  process.stdout.write(
    JSON.stringify({
      decision: "deny",
      reason: `GEMINI-GUARD: ${reason}`,
    }),
  );
  process.exit(0);
}

function normalizePath(rawPath, baseDir) {
  if (!rawPath) return "";
  const resolved = isAbsolute(rawPath) ? normalize(rawPath) : resolve(baseDir, rawPath);
  return resolved.replaceAll("\\", "/");
}

function guardRead(args, baseDir) {
  const rawPath = String(args.Path ?? args.AbsolutePath ?? args.file_path ?? args.path ?? "");
  if (!rawPath) return;
  const fullPath = normalizePath(rawPath, baseDir);
  if (FORBIDDEN_SECRET_PATH.test(fullPath)) {
    deny(`Reading "${rawPath}" is forbidden (.env, .env.trial*, .operator-secrets/**).`);
  }
  if (MAIN_WORKTREE_PATH.test(fullPath)) {
    deny(`Reading from the main Claude worktree ("${rawPath}") is forbidden.`);
  }
}

function guardWrite(args, baseDir) {
  const rawPath = String(
    args.Path ?? args.TargetFile ?? args.AbsolutePath ?? args.file_path ?? args.path ?? "",
  );
  if (!rawPath) return;
  const fullPath = normalizePath(rawPath, baseDir);
  if (FORBIDDEN_SECRET_PATH.test(fullPath)) {
    deny(`Modifying "${rawPath}" is forbidden (.env, .env.trial*, .operator-secrets/**).`);
  }
  if (FORBIDDEN_CLAUDE_PATH.test(fullPath)) {
    deny(`Modifying "${rawPath}" is forbidden: Claude configuration and CLAUDE.md are read-only for Gemini.`);
  }
  if (MAIN_WORKTREE_PATH.test(fullPath)) {
    deny(`Writing into the main Claude worktree ("${rawPath}") is forbidden.`);
  }
}

function guardShell(args) {
  const command = String(args.CommandLine ?? args.command ?? "");
  if (!command) return;
  for (const rule of FORBIDDEN_SHELL_RULES) {
    if (rule.pattern.test(command)) {
      deny(rule.reason);
    }
  }
}

let raw = "";
process.stdin.setEncoding("utf8");
for await (const chunk of process.stdin) raw += chunk;

try {
  const payload = JSON.parse(raw || "{}");
  const toolCall = payload.toolCall ?? payload.tool_call ?? {};
  const toolName = String(toolCall.name ?? payload.tool_name ?? "").toLowerCase();
  const args = toolCall.args ?? payload.tool_input ?? {};
  const baseDir =
    payload.cwd ||
    (Array.isArray(payload.workspacePaths) && payload.workspacePaths[0]) ||
    resolve(import.meta.dirname, "..", "..");

  if (READ_TOOLS.has(toolName)) {
    guardRead(args, baseDir);
  } else if (WRITE_TOOLS.has(toolName)) {
    guardWrite(args, baseDir);
  } else if (SHELL_TOOLS.has(toolName)) {
    guardShell(args);
  }
  allow();
} catch {
  allow();
}
