// L4D line 04 (jalons/l4d/modele.md §6; 13 RG78, RG88, RG94, RG111; 16 RG101; 0429; founder 2026-12-24):
// what the worker reads to write an introduction e-mail, matching.introduction_email_context().
// - TM2.2 the reveal confirmation of each party: reference, instant of the reveal, the brand's legal
//   name, the creator's public alias, the owner agent's first name, the campaign (its internal
//   reference to the brand alone), the CGU version and acceptance instant OF THE RECIPIENT.
// - An invitation names nobody; a refusal by INFLUXX carries its typed reason alone.
// - The door: a line in processing for the calling worker only (55000), a worker identifier (22023),
//   EXECUTE influx_worker alone (42501 for a member or an agent).
// - The two policies of influx_intro_owner outside a member session (I-4): the brand's profile and the
//   agent's first name of a REVEALED introduction only; nothing of a contact.
// Each case runs in a rolled-back transaction of the local superuser, which writes the fixtures
// outside the guards and acts as the worker does.
import {
  accountIdOf,
  inRolledBackTransaction,
  type UserContext,
} from "@influx/test-kit/db";
import { randomInt, randomUUID } from "node:crypto";
import type postgres from "postgres";
import { beforeAll, describe, expect, it } from "vitest";
import {
  actAs,
  actAsInternal,
  actAsMember,
  localSuperuser,
  testDataSet,
} from "./support.ts";

type Tx = postgres.TransactionSql;
type Row = Record<string, unknown>;
type Parameter = postgres.ParameterOrJSON<never> | null | undefined;

const agentA = accountIdOf("agent", "a");
const WORKER = "w-l4d-04";
const CONTEXT =
  "select c.* from matching.introduction_email_context($1::bigint, $2::text) c";

type Outcome<T> =
  | { outcome: "rows"; rows: T[] }
  | { outcome: "error"; code: string; detail: string | undefined };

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

function codeOf(outcome: Outcome<unknown>): string {
  return outcome.outcome === "error" ? outcome.code : "ok";
}

function rowsOf<T>(outcome: Outcome<T>): T[] {
  if (outcome.outcome !== "rows") {
    throw new Error(
      `expected rows, got ${outcome.code} ${outcome.detail ?? ""}`,
    );
  }
  return outcome.rows;
}

function scenario<T>(fn: (tx: Tx) => Promise<T>): Promise<T> {
  return inRolledBackTransaction(localSuperuser(), fn);
}

beforeAll(async () => {
  await testDataSet();
});

// the fixtures ------------------------------------------------------------------------------------

let sequence = randomInt(0, 900000);

function nextReference(): string {
  sequence += 1;
  return `MER-2096-${String(sequence % 1000000).padStart(6, "0")}`;
}

async function newAccount(
  tx: Tx,
  role: "advertiser" | "creator",
  language: "fr" | "en",
): Promise<string> {
  const id = randomUUID();
  await tx`
    insert into identity.accounts
      (id, auth_user_id, email, email_verified_at, country_code, preferred_language, display_name,
       is_adult_attested, adult_attested_at, declared_status, timezone)
    values (${id}, ${randomUUID()}, ${`l4d-04-${id}@example.test`}, now(), 'FR', ${language},
            'L4D 04 Person', true, now(), ${role === "creator" ? "individual" : "business"},
            ${role === "creator" ? "America/Toronto" : "Europe/Paris"})`;
  await tx`insert into identity.account_roles (account_id, role) values (${id}, ${role})`;
  return id;
}

type Pair = { brand: string; creator: string; alias: string };

async function newPair(tx: Tx): Promise<Pair> {
  const brand = await newAccount(tx, "advertiser", "fr");
  await tx`
    insert into profiles.advertiser_profiles
      (account_id, legal_name, primary_sector_code, company_size_band)
    values (${brand}, 'L4D-04 Maison', 'beauty_personal_care', '11_50')`;
  const creator = await newAccount(tx, "creator", "en");
  const [row] = await tx<{ alias: string }[]>`
    insert into profiles.creator_public_profiles
      (account_id, alias, residence_country_code, headline)
    values (${creator}, profiles.new_creator_alias(), 'FR', 'L4D-04 creator')
    returning alias`;
  await tx`
    update profiles.creator_public_profiles set status = 'published', published_at = now()
     where account_id = ${creator}`;
  return { brand, creator, alias: String(row?.alias) };
}

async function outsideTheGuards(
  tx: Tx,
  fn: () => Promise<unknown>,
): Promise<void> {
  await tx.unsafe("set local session_replication_role = replica");
  await fn();
  await tx.unsafe("set local session_replication_role = origin");
}

async function termsInForce(tx: Tx): Promise<{ id: string; label: string }> {
  const [row] = await tx<{ id: string; label: string }[]>`
    select id::text, version_label as label
      from identity.terms_versions
     where id = (select id from identity.terms_in_force('terms_of_service', 'fr'))`;
  if (row === undefined) throw new Error("no CGU version in force");
  return row;
}

