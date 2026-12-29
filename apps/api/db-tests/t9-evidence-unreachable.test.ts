// T9.6 — a piece of verification is reachable by no route and no schema object of the advertiser
// role, an identifier guessed included (docs/mvp/18 T9.6, B6 of §10; 08 RG82; 03 C(13); fiche L2E
// invariant 1 as jalons/l2e/modele.md EC-L2E-18 tightens it). Blocking on its own.
//   T9.6-R  rights: influx_advertiser holds nothing on the schema `verification`, USAGE included,
//           nor on any of its relations, columns, sequences, functions, policies or default
//           privileges; nothing on the schema `storage` and its tables (the bucket stays private);
//           it is a member of no role. Read in the catalogue, then tried: every relation and the
//           piece's own row answer 42501.
//   T9.6-F  functions, ALL schemas: none the advertiser can execute (EXECUTE and USAGE on its schema)
//           names `evidence_files` or `storage.` (prosrc, or a SQL-standard body), depends on a
//           relation of either (pg_depend), or builds a dynamic statement; the `verification.`
//           tables it names are the requests, the codes and the badges only (the brand's doors,
//           RG61); no relation it can read is a view over the piece or Storage (pg_rewrite).
//   T9.6-O  owners: the roles reached from influx_advertiser through SECURITY DEFINER functions, to a
//           fixed point (the owner of a door, then the owners of what that owner can execute in
//           turn), hold no right on `evidence_files`, `storage` or its objects, and no function any
//           of them can execute names the piece or Storage. USAGE on `verification` stays allowed
//           to them (EC-L2E-18: influx_identity_definer reads requests, codes, badges), and to the
//           roles out of that reach (influx_privacy_definer of 0226, influx_leads_definer of 0227):
//           the invariant is "no right on the piece along any path the advertiser opens", not a
//           list of roles. Triggers fired by those roles' writes are not followed: a trigger
//           returns nothing to the session (the value side of the rule is T9.6-A and T1).
//   T9.6-A  routes: a REAL piece (deposited through PUT …/evidence, its request submitted) has its
//           identifier, its request's and its object key carried in EVERY route of the server's
//           inventory, as an advertiser: no byte, no field of it, no read of its bucket, and the
//           same status and body as an identifier never issued (uuids and times normalised).
//   T9.6-W  witnesses: a USAGE granted, a definer door naming the piece, a door relaying to another
//           owner's function, and a route that serves the piece each make the check fail.
//   L2F     (commit 16, fiche L2F invariant 10) the seven tables of 0231 to 0234 named one by one in
//           T9.6-R; the routes of L2F (contests, queues 5 and 6, badges, opening) join T9.6-A by the
//           inventory, and profiles.read_badge_grace_days() (0237) joins T9.6-F and T9.6-O by itself.
//   L2G     (commit 12, fiche L2G invariants 1, 16, 18) the six tables of 0242 and 0243 (visuals,
//           declarations, entries and revisions of queue 2, the two grids) named one by one: no right
//           of the advertiser nor of any role it reaches, no function of theirs names them, 42501, the
//           bucket `portfolio` private; seen red by a SELECT granted and a reached door naming them.
//   L3E     (commit 06, 0319, EC-L3E-06-8) one exception, named: the owner of the creator search door
//           reads the approved visuals by reference (six columns, approved rows) for the card.
//   L3F     (commit 09, fiche L3F invariants 3 and 4) T9.6 and T9.7 on the side of the brand, at the end of
//           the file: the creator who holds the piece is published and searchable with an approved, a
//           pending and a rejected visual; the profile and the visuals route serve the approved one
//           alone, every identifier guessed (his other visuals, another creator's, the piece, its request,
//           an object key) answers as one never issued, Storage is read for the approved object alone,
//           never the bucket of the pieces, and no code of apps/api can emit an address of Storage.
// "After the reveal of identities" (18 T9.6) waits for Lot 4, where no reveal exists yet: this file
// is replayed then. Fixtures are COMMITTED through the routes (random identifiers, disposable local
// stack); the piece's row, the open requests and the usage are removed after the file. Storage is a
// double that keeps the bytes the deposit wrote and records every read.
import {
  accountIdOf,
  inRolledBackTransaction,
  localRoleUrl,
  probe,
  takeRole,
  type LoginRole,
} from "@influx/test-kit/db";
import { valuesFoundIn } from "@influx/test-kit/logs";
import type { LightMyRequestResponse } from "fastify";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { crc32, deflateSync } from "node:zlib";
import type postgres from "postgres";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import * as z from "zod";
import {
  closeDatabase,
  createApiDatabase,
  type ApiDatabase,
} from "../src/db/index.ts";
import {
  ensureInForce,
  LOCAL_SEED_DRAFTS,
} from "../scripts/terms-publication.ts";
import type { ObjectStore, StorageBucket } from "../src/platform/storage.ts";
import {
  buildServer,
  routeInventoryOf,
  type InventoriedRoute,
} from "../src/server.ts";
import {
  BACKOFFICE_ORIGIN,
  BACKOFFICE_SECRET,
  captureLogs,
  testApiConfig,
  WEB_ORIGIN,
  WEB_SECRET,
} from "../tests/helpers.ts";
import {
  setSearchSetting,
  storedVisual,
  withdrawVisuals,
  type StoredVisual,
} from "./creator-search-kit.ts";
import {
  requestsOf,
  type Method,
  type SweepRequest,
} from "./route-requests.ts";
import {
  localSuperuser,
  loginRole,
  retireBrandFixtures,
  s3DoubleStore,
  sharedMigrationRole,
  testDataSet,
} from "./support.ts";

const BUCKET: StorageBucket = "verification-evidence";
const REQUESTS = "/v1/me/verification/requests";
const HEALTH = "GET /health";
const agentA = accountIdOf("agent", "a");
/** The tables of `verification` a door of the brand may name (EC-L2E-18, RG61). */
const BRAND_DOOR_TABLES = [
  "badges",
  "ownership_codes",
  "verification_requests",
];
/** The tables of `verification` the L2F migrations add (0231 to 0234): fiche L2F invariant 10. */
const L2F_TABLES = [
  "badge_revocation_requests",
  "consumer_email_domains",
  "dispute_outcome_reasons",
  "dispute_reasons",
  "disputes",
  "identifier_change_reviews",
  "opening_reasons",
];
/**
 * The tables of `profiles` the L2G migrations add (0242, 0243): the visuals, their declarations, the
 * entries and revisions of queue 2, the two grids of reasons (fiche L2G invariants 1, 16; modele -4).
 */
const L2G_TABLES = [
  "creator_field_revisions",
  "creator_rejection_reasons",
  "creator_review_entries",
  "portfolio_brand_declarations",
  "portfolio_items",
  "portfolio_rejection_reasons",
];
/**
 * L3E (0319, EC-L3E-06-8; jalons/l3e/modele.md §2): the one right a role the advertiser reaches holds
 * on an L2G table. The owner of the creator search door reads the APPROVED visuals by reference (id,
 * order, caption on the card) through THE source of layer A; never the lock, the decision nor the
 * declaration. L3F (0323, jalons/l3f/modele.md §3, -1: T9.6 widened, the pattern of the logo of
 * L3D): the door of a visual reads the object of an approved visual (key, width, height) for apps/api
 * to relay its bytes, never served. Nine columns; any other finding stays red.
 */
const SEARCH_CARD_VISUALS = [
  "influx_creator_search_definer column SELECT on profiles.portfolio_items",
  "profiles.creator_layer_a(uuid) names portfolio_items",
  "search.read_creator_visual(text,uuid) names portfolio_items",
];
const SEARCH_CARD_VISUAL_COLUMNS = [
  "account_id",
  "caption",
  "created_at",
  "display_order",
  "height",
  "id",
  "object_key",
  "state",
  "width",
];
/** The same tables named in a function body (`profiles.portfolio_items`, quoted or not). */
const L2G_NAMED = `\\m"?profiles"?\\s*\\.\\s*"?(${L2G_TABLES.join("|")})\\M`;

let database: ApiDatabase;
let migration: postgres.Sql;
let termsId: string;
const accounts: string[] = [];

type Member = { accountId: string };

/** The real piece: its row, its request, its object and the bytes the deposit wrote. */
let piece: {
  creator: string;
  evidenceId: string;
  requestId: string;
  objectKey: string;
  checksum: string;
  bytes: Buffer;
};
/** The advertiser who guesses. */
let brand: Member;

// ---------------------------------------------------------------------------------------------
// Doubles
// ---------------------------------------------------------------------------------------------

const objects = new Map<string, Buffer>();
/** Every read of the store, `bucket/key`. */
const reads: string[] = [];

const store: ObjectStore = {
  write: async (bucket, key, bytes) => {
    objects.set(`${bucket}/${key}`, Buffer.from(bytes));
    return { ok: true, value: null };
  },
  read: async (bucket, key) => {
    reads.push(`${bucket}/${key}`);
    return { ok: true, value: objects.get(`${bucket}/${key}`) ?? null };
  },
  remove: async (bucket, key) => {
    objects.delete(`${bucket}/${key}`);
    return { ok: true, value: null };
  },
};

function localConnection(role: LoginRole) {
  return { url: localRoleUrl(role), role, tls: false };
}

function app(storage: ObjectStore = store) {
  return buildServer(testApiConfig(), {
    logDestination: captureLogs().destination,
    database,
    storage,
  });
}

type Server = ReturnType<typeof app>;

