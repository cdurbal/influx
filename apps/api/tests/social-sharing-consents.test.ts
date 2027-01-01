// Routes of the demographic sharing consents and the preview that follows them (SAD-T4;
// docs/social-apis/04 RG-CONF04, RG-CONF05, RG-CONF07, RG-CONF08, CL-C1; archives/jalons/sad/modele.md §1).
// buildServer() through fastify.inject() over an in-memory ApiDatabase that stands for the two doors of
// 0456: what the doors do is proved in db-tests; here, what the route asks of them and what it serves.
import { createHash, randomBytes } from "node:crypto";
import { afterEach, describe, expect, it } from "vitest";
import {
  ConnectionPool,
  type ApiDatabase,
  type Transaction,
} from "../src/db/index.ts";
import { readCreatorPreview } from "../src/domains/profiles/creator/public-projection.ts";
import { AUTH_COOKIES } from "../src/platform/auth-cookies.ts";
import { buildServer, type ApiServer } from "../src/server.ts";
import {
  captureLogs,
  TEST_DATABASE_URLS,
  testApiConfig,
  WEB_SECRET,
} from "./helpers.ts";

const CREATOR_A_ID = "11111111-1111-4111-8111-111111111111";
const CREATOR_B_ID = "22222222-2222-4222-8222-222222222222";
const ADVERTISER_ID = "33333333-3333-4333-8333-333333333333";
const LINE_A_ID = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1";
const LINE_B_ID = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const UNKNOWN_LINE_ID = "99999999-9999-4999-8999-999999999999";

const SESSION_CREATOR_A = randomBytes(32).toString("base64url");
const SESSION_ADVERTISER = randomBytes(32).toString("base64url");

const LABEL = "sae-2026-12";
const DIMENSIONS = [
  "audience_country",
  "audience_age",
  "audience_gender",
  "audience_other",
] as const;

const urlOf = (lineId: string): string =>
  `/v1/me/social/accounts/${lineId}/sharing-consents`;

type Session = {
  accountId: string;
  role: "creator" | "advertiser";
  termsPending: boolean;
};

type Statement = { sqlText: string; params: unknown[] };

function inspect(statement: unknown): Statement {
  const params: unknown[] = [];
  let sqlText = "";
  const visit = (node: unknown): void => {
    const chunks = (node as { queryChunks?: unknown }).queryChunks;
    if (!Array.isArray(chunks)) {
      return;
    }
    for (const chunk of chunks as unknown[]) {
      const value = (chunk as { value?: unknown } | null)?.value;
      if (Array.isArray(value)) {
        sqlText += value.join("");
      } else if (
        typeof chunk === "object" &&
        chunk !== null &&
        "queryChunks" in chunk
      ) {
        visit(chunk);
      } else {
        params.push(chunk);
        sqlText += `$${params.length}`;
      }
    }
  };
  visit(statement);
  return { sqlText, params };
}

const tokenHashOf = (token: string): string =>
  createHash("sha256").update(Buffer.from(token, "base64url")).digest("hex");

