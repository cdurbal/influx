// D77 read guard for Google Antigravity (PreToolUse on read_file, view_file, run_command).
// Ported from .claude/hooks/guard-read.mjs: a large file of docs/mvp/ (> 30 KB) is never read
// whole. Reads require a bounded line range of at most 400 lines and at most 32 KB; shell commands
// dumping such a file whole without a range/filter are refused too.
// Strict protojson stdout contract: {"decision":"allow"} or {"decision":"deny","reason":"..."}.
import { readFileSync, statSync } from "node:fs";
import { isAbsolute, resolve } from "node:path";

const MAX_BYTES = 30 * 1024;
const MAX_LINES = 400;
const MAX_SLICE_BYTES = 32 * 1024;
const HINT =
  'Find the slice first (search "^## <file>" in docs/mvp/INDEX.md, or search the rule id), ' +
  `then read_file with StartLine and EndLine (${MAX_LINES} lines at most, ${Math.round(MAX_SLICE_BYTES / 1024)} KB max).`;

const DOC_PATH = /(?:^|\/)docs\/mvp\/.+\.md$/i;
const SHELL_DOC_PATH = /[^\s"'`;|&<>()]*docs[\\/]+mvp[\\/]+[^\s"'`;|&<>()]+?\.md\b/gi;
const WHOLE_READER =
  /(?:^|[\s;|&(])(?:cat|type|gc|get-content|less|more|bat|nl)(?=\s)|\bgit\s+show\s+\S*:/i;
const RANGE_OR_FILTER =
  /(?:^|[\s;|&(])(?:head|tail|grep|rg|wc|awk|select-string|sls|findstr)(?=\s|$)|\bsed\s+-n\b|\s-(?:TotalCount|Tail|First|Last|Skip)\b/i;

const kb = (bytes) => Math.round(bytes / 1024);
const shortName = (p) => p.replaceAll("\\", "/").split("/").slice(-2).join("/");

function allow() {
  process.stdout.write(JSON.stringify({ decision: "allow" }));
  process.exit(0);
}

function deny(reason) {
  process.stdout.write(
    JSON.stringify({
      decision: "deny",
      reason: `D77: ${reason}`,
    }),
  );
  process.exit(0);
}

function toLocalPath(rawPath, baseDir) {
  const gitBashDrive = /^\/([a-z])\//i.exec(rawPath);
  if (gitBashDrive) return `${gitBashDrive[1]}:/${rawPath.slice(3)}`;
  return isAbsolute(rawPath) ? rawPath : resolve(baseDir, rawPath);
}

function sizeOf(filePath) {
  try {
    return statSync(filePath).size;
  } catch {
    return 0;
  }
}

function guardRead(args, baseDir) {
  const rawPath = String(args.Path ?? args.AbsolutePath ?? args.file_path ?? args.path ?? "");
  if (!rawPath) return;
  const normalized = rawPath.replaceAll("\\", "/");
  if (!DOC_PATH.test(normalized)) return;

  const localPath = toLocalPath(rawPath, baseDir);
  const bytes = sizeOf(localPath);
  if (bytes <= MAX_BYTES) return;

  let start = 1;
  let limit = NaN;

  const hasStart = args.StartLine !== undefined && args.StartLine !== null;
  const hasEnd = args.EndLine !== undefined && args.EndLine !== null;
  if (hasStart || hasEnd) {
    start = Math.max(Number(args.StartLine) || 1, 1);
    const end = Number(args.EndLine);
    limit = Number.isFinite(end) ? end - start + 1 : NaN;
  } else if (args.limit !== undefined && args.limit !== null) {
    start = Math.max(Number(args.offset) || 1, 1);
    limit = Number(args.limit);
  }

  if (!(Number.isFinite(limit) && limit > 0 && limit <= MAX_LINES)) {
    deny(`${shortName(normalized)} is ${kb(bytes)} KB (~${Math.round(bytes / 3500)}k tokens). ${HINT}`);
  }

  const lines = readFileSync(localPath, "utf8").split("\n").slice(start - 1, start - 1 + limit);
  const sliceBytes = Buffer.byteLength(lines.join("\n"), "utf8");
  if (sliceBytes > MAX_SLICE_BYTES) {
    deny(
      `${shortName(normalized)}, lines ${start} to ${start + limit - 1}, is ${kb(sliceBytes)} KB ` +
        `(cap ${kb(MAX_SLICE_BYTES)} KB). Read a smaller range, or search the rule id first.`,
    );
  }
}

function guardShell(args, baseDir) {
  const command = String(args.CommandLine ?? args.command ?? "");
  if (!command) return;
  if (!WHOLE_READER.test(command) || RANGE_OR_FILTER.test(command)) return;
  for (const [match] of command.matchAll(SHELL_DOC_PATH)) {
    const cleanMatch = match.replace(/^\S*?:(?=docs[\\/])/, "");
    const localPath = toLocalPath(cleanMatch, baseDir);
    const bytes = sizeOf(localPath);
    if (bytes > MAX_BYTES) {
      deny(
        `${shortName(cleanMatch)} is ${kb(bytes)} KB: never dump it whole from a shell ` +
          `(cat, type, Get-Content...). ${HINT}`,
      );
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

  if (toolName === "read_file" || toolName === "view_file" || toolName === "read") {
    guardRead(args, baseDir);
  } else if (
    toolName === "run_command" ||
    toolName === "run_shell_command" ||
    toolName === "bash" ||
    toolName === "powershell"
  ) {
    guardShell(args, baseDir);
  }
  allow();
} catch {
  allow();
}
