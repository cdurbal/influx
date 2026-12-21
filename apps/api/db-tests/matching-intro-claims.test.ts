// L4A-09 (L4A-T9; jalons/l4a/09.md; modele §2, §3; 13 RG20, RG21, RG101; 15 RG27 C1 to C4, RG35,
// RG36; file.md A8, A9): the claim of an introduction in queue 8 (0409).
// - Opening claims a free, released or expired entry by one conditional UPDATE (state in_review, the
//   first claim written once); a second agent reads it read only with the holder; an expired claim
//   taken over writes introduction.claim_expired first; introduction.reviewed last, read only too.
// - Release, extension, forced release by an administrator with a reason of the closed list.
// - aal1, a member, a suspended agent, the owner agent of a party's account: refused.
// - A claim changes nothing of what the initiator reads (13 RG101).
// - Two agents at once under committed connections: one holder; T4 of the six functions.
// Each case but the race runs in a rolled-back transaction of the local superuser, which writes the
// fixtures outside the guards and acts as apps/api does (influx_app, then the internal role). now() is
// the instant of that transaction: a claim taken in it is live, a release makes it dead at once.
import {
  accountIdOf,
  CAMPAIGN_IDS,
  connectAsLocalSuperuser,
  inRolledBackTransaction,
  type UserContext,
} from "@influx/test-kit/db";
import { randomInt, randomUUID } from "node:crypto";
import type postgres from "postgres";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  actAsInternal,
  actAsMember,
  localSuperuser,
  lockWaitersBehind,
  testDataSet,
} from "./support.ts";

type Tx = postgres.TransactionSql;
type Db = postgres.Sql | postgres.TransactionSql;
type Row = Record<string, unknown>;
type Parameter = postgres.ParameterOrJSON<never> | null | undefined;
type Origin = "brand_contact_request" | "creator_application";
type Internal = "agent" | "admin";

const agentA = accountIdOf("agent", "a");
const agentB = accountIdOf("agent", "b");
const adminA = accountIdOf("admin", "a");

const PITCH = `L4A-T9 pitch ${"p".repeat(130)}`;

type Outcome<T> =
  | { outcome: "rows"; rows: T[] }
  | { outcome: "error"; code: string; detail: string | undefined };

/** One statement in a savepoint of `tx`: its rows, or its SQLSTATE and detail. */
async function run<T = Row>(
  tx: Tx,
  statement: string,
  parameters: readonly Parameter[] = [],
): Promise<Outcome<T>> {
  try {
    const rows = await tx.savepoint((savepoint) =>
      savepoint.unsafe(
        statement,
        parameters.map(
          (value) => value ?? null,
        ) as postgres.ParameterOrJSON<never>[],
      ),
    );
    return { outcome: "rows", rows: [...rows] as T[] };
  } catch (error) {
    const found = error as { code?: string; detail?: string };
    if (found.code === undefined) throw error;
    return { outcome: "error", code: found.code, detail: found.detail };
  }
}

function detailOf(outcome: Outcome<unknown>): string {
  return outcome.outcome === "error"
    ? `${outcome.code} ${outcome.detail ?? ""}`.trim()
    : "ok";
}

function codeOf(outcome: Outcome<unknown>): string {
  return outcome.outcome === "error" ? outcome.code : "ok";
}

function firstOf<T>(outcome: Outcome<T>): T {
  if (outcome.outcome !== "rows") {
    throw new Error(`expected rows, got ${detailOf(outcome)}`);
  }
  const [row] = outcome.rows;
  if (row === undefined) throw new Error("no row");
  return row;
}

function scenario<T>(fn: (tx: Tx) => Promise<T>): Promise<T> {
  return inRolledBackTransaction(localSuperuser(), fn);
}

beforeAll(async () => {
  await testDataSet();
});

// the fixtures ------------------------------------------------------------------------------------

let sequence = randomInt(0, 900000);

/** A reference no other case of this run holds (the unique key would make two cases wait). */
function nextReference(): string {
  sequence += 1;
  return `MER-2096-${String(sequence % 1000000).padStart(6, "0")}`;
}