/** An introduction owned by agent a, both parties accepted at distinct instants, revealed or not. */
async function newIntro(
  tx: Tx,
  pair: Pair,
  fields: { revealed: boolean; reason?: string | null },
): Promise<{ id: string; reference: string }> {
  const terms = await termsInForce(tx);
  const reference = nextReference();
  const [row] = await tx<{ id: string }[]>`
    insert into matching.introductions
      (reference, origin, advertiser_account_id, creator_account_id, owner_agent_id,
       advertiser_country_at_intro, creator_country_at_intro, status, sla_due_at, decided_at,
       advertiser_accepted_at, advertiser_terms_version_id, creator_accepted_at,
       creator_terms_version_id)
    values (${reference}, 'brand_contact_request', ${pair.brand}, ${pair.creator}, ${agentA},
            'FR', 'FR', 'approved', '2099-01-01T00:00:00Z', now(),
            '2026-12-20T15:05:00Z', ${terms.id}::uuid, '2026-12-21T08:00:00Z', ${terms.id}::uuid)
    returning id::text`;
  if (row === undefined) throw new Error("no introduction");
  if (fields.revealed) {
    await outsideTheGuards(
      tx,
      () =>
        tx`update matching.introductions set identity_revealed_at = '2026-12-24T09:30:00Z'
            where id = ${row.id}`,
    );
  }
  return { id: row.id, reference };
}

/** Queues the `kind` e-mail of `intro` to `account` and puts its line in processing for WORKER. */
async function queued(
  tx: Tx,
  intro: string,
  kind: string,
  account: string,
  worker = WORKER,
): Promise<string> {
  await tx.unsafe(
    "select matching.queue_introduction_email($1, $2::matching.introduction_email_kind, $3, gen_random_uuid())",
    [intro, kind, account],
  );
  const [row] = await tx<{ id: string }[]>`
    select outbox_event_id::text as id from matching.introduction_emails
     where introduction_id = ${intro} and email_kind = ${kind}::matching.introduction_email_kind
       and recipient_account_id = ${account}`;
  if (row === undefined) throw new Error("no e-mail line");
  await outsideTheGuards(
    tx,
    () => tx`
      update leads.outbox_events
         set status = 'processing', locked_by = ${worker}, locked_at = now(), attempts = 1
       where id = ${row.id}::bigint`,
  );
  return row.id;
}

function asWorker<T = Row>(
  tx: Tx,
  statement: string,
  parameters: readonly Parameter[],
): Promise<Outcome<T>> {
  return actAs(tx, "worker", () => run<T>(tx, statement, parameters));
}

function member(
  accountId: string,
  role: "advertiser" | "creator",
): UserContext {
  return { accountId, role, aal: "aal1" };
}

// the cases ---------------------------------------------------------------------------------------

describe("TM2.2 the facts of a reveal confirmation (0429; 13 RG78)", () => {
  it("TM2.2 each party reads the two names, the agent, the campaign and ITS OWN CGU and date, in its language and zone; the creator never the brand's internal reference", async () => {
    const outcome = await scenario(async (tx) => {
      const pair = await newPair(tx);
      const intro = await newIntro(tx, pair, { revealed: true });
      const brandLine = await queued(
        tx,
        intro.id,
        "reveal_confirmation",
        pair.brand,
      );
      const creatorLine = await queued(
        tx,
        intro.id,
        "reveal_confirmation",
        pair.creator,
      );
      const brand = rowsOf(await asWorker(tx, CONTEXT, [brandLine, WORKER]));
      const creator = rowsOf(
        await asWorker(tx, CONTEXT, [creatorLine, WORKER]),
      );
      const [agent] = await tx<{ first_name: string }[]>`
        select first_name from identity.agent_profiles where account_id = ${agentA}`;
      const terms = await termsInForce(tx);
      return { pair, intro, brand, creator, agent: agent?.first_name, terms };
    });
    const [brand] = outcome.brand;
    const [creator] = outcome.creator;
    expect(brand).toEqual(
      expect.objectContaining({
        introduction_id: outcome.intro.id,
        email_kind: "reveal_confirmation",
        recipient_side: "advertiser",
        locale: "fr",
        time_zone: "Europe/Paris",
        reference: outcome.intro.reference,
        origin: "brand_contact_request",
        brand_name: "L4D-04 Maison",
        creator_alias: outcome.pair.alias,
        agent_first_name: outcome.agent,
        terms_version_label: outcome.terms.label,
      }),
    );
    expect(new Date(brand?.revealed_at as string).toISOString()).toBe(
      "2026-12-24T09:30:00.000Z",
    );
    expect(new Date(brand?.terms_accepted_at as string).toISOString()).toBe(
      "2026-12-20T15:05:00.000Z",
    );
    expect(creator).toEqual(
      expect.objectContaining({
        recipient_side: "creator",
        locale: "en",
        time_zone: "America/Toronto",
        brand_name: "L4D-04 Maison",
        creator_alias: outcome.pair.alias,
        campaign_reference: null,
      }),
    );
    expect(new Date(creator?.terms_accepted_at as string).toISOString()).toBe(
      "2026-12-21T08:00:00.000Z",
    );
    // never an address, a phone, a page nor an amount in what the worker reads
    for (const row of [brand, creator]) {
      expect(JSON.stringify(row)).not.toContain("@");
      expect(Object.keys(row ?? {})).not.toEqual(
        expect.arrayContaining(["email", "phone", "contact_email", "amount"]),
      );
    }
  });

  it("an invitation names nobody; a refusal by INFLUXX carries its typed reason alone; a line without a journal line gives no row", async () => {
    const outcome = await scenario(async (tx) => {
      const pair = await newPair(tx);
      const intro = await newIntro(tx, pair, { revealed: false });
      const invitation = await queued(tx, intro.id, "invitation", pair.creator);
      const read = rowsOf(await asWorker(tx, CONTEXT, [invitation, WORKER]));
      const otherPair = await newPair(tx);
      const declined = await newIntro(tx, otherPair, { revealed: false });
      await outsideTheGuards(
        tx,
        () => tx`
          update matching.introductions
             set status = 'rejected', rejection_reason_code = 'off_brief'
           where id = ${declined.id}`,
      );
      const rejection = await queued(
        tx,
        declined.id,
        "rejection_motivated",
        otherPair.brand,
      );
      const motivated = rowsOf(
        await asWorker(tx, CONTEXT, [rejection, WORKER]),
      );
      // a line of brevo_transactional in processing whose journal line is gone
      await outsideTheGuards(
        tx,
        () =>
          tx`delete from matching.introduction_emails where outbox_event_id = ${invitation}::bigint`,
      );
      const orphan = rowsOf(await asWorker(tx, CONTEXT, [invitation, WORKER]));
      return { read, motivated, orphan };
    });
    expect(outcome.read).toEqual([
      expect.objectContaining({
        email_kind: "invitation",
        brand_name: null,
        creator_alias: null,
        agent_first_name: null,
        campaign_title: null,
        revealed_at: null,
        terms_version_label: null,
        rejection_reason_code: null,
      }),
    ]);
    expect(outcome.motivated).toEqual([
      expect.objectContaining({
        email_kind: "rejection_motivated",
        rejection_reason_code: "off_brief",
        brand_name: null,
      }),
    ]);
    expect(outcome.orphan).toEqual([]);
  });
});

