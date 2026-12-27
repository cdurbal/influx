// 21 §3 EC-19 point 3: the code loaded by the HTTP process calls ONE Brevo path, the unitary
// transactional send `/smtp/email`, from src/platform/brevo-transactional.ts only. Any other Brevo
// path (contacts, lists, campaigns…) is importable from the worker's code only.
import {
  listSourceFiles,
  namesIn,
  reachableModules,
  SCRIPT_EXTENSIONS,
  scriptKindOf,
} from "@influx/test-kit/static";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";
import { describe, expect, it } from "vitest";

const API_ROOT = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
);
const PACKAGES = path.resolve(API_ROOT, "../../packages");
const SENDER = path.join(API_ROOT, "src/platform/brevo-transactional.ts");
const CONFIG = path.join(API_ROOT, "src/config/schema.ts");

/** First segments of the Brevo API v3 (developers.brevo.com), `smtp` included. */
const BREVO_PATH =
  /^\/(?:smtp|contacts|emailCampaigns|smsCampaigns|whatsappCampaigns|senders|webhooks|transactionalSMS|transactionalWhatsApp|account|reseller|companies|crm|conversations|domains|ecommerce|events|feeds|categories|products|orders|coupons|inbound|payments|corporate|processes|organization|loyalty)(?:\/|$)/;

function brevoPathsIn(names: readonly string[]): string[] {
  return names.filter((name) => BREVO_PATH.test(name));
}

/**
 * The inventories of front pages (`WEB_PAGE_MODELS`, `BACKOFFICE_PAGE_MODELS` of
 * packages/contracts/src/route-models.ts) list screen addresses, not calls: a backoffice screen
 * named `/conversations` is not Brevo's `/conversations` API. Only declarations named `*_PAGE_MODELS`
 * leave the sweep; every other name of every file still counts.
 */
const PAGE_INVENTORY = /_PAGE_MODELS$/;

function namesOutsidePageInventories(fileName: string, text: string): string[] {
  const names: string[] = [];
  const visit = (node: ts.Node): void => {
    if (
      ts.isVariableDeclaration(node) &&
      ts.isIdentifier(node.name) &&
      PAGE_INVENTORY.test(node.name.text)
    ) {
      return;
    }
    if (ts.isIdentifier(node) || ts.isStringLiteralLike(node)) {
      names.push(node.text);
    }
    ts.forEachChild(node, visit);
  };
  visit(
    ts.createSourceFile(
      fileName,
      text,
      ts.ScriptTarget.Latest,
      true,
      scriptKindOf(fileName),
    ),
  );
  return names;
}

function relative(file: string): string {
  return path.relative(API_ROOT, file).replace(/\\/g, "/");
}

describe("EC-19 point 3: the api process sends transactional e-mails only", () => {
  it("proves the matcher", () => {
    expect(
      brevoPathsIn([
        "/smtp/email",
        "/contacts",
        "/contacts/lists",
        "/emailCampaigns/12/sendNow",
        "/smtp/templates",
        "/v1/auth/request-code",
        "/",
      ]),
    ).toEqual([
      "/smtp/email",
      "/contacts",
      "/contacts/lists",
      "/emailCampaigns/12/sendNow",
      "/smtp/templates",
    ]);
  });

  it("keeps /conversations found in a file that calls Brevo, and drops only the page inventories", () => {
    const calls = namesOutsidePageInventories(
      "witness.ts",
      `
        export const BACKOFFICE_PAGE_MODELS = ["/conversations", "/conversations/:id"];
        export const WEB_PAGE_MODELS: readonly string[] = ["/conversations"];
        export function list(base: string) {
          return fetch(base + "/conversations");
        }
        export const OTHER_MODELS = ["/conversations/:id"];
      `,
    );
    // The two inventories are out; the fetch and a list under any other name stay.
    expect(brevoPathsIn(calls)).toEqual([
      "/conversations",
      "/conversations/:id",
    ]);
    expect(calls.filter((name) => name === "/conversations")).toHaveLength(1);
    // The real inventory of screen addresses is out of the sweep, and only it.
    const contracts = path.join(PACKAGES, "contracts/src/route-models.ts");
    expect(
      brevoPathsIn(
        namesOutsidePageInventories(contracts, readFileSync(contracts, "utf8")),
      ),
    ).toEqual([]);
    expect(brevoPathsIn(namesIn(contracts))).toContain("/conversations");
  });

  it("names /smtp/email, and no other Brevo path, in the modules reachable from main.ts", () => {
    const modules = reachableModules(
      path.join(API_ROOT, "src/main.ts"),
      PACKAGES,
    );
    expect(modules).toContain(SENDER);
    const found = modules.flatMap((file) =>
      brevoPathsIn(
        namesOutsidePageInventories(file, readFileSync(file, "utf8")),
      ).map((name) => `${relative(file)}: ${name}`),
    );
    expect(found).toEqual(["src/platform/brevo-transactional.ts: /smtp/email"]);
  });

  it("names the Brevo host in the sender's configuration only", () => {
    const files = listSourceFiles(
      path.join(API_ROOT, "src"),
      SCRIPT_EXTENSIONS,
    );
    const naming = files.filter((file) =>
      namesIn(file).some((name) => name.includes("brevo.com")),
    );
    expect(naming.map(relative)).toEqual([relative(CONFIG)]);
  });
});
