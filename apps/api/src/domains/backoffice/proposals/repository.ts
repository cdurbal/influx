// Database access of the INFLUXX proposal of the backoffice (docs/mvp/13 RG51 to RG60; archives/jalons/l4e/modele.md §3, §6;
// migrations 0407, 0431), under influx_agent or influx_admin in aal2. Parameterised queries only (S-1).
// - Four doors and nothing else: matching.proposal_context() (the panel's facts), matching.open_introduction()
//   with the origin `influx_proposal` (the batch), matching.withdraw_proposal() (RG63) and
//   matching.authorise_proposal_renewal() (RG64, 0431). The caps, the causes and their order are the database's:
//   nothing is counted nor decided here (fiche, « arrêt si »).
// - The aliases of the creators named in the report are read with the agents' own rights (profiles
//   creator_public_profiles, policy in aal2), AFTER the door: the door ends with the chain lock of the register
//   (04 §7.2) and no lock is taken after it.
// - The daily cap the sentence of RG60 names is read from `backoffice.operational_settings` (the agents' own
//   SELECT in aal2), never computed.
import { sql } from "drizzle-orm";
import * as z from "zod";
import type { Transaction } from "../../../db/index.ts";
import { PROPOSAL_FAILURE_CAUSES } from "@influx/contracts/backoffice-proposals";
import { campaignStatusSchema } from "@influx/contracts/campaign";
import { arrayLiteral } from "../sql-formats.ts";

const doorContextSchema = z.strictObject({
  campaign_id: z.uuid(),
  title: z.string(),
  reference: z.string().nullable(),
  status: campaignStatusSchema,
  brand: z.string().nullable(),
  brand_held: z.boolean(),
  per_batch: z.number().int(),
  per_day: z.number().int(),
  remaining_today: z.number().int(),
});
export type ProposalContext = z.infer<typeof doorContextSchema>;

/** matching.proposal_context(): the facts of the panel, as the door gives them. */
export async function readProposalContext(
  tx: Transaction,
  campaignId: string,
): Promise<ProposalContext> {
  const rows = await tx.execute<{ answer: unknown }>(
    sql`select matching.proposal_context(${campaignId}::uuid) as answer`,
  );
  return doorContextSchema.parse(rows[0]?.answer);
}

const doorBatchSchema = z.discriminatedUnion("state", [
  z.strictObject({
    state: z.literal("batch"),
    proposal_batch_id: z.uuid(),
    created: z.array(
      z.strictObject({
        creator_account_id: z.uuid(),
        introduction_id: z.uuid(),
        reference: z.string(),
      }),
    ),
    failures: z.array(
      z.strictObject({
        creator_account_id: z.uuid(),
        code: z.enum(PROPOSAL_FAILURE_CAUSES),
      }),
    ),
  }),
  z.strictObject({
    state: z.literal("cap_reached"),
    cap_key: z.string(),
  }),
]);
export type ProposalBatchAnswer = z.infer<typeof doorBatchSchema>;

export type ProposalOpening = {
  campaignId: string;
  creatorIds: readonly string[];
  reason: string;
  /** {creator id: reason}, keys in lower case; null when nobody has a reason of its own. */
  personalReasons: Readonly<Record<string, string>> | null;
};

/** matching.open_introduction('influx_proposal', …): the answer of the door, closed. */
export async function openProposalBatch(
  tx: Transaction,
  opening: ProposalOpening,
): Promise<ProposalBatchAnswer> {
  const rows = await tx.execute<{ answer: unknown }>(
    sql`select matching.open_introduction(
          p_origin => 'influx_proposal'::matching.introduction_origin,
          p_campaign_id => ${opening.campaignId}::uuid,
          p_creator_account_ids => ${arrayLiteral(opening.creatorIds)}::uuid[],
          p_origin_reason => ${opening.reason}::text,
          p_creator_reasons => ${
            opening.personalReasons === null
              ? null
              : JSON.stringify(opening.personalReasons)
          }::text::jsonb) as answer`,
  );
  return doorBatchSchema.parse(rows[0]?.answer);
}

/** The aliases of storefronts, by account; an account without a storefront has none. */
export async function readCreatorAliases(
  tx: Transaction,
  accountIds: readonly string[],
): Promise<ReadonlyMap<string, string>> {
  if (accountIds.length === 0) return new Map();
  const rows = await tx.execute<{ account_id: string; alias: string }>(sql`
    select p.account_id::text as account_id, p.alias
      from profiles.creator_public_profiles p
     where p.account_id = any(${arrayLiteral(accountIds)}::uuid[])`);
  return new Map(rows.map((row) => [row.account_id, row.alias]));
}

/** `proposal_max_per_agent_day`, the number the sentence of the day's cap names; null when not set. */
export async function readDailyProposalCap(
  tx: Transaction,
): Promise<number | null> {
  const rows = await tx.execute<{ cap: number | null }>(sql`
    select (s.value #>> '{}')::integer as cap
      from backoffice.operational_settings s
     where s.key = 'proposal_max_per_agent_day'`);
  return rows[0]?.cap ?? null;
}

const doorWithdrawalSchema = z.strictObject({
  state: z.literal("withdrawn"),
  introduction_id: z.uuid(),
});

/** matching.withdraw_proposal(): the author or an administrator, before the reveal, with a reason (RG63). */
export async function withdrawProposal(
  tx: Transaction,
  introductionId: string,
  reason: string,
): Promise<z.infer<typeof doorWithdrawalSchema>> {
  const rows = await tx.execute<{ answer: unknown }>(
    sql`select matching.withdraw_proposal(${introductionId}::uuid, ${reason}::text) as answer`,
  );
  return doorWithdrawalSchema.parse(rows[0]?.answer);
}

const doorRenewalSchema = z.strictObject({
  state: z.literal("authorised"),
  renewal_id: z.uuid(),
  introduction_id: z.uuid(),
});

/** matching.authorise_proposal_renewal(): an administrator in aal2, on a refusal of a party (RG64). */
export async function authoriseProposalRenewal(
  tx: Transaction,
  introductionId: string,
  reason: string,
): Promise<z.infer<typeof doorRenewalSchema>> {
  const rows = await tx.execute<{ answer: unknown }>(
    sql`select matching.authorise_proposal_renewal(${introductionId}::uuid, ${reason}::text) as answer`,
  );
  return doorRenewalSchema.parse(rows[0]?.answer);
}
