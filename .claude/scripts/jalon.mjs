// Milestone tool of the D77 chain (amendment of 2026-12-19): gives an agent in ONE call what it used
// to rebuild in 10 to 40 turns, keeps the resume state of a line, measures what each line costs.
// No dependency. Usage: node .claude/scripts/jalon.mjs <command> (help without argument).
// Why: docs/claude-code/optimisation-tokens.md. Tests: node --test .claude/scripts/jalon.test.mjs
import { spawn, spawnSync } from "node:child_process";
import {
  appendFileSync,
  closeSync,
  existsSync,
  mkdirSync,
  openSync,
  readdirSync,
  readFileSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { homedir, tmpdir } from "node:os";
import { basename, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const SELF = fileURLToPath(import.meta.url);
const ROOT = process.env.JALON_ROOT ?? resolve(import.meta.dirname, "../..");
const MVP = join(ROOT, "docs/mvp");
const PART = 27_000; // characters: the Bash tool cuts its output at 30,000
const MAX_LINES = 400; // same caps as .claude/hooks/guard-read.mjs
const MAX_SLICE = 32 * 1024;
const MAX_WHOLE = 30 * 1024;
const NOTE_MAX = 160; // D77
const WAIT_MS = 270_000; // under the 5-minute life of a sub-agent's prompt cache
const FRESH_ABOVE = 120_000; // context beyond which a fresh agent costs less than a resumed one
const STATES = ["à faire", "en cours", "fait", "arrêt", "à valider", "ignoré"];
const DONE = new Set(["fait", "ignoré"]);

const fail = (message) => {
  console.error(message);
  process.exit(1);
};
const text = (path) => readFileSync(path, "utf8").replace(/\r\n/g, "\n");
const save = (path, content) => {
  const crlf = existsSync(path) && readFileSync(path, "utf8").includes("\r\n");
  writeFileSync(path, crlf ? content.replace(/\n/g, "\r\n") : content);
};
const git = (...args) => {
  const run = spawnSync("git", args, { cwd: ROOT, encoding: "utf8" });
  return run.status === 0 ? run.stdout.trim() : "";
};
const cut = (value, max) =>
  value.length > max ? `${value.slice(0, max - 1)}…` : value;
const plural = (count, word) => `${count} ${word}${count > 1 ? "s" : ""}`;

/** Prints a text in parts that the Bash tool does not cut. */
function print(content, part = 1) {
  if (content.length <= PART) return console.log(content);
  const parts = [""];
  for (const line of content.split("\n")) {
    if (parts.at(-1).length + line.length > PART && parts.at(-1))
      parts.push("");
    parts[parts.length - 1] += `${line}\n`;
  }
  console.log(
    parts[part - 1] ?? `Partie ${part} absente (${parts.length} au total).`,
  );
  if (part < parts.length) {
    const rest = parts.slice(part).map((_, i) => part + i + 1);
    console.log(
      `[partie ${part}/${parts.length} : relance avec --part ${rest.join(", puis --part ")}]`,
    );
  }
}

// --- Milestone files ---------------------------------------------------------------------------

function milestone(id) {
  if (!/^[a-z0-9-]+$/i.test(id ?? ""))
    fail("Identifiant de jalon attendu (ex. l4a).");
  const key = id.toLowerCase();
  for (const base of [join(MVP, "jalons"), join(MVP, "archives/jalons")]) {
    if (existsSync(join(base, key, "run.md")))
      return {
        id: key,
        dir: join(base, key),
        sheet: join(base, `${key}-fiche.md`),
      };
  }
  return fail(`Jalon ${key} : run.md absent. D'abord /jalon-prepare ${key}.`);
}

function rowsOf(run) {
  return run.split("\n").flatMap((line, index) => {
    if (!line.startsWith("|") || /^\|\s*(#|-{2,})/.test(line)) return [];
    const cells = line
      .split("|")
      .slice(1, -1)
      .map((cell) => cell.trim());
    if (cells.length < 8) return [];
    const [n, file, type, model, effort, agent, state] = cells;
    return [
      {
        index,
        n,
        file,
        type,
        model,
        effort,
        agent,
        state,
        note: cells.slice(7).join("|"),
      },
    ];
  });
}

const lineKey = (n) =>
  String(n)
    .toLowerCase()
    .replace(/^0+(?=\d)/, "");
const rowOf = (rows, n) =>
  rows.find((row) => lineKey(row.n) === lineKey(n)) ??
  fail(`Ligne ${n} absente. Lignes : ${rows.map((row) => row.n).join(", ")}.`);

function setRow(stone, n, state, note) {
  if (!STATES.includes(state))
    fail(`État inconnu : ${state} (${STATES.join(", ")}).`);
  if (note && note.length > NOTE_MAX)
    fail(
      `Note de ${note.length} caractères : ${NOTE_MAX} au plus (D77), le détail va au commit.`,
    );
  if (note?.includes("|") || note?.includes("\n"))
    fail("Note : ni « | » ni retour à la ligne.");
  const path = join(stone.dir, "run.md");
  const lines = text(path).split("\n");
  const row = rowOf(rowsOf(lines.join("\n")), n);
  const { file, type, model, effort, agent } = row;
  const cells = [
    row.n,
    file,
    type,
    model,
    effort,
    agent,
    state,
    note ?? row.note,
  ];
  lines[row.index] = `| ${cells.join(" | ")} |`.replace(/ {2}\|$/, " |");
  save(path, lines.join("\n"));
  return row;
}

// --- Slices: the only way this tool reads a specification or a source file -----------------------

function docOf(name) {
  if (/^\d{2}b?$/.test(name)) {
    const file = readdirSync(MVP).find(
      (entry) => entry.startsWith(`${name}-`) && entry.endsWith(".md"),
    );
    return file && join(MVP, file);
  }
  const path = resolve(ROOT, name);
  if (
    !path.startsWith(ROOT) ||
    /(^|[\\/])(\.env(?!\.example)|\.operator-secrets)/.test(path)
  )
    return;
  return existsSync(path) && statSync(path).isFile() ? path : undefined;
}

function section(lines, title) {
  const wanted = title.toLowerCase();
  const start = lines.findIndex(
    (l) => /^#+ /.test(l) && l.toLowerCase().includes(wanted),
  );
  if (start < 0) return;
  const level = /^#+/.exec(lines[start])[0].length;
  const next = lines.findIndex(
    (l, i) => i > start && /^#+ /.test(l) && /^#+/.exec(l)[0].length <= level,
  );
  return [start + 1, next < 0 ? lines.length : next];
}

function rule(lines, id) {
  const head = new RegExp(`^\\W*${id}\\b(?!.*\\bRG\\d+ à)`);
  let start = lines.findIndex((l) => head.test(l) && /^\W*\*\*|^[|#-]/.test(l));
  if (start < 0)
    start = lines.findIndex((l) => new RegExp(`\\b${id}\\b`).test(l));
  if (start < 0) return;
  if (lines[start].startsWith("|")) return [start + 1, start + 1];
  const stop = lines.findIndex(
    (l, i) => i > start && /^(\*\*RG\d|#+ )/.test(l),
  );
  return [start + 1, Math.min(stop < 0 ? lines.length : stop, start + 40)];
}

/** One reference: 12:100-180 · 12#8. · 12@RG40 · toc:12 · D45 · D45+ · path/file.ts[:a-b|#title]. */
export function slice(ref) {
  const decision = /^(D\d+|DZ-\d+)(\+?)$/.exec(ref);
  if (decision) {
    if (decision[2])
      return slice(`docs/mvp/decisions-detail.md#${decision[1]} —`);
    const row = text(join(MVP, "decisions.md"))
      .split("\n")
      .find((l) => l.startsWith(`| ${decision[1]} `));
    return `=== ${ref}\n${row ?? "ABSENTE de decisions.md"}`;
  }
  const toc = /^toc:(\d{2}b?)$/.exec(ref);
  if (toc) return slice(`docs/mvp/INDEX.md#${toc[1]}-`);
  const [, name, kind, arg] = /^(.+?)(?:([:#@])(.+))?$/.exec(ref) ?? [];
  const path = docOf(name);
  if (!path) return `=== ${ref}\nINTROUVABLE`;
  const lines = text(path).split("\n");
  let range = [1, lines.length];
  if (kind === ":") {
    const numbers = /^(\d+)(?:-(\d+))?$/.exec(arg);
    if (!numbers) return `=== ${ref}\nPLAGE INVALIDE (a-b)`;
    range = [
      Number(numbers[1]),
      Math.min(Number(numbers[2] ?? numbers[1]), lines.length),
    ];
  } else if (kind === "#") range = section(lines, arg);
  else if (kind === "@") range = rule(lines, arg);
  else if (statSync(path).size > MAX_WHOLE)
    return `=== ${ref}\nREFUSÉ : ${Math.round(statSync(path).size / 1024)} Ko, ${lines.length} lignes ; cite une plage (D77).`;
  if (!range) return `=== ${ref}\nINTROUVABLE dans ${basename(path)}`;
  const [from, to] = [range[0], Math.min(range[1], range[0] + MAX_LINES - 1)];
  let body = lines.slice(from - 1, to).join("\n");
  let tail =
    to < range[1]
      ? `\n[coupé à ${MAX_LINES} lignes sur ${range[1] - from + 1}]`
      : "";
  if (body.length > MAX_SLICE) {
    body = body.slice(0, MAX_SLICE);
    tail = `\n[coupé à ${MAX_SLICE / 1024} Ko]`;
  }
  return `=== ${ref} (${basename(path)}, l. ${from}-${to})\n${body}${tail}`;
}

/** References of the « **Tranches :** » paragraph of a commit prompt. */
export function refsOf(prompt) {
  const paragraph =
    /^\*\*Tranches :\*\*([\s\S]*?)(?=\n\s*\n|\n\*\*|$(?![\s\S]))/m.exec(
      prompt,
    )?.[1] ?? "";
  return [...paragraph.matchAll(/`([^`]+)`/g)].map((match) => match[1]);
}

// --- Resume notes --------------------------------------------------------------------------------

const KINDS = {
  fait: "Fait",
  decision: "Décision",
  probleme: "Problème",
  reste: "Reste",
  suite: "Suite",
};
const notesPath = (stone) => join(stone.dir, "reprise.md");
const readNotes = (stone) =>
  existsSync(notesPath(stone))
    ? text(notesPath(stone))
        .split("\n")
        .flatMap((line) => {
          const match = /^- (\S+) · (\S+) · ([^:]+) : (.*)$/.exec(line);
          return match
            ? [
                {
                  n: match[1],
                  at: match[2],
                  kind: match[3],
                  body: match[4],
                  line,
                },
              ]
            : [];
        })
    : [];

function addNote(stone, n, kind, body) {
  if (!KINDS[kind]) fail(`Type de note : ${Object.keys(KINDS).join(", ")}.`);
  if (!body) fail("Note vide.");
  const path = notesPath(stone);
  if (!existsSync(path))
    writeFileSync(
      path,
      `# Reprise du jalon ${stone.id.toUpperCase()} (locale, non commitée)\n`,
    );
  const at = new Date().toISOString().slice(0, 16);
  appendFileSync(
    path,
    `- ${n} · ${at} · ${KINDS[kind]} : ${cut(body.replace(/\s+/g, " "), 400)}\n`,
  );
}

// --- Transcripts: what an interrupted line did, and what every line cost ---------------------------

function transcripts() {
  const slug = ROOT.replace(/[^a-z0-9]/gi, "-").toLowerCase();
  const base =
    process.env.JALON_TRANSCRIPTS ?? join(homedir(), ".claude/projects");
  if (!existsSync(base)) return;
  const name = readdirSync(base).find((entry) => entry.toLowerCase() === slug);
  return name && join(base, name);
}

function agentsOf(id) {
  const base = transcripts();
  if (!base) return [];
  const label = new RegExp(`^${id}[- ](.+)$`, "i");
  return readdirSync(base, { withFileTypes: true })
    .filter(
      (entry) =>
        entry.isDirectory() && existsSync(join(base, entry.name, "subagents")),
    )
    .flatMap((entry) => {
      const dir = join(base, entry.name, "subagents");
      return readdirSync(dir).flatMap((file) => {
        if (!file.endsWith(".meta.json")) return [];
        try {
          const meta = JSON.parse(readFileSync(join(dir, file), "utf8"));
          const name = label.exec(meta.description ?? "")?.[1];
          const path = join(dir, file.replace(".meta.json", ".jsonl"));
          if (!name || !existsSync(path)) return [];
          const agentId = file.replace(/^agent-|\.meta\.json$/g, "");
          return [
            { name, path, agentId, effort: meta.effort, session: entry.name },
          ];
        } catch {
          return [];
        }
      });
    });
}

/** Reads a transcript: tokens, context, edited files, test commands, last words. */
export function analyse(path) {
  const out = {
    turns: 0,
    first: 0,
    last: 0,
    peak: 0,
    fresh: 0,
    write5: 0,
    write1: 0,
    read: 0,
    output: 0,
  };
  const more = {
    model: "",
    edited: new Set(),
    commands: [],
    said: [],
    error: "",
    start: 0,
    end: 0,
  };
  const messages = new Map();
  const calls = new Map();
  for (const line of readFileSync(path, "utf8").split("\n")) {
    if (!line) continue;
    let entry;
    try {
      entry = JSON.parse(line);
    } catch {
      continue;
    }
    const message = entry.message;
    const at = Date.parse(entry.timestamp) || 0;
    if (at) {
      more.start ||= at;
      more.end = at;
    }
    if (!message || !Array.isArray(message.content)) continue;
    if (entry.type === "user") {
      for (const block of message.content) {
        const call =
          block.type === "tool_result" && calls.get(block.tool_use_id);
        if (call)
          call.ok =
            !block.is_error &&
            !/\[exit [1-9]/.test(JSON.stringify(block.content ?? ""));
      }
      continue;
    }
    if (entry.type !== "assistant") continue;
    if (message.model === "<synthetic>") {
      more.error = message.content.map((block) => block.text ?? "").join(" ");
      continue;
    }
    const usage = message.usage ?? {};
    if (!messages.has(message.id)) {
      const write = usage.cache_creation_input_tokens ?? 0;
      const hour = usage.cache_creation?.ephemeral_1h_input_tokens ?? 0;
      const context =
        (usage.input_tokens ?? 0) +
        write +
        (usage.cache_read_input_tokens ?? 0);
      messages.set(message.id, 0);
      more.model = message.model;
      more.error = "";
      out.turns += 1;
      out.first ||= context;
      out.last = context;
      out.peak = Math.max(out.peak, context);
      out.fresh += usage.input_tokens ?? 0;
      out.write5 += write - hour;
      out.write1 += hour;
      out.read += usage.cache_read_input_tokens ?? 0;
    }
    const known = messages.get(message.id);
    if ((usage.output_tokens ?? 0) > known) {
      out.output += usage.output_tokens - known;
      messages.set(message.id, usage.output_tokens);
    }
    for (const block of message.content) {
      if (block.type === "text" && block.text.trim())
        more.said.push(block.text.trim());
      if (block.type !== "tool_use") continue;
      if (/^(Edit|Write)$/.test(block.name) && block.input.file_path)
        more.edited.add(
          block.input.file_path
            .replaceAll("\\", "/")
            .replace(/^.*\/influx\//, ""),
        );
      const command =
        block.name === "Bash" ? String(block.input.command ?? "") : "";
      if (
        /pnpm .*(test|check|lint|typecheck|build)/.test(command) &&
        !command.includes("<<")
      ) {
        const call = {
          command: cut(command.replace(/\s+/g, " "), 170),
          ok: undefined,
        };
        more.commands.push(call);
        calls.set(block.id, call);
      }
    }
  }
  // Input-equivalent tokens: the published price ratios of the cache and of the output.
  const cost =
    out.fresh +
    1.25 * out.write5 +
    2 * out.write1 +
    0.1 * out.read +
    5 * out.output;
  return { ...out, ...more, cost };
}

// --- Commands ------------------------------------------------------------------------------------

const commands = {
  /** Orchestrator: where the milestone stands and the next line, in ten lines instead of run.md. */
  state([id]) {
    const stone = milestone(id);
    const rows = rowsOf(text(join(stone.dir, "run.md")));
    const by = (state) => rows.filter((row) => row.state === state);
    const list = (state) =>
      by(state)
        .map((row) => row.n)
        .join(", ") || "—";
    console.log(
      `${stone.id.toUpperCase()} : ${rows.filter((r) => DONE.has(r.state)).length}/${rows.length} lignes faites`,
    );
    console.log(
      `en cours : ${list("en cours")} · arrêt : ${list("arrêt")} · à valider : ${list("à valider")}`,
    );
    const next = rows.find((row) => !DONE.has(row.state));
    if (!next) console.log("suivante : aucune, jalon terminé");
    else {
      console.log(
        `suivante : ${next.n} · type ${next.type} · modèle ${next.model} · effort ${next.effort} · agent ${next.agent} · état ${next.state}`,
      );
      if (next.note) console.log(`note : ${next.note}`);
      if (next.state === "en cours")
        console.log(
          `interrompue : node .claude/scripts/jalon.mjs resume ${stone.id} ${next.n}`,
        );
    }
    const tracked = git("rev-parse", "--verify", "--quiet", "origin/main");
    const ahead = git("log", "origin/main..HEAD", "--format=%h %s")
      .split("\n")
      .filter(Boolean);
    const counted = ahead.filter(
      (line) => !/^\S+ (docs|test)(\(|:|!)/.test(line),
    );
    console.log(
      !tracked
        ? "non poussés : inconnu (origin/main absent)"
        : `non poussés : ${plural(ahead.length, "commit")}, dont ${counted.length} hors docs et test (seuil D76 : 3)`,
    );
    const dirty = git("status", "--short").split("\n").filter(Boolean);
    if (dirty.length)
      console.log(
        `arbre : ${plural(dirty.length, "fichier")} en attente\n${dirty.slice(0, 8).join("\n")}`,
      );
  },

  /** Changes the state (and the note) of a line of run.md. */
  set([id, n, state, ...note]) {
    const stone = milestone(id);
    const row = setRow(stone, n, state, note.join(" ") || undefined);
    console.log(`${stone.id.toUpperCase()}-${row.n} : ${row.state} → ${state}`);
  },

  /** Executor: everything the line needs, in one call; marks the line « en cours ». */
  brief([id, n], options) {
    const stone = milestone(id);
    const rows = rowsOf(text(join(stone.dir, "run.md")));
    const row = rowOf(rows, n);
    const before = rows
      .slice(0, rows.indexOf(row))
      .find((other) => !DONE.has(other.state));
    if (before && !options.force)
      fail(
        `ETAT: arret ordre — la ligne ${before.n} est « ${before.state} » (--force pour passer outre).`,
      );
    if (DONE.has(row.state))
      fail(
        `ETAT: arret argument — la ligne ${row.n} est déjà « ${row.state} ».`,
      );
    const promptPath = join(stone.dir, row.file);
    if (!existsSync(promptPath))
      fail(`ETAT: arret argument — ${row.file} absent.`);
    const prompt = text(promptPath);
    const notes = readNotes(stone);
    const own = notes.filter((note) => lineKey(note.n) === lineKey(row.n));
    const handed = notes
      .filter((note) => note.kind === KINDS.suite && !own.includes(note))
      .slice(-4);
    const out = [
      `# ${stone.id.toUpperCase()}-${row.n} · type ${row.type} · modèle ${row.model} · effort ${row.effort} · agent ${row.agent}`,
      `HEAD ${git("rev-parse", "--short", "HEAD")} · dossier ${stone.dir.slice(ROOT.length + 1).replaceAll("\\", "/")}`,
    ];
    if (own.length)
      out.push(
        "",
        "## Reprise : déjà fait sur cette ligne, ne pas refaire",
        ...own.map((note) => note.line),
      );
    if (handed.length)
      out.push(
        "",
        "## Notes des lignes précédentes",
        ...handed.map((note) => note.line),
      );
    out.push(
      "",
      "## Prompt",
      prompt.trim(),
      "",
      "## Fiche (contrat)",
      existsSync(stone.sheet) ? text(stone.sheet).trim() : "ABSENTE",
    );
    const refs = refsOf(prompt);
    if (refs.length) out.push("", "## Tranches citées", ...refs.map(slice));
    if (/^(fix|revue|cloture)$/.test(row.type))
      out.push(
        "",
        `Annexe à lire par section : ${row.type === "fix" ? "§ Revue (constats de ce correctif)" : "entière"}.`,
      );
    print(out.join("\n"), options.part);
    if (row.state === "à faire" && options.part === 1 && !options.dry)
      setRow(stone, row.n, "en cours");
  },

  /** Several slices in one call. */
  read(refs, options) {
    if (!refs.length)
      fail(
        "Références attendues : 12:100-180 · 12#8. · 12@RG40 · toc:12 · D45 · D45+ · chemin[:a-b]",
      );
    print(refs.map(slice).join("\n\n"), options.part);
  },

  /** Adds a resume note: survives a limit, a crash or a compaction. */
  note([id, n, kind, ...body]) {
    const stone = milestone(id);
    addNote(
      stone,
      rowOf(rowsOf(text(join(stone.dir, "run.md"))), n).n,
      kind,
      body.join(" "),
    );
    console.log("noté");
  },

  /** What an interrupted line did (notes, tree, transcript), and how to restart at least cost. */
  resume([id, n]) {
    const stone = milestone(id);
    const row = rowOf(rowsOf(text(join(stone.dir, "run.md"))), n);
    const own = readNotes(stone).filter(
      (note) => lineKey(note.n) === lineKey(row.n),
    );
    const out = [
      `# Reprise ${stone.id.toUpperCase()}-${row.n} · état ${row.state}`,
      "",
      "## Notes de l'agent",
    ];
    out.push(...(own.length ? own.map((note) => note.line) : ["aucune"]));
    out.push(
      "",
      "## Arbre",
      git("status", "--short") || "propre",
      git("diff", "HEAD", "--stat") || "",
    );
    const last = agentsOf(stone.id)
      .filter((agent) => lineKey(agent.name.split(" ")[0]) === lineKey(row.n))
      .map((agent) => ({ ...agent, ...analyse(agent.path) }))
      .sort((a, b) => b.end - a.end)[0];
    if (!last)
      out.push(
        "",
        "## Transcript",
        "aucun : relancer la ligne dans un agent neuf.",
      );
    else {
      const commandsRun = [
        ...new Map(last.commands.map((call) => [call.command, call])).values(),
      ].slice(-8);
      // A filter (| tail) returns its own exit code: such a check proves nothing by itself.
      const verdict = ({ ok, command }) => {
        if (ok === undefined) return "sans résultat";
        if (!ok) return "en erreur";
        return /\||;/.test(command)
          ? "lancée, verdict masqué par un filtre"
          : "verte";
      };
      out.push(
        "",
        `## Transcript (agent ${last.agentId}, ${last.turns} tours, contexte ${Math.round(last.last / 1000)}k)`,
      );
      out.push(
        `arrêt : ${last.error || "aucune erreur enregistrée"} · dernier événement ${new Date(last.end).toISOString()}`,
      );
      out.push(`fichiers écrits : ${[...last.edited].join(", ") || "aucun"}`);
      out.push(
        "dernières vérifications (à rejouer si le code a changé depuis) :",
        ...commandsRun.map((call) => `- ${verdict(call)} : ${call.command}`),
      );
      out.push(
        "derniers messages :",
        ...last.said
          .slice(-3)
          .map((said) => `- ${cut(said.replace(/\s+/g, " "), 500)}`),
      );
      out.push("", "## Conseil");
      out.push(
        last.last > FRESH_ABOVE
          ? `Agent neuf (contexte de ${Math.round(last.last / 1000)}k : le recharger coûte plus que ce résumé).`
          : `SendMessage à ${last.agentId} si cet agent appartient à la session en cours, sinon agent neuf.`,
      );
    }
    print(out.join("\n"));
  },

  /** Checks a prepared milestone: sizes, references, order; no agent needed. */
  lint([id]) {
    const stone = milestone(id);
    const run = text(join(stone.dir, "run.md"));
    const rows = rowsOf(run);
    const errors = [];
    const warnings = [];
    if (!existsSync(stone.sheet)) errors.push("fiche absente");
    else if (statSync(stone.sheet).size > 10 * 1024)
      errors.push(
        `fiche de ${Math.round(statSync(stone.sheet).size / 1024)} Ko (10 au plus) : déplacer vers annexe.md`,
      );
    for (const row of rows) {
      if (!STATES.includes(row.state))
        errors.push(`${row.n} : état « ${row.state} » inconnu`);
      if (row.note.length > NOTE_MAX)
        warnings.push(`${row.n} : note de ${row.note.length} caractères`);
      const path = join(stone.dir, row.file);
      if (!existsSync(path)) {
        errors.push(`${row.n} : ${row.file} absent`);
        continue;
      }
      const prompt = text(path);
      if (Buffer.byteLength(prompt) > 2.5 * 1024)
        warnings.push(
          `${row.n} : prompt de ${Buffer.byteLength(prompt)} octets (2 Ko visés)`,
        );
      const slices = refsOf(prompt).map((ref) => [ref, slice(ref)]);
      for (const [ref, body] of slices)
        if (/\n(INTROUVABLE|REFUSÉ|PLAGE|ABSENTE)/.test(body))
          // A model that an earlier line of the milestone writes does not exist yet: not an error.
          (ref.startsWith(`docs/mvp/jalons/${stone.id}/`) && row !== rows[0]
            ? warnings
            : errors
          ).push(`${row.n} : \`${ref}\` ${body.split("\n")[1]}`);
      const total = slices.reduce((sum, [, body]) => sum + body.length, 0);
      if (total > 40_000)
        warnings.push(
          `${row.n} : ${Math.round(total / 1000)}k caractères de tranches (40k visés) : scinder la ligne ou resserrer`,
        );
      if (row.type === "commit" && !slices.length)
        warnings.push(`${row.n} : aucune ligne « **Tranches :** »`);
    }
    console.log(
      [
        ...errors.map((e) => `ERREUR ${e}`),
        ...warnings.map((w) => `à voir ${w}`),
      ].join("\n") || "rien à signaler",
    );
    console.log(
      `${rows.length} lignes · ${plural(errors.length, "erreur")} · ${plural(warnings.length, "avertissement")}`,
    );
    if (errors.length) process.exitCode = 1;
  },

  /** Lot framing in one call: 00 §7, 21 §7, backlog due, cited decisions. */
  lot([number], options) {
    if (!/^\d+(bis|ter)?$/.test(number ?? "")) fail("Numéro de lot attendu.");
    const frame = slice(`00#Lot ${number} —`);
    const plan = text(docOf("21")).split("\n");
    const road =
      plan.find((line) => line.startsWith(`| **${number} — `)) ??
      "ABSENTE de 21 §7";
    const ids = [...new Set(`${frame}\n${road}`.match(/\bD\d+\b/g) ?? [])];
    const out = [
      frame,
      "",
      "=== 21 §7",
      road,
      "",
      "=== Décisions citées",
      ...ids.map((d) => slice(d).split("\n")[1]),
    ];
    out.push(
      "",
      `=== Reliquat à échéance du lot (21 §8)`,
      ...backlog(plan, new RegExp(`Lot ${number}\\b|L${number}[A-Z]\\b`), true),
    );
    print(out.join("\n"), options.part);
  },

  /** Backlog lines of 21 §8 whose deadline matches a word. */
  backlog([word], options) {
    if (!word) fail("Échéance attendue (ex. « Avant production », « Lot 5 »).");
    print(
      backlog(text(docOf("21")).split("\n"), new RegExp(word, "i")).join("\n"),
      options.part,
    );
  },

  /** Cost of each line, from the transcripts; --write keeps it in <id>/conso.md. */
  usage([id], options) {
    const stone = milestone(id);
    const rows = rowsOf(text(join(stone.dir, "run.md")));
    const found = agentsOf(stone.id).map((agent) => ({
      ...agent,
      ...analyse(agent.path),
    }));
    if (!found.length)
      fail("Aucun transcript (conservés 30 jours par défaut).");
    found.sort((a, b) => a.start - b.start);
    const k = (value) => Math.round(value / 1000);
    const total = (key) => found.reduce((sum, agent) => sum + agent[key], 0);
    const lines = found.map(
      (a) =>
        `| ${a.name} | ${a.model.replace("claude-", "")} · ${a.effort ?? "—"} | ${a.turns} | ${k(a.first)} | ${k(a.peak)} | ${k(a.output)} | ${k(a.cost)} |`,
    );
    const out = [
      `# Consommation du jalon ${stone.id.toUpperCase()}`,
      "",
      "> Milliers de tokens, lus dans les transcripts par `jalon.mjs usage`. « Éq. » : équivalent entrée (écriture de cache ×1,25 ou ×2, lecture ×0,1, sortie ×5), hors écart de prix entre modèles.",
      "",
      "| Ligne | Modèle · effort | Tours | Contexte initial | Contexte max | Sortie | Éq. |",
      "|---|---|---|---|---|---|---|",
      ...lines,
      "",
      `**Total sous-agents** : ${found.length} agents pour ${rows.length} lignes, ${total("turns")} tours, ${(total("cost") / 1e6).toFixed(1)} M éq., soit ${k(total("cost") / found.length)}k par agent et ${k(total("cost") / total("turns"))}k par tour.`,
    ];
    console.log(out.join("\n"));
    if (options.write) save(join(stone.dir, "conso.md"), `${out.join("\n")}\n`);
  },

  /** Runs a check detached, waits at most 4 min 30, prints only the verdict and the failures. */
  async run(_, options) {
    const [tool, ...args] = options.rest;
    const words = args.filter(
      (arg, i) =>
        !arg.startsWith("-") && !/^(--filter|-F)$/.test(args[i - 1] ?? ""),
    );
    const script =
      words[0] === "run" || words[0] === "exec" ? words[1] : words[0];
    const allowed =
      /^(test(:[a-z0-9]+)?|check(:fast)?|lint|typecheck|build|format:check)$/;
    if (
      tool !== "pnpm" ||
      !(
        allowed.test(script ?? "") ||
        (script === "playwright" && words[2] === "test")
      )
    )
      fail(
        "run : seulement pnpm test*, check*, lint, typecheck, build, format:check ou exec playwright test.",
      );
    const unsafe = args.find((arg) => /[&|<>;`$"%^!\r\n]/.test(arg));
    if (unsafe)
      fail(
        `run : caractère refusé dans « ${unsafe} » ; lance la commande directement avec Bash.`,
      );
    const dir = join(tmpdir(), "influx-jalon");
    mkdirSync(dir, { recursive: true });
    const log = join(
      dir,
      `${Date.now()}-${script.replace(":", "-")}.log`,
    ).replaceAll("\\", "/");
    const child = spawn(
      process.execPath,
      [SELF, "exec-detached", log, "--", ...args],
      { cwd: ROOT, detached: true, stdio: "ignore", windowsHide: true },
    );
    child.unref();
    await wait(log);
  },

  wait: ([log]) => wait(log ?? fail("Journal attendu.")),

  async "exec-detached"([log], options) {
    const fd = openSync(log, "a");
    const start = Date.now();
    const command = ["pnpm", ...options.rest]
      .map((arg) => (/\s/.test(arg) ? `"${arg}"` : arg))
      .join(" ");
    const child = spawn(command, {
      cwd: ROOT,
      shell: true,
      stdio: ["ignore", fd, fd],
      windowsHide: true,
    });
    const code = await new Promise((done) =>
      child.on("close", done).on("error", () => done(127)),
    );
    closeSync(fd);
    writeFileSync(
      `${log}.exit`,
      `${code ?? 1} ${Math.round((Date.now() - start) / 1000)}`,
    );
  },
};

function backlog(plan, due, inText = false) {
  return plan.flatMap((line, i) => {
    const cells = line.split("|").map((cell) => cell.trim());
    if (
      cells.length < 6 ||
      !/^\| /.test(line) ||
      cells[1] === "#" ||
      i < plan.findIndex((l) => l.startsWith("## 8."))
    )
      return [];
    const when = cells.slice(3, -2).join("|");
    if (
      /^\**Soldé/.test(when) ||
      !(due.test(when) || (inText && due.test(cells[2])))
    )
      return [];
    return [
      `l. ${i + 1} · ${cells[1]} · ${cut(when, 90)} · ${cut(cells[2], 260)}`,
    ];
  });
}

async function wait(log) {
  const until = Date.now() + WAIT_MS;
  while (!existsSync(`${log}.exit`)) {
    if (Date.now() > until) {
      console.log(
        `[en cours] ${log}\nencore en marche : node .claude/scripts/jalon.mjs wait ${log}`,
      );
      return;
    }
    await new Promise((done) => setTimeout(done, 500));
  }
  const [code, seconds] = text(`${log}.exit`).split(" ");
  // eslint-disable-next-line no-control-regex
  const lines = text(log)
    .replace(/\u001b\[[0-9;?]*[a-zA-Z]/g, "")
    .split("\n")
    .filter((line) => line.trim());
  console.log(`[exit ${code}] ${seconds} s · journal ${log}`);
  if (code !== "0") {
    const bad = lines.flatMap((line, i) =>
      /✗|✘|×|\bFAIL\b|Error:|error TS|\d+\) \[|Expected|Received|\[warn\]/.test(
        line,
      )
        ? [`${i + 1}: ${cut(line.trim(), 240)}`]
        : [],
    );
    console.log(
      [...new Set(bad)].slice(0, 40).join("\n"),
      "\n--- fin du journal",
    );
  }
  console.log(
    lines
      .slice(code === "0" ? -8 : -15)
      .map((line) => cut(line, 240))
      .join("\n"),
  );
  process.exitCode = Number(code) ? 1 : 0;
}

const HELP = `node .claude/scripts/jalon.mjs <commande>
  state <id>                       avancement et ligne suivante (orchestrateur)
  brief <id> <n> [--part k]        tout le contexte d'une ligne en un appel (exécutant)
  read <ref>... [--part k]         tranches : 12:100-180 · 12#8. · 12@RG40 · toc:12 · D45 · D45+ · chemin[:a-b]
  note <id> <n> <type> <texte>     type : fait, decision, probleme, reste, suite
  resume <id> <n>                  point de reprise d'une ligne interrompue
  set <id> <n> <état> [note]       état : ${STATES.join(", ")}
  lint <id>                        contrôle d'un jalon préparé
  lot <N> · backlog <échéance>     cadrage d'un lot · reliquat de 21 §8
  usage <id> [--write]             consommation par ligne (conso.md)
  run -- pnpm … · wait <journal>   vérification longue, verdict filtré (Bash timeout 300000)`;

if (process.argv[1] && resolve(process.argv[1]) === SELF) {
  const [command, ...argv] = process.argv.slice(2);
  const split = argv.indexOf("--");
  const own = split < 0 ? argv : argv.slice(0, split);
  const part = own.indexOf("--part");
  const options = {
    rest: split < 0 ? [] : argv.slice(split + 1),
    part: part < 0 ? 1 : Number(own[part + 1]) || 1,
    force: own.includes("--force"),
    write: own.includes("--write"),
    dry: own.includes("--dry"),
  };
  const args = own.filter(
    (arg, i) => !arg.startsWith("--") && (part < 0 || i !== part + 1),
  );
  if (!Object.hasOwn(commands, command ?? "")) console.log(HELP);
  else await commands[command](args, options);
}
