// RUG fix-5 — the brand withdraws a campaign never published (0339; D99, founder 2026-12-08:
// « Suppression = retrait journalisé », reading (a); 09 RG3 note, RG5; 04 §5.4; 03 §3.3; 18 T14).
//   RUG-fix-5  the door campaigns.withdraw_own_campaign(): a draft, a refused and a submitted campaign
//              withdrawn, their state kept (six states, RG3), the author and the instant, the register
//              line; a submitted one leaves queue 7 (its entry withdrawn, its claim lifted, a decision
//              then refused); published, paused, closed and a campaign once published refused (55000
//              campaign_not_withdrawable); another brand's, unknown, already withdrawn: 42501; after
//              it, every door and every read of the brand and of an agent finds nothing; the export
//              and the erasure keep it. Then POST /v1/me/campaigns/:id/withdraw through the pools of
//              apps/api: 200 no-store, 404 everywhere afterwards (T14), 409 for a published campaign.
// The door cases run in a rolled-back transaction of the local superuser, which acts as apps/api does
// (support.ts); the route cases use the COMMITTED fixtures of campaign-routes-kit.ts.
import {
  accountIdOf,
  CAMPAIGN_IDS,
  inRolledBackTransaction,
} from "@influx/test-kit/db";
import { randomUUID } from "node:crypto";
import type postgres from "postgres";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { campaignCalendar } from "./campaign-dates-kit.ts";
import { putCampaignInState } from "./campaign-publication-kit.ts";
import {
  openCampaignRouteFixtures,
  URL_CAMPAIGNS,
  type CampaignRouteFixtures,
  type Member,
  type Server,
} from "./campaign-routes-kit.ts";
import {
  actAs,
  actAsInternal,
  actAsMember,
  bindRequestSession,
  localSuperuser,
  testDataSet,
} from "./support.ts";

type Tx = postgres.TransactionSql;
type Row = Record<string, unknown>;
type Parameter = postgres.ParameterOrJSON<never> | null | undefined;

const CALENDAR = campaignCalendar();

const INSUFFICIENT_PRIVILEGE = "42501";
const NOT_IN_PREREQUISITE_STATE = "55000";
const CHECK_VIOLATION = "23514";
const NO_DATA_FOUND = "P0002";

const brandA = accountIdOf("advertiser", "a");
const brandB = accountIdOf("advertiser", "b");
const creatorA = accountIdOf("creator", "a");
const agentA = accountIdOf("agent", "a");
const adminA = accountIdOf("admin", "a");
const adminB = accountIdOf("admin", "b");
const campaignA = CAMPAIGN_IDS.a;
const campaignB = CAMPAIGN_IDS.b;
const UNKNOWN = "00000000-0000-4000-8000-0000000fffff";

const WITHDRAW = "select * from campaigns.withdraw_own_campaign($1::uuid)";

let fx: CampaignRouteFixtures;

beforeAll(async () => {
  await testDataSet();
  fx = await openCampaignRouteFixtures();
});

afterAll(async () => {
  await fx.close();
});

function scenario<T>(fn: (tx: Tx) => Promise<T>): Promise<T> {
  return inRolledBackTransaction(localSuperuser(), fn);
}

type Refusal = {
  outcome: "error";
  code: string;
  message: string;
  detail: string | undefined;
};
type Outcome<T> = { outcome: "rows"; rows: T[] } | Refusal;