function createFakeDatabase() {
  const sessions = new Map<string, Session>([
    [
      tokenHashOf(SESSION_CREATOR_A),
      { accountId: CREATOR_A_ID, role: "creator", termsPending: false },
    ],
    [
      tokenHashOf(SESSION_ADVERTISER),
      { accountId: ADVERTISER_ID, role: "advertiser", termsPending: false },
    ],
  ]);
  const owners = new Map([
    [LINE_A_ID, CREATOR_A_ID],
    [LINE_B_ID, CREATOR_B_ID],
  ]);
  const shared = new Map<string, boolean>();
  const availability = new Map<string, string>();
  const doorCalls: Statement[] = [];
  let transactions = 0;

  const logger = {
    info: () => undefined,
    warn: () => undefined,
    error: () => undefined,
  };
  const pool = (role: "influx_app", url: string) =>
    new ConnectionPool(
      { url, role, tls: false },
      { max: 1, applicationName: "test-sharing-consents" },
      logger,
    );
  const appPool = pool("influx_app", TEST_DATABASE_URLS.DATABASE_URL);

  appPool.acquire = (async () => ({
    async transaction<T>(fn: (tx: unknown) => Promise<T>): Promise<T> {
      transactions += 1;
      let session: Session | null = null;
      let role: string | null = null;
      const tx = {
        async execute(statement: unknown): Promise<unknown[]> {
          const { sqlText, params } =
            typeof statement === "string"
              ? { sqlText: statement, params: [] }
              : inspect(statement);
          if (sqlText.includes("current_user")) {
            return [{ current_user: "influx_app", session_user: "influx_app" }];
          }
          if (sqlText.includes("identity.resolve_session")) {
            const hash = Buffer.from(params[0] as Uint8Array).toString("hex");
            session = sessions.get(hash) ?? null;
            return session === null
              ? []
              : [
                  {
                    session_id: "10000000-0000-4000-8000-000000000001",
                    account_id: session.accountId,
                    account_role: session.role,
                    session_aal: "aal1",
                  },
                ];
          }
          if (sqlText.startsWith("set local role ")) {
            role = sqlText.slice("set local role ".length).trim();
            return [];
          }
          if (sqlText.includes("pg_catalog.set_config")) {
            return [];
          }
          if (sqlText.includes("identity.own_terms_to_accept")) {
            return session?.termsPending === true
              ? [
                  {
                    id: "44444444-4444-4444-8444-444444444444",
                    version_label: "v2",
                    locale: "fr",
                    effective_from: "2026-12-01T00:00:00.000Z",
                  },
                ]
              : [];
          }
          if (sqlText.includes("identity.touch_session")) {
            return [{ touched: false }];
          }
          if (sqlText.includes("_own_audience_sharing_consents")) {
            doorCalls.push({ sqlText, params });
            const lineId = params.find(
              (p) => typeof p === "string" && owners.has(p),
            );
            if (role !== "influx_creator" || session === null) {
              throw Object.assign(new Error("forbidden"), { code: "42501" });
            }
            if (
              typeof lineId !== "string" ||
              owners.get(lineId) !== session.accountId
            ) {
              throw Object.assign(new Error("network line not found"), {
                code: "P0002",
              });
            }
            if (sqlText.includes("social.set_own_audience_sharing_consents")) {
              const values = params.slice(params.indexOf(lineId) + 1);
              DIMENSIONS.forEach((dimension, index) => {
                if (values[index] !== null) {
                  shared.set(`${lineId}:${dimension}`, values[index] === true);
                }
              });
            }
            return DIMENSIONS.map((dimension) => ({
              dimension,
              is_shared_with_brands:
                shared.get(`${lineId}:${dimension}`) ?? false,
              includes_official_api: false,
              api_availability: availability.get(dimension) ?? null,
              updated_at: shared.has(`${lineId}:${dimension}`)
                ? "2026-12-30T10:00:00.000Z"
                : null,
              // a column no door returns: it must never reach the answer
              share_bp: 4200,
            }));
          }
          throw new Error(`Unexpected SQL in fake database: ${sqlText}`);
        },
      };
      return fn(tx);
    },
  })) as unknown as ConnectionPool["acquire"];

  const database: ApiDatabase = {
    app: appPool,
    elevated: {
      auth: pool("influx_app", TEST_DATABASE_URLS.AUTH_DATABASE_URL),
      ops: pool("influx_app", TEST_DATABASE_URLS.OPS_DATABASE_URL),
    },
    logger,
  };

  return {
    database,
    doorCalls,
    availability,
    get transactions() {
      return transactions;
    },
    setTermsPending() {
      const session = sessions.get(tokenHashOf(SESSION_CREATOR_A));
      if (session !== undefined) {
        session.termsPending = true;
      }
    },
  };
}