async function newAccount(
  tx: Db,
  role: "advertiser" | "creator",
): Promise<string> {
  const id = randomUUID();
  await tx`
    insert into identity.accounts
      (id, auth_user_id, email, email_verified_at, country_code, preferred_language, display_name,
       is_adult_attested, adult_attested_at, declared_status)
    values (${id}, ${randomUUID()}, ${`l4a-t9-${id}@example.test`}, now(), 'FR', 'fr',
            'L4A T9 Person', true, now(),
            ${role === "creator" ? "individual" : "business"})`;
  await tx`insert into identity.account_roles (account_id, role) values (${id}, ${role})`;
  return id;
}

type Pair = { brand: string; creator: string };

async function newPair(tx: Db): Promise<Pair> {
  return {
    brand: await newAccount(tx, "advertiser"),
    creator: await newAccount(tx, "creator"),
  };
}

async function termsInForce(tx: Db): Promise<string> {
  const [row] = await tx<{ id: string }[]>`
    select id::text from identity.terms_in_force('terms_of_service', 'fr')`;
  if (row === undefined) throw new Error("no CGU version in force");
  return row.id;
}

type IntroFields = {
  origin?: Origin;
  status?: "pending_review" | "approved" | "rejected";
};

/** One entry of queue 8 written by the superuser: a pending contact request by default. */
async function newIntro(
  tx: Db,
  pair: Pair,
  fields: IntroFields = {},
): Promise<string> {
  const origin = fields.origin ?? "brand_contact_request";
  const status = fields.status ?? "pending_review";
  const decided = status !== "pending_review";
  let rejection: string | null = null;
  if (status === "rejected") {
    const [reason] = await tx<{ code: string }[]>`
      select code from matching.rejection_reasons
       where applies_to = ${origin} and is_active order by position limit 1`;
    rejection = reason?.code ?? null;
  }
  const [row] = await tx<{ id: string }[]>`
    insert into matching.introductions
      (reference, origin, advertiser_account_id, creator_account_id, campaign_id, owner_agent_id,
       advertiser_country_at_intro, creator_country_at_intro, status, sla_due_at, decided_at,
       rejection_reason_code)
    values (${nextReference()}, ${origin}, ${pair.brand}, ${pair.creator},
            ${origin === "creator_application" ? CAMPAIGN_IDS.a : null},
            ${status === "approved" ? agentA : null}, 'FR', 'FR', ${status},
            '2099-01-01T00:00:00Z', case when ${decided}::boolean then now() end, ${rejection})
    returning id::text`;
  if (row === undefined) throw new Error("no introduction");
  return row.id;
}

/** What the brand wrote into its contact request, with one format. */
async function submit(tx: Db, intro: string, brand: string): Promise<void> {
  const [row] = await tx<{ id: string }[]>`
    insert into matching.interest_submissions
      (introduction_id, submitted_by_account_id, submitted_by_role, kind, pitch, terms_version_id)
    values (${intro}, ${brand}, 'advertiser', 'brand_contact_request', ${PITCH},
            ${await termsInForce(tx)})
    returning id::text`;
  if (row === undefined) throw new Error("no submission");
  await tx`
    insert into matching.interest_submission_formats (submission_id, network_code, format_code)
    values (${row.id}, 'instagram', 'instagram_reel')`;
}

/** A claim written by the superuser: `holder` since two hours, ended an hour ago. */
async function expiredClaim(
  tx: Db,
  intro: string,
  holder: string,
): Promise<void> {
  await tx`
    update matching.introductions
       set status = 'in_review', claimed_by_agent_id = ${holder},
           claimed_at = now() - interval '2 hours', claim_expires_at = now() - interval '1 hour'
     where id = ${intro}`;
}

type Lock = {
  status: string;
  claimed_by_agent_id: string | null;
  claimed_at: Date | null;
  claim_expires_at: Date | null;
  live: boolean;
};

async function lockOf(tx: Db, intro: string): Promise<Lock> {
  const [row] = await tx<Lock[]>`
    select status::text, claimed_by_agent_id::text, claimed_at, claim_expires_at,
           coalesce(claim_expires_at > now(), false) as live
      from matching.introductions where id = ${intro}`;
  if (row === undefined) throw new Error("no introduction");
  return row;
}

