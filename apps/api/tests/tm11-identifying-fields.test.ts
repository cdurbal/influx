// 18 TM11.1 and TM11.2: no contract and no response schema served to a brand declares a field that
// identifies a creator (07 RG18, matching-spec A3; jalons/l2d commit 11). The list is DERIVED from
// the Drizzle declaration of the identifying objects (0217: creator_identities,
// creator_social_accounts, the exact audience, the refused sectors, the metric history), plus the
// names of RG18 that no table holds; a column added to one of them joins the list by itself.
//   TM11.1  every zod schema exported by packages/contracts, but the module served to the creator
//           alone (creator-profile) and the contracts of the backoffice (agents read identities);
//   TM11.2  every response schema of the router's own inventory (routeInventoryOf), web surface,
//           but /v1/me/creator-profile*, which T14 (db-tests/profiles-creator-*) proves unreachable
//           by a brand, and T1 (db-tests/t1-anonymisation) sweeps by value;
//   witnesses: a `handle` added to a schema fails the check, whatever its depth.
//   TM11.3  (L2E 17, T9.6) the columns of `verification.*` and of the brand's internal block, DERIVED
//           from their Drizzle declaration (an object key, a checksum, a handle or a figure observed
//           by the agent, an internal comment, a registration number…), are declared by no contract
//           but the verification module and the backoffice's, and by no response schema of the web
//           surface but the verification routes; generic names (status, code, width…) apart.
//   TM11.4  (L2G 12) the columns of the six tables of 0242 and 0243 (visuals, declarations, entries
//           and revisions of queue 2, the grids), listed in zod-fields.ts and held to the base by
//           db-tests/tm11-drizzle-parity (no Drizzle declaration exists for them): an object key, a
//           checksum, a revised value, an internal comment, a claim… are declared by no contract but
//           the creator's own, the verification module and the backoffice's, not by the « before »
//           tab Lot 3 reuses, and by no
//           response schema of the web surface but /v1/me/creator-profile*.
//   SAH-T2  (SAH 03) the scores of the preview are the opened profile's layerAScoreSchema, strict: no
//           format, no T1 to T6, no advice, no raw figure.
// The allowances below are the member's OWN contact details in their own contracts (a brand's
// e-mail on its account, a visitor's address on the support form). Each is checked to still be
// declared, so that none outlives its field.
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it } from "vitest";
import * as z from "zod";
import { accountCreatorNetworkSchema } from "@influx/contracts/backoffice-accounts";
import {
  CREATOR_FIGURES_SOURCES,
  creatorNetworkLineSchema,
} from "@influx/contracts/creator-profile";
import {
  CREATOR_PUBLIC_FIGURES_SOURCES,
  creatorProfileNetworkSchema,
  creatorProfileProjectionSchema,
  creatorProjectionAfterSchema,
  creatorProjectionBeforeSchema,
  creatorProjectionNetworkSchema,
  creatorPreviewResponseSchema,
} from "@influx/contracts/creator-projection";
import { layerAScoreSchema } from "@influx/contracts/scoring";
import {
  accountSocialResponseSchema,
  reviewAnomalyResponseSchema,
  socialHealthResponseSchema,
  socialSyncResponseSchema,
} from "@influx/contracts/backoffice-social";
import { creatorReviewedLineSchema } from "@influx/contracts/creator-queues";
import { creatorSearchProfileResponseSchema } from "@influx/contracts/creator-search-profile";
import { revealedNetworkSchema } from "@influx/contracts/introduction-reveal";
import {
  searchCardProjectionOf,
  searchProfileProjectionOf,
} from "../src/domains/profiles/creator/public-projection.ts";
import {
  routeInventoryOf,
  buildServer,
  type ApiServer,
} from "../src/server.ts";
import { creatorIdentityColumns } from "../src/db/schema/introspection.ts";
import { captureLogs, testApiConfig } from "./helpers.ts";
import {
  declaresField,
  declaredFields,
  derivedColumnNames,
  derivedVerificationColumnNames,
  forbiddenFieldsOf,
  forbiddenL2gNames,
  forbiddenNames,
  forbiddenVerificationNames,
  isZodSchema,
  L2G_GENERIC_COLUMNS,
  L2G_TABLE_COLUMNS,
  normalisedName,
  STRUCTURAL_COLUMNS,
  VERIFICATION_GENERIC_COLUMNS,
} from "./zod-fields.ts";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const CONTRACTS = path.resolve(HERE, "../../../packages/contracts");
const WEB_CREATOR_PREFIX = "/v1/me/creator-profile";
const BACKOFFICE_PREFIX = "/v1/bo/";
/** The member's own verification routes (L2E 12, 13, 15): T14 keeps every other role off them. */
const WEB_VERIFICATION_PREFIXES = [
  "/v1/me/verification",
  "/v1/me/brand-verification",
] as const;

/**
 * `creator-queues` (L2G 11) is the contract of queues 2 and 3 of the backoffice, served to agents and
 * administrators on /v1/bo/ only (T14 keeps every other role off it): the moderator reads the layer I
 * (handle, link, figures) of the profile he decides, so it is held with the backoffice modules.
 * `campaign-review` (L3C 07) is the contract of queue 7 and of the record of a campaign, served to agents
 * and administrators on /v1/bo/ only: its codes (sector, network, deadlines, claim) are the campaign's own.
 * `identified-creator-search` (L3G 09) is the contract of the identified view of the agents, served on
 * /v1/bo/ only (TM12.5: the doors are the agents' and administrators', every member route answers 404):
 * its rows carry the legal name, the handles and the exact figures by design (10 RG71).
 */
function isBackofficeModule(name: string): boolean {
  return (
    name.startsWith("backoffice-") ||
    name === "creator-queues" ||
    name === "campaign-review" ||
    name === "identified-creator-search"
  );
}

function isVerificationModule(name: string): boolean {
  return name === "verification" || isBackofficeModule(name);
}

function isWebVerificationRoute(url: string): boolean {
  return WEB_VERIFICATION_PREFIXES.some(
    (prefix) => url === prefix || url.startsWith(`${prefix}/`),
  );
}

