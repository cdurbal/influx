-- =============================================================================
-- 0418_matching_brand_cap_counters_draft_purge
-- -----------------------------------------------------------------------------
-- Lot 4 / L4B, line 01 (jalons/l4b/01.md; jalons/l4b/modele.md §1, §2, §3, which PREVAILS for every
-- name; 03 P7; 11 RG52, RG62, RG70; 13 RG62; D45, D78). The brand's cap P5, the member's counters
-- and the purge of the application drafts. Signalled I-4 (03): new definers, grants by column,
-- policies, one recreated door.
--
-- 1. Two keys in the closed list of backoffice.operational_settings:
--    contact_request_max_active_per_advertiser = 10 (1 to 100) and application_draft_retention_days
--    = 30 (1 to 365).
-- 2. matching.contact_request_quotas (the brand's active contact requests, active_count >= 0),
--    taken up from the existing introductions. RLS enabled and forced, no right to any member, agent
--    nor admin (a restrictive policy for the two member roles).
-- 3. matching.count_contact_request() (trigger, definer influx_intro_owner, NO EXECUTE): a
--    brand_contact_request counts while pending_review, in_review or approved and not revealed; at
--    its birth a conditional UPDATE under the row lock, else 23514 contact_request_cap_reached, the
--    key in DETAIL; leaving the counted states gives the place back. count_application() untouched.
-- 4. What influx_intro_owner reads and writes for 5 to 7: the caller's storefront state, the new key,
--    the drafts and their formats of the session's creator.
-- 5. matching.open_member_introduction(...) RECREATED (the only function of 0401 to 0412 touched):
--    as 0407, plus a storefront not published = caller_unavailable, P5 judged after the caller and
--    before the target ({state: cap_reached, cap_key}, the existing register line once per 24 h), and
--    the trigger's 23514 contact_request_cap_reached rendered cap_reached.
-- 6. matching.read_own_counters() (definer influx_intro_owner): no argument, the session's account;
--    a creator reads P1 and P2, a brand P5; never P3 nor P4. EXECUTE for the two member roles only.
-- 7. matching.save_application_draft(...) and matching.read_application_draft(uuid) (definers
--    influx_intro_owner, EXECUTE for influx_creator only): a campaign open to the applicant, else the
--    refusal of an unknown (P0002 application_draft_not_found). The creator's direct INSERT and
--    UPDATE on the drafts and INSERT on their formats are REVOKED (SELECT and DELETE kept).
-- 8. ops.periodic_task + application_draft_purge (daily) and ops.purge_application_drafts(run,
--    attempt) (definer influx_maintenance_definer, EXECUTE for influx_worker only): inside the open
--    run of the attempt (55000 otherwise), deletes at most 1 000 drafts whose campaign is closed
--    (erased included: erased implies closed, 0303) or rejected, or inactive for
--    application_draft_retention_days (updated_at, set by the trigger). Never a paused campaign's
--    draft unless inactive; a submission is never touched. Their formats go with them (cascade).
-- 9. End-state assertions.
--
-- RIGHTS (03 I-4, signalled): influx_advertiser and influx_creator gain EXECUTE on
-- matching.read_own_counters(); influx_creator EXECUTE on save_application_draft and
-- read_application_draft and LOSES INSERT and UPDATE on matching.application_drafts and INSERT on
-- matching.application_draft_formats. influx_intro_owner: SELECT, INSERT, UPDATE by column on
-- matching.contact_request_quotas; SELECT (account_id, status) on profiles.advertiser_profiles (the
-- session's row only); the key contact_request_max_active_per_advertiser; SELECT, INSERT, UPDATE by
-- column on the drafts and SELECT, INSERT, DELETE on their formats (the session's rows only).
-- influx_maintenance_definer: USAGE on schema matching; SELECT (creator_account_id, campaign_id,
-- updated_at) and DELETE on the drafts (the DELETE bounded by the purge's conditions); the rejected
-- campaigns among its campaign rows; the key application_draft_retention_days. influx_worker:
-- EXECUTE on ops.purge_application_drafts. Nothing on billing.commission_rates; no amount (D78).
--
-- EC-L4B-01 (micro-gaps, the safest choice):
--   EC-L4B-01-1  P5 is judged before the target is read (modele §1): a brand at its cap gets
--                cap_reached even where the triplet would attach to an application or open a revealed
--                introduction; the answer never depends on the creator.
--   EC-L4B-01-2  a draft is saved and read while the campaign is in the session's feed with its
--                applications open (search.campaign_open_to_applicant); P3 is not judged there.
--   EC-L4B-01-3  the L4A-T2 draft test (introductions-caps) now writes its rows as the migration role
--                and proves the creator's direct INSERT and UPDATE refused (42501).
--   EC-L4B-01-4  the place given back is guarded by active_count > 0 (a row born with the triggers
--                off never goes below zero, CHECK kept).
--   EC-L4B-01-5  P1 has no release date (releases_at NULL): a place comes back with a decision, not
--                with time; P2 releases at the oldest submission of the window + 24 h, cap reached.
--   EC-L4B-01-6  the draft's formats are replaced as a whole at each save (deleted, then inserted).
--
-- ROLLBACK: recreate matching.open_member_introduction as in 0407; drop function
-- ops.purge_application_drafts, matching.save_application_draft, matching.read_application_draft,
-- matching.read_own_counters; drop trigger introductions_count_contact_request and function
-- matching.count_contact_request; drop table matching.contact_request_quotas; drop the policies
-- created here and revoke their grants; grant back INSERT and UPDATE on the drafts and INSERT on
-- their formats to influx_creator as in 0402 §7.2; recreate operational_settings_intro_owner_select
-- as in 0407 §9.8; delete the two keys and recreate operational_settings_key_closed as in 0402. The
-- value application_draft_purge of ops.periodic_task stays.
-- =============================================================================

-- 1. The two keys (modele §1, §3; motif 0402) ------------------------------------------------------------

alter table backoffice.operational_settings
  drop constraint if exists operational_settings_key_closed;
alter table backoffice.operational_settings
  add constraint operational_settings_key_closed check (key in (
    'claim_expiry_minutes',
    'verification_code_validity_days', 'evidence_freshness_days', 'audience_badge_validity_days',
    'badge_grace_days', 'brand_badge_validity_months', 'request_retry_hours',
    'rejection_cap_count', 'rejection_cap_window_days', 'figures_gap_alert_percent',
    'audience_drop_alert_percent', 'dispute_window_days', 'evidence_retention_days',
    'findings_retention_days', 'evidence_max_files_per_request', 'evidence_max_upload_bytes',
    'badge_reminder_days', 'dispute_reflection_hours', 'portfolio_retention_days',
    'campaign_enhanced_review_minutes', 'campaign_live_cap', 'campaign_auto_close_days',
    'campaign_feed_page_size', 'campaign_feed_max_pages', 'campaign_feed_closed_days',
    'creator_campaign_reads_per_minute', 'creator_campaign_reads_per_day',
    'application_max_active_per_creator', 'application_max_new_per_creator_24h',
    'application_max_per_creator_campaign', 'application_max_active_per_campaign',
    'proposal_max_creators_per_batch', 'proposal_max_per_agent_day',
    'contact_request_max_active_per_advertiser', 'application_draft_retention_days'));

-- EC-L3C-02-4 (0307): a whole JSON number in its range; CASE keeps the cast behind the type test
do $$
declare
  k record;
begin
  for k in select * from (values ('contact_request_max_active_per_advertiser', 100),
                                 ('application_draft_retention_days', 365)) as v (key, upper_bound)
  loop
    execute format('alter table backoffice.operational_settings drop constraint if exists %I',
                   'operational_settings_' || k.key);
    execute format('alter table backoffice.operational_settings add constraint %I check (key <> %L '
                   'or case when jsonb_typeof(value) = ''number'' then (value)::numeric = '
                   'trunc((value)::numeric) and (value)::numeric between 1 and %s else false end)',
                   'operational_settings_' || k.key, k.key, k.upper_bound);
  end loop;
end
$$;

insert into backoffice.operational_settings (key, value)
values ('contact_request_max_active_per_advertiser', '10'::jsonb),
       ('application_draft_retention_days', '30'::jsonb)
on conflict (key) do nothing;

-- 2. The brand's counter (modele §1) ---------------------------------------------------------------------

create table if not exists matching.contact_request_quotas (
  advertiser_account_id  uuid         not null primary key references identity.accounts (id),
  active_count           integer      not null default 0,
  updated_at             timestamptz  not null default now(),
  constraint contact_request_quotas_active_nonnegative check (active_count >= 0)
);

comment on table matching.contact_request_quotas is
  'P5 (0418, l4b/modele.md §1): the active contact requests of a brand (brand_contact_request in '
  'pending_review, in_review or approved, not revealed), held by matching.count_contact_request() '
  'under the row lock. Read by its holder through matching.read_own_counters(); no right to any '
  'member, agent nor admin. No amount (D78).';

alter table matching.contact_request_quotas enable row level security;
alter table matching.contact_request_quotas force row level security;
revoke all on matching.contact_request_quotas
  from public, anon, authenticated, service_role, influx_app, influx_advertiser, influx_creator,
       influx_agent, influx_admin, influx_intro_owner;

drop policy if exists contact_request_quotas_no_member_access on matching.contact_request_quotas;
create policy contact_request_quotas_no_member_access on matching.contact_request_quotas
  as restrictive for all to influx_advertiser, influx_creator
  using (false) with check (false);

grant select (advertiser_account_id, active_count),
      insert (advertiser_account_id),
      update (active_count, updated_at)
   on matching.contact_request_quotas to influx_intro_owner;
drop policy if exists contact_request_quotas_intro_owner_select on matching.contact_request_quotas;
create policy contact_request_quotas_intro_owner_select on matching.contact_request_quotas
  for select to influx_intro_owner
  using (true);
drop policy if exists contact_request_quotas_intro_owner_insert on matching.contact_request_quotas;
create policy contact_request_quotas_intro_owner_insert on matching.contact_request_quotas
  for insert to influx_intro_owner
  with check (true);
drop policy if exists contact_request_quotas_intro_owner_update on matching.contact_request_quotas;
create policy contact_request_quotas_intro_owner_update on matching.contact_request_quotas
  for update to influx_intro_owner
  using (true) with check (true);

-- 2.1 Taken up from the existing introductions (the counter is born exact)
insert into matching.contact_request_quotas as q (advertiser_account_id, active_count)
select i.advertiser_account_id, (pg_catalog.count(*))::integer
  from matching.introductions i
 where i.origin = 'brand_contact_request'
   and i.status in ('pending_review', 'in_review', 'approved')
   and i.identity_revealed_at is null
 group by i.advertiser_account_id
on conflict (advertiser_account_id) do update set active_count = excluded.active_count;

-- 3. The counter (modele §1; motif 0402 §8) --------------------------------------------------------------

create or replace function matching.count_contact_request()
returns trigger
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_counted  boolean := false;
  v_counts   boolean;
  v_max      integer;
begin
  -- modele §1: a contact request counts while it waits, is examined or approved, not revealed
  v_counts := new.origin = 'brand_contact_request'
              and new.status in ('pending_review', 'in_review', 'approved')
              and new.identity_revealed_at is null;
  if tg_op = 'UPDATE' then
    v_counted := old.origin = 'brand_contact_request'
                 and old.status in ('pending_review', 'in_review', 'approved')
                 and old.identity_revealed_at is null;
  end if;
  if v_counts = v_counted then
    return null;
  end if;

  -- a place given back (refused, withdrawn, expired, revealed); never below zero (EC-L4B-01-4)
  if v_counted then
    update matching.contact_request_quotas q
       set active_count = q.active_count - 1,
           updated_at = pg_catalog.now()
     where q.advertiser_account_id = old.advertiser_account_id
       and q.active_count > 0;
    return null;
  end if;

  select (s.value #>> '{}')::integer into v_max
    from backoffice.operational_settings s
   where s.key = 'contact_request_max_active_per_advertiser';
  if v_max is null then
    raise exception 'contact_request_cap_settings'
      using errcode = 'object_not_in_prerequisite_state', detail = 'contact_request_cap_settings';
  end if;

  -- P5: the brand's row, under its lock; a conditional UPDATE, never a count(*) beforehand
  insert into matching.contact_request_quotas (advertiser_account_id)
  values (new.advertiser_account_id)
  on conflict (advertiser_account_id) do nothing;

  update matching.contact_request_quotas q
     set active_count = q.active_count + 1,
         updated_at = pg_catalog.now()
   where q.advertiser_account_id = new.advertiser_account_id
     and q.active_count < v_max;
  if not found then
    raise exception 'contact_request_cap_reached'
      using errcode = 'check_violation', detail = 'contact_request_max_active_per_advertiser';
  end if;

  return null;
end
$$;

comment on function matching.count_contact_request() is
  '0418 (l4b/modele.md §1): AFTER INSERT OR UPDATE OF status, identity_revealed_at on '
  'matching.introductions. A brand_contact_request counts while pending_review, in_review or '
  'approved and not revealed; an application and a proposal never. At its birth, a conditional '
  'UPDATE under the row lock of matching.contact_request_quotas (contact_request_max_active_per_'
  'advertiser), else 23514 contact_request_cap_reached, the key in DETAIL; a missing key 55000 '
  'contact_request_cap_settings. Leaving the counted states gives the place back (never below '
  'zero). Reads NEW and OLD only. SECURITY DEFINER owned by influx_intro_owner, empty search_path, '
  'NO EXECUTE for anyone.';

revoke all on function matching.count_contact_request()
  from public, anon, authenticated, service_role;

drop trigger if exists introductions_count_contact_request on matching.introductions;
create trigger introductions_count_contact_request
  after insert or update of status, identity_revealed_at on matching.introductions
  for each row execute function matching.count_contact_request();

-- 3.1 The counter to its owner (03 P7 rule 5, window of 0004 §9)
do $$
begin
  execute format('grant %I to %I with inherit false, set true', 'influx_intro_owner', current_user);
end
$$;
grant create on schema matching to influx_intro_owner;
alter function matching.count_contact_request() owner to influx_intro_owner;
revoke create on schema matching from influx_intro_owner;
do $$
begin
  execute format('revoke %I from %I', 'influx_intro_owner', current_user);
end
$$;

-- 4. What influx_intro_owner reads and writes for 5 to 7 (03 P7 rule 5) ----------------------------------

-- 4.1 the caller's storefront, its own row only (modele §1: not published = caller_unavailable)
grant select (account_id, status) on profiles.advertiser_profiles to influx_intro_owner;
drop policy if exists advertiser_profiles_intro_owner_select on profiles.advertiser_profiles;
create policy advertiser_profiles_intro_owner_select on profiles.advertiser_profiles
  for select to influx_intro_owner
  using (account_id = (select influx.current_account_id()));

-- 4.2 the seven keys of the door
drop policy if exists operational_settings_intro_owner_select on backoffice.operational_settings;
create policy operational_settings_intro_owner_select on backoffice.operational_settings
  for select to influx_intro_owner
  using (key in ('application_max_active_per_creator', 'application_max_new_per_creator_24h',
                 'application_max_per_creator_campaign', 'application_max_active_per_campaign',
                 'proposal_max_creators_per_batch', 'proposal_max_per_agent_day',
                 'contact_request_max_active_per_advertiser'));

-- 4.3 the drafts of the session's creator (modele §3), written through the two functions of 7
grant select (creator_account_id, campaign_id, pitch, concept, accepts_gift, available_on_period,
              created_at, updated_at),
      insert (creator_account_id, campaign_id, pitch, concept, accepts_gift, available_on_period),
      update (pitch, concept, accepts_gift, available_on_period)
   on matching.application_drafts to influx_intro_owner;
drop policy if exists application_drafts_intro_owner_own on matching.application_drafts;
create policy application_drafts_intro_owner_own on matching.application_drafts
  for all to influx_intro_owner
  using (creator_account_id = (select influx.current_account_id()))
  with check (creator_account_id = (select influx.current_account_id()));

grant select (creator_account_id, campaign_id, network_code, format_code),
      insert (creator_account_id, campaign_id, network_code, format_code),
      delete
   on matching.application_draft_formats to influx_intro_owner;
drop policy if exists application_draft_formats_intro_owner_own on matching.application_draft_formats;
create policy application_draft_formats_intro_owner_own on matching.application_draft_formats
  for all to influx_intro_owner
  using (creator_account_id = (select influx.current_account_id()))
  with check (creator_account_id = (select influx.current_account_id()));

-- 4.4 the creator keeps SELECT and DELETE of its own rows; its writes go through 7 (modele §3)
revoke insert, update on matching.application_drafts from influx_creator;
revoke insert on matching.application_draft_formats from influx_creator;

-- 5. to 7. The functions of influx_intro_owner, created as their owner (motif 0412 §2) -----------------

do $$
begin
  execute format('grant %I to %I with inherit false, set true', 'influx_intro_owner', current_user);
end
$$;
grant create on schema matching to influx_intro_owner;
set role influx_intro_owner;

-- 5. The member's door, P5 and the storefront added (modele §1) -------------------------------------------

create or replace function matching.open_member_introduction(
  p_account              uuid,
  p_role                 identity.account_role,
  p_origin               matching.introduction_origin,
  p_terms_version_id     uuid,
  p_campaign_id          uuid,
  p_creator_alias        text,
  p_pitch                text,
  p_concept              text,
  p_accepts_gift         boolean,
  p_available_on_period  boolean,
  p_formats              jsonb)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  c_zero            constant uuid := '00000000-0000-0000-0000-000000000000';
  v_pitch           text := pg_catalog.btrim(p_pitch);
  v_concept         text := nullif(pg_catalog.btrim(p_concept), '');
  v_formats         jsonb := coalesce(p_formats, '[]'::jsonb);
  v_kind            matching.submission_kind;
  v_side            text;
  v_advertiser      uuid;
  v_creator         uuid;
  v_closed          boolean;
  v_refusal         text;
  v_cap             text;
  v_caller_active   boolean;
  v_target_active   boolean;
  v_language        char(2);
  v_advertiser_cc   char(2);
  v_creator_cc      char(2);
  v_terms_id        uuid;
  v_terms_locale    char(2);
  v_attempt         integer;
  v_attempt_max     integer;
  v_creator_max     integer;
  v_new_max         integer;
  v_campaign_max    integer;
  v_active          integer;
  v_recent          integer;
  v_minutes         integer;
  v_due             timestamptz;
  v_year            integer;
  v_number          bigint;
  v_reference       text;
  v_intro           record;
  v_intro_id        uuid;
  v_mode            text;
  v_submission      uuid;
  v_constraint      text;
  v_message         text;
  v_detail          text;
  v_journal         boolean;
  v_brand_max       integer;
  v_brand_active    integer;
begin
  -- arguments: the caller's own entry, explicit (22023, constant text)
  if p_account is null or p_role not in ('advertiser', 'creator')
     or p_origin not in ('brand_contact_request', 'creator_application')
     or p_terms_version_id is null
     or v_pitch is null or pg_catalog.char_length(v_pitch) not between 120 and 2000
     or (v_concept is not null and pg_catalog.char_length(v_concept) > 1000)
     or pg_catalog.jsonb_typeof(v_formats) is distinct from 'array'
     or pg_catalog.jsonb_array_length(v_formats) > 20 then
    raise exception 'introduction_arguments'
      using errcode = 'invalid_parameter_value', detail = 'introduction_arguments';
  end if;
  if p_origin = 'creator_application'
     and (p_campaign_id is null or p_creator_alias is not null
          or p_available_on_period is distinct from true or p_accepts_gift is null
          or pg_catalog.jsonb_array_length(v_formats) < 1) then
    raise exception 'introduction_arguments'
      using errcode = 'invalid_parameter_value', detail = 'introduction_arguments';
  end if;
  if p_origin = 'brand_contact_request'
     and (p_creator_alias is null or v_concept is not null or p_accepts_gift is not null
          or p_available_on_period is not null) then
    raise exception 'introduction_arguments'
      using errcode = 'invalid_parameter_value', detail = 'introduction_arguments';
  end if;
  -- 11 RG47: each format once, live, of its network (a format without network fits any)
  if exists (select 1 from pg_catalog.jsonb_array_elements(v_formats) e
              where pg_catalog.jsonb_typeof(e) is distinct from 'object'
                 or pg_catalog.jsonb_typeof(e -> 'network_code') is distinct from 'string'
                 or pg_catalog.jsonb_typeof(e -> 'format_code') is distinct from 'string'
                 or not exists (select 1
                                  from reference.formats f
                                  join reference.networks n on n.code = e ->> 'network_code'
                                 where f.code = e ->> 'format_code'
                                   and f.retired_at is null and n.retired_at is null
                                   and (f.network_code is null
                                        or f.network_code = e ->> 'network_code')))
     or (select pg_catalog.count(distinct (e ->> 'network_code') || '/' || (e ->> 'format_code'))
           from pg_catalog.jsonb_array_elements(v_formats) e)
        <> pg_catalog.jsonb_array_length(v_formats) then
    raise exception 'introduction_arguments'
      using errcode = 'invalid_parameter_value', detail = 'introduction_arguments';
  end if;
  v_kind := p_origin::text::matching.submission_kind;
  v_side := p_role::text;

  -- the target: a published storefront for a brand; a campaign of the feed for a creator
  if p_origin = 'brand_contact_request' then
    v_advertiser := p_account;
    select p.account_id into v_creator
      from profiles.creator_public_profiles p
     where p.alias = p_creator_alias and p.status = 'published';
    if p_campaign_id is not null
       and not exists (select 1 from campaigns.campaigns c
                        where c.id = p_campaign_id and c.advertiser_account_id = p_account
                          and c.status = 'published' and c.erased_at is null) then
      v_refusal := 'campaign_unavailable';
    end if;
  else
    v_creator := p_account;
    select o.advertiser_account_id, o.applications_closed into v_advertiser, v_closed
      from search.campaign_open_to_applicant(p_campaign_id) o;
    if v_advertiser is null then
      v_refusal := 'campaign_unavailable';
    elsif v_closed then
      v_refusal := 'campaign_closed';
    end if;
  end if;

  -- modele §5: both parties under lock, their state judged there
  select pg_catalog.bool_or(l.account_id = p_account and l.is_active),
         pg_catalog.bool_or(l.account_id <> p_account and l.is_active),
         pg_catalog.max(l.preferred_language) filter (where l.account_id = p_account),
         pg_catalog.max(l.country_code) filter (where l.account_id = v_advertiser),
         pg_catalog.max(l.country_code) filter (where l.account_id = v_creator)
    into v_caller_active, v_target_active, v_language, v_advertiser_cc, v_creator_cc
    from identity.lock_introduction_parties(
           pg_catalog.array_remove(array[v_advertiser, v_creator], null)) l;

  -- the caller's own CGU version, judged before anything of the other party (modele §5)
  select t.id, t.locale into v_terms_id, v_terms_locale
    from identity.terms_in_force('terms_of_service', coalesce(v_language::text, 'en')) t;
  if v_terms_id is null or v_terms_id is distinct from p_terms_version_id then
    raise exception 'stale_terms'
      using errcode = 'object_not_in_prerequisite_state', detail = 'stale_terms';
  end if;

  -- P5 (l4b/modele.md §1): the brand's own cap, read before the refusals
  if p_origin = 'brand_contact_request' then
    select (s.value #>> '{}')::integer into v_brand_max
      from backoffice.operational_settings s
     where s.key = 'contact_request_max_active_per_advertiser';
    if v_brand_max is null then
      raise exception 'contact_request_cap_settings'
        using errcode = 'object_not_in_prerequisite_state', detail = 'contact_request_cap_settings';
    end if;
    select q.active_count into v_brand_active
      from matching.contact_request_quotas q
     where q.advertiser_account_id = p_account;
  end if;

  -- every refusal judged before the triplet is read (avis S 5); a brand's storefront not published
  -- is the caller unavailable, then P5 after the caller and before the target (l4b/modele.md §1:
  -- cap_reached never tells of the creator, EC-L4B-01-1)
  if not coalesce(v_caller_active, false)
     or (p_role = 'advertiser'
         and not exists (select 1 from profiles.advertiser_profiles p
                          where p.account_id = p_account and p.status = 'published')) then
    v_refusal := 'caller_unavailable';
  elsif v_refusal is null and p_origin = 'brand_contact_request'
        and coalesce(v_brand_active, 0) >= v_brand_max then
    v_cap := 'contact_request_max_active_per_advertiser';
  elsif v_refusal is null and (v_creator is null or not coalesce(v_target_active, false)) then
    v_refusal := 'target_unavailable';
  elsif v_refusal is null
        and exists (select 1 from matching.party_blocks b
                     where b.advertiser_account_id = v_advertiser
                       and b.creator_account_id = v_creator and b.lifted_at is null) then
    v_refusal := 'party_block';
  end if;

  if v_refusal is null and p_origin = 'creator_application' then
    -- 11 RG66, RG67: the attempt, as check_submission_write (0402) will judge it
    select (s.value #>> '{}')::integer into v_attempt_max
      from backoffice.operational_settings s
     where s.key = 'application_max_per_creator_campaign';
    select max((s.value #>> '{}')::integer) filter (where s.key = 'application_max_active_per_creator'),
           max((s.value #>> '{}')::integer) filter (where s.key = 'application_max_new_per_creator_24h'),
           max((s.value #>> '{}')::integer) filter (where s.key = 'application_max_active_per_campaign')
      into v_creator_max, v_new_max, v_campaign_max
      from backoffice.operational_settings s
     where s.key in ('application_max_active_per_creator', 'application_max_new_per_creator_24h',
                     'application_max_active_per_campaign');
    if v_attempt_max is null or v_creator_max is null or v_new_max is null
       or v_campaign_max is null then
      raise exception 'application_cap_settings'
        using errcode = 'object_not_in_prerequisite_state', detail = 'application_cap_settings';
    end if;
    select (pg_catalog.count(*))::integer + 1 into v_attempt
      from matching.interest_submissions s
     where s.submitted_by_account_id = p_account and s.campaign_id = p_campaign_id
       and s.kind = 'creator_application';
    if v_attempt > v_attempt_max then
      v_cap := 'application_max_per_creator_campaign';
    elsif v_attempt = 2
          and not exists (select 1
                            from matching.interest_submissions s
                            join matching.introductions i on i.id = s.introduction_id
                            join matching.rejection_reasons r on r.code = i.rejection_reason_code
                           where s.submitted_by_account_id = p_account
                             and s.campaign_id = p_campaign_id
                             and s.kind = 'creator_application' and s.attempt_no = 1
                             and i.status = 'rejected' and r.is_correctable) then
      v_refusal := 'application_attempt';
    else
      -- 11 RG62, RG70: P1 and P2 are the caller's own; P3 tells of others, merged (EC-L4A-07-4)
      select q.active_applications_count,
             (select (pg_catalog.count(*))::integer from pg_catalog.unnest(q.recent_submitted_at) t
               where t > pg_catalog.now() - interval '24 hours')
        into v_active, v_recent
        from matching.application_quotas q
       where q.creator_account_id = p_account;
      if coalesce(v_active, 0) >= v_creator_max then
        v_cap := 'application_max_active_per_creator';
      elsif coalesce(v_recent, 0) >= v_new_max then
        v_cap := 'application_max_new_per_creator_24h';
      elsif exists (select 1 from campaigns.campaigns c
                     where c.id = p_campaign_id
                       and c.active_applications_count
                           >= coalesce(c.max_applications::integer, v_campaign_max)) then
        v_refusal := 'campaign_full';
      end if;
    end if;
  end if;

  if v_refusal is null and v_cap is null then
    -- the deadline of the queue, frozen at the birth (modele §5)
    select p.target_decision_minutes into v_minutes
      from backoffice.sla_policies p
     where p.queue_code = 'introductions' and p.is_active;
    if v_minutes is null then
      raise exception 'introductions_policy'
        using errcode = 'object_not_in_prerequisite_state', detail = 'introductions_policy';
    end if;
    v_due := backoffice.business_deadline('introductions', pg_catalog.now(), v_minutes);

    -- the triplet (modele §4): attach, or create; a concurrent birth makes the loser read again
    for v_round in 1 .. 3 loop
      select i.id, i.status, i.identity_revealed_at into v_intro
        from matching.introductions i
       where i.advertiser_account_id = v_advertiser and i.creator_account_id = v_creator
         and coalesce(i.campaign_id, c_zero) = coalesce(p_campaign_id, c_zero)
         and i.status in ('pending_review', 'in_review', 'approved')
         for update;
      if found then
        v_intro_id := v_intro.id;
        if v_intro.identity_revealed_at is not null then
          -- revealed: nothing written, the open state the caller already sees
          return pg_catalog.jsonb_build_object('state', 'open', 'introduction_id', v_intro_id);
        elsif exists (select 1 from matching.interest_submissions s
                       where s.introduction_id = v_intro_id and s.kind = v_kind) then
          -- the same party twice: the merged refusal, nothing written on the introduction
          v_refusal := 'duplicate';
        elsif v_intro.status = 'approved' then
          v_mode := 'invited';
        else
          v_mode := 'queued';
        end if;
        exit;
      end if;

      begin
        v_year := extract(year from pg_catalog.timezone('UTC', pg_catalog.now()))::integer;
        insert into matching.reference_counters as rc (year, last_value)
        values (v_year, 1)
        on conflict (year) do update set last_value = rc.last_value + 1
        returning rc.last_value into v_number;
        v_reference := 'MER-' || v_year::text || '-' || pg_catalog.lpad(v_number::text, 6, '0');
        v_intro_id := pg_catalog.gen_random_uuid();
        insert into matching.introductions
          (id, reference, origin, advertiser_account_id, creator_account_id, campaign_id,
           advertiser_country_at_intro, creator_country_at_intro,
           advertiser_terms_version_id, advertiser_accepted_at,
           creator_terms_version_id, creator_accepted_at, status, sla_due_at)
        values
          (v_intro_id, v_reference, p_origin, v_advertiser, v_creator, p_campaign_id,
           v_advertiser_cc, v_creator_cc,
           case when v_side = 'advertiser' then v_terms_id end,
           case when v_side = 'advertiser' then pg_catalog.now() end,
           case when v_side = 'creator' then v_terms_id end,
           case when v_side = 'creator' then pg_catalog.now() end,
           'pending_review', v_due);
        v_mode := 'created';
      exception
        when unique_violation then
          get stacked diagnostics v_constraint = constraint_name;
          if v_constraint is distinct from 'introductions_active_pair_idx' then
            raise;
          end if;
          v_intro_id := null;
        when check_violation then
          -- a place taken meanwhile: matching.count_application or, since 0418,
          -- matching.count_contact_request refused the birth
          get stacked diagnostics v_message = message_text, v_detail = pg_exception_detail;
          if v_message is null
             or v_message not in ('application_cap_reached', 'contact_request_cap_reached') then
            raise;
          end if;
          v_intro_id := null;
          if v_detail = 'application_max_active_per_campaign' then
            v_refusal := 'campaign_full';
          else
            v_cap := v_detail;
          end if;
      end;
      exit when v_mode is not null or v_refusal is not null or v_cap is not null;
    end loop;
    if v_mode is null and v_refusal is null and v_cap is null then
      raise exception 'introduction_contention'
        using errcode = 'serialization_failure', detail = 'introduction_contention';
    end if;
  end if;

  if v_mode is not null then
    -- in the queue, the submission counts as the acceptance of its author (modele §4)
    if v_mode = 'queued' then
      if v_side = 'advertiser' then
        update matching.introductions i
           set advertiser_accepted_at = pg_catalog.now(), advertiser_terms_version_id = v_terms_id
         where i.id = v_intro_id;
      else
        update matching.introductions i
           set creator_accepted_at = pg_catalog.now(), creator_terms_version_id = v_terms_id
         where i.id = v_intro_id;
      end if;
    end if;

    v_submission := pg_catalog.gen_random_uuid();
    insert into matching.interest_submissions
      (id, introduction_id, submitted_by_account_id, submitted_by_role, kind, campaign_id,
       attempt_no, pitch, concept, accepts_gift, available_on_period, terms_version_id)
    values
      (v_submission, v_intro_id, p_account, p_role, v_kind,
       case when v_kind = 'creator_application' then p_campaign_id end,
       case when v_kind = 'creator_application' then v_attempt::smallint end,
       v_pitch, v_concept, p_accepts_gift, p_available_on_period, v_terms_id);
    insert into matching.interest_submission_formats (submission_id, network_code, format_code)
    select v_submission, e ->> 'network_code', e ->> 'format_code'
      from pg_catalog.jsonb_array_elements(v_formats) e;

    if v_mode in ('created', 'queued') then
      insert into identity.terms_acceptances
        (account_id, terms_version_id, channel, nature, locale, introduction_id)
      values (p_account, v_terms_id, 'introduction_screen', 'acceptance', v_terms_locale, v_intro_id);
    end if;

    -- last: the chain lock is the last lock of the transaction (04 §7.2); identifiers and codes
    if v_mode = 'created' then
      perform audit.append('introduction.created', 'introduction', v_intro_id,
                           pg_catalog.jsonb_build_object('origin', p_origin));
    elsif v_mode = 'queued' then
      perform audit.append('introduction.party_accepted', 'introduction', v_intro_id,
                           pg_catalog.jsonb_build_object('side', v_side));
    end if;
    -- creation and attachment in the queue answer alike (avis S 5)
    return pg_catalog.jsonb_build_object(
      'state', case when v_mode = 'invited' then 'invited' else 'submitted' end,
      'introduction_id', v_intro_id);
  end if;

  -- a refusal or a cap: one register line per account and code per 24 h (avis S 7)
  insert into matching.open_refusals as r (account_id, refusal_code, last_journaled_at)
  values (p_account, coalesce(v_cap, v_refusal), pg_catalog.now())
  on conflict (account_id, refusal_code) do update
     set last_journaled_at = excluded.last_journaled_at
   where r.last_journaled_at <= pg_catalog.now() - interval '24 hours'
  returning true into v_journal;
  if coalesce(v_journal, false) then
    if v_cap is not null then
      perform audit.append('introduction.cap_reached', 'account', p_account,
                           pg_catalog.jsonb_build_object('cap_key', v_cap));
    else
      perform audit.append('introduction.open_refused', 'account', p_account,
                           pg_catalog.jsonb_build_object('reason_code', v_refusal,
                                                         'origin', p_origin));
    end if;
  end if;
  if v_cap is not null then
    return pg_catalog.jsonb_build_object('state', 'cap_reached', 'cap_key', v_cap);
  end if;
  return pg_catalog.jsonb_build_object('state', 'unavailable');
end
$$;

comment on function matching.open_member_introduction(uuid, identity.account_role,
    matching.introduction_origin, uuid, uuid, text, text, text, boolean, boolean, jsonb) is
  '0407, 0418 (l4a/modele.md §4, §5, §9, §12 points 5 and 7; l4b/modele.md §1; 11 RG47, RG62 to '
  'RG67): the body of the door '
  'for a member (brand_contact_request by alias, creator_application by campaign of the feed). 22023 '
  'introduction_arguments; parties locked (identity.lock_introduction_parties); 55000 stale_terms '
  'when p_terms_version_id is not the version in force of the caller''s language (else en); every '
  'refusal judged before the triplet: {state: unavailable} merged (since 0418, a brand whose '
  'storefront is not published is the caller unavailable), {state: cap_reached, cap_key} for P1, P2, '
  'the attempts and, since 0418, P5 contact_request_max_active_per_advertiser (judged after the '
  'caller, before the target; 55000 contact_request_cap_settings without its key), one register '
  'line per account and code per 24 h; then the triplet: '
  'created or attached in the queue {state: submitted} (the acceptance of its author, its CGU '
  'version, introduction.created or introduction.party_accepted), approved {state: invited} '
  '(attached, no acceptance), revealed {state: open} (nothing written). SECURITY DEFINER owned by '
  'influx_intro_owner, empty search_path, NO EXECUTE for anyone.';

revoke all on function matching.open_member_introduction(uuid, identity.account_role,
    matching.introduction_origin, uuid, uuid, text, text, text, boolean, boolean, jsonb)
  from public, anon, authenticated, service_role;

-- 6. The member's counters (modele §2) -------------------------------------------------------------------

create or replace function matching.read_own_counters()
returns table (cap_key text, used integer, cap integer, releases_at timestamptz)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_account  uuid := influx.current_account_id();
  v_role     identity.account_role := influx.current_account_role();
  v_max      integer;
  v_new_max  integer;
  v_active   integer;
  v_recent   timestamptz[];
begin
  -- the account and the role are the session's, the role held; never an identifier in argument
  if v_account is null or v_role is null or v_role not in ('advertiser', 'creator')
     or not exists (select 1 from identity.account_roles r
                     where r.account_id = v_account and r.role = v_role) then
    raise exception 'introduction_forbidden'
      using errcode = 'insufficient_privilege', detail = 'introduction_forbidden';
  end if;

  if v_role = 'advertiser' then
    select (s.value #>> '{}')::integer into v_max
      from backoffice.operational_settings s
     where s.key = 'contact_request_max_active_per_advertiser';
    if v_max is null then
      raise exception 'contact_request_cap_settings'
        using errcode = 'object_not_in_prerequisite_state', detail = 'contact_request_cap_settings';
    end if;
    select q.active_count into v_active
      from matching.contact_request_quotas q
     where q.advertiser_account_id = v_account;
    return query select 'contact_request_max_active_per_advertiser'::text, coalesce(v_active, 0),
                        v_max, null::timestamptz;
    return;
  end if;

  -- a creator: P1 and P2, its own; never P3 (the campaign's) nor P4 (the attempts)
  select max((s.value #>> '{}')::integer) filter (where s.key = 'application_max_active_per_creator'),
         max((s.value #>> '{}')::integer) filter (where s.key = 'application_max_new_per_creator_24h')
    into v_max, v_new_max
    from backoffice.operational_settings s
   where s.key in ('application_max_active_per_creator', 'application_max_new_per_creator_24h');
  if v_max is null or v_new_max is null then
    raise exception 'application_cap_settings'
      using errcode = 'object_not_in_prerequisite_state', detail = 'application_cap_settings';
  end if;
  select q.active_applications_count,
         array(select t from pg_catalog.unnest(q.recent_submitted_at) t
                where t > pg_catalog.now() - interval '24 hours' order by t)
    into v_active, v_recent
    from matching.application_quotas q
   where q.creator_account_id = v_account;
  v_recent := coalesce(v_recent, '{}'::timestamptz[]);
  return query
    select 'application_max_active_per_creator'::text, coalesce(v_active, 0), v_max,
           null::timestamptz
    union all
    select 'application_max_new_per_creator_24h'::text,
           coalesce(pg_catalog.cardinality(v_recent), 0), v_new_max,
           case when coalesce(pg_catalog.cardinality(v_recent), 0) >= v_new_max
                then v_recent[1] + interval '24 hours' end;
end
$$;

comment on function matching.read_own_counters() is
  '0418 (l4b/modele.md §2; L4B-T2): the caps of the session''s member, no argument. 42501 '
  'introduction_forbidden without an account, for a role that is not a member''s or not held. Rows '
  '(cap_key, used, cap, releases_at): a creator P1 application_max_active_per_creator (releases_at '
  'NULL) and P2 application_max_new_per_creator_24h (the oldest submission of the window + 24 h, cap '
  'reached; else NULL); a brand P5 contact_request_max_active_per_advertiser. Never P3 nor P4. '
  'SECURITY DEFINER owned by influx_intro_owner, empty search_path; EXECUTE for influx_advertiser '
  'and influx_creator only.';

revoke all on function matching.read_own_counters() from public, anon, authenticated, service_role;
grant execute on function matching.read_own_counters() to influx_advertiser, influx_creator;

-- 7. The creator's draft (modele §3, 11 RG52) ---------------------------------------------------------------

create or replace function matching.save_application_draft(
  p_campaign_id          uuid,
  p_pitch                text,
  p_concept              text,
  p_accepts_gift         boolean,
  p_available_on_period  boolean,
  p_formats              jsonb)
returns timestamptz
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_account  uuid := influx.current_account_id();
  v_role     identity.account_role := influx.current_account_role();
  v_pitch    text := nullif(pg_catalog.btrim(p_pitch), '');
  v_concept  text := nullif(pg_catalog.btrim(p_concept), '');
  v_formats  jsonb := coalesce(p_formats, '[]'::jsonb);
  v_open     boolean;
  v_saved    timestamptz;
begin
  if v_account is null or v_role is distinct from 'creator'
     or not exists (select 1 from identity.account_roles r
                     where r.account_id = v_account and r.role = 'creator') then
    raise exception 'application_draft_forbidden'
      using errcode = 'insufficient_privilege', detail = 'application_draft_forbidden';
  end if;
  -- no lower bound: an incomplete draft is its purpose (0402); the upper bounds of the submission
  if p_campaign_id is null
     or (v_pitch is not null and pg_catalog.char_length(v_pitch) > 2000)
     or (v_concept is not null and pg_catalog.char_length(v_concept) > 1000)
     or pg_catalog.jsonb_typeof(v_formats) is distinct from 'array'
     or pg_catalog.jsonb_array_length(v_formats) > 20 then
    raise exception 'application_draft_arguments'
      using errcode = 'invalid_parameter_value', detail = 'application_draft_arguments';
  end if;
  -- 11 RG47: each format once, live, of its network (as the door judges it)
  if exists (select 1 from pg_catalog.jsonb_array_elements(v_formats) e
              where pg_catalog.jsonb_typeof(e) is distinct from 'object'
                 or pg_catalog.jsonb_typeof(e -> 'network_code') is distinct from 'string'
                 or pg_catalog.jsonb_typeof(e -> 'format_code') is distinct from 'string'
                 or not exists (select 1
                                  from reference.formats f
                                  join reference.networks n on n.code = e ->> 'network_code'
                                 where f.code = e ->> 'format_code'
                                   and f.retired_at is null and n.retired_at is null
                                   and (f.network_code is null
                                        or f.network_code = e ->> 'network_code')))
     or (select pg_catalog.count(distinct (e ->> 'network_code') || '/' || (e ->> 'format_code'))
           from pg_catalog.jsonb_array_elements(v_formats) e)
        <> pg_catalog.jsonb_array_length(v_formats) then
    raise exception 'application_draft_arguments'
      using errcode = 'invalid_parameter_value', detail = 'application_draft_arguments';
  end if;

  -- a campaign of the session's feed, applications open; else the refusal of an unknown
  -- (EC-L4B-01-2)
  select not o.applications_closed into v_open
    from search.campaign_open_to_applicant(p_campaign_id) o;
  if not coalesce(v_open, false) then
    raise exception 'application_draft_not_found'
      using errcode = 'no_data_found', detail = 'application_draft_not_found';
  end if;

  insert into matching.application_drafts as d
    (creator_account_id, campaign_id, pitch, concept, accepts_gift, available_on_period)
  values (v_account, p_campaign_id, v_pitch, v_concept, p_accepts_gift, p_available_on_period)
  on conflict (creator_account_id, campaign_id) do update
     set pitch = excluded.pitch, concept = excluded.concept,
         accepts_gift = excluded.accepts_gift, available_on_period = excluded.available_on_period
  returning d.updated_at into v_saved;

  -- the formats replaced as a whole (EC-L4B-01-6)
  delete from matching.application_draft_formats f
   where f.creator_account_id = v_account and f.campaign_id = p_campaign_id;
  insert into matching.application_draft_formats
    (creator_account_id, campaign_id, network_code, format_code)
  select v_account, p_campaign_id, e ->> 'network_code', e ->> 'format_code'
    from pg_catalog.jsonb_array_elements(v_formats) e;

  return v_saved;
end
$$;

comment on function matching.save_application_draft(uuid, text, text, boolean, boolean, jsonb) is
  '0418 (l4b/modele.md §3; 11 RG52): the session''s creator saves its draft of p_campaign_id. 42501 '
  'application_draft_forbidden outside a creator session with its role held; 22023 '
  'application_draft_arguments (pitch over 2 000 or concept over 1 000 trimmed characters, formats '
  'not an array of at most 20 distinct live formats of their network); P0002 '
  'application_draft_not_found when the campaign is not in the session''s feed with its applications '
  'open (the refusal of an unknown). Upserts the draft (updated_at by its trigger), replaces its '
  'formats, returns updated_at. No amount (D78). SECURITY DEFINER owned by influx_intro_owner, empty '
  'search_path; EXECUTE for influx_creator only.';

revoke all on function matching.save_application_draft(uuid, text, text, boolean, boolean, jsonb)
  from public, anon, authenticated, service_role;
grant execute on function matching.save_application_draft(uuid, text, text, boolean, boolean, jsonb)
  to influx_creator;

create or replace function matching.read_application_draft(p_campaign_id uuid)
returns table (pitch text, concept text, accepts_gift boolean, available_on_period boolean,
               formats jsonb, updated_at timestamptz)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_account  uuid := influx.current_account_id();
  v_role     identity.account_role := influx.current_account_role();
  v_open     boolean;
begin
  if v_account is null or v_role is distinct from 'creator'
     or not exists (select 1 from identity.account_roles r
                     where r.account_id = v_account and r.role = 'creator') then
    raise exception 'application_draft_forbidden'
      using errcode = 'insufficient_privilege', detail = 'application_draft_forbidden';
  end if;
  select not o.applications_closed into v_open
    from search.campaign_open_to_applicant(p_campaign_id) o;
  if not coalesce(v_open, false) then
    raise exception 'application_draft_not_found'
      using errcode = 'no_data_found', detail = 'application_draft_not_found';
  end if;
  return query
    select d.pitch, d.concept, d.accepts_gift, d.available_on_period,
           coalesce((select pg_catalog.jsonb_agg(
                              pg_catalog.jsonb_build_object('network_code', f.network_code,
                                                            'format_code', f.format_code)
                              order by f.network_code, f.format_code)
                       from matching.application_draft_formats f
                      where f.creator_account_id = d.creator_account_id
                        and f.campaign_id = d.campaign_id), '[]'::jsonb),
           d.updated_at
      from matching.application_drafts d
     where d.creator_account_id = v_account and d.campaign_id = p_campaign_id;
end
$$;

comment on function matching.read_application_draft(uuid) is
  '0418 (l4b/modele.md §3; 11 RG52): the session''s creator reads its draft of p_campaign_id: one '
  'row (pitch, concept, accepts_gift, available_on_period, formats [{network_code, format_code}], '
  'updated_at), none without a draft. 42501 application_draft_forbidden and P0002 '
  'application_draft_not_found as save_application_draft. SECURITY DEFINER owned by '
  'influx_intro_owner, empty search_path; EXECUTE for influx_creator only.';

revoke all on function matching.read_application_draft(uuid)
  from public, anon, authenticated, service_role;
grant execute on function matching.read_application_draft(uuid) to influx_creator;

reset role;
revoke create on schema matching from influx_intro_owner;
do $$
begin
  execute format('revoke %I from %I', 'influx_intro_owner', current_user);
end
$$;

-- 8. The purge of the drafts (modele §3; motif 0309 §7) ----------------------------------------------------

alter type ops.periodic_task add value if not exists 'application_draft_purge';

comment on type ops.periodic_task is
  'E-4 tasks of maintenance.run_periodic (0117): brevo_reconciliation (daily), auth_orphan_purge '
  '(hourly), brevo_inbound_purge (daily), data_export_purge (hourly, 0136 and 0137), ops_retention '
  '(daily, 0147), storage_purge (hourly, 0205, 0223: the objects of Storage of the purging rows), '
  'verification_expiry (hourly, 0223: the draft requests whose code expired), badge_lifecycle '
  '(daily, 0230: the reminder, the expiry of the badges and the retention of their findings), '
  'campaign_closure (daily, 0309: the campaigns closed at the end of their period + '
  'campaign_auto_close_days, 09 RG9), supply_counters (daily, 0331: the counters of critical mass, '
  '10 RG2, D38), application_draft_purge (daily, 0418: the application drafts of a closed or '
  'rejected campaign, or inactive for application_draft_retention_days). A new task is a migration.';

-- 8.1 Its rights: the three columns that judge a draft, its deletion bounded by the purge's conditions;
-- the rejected campaigns (the closed ones it reads already, 0309); the retention key. Never a pitch.
grant usage on schema matching to influx_maintenance_definer;
grant select (creator_account_id, campaign_id, updated_at), delete
   on matching.application_drafts to influx_maintenance_definer;
drop policy if exists application_drafts_maintenance_definer_select on matching.application_drafts;
create policy application_drafts_maintenance_definer_select on matching.application_drafts
  for select to influx_maintenance_definer
  using (true);
drop policy if exists application_drafts_maintenance_definer_delete on matching.application_drafts;
create policy application_drafts_maintenance_definer_delete on matching.application_drafts
  for delete to influx_maintenance_definer
  using (updated_at < pg_catalog.now()
                      - pg_catalog.make_interval(days => (
                          select (s.value #>> '{}')::integer
                            from backoffice.operational_settings s
                           where s.key = 'application_draft_retention_days'))
         or exists (select 1 from campaigns.campaigns c
                     where c.id = campaign_id and c.status in ('closed', 'rejected')));

drop policy if exists campaigns_maintenance_definer_select_draft_purge on campaigns.campaigns;
create policy campaigns_maintenance_definer_select_draft_purge on campaigns.campaigns
  for select to influx_maintenance_definer
  using (status = 'rejected');

drop policy if exists operational_settings_maintenance_definer_select_draft_purge
  on backoffice.operational_settings;
create policy operational_settings_maintenance_definer_select_draft_purge
  on backoffice.operational_settings
  for select to influx_maintenance_definer
  using (key = 'application_draft_retention_days');

do $$
begin
  execute format('grant %I to %I with inherit false, set true',
                 'influx_maintenance_definer', current_user);
end
$$;
grant create on schema ops to influx_maintenance_definer;
set role influx_maintenance_definer;

create or replace function ops.purge_application_drafts(
  p_run_id   uuid,
  p_attempt  smallint
)
returns integer
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_days   integer;
  v_count  integer := 0;
begin
  if not exists (select 1 from ops.periodic_runs r
                  where r.id = p_run_id and r.attempt = p_attempt and r.finished_at is null
                    and r.task_code::text = 'application_draft_purge') then
    raise exception 'no open application_draft_purge run for this attempt'
      using errcode = 'object_not_in_prerequisite_state';
  end if;
  select (s.value #>> '{}')::integer into v_days
    from backoffice.operational_settings s where s.key = 'application_draft_retention_days';
  if v_days is null then
    raise exception 'draft parameters missing' using errcode = 'object_not_in_prerequisite_state';
  end if;

  -- modele §3: a closed (erased included) or rejected campaign, or inactive; never paused alone;
  -- the oldest first, 1 000 at most (1 000: call again); the conditions judged again on the row
  -- deleted, so a draft saved meanwhile stays
  with doomed as (
    select d.creator_account_id, d.campaign_id
      from matching.application_drafts d
      left join campaigns.campaigns c on c.id = d.campaign_id
     where d.updated_at < pg_catalog.now() - pg_catalog.make_interval(days => v_days)
        or c.status in ('closed', 'rejected')
     order by d.updated_at, d.creator_account_id, d.campaign_id
     limit 1000
  )
  delete from matching.application_drafts d
   using doomed x
   where d.creator_account_id = x.creator_account_id and d.campaign_id = x.campaign_id
     and (d.updated_at < pg_catalog.now() - pg_catalog.make_interval(days => v_days)
          or exists (select 1 from campaigns.campaigns c
                      where c.id = d.campaign_id and c.status in ('closed', 'rejected')));
  get diagnostics v_count = row_count;
  return v_count;
end
$$;

comment on function ops.purge_application_drafts(uuid, smallint) is
  'l4b/modele.md §3 (0418): inside the open application_draft_purge run of the attempt (55000 '
  'otherwise), deletes at most 1 000 application drafts (oldest first) whose campaign is closed '
  '(erased included) or rejected, or whose updated_at is older than application_draft_retention_days; '
  'their formats with them (cascade). A paused campaign''s draft stays unless inactive; a submission '
  'is never touched. Returns the count (1 000: call again); no register line of its own, the '
  'elevated line of the run carries it. SECURITY DEFINER owned by influx_maintenance_definer; '
  'EXECUTE for influx_worker only.';

revoke all on function ops.purge_application_drafts(uuid, smallint)
  from public, anon, authenticated, service_role;
grant execute on function ops.purge_application_drafts(uuid, smallint) to influx_worker;

reset role;
revoke create on schema ops from influx_maintenance_definer;
do $$
begin
  execute format('revoke %I from %I', 'influx_maintenance_definer', current_user);
end
$$;

-- 9. End-state assertions -----------------------------------------------------------------------------------

do $$
declare
  v_bad text;
begin
  -- the five functions, their owners, empty search_path
  select string_agg(f, ', ') into v_bad
    from (values
      ('matching.count_contact_request()', 'influx_intro_owner'),
      ('matching.open_member_introduction(uuid,identity.account_role,matching.introduction_origin,'
       || 'uuid,uuid,text,text,text,boolean,boolean,jsonb)', 'influx_intro_owner'),
      ('matching.read_own_counters()', 'influx_intro_owner'),
      ('matching.save_application_draft(uuid,text,text,boolean,boolean,jsonb)', 'influx_intro_owner'),
      ('matching.read_application_draft(uuid)', 'influx_intro_owner'),
      ('ops.purge_application_drafts(uuid,smallint)', 'influx_maintenance_definer')) as v (f, owner)
   where not exists (select 1 from pg_catalog.pg_proc p
                      where p.oid = f::regprocedure and p.prosecdef
                        and pg_catalog.pg_get_userbyid(p.proowner) = owner
                        and p.proconfig @> array['search_path=""']);
  if v_bad is not null then
    raise exception 'definer, owner or search_path wrong on: %', v_bad;
  end if;

  -- RLS forced on the counter; no right to a member, an agent, an admin nor a Data API role
  if not (select relrowsecurity and relforcerowsecurity from pg_catalog.pg_class
           where oid = 'matching.contact_request_quotas'::regclass) then
    raise exception 'RLS not forced on matching.contact_request_quotas';
  end if;
  select string_agg(ro.rolname, ', ') into v_bad
    from pg_catalog.pg_roles ro
   where ro.rolname in ('influx_advertiser', 'influx_creator', 'influx_agent', 'influx_admin',
                        'influx_app', 'anon', 'authenticated', 'service_role')
     and (pg_catalog.has_table_privilege(ro.oid, 'matching.contact_request_quotas',
                                         'SELECT, INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER')
          or pg_catalog.has_any_column_privilege(ro.oid, 'matching.contact_request_quotas',
                                                 'SELECT, INSERT, UPDATE, REFERENCES'));
  if v_bad is not null then
    raise exception 'a role holds a right on matching.contact_request_quotas: %', v_bad;
  end if;

  -- modele §3: the creator's direct writes are gone, its read and deletion kept
  if pg_catalog.has_any_column_privilege('influx_creator', 'matching.application_drafts',
                                         'INSERT, UPDATE')
     or pg_catalog.has_any_column_privilege('influx_creator', 'matching.application_draft_formats',
                                            'INSERT, UPDATE')
     or not pg_catalog.has_table_privilege('influx_creator', 'matching.application_drafts', 'DELETE')
     or not pg_catalog.has_column_privilege('influx_creator', 'matching.application_drafts',
                                            'pitch', 'SELECT') then
    raise exception 'the creator''s rights on its drafts are not SELECT and DELETE (modele §3)';
  end if;

  -- EXECUTE: the counters to the two member roles, the drafts to the creator, the purge to the worker
  select string_agg(ro.rolname || ' ' || f, ', ') into v_bad
    from (values ('matching.read_own_counters()', array['influx_advertiser', 'influx_creator']),
                 ('matching.save_application_draft(uuid,text,text,boolean,boolean,jsonb)',
                  array['influx_creator']),
                 ('matching.read_application_draft(uuid)', array['influx_creator']),
                 ('ops.purge_application_drafts(uuid,smallint)', array['influx_worker']),
                 ('matching.count_contact_request()', array[]::text[])) as v (f, grantees),
         pg_catalog.pg_roles ro
   where ro.rolname in ('public', 'anon', 'authenticated', 'service_role', 'influx_app',
                        'influx_advertiser', 'influx_creator', 'influx_agent', 'influx_admin',
                        'influx_worker')
     and ro.rolname <> all (grantees)
     and pg_catalog.has_function_privilege(ro.oid, f::regprocedure, 'EXECUTE');
  if v_bad is not null then
    raise exception 'EXECUTE beyond its grantees: %', v_bad;
  end if;
end
$$;
