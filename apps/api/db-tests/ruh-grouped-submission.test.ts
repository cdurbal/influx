// RUH commit 11 — the creator profile and its verifications sent at once, 0344 (jalons/ruh/11.md;
// ruh/annexe.md RUH-T8; ruh/modele-archi.md (A) §7; modele-po.md (P) §3 G1 to G7; modele-secu.md (S)
// §6 S-4 to S-7; ruh-fiche.md invariant 19; 07 RG4, RG88; 08 RG12, RG16, RG57, RG60 as amended).
// RUH-T8.1 one transaction, RG88 once; RUH-T8.2 all or nothing, each refusal named; RUH-T8.3 sent
// again, nothing written (G7); RUH-T8.4 T14 and S-5; RUH-T8.5 an audience waiting for its ownership is
// no entry of queue 4 (S-7); RUH-T8.6 the ownership approved, the audience released and queue 2
// opened by the badge (G5); RUH-T8.7 the ownership refused or cancelled, the audience closed by
// consequence, the profile back to draft, RG60 untouched (G4); RUH-T8.8 the line deleted; RUH-T8.9
// the publication refused without an active badge, even called alone (G5).
// Each case runs in a rolled-back transaction of the local superuser, the doors called as apps/api
// calls them. The way out of an ownership is a DEFERRED trigger (EC-RUH-11-3): `set constraints all
// immediate` runs it where the commit would.
import {
  accountIdOf,
  CREATOR_SOCIAL_ACCOUNT_IDS,
  inRolledBackTransaction,
  VERIFICATION_IDS,
} from "@influx/test-kit/db";
import { randomUUID } from "node:crypto";
import type postgres from "postgres";
import { beforeAll, describe, expect, it } from "vitest";
import {
  actAsInternal,
  actAsMember,
  localSuperuser,
  testDataSet,
} from "./support.ts";

type Tx = postgres.TransactionSql;

const CHECK_VIOLATION = "23514";
const INVALID_PARAMETER = "22023";
const INSUFFICIENT_PRIVILEGE = "42501";
const NOT_IN_PREREQUISITE_STATE = "55000";

const creatorA = accountIdOf("creator", "a");
const creatorB = accountIdOf("creator", "b");
const brandA = accountIdOf("advertiser", "a");
const agentA = accountIdOf("agent", "a");
const agentB = accountIdOf("agent", "b");
const lineA = CREATOR_SOCIAL_ACCOUNT_IDS.a;
const lineB = CREATOR_SOCIAL_ACCOUNT_IDS.b;

type Parameter = postgres.ParameterOrJSON<never> | undefined;
type Refusal = {
  outcome: "error";
  code: string;
  message: string;
  detail: string | undefined;
};
type Outcome<T> = { outcome: "rows"; rows: T[] } | Refusal;

/** One statement in a savepoint of `tx`: its rows, or its SQLSTATE, message and detail. */
async function run<T = Record<string, unknown>>(
  tx: Tx,
  statement: string,
  parameters: readonly Parameter[] = [],
): Promise<Outcome<T>> {
  try {
    const result = await tx.savepoint((savepoint) =>
      savepoint.unsafe(
        statement,
        parameters.map(
          (value) => value ?? null,
        ) as postgres.ParameterOrJSON<never>[],
      ),
    );
    return { outcome: "rows", rows: [...result] as T[] };
  } catch (error) {
    const found = error as { code?: string; message?: string; detail?: string };
    if (found.code === undefined) throw error;
    return {
      outcome: "error",
      code: found.code,
      message: found.message ?? "",
      detail: found.detail,
    };
  }
}

async function rows<T>(
  tx: Tx,
  statement: string,
  parameters: readonly Parameter[] = [],
): Promise<T[]> {
  const found = await run<T>(tx, statement, parameters);
  if (found.outcome === "error") {
    throw new Error(`${found.code} ${found.message} (${found.detail ?? ""})`);
  }
  return found.rows;
}

function refused(code: string, message?: string, detail?: string): unknown {
  return expect.objectContaining({
    outcome: "error",
    code,
    ...(message === undefined ? {} : { message }),
    ...(detail === undefined ? {} : { detail }),
  });
}

function scenario<T>(fn: (tx: Tx) => Promise<T>): Promise<T> {
  return inRolledBackTransaction(localSuperuser(), fn);
}

function asCreator<T>(tx: Tx, account: string, fn: () => Promise<T>) {
  return actAsMember(
    tx,
    "influx_creator",
    { accountId: account, role: "creator", aal: "aal1" },
    fn,
  );
}

function asAgent<T>(tx: Tx, account: string, fn: () => Promise<T>) {
  return actAsInternal(
    tx,
    "influx_agent",
    { accountId: account, role: "agent", aal: "aal2" },
    fn,
  );
}

const SEND =
  "select * from verification.submit_own_profile_and_requests($1::uuid[])";
const OPEN_OWN =
  "select * from verification.open_own_request($1::uuid, $2::verification.badge_level)";