/**
 * Modules left out of TM11.1: served to the creator alone, or to the agents of the backoffice.
 * `creator-portfolio` and `creator-projection` (L2G 06) are the creator's own routes under
 * /v1/me/creator-profile (T14 keeps every other role off them): the second one is his PREVIEW, whose
 * `after` tab holds layer I by design. The search of Lot 3 serves a brand the layer A alone from a
 * module of its own, covered by this test, which will name the lines without the identifying names.
 * `verification` (L2E): the creator's own requests, the agent's decisions (the handle and the three
 * figures are typed by the agent) and the brand's own internal block; the public badge it holds
 * names a network by design (08 RG89) and is held free of handle, URL, agent and gap by
 * packages/contracts/tests/verification.test.ts, which walks every member answer.
 */
function isExcludedModule(name: string): boolean {
  return (
    name === "creator-profile" ||
    name === "creator-portfolio" ||
    name === "creator-projection" ||
    name === "verification" ||
    isBackofficeModule(name)
  );
}

/**
 * The four names of a line shared with the identifying tables that are layer A by 07 RG102 (the
 * network covered, the main account, the source and the date of the figures), held below to be the
 * only ones of the « before » tab: the brand's creator search (L3E 08) serves that tab whole.
 */
const LAYER_A_LINE_NAMES = [
  "figuresMeasuredAt",
  "figuresSource",
  "isPrimary",
  "networkCode",
] as const;

/**
 * The layer I of a network line (07 RG41 to RG47), which the brand reads of ITS creator once the
 * identities are revealed, and only then (13 RG76, RG77; 11 CA47; archives/jalons/l4d/modele.md §3): the door
 * matching.read_revealed_party() (0427) refuses before the reveal (T1.6 « before » and « after »,
 * db-tests/t1-anonymisation). Held in a module of its own (`introduction-reveal`) and a route of its own,
 * so that no other contract nor answer a brand reads may declare these names.
 */
const REVEALED_LINE_NAMES = [
  ...LAYER_A_LINE_NAMES,
  "avgCommentsPerPost",
  "avgReachPerPost",
  "engagementRateBp",
  "followersCount",
  "handle",
  "postsLast30Days",
  "profileUrl",
  "pseudonym",
] as const;

/** Contact details a member's own contract may carry, by module (name of the export). */
const OWN_CONTACT_BY_MODULE: Readonly<Record<string, readonly string[]>> = {
  auth: ["email"],
  account: ["email", "companyName"],
  "brand-profile": ["companyName", "firstName", "email", "phone"],
  // L3B 07: the network of a deliverable line or of a format a brand picks (a closed reference code,
  // 09 RG36); no creator identity is involved, the module is the brand's own campaign
  campaign: ["networkCode"],
  // L3B 08: what a creator sees of a campaign (09 RG98), reused by L3C and L3D: the network of a
  // deliverable line (a reference code) and the TRADING name of the brand of the campaign (06 RG74,
  // public by design); never a creator's identity, nor a contact of the brand (06 RG38)
  "campaign-creator-view": ["networkCode", "companyName"],
  // L3D 03: the creator's read of the open campaigns, the same creator view and public brand view
  // picked or whole (the network of a deliverable line, the TRADING name of the brand, 06 RG74)
  "open-campaigns": ["networkCode", "companyName"],
  // L3E 08: the brand's creator search, its card the layer A whole (07 RG104, l3e/modele.md §2)
  "creator-search": LAYER_A_LINE_NAMES,
  // L3F 07: the profile a brand opens, the card of the search whole (CA6, l3f/modele.md §2)
  "creator-search-profile": LAYER_A_LINE_NAMES,
  // L3F 08: the shortlists of a brand, each creator the card of the search whole (l3f/modele.md §5)
  shortlists: LAYER_A_LINE_NAMES,
  // L4B 03: the members' own introductions, the network of a format of their own submission (a closed
  // reference code, 11 RG47); the brand reads the creator's alias alone, never an identity (D45, D46)
  // L4D 06: `confirmed` is the box of the acceptance (RG70), a body field the identifying table of the
  // metric history shares by name only; the deliverables of the invitation are reference codes
  introductions: ["networkCode", "confirmed"],
  // L4D 06: the revealed creator's lines, to its brand after the reveal alone (see REVEALED_LINE_NAMES)
  "introduction-reveal": REVEALED_LINE_NAMES,
  signup: ["companyName"],
  // SAA-05: creator's own OAuth connection contracts served on /v1/me/social/* only (T14 keeps
  // advertisers off; never declares handle, followersCount, legalName or token fields).
  social: ["networkCode", "socialAccountId"],
  support: ["contactEmail"],
  "brevo-webhook": ["email"],
};

