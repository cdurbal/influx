// L4A line 03 — the deal, born open and empty, 0403 (jalons/l4a/03.md; 04 §5.9, §10.7; 14 RG12 to
// RG23, RG75 to RG78, E1 to E10; 18 T16, T2, TM11).
//   L4A-T3  an open deal without amount nor currency is lawful, born by influx_intro_owner only,
//           one per revealed introduction, at the instant of its reveal; 2 000 and 700 (minor units
//           of EUR) are accepted as entered, a commission above the amount is refused; the
//           constraints of each state; every legal transition walked, the illegal ones refused, a
//           reversal without reason refused, the currency frozen once signed; the journal written by
//           its trigger, an amount corrected without reason refused, the journal append-only; the
//           deal kept and its immutables; no member right, agents and admins read in aal2 only and
//           write nothing; the lists, the indexes, the assignment foreign key; T16 on 0403; TM11.
// Each case runs in a rolled-back transaction of the local superuser, which writes the fixtures and
// walks the states outside any writer (the pipeline writer comes with Lot 5), with influx.account set
// as apps/api does. The door of the reveal is played by influx_intro_owner with its own rights.
import {
  accountIdOf,
  CAMPAIGN_IDS,
  DEAL_ID,
  inRolledBackTransaction,
} from "@influx/test-kit/db";
import { scanSqlForCommission } from "@influx/test-kit/static";
import { randomInt, randomUUID } from "node:crypto";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type postgres from "postgres";
import { beforeAll, describe, expect, it } from "vitest";
import { billingColumns } from "../src/db/schema/introspection.ts";
import {
  actAsInternal,
  actAsMember,
  localSuperuser,
  testDataSet,
} from "./support.ts";

type Tx = postgres.TransactionSql;
type Row = Record<string, unknown>;
type Parameter = postgres.ParameterOrJSON<never> | null | undefined;

const CHECK_VIOLATION = "23514";
const FOREIGN_KEY_VIOLATION = "23503";
const UNIQUE_VIOLATION = "23505";
const INSUFFICIENT_PRIVILEGE = "42501";

const agentA = accountIdOf("agent", "a");
const adminA = accountIdOf("admin", "a");

const MIGRATION = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../../supabase/migrations/0403_billing_deals_at_reveal.sql",
);

const TABLES = [
  "billing.cancellation_reasons",
  "billing.deal_field_changes",
  "billing.deal_state_transitions",
  "billing.deals",
  "billing.lost_reasons",
  "billing.non_monetary_reasons",
] as const;

const REASON = "Correction agreed with the brand";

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

function codeOf(outcome: Outcome<unknown>): string {
  return outcome.outcome === "error" ? outcome.code : "ok";
}