/** The register lines of `intro`, in their order. */
function eventsOf(tx: Db, intro: string) {
  return tx<
    {
      event_type: string;
      subject_type: string;
      actor_account_id: string | null;
      payload: Record<string, unknown>;
    }[]
  >`
    select event_type, subject_type, actor_account_id::text, payload
      from audit.audit_events
     where subject_id = ${intro}
     order by recorded_at, seq`;
}

async function eventTypesOf(tx: Db, intro: string): Promise<string[]> {
  return (await eventsOf(tx, intro)).map((event) => event.event_type);
}

// the acts, as apps/api calls them ----------------------------------------------------------------

const OPEN = "select r.* from matching.open_introduction_review($1::uuid) r";
const RELEASE = "select matching.release_introduction_claim($1::uuid) as done";
const EXTEND = "select matching.extend_introduction_claim($1::uuid) as expires";
const FORCE =
  "select matching.force_release_introduction_claim($1::uuid, $2::text) as holder";
const READ = "select r.* from matching.read_own_introductions($1::uuid) r";

type Opened = {
  outcome: string;
  holder_account_id: string | null;
  claimed_at: Date | null;
  claim_expires_at: Date | null;
  origin: string | null;
  advertiser_account_id: string | null;
  creator_account_id: string | null;
  campaign_id: string | null;
  submissions: Row[] | null;
};

const ACCOUNTS: Record<string, Internal> = {
  [agentA]: "agent",
  [agentB]: "agent",
  [adminA]: "admin",
};

function context(
  accountId: string,
  aal: "aal1" | "aal2" = "aal2",
): UserContext {
  return { accountId, role: ACCOUNTS[accountId] ?? "agent", aal };
}

function asInternal<T = Row>(
  tx: Tx,
  accountId: string,
  statement: string,
  parameters: readonly Parameter[] = [],
  aal: "aal1" | "aal2" = "aal2",
): Promise<Outcome<T>> {
  const role = ACCOUNTS[accountId] ?? "agent";
  return actAsInternal(
    tx,
    role === "admin" ? "influx_admin" : "influx_agent",
    context(accountId, aal),
    () => run<T>(tx, statement, parameters),
  );
}

function open(
  tx: Tx,
  accountId: string,
  intro: string,
): Promise<Outcome<Opened>> {
  return asInternal<Opened>(tx, accountId, OPEN, [intro]);
}

// opening = claiming ------------------------------------------------------------------------------

