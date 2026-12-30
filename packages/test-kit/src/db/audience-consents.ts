// SAD (0457, archives/jalons/sad/modele.md §2, §3): since 0457 a declared audience is projected only when its
// creator shares the dimension. A test that types an audience by hand on a line and reads its bands
// shares it first, as the reprise D116 of 0456 does for the lines entered before SA-2: one
// migration_d116 event and one shared row per dimension (includes_official_api = false), a dimension
// already holding a row left as it is. The consent tables force their row level security: the local
// superuser or the migration role only (preparation, never the role under test). The row written
// refreshes the line through the 0456 trigger, in the caller's transaction.
import type postgres from "postgres";

export const SHAREABLE_AUDIENCE_DIMENSIONS = [
  "audience_country",
  "audience_age",
  "audience_gender",
] as const;

export type ShareableAudienceDimension =
  (typeof SHAREABLE_AUDIENCE_DIMENSIONS)[number];

/** Shares the declared audience of a line with the brands (D116 reprise shape); idempotent. */
export async function shareLineAudience(
  sql: postgres.Sql | postgres.TransactionSql,
  socialAccountId: string,
  dimensions: readonly ShareableAudienceDimension[] = SHAREABLE_AUDIENCE_DIMENSIONS,
): Promise<void> {
  for (const dimension of dimensions) {
    await sql`
      with line as (
        select s.id, s.account_id, s.network_code
          from profiles.creator_social_accounts s
         where s.id = ${socialAccountId}
           and not exists (select 1 from social.audience_sharing_consents c
                            where c.social_account_id = s.id and c.dimension = ${dimension})),
      event as (
        insert into social.audience_sharing_consent_events
          (account_id, social_account_id, network_code, dimension, is_shared_with_brands,
           includes_official_api, source)
        select line.account_id, line.id, line.network_code, ${dimension}, true, false,
               'migration_d116'
          from line
        returning id, account_id, social_account_id)
      insert into social.audience_sharing_consents
        (social_account_id, account_id, dimension, is_shared_with_brands, includes_official_api,
         last_event_id)
      select event.social_account_id, event.account_id, ${dimension}, true, false, event.id
        from event`;
  }
}