/** One statement in a savepoint of `tx`: its rows, or its SQLSTATE, message and detail. */
async function run<T = Row>(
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

function rowsOf<T>(outcome: Outcome<T>): T[] {
  if (outcome.outcome === "error") {
    throw new Error(
      `${outcome.code} ${outcome.message} (${outcome.detail ?? ""})`,
    );
  }
  return outcome.rows;
}

function refused(code: string, message?: string, detail?: string): unknown {
  return expect.objectContaining({
    outcome: "error",
    code,
    ...(message === undefined ? {} : { message }),
    ...(detail === undefined ? {} : { detail }),
  });
}

function asBrand<T>(tx: Tx, account: string, fn: () => Promise<T>): Promise<T> {
  return actAsMember(
    tx,
    "influx_advertiser",
    { accountId: account, role: "advertiser", aal: "aal1" },
    fn,
  );
}

function asAgent<T>(tx: Tx, fn: () => Promise<T>): Promise<T> {
  return actAsInternal(
    tx,
    "influx_agent",
    { accountId: agentA, role: "agent", aal: "aal2" },
    fn,
  );
}

function asAdmin<T>(tx: Tx, account: string, fn: () => Promise<T>): Promise<T> {
  return actAsInternal(
    tx,
    "influx_admin",
    { accountId: account, role: "admin", aal: "aal2" },
    fn,
  );
}

function withdraw(
  tx: Tx,
  campaign: string = campaignA,
  account: string = brandA,
): Promise<Outcome<{ withdrawn_at: Date }>> {
  return asBrand(tx, account, () =>
    run<{ withdrawn_at: Date }>(tx, WITHDRAW, [campaign]),
  );
}

// the fixtures -----------------------------------------------------------------------------------

/** Completes the draft of brand A (the data set holds one row in each list), its profile published. */
async function readyA(tx: Tx): Promise<void> {
  await tx`
    update profiles.advertiser_profiles set status = 'published' where account_id = ${brandA}`;
  const columns = {
    title: "Withdrawn outdoor kit",
    campaign_type_code: "product_placement",
    public_summary: "s".repeat(120),
    brief: "b".repeat(300),
    product_description: "A light tent for two",
    sector_code: "sports_leisure",
    product_is_sent: false,
    usage_rights_code: "organic_repost",
    usage_rights_duration_band: "3m",
    usage_rights_territory_scope: "selected_countries",
    exclusivity_band: "none",
    content_review_delay: "5bd",
    currency: "EUR",
    remuneration_kind: "cash",
    per_creator_budget_band_code: "500_1000",
    creators_wanted: 3,
    applications_close_on: CALENDAR.applicationsCloseOn,
    content_due_on: CALENDAR.contentDueOn,
    starts_on: CALENDAR.startsOn,
    ends_on: CALENDAR.endsOn,
  };
  await tx`update campaigns.campaigns set ${tx(columns)} where id = ${campaignA}`;
}

/** A new empty draft of `account`, written as the fixture role (RG108: a draft lacks anything). */
async function draftOf(tx: Tx, account: string): Promise<string> {
  const [row] = await tx<{ id: string }[]>`
    insert into campaigns.campaigns (advertiser_account_id) values (${account})
    returning id::text`;
  if (row === undefined) throw new Error("no campaign");
  return row.id;
}

/** A new active brand, its profile published, written as the fixture role. */
async function newBrand(tx: Tx): Promise<string> {
  const id = randomUUID();
  await tx`
    insert into identity.accounts
      (id, auth_user_id, email, email_verified_at, country_code, preferred_language, display_name,
       is_adult_attested, adult_attested_at, declared_status)
    values (${id}, ${randomUUID()}, ${`rug-fix-5-${id}@example.test`}, now(), 'FR', 'fr',
            'RUG fix-5 Person', true, now(), 'business')`;
  await tx`insert into identity.account_roles (account_id, role) values (${id}, 'advertiser')`;
  await tx`
    insert into profiles.advertiser_profiles (account_id, legal_name)
    values (${id}, 'RUG fix-5 Brand')`;
  return id;
}

/** Campaign A submitted by its brand: the id of its open entry. */
async function submittedA(tx: Tx): Promise<string> {
  await readyA(tx);
  rowsOf(
    await asBrand(tx, brandA, () =>
      run(
        tx,
        "select * from campaigns.submit_own_campaign($1::uuid, $2::text)",
        [campaignA, null],
      ),
    ),
  );
  const [entry] = await tx<{ id: string }[]>`
    select id::text from campaigns.campaign_review_entries
     where campaign_id = ${campaignA} and state = 'open'`;
  if (entry === undefined) throw new Error("no open entry");
  return entry.id;
}

/** The agent claims the entry: the version token. */
async function claim(tx: Tx, entry: string): Promise<string> {
  const [opened] = rowsOf(
    await asAgent(tx, () =>
      run<{ review_token: string | null }>(
        tx,
        "select * from campaigns.open_campaign_review_entry($1::uuid)",
        [entry],
      ),
    ),
  );
  if (opened?.review_token == null) throw new Error("no claim");
  return opened.review_token;
}

type Withdrawal = {
  status: string;
  withdrawn_at: Date | null;
  withdrawn_by: string | null;
  erased: boolean;
};

async function withdrawalOf(
  tx: Tx,
  campaign: string = campaignA,
): Promise<Withdrawal> {
  const [row] = await tx<Withdrawal[]>`
    select status::text, withdrawn_at, withdrawn_by_account_id::text as withdrawn_by,
           erased_at is not null as erased
      from campaigns.campaigns where id = ${campaign}`;
  if (row === undefined) throw new Error("no campaign");
  return row;
}

type RegisterLine = {
  event_type: string;
  actor_type: string;
  actor_account_id: string | null;
  payload: Record<string, unknown>;
  occurred_at: Date;
};

async function withdrawalLines(
  tx: Tx,
  campaign: string = campaignA,
): Promise<RegisterLine[]> {
  return tx<RegisterLine[]>`
    select event_type, actor_type::text as actor_type, actor_account_id::text as actor_account_id,
           payload, occurred_at
      from audit.audit_events
     where subject_type = 'campaign' and subject_id = ${campaign}
       and event_type = 'campaign.withdrawn'
     order by seq`;
}

/** What the brand reads of campaign A: the row, one of its lists, its entries of queue 7. */
async function brandReads(tx: Tx, account: string = brandA): Promise<Row> {
  return asBrand(tx, account, async () => {
    const [row] = rowsOf(
      await run<Row>(
        tx,
        `select (select count(*)::int from campaigns.campaigns where id = $1::uuid) as campaign,
                (select count(*)::int from campaigns.campaign_deliverables
                  where campaign_id = $1::uuid) as deliverables,
                (select count(*)::int from campaigns.campaign_review_entries
                  where campaign_id = $1::uuid) as entries`,
        [campaignA],
      ),
    );
    return row ?? {};
  });
}

/** What an agent reads of campaign A: the row, a list, the snapshots, the entries, the interventions. */
async function agentReads(tx: Tx): Promise<Row> {
  return asAgent(tx, async () => {
    const [row] = rowsOf(
      await run<Row>(
        tx,
        `select (select count(*)::int from campaigns.campaigns where id = $1::uuid) as campaign,
                (select count(*)::int from campaigns.campaign_deliverables
                  where campaign_id = $1::uuid) as deliverables,
                (select count(*)::int from campaigns.campaign_review_entries
                  where campaign_id = $1::uuid) as entries,
                (select count(*)::int from campaigns.agent_interventions
                  where campaign_id = $1::uuid) as interventions`,
        [campaignA],
      ),
    );
    return row ?? {};
  });
}

async function outboxCount(tx: Tx, account: string = brandA): Promise<number> {
  const [row] = await tx<{ n: number }[]>`
    select count(*)::int as n from leads.outbox_events
     where subject_key = ${`account:${account}`} and event_type = 'campaign.decision'`;
  return row?.n ?? -1;
}

// the export and the erasure, as E-5 runs them (the helpers of t8-privacy-execution) ---------------

async function deposit(
  tx: Tx,
  account: string,
  type: "access" | "erasure",
): Promise<string> {
  const [row] = await tx<{ id: string }[]>`
    insert into backoffice.data_subject_requests (request_type, requester_account_id)
    values (${type}::backoffice.data_request_type, ${account})
    returning id::text`;
  if (row === undefined) throw new Error("no request");
  return row.id;
}

async function inSession<T>(
  tx: Tx,
  statement: string,
  parameters: readonly Parameter[],
): Promise<Outcome<T>> {
  await bindRequestSession(tx, String(parameters[0]));
  return run<T>(tx, statement, parameters);
}

/** The whole approval: the dual control requested by B, confirmed and consumed by A with R. */
async function approve(
  tx: Tx,
  dataRequest: string,
  type: "access" | "erasure",
): Promise<void> {
  const payload = JSON.stringify({
    request_id: dataRequest,
    request_type: type,
  });
  const requested = await asAdmin(tx, adminB, () =>
    run<{ id: string }>(
      tx,
      "select backoffice.request_dual_control('privacy.approve_data_request', $1::text::jsonb, $2)::text as id",
      [payload, "request_instructed"],
    ),
  );
  const dualControl = String(rowsOf(requested)[0]?.id);
  const [session] = await tx<{ id: string }[]>`
    insert into identity.sessions (token_hash, account_id, surface, mfa_method, user_agent_summary)
    values (sha256(gen_random_uuid()::text::bytea), ${adminA}, 'backoffice', 'totp', 'firefox.linux')
    returning id::text`;
  const sessionId = String(session?.id);
  rowsOf(
    await asAdmin(tx, adminA, () =>
      inSession(
        tx,
        "select backoffice.confirm_dual_control($1::uuid, $2::uuid, $3) as mode",
        [sessionId, dualControl, null],
      ),
    ),
  );
  rowsOf(
    await asAdmin(tx, adminA, () =>
      inSession(
        tx,
        "select backoffice.approve_data_request_execution($1::uuid, $2::uuid, $3::uuid, " +
          "$4::backoffice.data_request_type, $5)",
        [sessionId, dualControl, dataRequest, type, "request_instructed"],
      ),
    ),
  );
}

async function execute(
  tx: Tx,
  dataRequest: string,
  notice: unknown,
): Promise<void> {
  rowsOf(
    await actAs(tx, "privacy", () =>
      run(
        tx,
        "select request_type from privacy.execute_request($1::uuid, $2::text::jsonb)",
        [dataRequest, notice === null ? null : JSON.stringify(notice)],
      ),
    ),
  );
}

const CATEGORIES = [
  "account",
  "advertiser_profile",
  "creator_profile",
  "consents",
  "terms_acceptances",
  "sessions",
  "transactional_emails",
  "email_changes",
  "email_delivery_incidents",
  "delivery_reports",
  "brevo_events",
  "activity_log",
  "error_reports",
  "data_requests",
  "recipients",
] as const;

const NOTICE = {
  language: "en",
  title: "Your data held by INFLUXX",
  categories: Object.fromEntries(
    CATEGORIES.map((key) => [key, `Purpose and retention of ${key}`]),
  ),
};

async function exportOf(tx: Tx, account: string): Promise<string> {
  const dataRequest = await deposit(tx, account, "access");
  await approve(tx, dataRequest, "access");
  await execute(tx, dataRequest, NOTICE);
  const [stored] = await tx<{ content: string }[]>`
    select content from privacy.data_exports where request_id = ${dataRequest}`;
  return String(stored?.content);
}

async function eraseOf(tx: Tx, account: string): Promise<void> {
  const dataRequest = await deposit(tx, account, "erasure");
  await approve(tx, dataRequest, "erasure");
  await execute(tx, dataRequest, null);
}

// ---------------------------------------------------------------------------------------------
// The door (D99, 0339)
// ---------------------------------------------------------------------------------------------

describe("RUG-fix-5 the brand withdraws a draft, refused or submitted campaign never published (D99, 09 RG3 note)", () => {
  it("withdraws a draft: the state kept, its author and its instant, one register line of the brand, no e-mail; the brand then reads nothing of it", async () => {
    const outcome = await scenario(async (tx) => {
      await readyA(tx);
      const before = await brandReads(tx);
      const withdrawn = await withdraw(tx);
      return {
        before,
        withdrawn,
        row: await withdrawalOf(tx),
        lines: await withdrawalLines(tx),
        after: await brandReads(tx),
        emails: await outboxCount(tx),
      };
    });
    // the data set holds one row in each list and a past entry of queue 7
    expect(outcome.before).toEqual({
      campaign: 1,
      deliverables: 1,
      entries: 1,
    });
    expect(outcome.withdrawn).toEqual({
      outcome: "rows",
      rows: [{ withdrawn_at: expect.any(Date) }],
    });
    expect(outcome.row).toEqual({
      status: "draft",
      withdrawn_at: expect.any(Date),
      withdrawn_by: brandA,
      erased: false,
    });
    expect(outcome.lines).toEqual([
      {
        event_type: "campaign.withdrawn",
        actor_type: "member",
        actor_account_id: brandA,
        payload: { origin: "brand", status: "draft" },
        occurred_at: expect.any(Date),
      },
    ]);
    expect(outcome.lines[0]?.occurred_at.getTime()).toBe(
      outcome.row.withdrawn_at?.getTime(),
    );
    expect(outcome.after).toEqual({ campaign: 0, deliverables: 0, entries: 0 });
    expect(outcome.emails).toBe(0);
  });

  it("withdraws a refused campaign never published, its state kept", async () => {
    const outcome = await scenario(async (tx) => {
      await putCampaignInState(tx, campaignA, "rejected");
      return {
        withdrawn: (await withdraw(tx)).outcome,
        row: await withdrawalOf(tx),
        payloads: (await withdrawalLines(tx)).map((line) => line.payload),
      };
    });
    expect(outcome.withdrawn).toBe("rows");
    expect(outcome.row).toMatchObject({
      status: "rejected",
      withdrawn_by: brandA,
    });
    expect(outcome.payloads).toEqual([{ origin: "brand", status: "rejected" }]);
  });

  it("withdraws a submitted campaign: it leaves queue 7 (its entry withdrawn and closed, the claim lifted); the agent who held it can neither publish nor reject it", async () => {
    const outcome = await scenario(async (tx) => {
      const entry = await submittedA(tx);
      const token = await claim(tx, entry);
      const withdrawn = await withdraw(tx);
      const [stored] = await tx<Row[]>`
        select state::text as state, closed_at is not null as closed,
               claimed_by_account_id, claimed_at, claim_expires_at
          from campaigns.campaign_review_entries where id = ${entry}`;
      const publish = await asAgent(tx, () =>
        run(
          tx,
          "select * from campaigns.publish_campaign_review_entry($1::uuid, $2::text, $3::uuid, $4::text)",
          [entry, token, accountIdOf("agent", "b"), null],
        ),
      );
      const reject = await asAgent(tx, () =>
        run(
          tx,
          "select * from campaigns.reject_campaign_review_entry($1::uuid, $2::text, $3::text, $4::text, $5::text)",
          [entry, token, "brief_insufficient", null, null],
        ),
      );
      const [open] = await tx<{ n: number }[]>`
        select count(*)::int as n from campaigns.campaign_review_entries
         where campaign_id = ${campaignA} and state = 'open'`;
      return {
        withdrawn: withdrawn.outcome,
        stored,
        publish,
        reject,
        open: open?.n,
        row: await withdrawalOf(tx),
        payloads: (await withdrawalLines(tx)).map((line) => line.payload),
      };
    });
    expect(outcome.withdrawn).toBe("rows");
    expect(outcome.stored).toEqual({
      state: "withdrawn",
      closed: true,
      claimed_by_account_id: null,
      claimed_at: null,
      claim_expires_at: null,
    });
    expect(outcome.publish).toEqual(refused(NOT_IN_PREREQUISITE_STATE));
    expect(outcome.reject).toEqual(refused(NOT_IN_PREREQUISITE_STATE));
    expect(outcome.open).toBe(0);
    expect(outcome.row).toMatchObject({
      status: "pending_review",
      withdrawn_by: brandA,
    });
    expect(outcome.payloads).toEqual([
      { origin: "brand", status: "pending_review" },
    ]);
  });

  it("refuses published, paused and closed, and a refused or submitted campaign once published (55000 campaign_not_withdrawable, DETAIL the state); nothing written", async () => {
    const outcome = await scenario(async (tx) => {
      const refusals: Record<string, unknown> = {};
      const campaigns: string[] = [];
      for (const state of ["published", "paused", "closed"] as const) {
        const campaign = await draftOf(tx, brandA);
        campaigns.push(campaign);
        await putCampaignInState(tx, campaign, state);
        refusals[state] = await withdraw(tx, campaign);
      }
      // a campaign once published, then in a state a withdrawal admits (written as the fixture role,
      // outside the guards): first_published_at decides, never the state alone
      for (const [key, state] of [
        ["rejectedOncePublished", "rejected"],
        ["pendingOncePublished", "pending_review"],
      ] as const) {
        const campaign = await draftOf(tx, brandA);
        campaigns.push(campaign);
        await putCampaignInState(tx, campaign, "published");
        await tx`
          update campaigns.campaigns set status = ${state}::campaigns.campaign_status
           where id = ${campaign}`;
        refusals[key] = await withdraw(tx, campaign);
      }
      const [written] = await tx<{ n: number }[]>`
        select count(*)::int as n from campaigns.campaigns
         where id = any (${campaigns}::uuid[]) and withdrawn_at is not null`;
      const [lines] = await tx<{ n: number }[]>`
        select count(*)::int as n from audit.audit_events
         where subject_type = 'campaign' and subject_id = any (${campaigns}::uuid[])
           and event_type = 'campaign.withdrawn'`;
      return { refusals, written: written?.n, lines: lines?.n };
    });
    for (const state of ["published", "paused", "closed"]) {
      expect(outcome.refusals[state], state).toEqual(
        refused(NOT_IN_PREREQUISITE_STATE, "campaign_not_withdrawable", state),
      );
    }
    expect(outcome.refusals.rejectedOncePublished).toEqual(
      refused(
        NOT_IN_PREREQUISITE_STATE,
        "campaign_not_withdrawable",
        "rejected",
      ),
    );
    expect(outcome.refusals.pendingOncePublished).toEqual(
      refused(
        NOT_IN_PREREQUISITE_STATE,
        "campaign_not_withdrawable",
        "pending_review",
      ),
    );
    expect(outcome.written).toBe(0);
    expect(outcome.lines).toBe(0);
  });

  it("T14: another brand's campaign, an unknown one and one already withdrawn answer as one (42501 forbidden); a creator and an agent cannot execute the door", async () => {
    const outcome = await scenario(async (tx) => {
      await readyA(tx);
      const foreign = await withdraw(tx, campaignA, brandB);
      const unknown = await withdraw(tx, UNKNOWN);
      const first = await withdraw(tx);
      const again = await withdraw(tx);
      const creator = await actAsMember(
        tx,
        "influx_creator",
        { accountId: creatorA, role: "creator", aal: "aal1" },
        () => run(tx, WITHDRAW, [campaignB]),
      );
      const agent = await asAgent(tx, () => run(tx, WITHDRAW, [campaignB]));
      return {
        foreign,
        unknown,
        first: first.outcome,
        again,
        creator,
        agent,
        lines: (await withdrawalLines(tx)).length,
        other: await withdrawalOf(tx, campaignB),
      };
    });
    expect(outcome.unknown).toEqual(
      refused(INSUFFICIENT_PRIVILEGE, "forbidden"),
    );
    expect(outcome.foreign).toEqual(outcome.unknown);
    expect(outcome.first).toBe("rows");
    expect(outcome.again).toEqual(outcome.unknown);
    expect(outcome.creator).toEqual(refused(INSUFFICIENT_PRIVILEGE));
    expect(outcome.agent).toEqual(refused(INSUFFICIENT_PRIVILEGE));
    expect(outcome.lines).toBe(1);
    expect(outcome.other).toMatchObject({ withdrawn_at: null });
  });

  it("after the withdrawal, every door of the brand answers as for an unknown campaign and nothing is written: submit, pause, resume, close (42501); a direct write reaches no row, a list write is refused", async () => {
    const outcome = await scenario(async (tx) => {
      await readyA(tx);
      rowsOf(await withdraw(tx));
      const doors: Record<string, unknown> = {};
      doors.submit = await asBrand(tx, brandA, () =>
        run(
          tx,
          "select * from campaigns.submit_own_campaign($1::uuid, $2::text)",
          [campaignA, null],
        ),
      );
      for (const door of [
        "pause_own_campaign",
        "resume_own_campaign",
        "close_own_campaign",
      ]) {
        doors[door] = await asBrand(tx, brandA, () =>
          run(tx, `select * from campaigns.${door}($1::uuid)`, [campaignA]),
        );
      }
      const update = await asBrand(tx, brandA, () =>
        run(
          tx,
          "update campaigns.campaigns set title = 'Taken back' where id = $1::uuid returning id",
          [campaignA],
        ),
      );
      const list = await asBrand(tx, brandA, () =>
        run(
          tx,
          "insert into campaigns.campaign_key_messages (campaign_id, position, body) values ($1::uuid, 9, 'Back')",
          [campaignA],
        ),
      );
      const [row] = await tx<{ title: string; status: string }[]>`
        select title, status::text from campaigns.campaigns where id = ${campaignA}`;
      return { doors, update, list, row };
    });
    for (const [door, answer] of Object.entries(outcome.doors)) {
      expect(answer, door).toEqual(
        refused(INSUFFICIENT_PRIVILEGE, "forbidden"),
      );
    }
    expect(outcome.update).toEqual({ outcome: "rows", rows: [] });
    expect(outcome.list).toEqual(refused(INSUFFICIENT_PRIVILEGE));
    expect(outcome.row).toEqual({
      title: "Withdrawn outdoor kit",
      status: "draft",
    });
  });

  it("leaves every read and every door of an agent: the campaign, its lists, its entries and its interventions read as none; the record, a correction and a prefill answer as for an unknown campaign", async () => {
    const outcome = await scenario(async (tx) => {
      await submittedA(tx);
      const before = await agentReads(tx);
      const drawn = await asAgent(tx, () =>
        run(tx, "select search.prefill_campaign_filters($1::uuid) as answer", [
          campaignA,
        ]),
      );
      rowsOf(await withdraw(tx));
      const after = await agentReads(tx);
      const record = await asAgent(tx, () =>
        run(tx, "select campaigns.open_campaign_record($1::uuid)", [campaignA]),
      );
      const unknownRecord = await asAgent(tx, () =>
        run(tx, "select campaigns.open_campaign_record($1::uuid)", [UNKNOWN]),
      );
      const correction = await asAgent(tx, () =>
        run(
          tx,
          "select * from campaigns.correct_campaign_field($1::uuid, $2::text, $3::text::jsonb, $4::text, $5::text)",
          [
            campaignA,
            "title",
            JSON.stringify("A corrected title"),
            "entry_error",
            null,
          ],
        ),
      );
      const prefill = await asAgent(tx, () =>
        run(tx, "select search.prefill_campaign_filters($1::uuid) as answer", [
          campaignA,
        ]),
      );
      const admin = await asAdmin(tx, adminA, async () =>
        rowsOf(
          await run<{ n: number }>(
            tx,
            "select count(*)::int as n from campaigns.campaigns where id = $1::uuid",
            [campaignA],
          ),
        ),
      );
      return {
        before,
        drawn: drawn.outcome,
        after,
        record,
        unknownRecord,
        correction,
        prefill,
        admin: admin[0]?.n,
      };
    });
    // the past entry of the data set and the open one of the submission
    expect(outcome.before).toMatchObject({
      campaign: 1,
      deliverables: 1,
      entries: 2,
    });
    expect(outcome.drawn).toBe("rows");
    expect(outcome.after).toEqual({
      campaign: 0,
      deliverables: 0,
      entries: 0,
      interventions: 0,
    });
    expect(outcome.unknownRecord).toEqual(
      refused(INSUFFICIENT_PRIVILEGE, "forbidden"),
    );
    expect(outcome.record).toEqual(outcome.unknownRecord);
    expect(outcome.correction).toEqual(outcome.unknownRecord);
    expect(outcome.prefill).toEqual(
      refused(NO_DATA_FOUND, undefined, "campaign"),
    );
    expect(outcome.admin).toBe(0);
  });

  it("an intervention of an agent on the draft leaves the agents' reads with its campaign", async () => {
    const outcome = await scenario(async (tx) => {
      await readyA(tx);
      rowsOf(
        await asAgent(tx, () =>
          run(
            tx,
            "select * from campaigns.correct_campaign_field($1::uuid, $2::text, $3::text::jsonb, $4::text, $5::text)",
            [
              campaignA,
              "title",
              JSON.stringify("A corrected title"),
              "entry_error",
              null,
            ],
          ),
        ),
      );
      const before = await agentReads(tx);
      rowsOf(await withdraw(tx));
      const [kept] = await tx<{ n: number }[]>`
        select count(*)::int as n from campaigns.agent_interventions where campaign_id = ${campaignA}`;
      return { before, after: await agentReads(tx), kept: kept?.n };
    });
    expect(outcome.before).toMatchObject({ campaign: 1, interventions: 1 });
    expect(outcome.after).toMatchObject({ campaign: 0, interventions: 0 });
    expect(outcome.kept).toBe(1);
  });

  it("the base holds the withdrawal: never on a campaign once published, its author and its instant together (23514)", async () => {
    const outcome = await scenario(async (tx) => {
      await readyA(tx);
      rowsOf(await withdraw(tx));
      const published = await run(
        tx,
        "update campaigns.campaigns set first_published_at = now() where id = $1::uuid",
        [campaignA],
      );
      const alone = await run(
        tx,
        "update campaigns.campaigns set withdrawn_at = now() where id = $1::uuid",
        [campaignB],
      );
      return { published, alone };
    });
    expect(outcome.published).toEqual(
      refused(CHECK_VIOLATION, undefined, undefined),
    );
    expect(outcome.alone).toEqual(refused(CHECK_VIOLATION));
  });

  it("the export keeps the withdrawn campaign and its line campaign.withdrawn (actor self); the erasure closes it and keeps the withdrawal", async () => {
    const outcome = await scenario(async (tx) => {
      // a brand of its own: the data set's brands carry requests of their own (one open at a time)
      const brand = await newBrand(tx);
      const campaign = await draftOf(tx, brand);
      await tx`
        update campaigns.campaigns set title = 'Withdrawn outdoor kit' where id = ${campaign}`;
      rowsOf(await withdraw(tx, campaign, brand));
      const content = await exportOf(tx, brand);
      await eraseOf(tx, brand);
      return { brand, content, row: await withdrawalOf(tx, campaign) };
    });
    const file = JSON.parse(outcome.content) as {
      data: {
        advertiser_profile?: { campaigns: Row[] };
        activity_log: { code: string; actor: string }[];
      };
    };
    expect(
      file.data.advertiser_profile?.campaigns.map((campaign) => [
        campaign.title,
        campaign.status,
      ]),
    ).toContainEqual(["Withdrawn outdoor kit", "draft"]);
    expect(
      file.data.activity_log.filter(
        (line) => line.code === "campaign.withdrawn",
      ),
    ).toEqual([
      expect.objectContaining({ code: "campaign.withdrawn", actor: "self" }),
    ]);
    expect(outcome.row).toEqual({
      status: "closed",
      withdrawn_at: expect.any(Date),
      withdrawn_by: outcome.brand,
      erased: true,
    });
  });
});

// ---------------------------------------------------------------------------------------------
// POST /v1/me/campaigns/:id/withdraw (T14)
// ---------------------------------------------------------------------------------------------

async function brandWithDraft(): Promise<{
  server: Server;
  member: Member;
  id: string;
}> {
  const server = fx.server();
  const member = await fx.newMember("advertiser");
  const response = await fx.call(
    server,
    "POST",
    URL_CAMPAIGNS,
    member.session,
    {
      title: "RUG fix-5 withdrawn draft",
    },
  );
  expect(response.statusCode, response.body).toBe(200);
  return { server, member, id: (response.json() as { id: string }).id };
}

function withdrawRoute(server: Server, member: Member, id: string) {
  return fx.call(
    server,
    "POST",
    `${URL_CAMPAIGNS}/${id}/withdraw`,
    member.session,
    {},
  );
}

describe("RUG-fix-5 POST /v1/me/campaigns/:id/withdraw (D99; 18 T14)", () => {
  it("withdraws a draft: 200 with its instant alone, never cached; then every route answers as for an unknown campaign and the list leaves it out", async () => {
    const { server, member, id } = await brandWithDraft();
    const response = await withdrawRoute(server, member, id);
    expect(response.statusCode, response.body).toBe(200);
    expect(response.headers["cache-control"]).toBe("no-store");
    expect(response.json()).toEqual({
      id,
      withdrawalAt: expect.stringMatching(
        /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/,
      ),
    });

    const unknown = fx.errorBody(
      await fx.call(
        server,
        "GET",
        `${URL_CAMPAIGNS}/${randomUUID()}`,
        member.session,
      ),
    );
    expect(unknown).toEqual({
      status: 404,
      code: "not_found",
      message: "Not found",
    });
    for (const [method, url, body] of [
      ["GET", `${URL_CAMPAIGNS}/${id}`, undefined],
      ["PATCH", `${URL_CAMPAIGNS}/${id}`, { creatorsWanted: 2 }],
      ["POST", `${URL_CAMPAIGNS}/${id}/submit`, {}],
      ["GET", `${URL_CAMPAIGNS}/${id}/creator-view`, undefined],
      ["POST", `${URL_CAMPAIGNS}/${id}/pause`, {}],
      ["POST", `${URL_CAMPAIGNS}/${id}/close`, {}],
      ["POST", `${URL_CAMPAIGNS}/${id}/withdraw`, {}],
    ] as const) {
      const answer = await fx.call(server, method, url, member.session, body);
      expect(fx.errorBody(answer), `${method} ${url}`).toEqual(unknown);
    }
    const list = await fx.call(server, "GET", URL_CAMPAIGNS, member.session);
    expect(list.statusCode).toBe(200);
    expect((list.json() as { campaigns: unknown[] }).campaigns).toEqual([]);
    const [row] = await fx.migration<{ status: string; by: string }[]>`
      select status::text, withdrawn_by_account_id::text as by
        from campaigns.campaigns where id = ${id}`;
    expect(row).toEqual({ status: "draft", by: member.accountId });
  });

  it("withdraws a refused campaign and a submitted one (its entry of queue 7 withdrawn)", async () => {
    const { server, member, id: refusedId } = await brandWithDraft();
    await putCampaignInState(fx.migration, refusedId, "rejected");
    expect((await withdrawRoute(server, member, refusedId)).statusCode).toBe(
      200,
    );

    await fx.setProfileStatus(member, "published");
    const created = await fx.call(
      server,
      "POST",
      URL_CAMPAIGNS,
      member.session,
      {
        title: "RUG fix-5 submitted",
      },
    );
    const submittedId = (created.json() as { id: string }).id;
    await putCampaignInState(fx.migration, submittedId, "rejected");
    await fx.migration`
      update campaigns.campaigns set status = 'pending_review' where id = ${submittedId}`;
    await fx.migration`
      insert into campaigns.campaign_review_entries (campaign_id, advertiser_account_id)
      values (${submittedId}, ${member.accountId})`;
    const answer = await withdrawRoute(server, member, submittedId);
    expect(answer.statusCode, answer.body).toBe(200);
    const entries = await fx.migration<{ state: string }[]>`
      select state::text from campaigns.campaign_review_entries where campaign_id = ${submittedId}`;
    expect(entries).toEqual([{ state: "withdrawn" }]);
  });

  it("refuses a published campaign with a conflict that names the rule, and writes nothing", async () => {
    const { server, member, id } = await brandWithDraft();
    await putCampaignInState(fx.migration, id, "published");
    const response = await withdrawRoute(server, member, id);
    expect(fx.errorBody(response)).toMatchObject({
      status: 409,
      code: "conflict",
    });
    expect(fx.issuesOf(response)).toEqual([
      { path: "status", issue: "campaign_not_withdrawable" },
    ]);
    const [row] = await fx.migration<{ status: string; withdrawn: boolean }[]>`
      select status::text, withdrawn_at is not null as withdrawn
        from campaigns.campaigns where id = ${id}`;
    expect(row).toEqual({ status: "published", withdrawn: false });
  });

  it("T14.3 T14.4 answers another brand and a creator exactly as an address that does not exist, and writes nothing", async () => {
    const { server, id } = await brandWithDraft();
    const stranger = await fx.newMember("advertiser");
    const creator = await fx.newMember("creator");
    for (const caller of [stranger, creator]) {
      const expected = fx.errorBody(
        await fx.call(
          server,
          "GET",
          `${URL_CAMPAIGNS}-nothing`,
          caller.session,
        ),
      );
      expect(fx.errorBody(await withdrawRoute(server, caller, id))).toEqual(
        expected,
      );
    }
    const [row] = await fx.migration<{ withdrawn: boolean }[]>`
      select withdrawn_at is not null as withdrawn from campaigns.campaigns where id = ${id}`;
    expect(row).toEqual({ withdrawn: false });
  });
});
