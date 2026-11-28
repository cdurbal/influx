// T11 on the build output of apps/backoffice (docs/mvp/03-matrice-des-droits-et-rls.md §8,
// docs/mvp/21-plan-de-developpement.md §4, J1-H). Run by `test:artifacts`, after `next build`.
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  findStateBoardInBuild,
  scanBuildArtifacts,
} from "@influx/test-kit/artifacts";
import { describe, expect, it } from "vitest";

const NEXT_DIR = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
  ".next",
);

describe("T11: no secret in the build artifacts", () => {
  it("ships no server variable name to the browser and no credential anywhere", () => {
    expect(scanBuildArtifacts(NEXT_DIR)).toEqual([]);
  });
});

// G-6 (RUC-01): the state board of the backoffice is a page extension of the e2e build alone.
describe("G-6: the component state board is not in the production build", () => {
  it("leaves no path, marker or route of the board in .next, among routes that are listed", () => {
    expect(findStateBoardInBuild(NEXT_DIR)).toEqual([]);
    const manifestFile = path.join(
      NEXT_DIR,
      "server",
      "app-paths-manifest.json",
    );
    expect(existsSync(manifestFile), manifestFile).toBe(true);
    const routes = Object.keys(
      JSON.parse(readFileSync(manifestFile, "utf8")) as Record<string, string>,
    );
    expect(routes).toContain("/(app)/accueil/page");
    expect(routes.filter((route) => route.includes("state-board"))).toEqual([]);
  });
});