describe("L4A-T9 opening an entry claims it (13 RG20, RG21; 15 C1, C2, RG35; modele §2, §3)", () => {
  it("L4A-T9 a free entry is claimed for claim_expiry_minutes: in_review, the first claim written, the parties, the campaign and the submissions served; introduction.claimed then introduction.reviewed", async () => {
    const result = await scenario(async (tx) => {
      const pair = await newPair(tx);
      const intro = await newIntro(tx, pair, { origin: "creator_application" });
      await submit(tx, intro, pair.brand);
      const [minutes] = await tx<{ value: number }[]>`
        select (value)::int as value from backoffice.operational_settings
         where key = 'claim_expiry_minutes'`;
      const opened = firstOf(await open(tx, agentA, intro));
      const [now] = await tx<{ now: Date }[]>`select now()`;
      return {
        pair,
        opened,
        minutes: minutes?.value,
        now: now?.now,
        lock: await lockOf(tx, intro),
        events: await eventsOf(tx, intro),
      };
    });
    expect(result.opened.outcome).toBe("claimed");
    expect(result.opened.holder_account_id).toBe(agentA);
    expect(result.opened.origin).toBe("creator_application");
    expect(result.opened.advertiser_account_id).toBe(result.pair.brand);
    expect(result.opened.creator_account_id).toBe(result.pair.creator);
    expect(result.opened.campaign_id).toBe(CAMPAIGN_IDS.a);
    expect(result.opened.submissions).toHaveLength(1);
    expect(result.opened.submissions?.[0]).toMatchObject({
      submitted_by_account_id: result.pair.brand,
      kind: "brand_contact_request",
      pitch: PITCH,
      formats: [{ network_code: "instagram", format_code: "instagram_reel" }],
    });
    expect(result.lock).toMatchObject({
      status: "in_review",
      claimed_by_agent_id: agentA,
      live: true,
    });
    expect(result.lock.claimed_at?.getTime()).toBe(result.now?.getTime());
    expect(
      (result.lock.claim_expires_at?.getTime() ?? 0) -
        (result.now?.getTime() ?? 0),
    ).toBe((result.minutes ?? 0) * 60_000);
    expect(result.events.map((event) => event.event_type)).toEqual([
      "introduction.claimed",
      "introduction.reviewed",
    ]);
    expect(
      result.events.every((event) => event.actor_account_id === agentA),
    ).toBe(true);
    expect(
      result.events.every((event) => event.subject_type === "introduction"),
    ).toBe(true);
    expect(result.events[1]?.payload).toMatchObject({ outcome: "claimed" });
  });

  it("L4A-T9 15 C2: a second agent reads a live claim read only with its holder, nothing changed, introduction.reviewed written; its holder opens it again as held", async () => {
    const result = await scenario(async (tx) => {
      const pair = await newPair(tx);
      const intro = await newIntro(tx, pair);
      await submit(tx, intro, pair.brand);
      firstOf(await open(tx, agentA, intro));
      const before = await lockOf(tx, intro);
      const second = firstOf(await open(tx, agentB, intro));
      const after = await lockOf(tx, intro);
      const again = firstOf(await open(tx, agentA, intro));
      return {
        pair,
        before,
        second,
        after,
        again,
        events: await eventsOf(tx, intro),
      };
    });
    expect(result.second).toMatchObject({
      outcome: "read_only",
      holder_account_id: agentA,
      advertiser_account_id: result.pair.brand,
      creator_account_id: result.pair.creator,
    });
    expect(result.second.submissions).toHaveLength(1);
    expect(result.after).toEqual(result.before);
    expect(result.again).toMatchObject({
      outcome: "held",
      holder_account_id: agentA,
    });
    expect(
      result.events.map((event) => [
        event.event_type,
        event.actor_account_id,
        event.payload.outcome,
      ]),
    ).toEqual([
      ["introduction.claimed", agentA, undefined],
      ["introduction.reviewed", agentA, "claimed"],
      ["introduction.reviewed", agentB, "read_only"],
      ["introduction.reviewed", agentA, "held"],
    ]);
  });

  it("L4A-T9 an expired claim is taken over: introduction.claim_expired first with its holder and its real expiry, then claimed and reviewed; the first claim kept", async () => {
    const result = await scenario(async (tx) => {
      const intro = await newIntro(tx, await newPair(tx));
      await expiredClaim(tx, intro, agentB);
      const before = await lockOf(tx, intro);
      const opened = firstOf(await open(tx, agentA, intro));
      return {
        before,
        opened,
        after: await lockOf(tx, intro),
        events: await eventsOf(tx, intro),
      };
    });
    expect(result.opened).toMatchObject({
      outcome: "claimed",
      holder_account_id: agentA,
    });
    expect(result.after.claimed_by_agent_id).toBe(agentA);
    expect(result.after.live).toBe(true);
    expect(result.after.claimed_at).toEqual(result.before.claimed_at);
    expect(result.events.map((event) => event.event_type)).toEqual([
      "introduction.claim_expired",
      "introduction.claimed",
      "introduction.reviewed",
    ]);
    expect(result.events[0]?.payload).toMatchObject({
      holder_account_id: agentB,
    });
    expect(
      new Date(String(result.events[0]?.payload.expired_at)).getTime(),
    ).toBe(result.before.claim_expires_at?.getTime());
  });

  it("L4A-T9 a closed entry (approved, rejected) answers closed and serves nothing, journaled; release, extension and forced release answer 55000 entry_closed", async () => {
    const result = await scenario(async (tx) => {
      const approved = await newIntro(tx, await newPair(tx), {
        status: "approved",
      });
      const rejected = await newIntro(tx, await newPair(tx), {
        status: "rejected",
      });
      const opened = [
        firstOf(await open(tx, agentA, approved)),
        firstOf(await open(tx, agentA, rejected)),
      ];
      return {
        opened,
        acts: [
          detailOf(await asInternal(tx, agentA, RELEASE, [approved])),
          detailOf(await asInternal(tx, agentA, EXTEND, [approved])),
          detailOf(
            await asInternal(tx, adminA, FORCE, [approved, "holder_absent"]),
          ),
        ],
        lock: await lockOf(tx, approved),
        events: await eventsOf(tx, approved),
      };
    });
    for (const opened of result.opened) {
      expect(opened).toEqual({
        outcome: "closed",
        holder_account_id: null,
        claimed_at: null,
        claim_expires_at: null,
        origin: null,
        advertiser_account_id: null,
        creator_account_id: null,
        campaign_id: null,
        submissions: null,
      });
    }
    expect(result.acts).toEqual([
      "55000 entry_closed",
      "55000 entry_closed",
      "55000 entry_closed",
    ]);
    expect(result.lock.claimed_by_agent_id).toBeNull();
    expect(
      result.events.map((event) => [event.event_type, event.payload.outcome]),
    ).toEqual([["introduction.reviewed", "closed"]]);
  });
});

