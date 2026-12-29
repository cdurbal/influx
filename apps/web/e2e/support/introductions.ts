// What the journey of L4B-E1 reads and removes in the local stack (docs/mvp/13 RG14, 18 TM3.3; jalons/l4b line 09): the
// base's own account of an introduction a member filed (its state, and that no conversation, participant, deal nor
// e-mail was made), and the removal of what the run wrote, before the campaigns of its brand
// (`removeOwnCampaigns`). An introduction is kept from every `influx_%` role (0401): the superuser of the local stack
// removes it, with the triggers of the base set aside for the time of the removal, as apps/api's own kit does
// (db-tests/introductions-member-reads.test.ts). The register (`audit.*`) stays. Nothing here is an amount (D78).
import { randomInt } from "node:crypto";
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

/**
 * A brand's contact request with no campaign, approved by an agent and accepted by the brand when it filed it: for the
 * brand a request that waits, for the creator an invitation (13 RG100 state 3). Written by the base, as the screens of
 * the invitation are the subject of their own journeys; `removeIntroductionsOf` takes it away with its submission.
 */
export async function seedApprovedRequest(
  brand: string,
  creator: string,
  agent: string,
  pitch: string,
): Promise<string> {
  const reference = `MER-2093-${String(randomInt(0, 999_999)).padStart(6, "0")}`;
  const sql = connectAsLocalSuperuser({ max: 1 });
  try {
    return await sql.begin(async (tx) => {
      const [terms] = await tx<{ id: string }[]>`
        select id::text from identity.terms_in_force('terms_of_service', 'fr')`;
      if (terms === undefined) {
        throw new Error("no CGU version in force");
      }
      const [row] = await tx<{ id: string }[]>`
        insert into matching.introductions
          (reference, origin, advertiser_account_id, creator_account_id, advertiser_country_at_intro,
           creator_country_at_intro, status, sla_due_at, advertiser_accepted_at,
           advertiser_terms_version_id, owner_agent_id, decided_at)
        values (${reference}, 'brand_contact_request', ${brand}, ${creator}, 'FR', 'FR',
                'approved'::matching.introduction_status, now() + interval '2 hours', now(),
                ${terms.id}::uuid, ${agent}::uuid, now())
        returning id::text`;
      if (row === undefined) {
        throw new Error("no introduction");
      }
      await tx`
        insert into matching.interest_submissions
          (introduction_id, submitted_by_account_id, submitted_by_role, kind, pitch, terms_version_id)
        values (${row.id}, ${brand}, 'advertiser', 'brand_contact_request', ${pitch}, ${terms.id}::uuid)`;
      return row.id;
    });
  } finally {
    await sql.end({ timeout: 1 });
  }
}

/** The reference an introduction written by the base carries: a year no real run reaches, six random digits. */
function seededReference(): string {
  return `MER-2094-${String(randomInt(0, 999_999)).padStart(6, "0")}`;
}

/**
 * A brand's contact request with no campaign waiting in queue 8 (`pending_review`), due within the hour so that the list
 * of an agent serves it first: what an agent opens, takes in charge and decides (L4K-E3). Written by the base, as the
 * brand's own screens are other journeys'; `removeIntroductionsOf` takes it away with its submission.
 */
export async function seedPendingRequest(
  brand: string,
  creator: string,
  pitch: string,
): Promise<{ id: string; reference: string }> {
  const reference = seededReference();
  const sql = connectAsLocalSuperuser({ max: 1 });
  try {
    return await sql.begin(async (tx) => {
      const [terms] = await tx<{ id: string }[]>`
        select id::text from identity.terms_in_force('terms_of_service', 'fr')`;
      if (terms === undefined) {
        throw new Error("no CGU version in force");
      }
      const [row] = await tx<{ id: string }[]>`
        insert into matching.introductions
          (reference, origin, advertiser_account_id, creator_account_id, advertiser_country_at_intro,
           creator_country_at_intro, status, sla_due_at, advertiser_accepted_at, advertiser_terms_version_id)
        values (${reference}, 'brand_contact_request', ${brand}, ${creator}, 'FR', 'FR',
                'pending_review'::matching.introduction_status, now() + interval '1 hour', now(),
                ${terms.id}::uuid)
        returning id::text`;
      if (row === undefined) {
        throw new Error("no introduction");
      }
      await tx`
        insert into matching.interest_submissions
          (introduction_id, submitted_by_account_id, submitted_by_role, kind, pitch, terms_version_id)
        values (${row.id}, ${brand}, 'advertiser', 'brand_contact_request', ${pitch}, ${terms.id}::uuid)`;
      return { id: row.id, reference };
    });
  } finally {
    await sql.end({ timeout: 1 });
  }
}

/**
 * A creator's application to a published campaign, sent and waiting for INFLUXX (`pending_review`): an open application,
 * the one whose creator is told when the campaign is modified after its publication (09 Q12; L4K-E1). Written by the
 * base, as the form of the application is L4B's journey; `removeIntroductionsOf` takes it away with its submission.
 */
export async function seedApplication(
  brand: string,
  creator: string,
  campaignId: string,
  pitch: string,
): Promise<string> {
  const reference = seededReference();
  const sql = connectAsLocalSuperuser({ max: 1 });
  try {
    return await sql.begin(async (tx) => {
      const [terms] = await tx<{ id: string }[]>`
        select id::text from identity.terms_in_force('terms_of_service', 'fr')`;
      if (terms === undefined) {
        throw new Error("no CGU version in force");
      }
      const [row] = await tx<{ id: string }[]>`
        insert into matching.introductions
          (reference, origin, advertiser_account_id, creator_account_id, campaign_id,
           advertiser_country_at_intro, creator_country_at_intro, status, sla_due_at, creator_accepted_at,
           creator_terms_version_id)
        values (${reference}, 'creator_application', ${brand}, ${creator}, ${campaignId}::uuid, 'FR', 'FR',
                'pending_review'::matching.introduction_status, now() + interval '1 day', now(),
                ${terms.id}::uuid)
        returning id::text`;
      if (row === undefined) {
        throw new Error("no introduction");
      }
      const [submission] = await tx<{ id: string }[]>`
        insert into matching.interest_submissions
          (introduction_id, submitted_by_account_id, submitted_by_role, kind, campaign_id, attempt_no, pitch,
           accepts_gift, available_on_period, terms_version_id)
        values (${row.id}, ${creator}, 'creator', 'creator_application', ${campaignId}::uuid, 1, ${pitch},
                false, true, ${terms.id}::uuid)
        returning id::text`;
      await tx`
        insert into matching.interest_submission_formats (submission_id, network_code, format_code)
        values (${submission?.id ?? ""}::uuid, 'instagram', 'instagram_reel')`;
      return row.id;
    });
  } finally {
    await sql.end({ timeout: 1 });
  }
}
