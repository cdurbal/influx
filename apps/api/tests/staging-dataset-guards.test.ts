// T17.4 (verrou 4, B9) and the guards of the staging operator scripts (D70 end-of-work review, T1
// and S2). No supabase/seed exists: the staging dataset is db:staging-demo-accounts alone, whose
// addresses are the internal testers' (posed by the agent, outside the rule); every address the
// repository could write into a database must therefore end with a reserved test domain.
import { valuesFoundIn } from "@influx/test-kit/logs";
import {
  S3_DOUBLE_DEFAULT_ACCESS_KEY_ID,
  S3_DOUBLE_DEFAULT_SECRET_ACCESS_KEY,
  startS3Double,
  type S3Double,
} from "@influx/test-kit/s3-double";
import { randomUUID } from "node:crypto";
import {
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import sharp from "sharp";
import { afterEach, describe, expect, it, vi } from "vitest";
import { demoAccounts } from "../scripts/demo-accounts.ts";
import { generateBrands } from "../scripts/fake-profiles/brand-data.ts";
import { generateCreators } from "../scripts/fake-profiles/creator-data.ts";
import type { PhotoPool } from "../scripts/fake-profiles/images.ts";
import {
  productionProjectRefOfMigrationUrl,
  refuseProduction,
  requiredStagingUrl,
  stagingGoTrue,
  stagingR2,
  urlOf,
} from "../scripts/script-guards.ts";
import {
  createPostgresReuploadDatabase,
  reuploadSeedImages,
  shareSeededLineAudience,
  type ReuploadDatabase,
  type SeededBrandLogoRow,
  type SeededPortfolioRow,
} from "../scripts/seed-staging-fake-profiles.ts";
import { createObjectStore } from "../src/platform/storage.ts";

const REPOSITORY = path.join(import.meta.dirname, "..", "..", "..");

/** RFC 2606 and RFC 6761: the only domains a dataset of the repository may use. */
const RESERVED_DOMAIN =
  /(^|\.)(example\.(com|net|org)|example|test|invalid|localhost)$/;

function filesUnder(directory: string): string[] {
  let entries: string[];
  try {
    entries = readdirSync(directory);
  } catch {
    return [];
  }
  return entries.flatMap((entry) => {
    const full = path.join(directory, entry);
    return statSync(full).isDirectory() ? filesUnder(full) : [full];
  });
}

describe("T17.4: no real address in a dataset of the repository", () => {
  const sources = [
    ...filesUnder(path.join(REPOSITORY, "supabase", "seed")),
    ...filesUnder(path.join(REPOSITORY, "supabase", "migrations")),
    path.join(REPOSITORY, "apps", "api", "scripts", "demo-accounts.ts"),
  ];

  it("reads the migrations and the demo accounts", () => {
    expect(sources.length).toBeGreaterThan(1);
  });

  it("every address ends with a reserved test domain", () => {
    const outside = sources.flatMap((file) =>
      [
        ...readFileSync(file, "utf8").matchAll(
          /[A-Za-z0-9._%+-]+@([A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+)/g,
        ),
      ]
        .map((match) => match[1]?.toLowerCase() ?? "")
        .filter((domain) => !RESERVED_DOMAIN.test(domain))
        .map((domain) => `${path.relative(REPOSITORY, file)}: ${domain}`),
    );
    expect(outside).toEqual([]);
  });

  it("the default demo accounts use reserved domains", () => {
    for (const account of demoAccounts()) {
      expect(account.email.split("@")[1]).toMatch(RESERVED_DOMAIN);
    }
  });
});

describe("script guards (staging operator scripts)", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it.each([
    ["INFLUX_ENV", "production"],
    ["NODE_ENV", "production"],
  ])("refuseProduction refuses %s=%s", (name, value) => {
    vi.stubEnv("INFLUX_ENV", "staging");
    vi.stubEnv("NODE_ENV", "test");
    vi.stubEnv(name, value);
    expect(() => {
      refuseProduction("x");
    }).toThrow("x refused in production");
  });

  it("refuseProduction lets staging through", () => {
    vi.stubEnv("INFLUX_ENV", "staging");
    vi.stubEnv("NODE_ENV", "test");
    expect(() => {
      refuseProduction("x");
    }).not.toThrow();
  });

  it("a malformed URL is refused without its value (S2)", () => {
    const value = "postgresql://postgres:hunter2-secret@[bad";
    vi.stubEnv("INFLUX_STAGING_MIGRATION_URL", value);
    let message = "";
    try {
      requiredStagingUrl("INFLUX_STAGING_MIGRATION_URL");
    } catch (error) {
      message = error instanceof Error ? error.message : String(error);
    }
    expect(message).toBe(
      "INFLUX_STAGING_MIGRATION_URL is not a valid URL (value not shown)",
    );
    expect(message).not.toContain("hunter2");
    expect(() => urlOf("X", value)).not.toThrow(/hunter2/);
  });

  it("stagingGoTrue refuses a key and a database of two projects (J4S-5)", () => {
    vi.stubEnv("SUPABASE_URL", "https://aaaaaaaaaaaaaaaa.supabase.co");
    vi.stubEnv("SUPABASE_SECRET_KEY", "sb_secret_x");
    vi.stubEnv(
      "INFLUX_STAGING_MIGRATION_URL",
      "postgresql://postgres.bbbbbbbbbbbbbbbb:p@aws-0-eu-west-3.pooler.supabase.com:5432/postgres",
    );
    expect(() => stagingGoTrue()).toThrow("name two different projects");
  });

  it("stagingGoTrue accepts one project", () => {
    vi.stubEnv("SUPABASE_URL", "https://aaaaaaaaaaaaaaaa.supabase.co");
    vi.stubEnv("SUPABASE_SECRET_KEY", "sb_secret_x");
    vi.stubEnv(
      "INFLUX_STAGING_MIGRATION_URL",
      "postgresql://postgres.aaaaaaaaaaaaaaaa:p@aws-0-eu-west-3.pooler.supabase.com:5432/postgres",
    );
    expect(stagingGoTrue().authUrl).toBe(
      "https://aaaaaaaaaaaaaaaa.supabase.co/auth/v1",
    );
  });

  it("stagingGoTrue refuses a SUPABASE_URL that is not a hosted https project", () => {
    vi.stubEnv("SUPABASE_URL", "http://127.0.0.1:54321");
    expect(() => stagingGoTrue()).toThrow(
      "https origin of the staging project",
    );
  });

  it("productionProjectRefOfMigrationUrl extracts the ref of a pooler or direct URL and refuses non-Supabase URLs", () => {
    expect(
      productionProjectRefOfMigrationUrl(
        () =>
          "postgresql://postgres.abcdefghijklmnopqrst:secret@aws-0-eu-west-3.pooler.supabase.com:5432/postgres",
      ),
    ).toBe("abcdefghijklmnopqrst");
    expect(
      productionProjectRefOfMigrationUrl(
        () =>
          "postgresql://postgres:secret@db.abcdefghijklmnopqrst.supabase.co:5432/postgres",
      ),
    ).toBe("abcdefghijklmnopqrst");
    expect(() =>
      productionProjectRefOfMigrationUrl(
        () => "postgresql://postgres:postgres@127.0.0.1:54322/postgres",
      ),
    ).toThrow(/must name a hosted Supabase project/);
  });
});

describe("R2B-T5: stagingR2() and --reupload-images (RG20, CA22)", () => {
  const STAGING_ENDPOINT =
    "https://0123456789abcdef0123456789abcdef.r2.cloudflarestorage.com";
  const EU_ENDPOINT =
    "https://0123456789abcdef0123456789abcdef.eu.r2.cloudflarestorage.com";
  const SECRET_KEY = "staging-r2-secret-never-shown-0123456789abcdef";
  const doubles: S3Double[] = [];
  const tempDirs: string[] = [];

  afterEach(async () => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
    await Promise.all(doubles.splice(0).map((double) => double.close()));
    for (const dir of tempDirs.splice(0)) {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  function stubValidStagingR2(): void {
    vi.stubEnv("INFLUX_ENV", "staging");
    vi.stubEnv("NODE_ENV", "test");
    vi.stubEnv("R2_ENDPOINT", STAGING_ENDPOINT);
    vi.stubEnv("R2_ACCESS_KEY_ID", "influx-staging-api-key");
    vi.stubEnv("R2_SECRET_ACCESS_KEY", SECRET_KEY);
    vi.stubEnv("R2_BUCKET_PREFIX", "influx-staging-");
  }

  /** One visual and one logo of a seeded account whose rows describe another rendering. */
  async function rerenderedScenario() {
    const double = await startS3Double();
    doubles.push(double);
    const store = createObjectStore({
      endpoint: double.endpoint,
      accessKeyId: S3_DOUBLE_DEFAULT_ACCESS_KEY_ID,
      secretAccessKey: S3_DOUBLE_DEFAULT_SECRET_ACCESS_KEY,
      bucketPrefix: "test-",
    });
    const tempDir = mkdtempSync(path.join(tmpdir(), "influx-r2b-t5-412-"));
    tempDirs.push(tempDir);
    const photoPath = path.join(tempDir, "sample.jpg");
    await sharp({
      create: {
        width: 720,
        height: 720,
        channels: 3,
        background: { r: 60, g: 90, b: 150 },
      },
    })
      .jpeg({ quality: 85 })
      .toFile(photoPath);
    const pool: PhotoPool = new Map([["travel", [photoPath]]]);

    const creatorAccountId = randomUUID();
    const brandAccountId = randomUUID();
    const itemId = randomUUID();
    const logoId = randomUUID();
    const visual: SeededPortfolioRow = {
      accountId: creatorAccountId,
      email: "historical.creator@cadaero.ovh",
      itemId,
      objectKey: `${creatorAccountId}/${itemId}.webp`,
      displayOrder: 1,
      byteSize: 1,
      width: 1,
      height: 1,
      checksum: "stale",
      primaryTopic: "travel",
    };
    const logo: SeededBrandLogoRow = {
      accountId: brandAccountId,
      email: "historical.brand@cadaero.ovh",
      logoId,
      objectKey: `${brandAccountId}/${logoId}.webp`,
      byteSize: 1,
      width: 1,
      height: 1,
    };
    const updates = {
      portfolio: vi.fn(async () => undefined),
      logo: vi.fn(async () => undefined),
    };
    const database: ReuploadDatabase = {
      async listApprovedPortfolioItems() {
        return [visual];
      },
      async listActiveBrandLogos() {
        return [logo];
      },
      updatePortfolioItemMetadata: updates.portfolio,
      updateBrandLogoMetadata: updates.logo,
    };
    return {
      double,
      store,
      db: { visual, logo },
      updates,
      run: () =>
        reuploadSeedImages({
          pool,
          store,
          db: database,
          creatorsCount: 1,
          brandsCount: 1,
        }),
    };
  }

  it("stagingR2() accepts a valid staging R2 configuration", () => {
    stubValidStagingR2();
    expect(stagingR2()).toEqual({
      endpoint: STAGING_ENDPOINT,
      accessKeyId: "influx-staging-api-key",
      secretAccessKey: SECRET_KEY,
      bucketPrefix: "influx-staging-",
    });
  });

  it("stagingR2() refuses production without leaking values", () => {
    stubValidStagingR2();
    vi.stubEnv("INFLUX_ENV", "production");
    expect(() => stagingR2()).toThrow("staging R2 refused in production");

    vi.stubEnv("INFLUX_ENV", "staging");
    vi.stubEnv("NODE_ENV", "production");
    expect(() => stagingR2()).toThrow("staging R2 refused in production");
  });

  it("stagingR2() refuses .eu. or non-staging endpoints without echoing the endpoint", () => {
    stubValidStagingR2();
    vi.stubEnv("R2_ENDPOINT", EU_ENDPOINT);
    let euMessage = "";
    try {
      stagingR2();
    } catch (error) {
      euMessage = error instanceof Error ? error.message : String(error);
    }
    expect(euMessage).toContain(".eu.");
    expect(valuesFoundIn(euMessage, [EU_ENDPOINT, SECRET_KEY])).toEqual([]);

    vi.stubEnv("R2_ENDPOINT", "http://127.0.0.1:4111");
    let localMessage = "";
    try {
      stagingR2();
    } catch (error) {
      localMessage = error instanceof Error ? error.message : String(error);
    }
    expect(localMessage).toContain("https://<32-hex>.r2.cloudflarestorage.com");
    expect(localMessage).not.toContain("127.0.0.1");
  });

  it("stagingR2() refuses any R2_BUCKET_PREFIX other than influx-staging- without echoing it", () => {
    stubValidStagingR2();
    vi.stubEnv("R2_BUCKET_PREFIX", "influx-production-");
    let message = "";
    try {
      stagingR2();
    } catch (error) {
      message = error instanceof Error ? error.message : String(error);
    }
    expect(message).toContain("influx-staging-");
    expect(message).not.toContain("influx-production-");
  });

  it("--reupload-images writes once, treats 412 as skipped on re-run, updates differing metadata only, and never calls GoTrue", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const double = await startS3Double();
    doubles.push(double);
    const store = createObjectStore({
      endpoint: double.endpoint,
      accessKeyId: S3_DOUBLE_DEFAULT_ACCESS_KEY_ID,
      secretAccessKey: S3_DOUBLE_DEFAULT_SECRET_ACCESS_KEY,
      bucketPrefix: "test-",
    });

    const tempDir = mkdtempSync(path.join(tmpdir(), "influx-r2b-t5-"));
    tempDirs.push(tempDir);
    const photoPath = path.join(tempDir, "sample.jpg");
    await sharp({
      create: {
        width: 720,
        height: 720,
        channels: 3,
        background: { r: 40, g: 120, b: 90 },
      },
    })
      .jpeg({ quality: 85 })
      .toFile(photoPath);
    const pool: PhotoPool = new Map([["travel", [photoPath]]]);

    const [creator] = generateCreators(1, 20261114);
    const [brand] = generateBrands(1, 20261115);
    if (creator === undefined || brand === undefined) {
      throw new Error("expected synthetic creator and brand");
    }

    const creatorAccountId = randomUUID();
    const brandAccountId = randomUUID();
    const portfolioRows: SeededPortfolioRow[] = Array.from(
      { length: creator.portfolioCount },
      (_, offset) => {
        const itemId = randomUUID();
        return {
          accountId: creatorAccountId,
          email: creator.email,
          itemId,
          objectKey: `${creatorAccountId}/${itemId}.webp`,
          displayOrder: offset + 1,
          byteSize: 1,
          width: 1,
          height: 1,
          checksum: "stale",
        };
      },
    );
    const logoId = randomUUID();
    const logoRows: SeededBrandLogoRow[] = [
      {
        accountId: brandAccountId,
        email: brand.email,
        logoId,
        objectKey: `${brandAccountId}/${logoId}.webp`,
        byteSize: 1,
        width: 1,
        height: 1,
      },
    ];

    const db: ReuploadDatabase = {
      async listApprovedPortfolioItems() {
        return portfolioRows;
      },
      async listActiveBrandLogos() {
        return logoRows;
      },
      async updatePortfolioItemMetadata(itemId, image) {
        const row = portfolioRows.find((entry) => entry.itemId === itemId);
        if (row !== undefined) {
          row.byteSize = image.byteSize;
          row.width = image.width;
          row.height = image.height;
          row.checksum = image.checksum;
        }
      },
      async updateBrandLogoMetadata(id, image) {
        const row = logoRows.find((entry) => entry.logoId === id);
        if (row !== undefined) {
          row.byteSize = image.byteSize;
          row.width = image.width;
          row.height = image.height;
        }
      },
    };

    const first = await reuploadSeedImages({
      pool,
      store,
      db,
      creatorsCount: 1,
      brandsCount: 1,
    });
    const totalObjects = creator.portfolioCount + 1;
    expect(first).toEqual({
      written: totalObjects,
      skipped: 0,
      failed: 0,
      metadataUpdated: totalObjects,
    });
    expect(
      [...double.objects.keys()].filter((key) =>
        key.startsWith("test-portfolio/"),
      ),
    ).toHaveLength(creator.portfolioCount);
    expect(
      [...double.objects.keys()].filter((key) =>
        key.startsWith("test-brand-logo/"),
      ),
    ).toHaveLength(1);

    const second = await reuploadSeedImages({
      pool,
      store,
      db,
      creatorsCount: 1,
      brandsCount: 1,
    });
    expect(second).toEqual({
      written: 0,
      skipped: totalObjects,
      failed: 0,
      metadataUpdated: 0,
    });

    const requestedUrls = fetchSpy.mock.calls.map(([input]) => String(input));
    expect(requestedUrls.length).toBeGreaterThan(0);
    for (const url of requestedUrls) {
      expect(url.startsWith(double.endpoint)).toBe(true);
      expect(url).not.toContain("/auth/v1");
    }
    for (const [, init] of fetchSpy.mock.calls) {
      expect(init?.method).toBe("PUT");
    }
  });

  it("--reupload-images --dry-run writes nothing to R2 and updates no DB metadata", async () => {
    const double = await startS3Double();
    doubles.push(double);
    const store = createObjectStore({
      endpoint: double.endpoint,
      accessKeyId: S3_DOUBLE_DEFAULT_ACCESS_KEY_ID,
      secretAccessKey: S3_DOUBLE_DEFAULT_SECRET_ACCESS_KEY,
      bucketPrefix: "test-",
    });

    const tempDir = mkdtempSync(path.join(tmpdir(), "influx-r2b-t5-dry-"));
    tempDirs.push(tempDir);
    const photoPath = path.join(tempDir, "sample.jpg");
    await sharp({
      create: {
        width: 720,
        height: 720,
        channels: 3,
        background: { r: 90, g: 40, b: 120 },
      },
    })
      .jpeg({ quality: 85 })
      .toFile(photoPath);
    const pool: PhotoPool = new Map([["travel", [photoPath]]]);

    const [brand] = generateBrands(1, 20261115);
    if (brand === undefined) {
      throw new Error("expected synthetic brand");
    }
    const accountId = randomUUID();
    const logoId = randomUUID();
    const updateBrandLogoMetadata = vi.fn(async () => undefined);
    const db: ReuploadDatabase = {
      async listApprovedPortfolioItems() {
        return [];
      },
      async listActiveBrandLogos() {
        return [
          {
            accountId,
            email: brand.email,
            logoId,
            objectKey: `${accountId}/${logoId}.webp`,
            byteSize: 1,
            width: 1,
            height: 1,
          },
        ];
      },
      updatePortfolioItemMetadata: vi.fn(async () => undefined),
      updateBrandLogoMetadata,
    };

    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const result = await reuploadSeedImages({
      pool,
      store,
      db,
      dryRun: true,
      only: "brands",
      brandsCount: 1,
    });
    expect(result).toEqual({
      written: 1,
      skipped: 0,
      failed: 0,
      metadataUpdated: 0,
    });
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(updateBrandLogoMetadata).not.toHaveBeenCalled();
    expect(double.objects.size).toBe(0);
  });

  it("--reupload-images writes nothing in the database on a 412 whose stored object is not the rendered one, or cannot be read", async () => {
    const { double, store, db, updates, run } = await rerenderedScenario();
    for (const key of [db.visual.objectKey, db.logo.objectKey]) {
      const bucket = key === db.logo.objectKey ? "brand-logo" : "portfolio";
      const other = await store.write(
        bucket,
        key,
        new Uint8Array([1, 2, 3]),
        "image/webp",
      );
      expect(other.ok).toBe(true);
    }
    const nothingWritten = {
      written: 0,
      skipped: 2,
      failed: 0,
      metadataUpdated: 0,
    };
    expect(await run()).toEqual(nothingWritten);

    const stderr = vi.spyOn(process.stderr, "write").mockReturnValue(true);
    const refusal = {
      status: 412,
      body: "<Error><Code>PreconditionFailed</Code></Error>",
    };
    const outage = {
      status: 503,
      body: "<Error><Code>ServiceUnavailable</Code></Error>",
    };
    // PUT then GET, for the visual then for the logo
    double.queue(refusal, outage, refusal, outage);
    expect(await run()).toEqual(nothingWritten);
    expect(stderr.mock.calls.map(([line]) => String(line))).toEqual([
      "reupload not verified (portfolio): 503 ServiceUnavailable\n",
      "reupload not verified (brand-logo): 503 ServiceUnavailable\n",
    ]);
    stderr.mockRestore();

    expect(updates.portfolio).not.toHaveBeenCalled();
    expect(updates.logo).not.toHaveBeenCalled();
  });

  it("--reupload-images writes the metadata on a 412 whose stored object is the rendered one", async () => {
    const { updates, run } = await rerenderedScenario();
    // a first run whose database writes are lost: the objects are in R2, the rows stay stale
    expect(await run()).toEqual({
      written: 2,
      skipped: 0,
      failed: 0,
      metadataUpdated: 2,
    });
    updates.portfolio.mockClear();
    updates.logo.mockClear();

    expect(await run()).toEqual({
      written: 0,
      skipped: 2,
      failed: 0,
      metadataUpdated: 2,
    });
    expect(updates.portfolio).toHaveBeenCalledTimes(1);
    expect(updates.logo).toHaveBeenCalledTimes(1);
  });

  it("seed-staging-fake-profiles.ts uses stagingR2() and createObjectStore without x-upsert or storage/v1", () => {
    const source = readFileSync(
      path.join(
        REPOSITORY,
        "apps",
        "api",
        "scripts",
        "seed-staging-fake-profiles.ts",
      ),
      "utf8",
    );
    expect(source).toContain("stagingR2()");
    expect(source).toContain("createObjectStore");
    expect(source).not.toContain("x-upsert");
    expect(source).not.toContain("storage/v1");
  });

  it("the seed writes the sharing consent of each typed audience dimension and none for an empty one (SADT-1)", async () => {
    const statements: { text: string; values: unknown[] }[] = [];
    const fakeTx = ((strings: TemplateStringsArray, ...values: unknown[]) => {
      statements.push({ text: strings.join("?"), values });
      return Promise.resolve([]);
    }) as unknown as Parameters<typeof shareSeededLineAudience>[0];
    const lineId = randomUUID();
    const [creator] = generateCreators(1, 20261114);
    const line = creator?.lines[0];
    expect(line).toBeDefined();

    await shareSeededLineAudience(fakeTx, lineId, {
      countries: line?.countries ?? [],
      ages: [],
      genders: line?.genders ?? [],
    });

    const written = statements.filter(
      (statement) =>
        statement.text.includes("social.audience_sharing_consents") &&
        statement.text.includes("'migration_d116'") &&
        statement.text.includes("is_shared_with_brands") &&
        statement.values[0] === lineId,
    );
    expect(written.map((statement) => statement.values[1])).toEqual([
      "audience_country",
      "audience_gender",
    ]);
    expect(
      statements.some((statement) => statement.values.includes("audience_age")),
    ).toBe(false);
  });

  it("--reupload-images deterministically handles historical seed accounts outside generateCreators/generateBrands", async () => {
    const double = await startS3Double();
    doubles.push(double);
    const store = createObjectStore({
      endpoint: double.endpoint,
      accessKeyId: S3_DOUBLE_DEFAULT_ACCESS_KEY_ID,
      secretAccessKey: S3_DOUBLE_DEFAULT_SECRET_ACCESS_KEY,
      bucketPrefix: "test-",
    });

    const tempDir = mkdtempSync(path.join(tmpdir(), "influx-r2b-t5-hist-"));
    tempDirs.push(tempDir);
    const photoPath = path.join(tempDir, "sample.jpg");
    await sharp({
      create: {
        width: 720,
        height: 720,
        channels: 3,
        background: { r: 20, g: 140, b: 110 },
      },
    })
      .jpeg({ quality: 85 })
      .toFile(photoPath);
    const pool: PhotoPool = new Map([["beauty", [photoPath]]]);

    const creatorAccountId = randomUUID();
    const brandAccountId = randomUUID();
    const itemId1 = randomUUID();
    const itemId2 = randomUUID();
    const logoId = randomUUID();
    const portfolioRows: SeededPortfolioRow[] = [
      {
        accountId: creatorAccountId,
        email: "historical.creator@cadaero.ovh",
        itemId: itemId1,
        objectKey: `${creatorAccountId}/${itemId1}.webp`,
        displayOrder: 1,
        byteSize: 1,
        width: 1,
        height: 1,
        checksum: "stale",
        primaryTopic: "beauty",
      },
      {
        accountId: creatorAccountId,
        email: "historical.creator@cadaero.ovh",
        itemId: itemId2,
        objectKey: `${creatorAccountId}/${itemId2}.webp`,
        displayOrder: 2,
        byteSize: 1,
        width: 1,
        height: 1,
        checksum: "stale",
        primaryTopic: "beauty",
      },
    ];
    const logoRows: SeededBrandLogoRow[] = [
      {
        accountId: brandAccountId,
        email: "historical.brand@cadaero.ovh",
        logoId,
        objectKey: `${brandAccountId}/${logoId}.webp`,
        byteSize: 1,
        width: 1,
        height: 1,
      },
    ];

    const db: ReuploadDatabase = {
      async listApprovedPortfolioItems() {
        return portfolioRows;
      },
      async listActiveBrandLogos() {
        return logoRows;
      },
      async updatePortfolioItemMetadata(itemId, image) {
        const row = portfolioRows.find((entry) => entry.itemId === itemId);
        if (row !== undefined) {
          row.byteSize = image.byteSize;
          row.width = image.width;
          row.height = image.height;
          row.checksum = image.checksum;
        }
      },
      async updateBrandLogoMetadata(id, image) {
        const row = logoRows.find((entry) => entry.logoId === id);
        if (row !== undefined) {
          row.byteSize = image.byteSize;
          row.width = image.width;
          row.height = image.height;
        }
      },
    };

    const first = await reuploadSeedImages({
      pool,
      store,
      db,
      creatorsCount: 1,
      brandsCount: 1,
    });
    expect(first).toEqual({
      written: 3,
      skipped: 0,
      failed: 0,
      metadataUpdated: 3,
    });

    const second = await reuploadSeedImages({
      pool,
      store,
      db,
      creatorsCount: 1,
      brandsCount: 1,
    });
    expect(second).toEqual({
      written: 0,
      skipped: 3,
      failed: 0,
      metadataUpdated: 0,
    });
  });

  it("createPostgresReuploadDatabase restores approved state after T9.10 rereview trigger and rejects outbox growth", async () => {
    // The restore itself runs against the real triggers (db-tests/seed-reupload-images.test.ts,
    // R2B-T7); here, the outbox alone, which no real write of the script can grow.
    const runWithOutboxCounts = async (outboxCounts: [number, number]) => {
      let outboxCalls = 0;
      const fakeTx = (strings: TemplateStringsArray) => {
        const sql = strings.join("?").replace(/\s+/g, " ").trim();
        if (sql.includes("from leads.outbox_events")) {
          const n = outboxCounts[outboxCalls] ?? outboxCounts[1];
          outboxCalls += 1;
          return Promise.resolve([{ n }]);
        }
        if (sql.startsWith("select")) {
          return Promise.resolve([
            {
              state: "approved",
              decided_by_account_id: randomUUID(),
              decided_at: new Date("2026-11-01T12:00:00.000Z"),
            },
          ]);
        }
        return Promise.resolve([{ state: "pending" }]);
      };
      const fakeSql = {
        begin: async (fn: (tx: typeof fakeTx) => Promise<unknown>) =>
          fn(fakeTx),
      } as unknown as Parameters<typeof createPostgresReuploadDatabase>[0];

      await createPostgresReuploadDatabase(fakeSql).updatePortfolioItemMetadata(
        randomUUID(),
        {
          byteSize: 2048,
          width: 800,
          height: 600,
          checksum: "a".repeat(64),
        },
      );
    };

    await expect(runWithOutboxCounts([117, 117])).resolves.toBeUndefined();
    await expect(runWithOutboxCounts([117, 118])).rejects.toThrow(
      "the outbox grew: nothing may be queued during --reupload-images (rolled back)",
    );
  });
});