// release, extension, forced release --------------------------------------------------------------

describe("L4A-T9 the holder gives back or extends, the admin lifts (15 C3, C4; file.md A8, A9)", () => {
  it("L4A-T9 the holder releases: the claim dead at once, in_review and the first claim kept, introduction.claim_released; another agent claims it next without claim_expired; a non-holder gets 55P03", async () => {
    const result = await scenario(async (tx) => {
      const intro = await newIntro(tx, await newPair(tx));
      firstOf(await open(tx, agentA, intro));
      const stranger = detailOf(await asInternal(tx, agentB, RELEASE, [intro]));
      const first = await lockOf(tx, intro);
      const released = codeOf(await asInternal(tx, agentA, RELEASE, [intro]));
      const dead = await lockOf(tx, intro);
      const again = detailOf(await asInternal(tx, agentA, RELEASE, [intro]));
      const next = firstOf(await open(tx, agentB, intro));
      return {
        stranger,
        first,
        released,
        dead,
        again,
        next,
        events: await eventsOf(tx, intro),
      };
    });
    expect(result.stranger).toBe(`55P03 ${agentA}`);
    expect(result.released).toBe("ok");
    expect(result.dead).toMatchObject({
      status: "in_review",
      claimed_by_agent_id: agentA,
      live: false,
    });
    expect(result.dead.claimed_at).toEqual(result.first.claimed_at);
    expect(result.dead.claim_expires_at).toEqual(result.first.claimed_at);
    expect(result.again).toBe("55P03 none");
    expect(result.next).toMatchObject({
      outcome: "claimed",
      holder_account_id: agentB,
    });
    expect(result.events.map((event) => event.event_type)).toEqual([
      "introduction.claimed",
      "introduction.reviewed",
      "introduction.claim_released",
      "introduction.claimed",
      "introduction.reviewed",
    ]);
    expect(result.events[2]?.payload).toEqual({ holder_account_id: agentA });
  });

  it("L4A-T9 file.md A9: the holder extends his live claim, queue.claim_extended on the queue entry; a non-holder gets 55P03 with the holder, an expired claim 55P03 none", async () => {
    const result = await scenario(async (tx) => {
      const intro = await newIntro(tx, await newPair(tx));
      firstOf(await open(tx, agentA, intro));
      const extended = firstOf(
        await asInternal<{ expires: Date }>(tx, agentA, EXTEND, [intro]),
      );
      const stranger = detailOf(await asInternal(tx, agentB, EXTEND, [intro]));
      const expired = await newIntro(tx, await newPair(tx));
      await expiredClaim(tx, expired, agentA);
      return {
        extended,
        stranger,
        lapsed: detailOf(await asInternal(tx, agentA, EXTEND, [expired])),
        lock: await lockOf(tx, intro),
        events: await eventsOf(tx, intro),
      };
    });
    expect(result.extended.expires).toEqual(result.lock.claim_expires_at);
    expect(result.stranger).toBe(`55P03 ${agentA}`);
    expect(result.lapsed).toBe("55P03 none");
    const extension = result.events.at(-1);
    expect(extension).toMatchObject({
      event_type: "queue.claim_extended",
      subject_type: "queue_entry",
      actor_account_id: agentA,
      payload: { queue_code: "introductions", holder_account_id: agentA },
    });
  });

  it("L4A-T9 15 C4: the admin lifts a live claim with a reason of the closed list, returns the holder, queue.claim_forced_release; an agent has no EXECUTE, an unknown reason 22023, no live claim 55P03 none", async () => {
    const result = await scenario(async (tx) => {
      const intro = await newIntro(tx, await newPair(tx));
      firstOf(await open(tx, agentA, intro));
      const byAgent = codeOf(
        await asInternal(tx, agentB, FORCE, [intro, "holder_absent"]),
      );
      const unknown = detailOf(
        await asInternal(tx, adminA, FORCE, [intro, "no_such_reason"]),
      );
      const lifted = firstOf(
        await asInternal<{ holder: string }>(tx, adminA, FORCE, [
          intro,
          "holder_absent",
        ]),
      );
      const lock = await lockOf(tx, intro);
      const twice = detailOf(
        await asInternal(tx, adminA, FORCE, [intro, "holder_absent"]),
      );
      const next = firstOf(await open(tx, agentB, intro));
      return {
        byAgent,
        unknown,
        lifted,
        lock,
        twice,
        next,
        events: await eventsOf(tx, intro),
      };
    });
    expect(result.byAgent).toBe("42501");
    expect(result.unknown).toBe("22023 reason");
    expect(result.lifted.holder).toBe(agentA);
    expect(result.lock).toMatchObject({ status: "in_review", live: false });
    expect(result.twice).toBe("55P03 none");
    expect(result.next.outcome).toBe("claimed");
    const forced = result.events.find(
      (event) => event.event_type === "queue.claim_forced_release",
    );
    expect(forced).toMatchObject({
      subject_type: "queue_entry",
      actor_account_id: adminA,
      payload: {
        queue_code: "introductions",
        holder_account_id: agentA,
        reason_code: "holder_absent",
      },
    });
    expect(result.events.map((event) => event.event_type)).not.toContain(
      "introduction.claim_expired",
    );
  });
});

