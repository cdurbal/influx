// X2 = 18 T5.5, the uniqueness of the application path to a message (03 §5 X2; archives/jalons/l4g/modele.md §1, §7;
// L4G-X2). Static, at every run of the CI:
//   - in apps/api/src, the string `messaging.messages` appears in the declared repository alone, and each door
//     that serves the text of a message is called from ONE declared repository: messaging.read_conversation()
//     (the agent's, logged, 0435) from domains/backoffice/conversations/repository.ts, and
//     messaging.read_channel_messages() (a member's own thread, 0433) from domains/conversations/repository.ts;
//   - nothing outside db/schema imports the Drizzle object of the table (a query built on it would not carry the
//     string);
//   - in supabase/migrations, the SQL functions whose body names `messaging.messages` are a CLOSED list: a second
//     SECURITY DEFINER function that would read the messages without journaling fails here first.
// A witness proves each detector finds what it looks for.
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { listSourceFiles, SCRIPT_EXTENSIONS } from "@influx/test-kit/static";
import { describe, expect, it } from "vitest";

const API = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SOURCE = path.join(API, "src");
const MIGRATIONS = path.resolve(API, "..", "..", "supabase", "migrations");

/** The one file of apps/api/src allowed to name the table (03 §5 X2). */
const DECLARED_REPOSITORY = "domains/backoffice/conversations/repository.ts";

/** Each door that serves the text of a message, and the one repository that calls it. */
const MESSAGE_DOORS: Readonly<Record<string, string>> = {
  "messaging.read_conversation": DECLARED_REPOSITORY,
  "messaging.read_channel_messages": "domains/conversations/repository.ts",
};

/**
 * The SQL functions whose body names `messaging.messages`, as of 0444: the logged agent's read (0435), the
 * member's doors (0433), the e-mail of a message (0434), the agent's doors without a body (0436) and his gestures
 * (0437), the reveal and the reassignment (system messages, 0408, 0410, 0424), the export and the erasure of a
 * member's own data (0411, 0412, 0425), the thread and the sender of a message for its detections, never its body
 * (0439, L4H line 02), the kind and the sender of a reported message, never its body, and the system message of a
 * block (0440, L4H line 03), the system message document.shared of an aparté document, never a body (0444, L4I
 * line 01). Adding one is a decision of the line that does, written here.
 */
const SQL_FUNCTIONS_ON_MESSAGES = [
  "matching.reassign_introduction",
  "matching.reveal_identity",
  "messaging.add_conversation_agent",
  "messaging.agent_channel_metadata",
  "messaging.agent_message_cap_counts",
  "messaging.close_conversation",
  // 0445: inserts the card document.available, never reads a body
  "messaging.decide_document",
  "messaging.detection_message_facts",
  // 0447: the dates and roles of the member messages of a direct exchange (its wait), never a body
  "messaging.direct_exchange_reads",
  "messaging.list_my_conversations",
  "messaging.mark_channel_read",
  "messaging.member_unread_count",
  // 0450: the amount tokens of the session's own agent message, never a body served (L4J line 04)
  "messaging.message_amounts",
  "messaging.message_notification_context",
  // 0451: inserts the cards recap.proposed and recap.agreed, never reads a body (L4J line 05)
  "messaging.on_recap_agreement_inserted",
  "messaging.on_recap_inserted",
  // 0447: inserts the card conversation.opened of a direct exchange, never reads a body
  "messaging.open_direct",
  "messaging.pause_conversation",
  "messaging.pose_pair_block",
  // 0450: the role of the party who confided an amount in its aparté, never a text nor an amount
  "messaging.private_amount_source",
  "messaging.read_channel_messages",
  "messaging.read_conversation",
  "messaging.read_my_conversation",
  "messaging.reopen_conversation",
  "messaging.resume_conversation",
  "messaging.send_agent_message",
  "messaging.send_message",
  "messaging.set_report_agent_author",
  // 0445: inserts the card of an agent's document, never reads a body
  "messaging.store_agent_document",
  "messaging.store_document",
  // 0447: inserts the card agent.joined of the take of a direct exchange, never reads a body
  "messaging.take_direct_exchange",
  "privacy.execute_request",
  "privacy.export_document",
] as const;

const TABLE_PATTERN = /messaging\.messages(?![A-Za-z0-9_])/i;

/** The relative paths of the files whose text names the table. */
function filesNamingTable(files: readonly { file: string; text: string }[]) {
  return files
    .filter(({ text }) => TABLE_PATTERN.test(text))
    .map(({ file }) => file);
}

/** The files that call `door(`. */
function filesCalling(
  files: readonly { file: string; text: string }[],
  door: string,
): string[] {
  const pattern = new RegExp(`${door.replace(".", "\\.")}\\s*\\(`, "i");
  return files.filter(({ text }) => pattern.test(text)).map(({ file }) => file);
}

