// T1 — anonymisation end to end, on the raw payload (docs/mvp/18 T1; jalons/l2d commit 10; 03 P5,
// D46). Not a list of expected fields: every route the server registers is CALLED, and the
// serialised body and headers of each answer are searched BY VALUE for the markers of a creator
// (07 RG16 layers I and N), so that an unforeseen field, a forgotten nested object, a talkative
// error or a header is caught as well.
//   T1.2  the inventory is the server's own: its onRoute hook (src/server.ts, routeInventoryOf),
//         checked against Fastify's route tree; nothing is written by hand, only /health is left out.
//   T1.1  every route, called as a brand on the web surface, with synthesised parameters (the
//         creator's own identifiers among them) and bodies valid or not: no marker.
//   T1.4  the error answers too: 400 and 404 of that sweep, and a 500 provoked on every route by a
//         database whose every call fails with an error carrying the markers.
//   T1.6  before the reveal: a creator sweeping every route meets no marker of another creator and
//         no contact detail of a brand; a brand meets no contact detail of another brand.
//   T1.3  adapted (EC-L2D-3): the creator's own reads DO carry the markers (the routes work and
//         the base holds them), but the account identifier.
//   T1-W  witness: a route added to the server that leaks makes the sweep fail.
//   C-1   every log stream of the file, the provoked failures included, holds no marker (D60).
//   L2E   (commit 17) the markers of the verification join every sweep: the handle the agent typed,
//         the figures he observed, the code of the creator; the registered name, the registration
//         number and the domain code of the brand (fiche L2E invariants 13, 14, 17). Requests and
//         codes go through the members' routes, the decisions through the agent's functions of 0224
//         (a committed transaction of the local superuser, as apps/api calls them), the piece is a row
//         (its bytes are T9.6's, db-tests/t9-evidence-unreachable).
//   L2F   (commit 16) creator L: a badge withdrawn under 2V with a message (0231), contested with a
//         text (0232), then the handle of his verified line changed (queue 6, 0233). The old and the
//         new handle, the contest text and the withdrawal message join every sweep and C-1; his own
//         reads carry the new handle and the text, the contestable decision the message; C-2 searches
//         every table of `audit`, `ops` and `leads` for them (fiche L2F invariant 12), with a witness.
//   L2G   (commit 12) creator G, published by agent A through the decisions of 0244: three visuals
//         deposited through PUT …/portfolio, each carrying a file name of origin in a header and in a
//         text chunk of its PNG; a caption (RG83 box ticked) on a PENDING one; one approved; then a
//         bio revised once published (a revision of queue 2). The caption, the file name, the
//         revised text, a slice of the pending visual's bytes and the three object keys join every
//         sweep and C-1 (TM5.5 on the routes: no pending visual reaches a brand); his own reads carry
//         the caption, the revised text (CA48) and the bytes, never the file name, a key nor a URL;
//         T1.5: no URL is emitted,
//         the keys written to Storage are the base's and hold no marker, the bytes no file name; C-2
//         over audit, ops and leads, and the file name in no table of any INFLUXX schema.
//   L3B   (commit 08) brand M writes a campaign through /v1/me/campaigns: its title, brief, internal
//         reference, total budget and identifier join every sweep and C-1. No member but brand M
//         reaches it at L3B (a creator reads no campaign before L3D, another brand never): the
//         creator's sweep of T1.6 meets none of them; brand M reads them on its own routes, and its
//         preview of what a creator sees (GET …/creator-view) carries the title, never the internal
//         reference nor the total budget (positive control, CA41, CA68).
//   L3D   (commit 03) brand P, its profile PUBLISHED with a contact person, and its campaign PUBLISHED
//         (the snapshot of 0308), its internal reference, total budget and band filled: the creator's
//         read of the open campaigns (0314) serves a creator the title and the brief of it, nothing
//         else. The internal markers and the contact of brand P join every sweep and C-1; the creator's
//         sweep of T1.6 meets the title (feed, record) and the brief (record) alone, never the band.
//   L3E   (commit 09) the brand's creator search (POST /v1/creator-search): five creators PUBLISHED and
//         searchable, the first with distinctive exact figures (47 312 followers, 481 729 posts, 6 204 381
//         comments per post, 72 % of the audience in one country) and every one with a handle, a URL, a
//         name, a city, a refused sector and identifiers; a brand whose profile is published, the switch
//         (D38) open for the file. The markers join every sweep and C-1 (L2DT-5: the city, the posts, the
//         comments and the share are searched BY VALUE); the route is swept by the inventory, with real
//         pages served (a counter-test and a witness: a sweep that serves nothing proves nothing); 400,
//         429, closed and below k are searched too; the whole router is swept WITHOUT a session
//         (L2DT-6); no table of `search` the brand can read holds a marker.
//   L3F   (commit 09) the profile a brand opens, its visuals and its shortlists (07, 08) join the
//         sweeps: one of the five creators of L3E holds two approved visuals (one with a caption
//         revised and not yet approved), a visual deposited through the route and still pending (its
//         own caption, its file name of origin), and a brand holds a shortlist of two of them. The
//         unapproved caption, the revised text, the file name, the three object keys and a slice of
//         the pending bytes join every sweep and C-1 (L3ES-4: the cards of the search, the profile and
//         the shortlist carry the approved visuals alone, by opaque identifier, never a key); T1.5: no
//         URL is emitted and Storage is read for approved objects alone; T1.4 on the errors of both
//         routes' families; L2DT-5 on the profile and the shortlist; T1-W on the new routes.
//   RUF-T6 (RUF 08, RUBS-4) the website domain of brand M (the verification's) and of brand P (L3D)
//         join the markers of T1.1, T1.4, T1.6 and C-1: the website is « Visible only to the INFLUXX
//         team », never served to a creator nor another brand (RU-23); counter-test, each brand reads
//         its own domain on GET /v1/me/brand-profile.
// Deferred: the agent's identified view (the queue routes of L2G 11 serve layer I to an agent, by
// design). T1.3 and the "after" of T1.6 (a revealed introduction): at the door of 0427 since L4D-02,
// in a rolled-back transaction, and at the route since L4D-06, on an introduction committed and
// removed within its case. The rights side of the
// same rule (influx_advertiser reaches no `creator_%` object, non reversible) is T1-R, in
// profiles-creator-identity.test.ts.
// Fixtures are COMMITTED by the migration role or through the routes (random identifiers,
// disposable local stack, like the profile routes' files); the brands leave the queue after the
// file, creator G's visuals and entries too. GoTrue and Brevo are doubles that answer "unavailable",
// Storage a double that keeps what is written: nothing leaves the process.
import {
  accountIdOf,
  inRolledBackTransaction,
  localRoleUrl,
  type LoginRole,
  shareLineAudience,
} from "@influx/test-kit/db";
import { valuesFoundIn } from "@influx/test-kit/logs";
import type { LightMyRequestResponse } from "fastify";
import { createHash, randomBytes, randomInt, randomUUID } from "node:crypto";
import { crc32, deflateSync } from "node:zlib";
import type postgres from "postgres";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import * as z from "zod";
import {
  closeDatabase,
  createApiDatabase,
  type ApiDatabase,
} from "../src/db/index.ts";
import type { ConnectionPool } from "../src/db/pool.ts";
import type { TransactionalSender } from "../src/platform/brevo-transactional.ts";
import type { ObjectStore } from "../src/platform/storage.ts";
import type { SupabaseAuth } from "../src/platform/supabase.ts";
import {
  ensureInForce,
  LOCAL_SEED_DRAFTS,
} from "../scripts/terms-publication.ts";
import {
  buildServer,
  routeInventoryOf,
  type InventoriedRoute,
} from "../src/server.ts";
import {
  captureLogs,
  registeredRoutes,
  testApiConfig,
  WEB_ORIGIN,
  WEB_SECRET,
} from "../tests/helpers.ts";
import {
  actAsInternal,
  actAsMember,
  letterName,
  localSuperuser,
  retireBrandFixtures,
  sharedMigrationRole,
  testDataSet,
} from "./support.ts";
import {
  requestsOf,
  type Method,
  type SweepRequest,
} from "./route-requests.ts";
import { campaignCalendar } from "./campaign-dates-kit.ts";
import { publishAsInflux } from "./campaign-publication-kit.ts";
import {
  openCampaignRouteFixtures,
  type CampaignRouteFixtures,
} from "./campaign-routes-kit.ts";
import {
  closeSearch,
  forgetCampaignSearches,
  forgetSelections,
  HERE,
  keysOf,
  openSearch,
  postSearch,
  RG48_KEYS,
  searchableCreator,
  storedVisual,
  unusedAlias,
  URL_PROFILES,
  URL_SEARCH,
  URL_SELECTION_REQUESTS,
  URL_SHORTLISTS,
  withdrawVisuals,
  withSearchSetting,
  type SearchCreator,
  type StoredVisual,
} from "./creator-search-kit.ts";
import { publishedBrand, type PublishedBrand } from "./open-campaigns-kit.ts";
import {
  openReviewKit,
  type Internal,
  type ReviewKit,
} from "./campaign-review-kit.ts";

const PROFILE = "/v1/me/creator-profile";
const NETWORKS = "/v1/me/creator-profile/networks";
const VERIFICATION = "/v1/me/verification";
const BRAND_VERIFICATION = "/v1/me/brand-verification";
const PORTFOLIO = "/v1/me/creator-profile/portfolio";
const CAMPAIGNS = "/v1/me/campaigns";
const OPEN_CAMPAIGNS = "/v1/open-campaigns";
const HEALTH = "GET /health";
const agentA = accountIdOf("agent", "a");
const PORTFOLIO_BUCKET = "portfolio";

let database: ApiDatabase;
let migration: postgres.Sql;
let termsInForce: string;

type Marker = { name: string; value: string };
type Member = { accountId: string; email: string };

/** Creator A: every identifying field filled through the routes (07 RG16, layers I and N). */
let creator: Member & {
  lineId: string;
  publicRef: string;
  markers: Marker[];
};
/** Brand M: a contact person filled (06 RG35), never served to a creator (D46). */
let brand: Member & { markers: Marker[] };
/**
 * L2E: what the verification wrote of creator A and brand M. Never served to another member; the
 * brand reads its own internal block and live code (positive control), the creator read its code
 * once, at the opening of its request; the finding of the agent is served to no member at all.
 */
let verificationMarkers: { creator: Marker[]; brand: Marker[] };
/**
 * L2F (commit 16): creator L, whose « Audience vérifiée » was withdrawn with a message, who contests
 * the withdrawal with a text, then changes the handle of his verified line (queue 6). The old handle
 * is served to no member any more; the new one, the text and the message are his own and served to
 * him alone (positive control).
 */
let l2f: {
  creator: Member;
  ids: string[];
  markers: Marker[];
  ownMarkers: Marker[];
  disputeId: string;
  reviewId: string;
};
/**
 * L2G (commit 12): creator G, published, whose visuals carry a file name of origin, one pending visual
 * a caption, and whose published bio waits for its revision. `texts` are the three values the base
 * may hold where 0242 and 0243 keep them, and nowhere else (C-2); `ownMarkers` are served to him alone.
 */
let l2g: {
  creator: Member;
  ids: string[];
  markers: Marker[];
  ownMarkers: Marker[];
  texts: Marker[];
  items: { id: string; objectKey: string }[];
  pendingItem: string;
};

/**
 * L3B (commit 08): the campaign brand M writes, its markers (title, brief, internal reference, total
 * budget, identifier), served to brand M alone at L3B.
 */
let l3b: { campaignId: string; markers: Marker[] };

/**
 * L3D (commit 03): brand P, published with a contact person, and its published campaign. `markers`
 * are served to no creator nor another brand (the contact of brand P, the internal values of the
 * campaign); `band` is a code of the closed list a brand's form offers, so it is searched in the
 * creator's sweep alone; `served` are what a creator reads of it (the title, the brief).
 */
let l3d: {
  brand: Member;
  campaignId: string;
  markers: Marker[];
  band: Marker;
  served: Marker[];
};

/**
 * L3E (commit 09): the creators the brand's search serves, and the brands that search. `markers` are
 * what no brand may read of them, every one (`short` ones, under the six characters `valuesFoundIn`
 * accepts, are searched as plain text in the answers of the search alone); `sweepMarkers` are those
 * of the sweeps (a refused sector is a code of a closed list the forms offer: the search alone).
 */
let l3e: {
  fx: CampaignRouteFixtures;
  /** The brand that searches, and the brand whose session the sweeps use. */
  brand: PublishedBrand;
  sweepBrand: PublishedBrand;
  /** Every published brand of the file: its journal lines leave before its campaigns can. */
  brands: PublishedBrand[];
  /** The first creator holds the distinctive figures; the last one has another topic. */
  creators: SearchCreator[];
  served: SearchCreator;
  markers: Marker[];
  sweepMarkers: Marker[];
  /**
   * D110 (0350, 0351): the two secondary lines of the served creator, listed, each with a distinctive exact
   * audience (`shares`, too short for a search by value: looked for on the leaves, AC-1); their handles and keys
   * join `markers`, so that every sweep covers them.
   */
  lines: { tiktok: string; youtube: string; shares: number[] };
};

/**
 * L3F (commit 09): the second creator of L3E, given visuals, and a brand holding a shortlist. His two
 * approved visuals are served by design (identifier, order, validated caption); `markers` are what no
 * brand may read of them: the caption of the pending visual, the caption revised on an approved one,
 * the file name of origin, the object keys and a slice of the pending bytes.
 */
let l3f: {
  creator: SearchCreator;
  brand: PublishedBrand;
  approved: StoredVisual[];
  validated: string[];
  revisedCaption: string;
  pending: {
    id: string;
    objectKey: string;
    caption: string;
    fileName: string;
  };
  markers: Marker[];
};

/** Every marker of both parties, the verification's, L2F's, L2G's, L3B's, L3D's, L3E's and L3F's included. */
function allMarkers(): Marker[] {
  return [
    ...l3f.markers,
    ...creator.markers,
    ...brand.markers,
    ...verificationMarkers.creator,
    ...verificationMarkers.brand,
    ...l2f.markers,
    ...l2g.markers,
    ...l3b.markers,
    ...l3d.markers,
    ...l3e.sweepMarkers,
  ];
}
/** The brand that sweeps (T1.1), and the creator that sweeps (T1.6). */
let sweepingBrand: Member;
let sweepingCreator: Member;

function localConnection(role: LoginRole) {
  return { url: localRoleUrl(role), role, tls: false };
}

function hex(bytes: number): string {
  return randomBytes(bytes).toString("hex");
}

async function newMember(role: "advertiser" | "creator"): Promise<Member> {
  const accountId = randomUUID();
  const email = `t1-${role}-${hex(6)}@example.test`;
  await migration.begin(async (tx) => {
    await tx`
      insert into identity.accounts
        (id, auth_user_id, email, email_verified_at, country_code, preferred_language,
         is_adult_attested, adult_attested_at, declared_status)
      values (${accountId}, ${randomUUID()}, ${email}, now(), 'FR', 'fr', true, now(),
              ${role === "advertiser" ? "business" : "individual"}::identity.declared_status)`;
    await tx`
      insert into identity.account_roles (account_id, role)
      values (${accountId}, ${role}::identity.account_role)`;
    if (role === "advertiser") {
      await tx`
        insert into profiles.advertiser_profiles (account_id, legal_name)
        values (${accountId}, ${`Maison ${letterName(hex(4))}`})`;
    } else {
      // as identity.provision_account() does at sign-up (0216): the storefront, then its identity row
      await tx`
        insert into profiles.creator_public_profiles (account_id, alias, residence_country_code)
        values (${accountId}, profiles.new_creator_alias(), 'FR')`;
    }
    await tx`
      insert into identity.consent_events (account_id, purpose, granted, source, occurred_at)
      select ${accountId}, p, true, 'signup_form', now() - interval '1 day'
        from unnest(array['marketing_email', 'commercial_prospection']::identity.consent_purpose[]) p`;
    await tx`
      insert into identity.terms_acceptances (account_id, terms_version_id, nature, channel, locale)
      values (${accountId}, ${termsInForce}, 'acceptance', 'signup', 'fr')`;
  });
  return { accountId, email };
}

/** A fresh member session: a route of the sweep may end the one it was given (logout). */
async function newSession(accountId: string): Promise<string> {
  const token = randomBytes(32);
  await migration`
    insert into identity.sessions (token_hash, account_id, surface, mfa_method, user_agent_summary)
    values (${createHash("sha256").update(token).digest()}, ${accountId}, 'member', null,
            'firefox.windows')`;
  return token.toString("base64url");
}

// ---------------------------------------------------------------------------------------------
// Doubles: nothing leaves the process
// ---------------------------------------------------------------------------------------------

const GOTRUE_UNAVAILABLE = {
  ok: false,
  reason: "unavailable",
  errorCode: null,
  status: null,
} as const;

/** Every GoTrue call answers "unavailable" (no user is created, no code is generated). */
const supabaseAuth = new Proxy(
  {},
  {
    get: (_target, key) =>
      key === "then" ? undefined : async () => GOTRUE_UNAVAILABLE,
  },
) as SupabaseAuth;

const sender: TransactionalSender = {
  send: async () => ({ status: "unavailable" }),
};

/** What the routes wrote to Storage, `bucket/key` → bytes, read back as written (T1.5, T9.9). */
const objects = new Map<string, Buffer>();
/** Every read of the store, `bucket/key`, in order (L3F: Storage is read for approved visuals alone). */
const storeReads: string[] = [];

const store: ObjectStore = {
  write: async (bucket, key, bytes) => {
    objects.set(`${bucket}/${key}`, Buffer.from(bytes));
    return { ok: true, value: null };
  },
  read: async (bucket, key) => {
    storeReads.push(`${bucket}/${key}`);
    return { ok: true, value: objects.get(`${bucket}/${key}`) ?? null };
  },
  remove: async (bucket, key) => {
    objects.delete(`${bucket}/${key}`);
    return { ok: true, value: null };
  },
};

/** Every log stream of the file, searched at the end (C-1, D60). */
const logStreams: (() => string)[] = [];

function app(over: ApiDatabase = database, storage: ObjectStore = store) {
  const logs = captureLogs();
  logStreams.push(() => logs.text());
  return buildServer(testApiConfig(), {
    logDestination: logs.destination,
    database: over,
    identity: { supabaseAuth, sender },
    storage,
  });
}

type Server = ReturnType<typeof app>;
async function call(
  server: Server,
  method: Method,
  url: string,
  session: string | null,
  body?: unknown,
): Promise<LightMyRequestResponse> {
  return server.inject({
    method,
    url,
    headers: {
      "x-influx-internal": WEB_SECRET,
      "x-request-id": randomUUID(),
      origin: WEB_ORIGIN,
      "sec-fetch-site": "same-origin",
      ...(body === undefined ? {} : { "content-type": "application/json" }),
      ...(session === null
        ? {}
        : { cookie: `__Host-influx-session=${session}` }),
    },
    ...(body === undefined ? {} : { payload: JSON.stringify(body) }),
  });
}

/** A call through the routes that must succeed: the fixtures are written by the doors themselves. */
async function through(
  server: Server,
  member: Member,
  method: Method,
  url: string,
  body?: unknown,
): Promise<unknown> {
  const response = await call(
    server,
    method,
    url,
    await newSession(member.accountId),
    body,
  );
  expect(response.statusCode, `${method} ${url}: ${response.body}`).toBe(200);
  return response.json();
}

function routeName(route: InventoriedRoute): string {
  return `${route.method} ${route.url}`;
}

/** The inventory of a server, /health left out (it belongs to no surface, and serves no data). */
async function sweptRoutes(server: Server): Promise<InventoriedRoute[]> {
  await server.ready();
  return routeInventoryOf(server).filter(
    (route) => routeName(route) !== HEALTH,
  );
}

type SweepResult = {
  /** `METHOD /path (status): marker` for every marker found; empty when nothing leaked. */
  findings: string[];
  /** Status codes seen, per route model. */
  statuses: Map<string, number[]>;
  calls: number;
};

/**
 * Calls every route of the inventory as `caller` (a fresh session per call, null for none), and
 * searches the serialised body and headers of every answer for each marker, in every form a value
 * may take on the way (raw, JSON-escaped, percent-encoded, base64).
 */
async function sweep(
  server: Server,
  caller: Member | null,
  ids: readonly string[],
  markers: readonly Marker[],
  /** Requests made first, filed under their own route (L3E: pages the synthesised bodies never serve). */
  extra: readonly SweepRequest[] = [],
): Promise<SweepResult> {
  const findings: string[] = [];
  const statuses = new Map<string, number[]>();
  let calls = 0;
  const visit = async (name: string, request: SweepRequest) => {
    const session = caller === null ? null : await newSession(caller.accountId);
    const response = await call(
      server,
      request.method,
      request.url,
      session,
      request.body,
    );
    calls += 1;
    statuses.get(name)?.push(response.statusCode);
    const raw = `${response.body}\n${JSON.stringify(response.headers)}`;
    for (const marker of markers) {
      if (valuesFoundIn(raw, [marker.value]).length > 0) {
        findings.push(`${name} (${response.statusCode}): ${marker.name}`);
      }
    }
  };
  for (const request of extra) {
    const name = `${request.method} ${request.url}`;
    statuses.set(name, statuses.get(name) ?? []);
    await visit(name, request);
  }
  for (const route of await sweptRoutes(server)) {
    const name = routeName(route);
    statuses.set(name, statuses.get(name) ?? []);
    for (const request of requestsOf(route, ids)) {
      await visit(name, request);
    }
  }
  return { findings, statuses, calls };
}

function statusesOf(result: SweepResult): number[] {
  return [...result.statuses.values()].flat();
}

// ---------------------------------------------------------------------------------------------
// Fixtures
// ---------------------------------------------------------------------------------------------