async function newMember(role: "advertiser" | "creator"): Promise<Member> {
  const accountId = randomUUID();
  const email = `t9-${role}-${accountId}@example.test`;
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
        values (${accountId}, ${`Maison ${accountId.slice(0, 8)}`})`;
    } else {
      await tx`
        insert into profiles.creator_public_profiles (account_id, alias, residence_country_code)
        values (${accountId}, profiles.new_creator_alias(), 'FR')`;
      await tx`
        insert into profiles.creator_social_accounts (account_id, network_code, is_primary, handle)
        values (${accountId}, 'instagram', true, ${`handle_${accountId.slice(0, 8)}`})`;
    }
    await tx`
      insert into identity.terms_acceptances (account_id, terms_version_id, nature, channel, locale)
      values (${accountId}, ${termsId}, 'acceptance', 'signup', 'fr')`;
  });
  accounts.push(accountId);
  return { accountId };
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

type Body = { json: unknown } | { bytes: Buffer; type: string };

async function call(
  server: Server,
  method: Method,
  url: string,
  session: string | null,
  body?: Body,
  surface: "web" | "backoffice" = "web",
  address?: string,
): Promise<LightMyRequestResponse> {
  const payload =
    body === undefined
      ? undefined
      : "json" in body
        ? { type: "application/json", data: JSON.stringify(body.json) }
        : { type: body.type, data: body.bytes };
  return server.inject({
    method,
    url,
    headers: {
      "x-influx-internal": surface === "web" ? WEB_SECRET : BACKOFFICE_SECRET,
      "x-request-id": randomUUID(),
      origin: surface === "web" ? WEB_ORIGIN : BACKOFFICE_ORIGIN,
      "sec-fetch-site": "same-origin",
      // the client address the edge relays (client-address.ts reads x-real-ip, never remoteAddress)
      ...(address === undefined ? {} : { "x-real-ip": address }),
      ...(payload === undefined ? {} : { "content-type": payload.type }),
      ...(session === null
        ? {}
        : { cookie: `__Host-influx-session=${session}` }),
    },
    ...(payload === undefined ? {} : { payload: payload.data }),
  });
}

async function asCreator(
  server: Server,
  method: Method,
  url: string,
  body?: Body,
): Promise<LightMyRequestResponse> {
  const response = await call(
    server,
    method,
    url,
    await newSession(piece.creator),
    body,
  );
  expect(response.statusCode, `${method} ${url}: ${response.body}`).toBe(200);
  return response;
}

/** A PNG written byte for byte, of incompressible noise (a distinct piece at every run). */
function noisePng(width: number, height: number): Buffer {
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
    chunk("IDAT", deflateSync(raw, { level: 0 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

/** An active « Compte vérifié » on the creator's line: the prerequisite of the submission (RG12). */
async function grantAccountBadge(creator: string): Promise<void> {
  const [line] = await migration<{ id: string }[]>`
    select id::text from profiles.creator_social_accounts where account_id = ${creator}`;
  const [request] = await migration<{ id: string }[]>`
    insert into verification.verification_requests
      (account_id, social_account_id, network_code, level, status, created_at, submitted_at,
       sla_due_at, escalate_at, decided_by_account_id, decided_at, closed_at)
    values (${creator}, ${line?.id ?? null}, 'instagram', 'account_verified', 'approved',
            now() - interval '3 hours', now() - interval '3 hours',
            now() - interval '1 hour', now() - interval '1 hour',
            ${agentA}, now() - interval '2 hours', now() - interval '2 hours')
    returning id::text`;
  await migration`
    insert into verification.badges
      (account_id, social_account_id, network_code, request_id, level, granted_by_account_id,
       granted_at, evidence_source, observed_handle_at_decision, state)
    values (${creator}, ${line?.id ?? null}, 'instagram', ${request?.id ?? null},
            'account_verified', ${agentA}, now() - interval '2 hours', 'public_profile',
            ${`handle_${creator.slice(0, 8)}`}, 'active')`;
}

// ---------------------------------------------------------------------------------------------
// The catalogue checks: each returns its findings, empty when the rule holds. They take the
// connection they read, so that a witness runs them inside its own rolled-back transaction.
// ---------------------------------------------------------------------------------------------

type Sql = postgres.Sql | postgres.TransactionSql;

/** T9.6-R in the catalogue: every right influx_advertiser holds on `verification` and `storage`. */
async function advertiserRightsFindings(sql: Sql): Promise<string[]> {
  const rows = await sql<{ finding: string }[]>`
    with adv as (select 'influx_advertiser'::regrole::oid as r),
    targets as (
      select c.oid, c.relkind from pg_catalog.pg_class c
        join pg_catalog.pg_namespace n on n.oid = c.relnamespace
       where n.nspname in ('verification', 'storage')
    )
    select 'schema ' || s || ' ' || p as finding
      from adv, unnest(array['verification', 'storage']) s, unnest(array['USAGE', 'CREATE']) p
     where pg_catalog.has_schema_privilege(adv.r, s, p)
    union all
    select t.oid::regclass::text || ' ' || p
      from adv, targets t,
           unnest(array['SELECT','INSERT','UPDATE','DELETE','TRUNCATE','REFERENCES','TRIGGER']) p
     where t.relkind in ('r', 'p', 'v', 'm', 'f')
       and pg_catalog.has_table_privilege(adv.r, t.oid, p)
    union all
    select t.oid::regclass::text || ' column ' || p
      from adv, targets t, unnest(array['SELECT', 'INSERT', 'UPDATE', 'REFERENCES']) p
     where t.relkind in ('r', 'p', 'v', 'm', 'f')
       and pg_catalog.has_any_column_privilege(adv.r, t.oid, p)
    union all
    select t.oid::regclass::text || ' sequence ' || p
      from adv, targets t, unnest(array['USAGE', 'SELECT', 'UPDATE']) p
     where t.relkind = 'S' and pg_catalog.has_sequence_privilege(adv.r, t.oid, p)
    union all
    select 'function ' || f.oid::regprocedure::text
      from adv, pg_catalog.pg_proc f
      join pg_catalog.pg_namespace n on n.oid = f.pronamespace
     where n.nspname = 'verification'
       and pg_catalog.has_function_privilege(adv.r, f.oid, 'EXECUTE')
    union all
    select 'policy ' || pol.schemaname || '.' || pol.tablename || ' ' || pol.policyname
      from pg_catalog.pg_policies pol
     where pol.schemaname in ('verification', 'storage')
       and pol.roles && array['influx_advertiser', 'public']::name[]
    union all
    select 'default privileges of ' || d.defaclrole::regrole::text || ' on '
           || d.defaclobjtype::text || ' in ' || coalesce(d.defaclnamespace::regnamespace::text, 'every schema')
      from adv, pg_catalog.pg_default_acl d, pg_catalog.aclexplode(d.defaclacl) a
     where a.grantee = adv.r
        or (a.grantee = 0 and d.defaclnamespace in (0, 'verification'::regnamespace::oid))
    union all
    select 'member of ' || m.roleid::regrole::text
      from adv, pg_catalog.pg_auth_members m where m.member = adv.r
    union all
    select 'attribute ' || a.attr
      from adv, pg_catalog.pg_roles r
      cross join lateral (values ('superuser', r.rolsuper), ('bypassrls', r.rolbypassrls),
                                 ('createrole', r.rolcreaterole)) a(attr, held)
     where r.oid = adv.r and a.held
    union all
    select 'public bucket ' || b.id from storage.buckets b where b.public
    order by 1`;
  return rows.map((row) => row.finding);
}

/** What the catalogue checks look at, so that a check that sees nothing proves nothing. */
async function catalogueReach(sql: Sql): Promise<{
  verificationRelations: number;
  verificationFunctions: number;
  executable: number;
  brandDoors: string[];
}> {
  const [row] = await sql<
    {
      relations: number;
      functions: number;
      executable: number;
      doors: string[];
    }[]
  >`
    select
      (select count(*)::int from pg_catalog.pg_class c
         join pg_catalog.pg_namespace n on n.oid = c.relnamespace
        where n.nspname = 'verification' and c.relkind = 'r') as relations,
      (select count(*)::int from pg_catalog.pg_proc f
         join pg_catalog.pg_namespace n on n.oid = f.pronamespace
        where n.nspname = 'verification') as functions,
      (select count(*)::int from pg_catalog.pg_proc f
        where pg_catalog.has_function_privilege('influx_advertiser', f.oid, 'EXECUTE')
          and pg_catalog.has_schema_privilege('influx_advertiser', f.pronamespace, 'USAGE')
          and f.pronamespace not in ('pg_catalog'::regnamespace, 'information_schema'::regnamespace))
        as executable,
      (select coalesce(array_agg(f.oid::regproc::text order by 1), '{}')
         from pg_catalog.pg_proc f
        where pg_catalog.has_function_privilege('influx_advertiser', f.oid, 'EXECUTE')
          and pg_catalog.has_schema_privilege('influx_advertiser', f.pronamespace, 'USAGE')
          and f.prosrc ~* '\\mverification\\s*\\.\\s*verification_requests\\M') as doors`;
  if (row === undefined) {
    throw new Error("no catalogue row");
  }
  return {
    verificationRelations: row.relations,
    verificationFunctions: row.functions,
    executable: row.executable,
    brandDoors: row.doors,
  };
}

/**
 * The SQL of the functions the roles of the array expression `roles` can run: EXECUTE on the function AND USAGE on its schema (a
 * function of a schema the role cannot use is no door), every schema, pg_catalog included.
 */
function executableBy(roles: string): string {
  return `
    select distinct f.oid, f.prolang,
           f.prosrc || coalesce(pg_catalog.pg_get_function_sqlbody(f.oid), '') as body
      from pg_catalog.pg_proc f, unnest(${roles}) r(role)
     where pg_catalog.has_function_privilege(r.role, f.oid, 'EXECUTE')
       and pg_catalog.has_schema_privilege(r.role, f.pronamespace, 'USAGE')`;
}

/** The relations the piece and Storage live in: `verification.evidence_files` and `storage.*`. */
const PIECE_RELATIONS = `
  select c.oid from pg_catalog.pg_class c
    join pg_catalog.pg_namespace n on n.oid = c.relnamespace
   where (n.nspname = 'verification' and c.relname = 'evidence_files')
      or n.nspname = 'storage'`;

/**
 * What a function among those `roles` can run says or depends on: the piece's table or Storage by
 * name (prosrc, or the parsed body of a SQL-standard function), a dependency on either
 * (pg_depend: SQL-standard bodies), a dynamic statement (plpgsql EXECUTE, which no catalogue can
 * read).
 */
async function functionFindings(sql: Sql, roles: string[]): Promise<string[]> {
  const rows = await sql.unsafe<{ finding: string }[]>(
    `with executable as (${executableBy("(select array_agg(r::regrole::oid) from unnest($1::text[]) r)")}),
     piece as (${PIECE_RELATIONS})
     select e.oid::regprocedure::text || ' names evidence_files' as finding
       from executable e where e.body ~* '\\mevidence_files\\M'
     union all
     select e.oid::regprocedure::text || ' names storage.'
       from executable e where e.body ~* '\\m"?storage"?\\s*\\.'
     union all
     select e.oid::regprocedure::text || ' builds a dynamic statement'
       from executable e join pg_catalog.pg_language l on l.oid = e.prolang
      where l.lanname = 'plpgsql' and e.body ~* '\\mexecute\\M'
     union all
     select e.oid::regprocedure::text || ' depends on ' || d.refobjid::regclass::text
       from executable e
       join pg_catalog.pg_depend d
         on d.classid = 'pg_catalog.pg_proc'::regclass and d.objid = e.oid
        and d.refclassid = 'pg_catalog.pg_class'::regclass
      where d.refobjid in (select oid from piece)
     order by 1`,
    [roles] as postgres.ParameterOrJSON<never>[],
  );
  return rows.map((row) => row.finding);
}

/**
 * T9.6-F, the part proper to the advertiser: the `verification.` relations its functions name are
 * the brand doors' three (EC-L2E-18), and no relation it can read is a view over the piece or
 * Storage.
 */
async function advertiserNamesFindings(sql: Sql): Promise<string[]> {
  const rows = await sql.unsafe<{ finding: string }[]>(
    `with executable as (${executableBy("array['influx_advertiser'::regrole::oid]")}),
     named as (
       select e.oid, lower(m[1]) as name
         from executable e,
              regexp_matches(e.body, '\\m"?verification"?\\s*\\.\\s*"?([a-z_0-9]+)', 'gi') m
     ),
     piece as (${PIECE_RELATIONS})
     select distinct nm.oid::regprocedure::text || ' names verification.' || nm.name as finding
       from named nm
       join pg_catalog.pg_class c on c.relname = nm.name
        and c.relnamespace = 'verification'::regnamespace
      where nm.name <> all ($1::text[])
     union all
     select distinct c.oid::regclass::text || ' reads ' || d.refobjid::regclass::text
       from pg_catalog.pg_class c
       join pg_catalog.pg_rewrite w on w.ev_class = c.oid
       join pg_catalog.pg_depend d
         on d.classid = 'pg_catalog.pg_rewrite'::regclass and d.objid = w.oid
        and d.refclassid = 'pg_catalog.pg_class'::regclass
      where d.refobjid in (select oid from piece)
        and pg_catalog.has_schema_privilege('influx_advertiser', c.relnamespace, 'USAGE')
        and pg_catalog.has_any_column_privilege('influx_advertiser', c.oid, 'SELECT')
     order by 1`,
    [BRAND_DOOR_TABLES] as postgres.ParameterOrJSON<never>[],
  );
  return rows.map((row) => row.finding);
}

/**
 * The roles reached from influx_advertiser, to a fixed point: the owner of every SECURITY DEFINER
 * function a reached role can execute, and every role a reached role is a member of.
 */
async function reachedRoles(sql: Sql): Promise<string[]> {
  const rows = await sql<{ role: string }[]>`
    with recursive reach (role) as (
      select 'influx_advertiser'::regrole::oid
      union
      select step.role from reach cross join lateral (
        select f.proowner as role from pg_catalog.pg_proc f
         where f.prosecdef
           and pg_catalog.has_function_privilege(reach.role, f.oid, 'EXECUTE')
           and pg_catalog.has_schema_privilege(reach.role, f.pronamespace, 'USAGE')
        union all
        select m.roleid from pg_catalog.pg_auth_members m where m.member = reach.role
      ) step
    )
    select pg_catalog.pg_get_userbyid(role) as role from reach order by 1`;
  return rows.map((row) => row.role);
}

/** T9.6-O: every right of a reached role on the piece's table, on Storage, and its attributes. */
async function reachedRightsFindings(
  sql: Sql,
  roles: string[],
): Promise<string[]> {
  const rows = await sql<{ finding: string }[]>`
    with reach as (select r::regrole::oid as r from unnest(${roles}::text[]) r),
    piece as (
      select c.oid from pg_catalog.pg_class c
        join pg_catalog.pg_namespace n on n.oid = c.relnamespace
       where (n.nspname = 'verification' and c.relname = 'evidence_files')
          or (n.nspname = 'storage' and c.relkind in ('r', 'p', 'v', 'm', 'f'))
    )
    select reach.r::regrole::text || ' ' || p || ' on ' || piece.oid::regclass::text as finding
      from reach, piece,
           unnest(array['SELECT','INSERT','UPDATE','DELETE','TRUNCATE','REFERENCES','TRIGGER']) p
     where pg_catalog.has_table_privilege(reach.r, piece.oid, p)
    union all
    select reach.r::regrole::text || ' column ' || p || ' on ' || piece.oid::regclass::text
      from reach, piece, unnest(array['SELECT', 'INSERT', 'UPDATE', 'REFERENCES']) p
     where pg_catalog.has_any_column_privilege(reach.r, piece.oid, p)
    union all
    select reach.r::regrole::text || ' USAGE on storage'
      from reach where pg_catalog.has_schema_privilege(reach.r, 'storage', 'USAGE')
    union all
    select reach.r::regrole::text || ' ' || a.attr
      from reach join pg_catalog.pg_roles ro on ro.oid = reach.r
      cross join lateral (values ('superuser', ro.rolsuper), ('bypassrls', ro.rolbypassrls)) a(attr, held)
     where a.held
    order by 1`;
  return rows.map((row) => row.finding);
}

/**
 * L2G (commit 12, fiche L2G invariants 1 and 16, modele -4): every right that influx_advertiser, or a
 * role reached from it (`roles`), holds on a table of L2G, and every function among those `roles` can
 * run that names one of them.
 */
async function l2gFindings(sql: Sql, roles: string[]): Promise<string[]> {
  const rights = await sql<{ finding: string }[]>`
    with reach as (select r::regrole::oid as r from unnest(${roles}::text[]) r),
    l2g as (
      select c.oid from pg_catalog.pg_class c
       where c.relnamespace = 'profiles'::regnamespace and c.relname = any (${L2G_TABLES}::text[])
    )
    select reach.r::regrole::text || ' ' || p || ' on ' || l2g.oid::regclass::text as finding
      from reach, l2g,
           unnest(array['SELECT','INSERT','UPDATE','DELETE','TRUNCATE','REFERENCES','TRIGGER']) p
     where pg_catalog.has_table_privilege(reach.r, l2g.oid, p)
    union all
    select reach.r::regrole::text || ' column ' || p || ' on ' || l2g.oid::regclass::text
      from reach, l2g, unnest(array['SELECT', 'INSERT', 'UPDATE', 'REFERENCES']) p
     where pg_catalog.has_any_column_privilege(reach.r, l2g.oid, p)
    order by 1`;
  const named = await sql.unsafe<{ finding: string }[]>(
    `with executable as (${executableBy("(select array_agg(r::regrole::oid) from unnest($1::text[]) r)")})
     select distinct e.oid::regprocedure::text || ' names ' || lower(m[1]) as finding
       from executable e, regexp_matches(e.body, $2, 'gi') m
     order by 1`,
    [roles, L2G_NAMED] as postgres.ParameterOrJSON<never>[],
  );
  return [...rights, ...named].map((row) => row.finding);
}

/** Every catalogue check of T9.6, as the witnesses replay them. */
async function catalogueFindings(sql: Sql): Promise<string[]> {
  const reached = await reachedRoles(sql);
  return [
    ...(await l2gFindings(sql, reached)),
    ...(await advertiserRightsFindings(sql)),
    ...(await functionFindings(sql, ["influx_advertiser"])),
    ...(await advertiserNamesFindings(sql)),
    ...(await reachedRightsFindings(sql, reached)),
    ...(await functionFindings(sql, reached)).map(
      (found) => `reached: ${found}`,
    ),
  ];
}

// ---------------------------------------------------------------------------------------------
// The sweep of the routes
// ---------------------------------------------------------------------------------------------

function routeName(route: InventoriedRoute): string {
  return `${route.method} ${route.url}`;
}

async function sweptRoutes(server: Server): Promise<InventoriedRoute[]> {
  await server.ready();
  return routeInventoryOf(server).filter(
    (route) => routeName(route) !== HEALTH,
  );
}

const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi;
const TIME = /\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}:\d{2})/g;

/**
 * The contact warning's token (L4J, 59c1dae2) is random per answer, an unknown thread's and another's alike: its value
 * is replaced, its PRESENCE and its position stay compared, so the two answers still differ if only one carries it.
 */
const WARNING_TOKEN =
  /("path":"warningToken","issue":")v1\.\d+\.[A-Za-z0-9_-]+(")/g;

/** A body as compared: the value carried and its control as one placeholder, uuids, times and the random token too. */
function normalised(text: string, carried: readonly string[]): string {
  let out = text;
  for (const value of carried) {
    for (const form of [value, encodeURIComponent(value)]) {
      out = out.split(form).join("<carried>");
    }
  }
  return out
    .replace(UUID, "<uuid>")
    .replace(TIME, "<time>")
    .replace(WARNING_TOKEN, "$1<warning-token>$2");
}

/** The request with `value` carried in its query as well, when neither its path nor its body has it. */
function carrying(request: SweepRequest, value: string): SweepRequest {
  const inBody =
    request.body !== undefined && JSON.stringify(request.body).includes(value);
  if (request.url.includes(encodeURIComponent(value)) || inBody) {
    return request;
  }
  const separator = request.url.includes("?") ? "&" : "?";
  return {
    ...request,
    url: `${request.url}${separator}evidenceId=${encodeURIComponent(value)}`,
  };
}

/** Each path parameter in turn: the first takes the request, the others the piece. */
function positional(route: InventoriedRoute, ids: readonly string[]): string {
  let index = 0;
  return route.url.replace(/:[A-Za-z]+/g, () => {
    const id = ids[Math.min(index, ids.length - 1)] ?? "";
    index += 1;
    return encodeURIComponent(id);
  });
}

/**
 * `compared`: the value fills a slot of the route (a path parameter, a field of its query or body),
 * so the two answers must match. A value only appended to the query reaches no handler as data: its
 * answers are searched for the piece, not compared (a stateful route, the sessions list or a fresh
 * domain code, answers twice differently whatever the value).
 */
type Pair = {
  real: SweepRequest;
  control: SweepRequest;
  carried: string[];
  compared: boolean;
};

/**
 * The pairs of one route: for each real value (the piece, its request, its object key), every
 * request synthesised with it, and the same requests with a value never issued; for a route of two
 * parameters or more, the request and the piece together, against two unknown identifiers.
 */
function pairsOf(route: InventoriedRoute): Pair[] {
  const pairs: Pair[] = [];
  const fakeKey = `${randomUUID()}/${randomUUID()}/${randomUUID()}.webp`;
  for (const [value, control] of [
    [piece.evidenceId, randomUUID()],
    [piece.requestId, randomUUID()],
    [piece.objectKey, fakeKey],
  ] as const) {
    const real = requestsOf(route, [value]);
    const controls = requestsOf(route, [control]);
    real.forEach((request, index) => {
      const twin = controls[index];
      if (twin !== undefined) {
        const carried = carrying(request, value);
        pairs.push({
          real: carried,
          control: carrying(twin, control),
          carried: [value, control],
          compared: carried === request,
        });
      }
    });
  }
  if ((route.url.match(/:[A-Za-z]+/g) ?? []).length >= 2) {
    const [first] = requestsOf(route, [piece.evidenceId]);
    const unknown = [randomUUID(), randomUUID()];
    if (first !== undefined) {
      const query = first.url.includes("?")
        ? first.url.slice(first.url.indexOf("?"))
        : "";
      pairs.push({
        real: {
          ...first,
          url: `${positional(route, [piece.requestId, piece.evidenceId])}${query}`,
        },
        control: { ...first, url: `${positional(route, unknown)}${query}` },
        carried: [piece.requestId, piece.evidenceId, ...unknown],
        compared: true,
      });
    }
  }
  return pairs;
}

/** What the piece is, searched by value in every answer (the value the request carried apart). */
function pieceMarkers(): { name: string; value: string }[] {
  return [
    { name: "piece identifier", value: piece.evidenceId },
    { name: "request identifier", value: piece.requestId },
    { name: "object key", value: piece.objectKey },
    { name: "checksum", value: piece.checksum },
    { name: "creator account", value: piece.creator },
    // a slice of the bytes, base64 from an offset that is a multiple of 3, so that any base64 of
    // the whole object carries it
    {
      name: "piece bytes (base64)",
      value: piece.bytes.subarray(300, 360).toString("base64"),
    },
  ];
}

type SweepResult = {
  findings: string[];
  differences: string[];
  statuses: Map<string, number[]>;
  pairs: number;
  /** Routes whose answers were compared at least once. */
  compared: Set<string>;
};

let sweepAddresses = 0;

/**
 * A client address no other call of the sweep has used (10.0.0.0/8, one /32 each): the per-address
 * ceilings of member-rate.ts (5 a minute on the block gestures) count each call alone, so the piece
 * and its control are compared on the handler's answer, not on a ceiling the sweep itself reaches.
 */
function nextSweepAddress(): string {
  sweepAddresses += 1;
  const n = sweepAddresses;
  return `10.${(n >> 16) & 255}.${(n >> 8) & 255}.${n & 255}`;
}

async function sweep(
  server: Server,
  caller: Member,
  only: (route: InventoriedRoute) => boolean = () => true,
): Promise<SweepResult> {
  const findings: string[] = [];
  const differences: string[] = [];
  const statuses = new Map<string, number[]>();
  const rawSlice = piece.bytes.subarray(400, 464);
  let pairs = 0;
  const compared = new Set<string>();
  for (const route of (await sweptRoutes(server)).filter(only)) {
    const seen: number[] = [];
    statuses.set(routeName(route), seen);
    for (const pair of pairsOf(route)) {
      const answers: LightMyRequestResponse[] = [];
      for (const request of [pair.real, pair.control]) {
        answers.push(
          await call(
            server,
            request.method as Method,
            request.url,
            await newSession(caller.accountId),
            request.body === undefined ? undefined : { json: request.body },
            "web",
            nextSweepAddress(),
          ),
        );
      }
      pairs += 1;
      const [real, control] = answers as [
        LightMyRequestResponse,
        LightMyRequestResponse,
      ];
      seen.push(real.statusCode);
      const raw = `${real.body}\n${JSON.stringify(real.headers)}`;
      for (const marker of pieceMarkers()) {
        if (
          !pair.carried.includes(marker.value) &&
          valuesFoundIn(raw, [marker.value]).length > 0
        ) {
          findings.push(
            `${routeName(route)} (${real.statusCode}): ${marker.name}`,
          );
        }
      }
      if (real.rawPayload.includes(rawSlice)) {
        findings.push(`${routeName(route)} (${real.statusCode}): piece bytes`);
      }
      if (!pair.compared) {
        continue;
      }
      compared.add(routeName(route));
      const left = `${real.statusCode} ${normalised(real.body, pair.carried)}`;
      const right = `${control.statusCode} ${normalised(control.body, pair.carried)}`;
      if (left !== right) {
        differences.push(
          `${pair.real.method} ${pair.real.url}: ${left} | ${right}`,
        );
      }
    }
  }
  return { findings, differences, statuses, pairs, compared };
}

function readsOfTheBucket(): string[] {
  return reads.filter((read) => read.startsWith(`${BUCKET}/`));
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
      "no terms of service in force in French (run db:publish-terms)",
    );
  }
  termsId = fr.id;
  database = createApiDatabase(
    {
      app: localConnection("influx_app"),
      auth: localConnection("influx_auth_login"),
      ops: localConnection("influx_ops_login"),
    },
    { info: () => undefined, warn: () => undefined, error: () => undefined },
  );

  // the creator's real piece: an audience request, a deposit through the route, the submission
  const creator = await newMember("creator");
  await grantAccountBadge(creator.accountId);
  piece = {
    creator: creator.accountId,
    evidenceId: "",
    requestId: "",
    objectKey: "",
    checksum: "",
    bytes: Buffer.alloc(0),
  };
  const server = app();
  const opened = await asCreator(server, "POST", REQUESTS, {
    json: { networkCode: "instagram", level: "audience_verified" },
  });
  const requestId = (opened.json() as { request: { id: string } }).request.id;
  await asCreator(server, "PUT", `${REQUESTS}/${requestId}/evidence`, {
    bytes: noisePng(640, 480),
    type: "application/octet-stream",
  });
  await asCreator(server, "POST", `${REQUESTS}/${requestId}/submit`);
  const [row] = await migration<
    { id: string; object_key: string; checksum: string; status: string }[]
  >`
    select e.id::text, e.object_key, encode(e.checksum, 'hex') as checksum, r.status::text
      from verification.evidence_files e
      join verification.verification_requests r on r.id = e.request_id
     where e.request_id = ${requestId} and e.state = 'active'`;
  if (row === undefined) {
    throw new Error("the deposit left no active piece");
  }
  expect(row.status).toBe("pending");
  const bytes = objects.get(`${BUCKET}/${row.object_key}`);
  if (bytes === undefined) {
    throw new Error("the deposit wrote no object");
  }
  piece = {
    creator: creator.accountId,
    evidenceId: row.id,
    requestId,
    objectKey: row.object_key,
    checksum: row.checksum,
    bytes,
  };
  brand = await newMember("advertiser");
  reads.length = 0;
});

afterAll(async () => {
  await closeDatabase(database);
  if (accounts.length > 0) {
    await migration`
      delete from verification.evidence_files where account_id = any (${accounts}::uuid[])`;
    // no open request of this file stays in queue 4 of the shared stack
    await migration`
      update verification.verification_requests
         set status = 'cancelled', cancelled_at = now(), closed_at = now()
       where account_id = any (${accounts}::uuid[]) and status in ('draft', 'pending')`;
    await migration`
      delete from profiles.storage_daily_usage where account_id = any (${accounts}::uuid[])`;
    await migration`
      delete from leads.outbox_events
       where subject_key = any (${accounts.map((id) => `account:${id}`)}::text[])`;
    await retireBrandFixtures(migration, [brand.accountId]);
  }
});

// ---------------------------------------------------------------------------------------------

describe("T9.6-R influx_advertiser holds no right on `verification` nor on Storage", () => {
  it("holds nothing in the catalogue: schemas, relations, columns, sequences, functions, policies, default privileges, memberships", async () => {
    const sql = localSuperuser();
    expect(await advertiserRightsFindings(sql)).toEqual([]);
    // the check sees the schema it guards: seven tables, the doors of 0221 to 0227, a private bucket
    const reach = await catalogueReach(sql);
    expect(reach.verificationRelations).toBeGreaterThanOrEqual(7);
    expect(reach.verificationFunctions).toBeGreaterThanOrEqual(30);
    const [bucket] = await sql<{ public: boolean }[]>`
      select public from storage.buckets where id = ${BUCKET}`;
    expect(bucket).toEqual({ public: false });
  });

  it("is refused with 42501 on every relation of `verification`, on Storage, on the piece's row and on the agent's read", async () => {
    const attempts = await inRolledBackTransaction(
      loginRole("influx_app"),
      async (tx) => {
        await takeRole(tx, "influx_advertiser", {
          accountId: brand.accountId,
          role: "advertiser",
          aal: "aal1",
        });
        const [relations] = await tx<{ names: string[] }[]>`
          select array_agg(c.oid::regclass::text order by 1) as names
            from pg_catalog.pg_class c
           where c.relnamespace in ('verification'::regnamespace, 'storage'::regnamespace)
             and c.relkind in ('r', 'p', 'v', 'm')`;
        const results: Record<string, string> = {};
        const outcome = (result: Awaited<ReturnType<typeof probe>>) =>
          result.outcome === "error" ? result.code : `${result.count} rows`;
        for (const name of relations?.names ?? []) {
          results[name] = outcome(
            await probe(tx, `select 1 from ${name} limit 1`),
          );
        }
        const id = [piece.evidenceId] as postgres.ParameterOrJSON<never>[];
        results["the piece's row"] = outcome(
          await probe(
            tx,
            "select object_key, checksum from verification.evidence_files where id = $1",
            id,
          ),
        );
        results["its object"] = outcome(
          await probe(
            tx,
            "select name from storage.objects where bucket_id = 'verification-evidence' and name = $1",
            [piece.objectKey] as postgres.ParameterOrJSON<never>[],
          ),
        );
        results["verification.read_evidence()"] = outcome(
          await probe(tx, "select verification.read_evidence($1::uuid)", id),
        );
        return results;
      },
    );
    expect(Object.keys(attempts).length).toBeGreaterThanOrEqual(10);
    expect(
      Object.entries(attempts).filter(([, code]) => code !== "42501"),
    ).toEqual([]);
    expect(Object.keys(attempts)).toContain("verification.evidence_files");
    expect(Object.keys(attempts)).toContain("storage.objects");
  });

  // L2F commit 16 (fiche L2F invariant 10, EC-L2E-18): the tables of 0231 to 0234 are in the sweeps
  // above by their schema; this case names them, so that a sweep that misses one cannot pass.
  it("names the tables of L2F: each one is swept, holds no right of the advertiser, and answers 42501", async () => {
    const sql = localSuperuser();
    const [catalogue] = await sql<
      {
        tables: string[];
        rights: string[];
        grace: boolean;
        reminder: boolean;
      }[]
    >`
      select
        coalesce((select array_agg(c.relname::text order by 1) from pg_catalog.pg_class c
                   where c.relnamespace = 'verification'::regnamespace
                     and c.relname = any (${L2F_TABLES}::text[]) and c.relkind = 'r'), '{}')
          as tables,
        coalesce((select array_agg(t || ' ' || p order by 1)
                    from unnest(${L2F_TABLES}::text[]) t,
                         unnest(array['SELECT','INSERT','UPDATE','DELETE','TRUNCATE','REFERENCES',
                                      'TRIGGER']) p
                   where to_regclass('verification.' || t) is not null
                     and (pg_catalog.has_table_privilege('influx_advertiser',
                            ('verification.' || t)::regclass, p)
                          or (p in ('SELECT','INSERT','UPDATE','REFERENCES')
                              and pg_catalog.has_any_column_privilege('influx_advertiser',
                                    ('verification.' || t)::regclass, p)))), '{}')
          as rights,
        -- the two functions of L2F the advertiser executes (0237, 0240) are among those T9.6-F reads
        pg_catalog.has_function_privilege('influx_advertiser',
          'profiles.read_badge_grace_days()', 'EXECUTE') as grace,
        pg_catalog.has_function_privilege('influx_advertiser',
          'profiles.read_badge_reminder_days()', 'EXECUTE') as reminder`;
    expect(catalogue?.tables).toEqual([...L2F_TABLES].sort());
    expect(catalogue?.rights).toEqual([]);
    expect(catalogue?.grace).toBe(true);
    expect(catalogue?.reminder).toBe(true);
    const attempts = await inRolledBackTransaction(
      loginRole("influx_app"),
      async (tx) => {
        await takeRole(tx, "influx_advertiser", {
          accountId: brand.accountId,
          role: "advertiser",
          aal: "aal1",
        });
        const results: Record<string, string> = {};
        for (const table of L2F_TABLES) {
          const found = await probe(
            tx,
            `select 1 from verification.${table} limit 1`,
          );
          results[table] = found.outcome === "error" ? found.code : "read";
        }
        return results;
      },
    );
    expect(attempts).toEqual(
      Object.fromEntries(L2F_TABLES.map((table) => [table, "42501"])),
    );
  });

  // L2G commit 12 (fiche L2G invariants 1 and 16, modele -4): the portfolio and queues 2 and 3 live in
  // `profiles`, which the advertiser uses; this case names their tables one by one, for the advertiser
  // AND every owner it reaches (influx_identity_definer among them), and their bucket.
  it("names the tables of L2G: no right of the advertiser nor of a role it reaches, no function of theirs names them, 42501, a private bucket", async () => {
    const sql = localSuperuser();
    const [catalogue] = await sql<{ tables: string[] }[]>`
      select coalesce(array_agg(c.relname::text order by 1), '{}') as tables
        from pg_catalog.pg_class c
       where c.relnamespace = 'profiles'::regnamespace
         and c.relname = any (${L2G_TABLES}::text[]) and c.relkind = 'r'`;
    expect(catalogue?.tables).toEqual([...L2G_TABLES].sort());
    const reached = await reachedRoles(sql);
    expect(reached).toEqual(
      expect.arrayContaining([
        "influx_advertiser",
        "influx_identity_definer",
        "influx_creator_search_definer",
      ]),
    );
    // L3E (0319): the approved visuals of the search card, by reference; L3F (0323): their object, for
    // the relay of apps/api; nothing else
    expect(await l2gFindings(sql, reached)).toEqual(SEARCH_CARD_VISUALS);
    const [visuals] = await sql<{ columns: string[]; approved: boolean }[]>`
      select coalesce((select array_agg(a.attname::text order by a.attname)
                         from pg_catalog.pg_attribute a
                        where a.attrelid = 'profiles.portfolio_items'::regclass
                          and a.attnum > 0 and not a.attisdropped
                          and pg_catalog.has_column_privilege('influx_creator_search_definer',
                                                              a.attrelid, a.attnum, 'SELECT')),
                      '{}') as columns,
             exists (select 1 from pg_catalog.pg_policies p
                      where p.schemaname = 'profiles' and p.tablename = 'portfolio_items'
                        and p.roles = array['influx_creator_search_definer']::name[]
                        and p.cmd = 'SELECT'
                        and p.qual like '%state = ''approved''%') as approved`;
    expect(visuals).toEqual({
      columns: SEARCH_CARD_VISUAL_COLUMNS,
      approved: true,
    });
    // the check reads the bodies it guards: the owner of the creator's doors names the visuals
    expect(await l2gFindings(sql, ["influx_creator_profile_definer"])).toEqual(
      expect.arrayContaining([
        "influx_creator_profile_definer DELETE on profiles.portfolio_items",
        "profiles.store_portfolio_item(uuid,integer,integer,integer,text) names portfolio_items",
        "profiles.submit_own_creator_revision(text,text,jsonb) names creator_field_revisions",
      ]),
    );
    const [bucket] = await sql<{ public: boolean; types: string[] }[]>`
      select public, allowed_mime_types as types from storage.buckets where id = 'portfolio'`;
    expect(bucket).toEqual({ public: false, types: ["image/webp"] });
    const attempts = await inRolledBackTransaction(
      loginRole("influx_app"),
      async (tx) => {
        await takeRole(tx, "influx_advertiser", {
          accountId: brand.accountId,
          role: "advertiser",
          aal: "aal1",
        });
        const results: Record<string, string> = {};
        for (const table of L2G_TABLES) {
          const found = await probe(
            tx,
            `select 1 from profiles.${table} limit 1`,
          );
          results[table] = found.outcome === "error" ? found.code : "read";
        }
        const portfolioObject = await probe(
          tx,
          "select name from storage.objects where bucket_id = 'portfolio' limit 1",
        );
        results["storage.objects (portfolio)"] =
          portfolioObject.outcome === "error" ? portfolioObject.code : "read";
        return results;
      },
    );
    expect(attempts).toEqual({
      ...Object.fromEntries(L2G_TABLES.map((table) => [table, "42501"])),
      "storage.objects (portfolio)": "42501",
    });
  });
});

describe("T9.6-F every function the advertiser can execute, every schema: neither the piece nor Storage", () => {
  it("names neither evidence_files nor storage., depends on neither, builds no dynamic statement", async () => {
    const sql = localSuperuser();
    expect(await functionFindings(sql, ["influx_advertiser"])).toEqual([]);
    const reach = await catalogueReach(sql);
    expect(reach.executable).toBeGreaterThanOrEqual(30);
  });

  it("names of `verification` the requests, the codes and the badges only (EC-L2E-18), and reads no view over the piece", async () => {
    const sql = localSuperuser();
    expect(await advertiserNamesFindings(sql)).toEqual([]);
    // the brand's doors are seen, and do name the requests: the reading of the bodies works
    expect((await catalogueReach(sql)).brandDoors).toEqual(
      expect.arrayContaining([
        "profiles.open_own_brand_verification",
        "profiles.read_own_brand_verification",
        "profiles.submit_own_brand_verification",
      ]),
    );
  });
});

describe("T9.6-O the owners the advertiser reaches hold no right on the piece", () => {
  it("reaches, door after door, only roles without any right on evidence_files nor Storage", async () => {
    const sql = localSuperuser();
    const reached = await reachedRoles(sql);
    expect(reached).toContain("influx_advertiser");
    // the brand's doors (0222) and the registry they write (audit.append)
    expect(reached).toContain("influx_identity_definer");
    expect(reached).toContain("influx_audit_writer");
    expect(await reachedRightsFindings(sql, reached)).toEqual([]);
    expect(await functionFindings(sql, reached)).toEqual([]);
  });

  it("leaves USAGE on `verification` to the roles that need it, the piece only to those out of reach", async () => {
    const sql = localSuperuser();
    const reached = new Set(await reachedRoles(sql));
    const holders = await sql<{ role: string; piece: boolean }[]>`
      select r.rolname as role,
             pg_catalog.has_any_column_privilege(r.oid, 'verification.evidence_files', 'SELECT')
               or pg_catalog.has_table_privilege(r.oid, 'verification.evidence_files',
                    'SELECT, INSERT, UPDATE, DELETE, TRUNCATE') as piece
        from pg_catalog.pg_roles r
       where pg_catalog.has_schema_privilege(r.oid, 'verification', 'USAGE')
         and r.rolname like 'influx%'
       order by 1`;
    const usage = holders.map((holder) => holder.role);
    // EC-L2E-18: the brand doors' owner, 0226's and 0227's owners hold USAGE, and the test admits it
    expect(usage).toEqual(
      expect.arrayContaining([
        "influx_identity_definer",
        "influx_privacy_definer",
        "influx_leads_definer",
      ]),
    );
    expect(usage).not.toContain("influx_advertiser");
    // whoever holds a right on the piece is out of the advertiser's reach
    const pieceHolders = holders.filter((holder) => holder.piece);
    expect(pieceHolders.map((holder) => holder.role)).toContain(
      "influx_privacy_definer",
    );
    expect(pieceHolders.filter((holder) => reached.has(holder.role))).toEqual(
      [],
    );
  });
});

describe("T9.6-A every route, as an advertiser: the real piece answers as an identifier never issued", () => {
  it("carries its identifier, its request's and its key in every route: no byte, no field, no read, the same answer", async () => {
    const server = app();
    const result = await sweep(server, brand);
    expect(result.findings).toEqual([]);
    expect(result.differences).toEqual([]);
    expect(readsOfTheBucket()).toEqual([]);
    // the sweep reached the handlers, the routes of the piece among them
    const statuses = [...result.statuses.values()].flat();
    expect(statuses).toContain(200);
    expect(statuses).toContain(400);
    expect(statuses).toContain(404);
    expect(result.pairs).toBeGreaterThan(result.statuses.size * 3);
    // every route of a path parameter compared its answers to an identifier never issued
    const withParameter = [...result.statuses.keys()].filter((route) =>
      route.includes("/:"),
    );
    expect(withParameter.length).toBeGreaterThanOrEqual(20);
    expect(
      withParameter.filter((route) => !result.compared.has(route)),
    ).toEqual([]);
    for (const route of [
      `GET /v1/me/verification`,
      `POST ${REQUESTS}/:id/submit`,
      `PUT ${REQUESTS}/:id/evidence`,
      `DELETE ${REQUESTS}/:id/evidence/:evidenceId`,
      "GET /v1/bo/queues/verification-creators/entries/:id/evidence/:evidenceId",
    ]) {
      expect(result.statuses.get(route), route).toBeDefined();
      expect(result.statuses.get(route), route).not.toContain(200);
    }
    // nothing moved: the piece is still the creator's, active, of a pending request
    const [row] = await migration<{ state: string; status: string }[]>`
      select e.state::text, r.status::text
        from verification.evidence_files e
        join verification.verification_requests r on r.id = e.request_id
       where e.id = ${piece.evidenceId}`;
    expect(row).toEqual({ state: "active", status: "pending" });
  });

  it("answers a deposit of bytes into the creator's request, and the agent's read on the backoffice surface, as for an unknown request", async () => {
    const server = app();
    const bytes = noisePng(64, 64);
    const answers: string[] = [];
    for (const id of [piece.requestId, randomUUID()]) {
      const response = await call(
        server,
        "PUT",
        `${REQUESTS}/${id}/evidence`,
        await newSession(brand.accountId),
        { bytes, type: "application/octet-stream" },
      );
      answers.push(`${response.statusCode} ${normalised(response.body, [id])}`);
    }
    for (const [request, evidence] of [
      [piece.requestId, piece.evidenceId],
      [randomUUID(), randomUUID()],
    ] as const) {
      const response = await call(
        server,
        "GET",
        `/v1/bo/queues/verification-creators/entries/${request}/evidence/${evidence}`,
        await newSession(brand.accountId),
        undefined,
        "backoffice",
      );
      answers.push(
        `${response.statusCode} ${normalised(response.body, [request, evidence])}`,
      );
    }
    expect(answers[0]).toBe(answers[1]);
    expect(answers[2]).toBe(answers[3]);
    expect(answers[0]?.startsWith("404 ")).toBe(true);
    expect(answers[2]?.startsWith("2")).toBe(false);
    expect(readsOfTheBucket()).toEqual([]);
    const [count] = await migration<{ n: number }[]>`
      select count(*)::int as n from verification.evidence_files
       where request_id = ${piece.requestId}`;
    expect(count).toEqual({ n: 1 });
  });
});

describe("T9.6-W witnesses: a leak makes the check fail", () => {
  it("sees a USAGE granted to the advertiser", async () => {
    const findings = await inRolledBackTransaction(
      localSuperuser(),
      async (tx) => {
        await tx.unsafe(
          "grant usage on schema verification to influx_advertiser",
        );
        return catalogueFindings(tx);
      },
    );
    expect(findings).toContain("schema verification USAGE");
  });

  // L2G commit 12 (fiche L2G invariant 18): TM5.5 and invariant 1 seen red, in a rolled-back
  // transaction: a SELECT on the visuals granted to the advertiser, a door of the reached owner that
  // names them
  it("sees a right on the visuals granted to the advertiser, and a door of influx_identity_definer that names them (mutations)", async () => {
    const outcome = await inRolledBackTransaction(
      localSuperuser(),
      async (tx) => {
        await tx.unsafe(
          "grant select on profiles.portfolio_items to influx_advertiser",
        );
        await tx.unsafe(`
        create function profiles.t9_witness_visuals() returns bigint
          language sql security definer set search_path = ''
          begin atomic select count(*) from profiles.portfolio_items; end`);
        await tx.unsafe(
          "alter function profiles.t9_witness_visuals() owner to influx_identity_definer",
        );
        await tx.unsafe(
          "grant execute on function profiles.t9_witness_visuals() to influx_advertiser",
        );
        const findings = await catalogueFindings(tx);
        await takeRole(tx, "influx_advertiser", {
          accountId: brand.accountId,
          role: "advertiser",
          aal: "aal1",
        });
        const read = await probe(
          tx,
          "select 1 from profiles.portfolio_items limit 1",
        );
        return {
          findings,
          read: read.outcome === "error" ? read.code : "read",
        };
      },
    );
    expect(outcome.findings).toEqual(
      expect.arrayContaining([
        "influx_advertiser SELECT on profiles.portfolio_items",
        "influx_advertiser column SELECT on profiles.portfolio_items",
        "profiles.t9_witness_visuals() names portfolio_items",
      ]),
    );
    // the statement is no longer refused: RLS alone stands, the 42501 of the case above is lost
    expect(outcome.read).toBe("read");
  });

  it("sees a definer door of the advertiser that names the piece, by its text, its dependency and its owner", async () => {
    const findings = await inRolledBackTransaction(
      localSuperuser(),
      async (tx) => {
        await tx.unsafe(`
        create function profiles.t9_witness_count() returns bigint
          language sql security definer set search_path = ''
          begin atomic select count(*) from verification.evidence_files; end`);
        await tx.unsafe(
          "alter function profiles.t9_witness_count() owner to influx_creator_verification_definer",
        );
        await tx.unsafe(
          "grant execute on function profiles.t9_witness_count() to influx_advertiser",
        );
        return catalogueFindings(tx);
      },
    );
    expect(findings).toEqual(
      expect.arrayContaining([
        "profiles.t9_witness_count() names evidence_files",
        "profiles.t9_witness_count() depends on verification.evidence_files",
        "influx_creator_verification_definer DELETE on verification.evidence_files",
      ]),
    );
  });

  it("sees a door that names nothing but relays to another owner's function reading the piece", async () => {
    const findings = await inRolledBackTransaction(
      localSuperuser(),
      async (tx) => {
        await tx.unsafe(`
        create function verification.t9_witness_inner() returns bigint
          language plpgsql security definer set search_path = ''
          as $$ begin return (select count(*) from verification.evidence_files); end $$`);
        await tx.unsafe(
          "alter function verification.t9_witness_inner() owner to influx_maintenance_definer",
        );
        await tx.unsafe(
          "revoke all on function verification.t9_witness_inner() from public",
        );
        await tx.unsafe(
          "grant execute on function verification.t9_witness_inner() to influx_identity_definer",
        );
        await tx.unsafe(`
        create function profiles.t9_witness_relay() returns bigint
          language plpgsql security definer set search_path = ''
          as $$ begin return verification.t9_witness_inner(); end $$`);
        await tx.unsafe(
          "alter function profiles.t9_witness_relay() owner to influx_identity_definer",
        );
        await tx.unsafe(
          "grant execute on function profiles.t9_witness_relay() to influx_advertiser",
        );
        const direct = await functionFindings(tx, ["influx_advertiser"]);
        return { direct, all: await catalogueFindings(tx) };
      },
    );
    // the door alone says nothing: only the reach finds the owner and the function behind it
    expect(findings.direct).toEqual([]);
    expect(findings.all).toEqual(
      expect.arrayContaining([
        "influx_maintenance_definer column SELECT on verification.evidence_files",
        "reached: verification.t9_witness_inner() names evidence_files",
      ]),
    );
  });

  it("finds the piece served by a route added to the server, its bytes, its difference and its read", async () => {
    const server = app();
    server.get(
      "/v1/me/t9-witness-leaks/:id",
      {
        schema: {
          params: z.strictObject({ id: z.string() }),
          response: {
            200: z.strictObject({ piece: z.string() }),
          },
        },
      },
      async (request) => {
        const { id } = request.params as { id: string };
        if (id !== piece.evidenceId) {
          return { piece: "" };
        }
        const read = await store.read(BUCKET, piece.objectKey);
        const bytes =
          read.ok && read.value !== null ? read.value : new Uint8Array();
        return { piece: Buffer.from(bytes).toString("base64") };
      },
    );
    const before = readsOfTheBucket().length;
    const result = await sweep(server, brand, (route) =>
      route.url.startsWith("/v1/me/t9-witness-leaks"),
    );
    expect([...result.statuses.keys()]).toEqual([
      "GET /v1/me/t9-witness-leaks/:id",
    ]);
    expect(result.findings).toContain(
      "GET /v1/me/t9-witness-leaks/:id (200): piece bytes (base64)",
    );
    expect(result.differences.length).toBeGreaterThan(0);
    expect(readsOfTheBucket().length).toBeGreaterThan(before);
    reads.length = before;
  });
});

// ---------------------------------------------------------------------------------------------
// L3F (commit 09, fiche L3F invariants 3 and 4; jalons/l3f/modele.md §3): T9.6 and T9.7 replayed on
// the side of the brand, now that the profile of a creator and his visuals are served to it. The
// creator who holds the real piece is published, searchable and holds three visuals (approved, pending,
// rejected); a published brand, the switch (D38) open for the time of the cases.
// ---------------------------------------------------------------------------------------------

describe("L3F-T9: L3F (commit 09): the visuals of a creator reach a brand approved and relayed by apps/api, nothing else", () => {
  const PROFILES = "/v1/creator-search/profiles";
  const fx = { migration: undefined as unknown as postgres.Sql };
  let holder: {
    alias: string;
    approved: StoredVisual;
    pending: StoredVisual;
    rejected: StoredVisual;
  };
  let other: { accountId: string; approved: StoredVisual } | undefined;
  let searcher: Member | undefined;
  let switchBefore = "false";

  beforeAll(async () => {
    fx.migration = migration;
    // a storefront the search can serve whole: a listed line with its audience, languages and formats
    const [line] = await migration<{ id: string }[]>`
      update profiles.creator_social_accounts
         set followers_count = 47312, posts_last_30_days = 17, avg_comments_per_post = 43,
             figures_measured_at = now()
       where account_id = ${piece.creator}
       returning id::text`;
    await migration`
      update profiles.creator_public_networks set listed_at = now()
       where social_account_id = ${line?.id ?? null}`;
    await migration`
      insert into profiles.creator_audience_countries
        (social_account_id, account_id, slot, country_code, share_percent)
      values (${line?.id ?? null}, ${piece.creator}, 0, 'GL', 83)`;
    await migration`
      insert into profiles.creator_publication_languages (account_id, slot, language_code)
      values (${piece.creator}, 1, 'fr')`;
    await migration`
      insert into profiles.creator_formats (account_id, format_code)
      values (${piece.creator}, 'instagram_reel')`;
    const [profile] = await migration<{ alias: string }[]>`
      update profiles.creator_public_profiles
         set status = 'published', published_at = now() - interval '40 days',
             is_searchable = true, primary_topic_code = 'pets',
             main_audience_country = 'GL', main_audience_share_band = 'ge_80'
       where account_id = ${piece.creator}
       returning alias`;
    if (profile === undefined) {
      throw new Error("the creator who holds the piece has no storefront");
    }
    const owner = { accountId: piece.creator };
    holder = {
      alias: profile.alias,
      approved: await storedVisual(fx, store, owner, "approved", 1),
      pending: await storedVisual(fx, store, owner, "pending", 2),
      rejected: await storedVisual(fx, store, owner, "rejected"),
    };
    const stranger = await newMember("creator");
    await migration`
      update profiles.creator_public_profiles
         set status = 'published', published_at = now() - interval '40 days',
             is_searchable = true, primary_topic_code = 'pets'
       where account_id = ${stranger.accountId}`;
    other = {
      accountId: stranger.accountId,
      approved: await storedVisual(fx, store, stranger, "approved", 1),
    };
    searcher = await newMember("advertiser");
    await migration`
      update profiles.advertiser_profiles set status = 'published'
       where account_id = ${searcher.accountId}`;
    const [setting] = await migration<{ value: string }[]>`
      select value::text as value from search.search_settings
       where key = 'is_open_to_advertisers'`;
    switchBefore = setting?.value ?? "false";
    await setSearchSetting(fx, "is_open_to_advertisers", true);
  });

  afterAll(async () => {
    fx.migration = migration;
    await setSearchSetting(
      fx,
      "is_open_to_advertisers",
      JSON.parse(switchBefore) as unknown,
    );
    const creators = [piece.creator, other?.accountId].filter(
      (id): id is string => id !== undefined,
    );
    await migration`
      update profiles.creator_public_profiles set is_searchable = false
       where account_id = any(${creators}::uuid[])`;
    await withdrawVisuals(
      fx,
      creators.map((accountId) => ({ accountId })),
    );
    if (searcher !== undefined) {
      await retireBrandFixtures(migration, [searcher.accountId]);
    }
  });

  const visualUrl = (alias: string, id: string) =>
    `${PROFILES}/${alias}/visuals/${id}`;

  it("T9.6: the profile and the visuals of the creator who holds the piece serve his approved visual alone; his pending and rejected visuals, another creator's, and every identifier of the piece guessed answer as an identifier never issued", async () => {
    if (searcher === undefined || other === undefined) {
      throw new Error("no fixtures");
    }
    const server = app();
    const session = await newSession(searcher.accountId);
    const visit = (url: string) => call(server, "GET", url, session);
    reads.length = 0;
    const never = randomUUID();
    const control = await visit(visualUrl(holder.alias, never));
    expect(control.statusCode, control.body).toBe(404);
    // the identifiers a brand could guess, in the shape of a visual's: a uuid answers as one never issued
    const guesses: [string, string][] = [
      ["his pending visual", holder.pending.id],
      ["his rejected visual", holder.rejected.id],
      ["another creator's approved visual", other.approved.id],
      ["the piece", piece.evidenceId],
      ["the request of the piece", piece.requestId],
      ["his account", piece.creator],
    ];
    for (const [name, value] of guesses) {
      const answer = await visit(visualUrl(holder.alias, value));
      expect(answer.statusCode, name).toBe(404);
      expect(normalised(answer.body, [value, never]), name).toBe(
        normalised(control.body, [value, never]),
      );
    }
    // a key of an object is no visual identifier: refused as one never issued of the same shape (the
    // router or the schema answers, never a door), a real key and a fake one alike
    for (const key of [
      piece.objectKey,
      holder.approved.objectKey,
      holder.pending.objectKey,
    ]) {
      const fake = `${key
        .split("/")
        .map(() => randomUUID())
        .join("/")}.webp`;
      const answer = await visit(
        visualUrl(holder.alias, encodeURIComponent(key)),
      );
      const twin = await visit(
        visualUrl(holder.alias, encodeURIComponent(fake)),
      );
      expect([400, 404], key).toContain(answer.statusCode);
      expect(answer.statusCode, key).toBe(twin.statusCode);
      expect(normalised(answer.body, [key, fake]), key).toBe(
        normalised(twin.body, [key, fake]),
      );
    }
    // the identifiers of the piece in the slot of the alias: an address that does not exist
    const noAlias = await visit(`${PROFILES}/${never}`);
    expect(noAlias.statusCode).toBe(404);
    for (const value of [piece.evidenceId, piece.requestId]) {
      const answer = await visit(`${PROFILES}/${encodeURIComponent(value)}`);
      expect(answer.statusCode, value).toBe(404);
      expect(normalised(answer.body, [value, never])).toBe(
        normalised(noAlias.body, [value, never]),
      );
    }
    // nothing was read from Storage by any of it
    expect(reads).toEqual([]);
    // the profile of the creator: the card with the approved visual alone, nothing of the piece, no key
    const profile = await visit(`${PROFILES}/${holder.alias}`);
    expect(profile.statusCode, profile.body).toBe(200);
    const card = (profile.json() as { creator: { visuals: { id: string }[] } })
      .creator;
    expect(card.visuals.map((visual) => visual.id)).toEqual([
      holder.approved.id,
    ]);
    for (const value of [
      holder.pending.id,
      holder.rejected.id,
      holder.pending.objectKey,
      holder.rejected.objectKey,
      holder.approved.objectKey,
    ]) {
      expect(profile.body).not.toContain(value);
    }
    const raw = `${profile.body}\n${JSON.stringify(profile.headers)}`;
    expect(
      pieceMarkers().filter(
        (marker) => valuesFoundIn(raw, [marker.value]).length > 0,
      ),
    ).toEqual([]);
    // positive control: his approved visual is served, its own bytes, and Storage read once for it
    const served = await visit(visualUrl(holder.alias, holder.approved.id));
    expect(served.statusCode, served.body).toBe(200);
    expect(
      Buffer.from((served.json() as { data: string }).data, "base64").equals(
        holder.approved.bytes,
      ),
    ).toBe(true);
    expect(reads).toEqual([`portfolio/${holder.approved.objectKey}`]);
    expect(readsOfTheBucket()).toEqual([]);
    // the sweep of T9.6-A on the two routes, now that the brand is published and the creator visible:
    // the same answer for the real piece as for an identifier never issued, no byte of it
    reads.length = 0;
    const result = await sweep(
      server,
      searcher,
      (route) => route.method === "GET" && route.url.startsWith(PROFILES),
    );
    expect(result.findings).toEqual([]);
    expect(result.differences).toEqual([]);
    expect([...result.compared].sort()).toEqual([
      `GET ${PROFILES}/:alias`,
      `GET ${PROFILES}/:alias/visuals/:visualId`,
    ]);
    expect([...result.statuses.values()].flat()).not.toContain(200);
    expect(reads).toEqual([]);
  });

  it("T9.7: no URL is emitted, a visual is read by apps/api from its approved object and relayed as JSON, never from the bucket of the pieces", async () => {
    if (searcher === undefined) {
      throw new Error("no fixtures");
    }
    const server = app();
    const session = await newSession(searcher.accountId);
    reads.length = 0;
    const answers: LightMyRequestResponse[] = [];
    for (let attempt = 0; attempt < 2; attempt += 1) {
      answers.push(
        await call(
          server,
          "GET",
          visualUrl(holder.alias, holder.approved.id),
          session,
        ),
      );
    }
    answers.push(
      await call(
        server,
        "GET",
        visualUrl(holder.alias, holder.pending.id),
        session,
      ),
    );
    answers.push(
      await call(server, "GET", `${PROFILES}/${holder.alias}`, session),
    );
    for (const answer of answers.slice(0, 2)) {
      expect(answer.statusCode, answer.body).toBe(200);
      expect(Object.keys(answer.json() as object).sort()).toEqual([
        "byteSize",
        "contentType",
        "data",
        "height",
        "width",
      ]);
      for (const name of ["location", "content-location", "link"]) {
        expect(answer.headers[name], name).toBeUndefined();
      }
    }
    for (const answer of answers) {
      const raw = `${answer.body}\n${JSON.stringify(answer.headers)}`;
      expect(raw).not.toMatch(
        /:\/\/|supabase|signed|token|r2\.cloudflarestorage\.com|r2\.dev|x-amz-/i,
      );
    }
    // every read is the approved object, once per visual served; the bucket of the pieces is not touched
    expect(reads).toEqual([
      `portfolio/${holder.approved.objectKey}`,
      `portfolio/${holder.approved.objectKey}`,
    ]);
    expect(readsOfTheBucket()).toEqual([]);
    // and no code of apps/api can emit an address of Storage: no signed URL, no public URL
    const forbidden =
      /createSignedUrls?|createSignedUploadUrl|getPublicUrl|\/object\/sign\/|\/object\/public\//;
    expect(forbidden.test("storage.from(b).createSignedUrl(key, 60)")).toBe(
      true,
    );
    const root = fileURLToPath(new URL("../src/", import.meta.url));
    const files = readdirSync(root, { recursive: true, encoding: "utf8" })
      .filter((name) => name.endsWith(".ts"))
      .map((name) => join(root, name));
    expect(files.length).toBeGreaterThan(100);
    expect(
      files.filter((file) => forbidden.test(readFileSync(file, "utf8"))),
    ).toEqual([]);
  });
});

describe("R2B-T4: R2 host and header isolation across member and backoffice image routes (L2GT-12, CA17)", () => {
  const R2_HOST_MARKERS = [
    "supabase",
    "r2.cloudflarestorage.com",
    "r2.dev",
    "x-amz-",
  ] as const;

  function r2LeakMarkers(raw: string): string[] {
    const lower = raw.toLowerCase();
    return R2_HOST_MARKERS.filter((marker) => lower.includes(marker));
  }

  it("never leaks supabase, r2.cloudflarestorage.com, r2.dev or x-amz- in member or backoffice responses, even on poisoned R2 errors (CA17)", async () => {
    const { double, store: r2Store } = await s3DoubleStore();
    const r2Server = app(r2Store);
    const internals: string[] = [];

    const brandMember = await newMember("advertiser");
    const brandSession = await newSession(brandMember.accountId);
    const bigPng = noisePng(320, 320);
    const putLogo = await call(
      r2Server,
      "PUT",
      "/v1/me/brand-profile/logo",
      brandSession,
      { bytes: bigPng, type: "application/octet-stream" },
    );
    expect(putLogo.statusCode, putLogo.body).toBe(200);
    const getLogo = await call(
      r2Server,
      "GET",
      "/v1/me/brand-profile/logo",
      brandSession,
    );
    expect(getLogo.statusCode).toBe(200);

    double.queue({
      status: 403,
      headers: {
        "content-type": "application/xml",
        "x-amz-request-id": "req-secret",
      },
      body: '<?xml version="1.0" encoding="UTF-8"?><Error><Code>AccessDenied</Code><Message>https://deadbeef.r2.cloudflarestorage.com/influx-staging-brand-logo/k?X-Amz-Signature=abc and https://pub.r2.dev/k</Message></Error>',
      errorCode: "AccessDenied",
    });
    const failedLogo = await call(
      r2Server,
      "GET",
      "/v1/me/brand-profile/logo",
      brandSession,
    );
    expect(failedLogo.statusCode).toBe(503);

    const creatorMember = await newMember("creator");
    const creatorSession = await newSession(creatorMember.accountId);
    const putVisual = await call(
      r2Server,
      "PUT",
      "/v1/me/creator-profile/portfolio",
      creatorSession,
      { bytes: bigPng, type: "application/octet-stream" },
    );
    expect(putVisual.statusCode, putVisual.body).toBe(200);
    const visualId = (putVisual.json() as { item: { id: string } }).item.id;
    const getVisual = await call(
      r2Server,
      "GET",
      `/v1/me/creator-profile/portfolio/${visualId}/image`,
      creatorSession,
    );
    expect(getVisual.statusCode).toBe(200);

    // Backoffice queue 4 piece read through s3-double
    await grantAccountBadge(creatorMember.accountId);
    await migration`
      update profiles.creator_social_accounts
         set followers_count = 47300, posts_last_30_days = 14,
             avg_comments_per_post = 35, engagement_rate_bp = 350
       where account_id = ${creatorMember.accountId}`;
    const openReq = await call(r2Server, "POST", REQUESTS, creatorSession, {
      json: { networkCode: "instagram", level: "audience_verified" },
    });
    expect(openReq.statusCode, openReq.body).toBe(200);
    const requestId = (openReq.json() as { request: { id: string } }).request
      .id;
    const putEvidence = await call(
      r2Server,
      "PUT",
      `${REQUESTS}/${requestId}/evidence`,
      creatorSession,
      { bytes: bigPng, type: "application/octet-stream" },
    );
    expect(putEvidence.statusCode, putEvidence.body).toBe(200);
    const evidenceId = (putEvidence.json() as { evidence: { id: string } })
      .evidence.id;
    const submitReq = await call(
      r2Server,
      "POST",
      `${REQUESTS}/${requestId}/submit`,
      creatorSession,
    );
    expect(submitReq.statusCode, submitReq.body).toBe(200);

    const agentId = randomUUID();
    const agentToken = randomBytes(32);
    await migration.begin(async (tx) => {
      await tx`
        insert into identity.accounts
          (id, auth_user_id, email, email_verified_at, country_code, preferred_language,
           display_name, is_adult_attested, adult_attested_at, declared_status)
        values (${agentId}, ${randomUUID()}, ${`t9-bo-${agentId}@example.test`},
                now(), 'FR', 'fr', 'T9 R2 Agent', true, now(), 'business')`;
      await tx`
        insert into identity.account_roles (account_id, role)
        values (${agentId}, 'agent'::identity.account_role)`;
      await tx`
        insert into identity.agent_profiles
          (account_id, first_name, activated_at, mfa_enrolled_at, mfa_factor_id)
        values (${agentId}, 'T9 R2 Agent', now(), now(), ${randomUUID()})`;
      await tx`
        insert into identity.sessions
          (token_hash, account_id, surface, mfa_method, user_agent_summary)
        values (${createHash("sha256").update(agentToken).digest()}, ${agentId},
                'backoffice', 'totp', 'firefox.linux')`;
    });
    internals.push(agentId);
    const boCookie = `__Host-influx-ops-session=${agentToken.toString("base64url")}`;
    const callBo = (method: "GET" | "POST", url: string) =>
      r2Server.inject({
        method,
        url,
        headers: {
          "x-influx-internal": BACKOFFICE_SECRET,
          origin: BACKOFFICE_ORIGIN,
          "x-request-id": randomUUID(),
          cookie: boCookie,
        },
      });
    const boOpen = await callBo(
      "POST",
      `/v1/bo/queues/verification-creators/entries/${requestId}/open`,
    );
    expect(boOpen.statusCode, boOpen.body).toBe(200);
    const boPieceOk = await callBo(
      "GET",
      `/v1/bo/queues/verification-creators/entries/${requestId}/evidence/${evidenceId}`,
    );
    expect(boPieceOk.statusCode).toBe(200);

    double.queue({
      status: 503,
      headers: {
        "content-type": "application/xml",
        "x-amz-id-2": "secret-trace",
      },
      body: '<?xml version="1.0" encoding="UTF-8"?><Error><Code>ServiceUnavailable</Code><Message>https://acct.r2.cloudflarestorage.com/b/k</Message></Error>',
      errorCode: "ServiceUnavailable",
    });
    const boPieceDown = await callBo(
      "GET",
      `/v1/bo/queues/verification-creators/entries/${requestId}/evidence/${evidenceId}`,
    );
    expect(boPieceDown.statusCode).toBe(503);

    try {
      for (const response of [
        putLogo,
        getLogo,
        failedLogo,
        putVisual,
        getVisual,
        boPieceOk,
        boPieceDown,
      ]) {
        const raw = `${response.body}\n${JSON.stringify(response.headers)}`;
        expect(r2LeakMarkers(raw)).toEqual([]);
      }
    } finally {
      await migration`
        update verification.verification_requests
           set status = 'cancelled', cancelled_at = now(), closed_at = now(),
               claimed_by_account_id = null, claimed_at = null, claim_expires_at = null
         where id = ${requestId} and status in ('draft', 'pending')`;
      await migration`
        update profiles.portfolio_items set state = 'withdrawn'
         where account_id = ${creatorMember.accountId} and state = 'pending'`;
      await migration`
        delete from profiles.brand_logo_objects where account_id = ${brandMember.accountId}`;
      await migration`
        update identity.agent_profiles
           set is_active = false, deactivated_at = now(), deactivated_by_account_id = account_id
         where account_id = any (${internals}::uuid[]) and is_active`;
      await migration`
        delete from identity.sessions where account_id = any (${internals}::uuid[])`;
    }
  });

  it("T9.7-W witness: fails when a route leaks r2.cloudflarestorage.com, r2.dev or x-amz- in body or headers", async () => {
    const witness = app();
    witness.get(
      "/v1/me/t9-r2-witness-leak",
      {
        schema: {
          response: {
            200: z.strictObject({ url: z.string(), cdn: z.string() }),
          },
        },
      },
      async (_request, reply) => {
        void reply.header("x-amz-request-id", "witness-trace");
        return {
          url: "https://acct.r2.cloudflarestorage.com/influx-staging-portfolio/key",
          cdn: "https://pub.r2.dev/key",
        };
      },
    );
    const leaked = await call(
      witness,
      "GET",
      "/v1/me/t9-r2-witness-leak",
      await newSession(brand.accountId),
    );
    expect(leaked.statusCode).toBe(200);
    const raw = `${leaked.body}\n${JSON.stringify(leaked.headers)}`;
    expect(r2LeakMarkers(raw)).toEqual([
      "r2.cloudflarestorage.com",
      "r2.dev",
      "x-amz-",
    ]);
  });
});