/** The same, by route (path as registered), for the response schemas of the web surface. */
const OWN_CONTACT_BY_ROUTE: Readonly<Record<string, readonly string[]>> = {
  "/v1/auth/journey": ["email"],
  "/v1/me": ["email", "companyName"],
  "/v1/me/brand-profile": ["companyName", "firstName", "email", "phone"],
  "/v1/me/brand-profile/submit": ["companyName", "firstName", "email", "phone"],
  // L3B 07: the campaign of the brand and the codes of its form (a deliverable's network)
  "/v1/me/campaigns": ["networkCode"],
  "/v1/me/campaigns/:id": ["networkCode"],
  "/v1/me/campaigns/:id/submit": ["networkCode"],
  // L3C 10: the passages of a brand answer with its campaign, as the submission does
  "/v1/me/campaigns/:id/pause": ["networkCode"],
  "/v1/me/campaigns/:id/resume": ["networkCode"],
  "/v1/me/campaigns/:id/close": ["networkCode"],
  // L3B 08: the brand's preview of what a creator sees, its own trading name in it (06 RG74)
  "/v1/me/campaigns/:id/creator-view": ["networkCode", "companyName"],
  // RUD-07 (E10-Q17): the brand's preview of what a creator reads of its own profile, its own TRADING
  // name in it (06 RG74, public by design); no creator in it, no contact of the brand (06 RG38)
  "/v1/me/brand-profile/creator-view": ["companyName"],
  // L3D 03: what a creator reads of a published campaign, the same two views (no identity of a
  // creator: the reader is one, and no other creator is in it; no contact of the brand, 06 RG38)
  "/v1/open-campaigns": ["networkCode", "companyName"],
  // D129 (3): the same page of the feed, under its filters
  "/v1/open-campaigns/search": ["networkCode", "companyName"],
  "/v1/open-campaigns/:id": ["networkCode", "companyName"],
  // L3E 08: a page of the brand's creator search, each card the layer A whole (07 RG104)
  "/v1/creator-search": LAYER_A_LINE_NAMES,
  // L3F 07: the profile a brand opens, the card of the search whole (CA6, l3f/modele.md §2)
  "/v1/creator-search/profiles/:alias": LAYER_A_LINE_NAMES,
  // L3F 08: a list of a brand read with its creators, each the card of the search whole
  "/v1/me/shortlists/:id": LAYER_A_LINE_NAMES,
  // The creator's own verification (L2E 12): the network of HIS line, which a request and a badge
  // name. A brand never reaches these routes (T14, db-tests/verification-route.test.ts); the public
  // badge an advertiser will read names a network by design (08 RG89) and is held free of handle, URL,
  // agent and gap by packages/contracts/tests/verification.test.ts.
  // L4B 03: the member's own introductions, the formats of its own submission (reference codes)
  "/v1/me/introductions": ["networkCode"],
  "/v1/me/introductions/:id": ["networkCode"],
  // L4D 06: the invitation (its campaign's deliverables), the two acts (the card above) and the revealed
  // read, the layer I of the brand's creator after the reveal alone (REVEALED_LINE_NAMES)
  "/v1/me/introductions/:id/invitation": ["networkCode"],
  "/v1/me/introductions/:id/acceptance": ["networkCode"],
  "/v1/me/introductions/:id/decline": ["networkCode"],
  "/v1/me/introductions/:id/revealed": REVEALED_LINE_NAMES,
  // L4B 04: the formats of its own draft and the ground of its eligibility (reference codes)
  "/v1/me/application-drafts/:campaignId": ["networkCode"],
  "/v1/me/application-eligibility/:campaignId": ["networkCode"],
  "/v1/me/verification": ["networkCode"],
  "/v1/me/verification/requests": ["networkCode"],
  "/v1/me/verification/requests/:id/code": ["networkCode"],
  "/v1/me/verification/requests/:id/submit": ["networkCode"],
  "/v1/me/verification/requests/:id/cancel": ["networkCode"],
  // L2F 14: the contests of HIS own decisions name the network of the line they concern.
  "/v1/me/verification/disputes": ["networkCode"],
  // L2E 13: the removal of a piece answers the request as it now stands; the deposit answers the
  // piece alone (metadata, no network).
  "/v1/me/verification/requests/:id/evidence/:evidenceId": ["networkCode"],
  // The brand's own verification (L2E 15): the registered name of HIS internal block (06 RG46), to him
  // alone (no creator, no Brevo, no Apollo, no log); `networkCode` is the shared schema of a request,
  // always null for a brand. The agent's constat (domain observed, comment) is in no answer.
  "/v1/me/brand-verification": ["networkCode", "legalName"],
  "/v1/me/brand-verification/internal-details": ["networkCode", "legalName"],
  "/v1/me/brand-verification/request": ["networkCode"],
  "/v1/me/brand-verification/request/code": ["networkCode"],
  "/v1/me/brand-verification/request/submit": ["networkCode"],
  "/v1/me/brand-verification/request/cancel": ["networkCode"],
  // SAB-04 & SAB-05: the creator's own social routes carry networkCode and socialAccountId (T14 keeps advertisers off).
  "/v1/me/social/connections": ["networkCode", "socialAccountId"],
  "/v1/me/social/connections/:networkCode/oauth/start": ["networkCode"],
  "/v1/me/social/oauth/:networkCode/complete": [
    "networkCode",
    "socialAccountId",
  ],
};

type ContractModule = { name: string; schemas: [string, z.ZodType][] };