beforeAll(async () => {
  migration = sharedMigrationRole();
  await testDataSet();
  for (const draft of LOCAL_SEED_DRAFTS) {
    await ensureInForce(migration, draft);
  }
  const [fr] = await migration<{ id: string }[]>`
    select id::text from identity.terms_versions
     where document_kind = 'terms_of_service' and locale = 'fr'
       and effective_to is null and effective_from <= now() and content is not null`;
  if (fr === undefined) {
    throw new Error(
      "no terms of service in force in French, WITH its text (run db:publish-terms, 21 EC-62 (B))",
    );
  }
  termsInForce = fr.id;
  database = createApiDatabase(
    {
      app: localConnection("influx_app"),
      auth: localConnection("influx_auth_login"),
      ops: localConnection("influx_ops_login"),
    },
    { info: () => undefined, warn: () => undefined, error: () => undefined },
  );
  const server = app();

  // Creator A, through the routes: identity (N), one main network line (I), figures confirmed.
  const a = await newMember("creator");
  const tag = hex(5);
  const handle = `pseudo_t1_${tag}`;
  const pseudonym = `PseudoT1-${letterName(hex(3))}`;
  const profileUrl = `https://www.instagram.com/${handle}`;
  const legalFirstName = `Marie-${letterName(hex(3))}`;
  const legalLastName = `Dupont-${letterName(hex(4))}`;
  const contactEmail = `t1-contact-${hex(5)}@example.test`;
  const contactPhone = `+3361${String(randomInt(1_000_000, 9_999_999))}`;
  const followers = randomInt(41_000_000, 49_999_999);
  await through(server, a, "PATCH", PROFILE, {
    headline: "Cuisine végétale du quotidien pour les familles",
    identity: {
      legalFirstName,
      legalLastName,
      contactEmail,
      contactPhone,
      city: "Lyon",
      addressCountry: "FR",
    },
  });
  const created = (await through(server, a, "POST", NETWORKS, {
    networkCode: "instagram",
    handle,
    pseudonym,
    profileUrl,
    isPrimary: true,
    followersCount: followers,
  })) as { lineId: string | null };
  const lineId = created.lineId ?? "";
  expect(lineId).not.toBe("");
  await through(server, a, "POST", `${NETWORKS}/${lineId}/figures`, {
    followersCount: followers,
    postsLast30Days: 12,
    avgCommentsPerPost: 31,
  });
  const [storefront] = await migration<{ public_ref: string }[]>`
    select public_ref::text from profiles.creator_public_profiles
     where account_id = ${a.accountId}`;
  creator = {
    ...a,
    lineId,
    publicRef: storefront?.public_ref ?? "",
    // the seven markers of 18 T1 (the file of origin waits for the portfolio, L2G), then four more
    markers: [
      { name: "pseudo (handle)", value: handle },
      { name: "network URL", value: profileUrl },
      { name: "legal last name", value: legalLastName },
      { name: "contact e-mail", value: contactEmail },
      { name: "phone", value: contactPhone },
      { name: "account identifier", value: a.accountId },
      { name: "exact follower count", value: String(followers) },
      { name: "pseudonym", value: pseudonym },
      { name: "legal first name", value: legalFirstName },
      { name: "sign-in e-mail", value: a.email },
      { name: "network line identifier", value: lineId },
    ],
  };

  // Brand M, with a contact person (06 RG35).
  const m = await newMember("advertiser");
  const brandEmail = `t1-brand-contact-${hex(5)}@example.test`;
  const brandPhone = `+3362${String(randomInt(1_000_000, 9_999_999))}`;
  const brandPage = `https://www.example.test/contact-${hex(5)}`;
  await through(server, m, "PATCH", "/v1/me/brand-profile", {
    contactRole: "marketing",
    contact: {
      firstName: "Camille",
      email: brandEmail,
      phone: brandPhone,
      url: brandPage,
    },
  });
  brand = {
    ...m,
    markers: [
      { name: "brand contact e-mail", value: brandEmail },
      { name: "brand contact phone", value: brandPhone },
      { name: "brand contact page", value: brandPage },
      { name: "brand sign-in e-mail", value: m.email },
      { name: "brand account identifier", value: m.accountId },
    ],
  };

  verificationMarkers = await verificationFixtures(server, tag);
  l2f = await l2fFixtures(server);
  l2g = await l2gFixtures(server);
  l3b = await l3bFixtures(server);
  l3d = await l3dFixtures(server);
  l3e = await l3eFixtures(server);
  l3f = await l3fFixtures(server);

  sweepingBrand = await newMember("advertiser");
  sweepingCreator = await newMember("creator");
});

/**
 * L3E (commit 09): five creators published and searchable (the switch opened for the file, closed in
 * afterAll), the first with distinctive exact figures, the last with another topic so that a filter on
 * the topic of the others stays under k (5); and two brands whose profile is published.
 */
async function l3eFixtures(server: Server): Promise<typeof l3e> {
  const fx = await openCampaignRouteFixtures();
  await openSearch(fx);
  const searching = await publishedBrand(fx, server);
  const sweeping = await publishedBrand(fx, server);
  const served = await searchableCreator(fx, {
    posts: 48_172_953,
    comments: 6_204_381,
    share: 72,
    shareBand: "50_80",
  });
  const creators = [served];
  for (let index = 0; index < 3; index += 1) {
    creators.push(await searchableCreator(fx));
  }
  creators.push(await searchableCreator(fx, { topic: "travel" }));
  const lines = await secondaryLinesOf(fx, served);
  const markers = creators.flatMap((member, index) =>
    member.markers.map((marker) => ({
      name: `creator ${index} ${marker.name}`,
      value: marker.value,
    })),
  );
  markers.push(...lines.markers);
  return {
    fx,
    brand: searching,
    sweepBrand: sweeping,
    brands: [searching, sweeping],
    creators,
    served,
    lines: {
      tiktok: lines.tiktok,
      youtube: lines.youtube,
      shares: D110_SHARES,
    },
    markers,
    sweepMarkers: markers.filter(
      (marker) =>
        marker.value.length >= 6 && !marker.name.endsWith("refused sector"),
    ),
  };
}

/**
 * D110 (matching-audience-carousel.md §3): the exact audience of the served creator's two secondary lines,
 * distinctive on each line; under 10 % (the 9 % of an age band) never served. None of them is 72, the share of
 * the main line, nor a number of 1 to 3 (the order of a visual).
 */
const D110_AUDIENCE = {
  tiktok: {
    countries: [
      ["KY", 67],
      ["BM", 19],
    ],
    ages: [
      ["18_24", 44],
      ["25_34", 38],
      ["35_44", 9],
    ],
    genders: [
      ["female", 58],
      ["male", 39],
    ],
  },
  youtube: {
    countries: [["MQ", 86]],
    ages: [["45_plus", 53]],
    genders: [
      ["male", 63],
      ["female", 31],
    ],
  },
} as const;

const D110_SHARES = Object.values(D110_AUDIENCE).flatMap((audience) =>
  [...audience.countries, ...audience.ages, ...audience.genders].map(
    ([, share]) => share,
  ),
);

/** What a brand is served of the two lines (07 RG58): bands only, 9 % absent. */
const D110_SERVED = {
  tiktok: {
    mainCountry: "KY",
    mainShareBand: "50_80",
    genderBand: "mixed",
    bands: [
      { dimension: "age", code: "18_24", shareBand: "25_50" },
      { dimension: "age", code: "25_34", shareBand: "25_50" },
      { dimension: "country", code: "BM", shareBand: "10_25" },
    ],
  },
  youtube: {
    mainCountry: "MQ",
    mainShareBand: "ge_80",
    genderBand: "male_majority",
    bands: [{ dimension: "age", code: "45_plus", shareBand: "gt_50" }],
  },
} as const;

/**
 * D110: two listed secondary lines of `served` (TikTok, then YouTube), their figures in bands and their exact
 * audience typed (committed by the migration role, as searchableCreator does); their handles and keys as markers.
 */
async function secondaryLinesOf(
  fx: CampaignRouteFixtures,
  served: SearchCreator,
): Promise<{ tiktok: string; youtube: string; markers: Marker[] }> {
  const ids: Record<string, string> = {};
  const markers: Marker[] = [];
  for (const network of ["tiktok", "youtube"] as const) {
    const handle = `d110_${network}_${hex(5)}`;
    const [line] = await fx.migration<{ id: string }[]>`
      insert into profiles.creator_social_accounts
        (account_id, network_code, is_primary, handle, profile_url, followers_count,
         posts_last_30_days, avg_comments_per_post, figures_measured_at)
      values (${served.accountId}, ${network}, false, ${handle},
              ${`https://${network}.com/@${handle}`}, 9100, 8, 14, now())
      returning id::text`;
    if (line === undefined) {
      throw new Error("no secondary line");
    }
    await fx.migration`
      update profiles.creator_public_networks set listed_at = now()
       where social_account_id = ${line.id}`;
    const audience = D110_AUDIENCE[network];
    for (const [slot, [country, share]] of audience.countries.entries()) {
      await fx.migration`
        insert into profiles.creator_audience_countries
          (social_account_id, account_id, slot, country_code, share_percent)
        values (${line.id}, ${served.accountId}, ${slot}, ${country}, ${share})`;
    }
    for (const [age, share] of audience.ages) {
      await fx.migration`
        insert into profiles.creator_audience_ages
          (social_account_id, account_id, age_band_code, share_percent)
        values (${line.id}, ${served.accountId}, ${age}, ${share})`;
    }
    for (const [gender, share] of audience.genders) {
      await fx.migration`
        insert into profiles.creator_audience_genders
          (social_account_id, account_id, gender_code, share_percent)
        values (${line.id}, ${served.accountId}, ${gender}, ${share})`;
    }
    // SAD (0457): the typed audience shared with the brands (D116 shape, preparation only)
    await shareLineAudience(fx.migration, line.id);
    fx.watch(handle);
    ids[network] = line.id;
    markers.push(
      { name: `creator 0 ${network} handle`, value: handle },
      { name: `creator 0 ${network} line identifier`, value: line.id },
    );
  }
  return {
    tiktok: ids["tiktok"] ?? "",
    youtube: ids["youtube"] ?? "",
    markers,
  };
}

/**
 * L3F (commit 09): the second creator of L3E gets two approved visuals (places 1 and 2, a validated
 * caption each, written as the agent's decision would leave them), a revision of the caption of the
 * second one through the creator's own route (a published profile: it waits for review, CA48), and a
 * visual deposited through the route (pending, its own caption); a published brand is made for the
 * shortlists. The pending visual and the revision enter queues 2 and 3, withdrawn in afterAll.
 */
async function l3fFixtures(server: Server): Promise<typeof l3f> {
  const creator = l3e.creators[1];
  if (creator === undefined) {
    throw new Error("no second creator");
  }
  const validated = [
    `Validated caption ${letterName(hex(6))} ${letterName(hex(6))}`,
    `Validated caption ${letterName(hex(6))} ${letterName(hex(6))}`,
  ];
  const revisedCaption = `Revised caption ${letterName(hex(6))} ${letterName(hex(6))}`;
  const pendingCaption = `Pending caption ${letterName(hex(6))} ${letterName(hex(6))}`;
  const fileName = `story-l3f-${letterName(hex(6))}.png`;
  const approved = [
    await storedVisual(l3e.fx, store, creator, "approved", 1, validated[0]),
    await storedVisual(l3e.fx, store, creator, "approved", 2, validated[1]),
  ];
  const revision = (await through(
    server,
    creator,
    "PATCH",
    `${PORTFOLIO}/${approved[1]?.id}`,
    { caption: revisedCaption, brandDeclared: true },
  )) as { revisionStatus: string };
  expect(revision.revisionStatus).toBe("pending_review");
  const pendingId = await depositVisual(server, creator, fileName);
  await through(server, creator, "PATCH", `${PORTFOLIO}/${pendingId}`, {
    caption: pendingCaption,
    brandDeclared: true,
  });
  const [pendingRow] = await migration<{ object_key: string; state: string }[]>`
    select object_key, state::text from profiles.portfolio_items where id = ${pendingId}`;
  expect(pendingRow?.state).toBe("pending");
  const objectKey = pendingRow?.object_key ?? "";
  const pendingBytes = objects.get(`${PORTFOLIO_BUCKET}/${objectKey}`);
  if (pendingBytes === undefined) {
    throw new Error("the deposit wrote no object");
  }
  const markers: Marker[] = [
    { name: "L3F pending visual caption", value: pendingCaption },
    { name: "L3F revised caption", value: revisedCaption },
    { name: "L3F file name of origin", value: fileName },
    { name: "L3F pending object key", value: objectKey },
    ...approved.map((visual, index) => ({
      name: `L3F approved object key ${index + 1}`,
      value: visual.objectKey,
    })),
    {
      name: "L3F pending visual bytes (base64)",
      value: pendingBytes.subarray(300, 360).toString("base64"),
    },
  ];
  const brand = await publishedBrand(l3e.fx, server);
  l3e.brands.push(brand);
  return {
    creator,
    brand,
    approved,
    validated,
    revisedCaption,
    pending: { id: pendingId, objectKey, caption: pendingCaption, fileName },
    markers,
  };
}

/** L3B (commit 08): brand M's campaign, written through its own route, a draft (RG108). */
async function l3bFixtures(
  server: Server,
): Promise<{ campaignId: string; markers: Marker[] }> {
  const title = `Campagne T1 ${letterName(hex(5))}`;
  const brief = `Brief T1 ${letterName(hex(6))} ${"b".repeat(300)}`;
  const reference = `T1-REF-${hex(4)}`;
  const totalBudget = randomInt(900_000_000, 999_999_999);
  const created = (await through(server, brand, "POST", CAMPAIGNS, {
    title,
    brief,
    internalReference: reference,
    currency: "EUR",
    totalBudgetMinor: totalBudget,
  })) as { id: string };
  return {
    campaignId: created.id,
    markers: [
      { name: "L3B campaign title", value: title },
      { name: "L3B campaign brief", value: brief.slice(0, 24) },
      { name: "L3B internal reference", value: reference },
      { name: "L3B total budget", value: String(totalBudget) },
      { name: "L3B campaign identifier", value: created.id },
    ],
  };
}

/**
 * L3D (commit 03): brand P, its profile published by INFLUXX with a contact person, and its campaign
 * complete, then published as INFLUXX would (the snapshot of 0308): what the open campaigns serve.
 */
async function l3dFixtures(server: Server): Promise<typeof l3d> {
  const p = await newMember("advertiser");
  const firstName = `Ondine${letterName(hex(3))}`;
  const contactEmail = `t1-l3d-contact-${hex(5)}@example.test`;
  const contactPhone = `+3363${String(randomInt(1_000_000, 9_999_999))}`;
  const contactPage = `https://www.example.test/l3d-contact-${hex(5)}`;
  const websiteDomain = `t1-l3d-${hex(5)}.example.test`;
  await through(server, p, "PATCH", "/v1/me/brand-profile", {
    primarySector: "sports_leisure",
    companySize: "11_50",
    contactRole: "partnerships_influence",
    contact: {
      firstName,
      email: contactEmail,
      phone: contactPhone,
      url: contactPage,
    },
  });
  await migration`
    update profiles.advertiser_profiles set status = 'published', website_domain = ${websiteDomain}
     where account_id = ${p.accountId}`;
  const calendar = campaignCalendar();
  const title = `Campagne ouverte T1 ${letterName(hex(5))}`;
  const brief = `Brief ouvert T1 ${letterName(hex(6))} ${"b".repeat(300)}`;
  const reference = `T1-L3D-REF-${hex(4)}`;
  const totalBudget = randomInt(800_000_000, 899_999_999);
  const band = "10000_25000";
  const created = (await through(server, p, "POST", CAMPAIGNS, {
    title,
    campaignType: "product_placement",
    publicSummary: `Résumé T1 ${"s".repeat(120)}`,
    brief,
    internalReference: reference,
    productDescription: "Un réchaud qui bout un litre en trois minutes",
    productSector: "sports_leisure",
    productIsSent: false,
    deliverables: [
      { networkCode: "instagram", formatCode: "instagram_reel", quantity: 1 },
    ],
    usageRights: "organic_repost",
    usageRightsDuration: "3m",
    usageRightsTerritoryScope: "worldwide",
    exclusivity: "none",
    contentReviewDelay: "5bd",
    audienceCountries: ["FR"],
    currency: "EUR",
    remunerationKind: "cash",
    budgetBand: band,
    creatorsWanted: 2,
    totalBudgetMinor: totalBudget,
    ...calendar,
  })) as { id: string };
  await publishAsInflux(migration, created.id);
  return {
    brand: p,
    campaignId: created.id,
    markers: [
      { name: "L3D internal reference", value: reference },
      { name: "L3D total budget", value: String(totalBudget) },
      { name: "L3D brand contact first name", value: firstName },
      { name: "L3D brand contact e-mail", value: contactEmail },
      { name: "L3D brand contact phone", value: contactPhone },
      { name: "L3D brand contact page", value: contactPage },
      { name: "L3D brand website domain", value: websiteDomain },
      { name: "L3D brand sign-in e-mail", value: p.email },
      { name: "L3D brand account identifier", value: p.accountId },
    ],
    band: { name: "L3D budget band", value: band },
    served: [
      { name: "L3D campaign title", value: title },
      { name: "L3D campaign brief", value: brief.slice(0, 24) },
    ],
  };
}

type OwnRequest = {
  request: { id: string; code: { code: string } | null };
};

/** The UTC date `days` days from today, as the agent types it. */
function utcDay(days: number): string {
  return new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10);
}

/**
 * Agent A claims `request` and decides it through the functions of 0224, in a COMMITTED transaction
 * of the local superuser taking the agent's role the way apps/api does (aal2).
 */
async function agentDecides(
  request: string,
  decision: string,
  parameters: (token: string) => (string | number | null)[],
): Promise<void> {
  await localSuperuser().begin((tx) =>
    actAsInternal(
      tx,
      "influx_agent",
      { accountId: agentA, role: "agent", aal: "aal2" },
      async () => {
        const [opened] = await tx<{ review_token: string | null }[]>`
          select review_token from verification.open_request(${request}::uuid)`;
        const token = opened?.review_token ?? null;
        if (token === null) {
          throw new Error(`request ${request} not claimed`);
        }
        await tx.unsafe(
          decision,
          parameters(token) as postgres.ParameterOrJSON<never>[],
        );
      },
    ),
  );
}

/**
 * L2E: creator A gets « Compte vérifié » then « Audience vérifiée » on its line (the agent typing a
 * handle and figures of his own), brand M fills its internal block and opens its request (a live
 * domain code). Returns the markers, each checked to be held by the base or served to its owner.
 */
async function verificationFixtures(
  server: Server,
  tag: string,
): Promise<{ creator: Marker[]; brand: Marker[] }> {
  // L2ES-2 (0228): the agent reads the handle the line declares (`pseudo_t1_${tag}`); he types it
  // with its `@`, the raw form of his finding, which no member is ever served
  const observedHandle = `@pseudo_t1_${tag}`;
  const observedFollowers = randomInt(51_000_000, 59_999_999);
  const observedComments = randomInt(1_000_000, 9_999_999);

  const account = (await through(
    server,
    creator,
    "POST",
    `${VERIFICATION}/requests`,
    {
      networkCode: "instagram",
      level: "account_verified",
    },
  )) as OwnRequest;
  const creatorCode = account.request.code?.code ?? "";
  expect(creatorCode).toMatch(/^INFLUX-[2-9A-HJKMNP-Z]{8}$/);
  await through(
    server,
    creator,
    "POST",
    `${VERIFICATION}/requests/${account.request.id}/submit`,
  );
  await agentDecides(
    account.request.id,
    "select * from verification.grant_account_verified($1::uuid, $2::text, $3::text, $4::text, null, null)",
    (token) => [account.request.id, token, creatorCode, observedHandle],
  );

  const audience = (await through(
    server,
    creator,
    "POST",
    `${VERIFICATION}/requests`,
    {
      networkCode: "instagram",
      level: "audience_verified",
    },
  )) as OwnRequest;
  // the piece as a row (its bytes are T9.6's): the deposit doors are tested by verification-evidence*
  await localSuperuser()`
    insert into verification.evidence_files
      (request_id, account_id, state, received_bytes, byte_size, width, height, checksum,
       activated_at, retention_due_at)
    values (${audience.request.id}, ${creator.accountId}, 'active', 500000, 400000, 1290, 2796,
            sha256(${randomUUID()}::bytea), now(), now() + interval '45 days')`;
  await through(
    server,
    creator,
    "POST",
    `${VERIFICATION}/requests/${audience.request.id}/submit`,
  );
  await agentDecides(
    audience.request.id,
    `select * from verification.grant_audience_verified($1::uuid, $2::text, $3::bigint, $4::integer,
       $5::bigint, $6::integer, $7::date, $8::date, $9::text, null)`,
    (token) => [
      audience.request.id,
      token,
      observedFollowers,
      23,
      observedComments,
      412,
      utcDay(-12),
      utcDay(-2),
      observedHandle,
    ],
  );
  const [held] = await localSuperuser()<
    { followers: number; comments: number; handle: string }[]
  >`
    select b.observed_followers::int as followers, b.observed_avg_comments::int as comments,
           b.observed_handle_at_decision as handle
      from verification.badges b
     where b.request_id = ${audience.request.id} and b.state = 'active'`;
  expect(held).toEqual({
    followers: observedFollowers,
    comments: observedComments,
    handle: observedHandle,
  });

  const legalName = `Societe ${letterName(hex(5))} Holding`;
  const registrationNumber = `RCS ${String(randomInt(100_000_000, 999_999_999))}`;
  const websiteDomain = `t1-${hex(5)}.example.test`;
  await migration`
    update profiles.advertiser_profiles set website_domain = ${websiteDomain}
     where account_id = ${brand.accountId}`;
  await through(
    server,
    brand,
    "PUT",
    `${BRAND_VERIFICATION}/internal-details`,
    {
      legalName,
      registrationCountryCode: "FR",
      registrationNumber,
    },
  );
  const opened = (await through(
    server,
    brand,
    "POST",
    `${BRAND_VERIFICATION}/request`,
  )) as OwnRequest;
  const domainCode = opened.request.code?.code ?? "";
  expect(domainCode).toMatch(/^INFLUX-[2-9A-HJKMNP-Z]{8}$/);
  const brandMarkers: Marker[] = [
    { name: "brand registered name", value: legalName },
    { name: "brand registration number", value: registrationNumber },
    { name: "brand domain code", value: domainCode },
  ];
  // positive control: the brand reads its own block and live code
  const own = await call(
    server,
    "GET",
    BRAND_VERIFICATION,
    await newSession(brand.accountId),
  );
  expect(own.statusCode).toBe(200);
  expect(markersIn(own.body, brandMarkers)).toEqual(
    brandMarkers.map((marker) => marker.name),
  );

  return {
    creator: [
      { name: "observed handle", value: observedHandle },
      { name: "observed follower count", value: String(observedFollowers) },
      { name: "observed average comments", value: String(observedComments) },
      { name: "creator ownership code", value: creatorCode },
    ],
    // RUF-T6: the website, internal (RU-23), joins the sweeps; its counter-test is the brand's own read
    brand: [
      ...brandMarkers,
      { name: "brand website domain", value: websiteDomain },
    ],
  };
}

