// What the journey of L4B-E1 reads and removes in the local stack (docs/mvp/13 RG14, 18 TM3.3; jalons/l4b line 09): the
// base's own account of an introduction a member filed (its state, and that no conversation, participant, deal nor
// e-mail was made), and the removal of what the run wrote, before the campaigns of its brand
// (`removeOwnCampaigns`). An introduction is kept from every `influx_%` role (0401): the superuser of the local stack
// removes it, with the triggers of the base set aside for the time of the removal, as apps/api's own kit does
// (db-tests/introductions-member-reads.test.ts). The register (`audit.*`) stays. Nothing here is an amount (D78).
import { connectAsLocalSuperuser } from "@influx/test-kit/db";
import { withSql } from "./verification-cycle";

/** What the base holds around one introduction a member filed. */
export type FiledFacts = {
  status: string;
  origin: string;
  accepted: "brand" | "creator" | "none" | "both";
  owned: boolean;
  conversations: number;
  participants: number;
  deals: number;
  emails: number;
};

/** The base's account of one introduction: where it stands in the queue and what was NOT created beside it. */
export async function filedFactsOf(id: string): Promise<FiledFacts> {
  return withSql(async (sql) => {
    const [row] = await sql<
      (Omit<FiledFacts, "accepted"> & { brand: boolean; creator: boolean })[]
    >`
      select i.status::text as status, i.origin::text as origin,
             (i.advertiser_accepted_at is not null) as brand,
             (i.creator_accepted_at is not null) as creator,
             (i.owner_agent_id is not null) as owned,
             (select count(*)::int from messaging.conversations c
               where c.introduction_id = i.id) as conversations,
             (select count(*)::int from messaging.conversation_participants p
                join messaging.conversations c on c.id = p.conversation_id
               where c.introduction_id = i.id) as participants,
             (select count(*)::int from billing.deals d
               where d.introduction_id = i.id) as deals,
             (select count(*)::int from matching.introduction_emails e
               where e.introduction_id = i.id) as emails
        from matching.introductions i
       where i.id = ${id}::uuid`;
    if (row === undefined) {
      throw new Error("the introduction is not in the base");
    }
    const { brand, creator, ...rest } = row;
    return {
      ...rest,
      accepted:
        brand && creator
          ? "both"
          : brand
            ? "brand"
            : creator
              ? "creator"
              : "none",
    };
  });
}

/**
 * The introductions of the accounts a journey created leave the local stack, with their submissions, the acceptances
 * of the CGU they carry, the drafts and the counters of the creators and the brands: the foreign keys' order.
 */
export async function removeIntroductionsOf(accounts: readonly string[]) {
  if (accounts.length === 0) {
    return;
  }
  const sql = connectAsLocalSuperuser({ max: 1 });
  try {
    await sql.begin(async (tx) => {
      await tx`set local session_replication_role = replica`;
      const found = await tx<{ id: string }[]>`
        select id::text from matching.introductions
         where advertiser_account_id = any(${accounts}::uuid[])
            or creator_account_id = any(${accounts}::uuid[])`;
      const ids = found.map((row) => row.id);
      await tx`delete from identity.terms_acceptances where introduction_id = any(${ids}::uuid[])`;
      // The e-mails a decision queued hold the outbox events of their brand: they leave first, or the removal of
      // those events (support/campaign-cleanup.ts) meets their foreign key.
      await tx`delete from matching.introduction_emails where introduction_id = any(${ids}::uuid[])`;
      await tx`
        delete from matching.interest_submission_formats
         where submission_id in (select id from matching.interest_submissions
                                  where introduction_id = any(${ids}::uuid[]))`;
      await tx`delete from matching.interest_submissions where introduction_id = any(${ids}::uuid[])`;
      await tx`delete from matching.introductions where id = any(${ids}::uuid[])`;
      await tx`
        delete from matching.application_draft_formats
         where creator_account_id = any(${accounts}::uuid[])`;
      await tx`
        delete from matching.application_drafts
         where creator_account_id = any(${accounts}::uuid[])`;
      await tx`
        delete from matching.contact_request_quotas
         where advertiser_account_id = any(${accounts}::uuid[])`;
      await tx`
        delete from matching.application_quotas
         where creator_account_id = any(${accounts}::uuid[])`;
      await tx`delete from matching.open_refusals where account_id = any(${accounts}::uuid[])`;
    });
  } finally {
    await sql.end({ timeout: 1 });
  }
}