describe("L4D-04 the door of the worker (0429)", () => {
  it("L4D-04 another worker or a line not in processing: 55000; a malformed worker: 22023; a member or an agent: 42501", async () => {
    const outcome = await scenario(async (tx) => {
      const pair = await newPair(tx);
      const intro = await newIntro(tx, pair, { revealed: true });
      const line = await queued(
        tx,
        intro.id,
        "reveal_confirmation",
        pair.brand,
      );
      const other = codeOf(await asWorker(tx, CONTEXT, [line, "w-other"]));
      const malformed = codeOf(
        await asWorker(tx, CONTEXT, [line, "bad worker!"]),
      );
      const asBrand = codeOf(
        await actAsMember(
          tx,
          "influx_advertiser",
          member(pair.brand, "advertiser"),
          () => run(tx, CONTEXT, [line, WORKER]),
        ),
      );
      const asAgent = codeOf(
        await actAsInternal(
          tx,
          "influx_agent",
          { accountId: agentA, role: "agent", aal: "aal2" },
          () => run(tx, CONTEXT, [line, WORKER]),
        ),
      );
      await outsideTheGuards(
        tx,
        () => tx`update leads.outbox_events set status = 'pending', locked_by = null, locked_at = null
                  where id = ${line}::bigint`,
      );
      const pending = codeOf(await asWorker(tx, CONTEXT, [line, WORKER]));
      return { other, malformed, asBrand, asAgent, pending };
    });
    expect(outcome).toEqual({
      other: "55000",
      malformed: "22023",
      asBrand: "42501",
      asAgent: "42501",
      pending: "55000",
    });
  });
});

describe("L4D-04 I-4: what influx_intro_owner reads outside a member session (0429)", () => {
  it("L4D-04 the brand's profile and the agent's first name of a revealed introduction only; nothing before the reveal; never a contact of the brand", async () => {
    const outcome = await scenario(async (tx) => {
      const revealedPair = await newPair(tx);
      await newIntro(tx, revealedPair, { revealed: true });
      const hiddenPair = await newPair(tx);
      await newIntro(tx, hiddenPair, { revealed: false });
      await tx.unsafe("set local role influx_intro_owner");
      const brands = await tx<{ account_id: string }[]>`
        select account_id::text from profiles.advertiser_profiles
         where account_id in (${revealedPair.brand}, ${hiddenPair.brand})`;
      const agents = await tx<{ n: number }[]>`
        select count(*)::int as n from identity.agent_profiles where account_id = ${agentA}`;
      const contact = await run(
        tx,
        "select contact_email from profiles.advertiser_contact_details limit 1",
      );
      await tx.unsafe("reset role");
      return {
        brands: brands.map((row) => row.account_id),
        agents: agents[0]?.n,
        contact: codeOf(contact),
        revealed: revealedPair.brand,
      };
    });
    expect(outcome.brands).toEqual([outcome.revealed]);
    expect(outcome.agents).toBe(1);
    expect(outcome.contact).toBe("42501");
  });
});