async function contractModules(): Promise<ContractModule[]> {
  const manifest = JSON.parse(
    readFileSync(path.join(CONTRACTS, "package.json"), "utf8"),
  ) as { exports: Record<string, string> };
  const modules: ContractModule[] = [];
  for (const key of Object.keys(manifest.exports)) {
    const name = key.replace(/^\.\//, "");
    const specifier = `@influx/contracts/${name}`;
    const loaded = (await import(/* @vite-ignore */ specifier)) as Record<
      string,
      unknown
    >;
    modules.push({
      name,
      schemas: Object.entries(loaded).filter(
        (entry): entry is [string, z.ZodType] => isZodSchema(entry[1]),
      ),
    });
  }
  return modules;
}

type WebResponse = { route: string; url: string; schemas: z.ZodType[] };

/** The response schemas of the web surface, one entry per method and path. */
function webResponses(server: ApiServer): WebResponse[] {
  return routeInventoryOf(server)
    .filter(
      (route) =>
        route.url.startsWith("/v1/") &&
        !route.url.startsWith(BACKOFFICE_PREFIX),
    )
    .map((route) => ({
      route: `${route.method} ${route.url}`,
      url: route.url,
      schemas: Object.values(
        (route.schema.response ?? {}) as Record<string, unknown>,
      ).filter(isZodSchema),
    }));
}

/** TM11.2 over a server's inventory: the fields found, as `METHOD /path path (origin)`. */
function responseFindings(server: ApiServer): string[] {
  return webResponses(server)
    .filter((entry) => !entry.url.startsWith(WEB_CREATOR_PREFIX))
    .flatMap((entry) =>
      entry.schemas.flatMap((schema) =>
        forbiddenFieldsOf(schema, OWN_CONTACT_BY_ROUTE[entry.url] ?? []).map(
          (found) => `${entry.route} ${found}`,
        ),
      ),
    );
}

let app: ApiServer | undefined;

afterEach(async () => {
  await app?.close();
  app = undefined;
});

async function readyServer(): Promise<ApiServer> {
  app = buildServer(testApiConfig(), {
    logDestination: captureLogs().destination,
  });
  await app.ready();
  return app;
}

describe("the list of identifying names, derived from Drizzle", () => {
  it("holds a column of every identifying table, beyond the structural ones", () => {
    const tables = creatorIdentityColumns();
    expect(Object.keys(tables).sort()).toEqual([
      "creator_audience_ages",
      "creator_audience_countries",
      "creator_audience_genders",
      "creator_identities",
      "creator_network_metrics_history",
      "creator_refused_sectors",
      "creator_social_accounts",
    ]);
    const forbidden = forbiddenNames();
    for (const name of [
      "legal_first_name",
      "contact_email",
      "city",
      "handle",
      "pseudonym",
      "profile_url",
      "followers_count",
      "engagement_rate_bp",
      "sector_code",
      "share_percent",
    ]) {
      expect(forbidden.has(normalisedName(name)), name).toBe(true);
    }
    // RG18 names no table holds.
    for (const name of ["avatar", "dateOfBirth", "pastBrands", "price"]) {
      expect(forbidden.get(normalisedName(name)), name).toBe("07 RG18");
    }
  });

  it("exempts only structural columns that exist, and nothing that identifies", () => {
    const derived = derivedColumnNames();
    for (const column of STRUCTURAL_COLUMNS) {
      expect(derived.has(normalisedName(column)), column).toBe(true);
    }
    expect([...STRUCTURAL_COLUMNS].sort()).toEqual([
      "account_id",
      "country_code",
      "created_at",
      "id",
      "updated_at",
    ]);
  });

  it("walks every wrapper: array, union, optional, lazy, pipe, record, tuple", () => {
    const leaf = z.strictObject({ handle: z.string() });
    const lazy = z.lazy(() => leaf);
    const walked = (schema: z.ZodType) =>
      declaredFields(schema).map((field) => field.name);
    for (const schema of [
      leaf,
      z.array(leaf),
      z.union([z.string(), leaf]),
      leaf.optional(),
      leaf.nullable(),
      lazy,
      z
        .string()
        .pipe(z.transform((value) => value))
        .or(leaf),
      z.record(z.string(), leaf),
      z.tuple([leaf]),
      z.strictObject({ deep: z.strictObject({ deeper: z.array(leaf) }) }),
    ]) {
      expect(walked(schema)).toContain("handle");
    }
  });
});

describe("TM11.1: no contract of packages/contracts declares an identifying field", () => {
  it("covers every module that is neither the creator's nor the backoffice's", async () => {
    const modules = await contractModules();
    const covered = modules.filter(({ name }) => !isExcludedModule(name));
    // Floor: the exports of the package at L2D; a module added is covered without edit.
    expect(covered.length).toBeGreaterThanOrEqual(13);
    expect(covered.flatMap((entry) => entry.schemas).length).toBeGreaterThan(
      90,
    );
    expect(modules.map(({ name }) => name)).toContain("creator-profile");
    expect(
      modules
        .filter(({ name }) => isExcludedModule(name))
        .map(({ name }) => name),
    ).toContain("backoffice-queues");
  });

  it("finds no forbidden field name, the member's own contact details apart", async () => {
    const findings: string[] = [];
    for (const { name, schemas } of await contractModules()) {
      if (isExcludedModule(name)) {
        continue;
      }
      for (const [exported, schema] of schemas) {
        for (const found of forbiddenFieldsOf(
          schema,
          OWN_CONTACT_BY_MODULE[name] ?? [],
        )) {
          findings.push(`${name}/${exported} ${found}`);
        }
      }
    }
    expect(findings).toEqual([]);
  });

  it("holds the « before » tab of the public projection, the layer A Lot 3 reuses, free of every identifying name (L2G 09)", () => {
    // The module is left out above for its « after » tab only: its layer A is checked here. Four names
    // of a line are shared with the identifying tables and are layer A by 07 RG102 (the networks
    // covered, the main account, the source and the date of the figures): nothing else.
    const fieldNames = (schema: z.ZodType) =>
      forbiddenFieldsOf(schema).map(
        (found) => found.split(" ")[0]?.split(".").pop() ?? found,
      );
    expect(fieldNames(creatorProjectionBeforeSchema).sort()).toEqual([
      ...LAYER_A_LINE_NAMES,
    ]);
    // D110: the opened profile adds the audience of each line in bands, and no identifying name
    expect(fieldNames(creatorProfileProjectionSchema).sort()).toEqual([
      ...LAYER_A_LINE_NAMES,
    ]);
    // witness: the « after » tab does hold the layer I the check looks for
    expect(fieldNames(creatorProjectionAfterSchema)).toEqual(
      expect.arrayContaining(["handle", "profileUrl", "followersCount"]),
    );
  });

  it("keeps each allowance on a field its module still declares", async () => {
    const modules = new Map(
      (await contractModules()).map((entry) => [entry.name, entry]),
    );
    for (const [name, fields] of Object.entries(OWN_CONTACT_BY_MODULE)) {
      const entry = modules.get(name);
      expect(entry, name).toBeDefined();
      for (const field of fields) {
        expect(
          entry?.schemas.some(([, schema]) => declaresField(schema, field)),
          `${name}.${field}`,
        ).toBe(true);
      }
    }
  });

  it("sees the creator's own module hold the identifying fields (the exclusion is real)", async () => {
    const creator = (await contractModules()).find(
      ({ name }) => name === "creator-profile",
    );
    const names = new Set(
      (creator?.schemas ?? []).flatMap(([, schema]) =>
        forbiddenFieldsOf(schema).map((found) => found.split(" ")[0]),
      ),
    );
    expect(names.size).toBeGreaterThan(5);
  });
});

describe("TM11.2: no response schema of the web routes declares an identifying field", () => {
  it("finds no forbidden field name in the router's own inventory", async () => {
    expect(responseFindings(await readyServer())).toEqual([]);
  });

  it("covers the whole web surface and exempts only the creator's own routes", async () => {
    const entries = webResponses(await readyServer());
    const exempt = entries.filter((entry) =>
      entry.url.startsWith(WEB_CREATOR_PREFIX),
    );
    const covered = entries.filter(
      (entry) => !entry.url.startsWith(WEB_CREATOR_PREFIX),
    );
    expect(covered.length).toBeGreaterThan(30);
    expect(covered.every((entry) => entry.schemas.length > 0)).toBe(true);
    // The exempted routes are the L2D ones: profile (2) and networks (6); the portfolio (6, L2G 07),
    // the submission and the switch (2, L2G 08), and the preview, whose "after" tab is layer I (L2G 09).
    expect(exempt.map((entry) => entry.route).sort()).toEqual([
      "DELETE /v1/me/creator-profile/networks/:id",
      "DELETE /v1/me/creator-profile/portfolio/:id",
      "GET /v1/me/creator-profile",
      "GET /v1/me/creator-profile/networks",
      "GET /v1/me/creator-profile/portfolio",
      "GET /v1/me/creator-profile/portfolio/:id/image",
      "GET /v1/me/creator-profile/preview",
      "PATCH /v1/me/creator-profile",
      "PATCH /v1/me/creator-profile/networks/:id",
      "PATCH /v1/me/creator-profile/portfolio/:id",
      "POST /v1/me/creator-profile/networks",
      "POST /v1/me/creator-profile/networks/:id/figures",
      "POST /v1/me/creator-profile/submit",
      "PUT /v1/me/creator-profile/networks/:id/audience",
      "PUT /v1/me/creator-profile/portfolio",
      "PUT /v1/me/creator-profile/portfolio/order",
      "PUT /v1/me/creator-profile/visibility",
    ]);
    // Unreachable by a brand (T14.3, T14.4) and swept by value (T1): each file names the proof.
    for (const file of [
      "db-tests/profiles-creator-route.test.ts",
      "db-tests/profiles-creator-networks.test.ts",
      "db-tests/profiles-portfolio-route.test.ts",
      "db-tests/profiles-creator-preview-route.test.ts",
    ]) {
      const source = readFileSync(path.resolve(HERE, "..", file), "utf8");
      expect(source, file).toContain("T14.3");
    }
    expect(
      readFileSync(
        path.resolve(HERE, "../db-tests/t1-anonymisation.test.ts"),
        "utf8",
      ),
    ).toContain("T1.1");
  });

  it("keeps each allowance on a response its route still declares", async () => {
    const entries = webResponses(await readyServer());
    for (const [url, fields] of Object.entries(OWN_CONTACT_BY_ROUTE)) {
      const served = entries.filter((entry) => entry.url === url);
      expect(served.length, url).toBeGreaterThan(0);
      for (const field of fields) {
        expect(
          served.some((entry) =>
            entry.schemas.some((schema) => declaresField(schema, field)),
          ),
          `${url} ${field}`,
        ).toBe(true);
      }
    }
  });
});

/** TM11.3 over a server's inventory: web responses but the verification routes, /v1/bo/ apart. */
function verificationResponseFindings(server: ApiServer): string[] {
  const forbidden = forbiddenVerificationNames();
  return webResponses(server)
    .filter((entry) => !isWebVerificationRoute(entry.url))
    .flatMap((entry) =>
      entry.schemas.flatMap((schema) =>
        forbiddenFieldsOf(
          schema,
          // SAB-04: the creator's own /v1/me/social/* routes reference their line UUID (`socialAccountId`),
          // symmetric with the `social` contract module exemption below (T14 keeps advertisers off).
          entry.url.startsWith("/v1/me/social/") ? ["socialAccountId"] : [],
          forbidden,
        ).map((found) => `${entry.route} ${found}`),
      ),
    );
}

describe("TM11.3 (L2E 17): no field of verification.* outside the verification modules and /v1/bo/", () => {
  it("derives the list from Drizzle: the piece, the finding, the internal block, beyond the generic names", () => {
    const derived = derivedVerificationColumnNames();
    for (const column of VERIFICATION_GENERIC_COLUMNS) {
      expect(derived.has(normalisedName(column)), column).toBe(true);
    }
    const forbidden = forbiddenVerificationNames();
    for (const name of [
      "object_key",
      "checksum",
      "retention_due_at",
      "observed_handle",
      "observed_platform_account_ref",
      "observed_domain",
      "observed_followers",
      "observed_avg_comments",
      "internal_comment",
      "claimed_by_account_id",
      "granted_by_account_id",
      "registration_number",
      "legal_name",
    ]) {
      expect(forbidden.has(normalisedName(name)), name).toBe(true);
    }
    expect(forbidden.size).toBeGreaterThan(50);
  });

  // L2F commit 16: the tables of 0231 to 0234 join the list by their declaration (their parity with
  // the migrated base is db-tests/tm11-drizzle-parity.test.ts): both handles of queue 6, the text of
  // a contest and its deciders, the withdrawal request; the message stays generic (member_message, a
  // brand refusal's own field), its value is T1's (db-tests/t1-anonymisation, L2F markers).
  it("derives the L2F names too: the old and new handle, the contest text and its deciders", () => {
    const forbidden = forbiddenVerificationNames();
    for (const name of [
      "previous_handle",
      "new_handle",
      "text",
      "original_decider_ids",
      "review_mode",
      "dual_control_request_id",
      "opened_by_account_id",
    ]) {
      expect(forbidden.has(normalisedName(name)), name).toBe(true);
    }
    expect(forbidden.get(normalisedName("previous_handle"))).toBe(
      "verification identifier_change_reviews.previous_handle",
    );
  });

  it("finds none in the contracts but the verification module and the backoffice's", async () => {
    const forbidden = forbiddenVerificationNames();
    const modules = await contractModules();
    const covered = modules.filter(({ name }) => !isVerificationModule(name));
    expect(covered.map(({ name }) => name)).toContain("creator-profile");
    expect(covered.map(({ name }) => name)).toContain("brand-profile");
    const findings = covered.flatMap(({ name, schemas }) =>
      schemas.flatMap(([exported, schema]) =>
        forbiddenFieldsOf(
          schema,
          // SAA-05: the creator's own /v1/me/social/* contract references their line UUID (`socialAccountId`),
          // while remaining checked against every other verification.* internal column.
          name === "social" ? ["socialAccountId"] : [],
          forbidden,
        ).map((found) => `${name}/${exported} ${found}`),
      ),
    );
    expect(findings).toEqual([]);
    // the exclusion is real: the verification modules do declare names of the list
    const held = modules
      .filter(({ name }) => isVerificationModule(name))
      .flatMap(({ schemas }) =>
        schemas.flatMap(([, schema]) =>
          forbiddenFieldsOf(schema, [], forbidden),
        ),
      );
    expect(held.length).toBeGreaterThan(0);
  });

  it("finds none in the response schemas of the web surface but the member's own verification routes", async () => {
    const server = await readyServer();
    expect(verificationResponseFindings(server)).toEqual([]);
    const verificationRoutes = webResponses(server).filter((entry) =>
      isWebVerificationRoute(entry.url),
    );
    expect(verificationRoutes.length).toBeGreaterThanOrEqual(10);
  });

  it("fails on a response or a contract that declares an object key or an observed handle", async () => {
    const forbidden = forbiddenVerificationNames();
    expect(
      forbiddenFieldsOf(
        z.strictObject({
          evidence: z.array(z.strictObject({ objectKey: z.string() })),
        }),
        [],
        forbidden,
      ),
    ).toEqual([expect.stringContaining(".evidence.objectKey")]);
    expect(
      forbiddenFieldsOf(
        z.strictObject({ observed_handle: z.string() }),
        [],
        forbidden,
      ),
    ).toHaveLength(1);
    const witness = buildServer(testApiConfig(), {
      logDestination: captureLogs().destination,
    });
    witness.get(
      "/v1/me/tm11-verification-witness",
      {
        schema: {
          response: {
            200: z.strictObject({ checksum: z.string() }),
          },
        },
      },
      async () => ({ checksum: "" }),
    );
    await witness.ready();
    try {
      expect(verificationResponseFindings(witness)).toEqual([
        expect.stringContaining(
          "GET /v1/me/tm11-verification-witness .checksum",
        ),
      ]);
    } finally {
      await witness.close();
    }
  });
});

/**
 * TM11.4 (L2G 12): the modules that may declare a column of the L2G tables: the creator's own (his
 * profile, his portfolio, his preview), the backoffice's (queues 2 and 3), and `verification`, whose
 * agent contracts of queues 4 to 6 carry the same mechanics of a queue (deadlines, claim, internal
 * comment) for their own entries; its member answers are held by the route check below.
 */
function isL2gModule(name: string): boolean {
  return (
    name === "creator-profile" ||
    name === "creator-portfolio" ||
    name === "creator-projection" ||
    isVerificationModule(name)
  );
}

/** TM11.4 over a server's inventory: web responses but the creator's own routes, /v1/bo/ apart. */
function l2gResponseFindings(server: ApiServer): string[] {
  const forbidden = forbiddenL2gNames();
  return webResponses(server)
    .filter((entry) => !entry.url.startsWith(WEB_CREATOR_PREFIX))
    .flatMap((entry) =>
      entry.schemas.flatMap((schema) =>
        forbiddenFieldsOf(schema, [], forbidden).map(
          (found) => `${entry.route} ${found}`,
        ),
      ),
    );
}

describe("TM11.4 (L2G 12): no column of the portfolio nor of queues 2 and 3 outside the creator's, the verification and the backoffice modules", () => {
  it("lists the six tables of 0242 and 0243 (held to the base by tm11-drizzle-parity), beyond the generic names", () => {
    expect(Object.keys(L2G_TABLE_COLUMNS).sort()).toEqual([
      "creator_field_revisions",
      "creator_rejection_reasons",
      "creator_review_entries",
      "portfolio_brand_declarations",
      "portfolio_items",
      "portfolio_rejection_reasons",
    ]);
    const listed = new Set(
      Object.values(L2G_TABLE_COLUMNS).flat().map(normalisedName),
    );
    for (const column of L2G_GENERIC_COLUMNS) {
      expect(listed.has(normalisedName(column)), column).toBe(true);
    }
    const forbidden = forbiddenL2gNames();
    for (const name of [
      "object_key",
      "checksum",
      "exif_stripped",
      "received_bytes",
      "replaces_item_id",
      "brand_declaration_id",
      "statement_key",
      "proposed_value",
      "row_key",
      "internal_comment",
      "claimed_by_account_id",
      "decided_by_account_id",
      "retention_due_at",
      "sla_due_at",
    ]) {
      expect(forbidden.has(normalisedName(name)), name).toBe(true);
    }
    expect(forbidden.get(normalisedName("proposed_value"))).toBe(
      "profiles creator_field_revisions.proposed_value",
    );
  });

  it("finds none in the contracts but the creator's, the verification and the backoffice's, nor in the « before » tab Lot 3 reuses", async () => {
    const forbidden = forbiddenL2gNames();
    const modules = await contractModules();
    const covered = modules.filter(({ name }) => !isL2gModule(name));
    expect(covered.map(({ name }) => name)).toEqual(
      expect.arrayContaining(["brand-profile", "account", "signup"]),
    );
    const findings = covered.flatMap(({ name, schemas }) =>
      schemas.flatMap(([exported, schema]) =>
        forbiddenFieldsOf(schema, [], forbidden).map(
          (found) => `${name}/${exported} ${found}`,
        ),
      ),
    );
    expect(findings).toEqual([]);
    expect(
      forbiddenFieldsOf(creatorProjectionBeforeSchema, [], forbidden),
    ).toEqual([]);
    expect(
      forbiddenFieldsOf(creatorProfileProjectionSchema, [], forbidden),
    ).toEqual([]);
    // the exclusion is real: the backoffice's queue contract declares names of the list
    const held = modules
      .filter(({ name }) => name === "creator-queues")
      .flatMap(({ schemas }) =>
        schemas.flatMap(([, schema]) =>
          forbiddenFieldsOf(schema, [], forbidden),
        ),
      );
    expect(held.length).toBeGreaterThan(0);
  });

  it("finds none in the response schemas of the web surface but the creator's own routes", async () => {
    expect(l2gResponseFindings(await readyServer())).toEqual([]);
  });

  it("fails on a response or a contract that declares an object key, a revised value or an internal comment", async () => {
    const forbidden = forbiddenL2gNames();
    expect(
      forbiddenFieldsOf(
        z.strictObject({
          visuals: z.array(
            z.strictObject({
              objectKey: z.string(),
              exifStripped: z.boolean(),
            }),
          ),
          proposedValue: z.string(),
          internalComment: z.string(),
        }),
        [],
        forbidden,
      ),
    ).toHaveLength(4);
    const witness = buildServer(testApiConfig(), {
      logDestination: captureLogs().destination,
    });
    witness.get(
      "/v1/me/tm11-l2g-witness",
      {
        schema: {
          response: {
            200: z.strictObject({ replacesItemId: z.string() }),
          },
        },
      },
      async () => ({ replacesItemId: "" }),
    );
    await witness.ready();
    try {
      expect(l2gResponseFindings(witness)).toEqual([
        expect.stringContaining("GET /v1/me/tm11-l2g-witness .replacesItemId"),
      ]);
    } finally {
      await witness.close();
    }
  });
});

/** A card of search.search_creators() as the door serves it (0320), the line given. */
function cardServing(line: Record<string, unknown>): Record<string, unknown> {
  return {
    alias: "Creator",
    headline: null,
    bio: null,
    primary_topic: null,
    residence_country: "FR",
    travel_scope: null,
    collaboration_experience: null,
    main_audience_country: null,
    main_audience_share_band: null,
    audience_gender_band: null,
    delivery_lead: null,
    max_exclusivity: null,
    accepts_non_monetary: false,
    availability: null,
    first_published_month: null,
    secondary_topics: [],
    tones: [],
    publication_languages: [],
    formats: [],
    usage_rights: [],
    audience_bands: [],
    lines: [line],
    visuals: [],
  };
}

/** A listed line of layer A, its figures from an official audience badge (0457). */
function officialLine(figuresSource: string): Record<string, unknown> {
  return {
    networkCode: "youtube",
    isPrimary: true,
    audienceBand: "10k_50k",
    reachBand: null,
    publicationFrequency: null,
    commentBand: null,
    engagementBand: null,
    figuresSource,
    figuresMeasuredAt: "2026-12-01",
    badges: [],
  };
}

describe("SAD-T5: layer A carries the official provenance, and nothing that identifies (04 RG-CONF02, RG-CONF11)", () => {
  it("keeps the layer A schemas free of every identifying name, the official sources served there alone", () => {
    const fieldNames = (schema: z.ZodType) =>
      forbiddenFieldsOf(schema).map(
        (found) => found.split(" ")[0]?.split(".").pop() ?? found,
      );
    for (const schema of [
      creatorProjectionNetworkSchema,
      creatorProfileNetworkSchema,
    ]) {
      expect(fieldNames(schema).sort()).toEqual([...LAYER_A_LINE_NAMES]);
      expect(schema.shape.figuresSource.options).toEqual([
        ...CREATOR_PUBLIC_FIGURES_SOURCES,
      ]);
    }
    expect(fieldNames(creatorSearchProfileResponseSchema).sort()).toEqual([
      ...LAYER_A_LINE_NAMES,
    ]);
    expect([...CREATOR_PUBLIC_FIGURES_SOURCES].sort()).toEqual([
      "agent_observed",
      "declared",
      "official_api",
      "official_api_stale",
    ]);
    // the lines of creator_social_accounts keep the two sources of a line: no official one (0457 §5)
    for (const options of [
      creatorNetworkLineSchema.shape.figuresSource.options,
      revealedNetworkSchema.shape.figuresSource.options,
      creatorReviewedLineSchema.shape.figuresSource.options,
      accountCreatorNetworkSchema.shape.source.options,
    ]) {
      expect(options).toEqual([...CREATOR_FIGURES_SOURCES]);
      expect(options).not.toContain("official_api");
    }
  });

  it("serves an official_api line with its source and its day, and refuses a key that identifies or an undated one", () => {
    const card = searchCardProjectionOf(
      cardServing(officialLine("official_api")),
    );
    expect(card.networks).toEqual([officialLine("official_api")]);

    // a handle, a URL or an exact figure beside it: a 500, never served
    for (const extra of [
      { handle: "@creator" },
      { profileUrl: "https://example.test/creator" },
      { followersCount: 24300 },
    ]) {
      expect(() =>
        searchCardProjectionOf(
          cardServing({ ...officialLine("official_api"), ...extra }),
        ),
      ).toThrow();
    }
    // an official line without its day: refused by the one module (RG-CONF02)
    expect(() =>
      searchCardProjectionOf(
        cardServing({
          ...officialLine("official_api"),
          figuresMeasuredAt: null,
        }),
      ),
    ).toThrow(/undated/);
    // an unknown source: refused by the contract
    expect(() =>
      creatorProjectionNetworkSchema.parse(officialLine("oauth_official")),
    ).toThrow();
  });

  it("serves an official_api_stale line on the opened profile, an audience not shared as null like one never typed", () => {
    const stale = { ...officialLine("official_api_stale"), audience: null };
    const opened = searchProfileProjectionOf(cardServing(stale));
    expect(opened.networks).toEqual([stale]);
    // a dimension refused and a dimension never typed: the same answer (RG-CONF11), never a 0
    const absent = searchProfileProjectionOf(
      cardServing({ ...officialLine("declared"), audience: null }),
    );
    expect(Object.keys(absent.networks[0] ?? {})).toEqual(
      Object.keys(opened.networks[0] ?? {}),
    );
    expect(opened.networks[0]?.audience).toBeNull();
    expect(opened.mainAudienceCountry).toBeNull();
    expect(opened.audienceBands).toEqual([]);
    expect(
      creatorProfileNetworkSchema.safeParse({
        ...stale,
        audience: {
          mainCountry: "FR",
          mainShare: 62,
          genderBand: null,
          bands: [],
        },
      }).success,
    ).toBe(false);
  });
});

describe("TM11 witnesses: a field added to a schema makes the check fail", () => {
  it("fails on a handle in a contract schema, at any depth", () => {
    const direct = z.strictObject({ id: z.string(), handle: z.string() });
    const nested = z.strictObject({
      items: z.array(
        z.strictObject({ card: z.strictObject({ handle: z.string() }) }),
      ),
    });
    expect(forbiddenFieldsOf(direct)).toHaveLength(1);
    expect(forbiddenFieldsOf(nested)).toEqual([
      expect.stringContaining(".items.card.handle"),
    ]);
    expect(forbiddenFieldsOf(z.strictObject({ id: z.string() }))).toEqual([]);
  });

  it("fails on a name spelled differently, and on a column the Drizzle tables hold", () => {
    for (const name of [
      "Handle",
      "profile_url",
      "followersCount",
      "legalFirstName",
      "postsLast30Days",
      "sector_code",
    ]) {
      expect(
        forbiddenFieldsOf(z.strictObject({ [name]: z.string() })),
        name,
      ).toHaveLength(1);
    }
  });

  it("lets a contact detail through only where it is allowed", () => {
    const schema = z.strictObject({ email: z.string() });
    expect(forbiddenFieldsOf(schema)).toHaveLength(1);
    expect(forbiddenFieldsOf(schema, ["email"])).toEqual([]);
  });

  it("fails on a route whose response schema declares a handle", async () => {
    const server = await readyServer();
    expect(responseFindings(server)).toEqual([]);
    const witness = buildServer(testApiConfig(), {
      logDestination: captureLogs().destination,
    });
    witness.get(
      "/v1/tm11-witness",
      {
        schema: {
          response: {
            200: z.strictObject({
              results: z.array(z.strictObject({ handle: z.string() })),
            }),
          },
        },
      },
      async () => ({ results: [] }),
    );
    await witness.ready();
    try {
      expect(responseFindings(witness)).toEqual([
        expect.stringContaining("GET /v1/tm11-witness .results.handle"),
      ]);
    } finally {
      await witness.close();
    }
  });
});

describe("SAH-T2 (SAH 03, sah/donnees.md §1, §2; D114, D117, SAFS-2): the preview's scores are layer A, strict", () => {
  const PERIOD = {
    periodStart: "2026-10-01",
    periodEnd: "2026-12-30",
    asOf: "2026-12-31",
  };
  const trust = {
    status: "computed",
    value: 87,
    confidence: "high",
    formulaVersion: "trust-v1.0",
    ...PERIOD,
    codes: [
      "trust.ownership.official",
      "trust.data.api_full",
      "trust.freshness.current",
    ],
  };
  const performance = {
    status: "computed",
    value: 73,
    confidence: "medium",
    formulaVersion: "perf-v1.0",
    ...PERIOD,
    codes: [
      "perf.visibility.strong_vs_peers",
      "perf.engagement.in_line_with_peers",
    ],
  };
  const network = { network: "instagram", trust, performance };
  const scoresOf = (entry: Record<string, unknown>, extra = {}) =>
    creatorPreviewResponseSchema.shape.scores.safeParse({
      networks: [entry],
      composite: null,
      ...extra,
    }).success;

  it("SAH-T2 serves the key of the opened profile, and refuses a format, T1 to T6, an advice or a raw figure in it", () => {
    // one schema, the opened profile's: the preview never holds a second one
    expect(creatorPreviewResponseSchema.shape.scores).toBe(layerAScoreSchema);
    expect(scoresOf(network)).toBe(true);
    for (const [name, entry] of Object.entries({
      formats: { ...network, formats: [] },
      trustPoints: {
        ...network,
        trustPoints: { t1: 30, t2: 20, t3: 15, t4: 15, t5: 10, t6: 10 },
      },
      advice: { ...network, advice: [] },
      followersCount: {
        ...network,
        trust: { ...trust, followersCount: 48731 },
      },
      rawValue: { ...network, performance: { ...performance, d1: 71 } },
    })) {
      expect({ name, accepted: scoresOf(entry) }).toEqual({
        name,
        accepted: false,
      });
    }
    // no signal nor unknown key beside the networks
    expect(scoresOf(network, { signals: [] })).toBe(false);
  });
});

describe("SAI-T2 (SAI 01, sai/modele.md §3; SAFS-2, SA1-JOURNAL): the social backoffice contract carries no token, identifier, handle or URL", () => {
  const SOCIAL_SCHEMAS = {
    health: socialHealthResponseSchema,
    record: accountSocialResponseSchema,
    sync: socialSyncResponseSchema,
    review: reviewAnomalyResponseSchema,
  };
  // the names a social answer must never carry, whatever the screen (invariants 7 and 8 of the jalon)
  const NEVER_SERVED = [
    "accessToken",
    "refreshToken",
    "token",
    "tokenEncrypted",
    "externalAccountId",
    "externalId",
    "handle",
    "username",
    "displayName",
    "url",
    "profileUrl",
    "audienceCountries",
    "audienceAgeRanges",
    "deduction",
    "deductionPoints",
    "penalty",
  ];

  it("SAI-T2 declares none of the names never served, at any depth of the four answers", () => {
    const never = new Set(NEVER_SERVED.map((name) => name.toLowerCase()));
    for (const [name, schema] of Object.entries(SOCIAL_SCHEMAS)) {
      const found = declaredFields(schema).filter((field) =>
        never.has(field.name.toLowerCase()),
      );
      expect({ name, found }).toEqual({ name, found: [] });
    }
  });

  it("SAI-T2 serves the scores by the one schema of layer A, and refuses a key added to a snapshot, a signal or a connection", () => {
    expect(accountSocialResponseSchema.shape.scores).toBe(layerAScoreSchema);
    const record = {
      accountId: "00000000-0000-4000-8000-000000000001",
      asOf: "2026-12-31T10:00:00.000Z",
      connections: [],
      jobs: [],
      snapshots: [],
      scores: { networks: [], composite: null },
      signals: [],
    };
    expect(accountSocialResponseSchema.safeParse(record).success).toBe(true);
    expect(
      accountSocialResponseSchema.safeParse({ ...record, handle: "@x" })
        .success,
    ).toBe(false);
    const connection = {
      connectionId: "00000000-0000-4000-8000-000000000002",
      networkCode: "instagram",
      status: "active",
      accountType: null,
      connectedAt: null,
      lastVerifiedAt: null,
      lastSyncedAt: null,
      nextSyncAt: null,
      disconnectedAt: null,
      consecutiveFailures: 0,
      lastErrorCode: null,
    };
    for (const extra of [
      { externalAccountId: "17841400000000000" },
      { accessTokenEncrypted: "xx" },
      { profileUrl: "https://example.test/x" },
    ]) {
      expect(
        accountSocialResponseSchema.safeParse({
          ...record,
          connections: [{ ...connection, ...extra }],
        }).success,
      ).toBe(false);
    }
  });

  it("SAI-T2 refuses a non-official provenance in a snapshot and a deduction in a signal", () => {
    const snapshot = {
      connectionId: "00000000-0000-4000-8000-000000000002",
      networkCode: "instagram",
      provenance: "official_api_data",
      collectedAt: "2026-12-31T10:00:00.000Z",
      followersCount: 1200,
      postsLast30Days: 9,
      avgCommentsLast12: 14.5,
    };
    const signal = {
      signalId: "12",
      networkCode: "instagram",
      signalCode: "ANOM_SUB_SPIKE",
      windowStart: "2026-12-01",
      windowEnd: "2026-12-30",
      requiresReview: true,
      status: "open",
      detectedAt: "2026-12-31T10:00:00.000Z",
      lastDetectedAt: "2026-12-31T10:00:00.000Z",
      reviewedByAccountId: null,
      reviewedAt: null,
    };
    const record = {
      accountId: "00000000-0000-4000-8000-000000000001",
      asOf: "2026-12-31T10:00:00.000Z",
      connections: [],
      jobs: [],
      scores: { networks: [], composite: null },
    };
    const accepted = (snapshots: unknown[], signals: unknown[]) =>
      accountSocialResponseSchema.safeParse({ ...record, snapshots, signals })
        .success;
    expect({
      provenance: accepted([{ ...snapshot, provenance: "declared" }], []),
      snapshotExtra: accepted([{ ...snapshot, handle: "@x" }], []),
      deduction: accepted([], [{ ...signal, deduction: 8 }]),
    }).toEqual({ provenance: false, snapshotExtra: false, deduction: false });
  });
});