// who may claim -----------------------------------------------------------------------------------

describe("L4A-T9 who may claim (15 RG36; modele §3; invariant 4)", () => {
  it("L4A-T9 aal1, a member and a suspended agent are refused at the four acts (42501); nothing written", async () => {
    const result = await scenario(async (tx) => {
      const pair = await newPair(tx);
      const intro = await newIntro(tx, pair);
      const answers: string[] = [];
      for (const statement of [OPEN, RELEASE, EXTEND]) {
        answers.push(
          codeOf(await asInternal(tx, agentA, statement, [intro], "aal1")),
        );
      }
      answers.push(
        codeOf(
          await asInternal(tx, adminA, FORCE, [intro, "holder_absent"], "aal1"),
        ),
      );
      for (const statement of [OPEN, RELEASE, EXTEND]) {
        answers.push(
          codeOf(
            await actAsMember(
              tx,
              "influx_advertiser",
              { accountId: pair.brand, role: "advertiser", aal: "aal1" },
              () => run(tx, statement, [intro]),
            ),
          ),
        );
      }
      await tx`
        update identity.accounts set status = 'suspended', suspended_at = now()
         where id = ${agentB}`;
      for (const statement of [OPEN, RELEASE, EXTEND]) {
        answers.push(codeOf(await asInternal(tx, agentB, statement, [intro])));
      }
      return {
        answers,
        lock: await lockOf(tx, intro),
        events: await eventTypesOf(tx, intro),
      };
    });
    expect(result.answers).toEqual(Array(10).fill("42501"));
    expect(result.lock).toMatchObject({
      status: "pending_review",
      claimed_by_agent_id: null,
    });
    expect(result.events).toEqual([]);
  });

  it("L4A-T9 15 RG36: the owner agent of a party's account is refused an open entry (42501) at the opening and the extension; an unknown id answers 42501", async () => {
    const result = await scenario(async (tx) => {
      const pair = await newPair(tx);
      await tx`update identity.accounts set owner_agent_id = ${agentA} where id = ${pair.brand}`;
      const intro = await newIntro(tx, pair);
      const opened = codeOf(await open(tx, agentA, intro));
      await expiredClaim(tx, intro, agentA);
      await tx`
        update matching.introductions set claim_expires_at = now() + interval '10 minutes'
         where id = ${intro}`;
      return {
        opened,
        extended: codeOf(await asInternal(tx, agentA, EXTEND, [intro])),
        byOther: firstOf(await open(tx, agentB, intro)).outcome,
        unknown: codeOf(await open(tx, agentA, randomUUID())),
        events: await eventsOf(tx, intro),
      };
    });
    expect(result.opened).toBe("42501");
    expect(result.extended).toBe("42501");
    expect(result.byOther).toBe("read_only");
    expect(result.unknown).toBe("42501");
    expect(
      result.events.map((event) => [event.event_type, event.actor_account_id]),
    ).toEqual([["introduction.reviewed", agentB]]);
  });

  it("L4A-T9 13 RG101: a claim, its release and its expiry change nothing of what the initiator reads", async () => {
    const seen = await scenario(async (tx) => {
      const pair = await newPair(tx);
      const intro = await newIntro(tx, pair);
      await submit(tx, intro, pair.brand);
      const read = async () =>
        firstOf(
          await actAsMember(
            tx,
            "influx_advertiser",
            { accountId: pair.brand, role: "advertiser", aal: "aal1" },
            () => run(tx, READ, [intro]),
          ),
        );
      const views = [await read()];
      firstOf(await open(tx, agentA, intro));
      views.push(await read());
      expect(codeOf(await asInternal(tx, agentA, RELEASE, [intro]))).toBe("ok");
      views.push(await read());
      firstOf(await open(tx, agentB, intro));
      views.push(await read());
      // an abandoned claim, as the clock would leave it
      const expired = await newIntro(tx, {
        brand: pair.brand,
        creator: await newAccount(tx, "creator"),
      });
      await expiredClaim(tx, expired, agentA);
      const abandoned = async () =>
        firstOf(
          await actAsMember(
            tx,
            "influx_advertiser",
            { accountId: pair.brand, role: "advertiser", aal: "aal1" },
            () => run(tx, READ, [expired]),
          ),
        );
      const expiredBefore = await abandoned();
      firstOf(await open(tx, agentB, expired));
      return { views, expired: [expiredBefore, await abandoned()] };
    });
    expect(seen.views[0]).toMatchObject({ state: "pending" });
    for (const view of seen.views) expect(view).toEqual(seen.views[0]);
    expect(seen.expired[0]).toMatchObject({ state: "pending" });
    expect(seen.expired[1]).toEqual(seen.expired[0]);
    for (const key of Object.keys(seen.views[0] ?? {})) {
      expect(key).not.toMatch(/claim|review/);
    }
  });
});

