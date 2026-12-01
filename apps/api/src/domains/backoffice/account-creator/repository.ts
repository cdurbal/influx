// Database access of blocks 2 to 4 of a creator record (docs/mvp/07 RG71, RG4, RG88; 17b §3.6; jalons/l2g/
// modele.md §1 point 13; L2G-17), under influx_agent or influx_admin in aal2 (the internal SELECT policies of
// 0216, 0217, 0242 and 0243).
// - The EXACT figures of each network line, with their date and their source (10 RG71: never a band in place
//   of a figure): those the holding audience badge observed (active, to_refresh), dated by its grant, else
//   those the creator declared, dated by their measure (`EXACT_FIGURES_JOINS` below, shared with queue 2;
//   modele point 9, 08 RG19, RG20).
// - RUD-03 (E06-Q04, F0 4-i; jalons/rud/modele-archi.md §3; modele-secu.md S-8; 15 RG40, RG42): the legal
//   name, the alias, the topics, the state of the storefront and its decisions, and per line the handle, the
//   pseudonym and the exact audience shares. The agent holds SELECT on EVERY column of creator_identities
//   and creator_social_accounts, contact included (0217): each query names its columns, never `*`; never
//   contact_email, contact_phone, address_line, postal_code, city nor profile_url.
// - The portfolio as two counts, and the approved visuals by their place and sides (RU-42). Never a caption,
//   a file name, a checksum nor an object key (D82 (7)): the bytes leave at the gesture, by the door of 0335.
// - No line of the register is written by this read: the record is opened through
//   backoffice.read_subject_history() (0132), which writes `history.account_read` once for the whole record
//   (15 RG40). The caller reads this BEFORE the history, in the same transaction, and answers after the
//   COMMIT: a journal that fails rolls the read back and serves nothing (S-8).
// Parameterised queries only (S-1).
import {
  ACCOUNT_CREATOR_DECISIONS_MAX,
  type AccountCreator,
  type AccountCreatorAudienceShare,
} from "@influx/contracts/backoffice-accounts";
import { PORTFOLIO_MAX_ITEMS } from "@influx/contracts/creator-portfolio";
import type {
  CreatorProfileStatus,
  CreatorRejectionReasonCode,
} from "@influx/contracts/creator-profile";
import type { Transaction } from "../../../db/index.ts";
import { sql } from "drizzle-orm";
import { ISO_UTC } from "../sql-formats.ts";

// The exact figures of a network line, with their date and their source: ONE rule, shared by the creator
// record (this file's `creatorRecordOf`) and the decision screen of queue 2 (creator-queues/views/repository.ts)
// so that the two never tell an agent two different audiences (jalons/l2g/modele.md §1 point 9; 08 RG19, RG20).
// - The figures an agent observed on the dashboard, held by the line's audience badge in force (`active`,
//   `to_refresh`; a tenant badge is the only badge that carries figures), dated by its grant, source
//   `agent_observed`;
// - else the figures the creator declared, dated by their measure, source `declared` (0225: the declared side of
//   a line never carries an observed value).
// The average reach has no observed counterpart on a badge: it is served only with the declared figures, so a
// line never mixes a declared reach with observed figures under an « observed » source.
// Query side: the caller selects from `profiles.creator_social_accounts n` and appends this fragment to its
// joins; it then reads `f.followers`, `f.posts`, `f.comments`, `f.engagement`, `f.reach`, `f.measured_at`,
// `f.source`. No parameter, no layer N.
export const EXACT_FIGURES_JOINS = sql`
      left join lateral (
        select o.granted_at, o.observed_followers, o.observed_posts_last_30_days,
               o.observed_avg_comments, o.observed_engagement_bp
          from verification.badges o
         where o.account_id = n.account_id and o.social_account_id = n.id
           and o.level = 'audience_verified' and o.state in ('active', 'to_refresh')
         order by o.granted_at desc
         limit 1) h on true
      cross join lateral (
        select case when h.granted_at is null then n.followers_count
                    else h.observed_followers end as followers,
               case when h.granted_at is null then n.posts_last_30_days
                    else h.observed_posts_last_30_days end as posts,
               case when h.granted_at is null then n.avg_comments_per_post
                    else h.observed_avg_comments end as comments,
               case when h.granted_at is null then n.engagement_rate_bp
                    else h.observed_engagement_bp end as engagement,
               case when h.granted_at is null then n.avg_reach_per_post
                    else null end as reach,
               case when h.granted_at is null then n.figures_measured_at
                    else h.granted_at end as measured_at,
               case when h.granted_at is null then 'declared'
                    else 'agent_observed' end as source) f`;

/** The record of a creator but its anonymous view, which the route adds (RUD-07, creator-views/). */
export type CreatorRecord = Omit<AccountCreator, "anonymousView">;