let activeApp: ApiServer | null = null;
afterEach(async () => {
  await activeApp?.close();
  activeApp = null;
});

function setup() {
  const db = createFakeDatabase();
  const logs = captureLogs();
  const api = buildServer(testApiConfig(), {
    logDestination: logs.destination,
    database: db.database,
    identity: { now: () => new Date("2026-12-30T10:00:00.000Z") },
  });
  activeApp = api;

  function call(
    method: "GET" | "PATCH",
    lineId: string,
    options: { session?: string | null; body?: unknown } = {},
  ) {
    const session =
      options.session === undefined ? SESSION_CREATOR_A : options.session;
    return api.inject({
      method,
      url: urlOf(lineId),
      headers: {
        "x-influx-internal": WEB_SECRET,
        "sec-fetch-site": "same-origin",
        ...(options.body === undefined
          ? {}
          : { "content-type": "application/json" }),
        ...(session === null
          ? {}
          : { cookie: `${AUTH_COOKIES.webSession}=${session}` }),
      },
      ...(options.body === undefined
        ? {}
        : { payload: JSON.stringify(options.body) }),
    });
  }

  return { db, call };
}

type Answer = {
  consents: Record<string, unknown>[];
};

describe("demographic sharing consents of a network line", () => {
  it("serves the four dimensions, not shared by default, with no-store and one door call in one transaction", async () => {
    const { db, call } = setup();

    const response = await call("GET", LINE_A_ID);

    expect(response.statusCode).toBe(200);
    expect(response.headers["cache-control"]).toBe("no-store");
    const body = response.json() as Answer;
    expect(Object.keys(body)).toEqual(["consents"]);
    expect(body.consents.map((c) => c.dimension)).toEqual(DIMENSIONS);
    expect(body.consents.map((c) => c.isSharedWithBrands)).toEqual([
      false,
      false,
      false,
      false,
    ]);
    expect(db.doorCalls).toHaveLength(1);
    expect(db.transactions).toBe(1);
  });

  it("reports the API availability of each dimension and never a demographic value (CL-C1)", async () => {
    const { db, call } = setup();
    db.availability.set("audience_country", "restricted_by_threshold");
    db.availability.set("audience_age", "unavailable_by_api");

    const response = await call("GET", LINE_A_ID);

    const body = response.json() as Answer;
    expect(body.consents.map((c) => c.apiAvailability)).toEqual([
      "restricted_by_threshold",
      "unavailable_by_api",
      null,
      null,
    ]);
    for (const consent of body.consents) {
      expect(Object.keys(consent).sort()).toEqual([
        "apiAvailability",
        "dimension",
        "includesOfficialApi",
        "isSharedWithBrands",
        "updatedAt",
      ]);
    }
    expect(response.body).not.toContain("4200");
  });

  it("changes the named dimensions alone, in one door call with the label version and a request id", async () => {
    const { db, call } = setup();

    const response = await call("PATCH", LINE_A_ID, {
      body: { audienceCountry: true, audienceAge: true, labelVersion: LABEL },
    });

    expect(response.statusCode).toBe(200);
    expect(response.headers["cache-control"]).toBe("no-store");
    expect(
      (response.json() as Answer).consents.map((c) => c.isSharedWithBrands),
    ).toEqual([true, true, false, false]);
    expect(db.doorCalls).toHaveLength(1);
    expect(db.transactions).toBe(1);
    const params = db.doorCalls[0]?.params ?? [];
    expect(params.slice(params.indexOf(LINE_A_ID), -1)).toEqual([
      LINE_A_ID,
      true,
      true,
      null,
      null,
      LABEL,
    ]);
    expect(params.at(-1)).toMatch(/^[0-9a-f-]{36}$/);
  });

  it("withdraws a consent, seen by the next read", async () => {
    const { call } = setup();
    await call("PATCH", LINE_A_ID, {
      body: { audienceGender: true, labelVersion: LABEL },
    });

    const withdrawn = await call("PATCH", LINE_A_ID, {
      body: { audienceGender: false, labelVersion: LABEL },
    });
    const read = await call("GET", LINE_A_ID);

    for (const response of [withdrawn, read]) {
      expect((response.json() as Answer).consents[2]?.isSharedWithBrands).toBe(
        false,
      );
    }
  });

  it("answers 401 without a session and 404 to another role, calling no door", async () => {
    const { db, call } = setup();
    const body = { audienceAge: true, labelVersion: LABEL };

    const anonymous = await call("GET", LINE_A_ID, { session: null });
    const advertiserRead = await call("GET", LINE_A_ID, {
      session: SESSION_ADVERTISER,
    });
    const advertiserWrite = await call("PATCH", LINE_A_ID, {
      session: SESSION_ADVERTISER,
      body,
    });

    expect(anonymous.statusCode).toBe(401);
    expect(advertiserRead.statusCode).toBe(404);
    expect(advertiserWrite.statusCode).toBe(404);
    expect(db.doorCalls).toHaveLength(0);
  });

  it("refuses another creator's line exactly as an unknown one", async () => {
    const { call } = setup();
    const body = { audienceCountry: true, labelVersion: LABEL };

    const responses = [
      await call("GET", LINE_B_ID),
      await call("GET", UNKNOWN_LINE_ID),
      await call("PATCH", LINE_B_ID, { body }),
      await call("PATCH", UNKNOWN_LINE_ID, { body }),
    ];

    expect(responses.map((r) => r.statusCode)).toEqual([404, 404, 404, 404]);
    const errors = responses.map(
      (r) => (r.json() as { error: { code: string; details?: unknown } }).error,
    );
    expect(
      new Set(errors.map((e) => JSON.stringify([e.code, e.details]))),
    ).toEqual(new Set([JSON.stringify(["not_found", undefined])]));
  });

  it("refuses any body out of the strict contract, calling no door", async () => {
    const { db, call } = setup();
    const bodies = [
      { audienceCountry: true },
      { labelVersion: LABEL },
      { audienceCountry: "true", labelVersion: LABEL },
      { audienceCountry: null, labelVersion: LABEL },
      { audienceCountry: true, labelVersion: "Not A Label" },
      { audienceCountry: true, labelVersion: "sad-2026-12" },
      { audienceCountry: true, labelVersion: LABEL, marketing: true },
      { audienceCountry: true, labelVersion: LABEL, includesOfficialApi: true },
    ];

    for (const body of bodies) {
      const response = await call("PATCH", LINE_A_ID, { body });
      expect(response.statusCode, JSON.stringify(body)).toBe(400);
    }
    expect((await call("GET", "not-a-line")).statusCode).toBe(400);
    expect(db.doorCalls).toHaveLength(0);
  });

  it("answers an unknown label version with 400 validation_failed", async () => {
    const { db, call } = setup();

    const response = await call("PATCH", LINE_A_ID, {
      body: { audienceCountry: true, labelVersion: "sad-2026-12" },
    });

    expect(response.statusCode).toBe(400);
    expect((response.json() as { error: { code: string } }).error.code).toBe(
      "validation_failed",
    );
    expect(db.doorCalls).toHaveLength(0);
  });

  it("asks for the pending terms before any read or change", async () => {
    const { db, call } = setup();
    db.setTermsPending();

    const read = await call("GET", LINE_A_ID);

    expect((read.json() as { error: { code: string } }).error.code).toBe(
      "terms_acceptance_required",
    );
    expect(db.doorCalls).toHaveLength(0);
  });

  it("bounds the changes per client address and per minute", async () => {
    const { db, call } = setup();
    const body = { audienceAge: true, labelVersion: LABEL };
    for (let i = 0; i < 30; i += 1) {
      expect((await call("PATCH", LINE_A_ID, { body })).statusCode).toBe(200);
    }

    const refused = await call("PATCH", LINE_A_ID, { body });

    expect(refused.statusCode).toBe(429);
    expect(refused.headers["retry-after"]).toBeDefined();
    expect(db.doorCalls).toHaveLength(30);
  });
});