// the race ----------------------------------------------------------------------------------------

/** The connections of the race: the holder of the introduction's lock and two agents. */
const holder = connectAsLocalSuperuser({ max: 1 });
const callers = [
  connectAsLocalSuperuser({ max: 1 }),
  connectAsLocalSuperuser({ max: 1 }),
] as const;
/** What the race commits, removed when the file ends (the register and the accounts stay). */
const committed = { introductions: [] as string[] };

afterAll(async () => {
  await Promise.all([holder, ...callers].map((sql) => sql.end({ timeout: 1 })));
  if (committed.introductions.length === 0) return;
  const ids = committed.introductions;
  await localSuperuser().begin(async (tx) => {
    await tx.unsafe("set local session_replication_role = replica");
    await tx`delete from matching.introductions where id = any(${ids}::uuid[])`;
  });
});

describe("L4A-T9 two agents at once under committed connections (modele §2)", () => {
  it("L4A-T9 two agents open the same free entry at the same instant: one holder, the other read only with him, one introduction.claimed", async () => {
    const intro = await localSuperuser().begin((tx) =>
      newPair(tx).then((pair) => newIntro(tx, pair)),
    );
    committed.introductions.push(intro);
    let pending: Promise<string>[] = [];
    let waiting = 0;
    await holder.begin(async (held) => {
      const locked = await held`
        select 1 from matching.introductions where id = ${intro} for update`;
      expect(locked).toHaveLength(1);
      const [self] = await held<
        { pid: number }[]
      >`select pg_backend_pid() as pid`;
      const agents = [agentA, agentB];
      pending = callers.map((sql, index) =>
        sql.begin(async (tx) => {
          const agent = agents[index] ?? agentA;
          const outcome = await open(tx, agent, intro);
          if (outcome.outcome !== "rows") return `error ${detailOf(outcome)}`;
          const row = firstOf(outcome);
          return `${row.outcome} ${row.holder_account_id === agent ? "self" : "other"}`;
        }),
      );
      waiting = await lockWaitersBehind(localSuperuser(), self?.pid ?? 0, 2);
    });
    const answers = (await Promise.all(pending)).sort();
    expect(waiting).toBe(2);
    expect(answers).toEqual(["claimed self", "read_only other"]);
    const lock = await lockOf(localSuperuser(), intro);
    expect([agentA, agentB]).toContain(lock.claimed_by_agent_id);
    expect(lock.status).toBe("in_review");
    const types = await eventTypesOf(localSuperuser(), intro);
    expect(
      types.filter((type) => type === "introduction.claimed"),
    ).toHaveLength(1);
    expect(
      types.filter((type) => type === "introduction.reviewed"),
    ).toHaveLength(2);
  });
});