/** The files outside db/schema that import the Drizzle `messages` object of a schema module. */
function filesImportingTable(
  files: readonly { file: string; text: string }[],
): string[] {
  const imports =
    /import\s+(?:type\s+)?\{([^}]*)\}\s*from\s*["']([^"']*db\/schema[^"']*)["']/g;
  return files
    .filter(({ file, text }) => {
      if (file.startsWith("db/schema/")) return false;
      for (const match of text.matchAll(imports)) {
        const names = (match[1] ?? "").split(",").map((name) =>
          name
            .trim()
            .split(/\s+as\s+/)[0]
            ?.replace(/^type\s+/, ""),
        );
        if (names.includes("messages")) return true;
      }
      return false;
    })
    .map(({ file }) => file);
}

/** The schema-qualified names of the functions whose body (any dollar quote) names the table. */
function sqlFunctionsOnMessages(sqlTexts: readonly string[]): string[] {
  const found = new Set<string>();
  const definition =
    /create\s+(?:or\s+replace\s+)?function\s+([a-z_][a-z0-9_]*\.[a-z_][a-z0-9_]*)\s*\([\s\S]*?\$([a-z_]*)\$([\s\S]*?)\$\2\$/gi;
  for (const text of sqlTexts) {
    for (const match of text.matchAll(definition)) {
      if (TABLE_PATTERN.test(match[3] ?? "")) {
        found.add((match[1] ?? "").toLowerCase());
      }
    }
  }
  return [...found].sort();
}

/** The code of a source, its comments (block, and whole `//` lines) left out: a comment may name a door. */
function codeOf(text: string): string {
  return text.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
}

function sourceFiles(): { file: string; text: string }[] {
  return listSourceFiles(SOURCE, SCRIPT_EXTENSIONS).map((full) => ({
    file: path.relative(SOURCE, full).split(path.sep).join("/"),
    text: codeOf(readFileSync(full, "utf8")),
  }));
}

function migrationTexts(): string[] {
  return readdirSync(MIGRATIONS)
    .filter((name) => name.endsWith(".sql"))
    .sort()
    .map((name) => readFileSync(path.join(MIGRATIONS, name), "utf8"));
}

describe("L4G-X2 = T5.5: one application path to the text of a message (03 §5 X2)", () => {
  const files = sourceFiles();

  it("scans the sources of apps/api and the declared repository exists", () => {
    expect(files.length).toBeGreaterThan(50);
    expect(files.map(({ file }) => file)).toContain(DECLARED_REPOSITORY);
  });

  it("the string messaging.messages appears in the declared repository alone", () => {
    const naming = filesNamingTable(files);
    expect(naming.filter((file) => file !== DECLARED_REPOSITORY)).toEqual([]);
  });

  it("each door that serves a message's text is called from its one declared repository", () => {
    for (const [door, repository] of Object.entries(MESSAGE_DOORS)) {
      expect(filesCalling(files, door), door).toEqual([repository]);
    }
  });

  it("nothing outside db/schema imports the Drizzle object of the table", () => {
    expect(filesImportingTable(files)).toEqual([]);
  });

  it("the SQL functions that name messaging.messages are the closed list", () => {
    expect(sqlFunctionsOnMessages(migrationTexts())).toEqual(
      [...SQL_FUNCTIONS_ON_MESSAGES].sort(),
    );
  });
});

describe("L4G-X2 witness: each detector finds a planted path", () => {
  it("finds the table named in a file, a door called from a second file, an import of the Drizzle object", () => {
    const planted = [
      {
        file: "domains/x/leak.ts",
        text: "sql`select body from messaging.messages`",
      },
      {
        file: "domains/x/ok.ts",
        text: "messaging.messages_private_system_events",
      },
      {
        file: "domains/y/door.ts",
        text: "from messaging.read_conversation (${id})",
      },
      {
        file: "domains/w/comment.ts",
        text: codeOf(
          "// through messaging.read_conversation(), logged\n/* messaging.messages */ const x = 1;",
        ),
      },
      {
        file: "domains/z/drizzle.ts",
        text: 'import { conversations, messages as m } from "../../db/schema/messaging.ts";',
      },
    ];
    expect(filesNamingTable(planted)).toEqual(["domains/x/leak.ts"]);
    expect(filesCalling(planted, "messaging.read_conversation")).toEqual([
      "domains/y/door.ts",
    ]);
    expect(filesImportingTable(planted)).toEqual(["domains/z/drizzle.ts"]);
  });

  it("finds a second SQL function that reads the messages, whatever its dollar quote", () => {
    const sqlText = `
      create or replace function messaging.peek(p uuid) returns setof text
      language sql security definer set search_path = '' as $fn$
        select m.body from messaging.messages m where m.conversation_id = p
      $fn$;
      create function messaging.other() returns int language sql as $$ select 1 $$;`;
    expect(sqlFunctionsOnMessages([sqlText])).toEqual(["messaging.peek"]);
  });
});