/** The order of the dimensions of the audience shares of a line: countries, ages, genders. */
const DIMENSION_RANK: Readonly<
  Record<AccountCreatorAudienceShare["dimension"], number>
> = { country: 0, age: 1, gender: 2 };

/** The creator blocks of a creator account; empty values for a profile never started, never an error. */
export async function creatorRecordOf(
  tx: Transaction,
  accountId: string,
): Promise<CreatorRecord> {
  const lines = await tx.execute<{
    id: string;
    network_code: string;
    is_primary: boolean;
    awaiting_validation: boolean;
    followers: number | null;
    posts: number | null;
    comments: number | null;
    engagement: number | null;
    measured_at: string | null;
    source: "declared" | "agent_observed";
    handle: string | null;
    pseudonym: string | null;
  }>(sql`
    select n.id::text as id, n.network_code::text as network_code, n.is_primary,
           -- modele point 6: a line waits for a decision only on a profile already published; before the
           -- first publication every line waits with the whole profile (queue 2), which is no news
           (c.listed_at is null and p.published_at is not null) as awaiting_validation,
           f.followers::float8 as followers, f.posts::float8 as posts,
           f.comments::float8 as comments, f.engagement::float8 as engagement,
           to_char(f.measured_at at time zone 'UTC', ${ISO_UTC}) as measured_at, f.source,
           -- S-8: the two identifying texts of the line by name; never profile_url
           n.handle, n.pseudonym
      from profiles.creator_social_accounts n
      join profiles.creator_public_profiles p on p.account_id = n.account_id
      left join profiles.creator_public_networks c on c.social_account_id = n.id
      ${EXACT_FIGURES_JOINS}
     where n.account_id = ${accountId}::uuid
     order by n.is_primary desc, n.network_code, n.id`);
  // the exact audience of the lines (07 RG56 to RG61): countries by slot (the main one first), age bands
  // and genders by code
  const shares = await tx.execute<{
    social_account_id: string;
    dimension: AccountCreatorAudienceShare["dimension"];
    code: string;
    share_percent: number | null;
    rank: number;
  }>(sql`
    select s.social_account_id::text as social_account_id, 'country' as dimension,
           s.country_code::text as code, s.share_percent::int as share_percent, s.slot::int as rank
      from profiles.creator_audience_countries s
     where s.account_id = ${accountId}::uuid
    union all
    select s.social_account_id::text, 'age', s.age_band_code, s.share_percent::int, 0
      from profiles.creator_audience_ages s
     where s.account_id = ${accountId}::uuid
    union all
    select s.social_account_id::text, 'gender', s.gender_code, s.share_percent::int, 0
      from profiles.creator_audience_genders s
     where s.account_id = ${accountId}::uuid`);
  const sharesByLine = new Map<string, AccountCreatorAudienceShare[]>();
  for (const share of [...shares].sort(
    (a, b) =>
      DIMENSION_RANK[a.dimension] - DIMENSION_RANK[b.dimension] ||
      a.rank - b.rank ||
      a.code.localeCompare(b.code),
  )) {
    const list = sharesByLine.get(share.social_account_id) ?? [];
    list.push({
      dimension: share.dimension,
      code: share.code,
      sharePercent: share.share_percent,
    });
    sharesByLine.set(share.social_account_id, list);
  }
  // S-8: the legal name by its two columns, the alias and the state of the storefront; never a contact nor
  // an address. No storefront (a role granted after the sign-up): an empty draft.
  const [identity] = await tx.execute<{
    legal_first_name: string | null;
    legal_last_name: string | null;
    alias: string | null;
    status: CreatorProfileStatus | null;
    primary_topic_code: string | null;
    completeness_percent: number | null;
  }>(sql`
    select i.legal_first_name, i.legal_last_name, p.alias, p.status::text as status,
           p.primary_topic_code, i.completeness_percent::int as completeness_percent
      from profiles.creator_public_profiles p
      left join profiles.creator_identities i on i.account_id = p.account_id
     where p.account_id = ${accountId}::uuid`);
  const secondary = await tx.execute<{ topic_code: string }>(sql`
    select t.topic_code
      from profiles.creator_topics t
     where t.account_id = ${accountId}::uuid
     order by t.slot`);
  // 07 RG9: the moderated fields waiting for a decision, by code (`creator.` dropped, as queue 2 lists them)
  const changed = await tx.execute<{
    field_code: AccountCreator["profile"]["changedFields"][number];
  }>(sql`
    select distinct substr(r.field_code, 9) as field_code
      from profiles.creator_field_revisions r
     where r.account_id = ${accountId}::uuid and r.status = 'pending_review'
     order by 1`);
  // the closed decisions of queue 2: never the message to the creator nor the internal comment
  const decided = await tx.execute<{
    outcome: "published" | "rejected";
    decided_at: string;
    decided_by: string | null;
    decided_by_name: string | null;
    late: boolean;
    reason_code: CreatorRejectionReasonCode | null;
  }>(sql`
    select e.state::text as outcome,
           to_char(e.decided_at at time zone 'UTC', ${ISO_UTC}) as decided_at,
           e.decided_by_account_id::text as decided_by, d.display_name as decided_by_name,
           e.sla_breached as late, e.rejection_reason_code as reason_code
      from profiles.creator_review_entries e
      left join identity.accounts d on d.id = e.decided_by_account_id
     where e.account_id = ${accountId}::uuid and e.state in ('published', 'rejected')
     order by e.decided_at desc, e.id
     limit ${ACCOUNT_CREATOR_DECISIONS_MAX + 1}::integer`);
  // RU-42: the approved visuals by their place, sides only (no key, no caption, no checksum)
  const visuals = await tx.execute<{
    id: string;
    display_order: number;
    width: number;
    height: number;
  }>(sql`
    select v.id::text as id, v.display_order::int as display_order, v.width, v.height
      from profiles.portfolio_items v
     where v.account_id = ${accountId}::uuid and v.state = 'approved'
       and v.display_order is not null
     order by v.display_order, v.id
     limit ${PORTFOLIO_MAX_ITEMS}::integer`);
  const [counts] = await tx.execute<{ deposited: number; pending: number }>(sql`
    select count(*) filter (
             where v.state in ('pending', 'approved')
               -- 07 RG4, RG88: a pending replacement shares the place of its approved original
               and not (v.state = 'pending'
                        and exists (select 1 from profiles.portfolio_items o
                                     where o.id = v.replaces_item_id and o.state = 'approved'))
           )::int as deposited,
           count(*) filter (where v.state = 'pending')::int as pending
      from profiles.portfolio_items v
     where v.account_id = ${accountId}::uuid`);
  return {
    networks: lines.map((line) => ({
      id: line.id,
      networkCode: line.network_code,
      isPrimary: line.is_primary,
      awaitingValidation: line.awaiting_validation,
      followers: line.followers,
      postsLast30Days: line.posts,
      avgComments: line.comments,
      engagementRateBp: line.engagement,
      measuredAt: line.measured_at,
      source: line.source,
      handle: line.handle,
      pseudonym: line.pseudonym,
      audienceShares: sharesByLine.get(line.id) ?? [],
    })),
    portfolio: {
      deposited: counts?.deposited ?? 0,
      pending: counts?.pending ?? 0,
      visuals: visuals.map((visual) => ({
        id: visual.id,
        order: visual.display_order,
        width: visual.width,
        height: visual.height,
      })),
    },
    identity: {
      legalFirstName: identity?.legal_first_name ?? null,
      legalLastName: identity?.legal_last_name ?? null,
      alias: identity?.alias ?? null,
    },
    topics: {
      primary: identity?.primary_topic_code ?? null,
      secondary: secondary.map((row) => row.topic_code),
    },
    profile: {
      status: identity?.status ?? "draft",
      completenessPercent:
        identity === undefined ? null : identity.completeness_percent,
      changedFields: changed.map((row) => row.field_code),
      decisions: decided.slice(0, ACCOUNT_CREATOR_DECISIONS_MAX).map((row) => ({
        outcome: row.outcome,
        decidedAt: row.decided_at,
        decidedBy:
          row.decided_by === null
            ? null
            : { accountId: row.decided_by, displayName: row.decided_by_name },
        late: row.late,
        reasonCode: row.reason_code,
      })),
      hasMoreDecisions: decided.length > ACCOUNT_CREATOR_DECISIONS_MAX,
    },
  };
}

/** What the door of a visual hands apps/api to relay the object: the key goes to Storage and nowhere else. */
export type CreatorVisualObject = {
  objectKey: string;
  width: number;
  height: number;
};

/**
 * RUD-03 (RU-42; modele-secu.md S-1): ONE approved visual of THIS creator account, at the agent's gesture,
 * by the journaled door of 0335, which is given the account AND the visual: one `profiles.visual_read`
 * {context, item_id} line on the account, in the transaction that hands the key over. Every refusal of the
 * door is 42501 (rolled back, no line); the route answers it as an unknown account.
 */
export async function readCreatorVisual(
  tx: Transaction,
  accountId: string,
  visualId: string,
  context: "account_record" | "identified_search",
): Promise<CreatorVisualObject | null> {
  const [row] = await tx.execute<{
    object_key: string;
    width: number;
    height: number;
  }>(sql`
    select r.object_key, r.width, r.height
      from profiles.read_creator_visual_for_agent(
             ${accountId}::uuid, ${visualId}::uuid, ${context}) r`);
  return row === undefined
    ? null
    : { objectKey: row.object_key, width: row.width, height: row.height };
}