// T4 ----------------------------------------------------------------------------------------------

describe("L4A-T9 the six functions (T4)", () => {
  it("L4A-T9 T4: the four acts are SECURITY DEFINER of influx_intro_owner, empty search_path, executed by agents and admins (the forced release by the admin alone); the two helpers are invokers without EXECUTE", async () => {
    const functions = await scenario(
      (tx) => tx<Row[]>`
        select p.oid::regprocedure::text as signature, pg_get_userbyid(p.proowner) as owner,
               p.prosecdef as definer, p.proconfig as config,
               coalesce((select array_agg(pg_get_userbyid(a.grantee)::text
                                          order by pg_get_userbyid(a.grantee))
                           from aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a
                          where a.privilege_type = 'EXECUTE' and a.grantee <> p.proowner),
                        '{}') as grantees
          from pg_proc p
         where p.pronamespace = 'matching'::regnamespace
           and p.proname in ('require_introduction_agent', 'lock_held_introduction',
                             'open_introduction_review', 'release_introduction_claim',
                             'extend_introduction_claim', 'force_release_introduction_claim')
         order by 1`,
    );
    const internal = ["influx_admin", "influx_agent"];
    const config = ['search_path=""'];
    const owner = "influx_intro_owner";
    expect(functions).toEqual([
      {
        signature: "matching.extend_introduction_claim(uuid)",
        owner,
        definer: true,
        config,
        grantees: internal,
      },
      {
        signature: "matching.force_release_introduction_claim(uuid,text)",
        owner,
        definer: true,
        config,
        grantees: ["influx_admin"],
      },
      {
        signature: "matching.lock_held_introduction(uuid,uuid)",
        owner,
        definer: false,
        config,
        grantees: [],
      },
      {
        signature: "matching.open_introduction_review(uuid)",
        owner,
        definer: true,
        config,
        grantees: internal,
      },
      {
        signature: "matching.release_introduction_claim(uuid)",
        owner,
        definer: true,
        config,
        grantees: internal,
      },
      {
        signature: "matching.require_introduction_agent(boolean)",
        owner,
        definer: false,
        config,
        grantees: [],
      },
    ]);
  });

  it("L4A-T9 the helpers are out of reach: an agent calling lock_held_introduction() or require_introduction_agent() directly gets 42501; no member nor internal role reads the lock through a member role", async () => {
    const result = await scenario(async (tx) => {
      const intro = await newIntro(tx, await newPair(tx));
      return {
        lockHeld: codeOf(
          await asInternal(
            tx,
            agentA,
            "select * from matching.lock_held_introduction($1::uuid, $2::uuid)",
            [intro, agentA],
          ),
        ),
        require: codeOf(
          await asInternal(
            tx,
            agentA,
            "select matching.require_introduction_agent(false)",
          ),
        ),
        members: await tx<{ role: string; reads: boolean }[]>`
          select r as role,
                 has_column_privilege(r, 'matching.introductions', 'claimed_by_agent_id', 'SELECT')
                   or has_column_privilege(r, 'matching.introductions', 'claim_expires_at', 'SELECT')
                   as reads
            from unnest(array['influx_advertiser', 'influx_creator']) r
           order by 1`,
      };
    });
    expect(result.lockHeld).toBe("42501");
    expect(result.require).toBe("42501");
    expect(result.members).toEqual([
      { role: "influx_advertiser", reads: false },
      { role: "influx_creator", reads: false },
    ]);
  });
});