describe("creator preview of the audience", () => {
  const layer = {
    status: "published",
    alias: "Creator",
    headline: null,
    bio: null,
    primary_topic: null,
    secondary_topics: [],
    tones: [],
    publication_languages: [],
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
    formats: [],
    usage_rights: [],
    audience_bands: [],
    lines: [
      {
        lineKey: LINE_A_ID,
        networkCode: "youtube",
        isPrimary: true,
        audienceBand: null,
        reachBand: null,
        publicationFrequency: null,
        commentBand: null,
        engagementBand: null,
        figuresSource: "declared",
        figuresMeasuredAt: null,
        badges: [],
      },
    ],
    visuals: [],
  };
  const typedShares = [
    { dimension: "country", code: "FR", share: 60 },
    { dimension: "country", code: "BE", share: 5 },
    { dimension: "age", code: "18-24", share: 40 },
    { dimension: "gender", code: "female", share: 55 },
  ];

  async function previewServing(
    audience: Record<string, unknown> | null,
    figures: { figuresSource: string; figuresMeasuredAt: string | null } = {
      figuresSource: "declared",
      figuresMeasuredAt: null,
    },
  ): Promise<{ main: unknown; line: unknown; network: unknown }> {
    const served = {
      ...layer,
      lines: layer.lines.map((projected) => ({ ...projected, ...figures })),
    };
    const tx = {
      async execute(statement: unknown): Promise<unknown[]> {
        const { sqlText } = inspect(statement);
        if (sqlText.includes("profiles.creator_layer_a")) {
          return [{ layer: served }];
        }
        if (sqlText.includes("profiles.creator_line_audiences")) {
          return [{ audiences: { [LINE_A_ID]: audience } }];
        }
        // SAH 03 (0465): the layer A scores of the storefront, none computed
        if (sqlText.includes("profiles.creator_open_scores")) {
          return [{ scores: { networks: [], composite: null } }];
        }
        return [
          {
            line: {
              lineKey: LINE_A_ID,
              handle: "@creator",
              profileUrl: null,
              followersCount: 1000,
              postsLast30Days: 4,
              avgCommentsPerPost: 2,
              avgReachPerPost: 500,
              shares: typedShares,
            },
          },
        ];
      },
    } as unknown as Transaction;
    const preview = await readCreatorPreview(tx, CREATOR_A_ID);
    return {
      main: preview?.after.audienceShares,
      line: preview?.after.networks[0]?.audienceShares,
      network: preview?.after.networks[0],
    };
  }

  it("shows the exact shares of the dimensions the projection serves, and no refused one", async () => {
    const { main, line } = await previewServing({
      mainCountry: "FR",
      mainShareBand: "50_75",
      genderBand: null,
      bands: [],
    });

    const countries = typedShares.filter((s) => s.dimension === "country");
    expect(main).toEqual(countries);
    expect(line).toEqual(countries);
  });

  it("shows no declared value as the exact figure of an official line (EC-L2G-09-3 extended, SAD)", async () => {
    for (const figuresSource of ["official_api", "official_api_stale"]) {
      const { network } = await previewServing(null, {
        figuresSource,
        figuresMeasuredAt: "2026-12-01",
      });

      expect(network).toMatchObject({
        figuresSource,
        figuresMeasuredAt: "2026-12-01",
        handle: "@creator",
        followersCount: null,
        postsLast30Days: null,
        avgCommentsPerPost: null,
        avgReachPerPost: null,
      });
    }
    // witness: the declared line of the same row shows its typed figures
    const { network } = await previewServing(null);
    expect(network).toMatchObject({ followersCount: 1000 });
  });

  it("shows no exact share when the projection serves nothing of the line", async () => {
    const { main, line } = await previewServing(null);

    expect(main).toEqual([]);
    expect(line).toEqual([]);
  });
});
