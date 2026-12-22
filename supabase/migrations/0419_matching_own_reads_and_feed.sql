-- =============================================================================
-- 0419_matching_own_reads_and_feed
-- -----------------------------------------------------------------------------
-- Lot 4 / L4B, line 02 (jalons/l4b/02.md; jalons/l4b/modele.md §4, §5, §6, which PREVAILS for every
-- name; 11 RG8, RG53, RG65, RG81; D45, D46, D78). The member's projection with the three labels of
-- its screens, the state of a pair for the brand, a campaign at its cap greyed in the feed and a
-- campaign paused or closed to applications readable by its sole applicant. Signalled I-4 (03): new
-- definers, grants by column, policies, three recreated feed functions.
--
-- 1. What influx_intro_owner reads for 3: the current snapshot of a campaign of an introduction of
--    the session's account, the legal name of a brand and the alias of a creator the session's
--    account has an introduction with (whatever their storefront's state).
-- 2. What influx_campaign_feed_definer reads for 4 and 5: the cap and the active count of a
--    campaign, the key application_max_active_per_campaign (P3).
-- 3. The functions of influx_intro_owner:
--    matching.own_application_campaign_ids() (NO member EXECUTE; influx_campaign_feed_definer only):
--    the campaigns where the session's creator has its own application in queue, approved or open;
--    matching.read_own_introduction_cards(uuid default null) (modele §4): the rows and the errors of
--    matching.read_own_introductions() plus creator_alias (the brand's side), campaign_title (the
--    current published snapshot, both sides) and brand_name (legal_name, the creator's side),
--    whatever the state of the campaign or of the storefronts; each NULL once erased;
--    matching.read_pair_state(text) (modele §6): the brand's side only, brand_unpublished > open
--    (revealed, its id) > requested (its own active contact request, any campaign, its date) >
--    available; it reads the brand's acts alone, never a block nor the other party's application.
-- 4. Two permissive policies of influx_campaign_feed_definer: a PAUSED campaign and its current
--    snapshot, where 3's helper says the session's creator is an applicant.
-- 5. The functions of influx_campaign_feed_definer, RECREATED as their owner:
--    search.visible_campaigns(uuid) (modele §5, RG65): applications_closed also when
--    active_applications_count >= coalesce(max_applications, P3) (greyed: no button, no record);
--    search.campaign_open_to_applicant(uuid): its flag stays the dates' alone (EC-L4B-02-1);
--    search.read_open_campaign(uuid) (modele §5, RG8, RG65): as 0315, plus, refused by the open
--    door, the record served to the sole applicant of a campaign published or paused (no active
--    block of the pair, its brand published and active), read only: applicationsClosed true and
--    paused. The feed never lists a paused campaign.
-- 6. End-state assertions.
--
-- RIGHTS (03 I-4, signalled): influx_advertiser and influx_creator gain EXECUTE on
-- matching.read_own_introduction_cards(uuid); influx_advertiser EXECUTE on
-- matching.read_pair_state(text). influx_intro_owner: SELECT (current_snapshot_id) on
-- campaigns.campaigns; SELECT (id, campaign_id, payload) on campaigns.campaign_published_snapshots
-- (the campaigns of the session's introductions); SELECT (legal_name) on profiles.advertiser_profiles
-- and the alias of profiles.creator_public_profiles beyond the published ones (the other party of the
-- session's introductions only). influx_campaign_feed_definer: SELECT (max_applications,
-- active_applications_count) on campaigns.campaigns; the key application_max_active_per_campaign;
-- the paused campaigns of the session's applications and their current snapshot; EXECUTE on
-- matching.own_application_campaign_ids(). Nothing on billing.commission_rates; no amount (D78).
--
-- EC-L4B-02 (micro-gaps, the safest choice):
--   EC-L4B-02-1  search.campaign_open_to_applicant keeps the flag of the dates alone: the door's
--                register (a full campaign stays campaign_full, L4A-T7) and the drafts (EC-L4B-01-2)
--                are unchanged; the feed, the record and the brand page grey a full campaign.
--   EC-L4B-02-2  modele §5 prevails over the annexe's "absente du fil" (L4B-T5): a full campaign is
--                greyed in the feed while full (EC-L4B-A-1) and leaves it through the dates' window.
--   EC-L4B-02-3  the applicant's record needs its brand published and active and no active block of
--                the pair; a sector refused after applying does not hide it. The open record is
--                unchanged (no new key); the applicant's adds applicationsClosed (true) and paused.
--   EC-L4B-02-4  the logo and photo doors keep their regime (open or greyed of the feed): a paused
--                campaign's record has no logo nor photo for its applicant; a full one, its card's.
--   EC-L4B-02-5  without max_applications nor the key P3, a campaign is not full (the dates judge).
--   EC-L4B-02-6  read_pair_state: several revealed introductions of the pair give the latest
--                revealed; requested gives the latest of the brand's active contact requests; the
--                alias is matched as the door matches it (exact).
--
-- ROLLBACK: recreate search.visible_campaigns as in 0317 §5, search.campaign_open_to_applicant as in
-- 0407 §4 and search.read_open_campaign as in 0315 §2.3; drop the policies
-- campaigns_campaign_feed_definer_applicant_select and
-- campaign_published_snapshots_campaign_feed_definer_applicant_select; drop function
-- matching.read_pair_state, matching.read_own_introduction_cards,
-- matching.own_application_campaign_ids; drop the policies
-- campaign_published_snapshots_intro_owner_select, advertiser_profiles_intro_owner_party_select,
-- creator_public_profiles_intro_owner_party_select; revoke the column grants of 1 and 2; recreate
-- operational_settings_campaign_feed_definer_select as in 0314 §5.7.
-- =============================================================================

-- 1. What influx_intro_owner reads for the cards (modele §4) -----------------------------------------------

-- 1.1 the current snapshot of a campaign of the session's introductions: the title alone is served
grant select (current_snapshot_id) on campaigns.campaigns to influx_intro_owner;
grant select (id, campaign_id, payload)
   on campaigns.campaign_published_snapshots to influx_intro_owner;

drop policy if exists campaign_published_snapshots_intro_owner_select
  on campaigns.campaign_published_snapshots;
create policy campaign_published_snapshots_intro_owner_select
  on campaigns.campaign_published_snapshots
  for select to influx_intro_owner
  using (exists (select 1 from matching.introductions i
                  where i.campaign_id = campaign_published_snapshots.campaign_id
                    and (select influx.current_account_id())
                        in (i.advertiser_account_id, i.creator_account_id)));

-- 1.2 the brand's legal name, for the creators it has an introduction with
grant select (legal_name) on profiles.advertiser_profiles to influx_intro_owner;

drop policy if exists advertiser_profiles_intro_owner_party_select on profiles.advertiser_profiles;
create policy advertiser_profiles_intro_owner_party_select on profiles.advertiser_profiles
  for select to influx_intro_owner
  using (exists (select 1 from matching.introductions i
                  where i.advertiser_account_id = advertiser_profiles.account_id
                    and i.creator_account_id = (select influx.current_account_id())));

-- 1.3 the creator's alias, for the brands it has an introduction with, whatever its storefront's
-- state (the door and its checks keep their explicit status = 'published')
drop policy if exists creator_public_profiles_intro_owner_party_select
  on profiles.creator_public_profiles;
create policy creator_public_profiles_intro_owner_party_select on profiles.creator_public_profiles
  for select to influx_intro_owner
  using (exists (select 1 from matching.introductions i
                  where i.creator_account_id = creator_public_profiles.account_id
                    and i.advertiser_account_id = (select influx.current_account_id())));

-- 2. What influx_campaign_feed_definer reads for RG65 (modele §5) -----------------------------------------

grant select (max_applications, active_applications_count)
   on campaigns.campaigns to influx_campaign_feed_definer;

drop policy if exists operational_settings_campaign_feed_definer_select
  on backoffice.operational_settings;
create policy operational_settings_campaign_feed_definer_select on backoffice.operational_settings
  for select to influx_campaign_feed_definer
  using (key in ('campaign_feed_page_size', 'campaign_feed_max_pages', 'campaign_feed_closed_days',
                 'creator_campaign_reads_per_minute', 'creator_campaign_reads_per_day',
                 'application_max_active_per_campaign'));

-- 3. The functions of influx_intro_owner, created as their owner (motif 0418 §5) ----------------------------

do $$
begin
  execute format('grant %I to %I with inherit false, set true', 'influx_intro_owner', current_user);
end
$$;
grant create on schema matching to influx_intro_owner;
set role influx_intro_owner;

-- 3.1 The sole applicant (modele §5): its own application in queue, approved or open
create or replace function matching.own_application_campaign_ids()
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select distinct i.campaign_id
    from matching.introductions i
   where i.creator_account_id = influx.current_account_id()
     and i.campaign_id is not null
     and i.status in ('pending_review', 'in_review', 'approved')
     and exists (select 1 from matching.interest_submissions s
                  where s.introduction_id = i.id
                    and s.kind = 'creator_application'
                    and s.submitted_by_account_id = i.creator_account_id)
$$;

comment on function matching.own_application_campaign_ids() is
  '0419 (l4b/modele.md §5; 11 RG8, RG65): the campaigns where the session''s creator holds its own '
  'creator_application on an introduction pending_review, in_review or approved (revealed included); '
  'nothing for any other account. SECURITY DEFINER owned by influx_intro_owner, empty search_path; '
  'EXECUTE for influx_campaign_feed_definer alone (its policies and search.read_open_campaign).';

revoke all on function matching.own_application_campaign_ids()
  from public, anon, authenticated, service_role;
grant execute on function matching.own_application_campaign_ids() to influx_campaign_feed_definer;

-- 3.2 The member's cards (modele §4; 11 RG81): the projection, plus the three labels of its screens
create or replace function matching.read_own_introduction_cards(p_introduction_id uuid default null)
returns table (
  introduction_id     uuid,
  reference           text,
  origin              matching.introduction_origin,
  campaign_id         uuid,
  side                matching.party_side,
  state               text,
  reason_code         text,
  submitted_at        timestamptz,
  accepted_at         timestamptz,
  acceptance_current  boolean,
  declined_at         timestamptz,
  opened_at           timestamptz,
  own_submission      jsonb,
  creator_alias       text,
  campaign_title      text,
  brand_name          text
)
language sql
stable
security definer
set search_path = ''
as $$
  -- the session, the rows and the errors are read_own_introductions()'s (42501 introduction_forbidden)
  select r.introduction_id, r.reference, r.origin, r.campaign_id, r.side, r.state, r.reason_code,
         r.submitted_at, r.accepted_at, r.acceptance_current, r.declined_at, r.opened_at,
         r.own_submission,
         -- the brand's side: the creator's alias, NULL once its account is erased
         case when r.side = 'advertiser' and ca.status <> 'deleted' then cp.alias end,
         -- both sides: the title of the current published snapshot, NULL once the campaign is erased
         case when c.erased_at is null then s.payload ->> 'title' end,
         -- the creator's side: the brand's legal name, NULL once its account is erased
         case when r.side = 'creator' and aa.status <> 'deleted' then ap.legal_name end
    from matching.read_own_introductions(p_introduction_id) with ordinality
         as r (introduction_id, reference, origin, campaign_id, side, state, reason_code,
               submitted_at, accepted_at, acceptance_current, declined_at, opened_at,
               own_submission, n)
    join matching.introductions i on i.id = r.introduction_id
    left join identity.accounts ca
      on r.side = 'advertiser' and ca.id = i.creator_account_id
    left join profiles.creator_public_profiles cp
      on r.side = 'advertiser' and cp.account_id = i.creator_account_id
    left join identity.accounts aa
      on r.side = 'creator' and aa.id = i.advertiser_account_id
    left join profiles.advertiser_profiles ap
      on r.side = 'creator' and ap.account_id = i.advertiser_account_id
    left join campaigns.campaigns c on c.id = r.campaign_id
    left join campaigns.campaign_published_snapshots s on s.id = c.current_snapshot_id
   order by r.n
$$;

comment on function matching.read_own_introduction_cards(uuid) is
  '0419 (l4b/modele.md §4; 11 RG81; L4B-T4): the rows and the errors of '
  'matching.read_own_introductions(p_introduction_id) (42501 introduction_forbidden for no session, '
  'a role not held, an id unknown, foreign or invisible), in its order, plus creator_alias (the '
  'brand''s side: the creator''s alias, whatever its storefront''s state), campaign_title (both '
  'sides: the title of the current published snapshot, whatever the campaign''s state) and '
  'brand_name (the creator''s side: the brand''s legal name); each NULL once erased (account deleted, '
  'campaign erased) and on the other side. Nothing else of the other party. SECURITY DEFINER owned '
  'by influx_intro_owner, empty search_path; EXECUTE for influx_advertiser and influx_creator only.';

revoke all on function matching.read_own_introduction_cards(uuid)
  from public, anon, authenticated, service_role;
grant execute on function matching.read_own_introduction_cards(uuid)
  to influx_advertiser, influx_creator;

-- 3.3 The state of a pair for the brand (modele §6; 11 RG53): the brand's own acts alone
create or replace function matching.read_pair_state(p_creator_alias text)
returns table (state text, introduction_id uuid, requested_at timestamptz)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_account  uuid := influx.current_account_id();
  v_role     identity.account_role := influx.current_account_role();
  v_creator  uuid;
  v_open     uuid;
  v_at       timestamptz;
begin
  -- the brand and its role are the session's, the role held; never an account in argument
  if v_account is null or v_role is distinct from 'advertiser'
     or not exists (select 1 from identity.account_roles r
                     where r.account_id = v_account and r.role = v_role) then
    raise exception 'introduction_forbidden'
      using errcode = 'insufficient_privilege', detail = 'introduction_forbidden';
  end if;

  -- its storefront first: an unpublished brand opens nothing (modele §1)
  if not exists (select 1 from profiles.advertiser_profiles p
                  where p.account_id = v_account and p.status = 'published') then
    return query select 'brand_unpublished'::text, null::uuid, null::timestamptz;
    return;
  end if;

  -- the alias as the door matches it; an alias this read does not resolve gives available
  select p.account_id into v_creator
    from profiles.creator_public_profiles p
   where p.alias = p_creator_alias;

  if v_creator is not null then
    -- open: a revealed introduction of the pair (both parties accepted), its id
    select i.id into v_open
      from matching.introductions i
     where i.advertiser_account_id = v_account
       and i.creator_account_id = v_creator
       and i.status = 'approved'
       and i.identity_revealed_at is not null
     order by i.identity_revealed_at desc, i.id
     limit 1;
    if v_open is not null then
      return query select 'open'::text, v_open, null::timestamptz;
      return;
    end if;

    -- requested: the brand's own contact request still active, any campaign, its date
    select pg_catalog.max(s.created_at) into v_at
      from matching.introductions i
      join matching.interest_submissions s on s.introduction_id = i.id
     where i.advertiser_account_id = v_account
       and i.creator_account_id = v_creator
       and s.kind = 'brand_contact_request'
       and s.submitted_by_account_id = v_account
       and (i.status in ('pending_review', 'in_review')
            or (i.status = 'approved' and i.identity_revealed_at is null));
    if v_at is not null then
      return query select 'requested'::text, null::uuid, v_at;
      return;
    end if;
  end if;

  -- unknown, unpublished, blocked, an application of the creator, a request over: available
  return query select 'available'::text, null::uuid, null::timestamptz;
end
$$;

comment on function matching.read_pair_state(text) is
  '0419 (l4b/modele.md §6; 11 RG53): one row (state, introduction_id, requested_at) for the session''s '
  'brand and the creator p_creator_alias. 42501 introduction_forbidden without a session, for a role '
  'that is not advertiser or not held. brand_unpublished (its storefront not published) > open (an '
  'introduction of the pair approved and revealed: its id) > requested (its own brand_contact_request '
  'on an introduction pending_review, in_review or approved not revealed, any campaign: the latest '
  'date) > available (everything else: an unknown alias, a block, the creator''s application, a '
  'request over). It reads the brand''s acts alone, never a block nor the other party''s. SECURITY '
  'DEFINER owned by influx_intro_owner, empty search_path; EXECUTE for influx_advertiser only.';

revoke all on function matching.read_pair_state(text) from public, anon, authenticated, service_role;
grant execute on function matching.read_pair_state(text) to influx_advertiser;

reset role;
revoke create on schema matching from influx_intro_owner;
do $$
begin
  execute format('revoke %I from %I', 'influx_intro_owner', current_user);
end
$$;

-- 4. The paused campaign of the sole applicant, for the feed's owner (modele §5; 11 RG8) -------------------
-- Permissive, added to its published rows (0314 §5.3): search.visible_campaigns keeps status =
-- 'published', so the feed never lists a paused campaign.

drop policy if exists campaigns_campaign_feed_definer_applicant_select on campaigns.campaigns;
create policy campaigns_campaign_feed_definer_applicant_select on campaigns.campaigns
  for select to influx_campaign_feed_definer
  using (status = 'paused'
         and id in (select a.id from matching.own_application_campaign_ids() as a (id)));

drop policy if exists campaign_published_snapshots_campaign_feed_definer_applicant_select
  on campaigns.campaign_published_snapshots;
create policy campaign_published_snapshots_campaign_feed_definer_applicant_select
  on campaigns.campaign_published_snapshots
  for select to influx_campaign_feed_definer
  using (exists (select 1 from campaigns.campaigns c
                  where c.id = campaign_published_snapshots.campaign_id
                    and c.current_snapshot_id = campaign_published_snapshots.id
                    and c.status = 'paused'
                    and c.id in (select a.id
                                   from matching.own_application_campaign_ids() as a (id))));

-- 5. The predicate, the applicant's flag and the record, recreated by their owner (motif 0317 §5) --------

do $$
begin
  execute format('grant %I to %I with inherit false, set true',
                 'influx_campaign_feed_definer', current_user);
end
$$;
grant create on schema search to influx_campaign_feed_definer;
set role influx_campaign_feed_definer;

-- 5.1 l3d/modele.md §2 + 0317 + l4b/modele.md §5 (11 RG14, RG26, RG42, RG65, CA8; 09 RG100; 10 RG28)
create or replace function search.visible_campaigns(p_creator_account_id uuid)
returns table (
  campaign_id            uuid,
  advertiser_account_id  uuid,
  snapshot_id            uuid,
  first_published_at     timestamptz,
  applications_close_on  date,
  applications_closed    boolean
)
language sql
stable
security invoker
set search_path = ''
as $$
  select c.id, c.advertiser_account_id, c.current_snapshot_id, c.first_published_at,
         c.applications_close_on,
         -- RG26: past its date; RG65 (l4b/modele.md §5): at its cap, its own or P3 (EC-L4B-02-5)
         c.applications_close_on < d.today
           or coalesce(c.active_applications_count
                         >= coalesce(c.max_applications::integer, d.campaign_max), false)
    from campaigns.campaigns c
    -- RG11, RG14 point 2, CA2: the brand profile published, its account active
    join profiles.advertiser_profiles p
      on p.account_id = c.advertiser_account_id and p.status = 'published'
    join identity.accounts a
      on a.id = c.advertiser_account_id and a.status = 'active'
    cross join (select pg_catalog.timezone('UTC', pg_catalog.now())::date as today,
                       (select (s.value)::integer
                          from backoffice.operational_settings s
                         where s.key = 'campaign_feed_closed_days') as closed_days,
                       (select (s.value)::integer
                          from backoffice.operational_settings s
                         where s.key = 'application_max_active_per_campaign') as campaign_max) d
   -- RG14 point 1, RG100: published by INFLUX, its snapshot served; never paused (RG8)
   where c.status = 'published'
     and c.current_snapshot_id is not null
     -- RG14 point 4: the period not over (the UTC day)
     and c.ends_on >= d.today
     -- RG14 point 3, RG26, CA9: open, or greyed for campaign_feed_closed_days, absent beyond
     and c.applications_close_on >= d.today - d.closed_days
     -- RG42, CA8: a sector the creator refuses, silently
     and not exists (select 1 from profiles.creator_refused_sectors r
                       where r.account_id = p_creator_account_id
                         and r.sector_code = c.sector_code)
     -- 10 RG28, RG29, 0317: an active block of the pair, whoever posed it, silently
     and not exists (select 1 from matching.party_blocks b
                       where b.advertiser_account_id = c.advertiser_account_id
                         and b.creator_account_id = p_creator_account_id
                         and b.lifted_at is null)
$$;

comment on function search.visible_campaigns(uuid) is
  'l3d/modele.md §2 (0314, 0317), l4b/modele.md §5 (0419), THE predicate of the doors: the campaigns '
  'the creator p_creator_account_id may see, read on their live columns (state, dates, sector, cap): '
  'published with a current snapshot (never paused, RG8), brand profile published, brand account '
  'active (RG11, RG14, CA2), ends_on >= the UTC day, a sector the creator does not refuse (RG42, CA8), '
  'no active block of the pair (10 RG28, RG29), applications_close_on >= the UTC day or within '
  'campaign_feed_closed_days before it. applications_closed (greyed: no button, no record, RG26, '
  'CA9): past applications_close_on, or active_applications_count >= coalesce(max_applications, '
  'application_max_active_per_campaign) (RG65, EC-L4B-A-1: a released place reopens it). SECURITY '
  'INVOKER owned by influx_campaign_feed_definer, executed by its owner only.';

-- 5.2 the applicant's door (0407 §4): its flag stays the dates' alone (EC-L4B-02-1)
create or replace function search.campaign_open_to_applicant(p_campaign_id uuid)
returns table (advertiser_account_id uuid, applications_closed boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select v.advertiser_account_id,
         v.applications_close_on < pg_catalog.timezone('UTC', pg_catalog.now())::date
    from search.visible_campaigns(influx.current_account_id()) v
   where v.campaign_id = p_campaign_id
$$;

comment on function search.campaign_open_to_applicant(uuid) is
  '0407 (l4a/07.md; 0317), 0419: the campaign p_campaign_id as the session''s creator sees it in the '
  'feed (search.visible_campaigns: published, its brand active and published, no block, no refused '
  'sector): its brand and whether its applications are closed BY THEIR DATE (the cap P3 stays the '
  'door''s campaign_full, EC-L4B-02-1), or no row. SECURITY DEFINER owned by '
  'influx_campaign_feed_definer, empty search_path; EXECUTE for influx_intro_owner alone.';

-- 5.3 The record (11 RG16, RG22, RG24; 09 RG100; T14; l4b/modele.md §5, RG8, RG65)
create or replace function search.read_open_campaign(p_campaign_id uuid)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_caller   uuid;
  v_retry    integer;
  v_journal  boolean;
  v_record   jsonb;
begin
  v_caller := search.require_campaign_reader();
  if p_campaign_id is null then
    raise exception 'invalid_parameter'
      using errcode = 'invalid_parameter_value', detail = 'campaign';
  end if;

  select b.retry_after_seconds, b.journal_refusal into v_retry, v_journal
    from search.campaign_read_retry_after(v_caller) b;
  if v_retry is not null then
    if v_journal then
      insert into search.creator_campaign_reads (creator_account_id, kind, campaign_id, outcome)
      values (v_caller, 'record', p_campaign_id, 'rate_limited');
    end if;
    return pg_catalog.jsonb_build_object('outcome', 'rate_limited', 'retryAfterSeconds', v_retry);
  end if;

  -- an OPEN campaign (modele §2): a greyed one has no record (RG26, CA9, RG65)
  select pg_catalog.jsonb_build_object(
           'outcome',     'served',
           'id',          v.campaign_id,
           'publishedOn', pg_catalog.timezone('UTC', v.first_published_at)::date,
           'campaign',    s.payload,
           'brand',       b.brand)
    into v_record
    from search.visible_campaigns(v_caller) v
    join campaigns.campaign_published_snapshots s on s.id = v.snapshot_id
    cross join lateral (select search.brand_public_row(v.advertiser_account_id) as brand) b
   where v.campaign_id = p_campaign_id
     and not v.applications_closed
     and b.brand is not null;

  -- l4b/modele.md §5 (RG8, RG65): its sole applicant (application in queue, approved or open) reads
  -- it published or paused, outside the open door, read only; never across an active block of the
  -- pair, never of a brand unpublished or not active (EC-L4B-02-3)
  if v_record is null then
    select pg_catalog.jsonb_build_object(
             'outcome',            'served',
             'id',                 c.id,
             'publishedOn',        pg_catalog.timezone('UTC', c.first_published_at)::date,
             'campaign',           s.payload,
             'brand',              b.brand,
             'applicationsClosed', true,
             'paused',             c.status = 'paused')
      into v_record
      from campaigns.campaigns c
      join campaigns.campaign_published_snapshots s on s.id = c.current_snapshot_id
      join profiles.advertiser_profiles p
        on p.account_id = c.advertiser_account_id and p.status = 'published'
      join identity.accounts a
        on a.id = c.advertiser_account_id and a.status = 'active'
      cross join lateral (select search.brand_public_row(c.advertiser_account_id) as brand) b
     where c.id = p_campaign_id
       and c.status in ('published', 'paused')
       and c.id in (select x.id from matching.own_application_campaign_ids() as x (id))
       and not exists (select 1 from matching.party_blocks k
                        where k.advertiser_account_id = c.advertiser_account_id
                          and k.creator_account_id = v_caller
                          and k.lifted_at is null)
       and b.brand is not null;
  end if;

  -- RG24, RG100, T14: unknown, greyed, paused, closed, draft, to review, refused, of a brand
  -- suspended or unpublished, of a refused sector, outside its applicant: one answer, journaled
  if v_record is null then
    insert into search.creator_campaign_reads (creator_account_id, kind, campaign_id, outcome)
    values (v_caller, 'record', p_campaign_id, 'refused');
    return pg_catalog.jsonb_build_object('outcome', 'refused');
  end if;

  -- RG22: the account, the campaign, the instant; never served nor notified to the brand (RG101)
  insert into search.creator_campaign_reads (creator_account_id, kind, campaign_id, outcome)
  values (v_caller, 'record', p_campaign_id, 'served');
  return v_record;
end
$$;

comment on function search.read_open_campaign(uuid) is
  '11 RG16, RG22, RG24, 09 RG100, RG101, 18 T14 (0314, l3d/modele.md §2, §3; 0315; 0419, '
  'l4b/modele.md §5, RG8, RG65): the record of the campaign p_campaign_id for the calling creator '
  '(42501 otherwise, nothing journaled; 22023 for a NULL id). Under the bucket: {outcome: '
  'rate_limited, retryAfterSeconds}, its line written once per account in the window that refuses '
  '(L3DS-1); an open campaign of search.visible_campaigns: {outcome: served, id, publishedOn, '
  'campaign (the current snapshot whole), brand (search.brand_public_row, never null)}; outside it, '
  'to its sole applicant (matching.own_application_campaign_ids) a campaign published or paused, no '
  'active block of the pair, its brand published and active: the same plus applicationsClosed (true) '
  'and paused; any other campaign, known or not: {outcome: refused}, one body. Every other outcome '
  'writes its line of search.creator_campaign_reads (kind record, the id asked). SECURITY DEFINER '
  'owned by influx_campaign_feed_definer, empty search_path; EXECUTE for influx_creator only.';

reset role;
revoke create on schema search from influx_campaign_feed_definer;
do $$
begin
  execute format('revoke %I from %I', 'influx_campaign_feed_definer', current_user);
end
$$;

-- 6. End-state assertions -----------------------------------------------------------------------------------

do $$
declare
  c_dynamic constant text :=
    '\mexecute\M|query_to_xml|cursor_to_xml|table_to_xml|schema_to_xml|database_to_xml'
    '|ts_stat|ts_rewrite|dblink';
  v_bad text;
begin
  -- the six functions: their owner, their mode, empty search_path
  select string_agg(f, ', ') into v_bad
    from (values
      ('matching.own_application_campaign_ids()', 'influx_intro_owner', true),
      ('matching.read_own_introduction_cards(uuid)', 'influx_intro_owner', true),
      ('matching.read_pair_state(text)', 'influx_intro_owner', true),
      ('search.visible_campaigns(uuid)', 'influx_campaign_feed_definer', false),
      ('search.campaign_open_to_applicant(uuid)', 'influx_campaign_feed_definer', true),
      ('search.read_open_campaign(uuid)', 'influx_campaign_feed_definer', true))
      as v (f, owner, definer)
   where not exists (select 1 from pg_catalog.pg_proc p
                      where p.oid = f::regprocedure and p.prosecdef = definer
                        and pg_catalog.pg_get_userbyid(p.proowner) = owner
                        and p.proconfig @> array['search_path=""']
                        and p.prosrc !~* c_dynamic);
  if v_bad is not null then
    raise exception 'definer, owner, search_path or dynamic SQL wrong on: %', v_bad;
  end if;

  -- EXECUTE for their callers only (visible_campaigns: its owner alone)
  select string_agg(ro.rolname || ' ' || f, ', ') into v_bad
    from (values ('matching.own_application_campaign_ids()', array['influx_campaign_feed_definer']),
                 ('matching.read_own_introduction_cards(uuid)',
                  array['influx_advertiser', 'influx_creator']),
                 ('matching.read_pair_state(text)', array['influx_advertiser']),
                 ('search.visible_campaigns(uuid)', array[]::text[]),
                 ('search.campaign_open_to_applicant(uuid)', array['influx_intro_owner']),
                 ('search.read_open_campaign(uuid)', array['influx_creator'])) as v (f, grantees),
         pg_catalog.pg_roles ro
   where ro.rolname in ('public', 'anon', 'authenticated', 'service_role', 'influx_app',
                        'influx_advertiser', 'influx_creator', 'influx_agent', 'influx_admin',
                        'influx_worker', 'influx_intro_owner', 'influx_campaign_feed_definer')
     and ro.rolname <> all (grantees)
     and pg_catalog.pg_get_userbyid((select p.proowner from pg_catalog.pg_proc p
                                      where p.oid = f::regprocedure)) <> ro.rolname
     and pg_catalog.has_function_privilege(ro.oid, f::regprocedure, 'EXECUTE');
  if v_bad is not null then
    raise exception 'EXECUTE beyond its grantees: %', v_bad;
  end if;

  -- the feed's owner reads the cap, never a text, a band, a budget nor the reference of a campaign
  if not pg_catalog.has_column_privilege('influx_campaign_feed_definer', 'campaigns.campaigns',
                                         'active_applications_count', 'SELECT')
     or pg_catalog.has_any_column_privilege('influx_campaign_feed_definer', 'matching.introductions',
                                            'SELECT, INSERT, UPDATE') then
    raise exception 'influx_campaign_feed_definer: the cap unread, or a right on the introductions';
  end if;

  -- no member gains a direct right on what the owners read for them
  select string_agg(ro.rolname || ' ' || t, ', ') into v_bad
    from (values ('campaigns.campaign_published_snapshots'), ('profiles.advertiser_profiles'),
                 ('profiles.creator_public_profiles')) as v (t),
         pg_catalog.pg_roles ro
   where ro.rolname in ('anon', 'authenticated', 'service_role')
     and pg_catalog.has_any_column_privilege(ro.oid, t, 'SELECT, INSERT, UPDATE');
  if v_bad is not null then
    raise exception 'a Data API role holds a right on: %', v_bad;
  end if;
end
$$;