/** A fresh backoffice session of `account`, TOTP proven now (the 0012 trigger), for R. */
async function backofficeSession(
  tx: postgres.TransactionSql,
  account: string,
): Promise<string> {
  const [row] = await tx<{ id: string }[]>`
    insert into identity.sessions (token_hash, account_id, surface, mfa_method, user_agent_summary)
    values (sha256(gen_random_uuid()::text::bytea), ${account}, 'backoffice', 'totp',
            'firefox.linux')
    returning id::text`;
  if (row === undefined) {
    throw new Error("no backoffice session");
  }
  return row.id;
}

/**
 * L2F: creator L gets « Compte vérifié » then « Audience vérifiée » (as creator A), agent A asks the
 * withdrawal of the audience badge for `terms_breach` with a message, admin A confirms and withdraws
 * (0231, a COMMITTED transaction as apps/api calls them); L contests it through his route with a
 * text (0232), then changes the handle of his line through his route, which opens queue 6 (0233).
 */
async function l2fFixtures(server: Server): Promise<typeof l2f> {
  const l = await newMember("creator");
  const tag = hex(5);
  const oldHandle = `ancien_t1_${tag}`;
  const newHandle = `nouveau_t1_${hex(5)}`;
  const message = `Publications contraires aux conditions ${letterName(hex(6))} ${letterName(hex(6))}`;
  const text = `Le constat a mal lu mes publications ${letterName(hex(6))} ${letterName(hex(6))}`;
  // no URL on the line: the old handle lives in the handle alone
  const created = (await through(server, l, "POST", NETWORKS, {
    networkCode: "instagram",
    handle: oldHandle,
    isPrimary: true,
    followersCount: randomInt(41_000_000, 49_999_999),
  })) as { lineId: string | null };
  const lineId = created.lineId ?? "";
  expect(lineId).not.toBe("");
  await through(server, l, "POST", `${NETWORKS}/${lineId}/figures`, {
    followersCount: randomInt(41_000_000, 49_999_999),
    postsLast30Days: 12,
    avgCommentsPerPost: 31,
  });

  const account = (await through(
    server,
    l,
    "POST",
    `${VERIFICATION}/requests`,
    {
      networkCode: "instagram",
      level: "account_verified",
    },
  )) as OwnRequest;
  const code = account.request.code?.code ?? "";
  await through(
    server,
    l,
    "POST",
    `${VERIFICATION}/requests/${account.request.id}/submit`,
  );
  await agentDecides(
    account.request.id,
    "select * from verification.grant_account_verified($1::uuid, $2::text, $3::text, $4::text, null, null)",
    (token) => [account.request.id, token, code, oldHandle],
  );
  const audience = (await through(
    server,
    l,
    "POST",
    `${VERIFICATION}/requests`,
    {
      networkCode: "instagram",
      level: "audience_verified",
    },
  )) as OwnRequest;
  await localSuperuser()`
    insert into verification.evidence_files
      (request_id, account_id, state, received_bytes, byte_size, width, height, checksum,
       activated_at, retention_due_at)
    values (${audience.request.id}, ${l.accountId}, 'active', 500000, 400000, 1290, 2796,
            sha256(${randomUUID()}::bytea), now(), now() + interval '45 days')`;
  await through(
    server,
    l,
    "POST",
    `${VERIFICATION}/requests/${audience.request.id}/submit`,
  );
  await agentDecides(
    audience.request.id,
    `select * from verification.grant_audience_verified($1::uuid, $2::text, $3::bigint, $4::integer,
       $5::bigint, $6::integer, $7::date, $8::date, $9::text, null)`,
    (token) => [
      audience.request.id,
      token,
      randomInt(51_000_000, 59_999_999),
      23,
      randomInt(1_000_000, 9_999_999),
      412,
      utcDay(-12),
      utcDay(-2),
      oldHandle,
    ],
  );
  const [badge] = await localSuperuser()<{ id: string }[]>`
    select id::text from verification.badges
     where request_id = ${audience.request.id} and state = 'active'`;
  const badgeId = badge?.id ?? "";
  expect(badgeId).not.toBe("");

  // the withdrawal under 2V: the agent asks, a distinct admin confirms and withdraws (peer)
  const adminA = accountIdOf("admin", "a");
  await localSuperuser().begin(async (tx) => {
    const [requested] = await actAsInternal(
      tx,
      "influx_agent",
      { accountId: agentA, role: "agent", aal: "aal2" },
      () => tx<{ id: string }[]>`
        select verification.request_badge_revocation(${badgeId}::uuid, 'terms_breach',
                                                     ${message})::text as id`,
    );
    const request = requested?.id ?? "";
    const session = await backofficeSession(tx, adminA);
    await actAsInternal(
      tx,
      "influx_admin",
      { accountId: adminA, role: "admin", aal: "aal2", sessionId: session },
      async () => {
        await tx`select backoffice.confirm_dual_control(${session}::uuid, ${request}::uuid, null)`;
        await tx`
          select verification.revoke_badge(${session}::uuid, ${request}::uuid, ${badgeId}::uuid,
                                           'terms_breach')`;
      },
    );
  });

  // positive control: the message is served to creator L, with the decision he may contest
  const contestable = await call(
    server,
    "GET",
    `${VERIFICATION}/disputes`,
    await newSession(l.accountId),
  );
  expect(contestable.statusCode).toBe(200);
  expect(valuesFoundIn(contestable.body, [message])).not.toEqual([]);

  // the contest of the withdrawal, then the change of handle, through his routes
  const submitted = (await through(
    server,
    l,
    "POST",
    `${VERIFICATION}/disputes`,
    {
      badgeId,
      reasonCode: "other",
      text,
    },
  )) as { dispute: { id: string } };
  await through(server, l, "PATCH", `${NETWORKS}/${lineId}`, {
    handle: newHandle,
  });
  const [review] = await localSuperuser()<
    { id: string; previous: string | null; next: string | null }[]
  >`
    select id::text, previous_handle as previous, new_handle as next
      from verification.identifier_change_reviews
     where social_account_id = ${lineId} and state = 'open'`;
  // the base holds both handles, internally (08 RG78, CA54)
  expect(review).toMatchObject({ previous: oldHandle, next: newHandle });
  const [held] = await localSuperuser()<
    { message: string | null; text: string | null }[]
  >`
    select q.member_message as message, d.text
      from verification.badge_revocation_requests q
      join verification.disputes d on d.badge_id = q.badge_id
     where q.badge_id = ${badgeId}`;
  expect(held).toEqual({ message, text });

  // what creator L still reads of his own: the new handle and his contest (the message came with the
  // contestable decision, above, and leaves the read once contested)
  const ownMarkers: Marker[] = [
    { name: "L2F new handle", value: newHandle },
    { name: "L2F contest text", value: text },
  ];
  return {
    creator: l,
    ids: [lineId, badgeId, submitted.dispute.id, review?.id ?? "", l.accountId],
    markers: [
      { name: "L2F old handle", value: oldHandle },
      { name: "L2F withdrawal message", value: message },
      ...ownMarkers,
    ],
    ownMarkers,
    disputeId: submitted.dispute.id,
    reviewId: review?.id ?? "",
  };
}

/**
 * A PNG written byte for byte, of incompressible noise (distinct bytes at every call), carrying
 * `fileName` in a text chunk, as a picture saved by a phone carries its title.
 */