const RENEW = "select * from verification.renew_own_code($1::uuid)";
const CANCEL = "select * from verification.cancel_own_request($1::uuid)";
const OPEN = "select * from verification.open_request($1::uuid)";
const DOSSIER = "select * from verification.read_request_dossier($1::uuid)";
const READ_EVIDENCE =
  "select verification.read_evidence($1::uuid) as object_key";
const AWAITS = "select verification.awaits_ownership($1::uuid) as awaits";
const OPEN_ENTRY = "select * from profiles.open_creator_review_entry($1::uuid)";
const PUBLISH =
  "select * from profiles.publish_creator_review_entry($1::uuid, $2::text, $3::text)";

type Sent = {
  status: string;
  missing_fields: string[];
  entry_id: string | null;
  refusals: { request_id: string; code: string }[];
};

/** The array literal of the door's parameter. */
const idsOf = (ids: readonly string[]) => `{${ids.join(",")}}`;

async function send(tx: Tx, account: string, ids: readonly string[]) {
  return asCreator(tx, account, () => run<Sent>(tx, SEND, [idsOf(ids)]));
}

// the fixtures -----------------------------------------------------------------------------------

const HEADLINE = "Créatrice lifestyle à Rennes, voyages et cuisine";
const BIO =
  "Je partage chaque semaine des recettes de saison, des adresses de voyage et des routines simples. " +
  "Mes abonnés aiment le ton direct et les formats courts, tournés avec soin.";

/**
 * Blocks 1 to 6 of creator a complete (07 RG4): the texts, the topic, the availability, the URL and
 * the figures of the primary line, three visuals deposited; NO « Compte vérifié » (the data set's
 * badge is revoked).
 */
async function readyWithoutBadge(tx: Tx): Promise<void> {
  await asCreator(tx, creatorA, async () => {
    await tx`
      update profiles.creator_public_profiles
         set headline = ${HEADLINE}, bio = ${BIO}, primary_topic_code = 'food',
             availability_band = 'lt_1m'
       where account_id = ${creatorA}`;
    await tx`
      update profiles.creator_social_accounts
         set profile_url = 'https://www.instagram.com/t2_creator_a'
       where id = ${lineA}`;
    await tx`select profiles.confirm_own_creator_figures(${lineA}::uuid, 48000, 12, 30)`;
    for (let index = 0; index < 3; index += 1) {
      const [begun] = await rows<{ item_id: string }>(
        tx,
        "select * from profiles.begin_portfolio_upload($1::integer, null)",
        [500_000],
      );
      if (begun === undefined) throw new Error("no deposit");
      await rows(
        tx,
        "select * from profiles.store_portfolio_item($1::uuid, 400000, 1080, 1350, $2::text)",
        [
          begun.item_id,
          `${begun.item_id.replaceAll("-", "")}${"0".repeat(32)}`,
        ],
      );
    }
  });
}

/** `account` opens a request on `line` at `level` (an ownership comes with its live code). */
async function openOwn(
  tx: Tx,
  account: string,
  line: string,
  level: "account_verified" | "audience_verified",
): Promise<string> {
  const [opened] = await asCreator(tx, account, () =>
    rows<{ request_id: string }>(tx, OPEN_OWN, [line, level]),
  );
  if (opened === undefined) throw new Error("no request opened");
  return opened.request_id;
}

/** An active evidence on `request`, written as the doors of 0223 would leave it. */
async function activeEvidence(
  tx: Tx,
  account: string,
  request: string,
): Promise<string> {
  const [evidence] = await tx<{ id: string }[]>`
    insert into verification.evidence_files
      (request_id, account_id, state, received_bytes, byte_size, width, height, checksum,
       activated_at, retention_due_at)
    values (${request}, ${account}, 'active', 40000, 20000, 1290, 2796,
            sha256(${`ruh-11-${request}`}::bytea), now(), now() + interval '45 days')
    returning id::text`;
  if (evidence === undefined) throw new Error("no evidence");
  return evidence.id;
}