function detailOf(outcome: Outcome<unknown>): string {
  return outcome.outcome === "error"
    ? `${outcome.code} ${outcome.detail ?? ""}`.trim()
    : "ok";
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

/** A reference no other case of this run holds. */
function nextReference(): string {
  sequence += 1;
  return `MER-2097-${String(sequence % 1000000).padStart(6, "0")}`;
}

async function newAccount(
  tx: Tx,
  role: "creator" | "advertiser",
): Promise<string> {
  const id = randomUUID();
  await tx`
    insert into identity.accounts
      (id, auth_user_id, email, email_verified_at, country_code, preferred_language, display_name,
       is_adult_attested, adult_attested_at, declared_status)
    values (${id}, ${randomUUID()}, ${`l4a-t3-${id}@example.test`}, now(), 'FR', 'fr',
            'L4A T3 Person', true, now(),
            ${role === "creator" ? "individual" : "business"})`;
  await tx`insert into identity.account_roles (account_id, role) values (${id}, ${role})`;
  return id;
}

// revealedAt is the text of the timestamptz: a JS Date would lose its microseconds
type Introduction = { id: string; revealedAt: string; creator: string };

/** An introduction written by the superuser: a proposal, revealed unless told otherwise. */
async function newIntroduction(tx: Tx, revealed = true): Promise<Introduction> {
  const advertiser = await newAccount(tx, "advertiser");
  const creator = await newAccount(tx, "creator");
  const [row] = await tx<{ id: string; revealed_at: string }[]>`
    insert into matching.introductions
      (reference, origin, origin_reason, advertiser_account_id, creator_account_id, campaign_id,
       owner_agent_id, advertiser_country_at_intro, creator_country_at_intro,
       advertiser_terms_version_id, creator_terms_version_id, advertiser_accepted_at,
       creator_accepted_at, identity_revealed_at, status)
    select ${nextReference()}, 'influx_proposal', 'A written reason of the agent', ${advertiser},
           ${creator}, ${CAMPAIGN_IDS.a}, ${agentA}, 'FR', 'FR',
           case when ${revealed} then v.id end, case when ${revealed} then v.id end,
           case when ${revealed} then now() end, case when ${revealed} then now() end,
           case when ${revealed} then now() end, 'approved'
      from (select id from identity.terms_versions
             where effective_to is null and effective_from <= now()
             order by effective_from desc limit 1) v
    returning id, identity_revealed_at::text as revealed_at`;
  if (row === undefined) throw new Error("no terms version in force");
  return { id: row.id, revealedAt: row.revealed_at, creator };
}

/** The birth of a deal as reveal_identity() will do it (0408): influx_intro_owner, three columns. */
async function bornDeal(
  tx: Tx,
  introduction: Introduction,
  owner: string = agentA,
): Promise<Outcome<Row>> {
  await tx.unsafe("set local role influx_intro_owner");
  const outcome = await run(
    tx,
    // a timestamptz parameter goes through a JS Date in postgres.js: the text keeps the microseconds
    "insert into billing.deals (introduction_id, owner_agent_id, revealed_at) " +
      "values ($1, $2, $3::text::timestamptz)",
    [introduction.id, owner, introduction.revealedAt],
  );
  await tx.unsafe("reset role");
  return outcome;
}

/** A revealed introduction and its open deal; returns the deal id. */
async function openDeal(tx: Tx): Promise<string> {
  const introduction = await newIntroduction(tx);
  rowsOf(await bornDeal(tx, introduction));
  const [row] = await tx<{ id: string }[]>`
    select id from billing.deals where introduction_id = ${introduction.id}`;
  return String(row?.id);
}

/** One update of a deal by `author`, with the reason of the change (influx.deal_change_reason). */
async function change(
  tx: Tx,
  deal: string,
  assignments: string,
  reason: string | null = REASON,
  author: string | null = agentA,
): Promise<Outcome<Row>> {
  await tx`select pg_catalog.set_config('influx.account', ${author ?? ""}, true),
                  pg_catalog.set_config('influx.deal_change_reason', ${reason ?? ""}, true)`;
  return run(tx, `update billing.deals set ${assignments} where id = $1`, [
    deal,
  ]);
}

const NEGOTIATE =
  "state = 'negotiating', negotiated_amount_minor = 200000, currency = 'EUR'";
const SEND =
  "state = 'contract_sent', contract_sent_at = now(), contract_sent_channel = 'email'";
const SIGN =
  "state = 'signed', signed_at = now(), agreed_commission_amount_minor = 70000, " +
  "commission_payer = 'both', advertiser_share_amount_minor = 40000, " +
  "creator_share_amount_minor = 30000, negotiated_tax_basis = 'hors_taxes', " +
  "commission_tax_basis = 'taxes_comprises'";
const INVOICE =
  "state = 'commission_invoiced', commission_invoiced_at = now(), " +
  "commission_invoice_ref = 'INV-2026-0001'";
const RECEIVE =
  "state = 'commission_received', commission_received_total_minor = 70000, " +
  "commission_last_receipt_on = current_date";
const CANCEL =
  "state = 'cancelled', cancellation_reason_code = 'rupture_marque', cancelled_at = now()";

/** An open deal walked to `signed` (negotiating, contract_sent, signed). */
async function signedDeal(tx: Tx): Promise<string> {
  const deal = await openDeal(tx);
  for (const step of [NEGOTIATE, SEND, SIGN]) {
    rowsOf(await change(tx, deal, step));
  }
  return deal;
}

async function stateOf(tx: Tx, deal: string): Promise<string> {
  const [row] = await tx<{ state: string }[]>`
    select state::text from billing.deals where id = ${deal}`;
  return String(row?.state);
}

// ------------------------------------------------------------------------------------------------

describe("L4A-T3 the deal, born open and empty (0403)", () => {
  it("L4A-T3 lets influx_intro_owner give birth to an open deal without amount nor currency, dated by the base, and to one deal per introduction only (23505)", async () => {
    const outcome = await scenario(async (tx) => {
      const introduction = await newIntroduction(tx);
      const first = codeOf(await bornDeal(tx, introduction));
      const [deal] = await tx<Row[]>`
        select state::text, currency, negotiated_amount_minor, agreed_commission_amount_minor,
               owner_agent_id, revealed_at = ${introduction.revealedAt}::text::timestamptz as same_instant,
               created_at = now() as dated_by_base
          from billing.deals where introduction_id = ${introduction.id}`;
      const second = codeOf(await bornDeal(tx, introduction));
      const journal = await tx<Row[]>`
        select 1 from billing.deal_field_changes c join billing.deals d on d.id = c.deal_id
         where d.introduction_id = ${introduction.id}`;
      return { first, deal, second, journal: journal.length };
    });
    expect(outcome.first).toBe("ok");
    expect(outcome.deal).toEqual({
      state: "open",
      currency: null,
      negotiated_amount_minor: null,
      agreed_commission_amount_minor: null,
      owner_agent_id: agentA,
      same_instant: true,
      dated_by_base: true,
    });
    expect(outcome.second).toBe(UNIQUE_VIOLATION);
    expect(outcome.journal).toBe(0);
  });

  it("L4A-T3 refuses a deal for an unrevealed introduction, at another instant than its reveal, or owned by a member (23503)", async () => {
    const codes = await scenario(async (tx) => {
      const unrevealed = await newIntroduction(tx, false);
      const revealed = await newIntroduction(tx);
      return {
        unrevealed: codeOf(
          await bornDeal(tx, {
            ...unrevealed,
            revealedAt: new Date().toISOString(),
          }),
        ),
        otherInstant: codeOf(
          await bornDeal(tx, {
            ...revealed,
            revealedAt: "2025-01-01T00:00:00Z",
          }),
        ),
        memberOwner: codeOf(await bornDeal(tx, revealed, revealed.creator)),
      };
    });
    expect(codes).toEqual({
      unrevealed: FOREIGN_KEY_VIOLATION,
      otherInstant: FOREIGN_KEY_VIOLATION,
      memberOwner: FOREIGN_KEY_VIOLATION,
    });
  });

  it("L4A-T3 refuses to influx_intro_owner a deal born in another state or with any amount (23514 deal_born_open), and any column beyond its three (42501)", async () => {
    const outcome = await scenario(async (tx) => {
      const introduction = await newIntroduction(tx);
      const values = [introduction.id, agentA, introduction.revealedAt];
      await tx.unsafe("set local role influx_intro_owner");
      const narrow = codeOf(
        await run(
          tx,
          "insert into billing.deals (introduction_id, owner_agent_id, revealed_at, currency) " +
            "values ($1, $2, $3::text::timestamptz, 'EUR')",
          values,
        ),
      );
      await tx.unsafe("reset role");
      // the birth rule itself, with every column granted inside the transaction
      await tx.unsafe("grant insert on billing.deals to influx_intro_owner");
      await tx.unsafe("set local role influx_intro_owner");
      const born: Record<string, string> = {};
      for (const [name, extra] of [
        ["state", "state = 'negotiating'"],
        ["amount", "negotiated_amount_minor = 200000"],
        ["currency", "currency = 'EUR'"],
        ["commission", "agreed_commission_amount_minor = 70000"],
        ["signature", "signed_at = now()"],
      ] as const) {
        const [column, value] = extra.split(" = ");
        born[name] = detailOf(
          await run(
            tx,
            `insert into billing.deals (introduction_id, owner_agent_id, revealed_at, ${column}) ` +
              `values ($1, $2, $3::text::timestamptz, ${value})`,
            values,
          ),
        );
      }
      await tx.unsafe("reset role");
      return { narrow, born };
    });
    expect(outcome.narrow).toBe(INSUFFICIENT_PRIVILEGE);
    expect(outcome.born).toEqual({
      state: "23514 deal_born_open",
      amount: "23514 deal_born_open",
      currency: "23514 deal_born_open",
      commission: "23514 deal_born_open",
      signature: "23514 deal_born_open",
    });
  });

  it("L4A-T3 accepts 2 000 and 700 as entered (minor units of EUR), shares 400 + 300, and keeps them as entered: no derived column", async () => {
    const outcome = await scenario(async (tx) => {
      const deal = await signedDeal(tx);
      const [row] = await tx<Row[]>`
        select state::text, currency, negotiated_amount_minor::text as amount,
               agreed_commission_amount_minor::text as commission,
               advertiser_share_amount_minor::text as advertiser_share,
               creator_share_amount_minor::text as creator_share, commission_payer::text as payer
          from billing.deals where id = ${deal}`;
      const derived = await tx<Row[]>`
        select attname from pg_catalog.pg_attribute
         where attrelid = 'billing.deals'::regclass and attnum > 0 and not attisdropped
           and attgenerated <> '' and attname <> 'owner_is_internal'`;
      return { row, derived: derived.length };
    });
    expect(outcome.row).toEqual({
      state: "signed",
      currency: "EUR",
      amount: "200000",
      commission: "70000",
      advertiser_share: "40000",
      creator_share: "30000",
      payer: "both",
    });
    expect(outcome.derived).toBe(0);
  });

  it("L4A-T3 refuses a commission above the amount, shares that do not add up to it, a payer that contradicts them, a negative amount, an amount without currency and a zero without its reason (23514)", async () => {
    const codes = await scenario(async (tx) => {
      const deal = await openDeal(tx);
      rowsOf(await change(tx, deal, NEGOTIATE));
      const result: Record<string, string> = {};
      for (const [name, assignments] of [
        ["commission above amount", "agreed_commission_amount_minor = 200001"],
        [
          "shares not adding up",
          "agreed_commission_amount_minor = 70000, advertiser_share_amount_minor = 40000, " +
            "creator_share_amount_minor = 29999",
        ],
        [
          "payer contradicts shares",
          "agreed_commission_amount_minor = 70000, commission_payer = 'advertiser', " +
            "advertiser_share_amount_minor = 40000, creator_share_amount_minor = 30000",
        ],
        ["negative amount", "negotiated_amount_minor = -1"],
        [
          "zero without reason",
          "negotiated_amount_minor = 0, non_monetary_reason_code = null",
        ],
      ] as const) {
        result[name] = codeOf(await change(tx, deal, assignments));
      }
      // the zero with its reason, and the commission equal to the amount, are lawful
      result["zero with reason"] = codeOf(
        await change(
          tx,
          deal,
          "negotiated_amount_minor = 0, non_monetary_reason_code = 'dotation_produit'",
        ),
      );
      const open = await openDeal(tx);
      await tx`select pg_catalog.set_config('influx.account', ${agentA}, true),
                      pg_catalog.set_config('influx.deal_change_reason', ${REASON}, true)`;
      result["amount without currency"] = codeOf(
        await run(
          tx,
          "update billing.deals set estimated_external_amount_minor = 5000, " +
            "lost_reason_code = 'conclu_hors_influx', estimated_confidence = 'faible', " +
            "estimated_source = 'Public post of the creator' where id = $1",
          [open],
        ),
      );
      return result;
    });
    expect(codes).toEqual({
      "commission above amount": CHECK_VIOLATION,
      "shares not adding up": CHECK_VIOLATION,
      "payer contradicts shares": CHECK_VIOLATION,
      "negative amount": CHECK_VIOLATION,
      "zero without reason": CHECK_VIOLATION,
      "zero with reason": "ok",
      "amount without currency": CHECK_VIOLATION,
    });
  });

  it("L4A-T3 holds the fields of each state: negotiating, contract_sent, signed (commission, payer, known tax bases), invoiced, received, lost, cancelled (23514)", async () => {
    const codes = await scenario(async (tx) => {
      const result: Record<string, string> = {};
      const open = await openDeal(tx);
      result["negotiating without amount"] = codeOf(
        await change(tx, open, "state = 'negotiating'"),
      );
      result["lost without reason"] = codeOf(
        await change(tx, open, "state = 'lost', lost_at = now()"),
      );
      result["lost with reason"] = codeOf(
        await change(
          tx,
          open,
          "state = 'lost', lost_at = now(), lost_reason_code = 'sans_reponse'",
        ),
      );
      const deal = await openDeal(tx);
      rowsOf(await change(tx, deal, NEGOTIATE));
      result["contract_sent without channel"] = codeOf(
        await change(
          tx,
          deal,
          "state = 'contract_sent', contract_sent_at = now()",
        ),
      );
      result["signed without commission"] = codeOf(
        await change(
          tx,
          deal,
          SIGN.replace(
            "agreed_commission_amount_minor = 70000",
            "agreed_commission_amount_minor = null",
          )
            .replace(
              "advertiser_share_amount_minor = 40000",
              "advertiser_share_amount_minor = null",
            )
            .replace(
              "creator_share_amount_minor = 30000",
              "creator_share_amount_minor = null",
            ),
        ),
      );
      result["signed without payer"] = codeOf(
        await change(
          tx,
          deal,
          SIGN.replace("commission_payer = 'both'", "commission_payer = null"),
        ),
      );
      result["signed with an unknown tax basis"] = codeOf(
        await change(
          tx,
          deal,
          SIGN.replace(
            "negotiated_tax_basis = 'hors_taxes'",
            "negotiated_tax_basis = 'inconnue'",
          ),
        ),
      );
      result["signed before the reveal"] = codeOf(
        await change(
          tx,
          deal,
          SIGN.replace(
            "signed_at = now()",
            "signed_at = now() - interval '1 day'",
          ),
        ),
      );
      rowsOf(await change(tx, deal, SIGN));
      result["invoiced without reference"] = codeOf(
        await change(
          tx,
          deal,
          "state = 'commission_invoiced', commission_invoiced_at = now()",
        ),
      );
      result["received without receipt"] = codeOf(
        await change(tx, deal, "state = 'commission_received'"),
      );
      result["cancelled without reason"] = codeOf(
        await change(tx, deal, "state = 'cancelled', cancelled_at = now()"),
      );
      result["estimate without conclu_hors_influx"] = codeOf(
        await change(
          tx,
          deal,
          "estimated_external_amount_minor = 5000, estimated_confidence = 'faible', " +
            "estimated_source = 'Public post of the creator'",
        ),
      );
      return result;
    });
    expect(codes).toEqual({
      "negotiating without amount": CHECK_VIOLATION,
      "lost without reason": CHECK_VIOLATION,
      "lost with reason": "ok",
      "contract_sent without channel": CHECK_VIOLATION,
      "signed without commission": CHECK_VIOLATION,
      "signed without payer": CHECK_VIOLATION,
      "signed with an unknown tax basis": CHECK_VIOLATION,
      "signed before the reveal": CHECK_VIOLATION,
      "invoiced without reference": CHECK_VIOLATION,
      "received without receipt": CHECK_VIOLATION,
      "cancelled without reason": CHECK_VIOLATION,
      "estimate without conclu_hors_influx": CHECK_VIOLATION,
    });
  });

  it("L4A-T3 walks the deal from open to cancelled through every forward state, and keeps cancelled terminal (55000 deal_transition_forbidden)", async () => {
    const outcome = await scenario(async (tx) => {
      const deal = await openDeal(tx);
      const walked: string[] = [];
      for (const step of [NEGOTIATE, SEND, SIGN, INVOICE, RECEIVE, CANCEL]) {
        rowsOf(await change(tx, deal, step));
        walked.push(await stateOf(tx, deal));
      }
      const fromCancelled: Record<string, string> = {};
      for (const target of ["signed", "negotiating", "lost", "open"]) {
        fromCancelled[target] = detailOf(
          await change(tx, deal, `state = '${target}'`),
        );
      }
      return { walked, fromCancelled };
    });
    expect(outcome.walked).toEqual([
      "negotiating",
      "contract_sent",
      "signed",
      "commission_invoiced",
      "commission_received",
      "cancelled",
    ]);
    expect(Object.values(outcome.fromCancelled)).toEqual(
      Array(4).fill("55000 deal_transition_forbidden"),
    );
  });

  it("L4A-T3 refuses every transition absent from the table (55000), from open and from signed, before any constraint", async () => {
    const outcome = await scenario(async (tx) => {
      const open = await openDeal(tx);
      const result: Record<string, string> = {};
      for (const target of [
        "contract_sent",
        "signed",
        "commission_invoiced",
        "commission_received",
        "cancelled",
      ]) {
        result[`open>${target}`] = detailOf(
          await change(tx, open, `state = '${target}'`),
        );
      }
      const signed = await signedDeal(tx);
      for (const target of ["open", "contract_sent", "lost"]) {
        result[`signed>${target}`] = detailOf(
          await change(tx, signed, `state = '${target}'`),
        );
      }
      return result;
    });
    expect(Object.values(outcome)).toEqual(
      Array(8).fill("55000 deal_transition_forbidden"),
    );
  });

  it("L4A-T3 requires a written reason for every reversal (23514 deal_transition_reason_required), and never goes back before the signature once a receipt exists (55000 deal_receipt_exists)", async () => {
    const outcome = await scenario(async (tx) => {
      const result: Record<string, string> = {};
      const deal = await openDeal(tx);
      rowsOf(await change(tx, deal, NEGOTIATE));
      result["negotiating>open without reason"] = detailOf(
        await change(tx, deal, "state = 'open'", null),
      );
      result["negotiating>open short reason"] = detailOf(
        await change(tx, deal, "state = 'open'", "  too short "),
      );
      result["negotiating>open with reason"] = detailOf(
        await change(
          tx,
          deal,
          "state = 'open'",
          "Amount withdrawn by the brand",
        ),
      );
      const lost = await openDeal(tx);
      rowsOf(
        await change(
          tx,
          lost,
          "state = 'lost', lost_at = now(), lost_reason_code = 'sans_reponse'",
        ),
      );
      result["lost>negotiating without reason"] = detailOf(
        await change(tx, lost, NEGOTIATE, null),
      );
      result["lost>negotiating with reason"] = detailOf(
        await change(tx, lost, NEGOTIATE, "The brand came back with a budget"),
      );
      const signed = await signedDeal(tx);
      result["signed>negotiating without reason"] = detailOf(
        await change(tx, signed, "state = 'negotiating'", null),
      );
      // a receipt (the derived total of Lot 5, written here by the superuser)
      rowsOf(
        await change(
          tx,
          signed,
          "commission_received_total_minor = 35000, commission_last_receipt_on = current_date",
          null,
        ),
      );
      result["signed>negotiating with a receipt"] = detailOf(
        await change(
          tx,
          signed,
          "state = 'negotiating'",
          "Signature entered by mistake",
        ),
      );
      return result;
    });
    expect(outcome).toEqual({
      "negotiating>open without reason":
        "23514 deal_transition_reason_required",
      "negotiating>open short reason": "23514 deal_transition_reason_required",
      "negotiating>open with reason": "ok",
      "lost>negotiating without reason":
        "23514 deal_transition_reason_required",
      "lost>negotiating with reason": "ok",
      "signed>negotiating without reason":
        "23514 deal_transition_reason_required",
      "signed>negotiating with a receipt": "55000 deal_receipt_exists",
    });
  });

  it("L4A-T3 lets the currency change before the signature and freezes it once signed, invoiced, received or cancelled (55000 deal_currency_frozen)", async () => {
    const outcome = await scenario(async (tx) => {
      const deal = await openDeal(tx);
      rowsOf(await change(tx, deal, NEGOTIATE));
      const beforeSignature = detailOf(
        await change(tx, deal, "currency = 'USD'"),
      );
      rowsOf(await change(tx, deal, SIGN));
      const signed = detailOf(await change(tx, deal, "currency = 'EUR'"));
      rowsOf(await change(tx, deal, INVOICE));
      const invoiced = detailOf(await change(tx, deal, "currency = 'EUR'"));
      rowsOf(await change(tx, deal, CANCEL));
      const cancelled = detailOf(await change(tx, deal, "currency = 'EUR'"));
      return { beforeSignature, signed, invoiced, cancelled };
    });
    expect(outcome).toEqual({
      beforeSignature: "ok",
      signed: "55000 deal_currency_frozen",
      invoiced: "55000 deal_currency_frozen",
      cancelled: "55000 deal_currency_frozen",
    });
  });

  it("L4A-T3 journals each changed field by trigger, with its author and reason, and refuses an amount corrected without reason or a change without author (23514)", async () => {
    const outcome = await scenario(async (tx) => {
      const deal = await openDeal(tx);
      rowsOf(
        await change(tx, deal, NEGOTIATE, "First amount given by the brand"),
      );
      const corrected = detailOf(
        await change(tx, deal, "negotiated_amount_minor = 190000", null),
      );
      const correctedShort = detailOf(
        await change(tx, deal, "negotiated_amount_minor = 190000", "too short"),
      );
      const nonFinancial = detailOf(
        await change(
          tx,
          deal,
          "disputed_since = now(), disputed_note = 'Late delivery'",
          null,
        ),
      );
      const unattributed = detailOf(
        await change(
          tx,
          deal,
          "negotiated_amount_minor = 190000",
          REASON,
          null,
        ),
      );
      const correctedWithReason = detailOf(
        await change(
          tx,
          deal,
          "negotiated_amount_minor = 190000",
          REASON,
          adminA,
        ),
      );
      // one reason serves one change: the next correction of the transaction gives its own
      const reasonReused = codeOf(
        await run(
          tx,
          "update billing.deals set negotiated_amount_minor = 180000 where id = $1",
          [deal],
        ),
      );
      const untracked = codeOf(
        await change(tx, deal, "stalled_since = now()", null, null),
      );
      const lines = await tx<Row[]>`
        select field_name, old_value, new_value, changed_by_account_id as author, reason,
               is_financial_field as financial
          from billing.deal_field_changes where deal_id = ${deal}
         order by id`;
      return {
        corrected,
        correctedShort,
        nonFinancial,
        unattributed,
        correctedWithReason,
        reasonReused,
        untracked,
        lines,
      };
    });
    expect(outcome.corrected).toMatch(/^23514/);
    expect(outcome.correctedShort).toMatch(/^23514/);
    expect(outcome.nonFinancial).toBe("ok");
    expect(outcome.unattributed).toBe("23514 deal_change_unattributed");
    expect(outcome.correctedWithReason).toBe("ok");
    expect(outcome.reasonReused).toBe(CHECK_VIOLATION);
    expect(outcome.untracked).toBe("ok");
    expect(outcome.lines).toEqual([
      {
        field_name: "state",
        old_value: "open",
        new_value: "negotiating",
        author: agentA,
        reason: "First amount given by the brand",
        financial: false,
      },
      {
        field_name: "currency",
        old_value: null,
        new_value: "EUR",
        author: agentA,
        reason: "First amount given by the brand",
        financial: true,
      },
      {
        field_name: "negotiated_amount_minor",
        old_value: null,
        new_value: "200000",
        author: agentA,
        reason: "First amount given by the brand",
        financial: true,
      },
      expect.objectContaining({
        field_name: "disputed_since",
        author: agentA,
        reason: null,
        financial: false,
      }),
      {
        field_name: "disputed_note",
        old_value: null,
        new_value: "Late delivery",
        author: agentA,
        reason: null,
        financial: false,
      },
      {
        field_name: "negotiated_amount_minor",
        old_value: "200000",
        new_value: "190000",
        author: adminA,
        reason: REASON,
        financial: true,
      },
    ]);
  });

  it("L4A-T3 keeps the journal append-only, even for the owner (42501 append-only), and the deal kept (55000 deal_kept) with its immutables (55000 deal_immutable)", async () => {
    const outcome = await scenario(async (tx) => {
      const deal = await openDeal(tx);
      rowsOf(await change(tx, deal, NEGOTIATE));
      const journal: string[] = [];
      for (const statement of [
        "update billing.deal_field_changes set reason = reason",
        "delete from billing.deal_field_changes",
        "truncate billing.deal_field_changes",
      ]) {
        const result = await run(tx, statement);
        journal.push(result.outcome === "error" ? result.code : "accepted");
      }
      const other = await newIntroduction(tx);
      const immutable: Record<string, string> = {};
      for (const [name, assignments] of [
        ["introduction", `introduction_id = '${other.id}'`],
        ["revealed_at", "revealed_at = revealed_at + interval '1 second'"],
        ["created_at", "created_at = created_at - interval '1 day'"],
      ] as const) {
        immutable[name] = detailOf(await change(tx, deal, assignments));
      }
      await tx.unsafe("grant delete on billing.deals to influx_intro_owner");
      await tx.unsafe(
        "grant select (id) on billing.deals to influx_intro_owner",
      );
      await tx.unsafe(
        "create policy l4a_t3_delete on billing.deals for all to influx_intro_owner " +
          "using (true) with check (true)",
      );
      await tx.unsafe("set local role influx_intro_owner");
      const kept = detailOf(
        await run(tx, "delete from billing.deals where id = $1", [deal]),
      );
      await tx.unsafe("reset role");
      return { journal, immutable, kept };
    });
    expect(outcome.journal).toEqual([
      INSUFFICIENT_PRIVILEGE,
      INSUFFICIENT_PRIVILEGE,
      INSUFFICIENT_PRIVILEGE,
    ]);
    expect(outcome.immutable).toEqual({
      introduction: "55000 deal_immutable",
      revealed_at: "55000 deal_immutable",
      created_at: "55000 deal_immutable",
    });
    expect(outcome.kept).toBe("55000 deal_kept");
  });

  it("L4A-T3 refuses (42501) the six tables to a brand and a creator in their own context: no read, no write (invariant 4)", async () => {
    const outcome = await scenario(async (tx) => {
      const codes: Record<string, string> = {};
      for (const table of TABLES) {
        const statements = [
          `select count(*) from ${table}`,
          `insert into ${table} default values`,
          `update ${table} set ${table === "billing.deals" ? "state = state" : table === "billing.deal_field_changes" ? "reason = reason" : "is_active = is_active"}`,
          `delete from ${table}`,
        ];
        for (const [role, side] of [
          ["influx_advertiser", "advertiser"],
          ["influx_creator", "creator"],
        ] as const) {
          for (const [index, statement] of statements.entries()) {
            codes[`${role} ${index} ${table}`] = await actAsMember(
              tx,
              role,
              { accountId: accountIdOf(side, "a"), role: side, aal: "aal1" },
              async () => codeOf(await run(tx, statement)),
            );
          }
        }
      }
      return codes;
    });
    expect(Object.keys(outcome)).toHaveLength(48);
    expect(new Set(Object.values(outcome))).toEqual(
      new Set([INSUFFICIENT_PRIVILEGE]),
    );
  });

  it("L4A-T3 lets an agent and an admin read the deals, the journal and the lists in aal2 only, write nothing (D50) and never read the transitions (42501)", async () => {
    const outcome = await scenario(async (tx) => {
      const result: Record<string, unknown> = {};
      for (const [role, side, account] of [
        ["influx_agent", "agent", agentA],
        ["influx_admin", "admin", adminA],
      ] as const) {
        for (const aal of ["aal1", "aal2"] as const) {
          result[`${role} ${aal}`] = await actAsInternal(
            tx,
            role,
            { accountId: account, role: side, aal },
            async () => {
              const counts: Record<string, string | number> = {};
              for (const table of [
                "billing.deals",
                "billing.deal_field_changes",
                "billing.lost_reasons",
                "billing.cancellation_reasons",
                "billing.non_monetary_reasons",
              ]) {
                const read = await run<{ count: number }>(
                  tx,
                  `select count(*)::int as count from ${table}`,
                );
                counts[table] =
                  read.outcome === "rows"
                    ? (read.rows[0]?.count ?? 0) > 0
                      ? 1
                      : 0
                    : read.code;
              }
              counts.transitions = codeOf(
                await run(
                  tx,
                  "select count(*) from billing.deal_state_transitions",
                ),
              );
              counts.insert = codeOf(
                await run(
                  tx,
                  "insert into billing.deals (introduction_id, owner_agent_id, revealed_at) " +
                    "values ($1, $2, now())",
                  [randomUUID(), account],
                ),
              );
              counts.update = codeOf(
                await run(
                  tx,
                  "update billing.deals set state = state where id = $1",
                  [DEAL_ID],
                ),
              );
              counts.delete = codeOf(
                await run(tx, "delete from billing.deals where id = $1", [
                  DEAL_ID,
                ]),
              );
              counts.journal = codeOf(
                await run(tx, "delete from billing.deal_field_changes"),
              );
              return counts;
            },
          );
        }
      }
      return result;
    });
    const refusedWrites = {
      transitions: INSUFFICIENT_PRIVILEGE,
      insert: INSUFFICIENT_PRIVILEGE,
      update: INSUFFICIENT_PRIVILEGE,
      delete: INSUFFICIENT_PRIVILEGE,
      journal: INSUFFICIENT_PRIVILEGE,
    };
    for (const role of ["influx_agent", "influx_admin"]) {
      expect(outcome[`${role} aal2`]).toEqual({
        "billing.deals": 1,
        "billing.deal_field_changes": 1,
        "billing.lost_reasons": 1,
        "billing.cancellation_reasons": 1,
        "billing.non_monetary_reasons": 1,
        ...refusedWrites,
      });
      expect(outcome[`${role} aal1`]).toEqual({
        "billing.deals": 0,
        "billing.deal_field_changes": 0,
        "billing.lost_reasons": 0,
        "billing.cancellation_reasons": 0,
        "billing.non_monetary_reasons": 0,
        ...refusedWrites,
      });
    }
  });

  it("L4A-T3 gives influx_intro_owner the birth of a deal and, since 0410, the move of its owner, nothing else: no other read, no read-back update, no write on the journal outside its trigger's columns (42501)", async () => {
    const outcome = await scenario(async (tx) => {
      await tx.unsafe("set local role influx_intro_owner");
      const codes = {
        // 0410 (EC-L4A-10-7): id and introduction_id are readable for the move, the owner is not
        select: codeOf(
          await run(tx, "select count(owner_agent_id) from billing.deals"),
        ),
        update: codeOf(
          await run(
            tx,
            "update billing.deals set owner_agent_id = owner_agent_id",
          ),
        ),
        readJournal: codeOf(
          await run(tx, "select count(*) from billing.deal_field_changes"),
        ),
        transitions: codeOf(
          await run(tx, "select count(*) from billing.deal_state_transitions"),
        ),
        rates: codeOf(
          await run(tx, "select count(*) from billing.commission_rates"),
        ),
      };
      await tx.unsafe("reset role");
      return codes;
    });
    expect(outcome).toEqual({
      select: INSUFFICIENT_PRIVILEGE,
      update: INSUFFICIENT_PRIVILEGE,
      readJournal: INSUFFICIENT_PRIVILEGE,
      transitions: INSUFFICIENT_PRIVILEGE,
      rates: INSUFFICIENT_PRIVILEGE,
    });
  });

  it("L4A-T3 loads the codes of 14 RG22 and 04 §5.9 and the eighteen transitions of 14 RG12, each reversal with its reason, cancelled terminal", async () => {
    const outcome = await scenario(async (tx) => {
      const codes = async (table: string) =>
        (
          await tx.unsafe<{ code: string }[]>(
            `select code from ${table} order by sort_order`,
          )
        ).map((row) => row.code);
      const transitions = await tx<Row[]>`
        select from_state::text || '>' || to_state::text as edge, allowed_actor as actor,
               requires_reason as reason
          from billing.deal_state_transitions where is_active order by 1`;
      const comments = await tx<Row[]>`
        select 'lost.' || code as code from billing.lost_reasons where requires_comment
        union all select 'cancellation.' || code from billing.cancellation_reasons where requires_comment
        union all select 'non_monetary.' || code from billing.non_monetary_reasons where requires_comment
        order by 1`;
      return {
        lost: await codes("billing.lost_reasons"),
        cancellation: await codes("billing.cancellation_reasons"),
        nonMonetary: await codes("billing.non_monetary_reasons"),
        transitions,
        comments: comments.map((row) => row.code),
      };
    });
    expect(outcome.lost).toEqual([
      "budget_insuffisant",
      "delai_incompatible",
      "createur_indisponible",
      "marque_desistee",
      "createur_desiste",
      "desaccord_conditions",
      "campagne_annulee",
      "concurrent_choisi",
      "conclu_hors_influx",
      "sans_reponse",
      "ouverture_erronee",
      "autre",
    ]);
    expect(outcome.cancellation).toEqual([
      "campagne_non_livree",
      "livrable_refuse",
      "rupture_marque",
      "rupture_createur",
      "litige_resolu_en_annulation",
      "erreur_de_saisie",
      "autre",
    ]);
    expect(outcome.nonMonetary).toEqual([
      "dotation_produit",
      "echange_de_visibilite",
      "collaboration_test",
      "other",
    ]);
    expect(outcome.comments).toEqual([
      "cancellation.autre",
      "lost.autre",
      "non_monetary.other",
    ]);
    expect(outcome.transitions).toHaveLength(18);
    expect(
      outcome.transitions
        .filter((row) => row.reason === true)
        .map((row) => row.edge),
    ).toEqual([
      "commission_invoiced>signed",
      "contract_sent>negotiating",
      "lost>negotiating",
      "negotiating>open",
      "signed>negotiating",
    ]);
    expect(
      outcome.transitions.filter((row) =>
        String(row.edge).startsWith("cancelled>"),
      ),
    ).toEqual([]);
    expect(
      outcome.transitions
        .filter((row) => row.actor === "admin")
        .map((row) => row.edge),
    ).toEqual([
      "commission_invoiced>cancelled",
      "commission_invoiced>signed",
      "commission_received>cancelled",
      "negotiating>open",
      "signed>cancelled",
      "signed>negotiating",
    ]);
  });

  it("L4A-T3 ties an assignment to an existing deal (23503 otherwise) and serves the queries of 04 §10.7 by their indexes", async () => {
    const outcome = await scenario(async (tx) => {
      const insert =
        "insert into backoffice.ownership_assignments (deal_id, agent_account_id, reason_code) " +
        "values ($1, $2, 'deal_created')";
      const unknown = codeOf(await run(tx, insert, [randomUUID(), agentA]));
      const deal = await openDeal(tx);
      const known = codeOf(await run(tx, insert, [deal, agentA]));
      const indexes = await tx<{ name: string }[]>`
        select indexrelid::regclass::text as name from pg_catalog.pg_index
         where indrelid in ('billing.deals'::regclass, 'billing.deal_field_changes'::regclass)
           and not indisprimary and not indisunique
         order by 1`;
      return { unknown, known, indexes: indexes.map((row) => row.name) };
    });
    expect(outcome.unknown).toBe(FOREIGN_KEY_VIOLATION);
    expect(outcome.known).toBe("ok");
    expect(outcome.indexes).toEqual([
      "billing.deal_field_changes_deal_idx",
      "billing.deals_concluded_outside_idx",
      "billing.deals_invoiced_outstanding_idx",
      "billing.deals_open_idx",
      "billing.deals_open_without_amount_idx",
      "billing.deals_owner_state_idx",
      "billing.deals_signed_not_invoiced_idx",
      "billing.deals_signed_without_invoice_ref_idx",
    ]);
  });

  it("L4A-T3 keeps T16 on 0403: no product nor scale in the migration, every amount a bigint beside its currency, no function of billing beyond the three triggers, commission_rates empty", async () => {
    const outcome = await scenario(async (tx) => {
      const amounts = await tx<{ name: string; type: string }[]>`
        select attname as name, pg_catalog.format_type(atttypid, atttypmod) as type
          from pg_catalog.pg_attribute
         where attrelid = 'billing.deals'::regclass and attnum > 0 and not attisdropped
           and attname ~ '(^|_)(amount|montant)(_|$)'
         order by 1`;
      const functions = await tx<{ name: string }[]>`
        select p.oid::regprocedure::text as name from pg_catalog.pg_proc p
         where p.pronamespace = 'billing'::regnamespace order by 1`;
      const [rates] = await tx<{ count: number }[]>`
        select count(*)::int as count from billing.commission_rates`;
      return {
        amounts,
        functions: functions.map((row) => row.name),
        rates: rates?.count,
      };
    });
    expect(scanSqlForCommission(MIGRATION)).toEqual([]);
    expect(outcome.amounts).toEqual(
      [
        "advertiser_share_amount_minor",
        "agreed_commission_amount_minor",
        "creator_share_amount_minor",
        "estimated_external_amount_minor",
        "negotiated_amount_minor",
      ].map((name) => ({ name, type: "bigint" })),
    );
    expect(outcome.functions).toEqual([
      "billing.assert_deal_transition()",
      "billing.guard_deal_write()",
      "billing.journal_deal_field_changes()",
    ]);
    expect(outcome.rates).toBe(0);
  });

  it("L4A-T3 declares the tables of billing with exactly their columns (TM11)", async () => {
    const catalogue = await scenario(
      (tx) => tx<{ name: string; columns: string[] }[]>`
        select c.relname as name, array_agg(a.attname::text order by a.attname) as columns
          from pg_catalog.pg_class c
          join pg_catalog.pg_attribute a on a.attrelid = c.oid and a.attnum > 0 and not a.attisdropped
         where c.relnamespace = 'billing'::regnamespace and c.relkind in ('r', 'p')
         group by c.relname order by c.relname`,
    );
    const declared = billingColumns();
    expect(catalogue.map((row) => row.name)).toEqual(
      Object.keys(declared).sort(),
    );
    expect(catalogue).toHaveLength(7);
    for (const row of catalogue) {
      expect([...(declared[row.name] ?? [])].sort()).toEqual(
        [...row.columns].sort(),
      );
    }
  });
});