function noisePngNamed(
  width: number,
  height: number,
  fileName: string,
): Buffer {
  const stride = 1 + width * 3;
  const raw = randomBytes(stride * height);
  for (let y = 0; y < height; y += 1) {
    raw[y * stride] = 0; // filter: none
  }
  const chunk = (type: string, data: Buffer): Buffer => {
    const length = Buffer.alloc(4);
    length.writeUInt32BE(data.length);
    const typed = Buffer.concat([Buffer.from(type, "latin1"), data]);
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(crc32(typed));
    return Buffer.concat([length, typed, crc]);
  };
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header.set([8, 2, 0, 0, 0], 8); // 8 bits, RGB
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", header),
    chunk("tEXt", Buffer.from(`Title\0${fileName}`, "latin1")),
    chunk("IDAT", deflateSync(raw, { level: 0 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

/** A deposit through PUT …/portfolio, the file name of origin in its headers as a browser sends it. */
async function depositVisual(
  server: Server,
  member: Member,
  fileName: string,
): Promise<string> {
  const response = await server.inject({
    method: "PUT",
    url: PORTFOLIO,
    headers: {
      "x-influx-internal": WEB_SECRET,
      "x-request-id": randomUUID(),
      origin: WEB_ORIGIN,
      "sec-fetch-site": "same-origin",
      "content-type": "application/octet-stream",
      "content-disposition": `attachment; filename="${fileName}"`,
      "x-file-name": fileName,
      cookie: `__Host-influx-session=${await newSession(member.accountId)}`,
    },
    payload: noisePngNamed(640, 480, fileName),
  });
  expect(response.statusCode, response.body).toBe(200);
  return (response.json() as { item: { id: string } }).item.id;
}

/**
 * L2G: creator G fills every required field (blocks 1, 2 and 5 through the route; his line, its
 * audience and « Compte vérifié » written as 0217 and 0224 would), deposits three visuals through
 * the route, captions the second one (RG83 box ticked) and submits; agent A approves the first one
 * (queue 3) then publishes the profile (queue 2), through the functions of 0244 in a COMMITTED
 * transaction as apps/api calls them; G then revises his published bio (a revision of queue 2).
 */
async function l2gFixtures(server: Server): Promise<typeof l2g> {
  const g = await newMember("creator");
  const fileName = `story-t1-${letterName(hex(6))}.png`;
  const caption = `Atelier lumiere ${letterName(hex(6))} ${letterName(hex(6))}`;
  const revisionText = `Nouvelle saison ${letterName(hex(6))} ${letterName(hex(6))}`;
  const bio = `${"Je partage des recettes simples, de saison, pensées pour les familles pressées. ".repeat(2)}Chaque semaine, une vidéo et une fiche pratique.`;
  const code = async (table: string): Promise<string[]> =>
    (
      await migration.unsafe<{ code: string }[]>(
        `select code from reference.${table} where retired_at is null order by code limit 3`,
      )
    ).map((row) => row.code);
  const [topics, tones, formats] = [
    await code("topics"),
    await code("editorial_tones"),
    await code("formats"),
  ];
  await through(server, g, "PATCH", PROFILE, {
    headline: "Cuisine végétale de saison pour toute la famille",
    bio,
    primaryTopic: topics[0],
    secondaryTopics: [topics[1], topics[2]],
    tones: [tones[0]],
    publicationLanguages: ["fr", "en"],
    travelScope: "domestic",
    formats: [formats[0], formats[1]],
    usageRights: [],
    maxExclusivity: "le_3m",
    availability: "lt_1m",
  });
  const handle = `g_t1_${hex(5)}`;
  const [line] = await migration<{ id: string }[]>`
    insert into profiles.creator_social_accounts
      (account_id, network_code, is_primary, handle, profile_url, followers_count,
       posts_last_30_days, avg_comments_per_post, figures_measured_at)
    values (${g.accountId}, 'instagram', true, ${handle},
            ${`https://instagram.com/${handle}`}, 48000, 12, 30, now())
    returning id::text`;
  const lineId = line?.id ?? "";
  await migration`
    insert into profiles.creator_audience_countries
      (social_account_id, account_id, slot, country_code, share_percent)
    values (${lineId}, ${g.accountId}, 0, 'FR', 70)`;
  await shareLineAudience(migration, lineId);
  const [request] = await migration<{ id: string }[]>`
    insert into verification.verification_requests
      (account_id, social_account_id, network_code, level, status)
    values (${g.accountId}, ${lineId}, 'instagram', 'account_verified', 'pending')
    returning id::text`;
  await migration`
    update verification.verification_requests
       set status = 'approved', decided_by_account_id = ${agentA}, decided_at = now(),
           closed_at = now()
     where id = ${request?.id ?? null}`;
  await migration`
    insert into verification.badges
      (account_id, social_account_id, network_code, request_id, level, granted_by_account_id,
       granted_at, evidence_source, observed_handle_at_decision)
    values (${g.accountId}, ${lineId}, 'instagram', ${request?.id ?? null}, 'account_verified',
            ${agentA}, now(), 'public_profile', ${handle})`;

  const deposited: string[] = [];
  for (let index = 0; index < 3; index += 1) {
    deposited.push(await depositVisual(server, g, fileName));
  }
  const [approvedItem = "", pendingItem = ""] = deposited;
  await through(server, g, "PATCH", `${PORTFOLIO}/${pendingItem}`, {
    caption,
    brandDeclared: true,
  });
  const submitted = (await through(server, g, "POST", `${PROFILE}/submit`)) as {
    status: string;
  };
  expect(submitted.status).toBe("pending_review");
  const [submission] = await migration<{ id: string }[]>`
    select id::text from profiles.creator_review_entries
     where account_id = ${g.accountId} and state = 'open'`;
  const submissionId = submission?.id ?? "";
  await localSuperuser().begin((tx) =>
    actAsInternal(
      tx,
      "influx_agent",
      { accountId: agentA, role: "agent", aal: "aal2" },
      async () => {
        const [item] = await tx<{ review_token: string | null }[]>`
          select review_token from profiles.open_portfolio_item(${approvedItem}::uuid)`;
        await tx`
          select * from profiles.approve_portfolio_item(${approvedItem}::uuid,
                                                        ${item?.review_token ?? ""}, null)`;
        const [entry] = await tx<{ review_token: string | null }[]>`
          select review_token from profiles.open_creator_review_entry(${submissionId}::uuid)`;
        await tx`
          select * from profiles.publish_creator_review_entry(${submissionId}::uuid,
                                                              ${entry?.review_token ?? ""}, null)`;
      },
    ),
  );
  // the bio of the published profile, revised: the typed text waits in queue 2, never live (RG9)
  await through(server, g, "PATCH", PROFILE, {
    bio: `${bio} ${revisionText}.`,
  });
  const [state] = await migration<
    { status: string; bio: string | null; revision: string | null }[]
  >`
    select p.status::text, p.bio,
           (select e.id::text from profiles.creator_review_entries e
             where e.account_id = p.account_id and e.state = 'open' and e.kind = 'revision')
             as revision
      from profiles.creator_public_profiles p
     where p.account_id = ${g.accountId}`;
  expect(state).toMatchObject({ status: "published", bio });
  expect(state?.revision ?? null).not.toBeNull();

  const items = await migration<
    { id: string; objectKey: string; state: string }[]
  >`
    select id::text, object_key as "objectKey", state::text from profiles.portfolio_items
     where account_id = ${g.accountId} order by created_at, id`;
  expect(items.map((item) => [item.id, item.state])).toEqual([
    [approvedItem, "approved"],
    [pendingItem, "pending"],
    [deposited[2], "pending"],
  ]);
  const pendingKey = items[1]?.objectKey ?? "";
  const pendingBytes = objects.get(`${PORTFOLIO_BUCKET}/${pendingKey}`);
  if (pendingBytes === undefined) {
    throw new Error("the deposit wrote no object");
  }
  // a slice of the bytes, base64 from an offset that is a multiple of 3, so that any base64 of the
  // whole object carries it
  const bytesMarker: Marker = {
    name: "L2G pending visual bytes (base64)",
    value: pendingBytes.subarray(300, 360).toString("base64"),
  };
  const captionMarker: Marker = { name: "L2G caption", value: caption };
  const revisionMarker: Marker = {
    name: "L2G revision text",
    value: revisionText,
  };
  const texts: Marker[] = [
    captionMarker,
    { name: "L2G file name of origin", value: fileName },
    revisionMarker,
  ];
  return {
    creator: g,
    ids: [...deposited, submissionId, state?.revision ?? "", g.accountId],
    markers: [
      ...texts,
      bytesMarker,
      ...items.map((item, index) => ({
        name: `L2G object key ${index + 1}`,
        value: item.objectKey,
      })),
    ],
    // what he typed while it waits for review is his to read (CA48), never a brand's
    ownMarkers: [captionMarker, revisionMarker, bytesMarker],
    texts,
    items: items.map(({ id, objectKey }) => ({ id, objectKey })),
    pendingItem,
  };
}

afterAll(async () => {
  await closeDatabase(database);
  // L3E: the switch closed, the creators out of the search, the journal lines of the campaigns gone
  if (l3e !== undefined) {
    // L3F: the pending visual and the revision of the second creator leave queues 2 and 3, the lists
    // and the requests of the brands go before their campaigns
    if (l3f !== undefined) {
      const account = l3f.creator.accountId;
      await withdrawVisuals(l3e.fx, [l3f.creator]);
      await migration`
        update profiles.creator_review_entries set state = 'withdrawn', closed_at = now()
         where account_id = ${account} and state = 'open'`;
      await migration`
        delete from profiles.storage_daily_usage where account_id = ${account}`;
      await migration`
        delete from leads.outbox_events where subject_key = ${`account:${account}`}`;
    }
    await forgetSelections(l3e.fx, l3e.brands);
    await closeSearch(l3e.fx);
    await forgetCampaignSearches(l3e.fx, l3e.brands);
    await l3e.fx.close();
  }
  // no visual nor entry of creator G stays in queues 2 and 3 of the shared stack
  if (l2g !== undefined) {
    const account = l2g.creator.accountId;
    await migration`
      update profiles.portfolio_items set state = 'withdrawn'
       where account_id = ${account} and state in ('pending', 'approved')`;
    await migration`
      update profiles.creator_review_entries set state = 'withdrawn', closed_at = now()
       where account_id = ${account} and state = 'open'`;
    await migration`
      delete from profiles.storage_daily_usage where account_id = ${account}`;
    await migration`
      delete from leads.outbox_events where subject_key = ${`account:${account}`}`;
  }
  // no entry of this file stays in queues 5 and 6 of the shared stack
  if (l2f !== undefined) {
    await migration`
      update verification.disputes
         set state = 'withdrawn', withdrawn_cause = 'account_erased', closed_at = now()
       where id = ${l2f.disputeId}::uuid and state = 'open'`;
    await migration`
      update verification.identifier_change_reviews
         set state = 'withdrawn', withdrawn_cause = 'account_erased', closed_at = now()
       where id = ${l2f.reviewId}::uuid and state = 'open'`;
  }
  // L3D: the published campaign of brand P leaves the feed of the shared stack
  if (l3d !== undefined) {
    await migration`
      update campaigns.campaigns set status = 'closed'
       where id = ${l3d.campaignId} and status in ('published', 'paused')`;
  }
  await retireBrandFixtures(migration, [
    brand.accountId,
    sweepingBrand.accountId,
    ...(l3d === undefined ? [] : [l3d.brand.accountId]),
  ]);
});

/** The markers still come out of creator A's own reads: a sweep that finds nothing proves something. */
async function creatorOwnReads(server: Server): Promise<string> {
  const texts: string[] = [];
  for (const url of [PROFILE, NETWORKS, "/v1/me"]) {
    const response = await call(
      server,
      "GET",
      url,
      await newSession(creator.accountId),
    );
    expect(response.statusCode, url).toBe(200);
    texts.push(response.body);
  }
  return texts.join("\n");
}

function markersIn(text: string, markers: readonly Marker[]): string[] {
  return markers
    .filter((marker) => valuesFoundIn(text, [marker.value]).length > 0)
    .map((marker) => marker.name);
}

async function expectMarkersStillServedToTheCreator(): Promise<void> {
  const own = await creatorOwnReads(app());
  expect(markersIn(own, creator.markers)).toEqual(
    creator.markers
      .filter((marker) => marker.name !== "account identifier")
      .map((marker) => marker.name),
  );
}

// ---------------------------------------------------------------------------------------------

describe("T1.2 the inventory is the server's own, never a list kept by hand (18 T1.2)", () => {
  it("is what the onRoute hook saw, equal to Fastify's route tree, with every route of the creator profile in it", async () => {
    const server = app();
    await server.ready();
    const inventory = routeInventoryOf(server).map(routeName).sort();
    expect(inventory).toEqual(await registeredRoutes(server));
    const swept = (await sweptRoutes(server)).map(routeName);
    expect(swept.length).toBe(inventory.length - 1);
    expect(inventory.filter((route) => !swept.includes(route))).toEqual([
      HEALTH,
    ]);
    // the routes added at L2D, and at L2G 07 to 09 (the portfolio, the submission, the switch, the
    // preview), are swept by themselves
    expect(swept.filter((route) => route.includes(PROFILE)).sort()).toEqual(
      [
        `GET ${PROFILE}`,
        `PATCH ${PROFILE}`,
        `GET ${PROFILE}/preview`,
        `POST ${PROFILE}/submit`,
        `PUT ${PROFILE}/visibility`,
        `GET ${PROFILE}/portfolio`,
        `PUT ${PROFILE}/portfolio`,
        `PUT ${PROFILE}/portfolio/order`,
        `PATCH ${PROFILE}/portfolio/:id`,
        `DELETE ${PROFILE}/portfolio/:id`,
        `GET ${PROFILE}/portfolio/:id/image`,
        `GET ${NETWORKS}`,
        `POST ${NETWORKS}`,
        `PATCH ${NETWORKS}/:id`,
        `DELETE ${NETWORKS}/:id`,
        `POST ${NETWORKS}/:id/figures`,
        `PUT ${NETWORKS}/:id/audience`,
      ].sort(),
    );
    // and the routes of L2E: the member's verification, the brand's, queue 4 and the registers
    for (const prefix of [
      `${VERIFICATION}`,
      `${BRAND_VERIFICATION}`,
      "/v1/bo/queues/verification-creators",
      "/v1/bo/queues/verification-brands",
      "/v1/bo/verification/registry-sources",
    ]) {
      expect(
        swept.filter((route) => route.split(" ")[1]?.startsWith(prefix)).length,
        prefix,
      ).toBeGreaterThan(0);
    }
  });
});

describe("T1.3 adapted (EC-L2D-3): the creator's own reads carry the markers", () => {
  it("serves the creator its handle, URL, names, addresses, phone, exact figure and line, never its account identifier, and no contact of a brand", async () => {
    const own = await creatorOwnReads(app());
    await expectMarkersStillServedToTheCreator();
    expect(
      markersIn(own, [...brand.markers, ...verificationMarkers.brand]),
    ).toEqual([]);
  });

  it("never serves the creator the finding of the agent, nor the code of a decided request (L2E)", async () => {
    const server = app();
    const texts: string[] = [await creatorOwnReads(server)];
    const response = await call(
      server,
      "GET",
      VERIFICATION,
      await newSession(creator.accountId),
    );
    expect(response.statusCode).toBe(200);
    texts.push(response.body);
    expect(markersIn(texts.join("\n"), verificationMarkers.creator)).toEqual(
      [],
    );
  });
});

describe("L2F (commit 16): the withdrawal, the contest and the changed handle join the sweeps", () => {
  it("T1.2: the routes of L2F are in the inventory the sweeps walk", async () => {
    const swept = (await sweptRoutes(app())).map(routeName);
    for (const route of [
      `GET ${VERIFICATION}/disputes`,
      `POST ${VERIFICATION}/disputes`,
      "GET /v1/bo/queues/verification-disputes/entries",
      "GET /v1/bo/queues/identifier-changes/entries",
      "GET /v1/bo/accounts/:id/badges",
      "POST /v1/bo/accounts/:id/badges/:badgeId/revocation",
      "GET /v1/bo/accounts/:id/verification-requests",
      "POST /v1/bo/accounts/:id/verification-requests",
    ]) {
      expect(swept, route).toContain(route);
    }
  });

  it("T1.3 adapted: creator L reads his new handle and his contest text (the withdrawal message before he contests, in the fixture); the markers are real", async () => {
    const server = app();
    const texts: string[] = [];
    for (const url of [NETWORKS, `${VERIFICATION}/disputes`]) {
      const response = await call(
        server,
        "GET",
        url,
        await newSession(l2f.creator.accountId),
      );
      expect(response.statusCode, url).toBe(200);
      texts.push(response.body);
    }
    expect(markersIn(texts.join("\n"), l2f.ownMarkers)).toEqual(
      l2f.ownMarkers.map((marker) => marker.name),
    );
    // and nothing of creator A, nor of brand M, comes to creator L
    expect(
      markersIn(texts.join("\n"), [
        ...creator.markers,
        ...brand.markers,
        ...verificationMarkers.creator,
        ...verificationMarkers.brand,
      ]),
    ).toEqual([]);
  });

  it("C-2 (D60, RG99; fiche L2F invariant 12): no L2F marker in the register, the outbox or any table of ops", async () => {
    const sql = localSuperuser();
    const values = l2f.markers.map((marker) => marker.value);
    const relations = await sql<{ name: string }[]>`
      select n.nspname || '.' || c.relname as name
        from pg_catalog.pg_class c
        join pg_catalog.pg_namespace n on n.oid = c.relnamespace
       where n.nspname in ('audit', 'ops', 'leads') and c.relkind in ('r', 'p')
         and not c.relispartition
       order by 1`;
    const names = relations.map((relation) => relation.name);
    expect(names).toEqual(
      expect.arrayContaining(["audit.audit_events", "leads.outbox_events"]),
    );
    expect(
      names.filter((name) => name.startsWith("ops.")).length,
    ).toBeGreaterThan(3);
    /** `relation: marker` for every L2F marker a row of `relations` holds, its JSON form searched. */
    const findingsIn = async (relations: string[]): Promise<string[]> => {
      const findings: string[] = [];
      for (const name of relations) {
        const rows = await sql.unsafe<{ marker: string }[]>(
          `select distinct m.value as marker
             from ${name} t, unnest($1::text[]) m(value)
            where strpos(to_jsonb(t)::text, m.value) > 0`,
          [values] as postgres.ParameterOrJSON<never>[],
        );
        for (const row of rows) {
          const marker = l2f.markers.find(
            (entry) => entry.value === row.marker,
          );
          findings.push(`${name}: ${marker?.name ?? "?"}`);
        }
      }
      return findings.sort();
    };
    expect(await findingsIn(names)).toEqual([]);
    // witness: the same search finds each marker where the base keeps it, internally
    expect(
      await findingsIn([
        "verification.badge_revocation_requests",
        "verification.disputes",
        "verification.identifier_change_reviews",
      ]),
    ).toEqual(
      [
        "verification.badge_revocation_requests: L2F withdrawal message",
        "verification.disputes: L2F contest text",
        "verification.identifier_change_reviews: L2F new handle",
        "verification.identifier_change_reviews: L2F old handle",
      ].sort(),
    );
    // the facts themselves are in the register, by their codes and identifiers
    const [facts] = await sql<{ codes: string[] }[]>`
      select coalesce(array_agg(distinct event_type order by event_type), '{}') as codes
        from audit.audit_events
       where subject_id::text = any (${l2f.ids}::text[])`;
    expect(facts?.codes ?? []).toContain("verification.badge_revoked");
  });
});

describe("L2G (commit 12): the portfolio, the submission and the revision join the sweeps", () => {
  it("T1.2: the routes of the portfolio, the preview and queues 2 and 3 are in the inventory the sweeps walk", async () => {
    const swept = (await sweptRoutes(app())).map(routeName);
    for (const route of [
      `PUT ${PORTFOLIO}`,
      `GET ${PORTFOLIO}/:id/image`,
      `GET ${PROFILE}/preview`,
      `POST ${PROFILE}/submit`,
      "GET /v1/bo/queues/profiles-creator/entries",
      "GET /v1/bo/queues/portfolio-moderation/entries",
      "GET /v1/bo/queues/profiles-creator/entries/:id/portfolio/:itemId/image",
      "GET /v1/bo/queues/portfolio-moderation/entries/:id/image",
    ]) {
      expect(swept, route).toContain(route);
    }
  });

  it("T1.3 adapted: creator G reads his caption, his revised text (CA48) and his pending visual's bytes, never the file name of origin, an object key nor a URL (T1.5)", async () => {
    const server = app();
    const reads: { url: string; body: string }[] = [];
    for (const url of [
      PROFILE,
      PORTFOLIO,
      `${PORTFOLIO}/${l2g.pendingItem}/image`,
      `${PROFILE}/preview`,
    ]) {
      const response = await call(
        server,
        "GET",
        url,
        await newSession(l2g.creator.accountId),
      );
      expect(response.statusCode, url).toBe(200);
      reads.push({
        url,
        body: `${response.body}\n${JSON.stringify(response.headers)}`,
      });
    }
    const all = reads.map((read) => read.body).join("\n");
    expect(markersIn(all, l2g.ownMarkers)).toEqual(
      l2g.ownMarkers.map((marker) => marker.name),
    );
    // the file name of origin was never kept; the keys never leave the base
    expect(
      markersIn(
        all,
        l2g.markers.filter((marker) => !l2g.ownMarkers.includes(marker)),
      ),
    ).toEqual([]);
    // T1.5 (D82 (7)): no URL of a visual, no host of Storage, no token, in his portfolio reads
    for (const read of reads.filter((entry) =>
      entry.url.startsWith(PORTFOLIO),
    )) {
      expect(read.body, read.url).not.toMatch(/https?:|\/storage\/v1|token=/i);
    }
    // and nothing of creator A, of brand M nor of creator L comes to creator G
    expect(
      markersIn(all, [
        ...creator.markers,
        ...brand.markers,
        ...verificationMarkers.creator,
        ...verificationMarkers.brand,
        ...l2f.markers,
      ]),
    ).toEqual([]);
  });

  it("T1.5, T9.9: the keys written to Storage are the base's, <account>/<item>.webp, without a marker; the bytes hold no file name", () => {
    const written = [...objects.keys()].filter((key) =>
      key.startsWith(`${PORTFOLIO_BUCKET}/${l2g.creator.accountId}/`),
    );
    expect(written.sort()).toEqual(
      l2g.items.map((item) => `${PORTFOLIO_BUCKET}/${item.objectKey}`).sort(),
    );
    for (const item of l2g.items) {
      // the key is generated by the base from the two identifiers (modele 4), and nothing else
      expect(item.objectKey).toBe(`${l2g.creator.accountId}/${item.id}.webp`);
    }
    const identifying = allMarkers().filter(
      (marker) =>
        marker.name !== "account identifier" &&
        !marker.name.startsWith("L2G object key"),
    );
    expect(markersIn(written.join("\n"), identifying)).toEqual([]);
    for (const key of written) {
      const bytes = objects.get(key) ?? Buffer.alloc(0);
      expect(bytes.subarray(8, 12).toString("latin1"), key).toBe("WEBP");
      expect(markersIn(bytes.toString("latin1"), l2g.texts), key).toEqual([]);
    }
  });

  it("C-2 (D60, RG99; fiche L2G invariant 13): no L2G text in audit, ops nor leads, and the file name of origin in no table of any INFLUXX schema", async () => {
    const sql = localSuperuser();
    const relations = await sql<{ name: string }[]>`
      select n.nspname || '.' || c.relname as name
        from pg_catalog.pg_class c
        join pg_catalog.pg_namespace n on n.oid = c.relnamespace
       where n.nspowner = 'postgres'::regrole::oid and n.nspname !~ '^(_|pg_)'
         and n.nspname <> 'supabase_migrations'
         and c.relkind in ('r', 'p') and not c.relispartition
       order by 1`;
    const names = relations.map((relation) => relation.name);
    const schemas = new Set(names.map((name) => name.split(".")[0]));
    for (const schema of [
      "audit",
      "identity",
      "leads",
      "ops",
      "profiles",
      "verification",
    ]) {
      expect(schemas.has(schema), schema).toBe(true);
    }
    const values = l2g.texts.map((marker) => marker.value);
    const findings: string[] = [];
    for (const name of names) {
      const rows = await sql.unsafe<{ marker: string }[]>(
        `select distinct m.value as marker
           from ${name} t, unnest($1::text[]) m(value)
          where strpos(to_jsonb(t)::text, m.value) > 0`,
        [values] as postgres.ParameterOrJSON<never>[],
      );
      for (const row of rows) {
        const marker = l2g.texts.find((entry) => entry.value === row.marker);
        findings.push(`${name}: ${marker?.name ?? "?"}`);
      }
    }
    // the caption where 0242 keeps it (the visual, the declaration of RG83), the revised text where
    // 0243 keeps it (the revision): nowhere else, and the file name nowhere at all
    expect(findings.sort()).toEqual(
      [
        "profiles.creator_field_revisions: L2G revision text",
        "profiles.portfolio_brand_declarations: L2G caption",
        "profiles.portfolio_items: L2G caption",
      ].sort(),
    );
    // the facts themselves are in the register, by their codes and identifiers
    const [facts] = await sql<{ codes: string[] }[]>`
      select coalesce(array_agg(distinct event_type order by event_type), '{}') as codes
        from audit.audit_events
       where subject_id::text = any (${l2g.ids}::text[])`;
    expect(facts?.codes ?? []).toEqual(
      expect.arrayContaining([
        "creator_profile.published",
        "creator_profile.revision_submitted",
        "portfolio.approved",
        "portfolio.deposited",
      ]),
    );
  });
});

describe("L3B-T9: L3B (commit 08): the campaign of a brand joins the sweeps", () => {
  it("T1.2: the routes of L3B are in the inventory the sweeps walk", async () => {
    const swept = (await sweptRoutes(app())).map(routeName);
    expect(
      swept
        .filter((route) => route.split(" ")[1]?.startsWith(CAMPAIGNS))
        .sort(),
    ).toEqual(
      [
        `GET ${CAMPAIGNS}`,
        `POST ${CAMPAIGNS}`,
        `GET ${CAMPAIGNS}/:id`,
        `PATCH ${CAMPAIGNS}/:id`,
        `POST ${CAMPAIGNS}/:id/submit`,
        `GET ${CAMPAIGNS}/:id/creator-view`,
        `POST ${CAMPAIGNS}/:id/pause`,
        `POST ${CAMPAIGNS}/:id/resume`,
        `POST ${CAMPAIGNS}/:id/close`,
        `POST ${CAMPAIGNS}/:id/withdraw`,
        `PUT ${CAMPAIGNS}/:id/photos`,
        `DELETE ${CAMPAIGNS}/:id/photos/:photoId`,
        `GET ${CAMPAIGNS}/:id/photos/:photoId/image`,
      ].sort(),
    );
  });

  it("serves brand M its campaign, and its preview of what a creator sees the title alone, never the internal reference nor the total budget (CA41, CA68)", async () => {
    const server = app();
    const own = await call(
      server,
      "GET",
      `${CAMPAIGNS}/${l3b.campaignId}`,
      await newSession(brand.accountId),
    );
    expect(own.statusCode).toBe(200);
    expect(markersIn(own.body, l3b.markers)).toEqual(
      l3b.markers.map((marker) => marker.name),
    );
    const preview = await call(
      server,
      "GET",
      `${CAMPAIGNS}/${l3b.campaignId}/creator-view`,
      await newSession(brand.accountId),
    );
    expect(preview.statusCode).toBe(200);
    expect(markersIn(preview.body, l3b.markers)).toEqual([
      "L3B campaign title",
      "L3B campaign brief",
    ]);
    // nor a contact of brand M, whose profile is not published: no brand at all (06 RG73)
    expect(markersIn(preview.body, brand.markers)).toEqual([]);
    expect((preview.json() as { brand: unknown }).brand).toBeNull();
  });
});

describe("L3D-T6: L3D (commit 03): the open campaigns join the sweeps", () => {
  it("T1.2: the routes of L3D are in the inventory the sweeps walk", async () => {
    const swept = (await sweptRoutes(app())).map(routeName);
    expect(
      swept
        .filter((route) => route.split(" ")[1]?.startsWith(OPEN_CAMPAIGNS))
        .sort(),
    ).toEqual(
      [
        `GET ${OPEN_CAMPAIGNS}`,
        `GET ${OPEN_CAMPAIGNS}/:id`,
        `GET ${OPEN_CAMPAIGNS}/:id/brand-logo`,
        // RUD-07 (RU-24, 0337): the brand page under an open campaign
        `GET ${OPEN_CAMPAIGNS}/:id/brand-campaigns`,
        // RUG fix-9 (D99, 0341): a photo of the current snapshot of a visible campaign
        `GET ${OPEN_CAMPAIGNS}/:id/photos/:photoId`,
        // D129 (3): a page of the feed under filters, in the body
        `POST ${OPEN_CAMPAIGNS}/search`,
      ].sort(),
    );
  });

  // RUD-07 (0337; modele-secu.md S-3, RUD-T07.4; modele-matching.md §2): the brand page and the compared
  // facts join the sweeps; the raw payload is searched as above.
  it("RUD-T11 (T1): the brand page serves a creator the title of brand P's campaign alone, the record's compared facts no marker, and brand P's own preview neither a creator's marker nor its contact", async () => {
    const server = app();
    const reader = await newMember("creator");
    const session = await newSession(reader.accountId);
    const page = await call(
      server,
      "GET",
      `${OPEN_CAMPAIGNS}/${l3d.campaignId}/brand-campaigns`,
      session,
    );
    expect(page.statusCode, page.body).toBe(200);
    expect(markersIn(page.body, l3d.served)).toEqual(["L3D campaign title"]);
    const record = await call(
      server,
      "GET",
      `${OPEN_CAMPAIGNS}/${l3d.campaignId}`,
      session,
    );
    expect(record.statusCode, record.body).toBe(200);
    const facts = JSON.stringify(
      (record.json() as { comparedFacts: unknown }).comparedFacts,
    );
    const preview = await call(
      server,
      "GET",
      "/v1/me/brand-profile/creator-view",
      await newSession(l3d.brand.accountId),
    );
    expect(preview.statusCode, preview.body).toBe(200);
    for (const raw of [
      `${page.body}\n${JSON.stringify(page.headers)}`,
      facts,
      `${preview.body}\n${JSON.stringify(preview.headers)}`,
    ]) {
      expect(markersIn(raw, [...allMarkers(), l3d.band])).toEqual([]);
    }
    expect(markersIn(facts, l3d.served)).toEqual([]);
  });

  it("serves a creator the title and the brief of brand P's campaign, never its internal values nor the contact of brand P (D46, D78)", async () => {
    const server = app();
    const reader = await newMember("creator");
    const feed = await call(
      server,
      "GET",
      OPEN_CAMPAIGNS,
      await newSession(reader.accountId),
    );
    expect(feed.statusCode, feed.body).toBe(200);
    expect(markersIn(feed.body, l3d.served)).toEqual(["L3D campaign title"]);
    const record = await call(
      server,
      "GET",
      `${OPEN_CAMPAIGNS}/${l3d.campaignId}`,
      await newSession(reader.accountId),
    );
    expect(record.statusCode, record.body).toBe(200);
    expect(markersIn(record.body, l3d.served)).toEqual([
      "L3D campaign title",
      "L3D campaign brief",
    ]);
    for (const response of [feed, record]) {
      const raw = `${response.body}\n${JSON.stringify(response.headers)}`;
      expect(markersIn(raw, [...allMarkers(), l3d.band])).toEqual([]);
    }
    // the function of the contact person is public by design (06 RG35), its coordinates never
    expect(
      (record.json() as { brand: { contactRole: string | null } }).brand
        .contactRole,
    ).toBe("partnerships_influence");
  });

  it("the markers are real: brand P reads its contact and its campaign's internal values on its own routes", async () => {
    const server = app();
    const own = await call(
      server,
      "GET",
      "/v1/me/brand-profile",
      await newSession(l3d.brand.accountId),
    );
    expect(own.statusCode).toBe(200);
    const campaign = await call(
      server,
      "GET",
      `${CAMPAIGNS}/${l3d.campaignId}`,
      await newSession(l3d.brand.accountId),
    );
    expect(campaign.statusCode).toBe(200);
    expect(
      markersIn(`${own.body}\n${campaign.body}`, [
        ...l3d.markers,
        l3d.band,
        ...l3d.served,
      ]),
    ).toEqual(
      [...l3d.markers, l3d.band, ...l3d.served]
        .map((marker) => marker.name)
        .filter((name) => name !== "L3D brand account identifier"),
    );
  });

  it("RUF-T6 (RUBS-4, RU-23): the website domain of brands M and P, internal, is real: each brand reads its own on GET /v1/me/brand-profile, and it joins the markers of T1.1, T1.4, T1.6 and C-1", async () => {
    const server = app();
    const websites = [
      { owner: brand, marker: "brand website domain" },
      { owner: l3d.brand, marker: "L3D brand website domain" },
    ];
    for (const { owner, marker } of websites) {
      const own = await call(
        server,
        "GET",
        "/v1/me/brand-profile",
        await newSession(owner.accountId),
      );
      expect(own.statusCode, own.body).toBe(200);
      expect(markersIn(own.body, allMarkers())).toContain(marker);
    }
    expect(allMarkers().map((marker) => marker.name)).toEqual(
      expect.arrayContaining(websites.map((website) => website.marker)),
    );
  });
});

/** The leaves of a parsed answer, numbers and texts, at any depth. */
function leavesOf(value: unknown): (string | number)[] {
  if (typeof value === "string" || typeof value === "number") {
    return [value];
  }
  if (Array.isArray(value)) {
    return value.flatMap(leavesOf);
  }
  if (value !== null && typeof value === "object") {
    return Object.values(value).flatMap(leavesOf);
  }
  return [];
}

/** A whole number as a text may write it: 47312, 47 312, 47,312, 47.312. */
function writtenNumber(value: number): RegExp {
  const groups = String(value)
    .replace(/\B(?=(\d{3})+(?!\d))/g, " ")
    .split(" ");
  return new RegExp(`(?<!\\d)${groups.join("[\\s\\u00a0\\u202f.,']?")}(?!\\d)`);
}

/**
 * The exact figures of a creator found in a parsed answer (L2DT-5): a number equal to one of them, or
 * a text writing one (the share with its unit). The figures too short for a search by value (47 312,
 * 72) are looked for here, on the leaves; a timestamp is no text of a figure.
 */
function exactFiguresIn(
  answer: unknown,
  exact: SearchCreator["exact"],
): string[] {
  const found = new Set<string>();
  const share = new RegExp(
    `(?<!\\d)${exact.share}(?:[.,]\\d+)?\\s?(?:%|percent|pour)`,
    "i",
  );
  for (const leaf of leavesOf(answer)) {
    if (typeof leaf === "number") {
      for (const [name, value] of Object.entries(exact)) {
        if (leaf === value) {
          found.add(name);
        }
      }
      continue;
    }
    if (/^\d{4}-\d{2}-\d{2}/.test(leaf)) {
      continue;
    }
    for (const name of ["followers", "posts", "comments"] as const) {
      if (writtenNumber(exact[name]).test(leaf)) {
        found.add(name);
      }
    }
    if (share.test(leaf)) {
      found.add("share");
    }
  }
  return [...found].sort();
}

describe("L3E-T9: L3E (commit 09): the brand's creator search joins the sweeps", () => {
  const SEARCH = `POST ${URL_SEARCH}`;
  const here = { filters: HERE };
  type Answer = LightMyRequestResponse;

  /** The markers of the five creators in an answer of the search, by value then as plain text. */
  function leaksIn(answer: Answer): string[] {
    const raw = `${answer.body}\n${JSON.stringify(answer.headers)}`;
    const plain = raw.toLowerCase();
    return [
      ...markersIn(
        raw,
        l3e.markers.filter((marker) => marker.value.length >= 6),
      ),
      ...l3e.markers
        .filter(
          (marker) =>
            marker.value.length < 6 &&
            plain.includes(marker.value.toLowerCase()),
        )
        .map((marker) => marker.name),
      ...l3e.markers
        .filter((marker) => marker.name.endsWith("refused sector"))
        .filter((marker) => plain.includes(marker.value.toLowerCase()))
        .map((marker) => marker.name),
    ];
  }

  function servedPages(): SweepRequest[] {
    return [
      { method: "POST", url: URL_SEARCH, body: here },
      { method: "POST", url: URL_SEARCH, body: { ...here, sort: "audience" } },
      {
        method: "POST",
        url: URL_SEARCH,
        body: { ...here, sort: "verified_first" },
      },
      {
        method: "POST",
        url: URL_SEARCH,
        body: { ...here, sort: "new_profiles", page: 2 },
      },
    ];
  }

  function sweepIds(): string[] {
    return [
      l3e.served.lineId,
      l3e.served.accountId,
      l3e.served.alias,
      randomUUID(),
      "x",
    ];
  }

  it("T1.2, T1.1: the search route is in the inventory the sweeps walk, and a brand served by it finds no marker in any body or header", async () => {
    const server = app();
    const swept = (await sweptRoutes(server)).map(routeName);
    // L3F 07: the profile a brand opens and its visuals live under the same prefix (their own
    // markers and cards with visuals: L3F 09)
    expect(
      swept
        .filter((route) => route.split(" ")[1]?.startsWith(URL_SEARCH))
        .sort(),
    ).toEqual(
      [
        SEARCH,
        `GET ${URL_SEARCH}/profiles/:alias`,
        `GET ${URL_SEARCH}/profiles/:alias/visuals/:visualId`,
      ].sort(),
    );
    const result = await sweep(
      server,
      l3e.sweepBrand,
      sweepIds(),
      [...allMarkers(), ...l3e.brand.markers],
      servedPages(),
    );
    expect(result.findings).toEqual([]);
    // the sweep reached the handler: the pages served, the bodies refused (no 5xx)
    const seen = result.statuses.get(SEARCH) ?? [];
    expect(
      seen.filter((status) => status === 200).length,
    ).toBeGreaterThanOrEqual(servedPages().length);
    expect(seen).toContain(400);
    expect(seen.filter((status) => status >= 500)).toEqual([]);
  });

  it("counter-test: the pages the sweep reads serve the aliases and the bands, the markers are real, and a route that leaks is caught", async () => {
    const server = app();
    const response = await postSearch(server, l3e.brand, here);
    expect(response.statusCode, response.body).toBe(200);
    const page = response.json() as {
      state: string;
      countBand: string;
      cards: {
        creator: {
          alias: string;
          mainAudienceShareBand: string;
          networks: { audienceBand: string }[];
        };
      }[];
    };
    expect(page.state).toBe("results");
    expect(page.countBand).toEqual(expect.any(String));
    expect(page.cards.map((card) => card.creator.alias).sort()).toEqual(
      l3e.creators.map((member) => member.alias).sort(),
    );
    // 72 % is served as its band, 47 312 followers as an audience band (CA3, CA4)
    const card = page.cards.find(
      (candidate) => candidate.creator.alias === l3e.served.alias,
    );
    expect(card?.creator.mainAudienceShareBand).toBe("50_80");
    expect(card?.creator.networks[0]?.audienceBand).toEqual(expect.any(String));
    expect(leaksIn(response)).toEqual([]);
    // the markers are real: the base holds them as typed, on the line and in layer I
    const [line] = await migration<
      {
        handle: string;
        profile_url: string;
        followers: number;
        posts: number;
        comments: string;
      }[]
    >`
      select handle, profile_url, followers_count::int as followers,
             posts_last_30_days as posts, avg_comments_per_post::text as comments
        from profiles.creator_social_accounts where id = ${l3e.served.lineId}`;
    const [identity] = await migration<{ city: string }[]>`
      select city from profiles.creator_identities
       where account_id = ${l3e.served.accountId}`;
    const typed = Object.fromEntries(
      l3e.served.markers.map((marker) => [marker.name, marker.value]),
    );
    expect(line).toEqual({
      handle: typed.handle,
      profile_url: typed["profile URL"],
      followers: l3e.served.exact.followers,
      posts: l3e.served.exact.posts,
      comments: String(l3e.served.exact.comments),
    });
    expect(identity?.city).toBe(typed.city);
    // the instrument finds a figure in every way a text writes it
    expect(
      exactFiguresIn(
        {
          a: 47312,
          b: "47 312 followers",
          c: "72 %",
          d: [48172953],
          e: "6.204.381",
        },
        l3e.served.exact,
      ),
    ).toEqual(["comments", "followers", "posts", "share"]);
    // a route that leaks a handle in a page is caught by the value search of the sweeps
    const leaking = app();
    leaking.addHook("onSend", async (_request, _reply, payload) =>
      typeof payload === "string" && payload.includes('"state":"results"')
        ? `${payload}${typed.handle}`
        : payload,
    );
    const leaked = await postSearch(leaking, l3e.brand, here);
    expect(leaked.statusCode).toBe(200);
    expect(leaksIn(leaked)).toEqual(["creator 0 handle"]);
  });

  it("T1.4: the 400, the 429, the closed switch, the brand not published and a search below k answer without any marker", async () => {
    const server = app();
    const answers = new Map<string, LightMyRequestResponse>();
    // 400: a size of page, a page beyond the cap, a facet outside the base, no filters at all
    for (const [name, body] of [
      ["size", { ...here, pageSize: 50 }],
      ["cap", { ...here, page: 6 }],
      ["facet", { filters: { ...HERE, F12: ["lt_500"] } }],
      ["empty", {}],
    ] as const) {
      const refused = await postSearch(
        server,
        await publishedBrandOf(server),
        body as unknown,
      );
      expect(refused.statusCode, name).toBe(400);
      answers.set(name, refused);
    }
    // below k: four creators of five hold the topic, the same answer as none
    const narrow = await postSearch(server, await publishedBrandOf(server), {
      filters: { ...HERE, F1: "pets" },
    });
    expect(narrow.statusCode, narrow.body).toBe(200);
    expect(narrow.json()).toEqual({ state: "too_narrow" });
    answers.set("below k", narrow);
    // not published: no list
    const draft = await l3e.fx.newMember("advertiser");
    const unpublished = await postSearch(server, draft, here);
    expect(unpublished.json()).toEqual({ state: "brand_not_published" });
    answers.set("not published", unpublished);
    // closed (D38)
    await withSearchSetting(
      l3e.fx,
      "is_open_to_advertisers",
      false,
      async () => {
        const closed = await postSearch(
          server,
          await publishedBrandOf(server),
          here,
        );
        expect(closed.json()).toEqual({ state: "closed" });
        answers.set("closed", closed);
      },
    );
    // 429: the bucket of the account, one search an hour
    const limited = await publishedBrandOf(server);
    await withSearchSetting(
      l3e.fx,
      "rate_limits",
      { perHour: 1, perDay: 200, profileOpensPerDay: 60 },
      async () => {
        expect((await postSearch(server, limited, here)).statusCode).toBe(200);
        const refused = await postSearch(server, limited, here);
        expect(refused.statusCode, refused.body).toBe(429);
        expect(Number(refused.headers["retry-after"])).toBeGreaterThanOrEqual(
          1,
        );
        answers.set("429", refused);
      },
    );
    // a creator, who is no brand, finds the route unknown
    const asCreator = await postSearch(server, l3e.served, here);
    expect(asCreator.statusCode).toBe(404);
    answers.set("creator", asCreator);
    expect([...answers.keys()]).toHaveLength(9);
    for (const [name, answer] of answers) {
      expect(leaksIn(answer), name).toEqual([]);
    }
  });

  it("L2DT-5: the city, the posts, the comments, the share and the followers typed are in no page, in any sort, and every page holds bands", async () => {
    const server = app();
    const pages: Answer[] = [];
    for (const request of servedPages()) {
      const response = await postSearch(server, l3e.brand, request.body);
      expect(response.statusCode, response.body).toBe(200);
      pages.push(response);
    }
    const typed = Object.fromEntries(
      l3e.served.markers.map((marker) => [marker.name, marker.value]),
    );
    // distinctive figures: six digits at least, a city of its own, as the review L2DT-5 asked
    expect(String(l3e.served.exact.posts).length).toBeGreaterThanOrEqual(6);
    expect(String(l3e.served.exact.comments).length).toBeGreaterThanOrEqual(6);
    expect(typed["exact posts"]).toBe(String(l3e.served.exact.posts));
    expect(typed["exact comments"]).toBe(String(l3e.served.exact.comments));
    expect(typed.city).toMatch(/^Quimper[0-9a-f]{10}$/);
    for (const page of pages) {
      expect(leaksIn(page)).toEqual([]);
      expect(exactFiguresIn(JSON.parse(page.body), l3e.served.exact)).toEqual(
        [],
      );
    }
    // the first page does serve the creator, with bands in place of the figures
    const first = JSON.parse(pages[0]?.body ?? "") as {
      cards: { creator: { networks: Record<string, unknown>[] } }[];
    };
    expect(first.cards).toHaveLength(5);
    for (const card of first.cards) {
      for (const line of card.creator.networks) {
        for (const key of [
          "audienceBand",
          "publicationFrequency",
          "commentBand",
        ]) {
          expect(typeof line[key], key).toBe("string");
        }
      }
    }
  });

  it("L2DT-6: the whole router, called with no session at all, serves no marker, and the search answers 401", async () => {
    const result = await sweep(
      app(),
      null,
      sweepIds(),
      [...allMarkers(), ...l3e.brand.markers],
      servedPages(),
    );
    expect(result.findings).toEqual([]);
    expect(result.calls).toBeGreaterThan(result.statuses.size);
    const seen = result.statuses.get(SEARCH) ?? [];
    expect(seen.length).toBeGreaterThan(servedPages().length);
    expect(seen.filter((status) => status !== 401 && status !== 400)).toEqual(
      [],
    );
    expect(seen).toContain(401);
  });

  it("C-1 on the journal: no table of `search` the brand can read holds a marker, the journal of the impressions does hold the creators, out of its reach", async () => {
    const server = app();
    // two searches, so that the journal holds a query and its impressions
    for (const request of servedPages().slice(0, 2)) {
      expect(
        (await postSearch(server, l3e.brand, request.body)).statusCode,
      ).toBe(200);
    }
    const dump = async (onlyReadable: boolean): Promise<string> => {
      const tables = await migration<{ name: string }[]>`
        select c.relname as name
          from pg_class c join pg_namespace n on n.oid = c.relnamespace
         where n.nspname = 'search' and c.relkind in ('r', 'p', 'v', 'm', 'f')
           and (not ${onlyReadable}
                or has_any_column_privilege('influx_advertiser', c.oid, 'select'))
         order by c.relname`;
      const rows: string[] = [];
      for (const table of tables) {
        const lines = await migration<{ line: string }[]>`
          select to_jsonb(t)::text as line from search.${migration(table.name)} t`;
        rows.push(...lines.map((row) => row.line));
      }
      return rows.join("\n");
    };
    const every = await dump(false);
    const readable = await dump(true);
    // the instrument: the base does hold the identifier of every creator served, in the journal
    expect(every).toContain(l3e.served.accountId);
    expect(
      l3e.creators.filter((member) => every.includes(member.accountId)),
    ).toHaveLength(5);
    // and the brand reads none of it, nor any other marker, in any table it can read
    expect(readable).not.toContain(l3e.served.accountId);
    const plain = readable.toLowerCase();
    expect(
      l3e.markers
        .filter((marker) => plain.includes(marker.value.toLowerCase()))
        .map((marker) => marker.name),
    ).toEqual([]);
  });

  /** A brand of its own: the journal and the bucket of one case are no other's. */
  async function publishedBrandOf(server: Server): Promise<PublishedBrand> {
    const made = await publishedBrand(l3e.fx, server);
    l3e.brands.push(made);
    return made;
  }
});

describe("L3F-T1: L3F (commit 09): the profile, its visuals and the shortlists join the sweeps", () => {
  const here = { filters: HERE };
  const UUID_TEXT =
    /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/g;
  type Answer = LightMyRequestResponse;
  type Visual = { id: string; order: number; caption: string | null };
  type Card = { alias: string; visuals: Visual[] } & Record<string, unknown>;
  type Page = { cards: { creator: Card }[] };
  type ListRead = {
    state: string;
    items: { creator: Card; note: string | null }[];
  };
  const profileOf = (alias: string) => `${URL_PROFILES}/${alias}`;
  const visualOf = (alias: string, id: string) =>
    `${URL_PROFILES}/${alias}/visuals/${id}`;
  function approvedAt(index: number): StoredVisual {
    const found = l3f.approved[index];
    if (found === undefined) {
      throw new Error("no approved visual");
    }
    return found;
  }
  const approvedFirst = () => approvedAt(0);
  const approvedSecond = () => approvedAt(1);

  /**
   * The markers of the creators in an answer: by value in every form it may take, and the short ones
   * (under six characters) as plain text outside the identifiers and the base64 of a visual, where a
   * run of digits can come by chance.
   */
  function leaksIn(answer: Answer): string[] {
    const raw = `${answer.body}\n${JSON.stringify(answer.headers)}`;
    const plain = raw
      .toLowerCase()
      .replace(UUID_TEXT, "")
      .replace(/"data":"[^"]*"/, '"data":""');
    const long = (marker: Marker) => marker.value.length >= 6;
    return [
      ...markersIn(raw, [...allMarkers(), ...l3e.markers.filter(long)]),
      ...l3e.markers
        .filter(
          (marker) => !long(marker) || marker.name.endsWith("refused sector"),
        )
        .filter((marker) => plain.includes(marker.value.toLowerCase()))
        .map((marker) => marker.name),
    ];
  }

  /** A brand of its own, its profile published: its buckets and its lists are no other's. */
  async function freshBrand(server: Server): Promise<PublishedBrand> {
    const made = await publishedBrand(l3e.fx, server);
    l3e.brands.push(made);
    return made;
  }

  /** The brand is served the five creators, then holds a list of the first two, a note on the first. */
  async function shortlistOf(
    server: Server,
    brand: PublishedBrand,
  ): Promise<string> {
    expect(
      (await call(server, "POST", URL_SEARCH, brand.session, here)).statusCode,
    ).toBe(200);
    const created = (await through(server, brand, "POST", URL_SHORTLISTS, {
      name: `Selection ${hex(3)}`,
    })) as { shortlist: { id: string } };
    const id = created.shortlist.id;
    for (const member of l3e.creators.slice(0, 2)) {
      await through(
        server,
        brand,
        "PUT",
        `${URL_SHORTLISTS}/${id}/items/${member.alias}`,
      );
    }
    await through(
      server,
      brand,
      "PUT",
      `${URL_SHORTLISTS}/${id}/items/${l3e.creators[0]?.alias}/note`,
      { note: "The note of the brand" },
    );
    return id;
  }

  /** The reads that serve cards and visuals: what the sweeps of the new routes need to reach a 200. */
  function servedReads(listId: string): SweepRequest[] {
    return [
      { method: "POST", url: URL_SEARCH, body: here },
      { method: "GET", url: profileOf(l3f.creator.alias), body: undefined },
      { method: "GET", url: profileOf(l3e.served.alias), body: undefined },
      {
        method: "GET",
        url: visualOf(l3f.creator.alias, approvedFirst().id),
        body: undefined,
      },
      {
        method: "GET",
        url: visualOf(l3f.creator.alias, approvedSecond().id),
        body: undefined,
      },
      { method: "GET", url: URL_SHORTLISTS, body: undefined },
      { method: "GET", url: `${URL_SHORTLISTS}/${listId}`, body: undefined },
    ];
  }

  function sweepIds(listId: string): string[] {
    return [
      l3f.creator.alias,
      l3e.served.alias,
      approvedFirst().id,
      l3f.pending.id,
      listId,
      randomUUID(),
      "x",
    ];
  }

  it("T1.2, T1.1: the routes of 07 and 08 are in the inventory the sweeps walk, and a brand served by them finds no marker in any body or header", async () => {
    const server = app();
    const own = (await sweptRoutes(server))
      .map(routeName)
      .filter((name) => {
        const path = name.split(" ")[1] ?? "";
        return [URL_PROFILES, URL_SHORTLISTS, URL_SELECTION_REQUESTS].some(
          (prefix) => path.startsWith(prefix),
        );
      })
      .sort();
    expect(own).toEqual(
      [
        `GET ${URL_PROFILES}/:alias`,
        `GET ${URL_PROFILES}/:alias/visuals/:visualId`,
        `GET ${URL_SHORTLISTS}`,
        `POST ${URL_SHORTLISTS}`,
        `GET ${URL_SHORTLISTS}/:id`,
        `PUT ${URL_SHORTLISTS}/:id`,
        `DELETE ${URL_SHORTLISTS}/:id`,
        `PUT ${URL_SHORTLISTS}/:id/items/:alias`,
        `DELETE ${URL_SHORTLISTS}/:id/items/:alias`,
        `PUT ${URL_SHORTLISTS}/:id/items/:alias/note`,
        `POST ${URL_SELECTION_REQUESTS}`,
      ].sort(),
    );
    const listId = await shortlistOf(server, l3f.brand);
    const result = await sweep(
      server,
      l3f.brand,
      sweepIds(listId),
      [...allMarkers(), ...l3e.brand.markers, ...l3e.sweepBrand.markers],
      servedReads(listId),
    );
    expect(result.findings).toEqual([]);
    // a sweep that serves nothing proves nothing: the cards, the profiles, the visuals and the list
    // were all read with a 200
    for (const request of servedReads(listId)) {
      expect(
        result.statuses.get(`${request.method} ${request.url}`),
        request.url,
      ).toContain(200);
    }
    for (const name of own) {
      expect(
        (result.statuses.get(name) ?? []).filter((status) => status >= 500),
        name,
      ).toEqual([]);
    }
    expect(statusesOf(result)).toContain(404);
    expect(statusesOf(result)).toContain(400);
  });

  it("L3ES-4: the cards of the search, the profile and the shortlist carry the approved visuals alone, by opaque identifier, never a key, an unapproved caption nor a revised text", async () => {
    const server = app();
    const brand = await freshBrand(server);
    const listId = await shortlistOf(server, brand);
    const alias = l3f.creator.alias;
    const search = await call(server, "POST", URL_SEARCH, brand.session, here);
    const profile = await call(server, "GET", profileOf(alias), brand.session);
    const list = await call(
      server,
      "GET",
      `${URL_SHORTLISTS}/${listId}`,
      brand.session,
    );
    for (const answer of [search, profile, list]) {
      expect(answer.statusCode, answer.body).toBe(200);
    }
    const fromSearch = (search.json() as Page).cards.find(
      (card) => card.creator.alias === alias,
    )?.creator;
    const fromProfile = (profile.json() as { creator: Card }).creator;
    const fromList = (list.json() as ListRead).items.find(
      (item) => item.creator.alias === alias,
    )?.creator;
    // two approved visuals, in their places, with the caption the agent validated: the pending visual
    // is absent, and the second caption is the validated one, not the text revised on it
    const served: Visual[] = [
      { id: approvedFirst().id, order: 1, caption: l3f.validated[0] ?? null },
      { id: approvedSecond().id, order: 2, caption: l3f.validated[1] ?? null },
    ];
    for (const card of [fromSearch, fromProfile, fromList]) {
      expect(card?.visuals).toEqual(served);
    }
    // D110 (0351, C3): the profile is the card, each line with its audience in bands beside it
    expect({
      ...fromProfile,
      networks: (fromProfile.networks as Record<string, unknown>[]).map(
        ({ audience, ...line }) => {
          void audience;
          return line;
        },
      ),
    }).toEqual(fromSearch);
    expect(fromList).toEqual(fromSearch);
    for (const answer of [search, profile, list]) {
      expect(leaksIn(answer), answer.body.slice(0, 80)).toEqual([]);
      expect(answer.body).not.toContain(l3f.pending.id);
      expect(answer.body).not.toContain(l3f.revisedCaption);
      expect(answer.body).not.toContain(l3f.pending.caption);
      const keys = new Set(keysOf(answer.json()));
      expect(
        ["objectKey", "object_key", "signedUrl", "token", "url"].filter((key) =>
          keys.has(key),
        ),
      ).toEqual([]);
    }
    // the markers are real: the base holds the pending visual, its caption, and the revision waiting
    const rows = await migration<
      { id: string; state: string; caption: string | null }[]
    >`
      select id::text, state::text, caption from profiles.portfolio_items
       where account_id = ${l3f.creator.accountId} order by created_at, id`;
    expect(rows.map((row) => [row.id, row.state])).toEqual([
      [approvedFirst().id, "approved"],
      [approvedSecond().id, "approved"],
      [l3f.pending.id, "pending"],
    ]);
    expect(rows[1]?.caption).toBe(l3f.validated[1]);
    expect(rows[2]?.caption).toBe(l3f.pending.caption);
    const [revision] = await migration<{ proposed: string }[]>`
      select proposed_value::text as proposed from profiles.creator_field_revisions
       where account_id = ${l3f.creator.accountId} and status = 'pending_review'`;
    expect(revision?.proposed).toContain(l3f.revisedCaption);
    // and the creator himself reads the caption waiting for review, never a brand
    const own = await call(
      server,
      "GET",
      PORTFOLIO,
      await newSession(l3f.creator.accountId),
    );
    expect(own.statusCode, own.body).toBe(200);
    expect(own.body).toContain(l3f.pending.caption);
    expect(own.body).toContain('"captionPending":true');
  });

  // RUD-06 (0336; modele-archi.md §6 E09-Q2, modele-secu.md S-5): the summaries gain the last addition
  // and up to three thumbnails, read from the same card; the raw payload is searched as above.
  it("RUD-T06.1 (T1): the summaries of a list carry its last addition and its thumbnails, {alias, visualId} alone, the first approved visual of a card, whose bytes the relay serves; no marker, caption, key nor URL", async () => {
    type Summary = {
      id: string;
      lastAddedAt: string | null;
      visuals: { alias: string; visualId: string }[];
    } & Record<string, unknown>;
    const server = app();
    const brand = await freshBrand(server);
    const listId = await shortlistOf(server, brand);
    const lists = await call(server, "GET", URL_SHORTLISTS, brand.session);
    const read = await call(
      server,
      "GET",
      `${URL_SHORTLISTS}/${listId}`,
      brand.session,
    );
    for (const answer of [lists, read]) {
      expect(answer.statusCode, answer.body).toBe(200);
    }
    const summary = (lists.json() as { shortlists: Summary[] }).shortlists.find(
      (entry) => entry.id === listId,
    );
    const listRead = read.json() as {
      shortlist: Summary;
      items: { addedAt: string }[];
    };
    // the second creator, added last, holds the two approved visuals: the first by its order
    expect(summary?.visuals).toEqual([
      { alias: l3f.creator.alias, visualId: approvedFirst().id },
    ]);
    expect(summary?.lastAddedAt).toBe(listRead.items[0]?.addedAt);
    expect(listRead.shortlist).toEqual(summary);
    const thumbnails = JSON.stringify(summary?.visuals);
    for (const caption of l3f.validated) {
      expect(thumbnails).not.toContain(caption);
    }
    for (const answer of [lists, read]) {
      expect(leaksIn(answer), answer.body.slice(0, 80)).toEqual([]);
      expect(answer.body).not.toContain(l3f.pending.id);
      const raw = `${answer.body}\n${JSON.stringify(answer.headers)}`;
      expect(raw).not.toMatch(/:\/\/|supabase|\.webp|storage\/v1|signed/i);
      const keys = new Set(keysOf(answer.json()));
      expect(
        ["objectKey", "object_key", "signedUrl", "token", "url"].filter((key) =>
          keys.has(key),
        ),
      ).toEqual([]);
    }
    // the bytes of a thumbnail go through the relay of the search, a JSON of their own
    const bytes = await call(
      server,
      "GET",
      visualOf(l3f.creator.alias, approvedFirst().id),
      brand.session,
    );
    expect(bytes.statusCode, bytes.body).toBe(200);
    expect(
      Buffer.from((bytes.json() as { data: string }).data, "base64").equals(
        approvedFirst().bytes,
      ),
    ).toBe(true);
  });

  it("T1.5: no URL is emitted, a visual is JSON of its own bytes, and Storage is read for the approved objects alone", async () => {
    const server = app();
    const brand = await freshBrand(server);
    const listId = await shortlistOf(server, brand);
    const alias = l3f.creator.alias;
    storeReads.length = 0;
    const first = await call(
      server,
      "GET",
      visualOf(alias, approvedFirst().id),
      brand.session,
    );
    const second = await call(
      server,
      "GET",
      visualOf(alias, approvedSecond().id),
      brand.session,
    );
    const refused = [
      await call(server, "GET", visualOf(alias, l3f.pending.id), brand.session),
      await call(
        server,
        "GET",
        visualOf(l3e.served.alias, approvedFirst().id),
        brand.session,
      ),
      await call(server, "GET", visualOf(alias, randomUUID()), brand.session),
    ];
    for (const [answer, visual] of [
      [first, approvedFirst()],
      [second, approvedSecond()],
    ] as const) {
      expect(answer.statusCode, answer.body).toBe(200);
      const body = answer.json() as Record<string, unknown>;
      expect(Object.keys(body).sort()).toEqual([
        "byteSize",
        "contentType",
        "data",
        "height",
        "width",
      ]);
      expect(
        Buffer.from(body.data as string, "base64").equals(visual.bytes),
      ).toBe(true);
      for (const name of ["location", "content-location", "link"]) {
        expect(answer.headers[name], name).toBeUndefined();
      }
    }
    for (const answer of refused) {
      expect(answer.statusCode).toBe(404);
    }
    // no address, host, key nor token in any answer that serves a card or a visual
    const others = [
      await call(server, "POST", URL_SEARCH, brand.session, here),
      await call(server, "GET", profileOf(alias), brand.session),
      await call(server, "GET", URL_SHORTLISTS, brand.session),
      await call(server, "GET", `${URL_SHORTLISTS}/${listId}`, brand.session),
    ];
    for (const answer of [first, second, ...refused, ...others]) {
      const raw = `${answer.body}\n${JSON.stringify(answer.headers)}`;
      expect(raw).not.toMatch(/:\/\/|supabase|\.webp|storage\/v1|signed/i);
    }
    // Storage was read twice, for the two approved objects, and for nothing else: not the pending
    // visual, not another creator's object, not an identifier guessed
    expect(storeReads).toEqual([
      `${PORTFOLIO_BUCKET}/${approvedFirst().objectKey}`,
      `${PORTFOLIO_BUCKET}/${approvedSecond().objectKey}`,
    ]);
    // the keys written to Storage are the base's: <account>/<item>.webp, without the file name of origin
    const keys = [...objects.keys()].filter((key) =>
      key.startsWith(`${PORTFOLIO_BUCKET}/${l3f.creator.accountId}/`),
    );
    expect(keys).toHaveLength(3);
    for (const key of keys) {
      expect(key).toMatch(/^portfolio\/[0-9a-f-]{36}\/[0-9a-f-]{36}\.webp$/);
      expect(key).not.toContain(l3f.pending.fileName);
    }
    expect(keys).toContain(`${PORTFOLIO_BUCKET}/${l3f.pending.objectKey}`);
  });

  it("T1.4: the 400, 401, 404, 409 and 429, the closed switch, the brand not published and Storage unavailable answer without any marker", async () => {
    const server = app();
    const brand = await freshBrand(server);
    const listId = await shortlistOf(server, brand);
    const stranger = await freshBrand(server);
    const draft = await l3e.fx.newMember("advertiser");
    const alias = l3f.creator.alias;
    const unknownAlias = await unusedAlias(l3e.fx);
    const answers = new Map<string, [Answer, number]>();
    const note = (name: string, answer: Answer, status: number) =>
      answers.set(name, [answer, status]);
    const unavailable: ObjectStore = {
      write: store.write,
      remove: store.remove,
      read: async () => ({
        ok: false,
        reason: "unavailable",
        status: 503,
        errorCode: null,
      }),
    };
    // 404: an alias unknown or malformed, a visual unapproved, another creator's or unknown, a list
    // unknown or another brand's, an alias never served, a campaign unknown
    note(
      "profile unknown",
      await call(server, "GET", profileOf(unknownAlias), brand.session),
      404,
    );
    note(
      "profile malformed",
      await call(server, "GET", profileOf("0000"), brand.session),
      404,
    );
    note(
      "visual pending",
      await call(server, "GET", visualOf(alias, l3f.pending.id), brand.session),
      404,
    );
    note(
      "visual of another creator",
      await call(
        server,
        "GET",
        visualOf(l3e.served.alias, approvedFirst().id),
        brand.session,
      ),
      404,
    );
    note(
      "list unknown",
      await call(
        server,
        "GET",
        `${URL_SHORTLISTS}/${randomUUID()}`,
        brand.session,
      ),
      404,
    );
    note(
      "list of another brand",
      await call(
        server,
        "GET",
        `${URL_SHORTLISTS}/${listId}`,
        stranger.session,
      ),
      404,
    );
    note(
      "alias never served",
      await call(
        server,
        "PUT",
        `${URL_SHORTLISTS}/${listId}/items/${unknownAlias}`,
        brand.session,
      ),
      404,
    );
    note(
      "campaign unknown",
      await call(server, "POST", URL_SELECTION_REQUESTS, brand.session, {
        filters: HERE,
        campaignId: randomUUID(),
      }),
      404,
    );
    // 400: a name and a note the base refuses, a message too long
    note(
      "name",
      await call(server, "POST", URL_SHORTLISTS, brand.session, {
        name: "   ",
      }),
      400,
    );
    note(
      "note",
      await call(
        server,
        "PUT",
        `${URL_SHORTLISTS}/${listId}/items/${alias}/note`,
        brand.session,
        { note: "   " },
      ),
      400,
    );
    note(
      "message",
      await call(server, "POST", URL_SELECTION_REQUESTS, brand.session, {
        filters: HERE,
        message: "m".repeat(1001),
      }),
      400,
    );
    // 401 and 404: no session; a creator finds the routes unknown
    note("no session", await call(server, "GET", profileOf(alias), null), 401);
    note(
      "no session, lists",
      await call(server, "GET", URL_SHORTLISTS, null),
      401,
    );
    note(
      "creator",
      await call(
        server,
        "GET",
        profileOf(alias),
        await newSession(l3e.served.accountId),
      ),
      404,
    );
    // the states: the brand not published, the switch closed (the request stays possible, RG61)
    note(
      "profile, brand not published",
      await call(server, "GET", profileOf(alias), draft.session),
      200,
    );
    note(
      "lists, brand not published",
      await call(server, "GET", URL_SHORTLISTS, draft.session),
      200,
    );
    await withSearchSetting(
      l3e.fx,
      "is_open_to_advertisers",
      false,
      async () => {
        note(
          "profile, closed",
          await call(server, "GET", profileOf(alias), brand.session),
          200,
        );
        note(
          "visual, closed",
          await call(
            server,
            "GET",
            visualOf(alias, approvedFirst().id),
            brand.session,
          ),
          404,
        );
        note(
          "list, closed",
          await call(
            server,
            "GET",
            `${URL_SHORTLISTS}/${listId}`,
            brand.session,
          ),
          200,
        );
        note(
          "request, closed",
          await call(server, "POST", URL_SELECTION_REQUESTS, brand.session, {
            filters: HERE,
            message: "A request while the switch is closed",
          }),
          200,
        );
      },
    );
    // 429: the opening bucket, the request bucket; 409: the two bounds of the lists
    const limited = await freshBrand(server);
    await withSearchSetting(
      l3e.fx,
      "rate_limits",
      { perHour: 30, perDay: 200, profileOpensPerDay: 1 },
      async () => {
        expect(
          (await call(server, "GET", profileOf(alias), limited.session))
            .statusCode,
        ).toBe(200);
        const refused = await call(
          server,
          "GET",
          profileOf(alias),
          limited.session,
        );
        expect(Number(refused.headers["retry-after"])).toBeGreaterThanOrEqual(
          1,
        );
        note("profile, 429", refused, 429);
      },
    );
    await withSearchSetting(
      l3e.fx,
      "selection_limits",
      { listsPerAccount: 10, itemsPerList: 25, requestsPerDay: 1 },
      async () => {
        const requester = await freshBrand(server);
        expect(
          (
            await call(
              server,
              "POST",
              URL_SELECTION_REQUESTS,
              requester.session,
              { filters: HERE },
            )
          ).statusCode,
        ).toBe(200);
        note(
          "request, 429",
          await call(
            server,
            "POST",
            URL_SELECTION_REQUESTS,
            requester.session,
            { filters: HERE },
          ),
          429,
        );
      },
    );
    await withSearchSetting(
      l3e.fx,
      "selection_limits",
      { listsPerAccount: 1, itemsPerList: 1, requestsPerDay: 5 },
      async () => {
        const holder = await freshBrand(server);
        const id = await shortlistOfOne(server, holder);
        note(
          "shortlist_full",
          await call(
            server,
            "PUT",
            `${URL_SHORTLISTS}/${id}/items/${l3e.creators[1]?.alias}`,
            holder.session,
          ),
          409,
        );
        note(
          "shortlist_limit",
          await call(server, "POST", URL_SHORTLISTS, holder.session, {
            name: "A second list",
          }),
          409,
        );
      },
    );
    // 503: Storage unavailable; the object gone from Storage answers as an unknown address
    const down = app(database, unavailable);
    note(
      "visual, Storage unavailable",
      await call(
        down,
        "GET",
        visualOf(alias, approvedFirst().id),
        brand.session,
      ),
      503,
    );
    const objectKey = `${PORTFOLIO_BUCKET}/${approvedSecond().objectKey}`;
    const bytes = objects.get(objectKey);
    objects.delete(objectKey);
    try {
      note(
        "visual, object gone",
        await call(
          server,
          "GET",
          visualOf(alias, approvedSecond().id),
          brand.session,
        ),
        404,
      );
    } finally {
      if (bytes !== undefined) {
        objects.set(objectKey, bytes);
      }
    }
    expect(answers.size).toBeGreaterThanOrEqual(25);
    expect(new Set([...answers.values()].map(([, status]) => status))).toEqual(
      new Set([200, 400, 401, 404, 409, 429, 503]),
    );
    for (const [name, [answer, status]] of answers) {
      expect(answer.statusCode, `${name}: ${answer.body}`).toBe(status);
      expect(leaksIn(answer), name).toEqual([]);
    }
  });

  /** One list holding one creator, the bounds of the base set by the caller. */
  async function shortlistOfOne(
    server: Server,
    brand: PublishedBrand,
  ): Promise<string> {
    expect(
      (await call(server, "POST", URL_SEARCH, brand.session, here)).statusCode,
    ).toBe(200);
    const created = (await through(server, brand, "POST", URL_SHORTLISTS, {
      name: "One list",
    })) as { shortlist: { id: string } };
    await through(
      server,
      brand,
      "PUT",
      `${URL_SHORTLISTS}/${created.shortlist.id}/items/${l3e.creators[0]?.alias}`,
    );
    return created.shortlist.id;
  }

  it("L2DT-5, RG48: the profile and the shortlist hold bands and codes, no exact figure, no key of RG48 at any depth, and the request echoes nothing of the brand's message", async () => {
    const server = app();
    const brand = await freshBrand(server);
    const listId = await shortlistOf(server, brand);
    const profile = await call(
      server,
      "GET",
      profileOf(l3e.served.alias),
      brand.session,
    );
    const other = await call(
      server,
      "GET",
      profileOf(l3f.creator.alias),
      brand.session,
    );
    const list = await call(
      server,
      "GET",
      `${URL_SHORTLISTS}/${listId}`,
      brand.session,
    );
    const message = `Message of the brand ${letterName(hex(6))}`;
    const request = await call(
      server,
      "POST",
      URL_SELECTION_REQUESTS,
      brand.session,
      { filters: HERE, message },
    );
    for (const answer of [profile, other, list, request]) {
      expect(answer.statusCode, answer.body).toBe(200);
    }
    // the instrument finds a figure in every way a text writes it (as in L3E)
    expect(
      exactFiguresIn({ a: 47312, b: "72 %", c: "6.204.381" }, l3e.served.exact),
    ).toEqual(["comments", "followers", "share"]);
    for (const answer of [profile, other, list]) {
      expect(leaksIn(answer)).toEqual([]);
      expect(exactFiguresIn(answer.json(), l3e.served.exact)).toEqual([]);
      const keys = new Set(keysOf(answer.json()));
      expect(RG48_KEYS.filter((key) => keys.has(key))).toEqual([]);
    }
    // the creator whose figures are distinctive is served as bands and codes
    const card = (profile.json() as { creator: Card }).creator;
    expect(card.mainAudienceShareBand).toBe("50_80");
    for (const line of card.networks as Record<string, unknown>[]) {
      for (const key of [
        "audienceBand",
        "publicationFrequency",
        "commentBand",
      ]) {
        expect(typeof line[key], key).toBe("string");
      }
    }
    // the list holds both, the note is the brand's own
    const read = list.json() as ListRead;
    expect(read.items.map((item) => item.creator.alias).sort()).toEqual(
      [l3e.served.alias, l3f.creator.alias].sort(),
    );
    expect(
      read.items.find((item) => item.creator.alias === l3e.served.alias)?.note,
    ).toBe("The note of the brand");
    // the request answers a state and a deadline, never the message nor the criteria (D46)
    expect(Object.keys(request.json() as object).sort()).toEqual([
      "answerBy",
      "state",
    ]);
    expect(request.body).not.toContain(message);
    expect(leaksIn(request)).toEqual([]);
  });

  it("T1-W witness: a route of 07 or 08 that leaks makes the sweep fail, the cards, the visual, the list and the request alike", async () => {
    const [handle] = l3e.served.markers;
    if (handle === undefined) {
      throw new Error("no marker");
    }
    const leaking = app();
    leaking.addHook("onSend", async (request, _reply, payload) =>
      typeof payload === "string" &&
      payload.startsWith("{") &&
      [URL_PROFILES, URL_SHORTLISTS, URL_SELECTION_REQUESTS].some((prefix) =>
        request.url.startsWith(prefix),
      )
        ? `${payload}${handle.value}`
        : payload,
    );
    // the brand and its list are made on an honest server: the hook breaks the JSON it appends to
    const honestServer = app();
    const brand = await freshBrand(honestServer);
    const listId = await shortlistOf(honestServer, brand);
    const reads: SweepRequest[] = [
      ...servedReads(listId),
      {
        method: "POST",
        url: URL_SELECTION_REQUESTS,
        body: { filters: HERE },
      },
    ];
    const result = await sweep(leaking, brand, [randomUUID()], [handle], reads);
    const caught = result.findings.map((finding) =>
      finding.replace(/ \(\d+\): .*$/, ""),
    );
    for (const request of reads.filter(
      (candidate) => candidate.url !== URL_SEARCH,
    )) {
      expect(caught, request.url).toContain(`${request.method} ${request.url}`);
    }
    // the same reads on the honest server leak nothing: the finding is the hook's
    const honest = app();
    const calm = await freshBrand(honest);
    const calmList = await shortlistOf(honest, calm);
    for (const request of [
      ...servedReads(calmList),
      reads[reads.length - 1] as SweepRequest,
    ]) {
      const answer = await call(
        honest,
        request.method,
        request.url,
        calm.session,
        request.body,
      );
      expect(answer.statusCode, request.url).toBe(200);
      expect(
        valuesFoundIn(`${answer.body}\n${JSON.stringify(answer.headers)}`, [
          handle.value,
        ]),
        request.url,
      ).toEqual([]);
    }
  });
});

describe("L3G-T11: L3G (commit 11): the identified view, queue 9 and the settings join the sweeps", () => {
  const BO_SEARCH = "/v1/bo/creator-search";
  const ENTRIES = "/v1/bo/team-selection/entries";
  const SETTINGS = "/v1/bo/settings/search";
  const PREFILL_OF = (id: string) => `/v1/bo/campaigns/${id}/creator-prefill`;
  const VIEW_ROUTES = [
    `POST ${BO_SEARCH}`,
    "POST /v1/bo/campaigns/:id/creator-prefill",
    `GET ${ENTRIES}`,
    `POST ${ENTRIES}/search`,
    `POST ${ENTRIES}/:id/open`,
    `POST ${ENTRIES}/:id/release`,
    `POST ${ENTRIES}/:id/extend`,
    `POST ${ENTRIES}/:id/close`,
    `POST ${ENTRIES}/:id/close-with-proposal`,
    `GET ${SETTINGS}`,
  ].sort();
  /** What the identified view serves an agent of a creator, by design (D46: never the e-mail nor the references). */
  const SERVED_TO_AN_AGENT = [
    "handle",
    "profile URL",
    "first name",
    "last name",
    "city",
    "account identifier",
  ];
  const NEVER_SERVED_TO_AN_AGENT = [
    "sign-in e-mail",
    "line identifier",
    "public_ref",
  ];

  let kit: ReviewKit;
  let agent: Internal;
  let admin: Internal;
  let requestId: string;

  beforeAll(async () => {
    kit = await openReviewKit();
    agent = await kit.newInternal("agent", "Alix");
    admin = await kit.newInternal("admin", "Dominique");
    const holder = await kit.newBrand();
    const [row] = await kit.fx.migration<{ id: string }[]>`
      insert into search.selection_requests
        (advertiser_account_id, filters, language, message, sla_due_at, created_at)
      values (${holder.accountId}, '{}'::jsonb, 'fr', 'T1 L3G message', now() + interval '1 day', now())
      returning id::text`;
    requestId = row?.id ?? "";
  });

  afterAll(async () => {
    await kit.fx
      .migration`delete from search.selection_requests where id = ${requestId}`;
    const actors = [agent.accountId, admin.accountId];
    await kit.fx.migration.begin(async (tx) => {
      const queries = tx`
        select q.id from search.search_queries q where q.account_id = any(${actors}::uuid[])`;
      await tx`delete from search.impression_reasons where search_query_id in (${queries})`;
      await tx`delete from search.search_impressions where search_query_id in (${queries})`;
      await tx`delete from search.search_queries where account_id = any(${actors}::uuid[])`;
      await tx`delete from search.campaign_prefills where account_id = any(${actors}::uuid[])`;
    });
    await kit.close();
  });

  /** The nine routes, each with real identifiers in its slot (a request, a campaign, a creator) and a valid body. */
  function viewRequests(): SweepRequest[] {
    const ids = [
      requestId,
      l3b.campaignId,
      l3e.served.accountId,
      l3e.served.alias,
      randomUUID(),
    ];
    return [
      { method: "POST", url: BO_SEARCH, body: { filters: HERE } },
      {
        method: "POST",
        url: BO_SEARCH,
        body: { filters: HERE, campaignId: l3b.campaignId },
      },
      { method: "GET", url: ENTRIES, body: undefined },
      { method: "POST", url: `${ENTRIES}/search`, body: {} },
      { method: "GET", url: SETTINGS, body: undefined },
      ...ids.flatMap((id): SweepRequest[] => [
        { method: "POST", url: PREFILL_OF(id), body: undefined },
        { method: "POST", url: `${ENTRIES}/${id}/open`, body: undefined },
        { method: "POST", url: `${ENTRIES}/${id}/release`, body: undefined },
        { method: "POST", url: `${ENTRIES}/${id}/extend`, body: undefined },
        {
          method: "POST",
          url: `${ENTRIES}/${id}/close`,
          body: { reasonCode: "duplicate" },
        },
        {
          method: "POST",
          url: `${ENTRIES}/${id}/close-with-proposal`,
          body: { proposalBatchId: randomUUID() },
        },
      ]),
    ];
  }

  /** The route model of a request of the block: its identifier, whichever slot it fills, becomes `:id`. */
  function modelOf(request: SweepRequest): string {
    return `${request.method} ${request.url}`.replace(
      /\/(?!v1\/|bo\/|campaigns\/entries)[^/]+\/(creator-prefill|open|release|extend|close|close-with-proposal)$/,
      "/:id/$1",
    );
  }

  /** The markers of the five creators of L3E, and of every other creator and brand of the file, in an answer. */
  function leaksIn(raw: string): string[] {
    const plain = raw.toLowerCase();
    return [
      ...markersIn(
        raw,
        l3e.markers.filter((marker) => marker.value.length >= 6),
      ),
      ...l3e.markers
        .filter(
          (marker) =>
            marker.value.length < 6 &&
            plain.includes(marker.value.toLowerCase()),
        )
        .map((marker) => marker.name),
      ...markersIn(raw, allMarkers()),
    ];
  }

  type Walked = {
    findings: string[];
    answers: { name: string; status: number; error: object }[];
  };

  /** The error of an answer without its request identifier (18 T14.4). */
  function shapeOf(response: LightMyRequestResponse): object {
    try {
      const { error } = response.json() as { error?: Record<string, unknown> };
      const shape = { ...error };
      delete shape.requestId;
      return shape;
    } catch {
      // a body that is no JSON (the witness appends a marker to it): nothing to compare
      return {};
    }
  }

  /** Every request, as `who` on the web surface (a fresh session each), or `null` for none; no marker in any answer. */
  async function walkWeb(server: Server, who: Member | null): Promise<Walked> {
    const walked: Walked = { findings: [], answers: [] };
    for (const request of viewRequests()) {
      const response = await call(
        server,
        request.method,
        request.url,
        who === null ? null : await newSession(who.accountId),
        request.body,
      );
      const name = modelOf(request);
      walked.answers.push({
        name,
        status: response.statusCode,
        error: shapeOf(response),
      });
      for (const leak of leaksIn(
        `${response.body}\n${JSON.stringify(response.headers)}`,
      )) {
        walked.findings.push(`${name} (${response.statusCode}): ${leak}`);
      }
    }
    return walked;
  }

  async function unknownWeb(server: Server): Promise<object> {
    const response = await call(
      server,
      "GET",
      "/v1/bo/t1-nothing-here",
      await newSession(sweepingCreator.accountId),
    );
    expect(response.statusCode).toBe(404);
    return shapeOf(response);
  }

  /** The pages of the identified search an agent or an administrator is served, whole. */
  async function identifiedPages(who: Internal): Promise<string> {
    const raws: string[] = [];
    let page: number | null = 1;
    while (page !== null && raws.length < 10) {
      const response = await kit.bo("POST", BO_SEARCH, who.session, {
        filters: HERE,
        page,
      });
      expect(response.statusCode, response.body).toBe(200);
      raws.push(response.body);
      page = (response.json() as { nextPage: number | null }).nextPage;
    }
    return raws.join("\n");
  }

  it("T1.2: the ten routes of the view, queue 9 and the settings are in the inventory the sweeps walk, each with requests to send", async () => {
    const server = app();
    const swept = await sweptRoutes(server);
    const view = swept
      .filter(
        (route) =>
          route.url.startsWith(BO_SEARCH) ||
          route.url.endsWith("/creator-prefill") ||
          route.url.startsWith("/v1/bo/team-selection/") ||
          route.url.startsWith(SETTINGS),
      )
      .map(routeName)
      .sort();
    expect(view).toEqual(VIEW_ROUTES);
    // the sweeps synthesise requests for each of them out of their schemas, never by hand
    for (const route of swept.filter((found) =>
      VIEW_ROUTES.includes(routeName(found)),
    )) {
      expect(
        requestsOf(route, [randomUUID()]).length,
        routeName(route),
      ).toBeGreaterThan(0);
    }
    // and the requests of this block name each of the nine
    expect([...new Set(viewRequests().map(modelOf))].sort()).toEqual(
      VIEW_ROUTES,
    );
  });

  it("T1.1, T1.6: a brand, a published brand and a creator in session meet, on the nine routes and every identifier in their slot, the answer of a route that does not exist and no marker", async () => {
    const server = app();
    const unknown = await unknownWeb(server);
    for (const who of [sweepingBrand, l3e.sweepBrand, sweepingCreator]) {
      const walked = await walkWeb(server, who);
      expect(walked.findings, who.accountId).toEqual([]);
      expect(walked.answers.length).toBeGreaterThan(VIEW_ROUTES.length);
      for (const found of walked.answers) {
        expect(found.status, found.name).toBe(404);
        expect(found.error, found.name).toEqual(unknown);
      }
    }
  });

  it("L2DT-6: without a session, the web surface answers the same 404 and the backoffice 401, to nobody and to a member, with no marker; a route that leaks is caught (T1-W)", async () => {
    const server = app();
    const unknown = await unknownWeb(server);
    const none = await walkWeb(server, null);
    expect(none.findings).toEqual([]);
    for (const found of none.answers) {
      expect(found.status, found.name).toBe(404);
      expect(found.error, found.name).toEqual(unknown);
    }
    // the backoffice's surface: no session, or a member's, is a 401, whoever the member is
    const findings: string[] = [];
    const memberSession = await newSession(sweepingCreator.accountId);
    for (const session of [null, memberSession, l3e.sweepBrand.session]) {
      for (const request of viewRequests()) {
        const response = await kit.bo(
          request.method === "GET" ? "GET" : "POST",
          request.url,
          session,
          request.body as object | undefined,
        );
        // an identifier that is no UUID is refused by the schema, before any session (T14.3 of L2D)
        expect(response.statusCode, modelOf(request)).toBe(
          request.url.includes(`/${l3e.served.alias}/`) ? 400 : 401,
        );
        findings.push(
          ...leaksIn(`${response.body}\n${JSON.stringify(response.headers)}`),
        );
      }
    }
    expect(findings).toEqual([]);
    // T1-W: a server whose backoffice routes append the handle of a creator is caught, route by route
    const [handle] = l3e.served.markers;
    if (handle === undefined) {
      throw new Error("no marker");
    }
    const leaking = app();
    leaking.addHook("onSend", async (request, _reply, payload) =>
      typeof payload === "string" &&
      payload.startsWith("{") &&
      request.url.startsWith("/v1/bo/")
        ? `${payload}${handle.value}`
        : payload,
    );
    const caught = (await walkWeb(leaking, sweepingBrand)).findings.map(
      (finding) => finding.replace(/ \(\d+\): .*$/, ""),
    );
    expect([...new Set(caught)].sort()).toEqual(VIEW_ROUTES);
  });

  it("counter-test, C-1: the agent and the administrator are served the identities (the markers are real) and never the sign-in address nor the references; the base journals them, and no table a brand or a creator can read holds one", async () => {
    const served = [await identifiedPages(agent), await identifiedPages(admin)];
    for (const raw of served) {
      for (const member of l3e.creators) {
        const present = (names: readonly string[]) =>
          member.markers
            .filter((marker) => names.includes(marker.name))
            .filter((marker) => raw.includes(marker.value))
            .map((marker) => marker.name)
            .sort();
        expect(present(SERVED_TO_AN_AGENT), member.alias).toEqual(
          [...SERVED_TO_AN_AGENT].sort(),
        );
        expect(present(NEVER_SERVED_TO_AN_AGENT), member.alias).toEqual([]);
      }
      // the exact figures of the distinctive creator are served to the agent, by design
      expect(raw).toContain("48172953");
      expect(raw).toContain("6204381");
    }
    // the settings and queue 9 carry no marker of a creator either
    for (const [route, who] of [
      [SETTINGS, admin],
      [ENTRIES, agent],
    ] as const) {
      const response = await kit.bo("GET", route, who.session);
      expect(response.statusCode, response.body).toBe(200);
      expect(leaksIn(response.body)).toEqual([]);
    }
    const dump = async (role: string | null): Promise<string> => {
      const tables = await migration<{ schema: string; name: string }[]>`
        select n.nspname as schema, c.relname as name
          from pg_class c join pg_namespace n on n.oid = c.relnamespace
         where n.nspname in ('search', 'matching') and c.relkind in ('r', 'p', 'v', 'm', 'f')
           and (${role}::text is null or has_any_column_privilege(${role}::text, c.oid, 'select'))
         order by 1, 2`;
      const rows: string[] = [];
      for (const table of tables) {
        const lines = await migration<{ line: string }[]>`
          select to_jsonb(t)::text as line
            from ${migration(table.schema)}.${migration(table.name)} t`;
        rows.push(...lines.map((row) => row.line));
      }
      return rows.join("\n");
    };
    // the instrument: the journal does hold the creators the agent was served, nominatively
    const every = await dump(null);
    expect(
      l3e.creators.filter((member) => every.includes(member.accountId)),
    ).toHaveLength(l3e.creators.length);
    for (const role of ["influx_advertiser", "influx_creator"]) {
      const readable = (await dump(role)).toLowerCase();
      expect(readable, role).not.toContain(l3e.served.accountId);
      expect(
        l3e.markers
          .filter((marker) => readable.includes(marker.value.toLowerCase()))
          .map((marker) => marker.name),
        role,
      ).toEqual([]);
    }
  });
});

describe("T1.1, T1.4 every route, called as a brand on the web surface: no marker of a creator, errors included", () => {
  it("finds no marker in any body or header, over 2xx, 400 and 404 answers", async () => {
    const server = app();
    const ids = [
      creator.lineId,
      creator.accountId,
      creator.publicRef,
      randomUUID(),
      "x",
      // L2F: creator L's line, withdrawn badge, contest and queue 6 entry
      ...l2f.ids,
      // L2G: creator G's three visuals, his two entries of queue 2 and his account
      ...l2g.ids,
      // L3B: brand M's campaign, another brand's for the sweeping one (T14)
      l3b.campaignId,
      // L3D: brand P's published campaign, another brand's too
      l3d.campaignId,
    ];
    const result = await sweep(server, sweepingBrand, ids, allMarkers());
    expect(result.findings).toEqual([]);
    // the sweep reached the handlers: successes, refused bodies and unknown objects were all seen
    const statuses = statusesOf(result);
    expect(statuses).toContain(200);
    expect(statuses).toContain(400);
    expect(statuses).toContain(404);
    expect(result.statuses.get("GET /v1/me")).toContain(200);
    expect(result.statuses.get("GET /v1/me/brand-profile")).toContain(200);
    // L3C: the lifecycle doors of a campaign were walked, and answer an unknown or another brand's
    // campaign by the one 404, the same for both (no 5xx, no other status than a refused body or a rule)
    for (const door of ["pause", "resume", "close"]) {
      const seen = result.statuses.get(`POST ${CAMPAIGNS}/:id/${door}`) ?? [];
      expect(seen, door).toContain(404);
      expect(
        seen.filter((status) => ![400, 404, 409, 200].includes(status)),
        door,
      ).toEqual([]);
    }
    // the creator routes answer the brand as unknown, whatever the identifier; a body refused by
    // its schema is refused first, as on every route (the schema runs before the session, EC-L2D-10-1)
    for (const [route, seen] of result.statuses) {
      if (route.includes(PROFILE)) {
        expect(seen, route).toContain(404);
        expect(
          seen.filter((status) => status !== 404 && status !== 400),
          route,
        ).toEqual([]);
      }
    }
    expect(result.calls).toBeGreaterThan(result.statuses.size);
    await expectMarkersStillServedToTheCreator();
  });

  it("answers a 500 provoked on every route, by an error carrying every marker, without any of them", async () => {
    const markers = allMarkers();
    const text = markers.map((marker) => marker.value).join(" ");
    // as a driver error would: the values in the message, the detail and the hint
    const failure = Object.assign(new Error(`database failure near ${text}`), {
      code: "XX000",
      detail: `Key (handle)=(${text}) already exists.`,
      hint: text,
    });
    const failing = {
      role: "influx_app",
      acquire: () => Promise.reject(failure),
      verify: () => Promise.reject(failure),
      destroy: async () => undefined,
      close: async () => undefined,
    } as unknown as ConnectionPool;
    const broken: ApiDatabase = {
      app: failing,
      elevated: { auth: failing, ops: failing },
      logger: database.logger,
    };
    const server = app(broken);
    // a handler that throws the same error itself
    server.get(
      "/v1/me/t1-witness-throws",
      { schema: { response: { 200: z.strictObject({ ok: z.boolean() }) } } },
      async () => {
        throw failure;
      },
    );
    const ids = [creator.lineId, creator.accountId, randomUUID()];
    const result = await sweep(server, sweepingBrand, ids, markers);
    expect(result.findings).toEqual([]);
    const errors = statusesOf(result).filter((status) => status >= 500);
    // the routes of the backoffice answer the web surface 404 by design (T14.1): the 500 is the web routes'
    const webRoutes = [...result.statuses.keys()].filter(
      (route) => !route.includes(" /v1/bo/"),
    );
    expect(errors.length).toBeGreaterThan(webRoutes.length);
    expect(result.statuses.get("GET /v1/me/t1-witness-throws")).toEqual([500]);
    expect(result.statuses.get("GET /v1/me")).toContain(500);
  });
});

describe("T1.6 before the reveal: no contact of the other party, no data of another member", () => {
  it("lets a creator who sweeps every route meet no marker of another creator, nor any contact of a brand", async () => {
    const server = app();
    const ids = [
      creator.lineId,
      creator.accountId,
      creator.publicRef,
      brand.accountId,
      randomUUID(),
      "x",
      ...l2f.ids,
      ...l2g.ids,
      // L3B: brand M's campaign, which no creator reads at L3B
      l3b.campaignId,
      // L3D: brand P's published campaign, which the open campaigns serve
      l3d.campaignId,
    ];
    const result = await sweep(server, sweepingCreator, ids, [
      ...allMarkers(),
      l3d.band,
      ...l3d.served,
    ]);
    // L3D: the title on the card and the record, the brief on the record; nothing else of anyone
    expect(result.findings.sort()).toEqual(
      [
        `GET ${OPEN_CAMPAIGNS} (200): L3D campaign title`,
        `GET ${OPEN_CAMPAIGNS}/:id (200): L3D campaign title`,
        `GET ${OPEN_CAMPAIGNS}/:id (200): L3D campaign brief`,
        // D129 (3): the filtered page serves the same card, the title alone; the sweep sends it three bodies
        `POST ${OPEN_CAMPAIGNS}/search (200): L3D campaign title`,
        `POST ${OPEN_CAMPAIGNS}/search (200): L3D campaign title`,
        `POST ${OPEN_CAMPAIGNS}/search (200): L3D campaign title`,
      ].sort(),
    );
    const statuses = statusesOf(result);
    expect(statuses).toContain(200);
    expect(statuses).toContain(400);
    expect(statuses).toContain(404);
    // the creator's own routes worked, on its own profile
    expect(result.statuses.get(`GET ${PROFILE}`)).toContain(200);
    expect(result.statuses.get(`GET ${NETWORKS}`)).toContain(200);
    // the line of another creator is never reached: the answer of an unknown line
    for (const route of [
      `PATCH ${NETWORKS}/:id`,
      `DELETE ${NETWORKS}/:id`,
      `POST ${NETWORKS}/:id/figures`,
      `PUT ${NETWORKS}/:id/audience`,
      // L2G: nor a visual of another creator (T14)
      `PATCH ${PORTFOLIO}/:id`,
      `DELETE ${PORTFOLIO}/:id`,
      `GET ${PORTFOLIO}/:id/image`,
      // L3B: nor any campaign, a brand's route answering a creator as unknown (T14.3)
      `GET ${CAMPAIGNS}`,
      `GET ${CAMPAIGNS}/:id`,
      `PATCH ${CAMPAIGNS}/:id`,
      `POST ${CAMPAIGNS}/:id/submit`,
      `GET ${CAMPAIGNS}/:id/creator-view`,
    ]) {
      expect(result.statuses.get(route), route).not.toContain(200);
    }
    // and nothing of creator A moved, nor of creator G's visuals
    await expectMarkersStillServedToTheCreator();
    const states = await migration<{ state: string }[]>`
      select state::text from profiles.portfolio_items
       where account_id = ${l2g.creator.accountId} order by created_at, id`;
    expect(states.map((row) => row.state)).toEqual([
      "approved",
      "pending",
      "pending",
    ]);
  });
});

// L4D-02 (0427, l4d/modele.md §3): T1.3 and the "after" of T1.6 at the door of the revealed party,
// for creator A and brand M; their route (GET …/:id/revealed) is in the sweeps since L4D-06. Each case
// runs in a rolled-back transaction of the local superuser: the introduction never outlives it.
const REVEALED_READ =
  "select to_jsonb(r) as party from matching.read_revealed_party($1::uuid) r";

/** The door of the revealed party, as apps/api calls it: its code and its serialised answer. */
async function revealedRead(
  tx: postgres.TransactionSql,
  side: "advertiser" | "creator",
  accountId: string,
  intro: string,
): Promise<{ code: string; text: string }> {
  return actAsMember(
    tx,
    side === "advertiser" ? "influx_advertiser" : "influx_creator",
    { accountId, role: side, aal: "aal1" },
    async () => {
      try {
        const rows = await tx.savepoint((savepoint) =>
          savepoint.unsafe(REVEALED_READ, [intro]),
        );
        return {
          code: "ok",
          text: JSON.stringify(rows.map((row) => row.party as unknown)),
        };
      } catch (error) {
        const found = error as {
          code?: string;
          message?: string;
          detail?: string;
        };
        if (found.code === undefined) throw error;
        return {
          code: found.code,
          text: JSON.stringify({
            message: found.message,
            detail: found.detail,
          }),
        };
      }
    },
  );
}

/** Brand M and creator A, approved and accepted by M; `reveal` lets A accept through its door. */
async function introductionMA(
  tx: postgres.TransactionSql,
): Promise<{ intro: string; reveal: () => Promise<boolean> }> {
  await tx`
    update profiles.creator_public_profiles set status = 'published', published_at = now()
     where account_id = ${creator.accountId} and status <> 'published'`;
  const [row] = await tx<{ id: string }[]>`
    insert into matching.introductions
      (reference, origin, advertiser_account_id, creator_account_id, owner_agent_id,
       advertiser_country_at_intro, creator_country_at_intro, status, sla_due_at, decided_at,
       advertiser_accepted_at, advertiser_terms_version_id)
    values (${`MER-2094-${String(randomInt(0, 999_999)).padStart(6, "0")}`},
            'brand_contact_request', ${brand.accountId}, ${creator.accountId}, ${agentA}, 'FR',
            'FR', 'approved', '2099-01-01T00:00:00Z', now(), now(), ${termsInForce})
    returning id::text`;
  if (row === undefined) throw new Error("no introduction between M and A");
  return {
    intro: row.id,
    reveal: async () => {
      await actAsMember(
        tx,
        "influx_creator",
        { accountId: creator.accountId, role: "creator", aal: "aal1" },
        () =>
          tx`select matching.accept_introduction(${row.id}::uuid, true, ${termsInForce}::uuid) as answer`,
      );
      const [state] = await tx<{ revealed: boolean }[]>`
        select identity_revealed_at is not null as revealed
          from matching.introductions where id = ${row.id}`;
      return state?.revealed === true;
    },
  };
}

describe("T1.3, T1.6 after the reveal (L4D-02, 0427): at the door; the route below (L4D-06)", () => {
  it("T1.3: before the reveal brand M reads nothing of creator A (42501, no marker); after it, A's handle, link, pseudonym and exact follower count appear, never its legal names, contact e-mail, phone, account identifier, sign-in e-mail nor line identifier", async () => {
    const outcome = await inRolledBackTransaction(
      localSuperuser(),
      async (tx) => {
        const { intro, reveal } = await introductionMA(tx);
        const before = await revealedRead(
          tx,
          "advertiser",
          brand.accountId,
          intro,
        );
        const revealed = await reveal();
        const after = await revealedRead(
          tx,
          "advertiser",
          brand.accountId,
          intro,
        );
        return { before, revealed, after };
      },
    );
    expect(outcome.before.code).toBe("42501");
    expect(markersIn(outcome.before.text, creator.markers)).toEqual([]);
    expect(outcome.revealed).toBe(true);
    expect(outcome.after.code).toBe("ok");
    expect(markersIn(outcome.after.text, creator.markers).sort()).toEqual(
      [
        "pseudo (handle)",
        "network URL",
        "pseudonym",
        "exact follower count",
      ].sort(),
    );
    expect(markersIn(outcome.after.text, brand.markers)).toEqual([]);
  });

  it("T1.6 after: creator A reads the first name of brand M's contact person alone, never its contact e-mail, phone or page, sign-in e-mail nor account identifier; before the reveal, nothing (42501)", async () => {
    const outcome = await inRolledBackTransaction(
      localSuperuser(),
      async (tx) => {
        const { intro, reveal } = await introductionMA(tx);
        const before = await revealedRead(
          tx,
          "creator",
          creator.accountId,
          intro,
        );
        const revealed = await reveal();
        const after = await revealedRead(
          tx,
          "creator",
          creator.accountId,
          intro,
        );
        return { before, revealed, after };
      },
    );
    expect(outcome.before.code).toBe("42501");
    expect(outcome.before.text).not.toContain("Camille");
    expect(markersIn(outcome.before.text, brand.markers)).toEqual([]);
    expect(outcome.revealed).toBe(true);
    expect(outcome.after.code).toBe("ok");
    expect(
      (
        JSON.parse(outcome.after.text) as { interlocutor_first_name: unknown }[]
      ).map((row) => row.interlocutor_first_name),
    ).toEqual(["Camille"]);
    expect(markersIn(outcome.after.text, brand.markers)).toEqual([]);
    expect(markersIn(outcome.after.text, creator.markers)).toEqual([]);
  });
});

// L4D-06: the same two cases at the route, on an introduction COMMITTED between brand M and creator A
// (the server reads through its own connections), revealed by A's acceptance through the route and
// removed, with what the doors wrote, before the case ends: no other case of the file sees M and A
// revealed.
const INVITATION_ROUTES = [
  "GET /v1/me/introductions/:id/invitation",
  "POST /v1/me/introductions/:id/acceptance",
  "POST /v1/me/introductions/:id/decline",
  "GET /v1/me/introductions/:id/revealed",
] as const;

/** Removes an introduction of this file and what its reveal wrote (conversation, deal, e-mails). */
async function removeIntroduction(id: string): Promise<void> {
  await localSuperuser().begin(async (tx) => {
    await tx`set local session_replication_role = replica`;
    const conversations = await tx<{ id: string }[]>`
      select id::text from messaging.conversations where introduction_id = ${id}`;
    const conversationIds = conversations.map((row) => row.id);
    await tx`delete from messaging.messages where conversation_id = any(${conversationIds}::uuid[])`;
    await tx`
      delete from messaging.conversation_channel_activity
       where conversation_id = any(${conversationIds}::uuid[])`;
    await tx`
      delete from messaging.conversation_reads where conversation_id = any(${conversationIds}::uuid[])`;
    await tx`
      delete from messaging.conversation_participants
       where conversation_id = any(${conversationIds}::uuid[])`;
    await tx`delete from messaging.conversations where id = any(${conversationIds}::uuid[])`;
    await tx`
      delete from backoffice.ownership_assignments
       where introduction_id = ${id}
          or deal_id in (select d.id from billing.deals d where d.introduction_id = ${id})`;
    await tx`delete from billing.deals where introduction_id = ${id}`;
    const outbox = await tx<{ id: string }[]>`
      select outbox_event_id::text as id from matching.introduction_emails
       where introduction_id = ${id} and outbox_event_id is not null`;
    await tx`delete from matching.introduction_emails where introduction_id = ${id}`;
    await tx`delete from leads.outbox_events where id = any(${outbox.map((row) => row.id)}::bigint[])`;
    await tx`delete from identity.terms_acceptances where introduction_id = ${id}`;
    await tx`delete from matching.interest_submissions where introduction_id = ${id}`;
    await tx`delete from matching.introductions where id = ${id}`;
  });
}

describe("L4E 03, 04: the proposal routes join the sweeps", () => {
  it("T1.2: the panel, the batch, the withdrawal, the renewal and the closure of queue 9 by a batch are in the inventory the sweeps walk, whose 401 for a member is held by proposal-routes", async () => {
    const swept = (await sweptRoutes(app())).map(routeName);
    for (const route of [
      "GET /v1/bo/campaigns/:id/proposal-context",
      "POST /v1/bo/proposals",
      // L4E 04: the withdrawal, the renewal and the closure of queue 9 by a batch
      "POST /v1/bo/introductions/:id/withdraw",
      "POST /v1/bo/introductions/:id/renewal",
      "POST /v1/bo/team-selection/entries/:id/close-with-proposal",
    ]) {
      expect(swept, route).toContain(route);
    }
  });
});

describe("L4F 03: the conversation routes join the sweeps", () => {
  it("T1.2: the list, the frame, a channel's messages, the read cursor and the send are in the inventory the sweeps walk, their secrets held by conversation-routes", async () => {
    const swept = (await sweptRoutes(app())).map(routeName);
    for (const route of [
      "GET /v1/me/conversations",
      "GET /v1/me/conversations/:id",
      "GET /v1/me/conversations/:id/messages",
      "PUT /v1/me/conversations/:id/read",
      "POST /v1/me/conversations/:id/messages",
    ]) {
      expect(swept, route).toContain(route);
    }
  });
});

describe("L4H 06: the report and block routes join the sweeps", () => {
  it("T1.2: the report, the block, its lift and state, the own reports and the reasons are in the inventory the sweeps walk, their 404 and silence held by l4h-report-block-routes", async () => {
    const swept = (await sweptRoutes(app())).map(routeName);
    for (const route of [
      "POST /v1/me/conversations/:id/reports",
      "GET /v1/me/reports",
      "GET /v1/me/safety-reasons",
      "GET /v1/me/conversations/:id/block",
      "POST /v1/me/conversations/:id/block",
      "POST /v1/me/conversations/:id/block/lift",
    ]) {
      expect(swept, route).toContain(route);
    }
  });
});

describe("L4I 03: the document routes of a member join the sweeps", () => {
  it("T1.2: the deposit, the list and the read of a document are in the inventory the sweeps walk, their single 404 and their silence on names held by l4i-document-routes", async () => {
    const swept = (await sweptRoutes(app())).map(routeName);
    for (const route of [
      "PUT /v1/me/conversations/:id/documents",
      "GET /v1/me/conversations/:id/documents",
      "GET /v1/me/documents/:documentId/image",
    ]) {
      expect(swept, route).toContain(route);
    }
  });
});

describe("L4G 06: the gesture, log and ranking routes join the sweeps", () => {
  it("T1.2: the five gestures, the addition of an agent, the reading log and the ranking are in the inventory the sweeps walk", async () => {
    const swept = (await sweptRoutes(app())).map(routeName);
    for (const route of [
      "POST /v1/bo/conversations/:id/pause",
      "POST /v1/bo/conversations/:id/resume",
      "POST /v1/bo/conversations/:id/close",
      "POST /v1/bo/conversations/:id/reopen",
      "POST /v1/bo/conversations/:id/archive",
      "POST /v1/bo/conversations/:id/agents",
      "GET /v1/bo/conversation-reads",
      "GET /v1/bo/conversation-reads/ranking",
    ]) {
      expect(swept, route).toContain(route);
    }
  });
});

describe("L4G 05: the agent's conversation routes join the sweeps", () => {
  it("T1.2: the list, the frame, the activity, the logged read and the agent's send are in the inventory the sweeps walk, whose 401 for a member and contact details are held by agent-conversation-routes", async () => {
    const swept = (await sweptRoutes(app())).map(routeName);
    for (const route of [
      "GET /v1/bo/conversations",
      "GET /v1/bo/conversations/:id",
      "GET /v1/bo/conversations/:id/activity",
      "POST /v1/bo/conversations/:id/reads",
      "POST /v1/bo/conversations/:id/messages",
    ]) {
      expect(swept, route).toContain(route);
    }
  });
});

describe("T1.3, T1.6 after the reveal at the route (L4D-06): GET /v1/me/introductions/:id/revealed", () => {
  it("joins the inventory the sweeps walk, with the invitation and the two acts", async () => {
    const swept = (await sweptRoutes(app())).map(routeName);
    for (const route of INVITATION_ROUTES) {
      expect(swept).toContain(route);
    }
  });

  it("T1.3, T1.6: before the reveal M reads nothing of A (404, no marker) and A's invitation no contact of M; A accepts through the route; then M reads A's handle, link, pseudonym and exact follower count, A the first name of M's contact alone, never a legal name, contact e-mail, phone, page nor identifier", async () => {
    const server = app();
    const [row] = await migration<{ id: string }[]>`
      insert into matching.introductions
        (reference, origin, advertiser_account_id, creator_account_id, owner_agent_id,
         advertiser_country_at_intro, creator_country_at_intro, status, sla_due_at, decided_at,
         advertiser_accepted_at, advertiser_terms_version_id)
      values (${`MER-2094-${String(randomInt(0, 999_999)).padStart(6, "0")}`},
              'brand_contact_request', ${brand.accountId}, ${creator.accountId}, ${agentA}, 'FR',
              'FR', 'approved', '2099-01-01T00:00:00Z', now(), now(), ${termsInForce})
      returning id::text`;
    if (row === undefined) throw new Error("no introduction between M and A");
    const intro = row.id;
    const revealedUrl = `/v1/me/introductions/${intro}/revealed`;
    try {
      const before = await call(
        server,
        "GET",
        revealedUrl,
        await newSession(brand.accountId),
      );
      expect(before.statusCode).toBe(404);
      expect(markersIn(before.body, creator.markers)).toEqual([]);
      const invitation = await call(
        server,
        "GET",
        `/v1/me/introductions/${intro}/invitation`,
        await newSession(creator.accountId),
      );
      expect(invitation.statusCode, invitation.body).toBe(200);
      expect(invitation.body).not.toContain("Camille");
      expect(markersIn(invitation.body, brand.markers)).toEqual([]);
      expect(markersIn(invitation.body, creator.markers)).toEqual([]);

      const acceptance = (await through(
        server,
        creator,
        "POST",
        `/v1/me/introductions/${intro}/acceptance`,
        { confirmed: true, termsVersionId: termsInForce },
      )) as { introduction: { state: string } };
      expect(acceptance.introduction.state).toBe("open");

      const forBrand = await call(
        server,
        "GET",
        revealedUrl,
        await newSession(brand.accountId),
      );
      expect(forBrand.statusCode, forBrand.body).toBe(200);
      expect(markersIn(forBrand.body, creator.markers).sort()).toEqual(
        [
          "pseudo (handle)",
          "network URL",
          "pseudonym",
          "exact follower count",
        ].sort(),
      );
      expect(markersIn(forBrand.body, brand.markers)).toEqual([]);

      const forCreator = await call(
        server,
        "GET",
        revealedUrl,
        await newSession(creator.accountId),
      );
      expect(forCreator.statusCode, forCreator.body).toBe(200);
      expect(
        (forCreator.json() as { revealed: { interlocutorFirstName: unknown } })
          .revealed.interlocutorFirstName,
      ).toBe("Camille");
      expect(markersIn(forCreator.body, brand.markers)).toEqual([]);
      expect(markersIn(forCreator.body, creator.markers)).toEqual([]);
    } finally {
      await removeIntroduction(intro);
    }
  });
});

describe("T1-W witness: a route that leaks makes the sweep fail", () => {
  it("finds the marker served by a route added to the server, which the inventory swept by itself", async () => {
    const server = app();
    const [handle] = creator.markers;
    server.get(
      "/v1/me/t1-witness-leaks",
      {
        schema: { response: { 200: z.strictObject({ handle: z.string() }) } },
      },
      async () => ({ handle: handle?.value ?? "" }),
    );
    const result = await sweep(
      server,
      sweepingBrand,
      [randomUUID()],
      [...creator.markers],
    );
    expect(result.findings).toEqual([
      "GET /v1/me/t1-witness-leaks (200): pseudo (handle)",
    ]);
  });
});

describe("D110 (0350): the audience of every line, its rights (matching-audience-carousel.md C2)", () => {
  it("AC-7: no right of influx_advertiser on the new objects, the derivation executed by nobody, the exact audience still out of the brand's reach", async () => {
    const [rights] = await migration<
      {
        read: boolean;
        derive: boolean;
        networks: boolean;
        executors: string | null;
        exact: boolean;
      }[]
    >`
      select has_function_privilege('influx_advertiser',
               'profiles.creator_line_audiences(uuid)', 'EXECUTE') as read,
             has_function_privilege('influx_advertiser',
               'profiles.refresh_creator_public_line_audience(uuid)', 'EXECUTE') as derive,
             has_table_privilege('influx_advertiser', 'profiles.creator_public_networks',
               'SELECT, INSERT, UPDATE, DELETE')
               or has_any_column_privilege('influx_advertiser', 'profiles.creator_public_networks',
                    'SELECT, INSERT, UPDATE') as networks,
             (select string_agg(a.grantee::regrole::text, ', ')
                from pg_catalog.pg_proc p,
                     aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a
               where p.oid = 'profiles.refresh_creator_public_line_audience(uuid)'::regprocedure
                 and a.privilege_type = 'EXECUTE' and a.grantee <> p.proowner) as executors,
             bool_or(has_table_privilege('influx_advertiser', t, 'SELECT, INSERT, UPDATE, DELETE')
                     or has_any_column_privilege('influx_advertiser', t, 'SELECT, INSERT, UPDATE'))
               as exact
        from unnest(array['profiles.creator_audience_countries', 'profiles.creator_audience_ages',
                          'profiles.creator_audience_genders']) t`;
    expect(rights).toEqual({
      read: false,
      derive: false,
      networks: false,
      executors: null,
      exact: false,
    });
  });

  type LineAudience = {
    mainCountry: string | null;
    mainShareBand: string | null;
    genderBand: string | null;
    bands: { dimension: string; code: string; shareBand: string }[];
  };
  type ProfileLine = {
    networkCode: string;
    isPrimary: boolean;
    audience?: LineAudience | null;
  } & Record<string, unknown>;
  type OpenedCreator = {
    alias: string;
    mainAudienceCountry: string | null;
    mainAudienceShareBand: string | null;
    audienceGenderBand: string | null;
    audienceBands: LineAudience["bands"];
    networks: ProfileLine[];
  };
  /** The keys a line's audience never carries (C3, RG48): no line key, no exact share, at any depth. */
  const FORBIDDEN_LINE_KEYS = [
    "lineKey",
    "socialAccountId",
    "share",
    "sharePercent",
    "percent",
    "audienceShares",
  ];

  /**
   * AC-1: the exact shares of the two lines in a parsed answer, as a number on a leaf or a text with its unit
   * (too short for a search by value, as the share of L3E).
   */
  function lineSharesIn(answer: unknown): number[] {
    const found = new Set<number>();
    for (const leaf of leavesOf(answer)) {
      for (const share of l3e.lines.shares) {
        const written = new RegExp(
          `(?<!\\d)${share}(?:[.,]\\d+)?\\s?(?:%|percent|pour)`,
          "i",
        );
        if (
          (typeof leaf === "number" && leaf === share) ||
          (typeof leaf === "string" && written.test(leaf))
        ) {
          found.add(share);
        }
      }
    }
    return [...found].sort((a, b) => a - b);
  }

  async function openedBy(
    server: Server,
    alias: string,
  ): Promise<{ answer: LightMyRequestResponse; creator: OpenedCreator }> {
    const brand = await publishedBrand(l3e.fx, server);
    l3e.brands.push(brand);
    expect(
      (await postSearch(server, brand, { filters: HERE })).statusCode,
    ).toBe(200);
    const answer = await call(
      server,
      "GET",
      `${URL_PROFILES}/${alias}`,
      brand.session,
    );
    expect(answer.statusCode, answer.body).toBe(200);
    return {
      answer,
      creator: (answer.json() as { creator: OpenedCreator }).creator,
    };
  }

  it("AC-1, AC-3, AC-5: the opened profile serves the bands of every listed line, the main one equal to the creator's fields, no exact share, no key of a line, and the card no audience", async () => {
    const server = app();
    const { answer, creator: opened } = await openedBy(
      server,
      l3e.served.alias,
    );
    expect(opened.networks.map((line) => line.networkCode)).toEqual([
      "instagram",
      "tiktok",
      "youtube",
    ]);
    const [main, tiktok, youtube] = opened.networks;
    // D5: the slide of the main line is the creator's own fields, unchanged
    expect(main?.audience).toEqual({
      mainCountry: opened.mainAudienceCountry,
      mainShareBand: opened.mainAudienceShareBand,
      genderBand: opened.audienceGenderBand,
      bands: opened.audienceBands,
    });
    expect(tiktok?.audience).toEqual(D110_SERVED.tiktok);
    expect(youtube?.audience).toEqual(D110_SERVED.youtube);
    for (const line of opened.networks) {
      expect(Object.keys(line.audience ?? {}).sort()).toEqual([
        "bands",
        "genderBand",
        "mainCountry",
        "mainShareBand",
      ]);
    }
    // AC-1: the instrument finds a share in every form, the answer holds none of them
    expect(lineSharesIn({ a: 67, b: "19 %", c: ["86 percent"] })).toEqual([
      19, 67, 86,
    ]);
    expect(lineSharesIn(answer.json())).toEqual([]);
    expect(exactFiguresIn(answer.json(), l3e.served.exact)).toEqual([]);
    const keys = new Set(keysOf(answer.json()));
    expect(
      [...RG48_KEYS, ...FORBIDDEN_LINE_KEYS].filter((key) => keys.has(key)),
    ).toEqual([]);
    expect(
      markersIn(
        answer.body,
        l3e.markers.filter((m) => m.value.length >= 6),
      ),
    ).toEqual([]);
    // C3: the card of the search holds the same lines, no audience on any of them
    const brand = await publishedBrand(l3e.fx, server);
    l3e.brands.push(brand);
    const page = (
      await postSearch(server, brand, { filters: HERE })
    ).json() as {
      cards: { creator: { alias: string; networks: ProfileLine[] } }[];
    };
    const card = page.cards.find((c) => c.creator.alias === l3e.served.alias);
    expect(card?.creator.networks.map((line) => line.networkCode)).toEqual([
      "instagram",
      "tiktok",
      "youtube",
    ]);
    for (const line of card?.creator.networks ?? []) {
      expect(Object.keys(line)).not.toContain("audience");
    }
    expect(lineSharesIn(page)).toEqual([]);
  });

  it("AC-4, AC-5: a line not listed is not served; listed, it is; a listed line without audience is served null", async () => {
    const server = app();
    const subject = l3e.creators[1];
    if (subject === undefined) {
      throw new Error("no second creator");
    }
    const handle = `d110_hidden_${hex(5)}`;
    const [hidden] = await migration<{ id: string }[]>`
      insert into profiles.creator_social_accounts
        (account_id, network_code, is_primary, handle, profile_url, followers_count,
         posts_last_30_days, avg_comments_per_post, figures_measured_at)
      values (${subject.accountId}, 'twitch', false, ${handle},
              ${`https://twitch.tv/${handle}`}, 7300, 6, 11, now())
      returning id::text`;
    const [empty] = await migration<{ id: string }[]>`
      insert into profiles.creator_social_accounts
        (account_id, network_code, is_primary, handle, profile_url, followers_count,
         posts_last_30_days, avg_comments_per_post, figures_measured_at)
      values (${subject.accountId}, 'pinterest', false, ${`${handle}_p`},
              ${`https://pinterest.com/${handle}_p`}, 7100, 5, 10, now())
      returning id::text`;
    const hiddenId = hidden?.id ?? "";
    const emptyId = empty?.id ?? "";
    const ids = [hiddenId, emptyId];
    try {
      await migration`
        insert into profiles.creator_audience_countries
          (social_account_id, account_id, slot, country_code, share_percent)
        values (${hiddenId}, ${subject.accountId}, 0, 'PM', 88)`;
      await shareLineAudience(migration, hiddenId);
      await migration`
        update profiles.creator_public_networks set listed_at = now()
         where social_account_id = ${emptyId}`;
      const before = await openedBy(server, subject.alias);
      expect(before.creator.networks.map((line) => line.networkCode)).toEqual([
        "instagram",
        "pinterest",
      ]);
      expect(before.creator.networks[1]?.audience).toBeNull();
      expect(before.answer.body).not.toContain('"PM"');
      expect(before.answer.body).not.toContain("twitch");
      expect(before.answer.body).not.toContain(handle);
      await migration`
        update profiles.creator_public_networks set listed_at = now()
         where social_account_id = ${hiddenId}`;
      const after = await openedBy(server, subject.alias);
      const twitch = after.creator.networks.find(
        (line) => line.networkCode === "twitch",
      );
      expect(twitch?.audience).toEqual({
        mainCountry: "PM",
        mainShareBand: "ge_80",
        genderBand: null,
        bands: [],
      });
      expect(after.answer.body).not.toContain(handle);
      // Replaced assertion (tester review F2 of D129): the exact share is searched on the leaves of the whole answer, a
      // number or a text with its unit, never in the raw body, where a visual's UUID may hold « a88b ».
      const leaves = leavesOf(after.answer.json());
      expect(leaves).not.toContain(88);
      expect(
        leaves.filter(
          (leaf) =>
            typeof leaf === "string" &&
            /(?<!\d)88(?:[.,]\d+)?\s?(?:%|percent|pour)/i.test(leaf),
        ),
      ).toEqual([]);
    } finally {
      await migration`
        delete from profiles.creator_social_accounts where id = any(${ids}::uuid[])`;
    }
  });

  it("AC-9: the creator's preview serves, line by line, the bands a brand reads in « before » and his own exact shares in « after »", async () => {
    const server = app();
    const { creator: opened } = await openedBy(server, l3e.served.alias);
    const preview = await call(
      server,
      "GET",
      `${PROFILE}/preview`,
      l3e.served.session,
    );
    expect(preview.statusCode, preview.body).toBe(200);
    const tabs = preview.json() as {
      before: OpenedCreator;
      after: {
        networks: (ProfileLine & {
          audienceShares: { dimension: string; code: string; share: number }[];
        })[];
      };
    };
    expect(tabs.before.networks.map((line) => line.audience)).toEqual(
      opened.networks.map((line) => line.audience),
    );
    expect(lineSharesIn(tabs.before)).toEqual([]);
    const sharesOf = (code: string) =>
      tabs.after.networks
        .find((line) => line.networkCode === code)
        ?.audienceShares.map((row) => row.share)
        .sort((a, b) => a - b);
    const typed = (code: "tiktok" | "youtube") => {
      const audience = D110_AUDIENCE[code];
      return [...audience.countries, ...audience.ages, ...audience.genders]
        .map(([, share]) => share as number)
        .sort((a, b) => a - b);
    };
    expect(sharesOf("tiktok")).toEqual(typed("tiktok"));
    expect(sharesOf("youtube")).toEqual(typed("youtube"));
    expect(tabs.after.networks.map((line) => line.audience)).toEqual(
      tabs.before.networks.map((line) => line.audience),
    );
  });

  it("AC-10: no exact share of a line in the captured logs nor in the journal", async () => {
    const written = l3e.lines.shares.map(
      (share) =>
        new RegExp(`"?share(?:_?percent)?"?\\s*[:=]\\s*${share}(?!\\d)`, "i"),
    );
    const logs = logStreams.map((text) => text()).join("\n");
    expect(written.filter((pattern) => pattern.test(logs))).toEqual([]);
    // the journal of the served creator and of his lines: no share written in a payload
    const subjects = [
      l3e.served.accountId,
      l3e.lines.tiktok,
      l3e.lines.youtube,
    ];
    const [journal] = await migration<{ text: string | null }[]>`
      select string_agg(payload::text, ' ') as text
        from audit.audit_events
       where subject_id = any(${subjects}::uuid[])
          or actor_account_id = ${l3e.served.accountId}`;
    const journalText = journal?.text ?? "";
    expect(written.filter((pattern) => pattern.test(journalText))).toEqual([]);
  });

  it("AC-W witness: a profile route that serves an exact share of a line is caught, the honest one is not", async () => {
    const leaking = app();
    leaking.addHook("onSend", async (request, _reply, payload) =>
      typeof payload === "string" && request.url.startsWith(URL_PROFILES)
        ? payload.replace(
            '"networkCode":"tiktok"',
            '"networkCode":"tiktok","sharePercent":67',
          )
        : payload,
    );
    const leaked = await openedBy(leaking, l3e.served.alias);
    expect(lineSharesIn(leaked.answer.json())).toEqual([67]);
    expect(keysOf(leaked.answer.json())).toContain("sharePercent");
    const honest = await openedBy(app(), l3e.served.alias);
    expect(lineSharesIn(honest.answer.json())).toEqual([]);
  });
});

describe("C-1 (D60): nothing of either party in the logs, the provoked failures included", () => {
  it("finds no marker in any captured stream", () => {
    expect(logStreams.length).toBeGreaterThanOrEqual(6);
    expect(
      logStreams.flatMap((text) => markersIn(text(), allMarkers())),
    ).toEqual([]);
  });
});