/** A second line of creator a, its URL given (07 RG4: each line its URL). */
async function secondLine(tx: Tx, handle: string): Promise<string> {
  const [line] = await tx<{ id: string }[]>`
    insert into profiles.creator_social_accounts (account_id, network_code, handle, profile_url)
    values (${creatorA}, 'youtube', ${handle}, ${`https://www.youtube.com/@${handle}`})
    returning id::text`;
  if (line === undefined) throw new Error("no line");
  return line.id;
}

/** The profile complete, an ownership and an audience of the primary line, the audience's evidence. */
async function readyToSend(tx: Tx) {
  await readyWithoutBadge(tx);
  const ownership = await openOwn(tx, creatorA, lineA, "account_verified");
  const audience = await openOwn(tx, creatorA, lineA, "audience_verified");
  const evidence = await activeEvidence(tx, creatorA, audience);
  return { ownership, audience, evidence };
}

type Request = {
  id: string;
  status: string;
  reason: string | null;
  decided_by: string | null;
  decided: boolean;
  closed: boolean;
};

async function requestsOf(tx: Tx, ids: readonly string[]) {
  const found = await tx<Request[]>`
    select id::text, status::text, rejection_reason_code as reason,
           decided_by_account_id::text as decided_by, decided_at is not null as decided,
           closed_at is not null as closed
      from verification.verification_requests where id = any (${idsOf(ids)}::uuid[])`;
  return Object.fromEntries(found.map((row) => [row.id, row]));
}

async function profileStatus(tx: Tx, account = creatorA) {
  const [row] = await tx<{ status: string }[]>`
    select status::text from profiles.creator_public_profiles where account_id = ${account}`;
  return row?.status;
}

async function openEntries(tx: Tx, account = creatorA) {
  return tx<{ id: string; kind: string; deadlines: boolean }[]>`
    select id::text, kind::text,
           sla_due_at > created_at and (escalate_at is null or escalate_at > sla_due_at)
             as deadlines
      from profiles.creator_review_entries where account_id = ${account} and state = 'open'`;
}

/** What a sending may write: the register and the outbox of the account, its requests. */
async function trailOf(tx: Tx, account: string) {
  const [counts] = await tx<{ register: number; outbox: number }[]>`
    select (select count(*)::int from audit.audit_events e
             where e.subject_id = ${account}
                or e.subject_id in (select r.id from verification.verification_requests r
                                     where r.account_id = ${account})) as register,
           (select count(*)::int from leads.outbox_events o
             where o.subject_key = ${`account:${account}`}) as outbox`;
  if (counts === undefined) throw new Error("no trail");
  return counts;
}

async function registerOf(tx: Tx, event: string, subject: string) {
  return tx<{ payload: Record<string, unknown> }[]>`
    select payload - 'db_session_user' as payload from audit.audit_events
     where event_type = ${event} and subject_id = ${subject} order by seq`;
}

/** The decision of 0224 on an ownership, written directly by the superuser (an agent's act). */
async function decideOwnership(
  tx: Tx,
  request: string,
  outcome: "approved" | "rejected",
): Promise<void> {
  await tx`
    update verification.verification_requests
       set status = ${outcome}::verification.request_status, decided_by_account_id = ${agentB},
           decided_at = now(), closed_at = now(),
           rejection_reason_code = ${outcome === "rejected" ? "ownership_not_proven" : null}
     where id = ${request}`;
  if (outcome === "approved") {
    await tx`
      insert into verification.badges
        (account_id, social_account_id, network_code, request_id, level, granted_by_account_id,
         granted_at, evidence_source, observed_handle_at_decision)
      select ${creatorA}, id, network_code, ${request}, 'account_verified', ${agentB}, now(),
             'public_profile', handle
        from profiles.creator_social_accounts where id = ${lineA}`;
  }
}

/** Where the commit would run the deferred way out of an ownership (EC-RUH-11-3). */
async function commitPoint(tx: Tx): Promise<void> {
  await tx`set constraints all immediate`;
  await tx`set constraints all deferred`;
}

beforeAll(async () => {
  await testDataSet();
});

// ---------------------------------------------------------------------------------------------
// RUH-T8.1: one transaction
// ---------------------------------------------------------------------------------------------

describe("RUH-T8.1 the profile, its ownership and its audience sent in one transaction (A §7, G1, 07 RG88)", () => {
  it("files both requests, moves the profile to pending_review without its entry, journals each act and stores the score once", async () => {
    const found = await scenario(async (tx) => {
      const { ownership, audience } = await readyToSend(tx);
      // L2DS-4: a stale value in the column is never what the base keeps
      await tx`
        update profiles.creator_identities set completeness_percent = 3
         where account_id = ${creatorA}`;
      const before = await trailOf(tx, creatorA);
      const sent = await send(tx, creatorA, [audience, ownership]);
      const [score] = await tx<{ stored: number; recomputed: number }[]>`
        select i.completeness_percent::int as stored,
               profiles.creator_completeness_percent(
                 profiles.creator_profile_input(${creatorA}::uuid))::int as recomputed
          from profiles.creator_identities i where i.account_id = ${creatorA}`;
      const received = await tx<{ request: string }[]>`
        select payload ->> 'request_id' as request from leads.outbox_events
         where event_type = 'verification.received'
           and payload ->> 'request_id' in (${ownership}, ${audience})
         order by payload ->> 'request_id'`;
      return {
        ownership,
        audience,
        sent,
        requests: await requestsOf(tx, [ownership, audience]),
        status: await profileStatus(tx),
        entries: await openEntries(tx),
        score,
        received,
        submittedOwnership: await registerOf(
          tx,
          "verification.submitted",
          ownership,
        ),
        submittedAudience: await registerOf(
          tx,
          "verification.submitted",
          audience,
        ),
        profileLines: await registerOf(
          tx,
          "creator_profile.submitted",
          creatorA,
        ),
        written: {
          before,
          after: await trailOf(tx, creatorA),
        },
      };
    });
    expect(found.sent).toEqual({
      outcome: "rows",
      rows: [
        {
          status: "pending_review",
          missing_fields: [],
          entry_id: null,
          refusals: [],
        },
      ],
    });
    expect(found.requests[found.ownership]?.status).toBe("pending");
    expect(found.requests[found.audience]?.status).toBe("pending");
    // G5: queue 2 waits for the badge
    expect(found.status).toBe("pending_review");
    expect(found.entries).toEqual([]);
    // RG88: the score recomputed once, the requests of the sending counted
    expect(found.score?.stored).toBe(found.score?.recomputed);
    expect(found.score?.stored).not.toBe(3);
    // EC-RUH-A-1: one acknowledgement per request, as the door of 0222
    expect(found.received.map((row) => row.request).sort()).toEqual(
      [found.ownership, found.audience].sort(),
    );
    expect(found.submittedOwnership).toEqual([
      { payload: { level: "account_verified" } },
    ]);
    expect(found.submittedAudience).toEqual([
      { payload: { level: "audience_verified" } },
    ]);
    expect(found.profileLines).toEqual([
      { payload: { from_status: "draft", entry_id: null } },
    ]);
    // two requests submitted, one profile: three register lines, two e-mails
    expect(found.written.after.register - found.written.before.register).toBe(
      3,
    );
    expect(found.written.after.outbox - found.written.before.outbox).toBe(2);
  });

  it("serves « Compte vérifié » to the member for a pending ownership or a draft one with a live code, never for a dead code (A §7)", async () => {
    const found = await scenario(async (tx) => {
      const ownership = await openOwn(tx, creatorA, lineA, "account_verified");
      const read = `
        select (exists (select 1 from verification.badges b
                         where b.account_id = $1::uuid and b.level = 'account_verified'
                           and b.state = 'active')
                or exists (select 1 from verification.verification_requests o
                            where o.account_id = $1::uuid and o.level = 'account_verified'
                              and (o.status = 'pending'
                                   or (o.status = 'draft'
                                       and exists (select 1 from verification.ownership_codes c
                                                    where c.request_id = o.id
                                                      and c.revoked_at is null
                                                      and c.expires_at > now()))))) as verified`;
      const live = await asCreator(tx, creatorA, () =>
        rows<{ verified: boolean }>(tx, read, [creatorA]),
      );
      await tx`
        update verification.ownership_codes set revoked_at = now() where request_id = ${ownership}`;
      const dead = await asCreator(tx, creatorA, () =>
        rows<{ verified: boolean }>(tx, read, [creatorA]),
      );
      return { live, dead };
    });
    // the read of apps/api (repository.ts) as influx_creator: columns granted, never the code
    expect(found.live).toEqual([{ verified: true }]);
    expect(found.dead).toEqual([{ verified: false }]);
  });
});

// ---------------------------------------------------------------------------------------------
// RUH-T8.2: all or nothing
// ---------------------------------------------------------------------------------------------

describe("RUH-T8.2 all or nothing: a refusal or a missing field writes nothing, each named (G6, S-6)", () => {
  it("names a dead code, an audience without its ownership, an audience without evidence and a request no longer draft, and writes nothing", async () => {
    const found = await scenario(async (tx) => {
      const { ownership, audience, evidence } = await readyToSend(tx);
      const before = await trailOf(tx, creatorA);
      // a code revoked: no live code (EC-L2E-06-3)
      await tx`
        update verification.ownership_codes set revoked_at = now() where request_id = ${ownership}`;
      const deadCode = await send(tx, creatorA, [ownership, audience]);
      // the audience alone: its ownership neither established nor in the sending (RG12 at the deposit)
      const alone = await send(tx, creatorA, [audience]);
      // a live code again (its own register lines counted apart); the evidence withdrawn
      const beforeRenewal = await trailOf(tx, creatorA);
      await asCreator(tx, creatorA, () => rows(tx, RENEW, [ownership]));
      const afterRenewal = await trailOf(tx, creatorA);
      await tx`
        update verification.evidence_files set state = 'purging', purge_requested_at = now()
         where id = ${evidence}`;
      const noEvidence = await send(tx, creatorA, [ownership, audience]);
      // the data set's request, approved: RG14, no longer a draft
      const decided = await send(tx, creatorA, [
        ownership,
        VERIFICATION_IDS.request.a,
      ]);
      // the renewal of the code wrote its own lines: the trail is read again before the last call
      const beforeLast = await trailOf(tx, creatorA);
      const last = await send(tx, creatorA, [
        ownership,
        VERIFICATION_IDS.request.a,
      ]);
      return {
        ownership,
        audience,
        deadCode,
        alone,
        noEvidence,
        decided,
        last,
        before,
        beforeLast,
        renewal: { register: afterRenewal.register - beforeRenewal.register },
        after: await trailOf(tx, creatorA),
        requests: await requestsOf(tx, [ownership, audience]),
        status: await profileStatus(tx),
      };
    });
    const answer = (
      refusals: { request_id: string; code: string }[],
      missing: string[] = [],
    ) => ({
      outcome: "rows",
      rows: [
        { status: "draft", missing_fields: missing, entry_id: null, refusals },
      ],
    });
    // a listed ownership counts for « Compte vérifié », its code dead or not: the refusal names it
    expect(found.deadCode).toEqual(
      answer([{ request_id: found.ownership, code: "code_expired" }]),
    );
    // the audience alone: no ownership established, pending nor sent
    expect(found.alone).toEqual(
      answer(
        [{ request_id: found.audience, code: "ownership_prerequisite" }],
        ["account_verified"],
      ),
    );
    expect(found.noEvidence).toEqual(
      answer([{ request_id: found.audience, code: "missing_evidence" }]),
    );
    expect(found.decided).toEqual(
      answer([
        { request_id: VERIFICATION_IDS.request.a, code: "request_not_draft" },
      ]),
    );
    expect(found.last).toEqual(found.decided);
    // nothing written by a refused sending: requests, profile, register, outbox
    expect(found.requests[found.ownership]?.status).toBe("draft");
    expect(found.requests[found.audience]?.status).toBe("draft");
    expect(found.status).toBe("draft");
    expect(found.after).toEqual(found.beforeLast);
    // before the renewal of the code, nothing either: its own lines alone separate the two
    expect(found.beforeLast.register - found.before.register).toBe(
      found.renewal.register,
    );
  });

  it("answers the required fields missing with a valid ownership, and files nothing (07 RG4, RG90)", async () => {
    const found = await scenario(async (tx) => {
      const ownership = await openOwn(tx, creatorB, lineB, "account_verified");
      const before = await trailOf(tx, creatorB);
      const sent = await send(tx, creatorB, [ownership]);
      return {
        sent,
        before,
        after: await trailOf(tx, creatorB),
        requests: await requestsOf(tx, [ownership]),
        ownership,
        status: await profileStatus(tx, creatorB),
      };
    });
    expect(found.sent).toMatchObject({
      outcome: "rows",
      rows: [{ status: "draft", entry_id: null, refusals: [] }],
    });
    const [row] = found.sent.outcome === "rows" ? found.sent.rows : [];
    // « Compte vérifié » counts the ownership of the sending; the rest of RG4 is missing
    expect(row?.missing_fields).toContain("headline");
    expect(row?.missing_fields).not.toContain("account_verified");
    expect(found.requests[found.ownership]?.status).toBe("draft");
    expect(found.status).toBe("draft");
    expect(found.after).toEqual(found.before);
  });
});

// ---------------------------------------------------------------------------------------------
// RUH-T8.3: sent again
// ---------------------------------------------------------------------------------------------

describe("RUH-T8.3 sent again while waiting: nothing written, the same answer; a pending request is skipped (G7)", () => {
  it("answers the second sending as the first, and sends the profile with an ownership already pending", async () => {
    const found = await scenario(async (tx) => {
      const { ownership, audience } = await readyToSend(tx);
      const first = await send(tx, creatorA, [ownership, audience]);
      const between = await trailOf(tx, creatorA);
      const again = await send(tx, creatorA, [ownership, audience]);
      return { first, again, between, after: await trailOf(tx, creatorA) };
    });
    expect(found.again).toEqual(found.first);
    expect(found.after).toEqual(found.between);

    const skipped = await scenario(async (tx) => {
      await readyWithoutBadge(tx);
      const ownership = await openOwn(tx, creatorA, lineA, "account_verified");
      await asCreator(tx, creatorA, () =>
        rows(tx, "select * from verification.submit_own_request($1::uuid)", [
          ownership,
        ]),
      );
      const before = await trailOf(tx, creatorA);
      const sent = await send(tx, creatorA, [ownership]);
      return {
        sent,
        before,
        after: await trailOf(tx, creatorA),
        status: await profileStatus(tx),
      };
    });
    expect(skipped.sent).toEqual({
      outcome: "rows",
      rows: [
        {
          status: "pending_review",
          missing_fields: [],
          entry_id: null,
          refusals: [],
        },
      ],
    });
    // the pending ownership skipped: the profile's line only
    expect(skipped.after.register - skipped.before.register).toBe(1);
    expect(skipped.after.outbox).toBe(skipped.before.outbox);
    expect(skipped.status).toBe("pending_review");
  });
});

// ---------------------------------------------------------------------------------------------
// RUH-T8.4: T14, S-4, S-5
// ---------------------------------------------------------------------------------------------

describe("RUH-T8.4 another's or an unknown request answers as an unknown door; the brand and the old door reach nothing (T14, S-4, S-5)", () => {
  it("refuses another creator's request, an unknown one, duplicates and 41 ids, the brand, and the old door to the creator", async () => {
    const found = await scenario(async (tx) => {
      const { ownership } = await readyToSend(tx);
      const ofB = await openOwn(tx, creatorB, lineB, "account_verified");
      const before = await trailOf(tx, creatorA);
      const another = await send(tx, creatorA, [ownership, ofB]);
      const unknown = await send(tx, creatorA, [ownership, randomUUID()]);
      const twice = await send(tx, creatorA, [ownership, ownership]);
      const tooMany = await send(
        tx,
        creatorA,
        Array.from({ length: 41 }, () => randomUUID()),
      );
      const brand = await actAsMember(
        tx,
        "influx_advertiser",
        { accountId: brandA, role: "advertiser", aal: "aal1" },
        () => run(tx, SEND, [idsOf([])]),
      );
      const oldDoor = await asCreator(tx, creatorA, () =>
        run(tx, "select * from profiles.submit_own_creator_profile()"),
      );
      const helper = await asCreator(tx, creatorA, () =>
        run(tx, "select * from profiles.complete_own_creator_submission()"),
      );
      const awaits = await asCreator(tx, creatorA, () =>
        run(tx, AWAITS, [ownership]),
      );
      return {
        another,
        unknown,
        twice,
        tooMany,
        brand,
        oldDoor,
        helper,
        awaits,
        before,
        after: await trailOf(tx, creatorA),
        requests: await requestsOf(tx, [ownership, ofB]),
        ownership,
        ofB,
        status: await profileStatus(tx),
      };
    });
    expect(found.another).toEqual(refused(INSUFFICIENT_PRIVILEGE, "forbidden"));
    expect(found.unknown).toEqual(found.another);
    expect(found.twice).toEqual(refused(INVALID_PARAMETER, "request_ids"));
    expect(found.tooMany).toEqual(found.twice);
    expect(found.brand).toEqual(refused(INSUFFICIENT_PRIVILEGE));
    expect(found.oldDoor).toEqual(refused(INSUFFICIENT_PRIVILEGE));
    expect(found.helper).toEqual(refused(INSUFFICIENT_PRIVILEGE));
    expect(found.awaits).toEqual(refused(INSUFFICIENT_PRIVILEGE));
    expect(found.after).toEqual(found.before);
    expect(found.requests[found.ownership]?.status).toBe("draft");
    expect(found.requests[found.ofB]?.status).toBe("draft");
    expect(found.status).toBe("draft");
  });
});

// ---------------------------------------------------------------------------------------------
// RUH-T8.5: no examination before the ownership
// ---------------------------------------------------------------------------------------------

describe("RUH-T8.5 an audience waiting for its ownership is no entry of queue 4 (RG12 at the deposit, S-7)", () => {
  it("neither lists, opens, reads its dossier nor its pieces; no evidence_viewed; its ownership is examined", async () => {
    const found = await scenario(async (tx) => {
      const { ownership, audience, evidence } = await readyToSend(tx);
      await send(tx, creatorA, [ownership, audience]);
      const awaits = await rows<{ awaits: boolean }>(tx, AWAITS, [audience]);
      const ownershipAwaits = await rows<{ awaits: boolean }>(tx, AWAITS, [
        ownership,
      ]);
      const listed = await asAgent(tx, agentA, () =>
        rows<{ id: string }>(
          tx,
          `select r.id::text from verification.verification_requests r
            where r.status = 'pending' and not verification.awaits_ownership(r.id)
              and r.id in ($1::uuid, $2::uuid)`,
          [ownership, audience],
        ),
      );
      const opened = await asAgent(tx, agentA, () => run(tx, OPEN, [audience]));
      const dossier = await asAgent(tx, agentA, () =>
        run(tx, DOSSIER, [audience]),
      );
      const piece = await asAgent(tx, agentA, () =>
        run(tx, READ_EVIDENCE, [evidence]),
      );
      const ownershipOpened = await asAgent(tx, agentA, () =>
        rows<{ outcome: string }>(tx, OPEN, [ownership]),
      );
      const viewed = await tx<{ count: number }[]>`
        select count(*)::int as count from audit.audit_events
         where event_type = 'verification.evidence_viewed' and subject_id = ${audience}`;
      return {
        ownership,
        awaits,
        ownershipAwaits,
        listed,
        opened,
        dossier,
        piece,
        ownershipOpened,
        viewed,
      };
    });
    expect(found.awaits).toEqual([{ awaits: true }]);
    expect(found.ownershipAwaits).toEqual([{ awaits: false }]);
    // the lists, counters and next entry of apps/api read the same predicate, as the agent
    expect(found.listed).toEqual([{ id: found.ownership }]);
    // as an unknown entry (EC-L2E-08-10)
    expect(found.opened).toEqual(refused(INSUFFICIENT_PRIVILEGE, "forbidden"));
    expect(found.dossier).toEqual(refused(INSUFFICIENT_PRIVILEGE, "forbidden"));
    expect(found.piece).toEqual(refused(INSUFFICIENT_PRIVILEGE, "forbidden"));
    expect(found.viewed).toEqual([{ count: 0 }]);
    expect(found.ownershipOpened).toMatchObject([{ outcome: "claimed" }]);
  });
});

// ---------------------------------------------------------------------------------------------
// RUH-T8.6: the ownership approved
// ---------------------------------------------------------------------------------------------

describe("RUH-T8.6 the ownership approved: the audience released, its deadlines from the instant; the badge opens queue 2 (G5)", () => {
  it("releases the audience with new deadlines, its submission kept, and opens the entry of the profile with its deadlines", async () => {
    const found = await scenario(async (tx) => {
      const { ownership, audience } = await readyToSend(tx);
      await send(tx, creatorA, [ownership, audience]);
      // the audience waited three days: its first deadlines are past (written around the trigger)
      await tx`set local session_replication_role = replica`;
      await tx`
        update verification.verification_requests
           set created_at = now() - interval '4 days', submitted_at = now() - interval '3 days',
               sla_due_at = now() - interval '2 days', escalate_at = now() - interval '1 day'
         where id = ${audience}`;
      await tx`set local session_replication_role = origin`;
      const waiting = await openEntries(tx);
      await decideOwnership(tx, ownership, "approved");
      const opened = await openEntries(tx);
      await commitPoint(tx);
      const [deadlines] = await tx<
        {
          submitted_kept: boolean;
          due_ahead: boolean;
          escalate_after: boolean;
        }[]
      >`
        select submitted_at = now() - interval '3 days' as submitted_kept,
               sla_due_at > now() as due_ahead, escalate_at >= sla_due_at as escalate_after
          from verification.verification_requests where id = ${audience}`;
      const awaits = await rows<{ awaits: boolean }>(tx, AWAITS, [audience]);
      const examined = await asAgent(tx, agentA, () =>
        rows<{ outcome: string }>(tx, OPEN, [audience]),
      );
      return {
        waiting,
        opened,
        deadlines,
        awaits,
        examined,
        requests: await requestsOf(tx, [audience]),
        audience,
        status: await profileStatus(tx),
      };
    });
    expect(found.waiting).toEqual([]);
    // RG16 at the outcome: the entry opened by the badge, its deadlines from the opening
    expect(found.opened).toEqual([
      expect.objectContaining({ kind: "submission", deadlines: true }),
    ]);
    expect(found.status).toBe("pending_review");
    expect(found.requests[found.audience]?.status).toBe("pending");
    expect(found.deadlines).toEqual({
      submitted_kept: true,
      due_ahead: true,
      escalate_after: true,
    });
    expect(found.awaits).toEqual([{ awaits: false }]);
    expect(found.examined).toMatchObject([{ outcome: "claimed" }]);
  });
});

// ---------------------------------------------------------------------------------------------
// RUH-T8.7: the ownership refused or cancelled
// ---------------------------------------------------------------------------------------------

describe("RUH-T8.7 the ownership refused or cancelled: the audience closed by consequence, the profile back to draft (G4, RG57, RG60)", () => {
  it("closes the audience without an agent, journals it, sends no e-mail, sends the profile back to draft, and RG60 ignores it", async () => {
    const found = await scenario(async (tx) => {
      const { ownership, audience, evidence } = await readyToSend(tx);
      await send(tx, creatorA, [ownership, audience]);
      const outboxBefore = await trailOf(tx, creatorA);
      await decideOwnership(tx, ownership, "rejected");
      await commitPoint(tx);
      const [piece] = await tx<{ state: string; kept: boolean }[]>`
        select state::text, retention_due_at > now() as kept
          from verification.evidence_files where id = ${evidence}`;
      const closed = await registerOf(tx, "verification.closed", audience);
      const draft = await registerOf(
        tx,
        "creator_profile.returned_to_draft",
        creatorA,
      );
      const outboxAfter = await trailOf(tx, creatorA);
      // RG60: the closure by consequence is no refusal; a new audience opens at once
      const reopened = await asCreator(tx, creatorA, () =>
        run<{ created: boolean }>(tx, OPEN_OWN, [lineA, "audience_verified"]),
      );
      return {
        ownership,
        audience,
        requests: await requestsOf(tx, [ownership, audience]),
        piece,
        closed,
        draft,
        outboxBefore,
        outboxAfter,
        reopened,
        status: await profileStatus(tx),
      };
    });
    expect(found.requests[found.audience]).toEqual({
      id: found.audience,
      status: "closed",
      reason: "ownership_prerequisite",
      decided_by: null,
      decided: true,
      closed: true,
    });
    expect(found.closed).toEqual([
      {
        payload: {
          level: "audience_verified",
          reason_code: "ownership_prerequisite",
          ownership_request_id: found.ownership,
          ownership_status: "rejected",
        },
      },
    ]);
    expect(found.status).toBe("draft");
    expect(found.draft).toEqual([
      {
        payload: {
          from_status: "pending_review",
          ownership_request_id: found.ownership,
          ownership_status: "rejected",
        },
      },
    ]);
    // EC-RUH-A-2: the decision on the ownership tells the member; no e-mail of the consequence
    expect(found.outboxAfter.outbox).toBe(found.outboxBefore.outbox);
    // EC-RUH-11-4: the piece kept for its retention, as a request closed (0223)
    expect(found.piece).toEqual({ state: "active", kept: true });
    expect(found.reopened).toMatchObject({
      outcome: "rows",
      rows: [{ created: true }],
    });
  });

  it("closes the audience as well when the creator cancels his ownership, and keeps the profile waiting while another ownership is pending", async () => {
    const found = await scenario(async (tx) => {
      const { ownership, audience } = await readyToSend(tx);
      const second = await secondLine(tx, "ruh_11_second_line");
      const other = await openOwn(tx, creatorA, second, "account_verified");
      const sent = await send(tx, creatorA, [ownership, audience, other]);
      if (
        sent.outcome !== "rows" ||
        sent.rows[0]?.status !== "pending_review"
      ) {
        throw new Error(`not sent: ${JSON.stringify(sent)}`);
      }
      await asCreator(tx, creatorA, () => rows(tx, CANCEL, [ownership]));
      await commitPoint(tx);
      return {
        audience,
        other,
        requests: await requestsOf(tx, [audience, other]),
        status: await profileStatus(tx),
        draft: await registerOf(
          tx,
          "creator_profile.returned_to_draft",
          creatorA,
        ),
      };
    });
    expect(found.requests[found.audience]).toMatchObject({
      status: "closed",
      reason: "ownership_prerequisite",
      decided_by: null,
    });
    expect(found.requests[found.other]?.status).toBe("pending");
    // another ownership pending: the profile waits
    expect(found.status).toBe("pending_review");
    expect(found.draft).toEqual([]);
  });
});

// ---------------------------------------------------------------------------------------------
// RUH-T8.8: the line deleted
// ---------------------------------------------------------------------------------------------

describe("RUH-T8.8 the line of a pending ownership deleted: its requests cancelled, the commit passes (EC-RUH-11-3)", () => {
  it("cancels the ownership and the audience of the line, then sends the waiting profile back to draft", async () => {
    const found = await scenario(async (tx) => {
      await readyWithoutBadge(tx);
      const second = await secondLine(tx, "ruh_11_deleted_line");
      const ownership = await openOwn(tx, creatorA, second, "account_verified");
      const audience = await openOwn(tx, creatorA, second, "audience_verified");
      await activeEvidence(tx, creatorA, audience);
      const sent = await send(tx, creatorA, [ownership, audience]);
      const waiting = await requestsOf(tx, [ownership, audience]);
      await asCreator(
        tx,
        creatorA,
        () =>
          tx`delete from profiles.creator_social_accounts where id = ${second}`,
      );
      const commit = await run(tx, "set constraints all immediate");
      return {
        sent,
        waiting,
        commit,
        ownership,
        audience,
        requests: await requestsOf(tx, [ownership, audience]),
        status: await profileStatus(tx),
      };
    });
    expect(found.sent).toMatchObject({
      outcome: "rows",
      rows: [{ status: "pending_review", refusals: [] }],
    });
    expect(found.waiting[found.ownership]?.status).toBe("pending");
    expect(found.waiting[found.audience]?.status).toBe("pending");
    expect(found.commit).toMatchObject({ outcome: "rows" });
    expect(found.requests[found.ownership]?.status).toBe("cancelled");
    expect(found.requests[found.audience]?.status).toBe("cancelled");
    expect(found.status).toBe("draft");
  });
});

// ---------------------------------------------------------------------------------------------
// RUH-T8.9: no publication without the badge
// ---------------------------------------------------------------------------------------------

describe("RUH-T8.9 the publication refused without an active « Compte vérifié », even called alone (G5, S-6)", () => {
  it("refuses to publish an entry of a profile whose ownership is still pending", async () => {
    const found = await scenario(async (tx) => {
      const { ownership, audience } = await readyToSend(tx);
      await send(tx, creatorA, [ownership, audience]);
      // an entry opened behind the door's back (a race): the decision still refuses
      const [entry] = await tx<{ id: string }[]>`
        insert into profiles.creator_review_entries (account_id, kind)
        values (${creatorA}, 'submission') returning id::text`;
      if (entry === undefined) throw new Error("no entry");
      const [opened] = await asAgent(tx, agentA, () =>
        rows<{ review_token: string }>(tx, OPEN_ENTRY, [entry.id]),
      );
      const published = await asAgent(tx, agentA, () =>
        run(tx, PUBLISH, [entry.id, opened?.review_token, undefined]),
      );
      return { published, status: await profileStatus(tx) };
    });
    expect(found.published).toEqual(
      refused(CHECK_VIOLATION, undefined, "account_verified"),
    );
    expect(found.status).toBe("pending_review");
  });

  it("refuses a published profile (55000 profile_state) with its requests untouched", async () => {
    const found = await scenario(async (tx) => {
      const { ownership } = await readyToSend(tx);
      await tx`
        update profiles.creator_public_profiles set status = 'published', published_at = now()
         where account_id = ${creatorA}`;
      const sent = await send(tx, creatorA, [ownership]);
      return { sent, requests: await requestsOf(tx, [ownership]), ownership };
    });
    expect(found.sent).toEqual(
      refused(NOT_IN_PREREQUISITE_STATE, "profile_state", "published"),
    );
    expect(found.requests[found.ownership]?.status).toBe("draft");
  });
});
