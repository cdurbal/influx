-- =============================================================================
-- 0407_matching_open_introduction
-- -----------------------------------------------------------------------------
-- Lot 4 / L4A, line 07 (jalons/l4a/07.md; jalons/l4a/modele.md §4, §5, §9, §12, which PREVAILS for
-- every name; 03 P7; 13 RG35, RG52 to RG64, RG97; 11 RG47, RG62 to RG67; D45, D46).
-- The door that opens an introduction, for a brand (contact request), a creator (application) and an
-- agent or an admin (INFLUXX proposal, by batch), and the withdrawal before the reveal. Signalled I-4
-- (03): new definers, grants by column, policies, one read of identity.accounts under lock delegated
-- to influx_identity_definer, one read of the creator's feed delegated to its owner.
--
-- 1. audit code introduction.open_refused (subject: the account; excluded_third_party: the real
--    reason of a merged refusal never reaches the export, avis S 7).
-- 2. matching.proposal_quotas (the proposals of an agent on a UTC calendar day, RG53) and
--    matching.open_refusals (the last journaled refusal per account and code: one register line per
--    window of P2, avis S 7). RLS enabled and forced, no right to any member, agent nor admin.
-- 3. identity.lock_introduction_parties(uuid[]) (definer, influx_identity_definer, EXECUTE for
--    influx_intro_owner alone): FOR SHARE on the accounts of the parties, ordered by id; state,
--    country, owner agent and language. No UPDATE on identity.accounts for influx_intro_owner (avis S 2).
-- 4. search.campaign_open_to_applicant(uuid) (definer, influx_campaign_feed_definer, EXECUTE for
--    influx_intro_owner alone): the campaign as the session's creator sees it in the feed
--    (search.visible_campaigns, 0317): its brand and whether applications are closed, or no row.
-- 5. matching.open_member_introduction(...) (definer, influx_intro_owner, NO EXECUTE): arguments;
--    target; parties locked; the CGU version in force (55000 stale_terms); every refusal judged before
--    the triplet is read (avis S 5); then create, or attach as modele §4 says.
-- 6. matching.open_proposal_batch(...) (definer, influx_intro_owner, NO EXECUTE): RG52 to RG60.
-- 7. matching.open_introduction(...) (definer, influx_intro_owner): the door. The account and the role
--    are the session's; the origin must be the role's; a proposal needs agent or admin in aal2.
--    EXECUTE for influx_advertiser, influx_creator, influx_agent, influx_admin.
-- 8. matching.withdraw_introduction(uuid) (definer, influx_intro_owner): the initiator of a member
--    introduction, or the owner agent (or an admin) of a proposal, before the reveal. Anything else,
--    P0002 introduction_not_found, one constant answer. Same EXECUTE.
-- 9. The rights of influx_intro_owner, by column, and their policies; USAGE on schema matching for
--    influx_advertiser (to reach the door; still no right on a table of matching).
-- 10. End-state assertions.
--
-- THE ANSWERS (avis S 5 and 7; 07.md « Arrêt si »): a member gets {state: submitted, introduction_id}
-- when it creates AND when its submission attaches to an introduction in the queue (it counts as its
-- acceptance, sla_due_at unchanged); {state: invited, introduction_id} on an approved introduction not
-- revealed (attached without acceptance: the invitation it already holds); {state: open,
-- introduction_id} on a revealed one (nothing written); {state: unavailable} for EVERY merged refusal
-- (caller or target suspended, block, unknown or unpublished target, campaign closed, unavailable or
-- full, duplicate of its own act, second application not allowed); {state: cap_reached, cap_key} for a
-- cap that is the caller's own (P1, P2, application_max_per_creator_campaign). A refusal and a cap are
-- RESULTS of a committed transaction, so the register line survives: at most one per account and code
-- per 24 h (matching.open_refusals), introduction.open_refused {reason_code, origin} or
-- introduction.cap_reached {cap_key}. Exceptions keep a constant text (D60): 42501
-- introduction_forbidden, 22023 introduction_arguments, 55000 stale_terms and settings.
--
-- RIGHTS (03 I-4, signalled): influx_advertiser gains USAGE on schema matching and EXECUTE on the two
-- doors; influx_creator, influx_agent and influx_admin EXECUTE on the two doors. influx_intro_owner:
-- USAGE on influx, reference, profiles, search, audit; EXECUTE on the four session helpers,
-- backoffice.business_deadline, audit.append, identity.terms_in_force and the two delegated reads;
-- by column, the birth of an introduction (never identity_revealed_at, claim, decision, decline), its
-- status and acceptances, the reference counter, the submission and its formats, the acceptance at the
-- screen, the reads its triggers need; the two new tables. Nothing on billing.commission_rates.
--
-- Not here: the acceptance after approval and the reveal (0408); the queue, its claim and its
-- decisions (0409, 0410); the erasure and the export of the two new tables (0411); the projection that
-- renders an attached party, a withdrawal or a refusal to a member (0408).
--
-- EC-L4A-07 (micro-gaps, the safest choice):
--   EC-L4A-07-1  a member never receives the reference (13 RG97 lets the agent and the reveal show it).
--   EC-L4A-07-2  an approved introduction not revealed answers {state: invited}: the invitation the
--                caller already holds, nothing about who started it.
--   EC-L4A-07-3  an application attached to another introduction takes no place of P1 to P3:
--                matching.count_application (0402) is unchanged and counts the door's own creations.
--   EC-L4A-07-4  a full campaign (P3) is merged into {state: unavailable}: it tells of other creators,
--                not of the caller (modele §12 point 5).
--   EC-L4A-07-5  introduction.batch_created carries identifiers and codes, never the reason text,
--                which lives in origin_reason of each introduction (reached by proposal_batch_id).
--   EC-L4A-07-6  the daily cap of an agent counts the proposals created on the UTC calendar day ("il
--                se réinitialise demain", 17b); a withdrawal gives nothing back.
--   EC-L4A-07-7  only the origin's initiator withdraws a member introduction; a proposal, its owner
--                agent or an admin, never on a party it holds (RG35); no reason column (the transition
--                requires none, RG63's reason waits for the backoffice of L4C).
--   EC-L4A-07-8  the campaign of a contact request is optional, else the brand's own, published.
--   EC-L4A-07-9  the alias of a contact request must belong to a published storefront.
--   EC-L4A-07-10 the second application is pre-judged as check_submission_write (0402) judges it.
--   EC-L4A-07-11 a member refusal is journaled at most once per account and code over 24 h; a cap of an
--                agent (batch, day) is journaled at each reach and answered plainly (internal account).
--   EC-L4A-07-12 RG64 refuses a proposal on a triplet where any introduction was declined by a party.
--   EC-L4A-07-13 formats are optional for a contact request, one to twenty for an application (RG47).
--   EC-L4A-07-14 RG35's « account you hold » is identity.accounts.owner_agent_id.
--   EC-L4A-07-15 T2.6 lets influx_intro_owner INSERT origin and reference of an introduction (its
--                birth); matching.assert_reveal_is_write_once (0401) freezes them after.
--
-- ROLLBACK (before any introduction is opened by the door): drop functions
-- matching.withdraw_introduction(uuid), matching.open_introduction(...),
-- matching.open_proposal_batch(...), matching.open_member_introduction(...),
-- search.campaign_open_to_applicant(uuid), identity.lock_introduction_parties(uuid[]); drop tables
-- matching.open_refusals, matching.proposal_quotas; delete the code introduction.open_refused; revoke
-- the grants and drop the policies of §9; recreate operational_settings_intro_owner_select with its
-- four keys of 0402; revoke usage on schema matching from influx_advertiser.
-- =============================================================================

-- 1. The register code of a merged refusal (avis S 7) ------------------------------------------------

insert into audit.event_types (code, domain, subject_type, severity, export_class)
values ('introduction.open_refused', 'matching', 'account', 'sensitive', 'excluded_third_party')
on conflict (code) do nothing;

-- 2. The two tables ---------------------------------------------------------------------------------

-- RG53: the proposals of an agent on one UTC calendar day, held by a conditional UPDATE under the row
-- lock (modele §9), never a count(*)
create table if not exists matching.proposal_quotas (
  agent_account_id  uuid primary key references identity.accounts (id),
  counted_on        date not null,
  proposals_count   integer not null default 0 check (proposals_count >= 0),
  updated_at        timestamptz not null default now()
);

comment on table matching.proposal_quotas is
  '0407 (13 RG53; modele §9): the proposals an agent created on the UTC day counted_on, against '
  'proposal_max_per_agent_day. Written by matching.open_proposal_batch() alone.';

-- avis S 7: the last register line of a refusal, per account and code; one per window of P2
create table if not exists matching.open_refusals (
  account_id         uuid not null references identity.accounts (id),
  refusal_code       text not null check (refusal_code ~ '^[a-z][a-z0-9_]{1,62}$'),
  last_journaled_at  timestamptz not null,
  primary key (account_id, refusal_code)
);

comment on table matching.open_refusals is
  '0407 (modele §12 point 7): when the refusal or the cap refusal_code of an account was last written '
  'to the register; another one within 24 h is answered the same and not journaled. Identifiers and '
  'codes only. Written by matching.open_member_introduction() alone.';

alter table matching.proposal_quotas enable row level security;
alter table matching.proposal_quotas force row level security;
alter table matching.open_refusals enable row level security;
alter table matching.open_refusals force row level security;

revoke all on table matching.proposal_quotas, matching.open_refusals
  from public, anon, authenticated, service_role, influx_app, influx_advertiser, influx_creator,
       influx_agent, influx_admin, influx_intro_owner;

drop policy if exists proposal_quotas_no_member_access on matching.proposal_quotas;
create policy proposal_quotas_no_member_access on matching.proposal_quotas
  as restrictive for all to influx_advertiser, influx_creator using (false) with check (false);
drop policy if exists open_refusals_no_member_access on matching.open_refusals;
create policy open_refusals_no_member_access on matching.open_refusals
  as restrictive for all to influx_advertiser, influx_creator using (false) with check (false);

-- 3. The lock of the parties, as influx_identity_definer (avis S 2 and 8) ----------------------------

create or replace function identity.lock_introduction_parties(p_account_ids uuid[])
returns table (account_id uuid, is_active boolean, country_code char(2), owner_agent_id uuid,
               preferred_language char(2))
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  if p_account_ids is null or pg_catalog.cardinality(p_account_ids) not between 1 and 101 then
    raise exception 'lock_arguments'
      using errcode = 'invalid_parameter_value', detail = 'lock_arguments';
  end if;
  -- modele §5: the state is judged under the lock, the accounts taken in one order (no deadlock)
  return query
    select a.id, a.status = 'active', a.country_code, a.owner_agent_id, a.preferred_language
      from identity.accounts a
     where a.id = any (p_account_ids)
     order by a.id
       for share;
end
$$;

comment on function identity.lock_introduction_parties(uuid[]) is
  '0407 (l4a/modele.md §5, §12 point 8): FOR SHARE on the accounts of p_account_ids (1 to 101), in '
  'the order of their id; for each, whether it is active, its country, its owner agent and its '
  'language. An unknown id gives no row. 22023 lock_arguments otherwise. SECURITY DEFINER owned by '
  'influx_identity_definer, empty search_path; EXECUTE for influx_intro_owner alone.';

revoke all on function identity.lock_introduction_parties(uuid[])
  from public, anon, authenticated, service_role;
grant execute on function identity.lock_introduction_parties(uuid[]) to influx_intro_owner;

do $$
begin
  execute format('grant %I to %I with inherit false, set true',
                 'influx_identity_definer', current_user);
end
$$;
grant create on schema identity to influx_identity_definer;
alter function identity.lock_introduction_parties(uuid[]) owner to influx_identity_definer;
revoke create on schema identity from influx_identity_definer;
-- influx_intro_owner reads the CGU version in force of a language, as influx_auth does
set role influx_identity_definer;
grant execute on function identity.terms_in_force(identity.document_kind, text)
  to influx_intro_owner;
reset role;
do $$
begin
  execute format('revoke %I from %I', 'influx_identity_definer', current_user);
end
$$;

-- 4. The campaign as the applicant sees it, as influx_campaign_feed_definer -------------------------

create or replace function search.campaign_open_to_applicant(p_campaign_id uuid)
returns table (advertiser_account_id uuid, applications_closed boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select v.advertiser_account_id, v.applications_closed
    from search.visible_campaigns(influx.current_account_id()) v
   where v.campaign_id = p_campaign_id
$$;

comment on function search.campaign_open_to_applicant(uuid) is
  '0407 (l4a/07.md; 0317): the campaign p_campaign_id as the session''s creator sees it in the feed '
  '(search.visible_campaigns: published, its brand active and published, no block, no refused '
  'sector): its brand and whether its applications are closed, or no row. SECURITY DEFINER owned by '
  'influx_campaign_feed_definer, empty search_path; EXECUTE for influx_intro_owner alone.';

revoke all on function search.campaign_open_to_applicant(uuid)
  from public, anon, authenticated, service_role;
grant execute on function search.campaign_open_to_applicant(uuid) to influx_intro_owner;

do $$
begin
  execute format('grant %I to %I with inherit false, set true',
                 'influx_campaign_feed_definer', current_user);
end
$$;
grant create on schema search to influx_campaign_feed_definer;
alter function search.campaign_open_to_applicant(uuid) owner to influx_campaign_feed_definer;
revoke create on schema search from influx_campaign_feed_definer;
do $$
begin
  execute format('revoke %I from %I', 'influx_campaign_feed_definer', current_user);
end
$$;

-- 5. A member opens an introduction (modele §4, §5, §9, §12 points 5 and 7) --------------------------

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

  -- every refusal judged before the triplet is read (avis S 5)
  if not coalesce(v_caller_active, false) then
    v_refusal := 'caller_unavailable';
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
          -- a place taken meanwhile: matching.count_application refused the birth
          get stacked diagnostics v_message = message_text, v_detail = pg_exception_detail;
          if v_message is distinct from 'application_cap_reached' then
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
  '0407 (l4a/modele.md §4, §5, §9, §12 points 5 and 7; 11 RG47, RG62 to RG67): the body of the door '
  'for a member (brand_contact_request by alias, creator_application by campaign of the feed). 22023 '
  'introduction_arguments; parties locked (identity.lock_introduction_parties); 55000 stale_terms '
  'when p_terms_version_id is not the version in force of the caller''s language (else en); every '
  'refusal judged before the triplet: {state: unavailable} merged, {state: cap_reached, cap_key} for '
  'P1, P2 and the attempts, one register line per account and code per 24 h; then the triplet: '
  'created or attached in the queue {state: submitted} (the acceptance of its author, its CGU '
  'version, introduction.created or introduction.party_accepted), approved {state: invited} '
  '(attached, no acceptance), revealed {state: open} (nothing written). SECURITY DEFINER owned by '
  'influx_intro_owner, empty search_path, NO EXECUTE for anyone.';

revoke all on function matching.open_member_introduction(uuid, identity.account_role,
    matching.introduction_origin, uuid, uuid, text, text, text, boolean, boolean, jsonb)
  from public, anon, authenticated, service_role;

-- 6. INFLUXX proposes, by batch (13 RG52 to RG60, RG35) -------------------------------------------

create or replace function matching.open_proposal_batch(
  p_account               uuid,
  p_campaign_id           uuid,
  p_creator_account_ids   uuid[],
  p_origin_reason         text)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  c_active      constant matching.introduction_status[] :=
                  array['pending_review', 'in_review', 'approved']::matching.introduction_status[];
  v_reason      text := pg_catalog.btrim(p_origin_reason);
  v_today       date := (pg_catalog.timezone('UTC', pg_catalog.now()))::date;
  v_batch       uuid := pg_catalog.gen_random_uuid();
  v_batch_max   integer;
  v_day_max     integer;
  v_advertiser  uuid;
  v_parties     jsonb := '{}'::jsonb;
  v_party       record;
  v_brand       jsonb;
  v_info        jsonb;
  v_creator     uuid;
  v_code        text;
  v_year        integer;
  v_number      bigint;
  v_reference   text;
  v_id          uuid;
  v_constraint  text;
  v_day_reached boolean := false;
  v_created     jsonb := '[]'::jsonb;
  v_failures    jsonb := '[]'::jsonb;
  v_line        jsonb;
begin
  -- the agent's entry, explicit (22023): a campaign, distinct creators, a reason of 10 to 1 000
  if p_account is null or p_campaign_id is null or p_creator_account_ids is null
     or pg_catalog.cardinality(p_creator_account_ids) = 0
     or pg_catalog.array_position(p_creator_account_ids, null) is not null
     or (select pg_catalog.count(distinct x) from pg_catalog.unnest(p_creator_account_ids) x)
        <> pg_catalog.cardinality(p_creator_account_ids)
     or v_reason is null or pg_catalog.char_length(v_reason) not between 10 and 1000 then
    raise exception 'introduction_arguments'
      using errcode = 'invalid_parameter_value', detail = 'introduction_arguments';
  end if;

  select max((s.value #>> '{}')::integer) filter (where s.key = 'proposal_max_creators_per_batch'),
         max((s.value #>> '{}')::integer) filter (where s.key = 'proposal_max_per_agent_day')
    into v_batch_max, v_day_max
    from backoffice.operational_settings s
   where s.key in ('proposal_max_creators_per_batch', 'proposal_max_per_agent_day');
  if v_batch_max is null or v_day_max is null then
    raise exception 'proposal_cap_settings'
      using errcode = 'object_not_in_prerequisite_state', detail = 'proposal_cap_settings';
  end if;
  -- RG53: a batch above the cap creates nothing; the reach is journaled
  if pg_catalog.cardinality(p_creator_account_ids) > v_batch_max then
    perform audit.append('introduction.cap_reached', 'account', p_account,
                         pg_catalog.jsonb_build_object('cap_key', 'proposal_max_creators_per_batch'));
    return pg_catalog.jsonb_build_object('state', 'cap_reached',
                                         'cap_key', 'proposal_max_creators_per_batch');
  end if;

  -- RG52: a published campaign
  select c.advertiser_account_id into v_advertiser
    from campaigns.campaigns c
   where c.id = p_campaign_id and c.status = 'published' and c.erased_at is null;
  if v_advertiser is null then
    raise exception 'campaign_unavailable'
      using errcode = 'object_not_in_prerequisite_state', detail = 'campaign_unavailable';
  end if;

  -- modele §5: the brand and the creators under lock
  for v_party in
    select l.account_id, l.is_active, l.country_code, l.owner_agent_id
      from identity.lock_introduction_parties(
             pg_catalog.array_append(p_creator_account_ids, v_advertiser)) l
  loop
    v_parties := v_parties || pg_catalog.jsonb_build_object(
      v_party.account_id::text,
      pg_catalog.jsonb_build_object('active', v_party.is_active, 'country', v_party.country_code,
                                    'owner', v_party.owner_agent_id));
  end loop;
  v_brand := v_parties -> v_advertiser::text;
  if v_brand is null or not (v_brand ->> 'active')::boolean then
    raise exception 'advertiser_unavailable'
      using errcode = 'object_not_in_prerequisite_state', detail = 'advertiser_unavailable';
  end if;
  -- 13 RG35: never on an entry where a party is an account the agent holds
  if v_brand ->> 'owner' = p_account::text then
    raise exception 'conflict_of_interest'
      using errcode = 'insufficient_privilege', detail = 'conflict_of_interest';
  end if;

  insert into matching.proposal_quotas (agent_account_id, counted_on, proposals_count)
  values (p_account, v_today, 0)
  on conflict (agent_account_id) do nothing;

  foreach v_creator in array p_creator_account_ids loop
    v_info := v_parties -> v_creator::text;
    -- RG60: the failure of one creator, never the reason of a block nor who placed it
    v_code := case
      when v_info is null or not (v_info ->> 'active')::boolean
           or not exists (select 1 from identity.account_roles r
                           where r.account_id = v_creator and r.role = 'creator')
        then 'account_unavailable'
      when v_info ->> 'owner' = p_account::text
        then 'conflict_of_interest'
      when exists (select 1 from matching.party_blocks b
                    where b.advertiser_account_id = v_advertiser
                      and b.creator_account_id = v_creator and b.lifted_at is null)
        then 'party_block'
      when not exists (select 1 from profiles.creator_public_profiles p
                        where p.account_id = v_creator and p.status = 'published')
        then 'profile_not_published'
      when exists (select 1 from matching.introductions i
                    where i.advertiser_account_id = v_advertiser
                      and i.creator_account_id = v_creator
                      and i.campaign_id = p_campaign_id and i.status = any (c_active))
        then 'active_introduction'
      -- RG64: a party said no on this campaign
      when exists (select 1 from matching.introductions i
                    where i.advertiser_account_id = v_advertiser
                      and i.creator_account_id = v_creator
                      and i.campaign_id = p_campaign_id
                      and i.rejection_reason_code = 'declined_by_party')
        then 'declined_on_campaign'
    end;

    if v_code is null then
      begin
        -- RG53: the agent's day, a conditional UPDATE under the row lock (modele §9)
        update matching.proposal_quotas q
           set proposals_count = case when q.counted_on = v_today then q.proposals_count + 1
                                      else 1 end,
               counted_on = v_today,
               updated_at = pg_catalog.now()
         where q.agent_account_id = p_account
           and (q.counted_on <> v_today or q.proposals_count < v_day_max);
        if not found then
          v_code := 'proposal_max_per_agent_day';
          v_day_reached := true;
        else
          v_year := extract(year from pg_catalog.timezone('UTC', pg_catalog.now()))::integer;
          insert into matching.reference_counters as rc (year, last_value)
          values (v_year, 1)
          on conflict (year) do update set last_value = rc.last_value + 1
          returning rc.last_value into v_number;
          v_reference := 'MER-' || v_year::text || '-' || pg_catalog.lpad(v_number::text, 6, '0');
          v_id := pg_catalog.gen_random_uuid();
          -- RG57, RG58: approved at once, its author for owner, never revealed
          insert into matching.introductions
            (id, reference, origin, origin_reason, proposal_batch_id, advertiser_account_id,
             creator_account_id, campaign_id, owner_agent_id, advertiser_country_at_intro,
             creator_country_at_intro, status)
          values
            (v_id, v_reference, 'influx_proposal', v_reason, v_batch, v_advertiser, v_creator,
             p_campaign_id, p_account, (v_brand ->> 'country')::char(2),
             (v_info ->> 'country')::char(2), 'approved');
          -- the two invitations (13 RG111)
          perform matching.queue_introduction_email(v_id, 'invitation', v_advertiser,
                                                    pg_catalog.gen_random_uuid());
          perform matching.queue_introduction_email(v_id, 'invitation', v_creator,
                                                    pg_catalog.gen_random_uuid());
          v_created := v_created || pg_catalog.jsonb_build_array(pg_catalog.jsonb_build_object(
            'creator_account_id', v_creator, 'introduction_id', v_id, 'reference', v_reference));
        end if;
      exception
        when unique_violation then
          get stacked diagnostics v_constraint = constraint_name;
          if v_constraint is distinct from 'introductions_active_pair_idx' then
            raise;
          end if;
          v_code := 'active_introduction';
      end;
    end if;

    if v_code is not null then
      v_failures := v_failures || pg_catalog.jsonb_build_array(pg_catalog.jsonb_build_object(
        'creator_account_id', v_creator, 'code', v_code));
    end if;
  end loop;

  -- last: the chain lock is the last lock of the transaction (04 §7.2)
  for v_line in select x from pg_catalog.jsonb_array_elements(v_created) x loop
    perform audit.append('introduction.created', 'introduction',
                         (v_line ->> 'introduction_id')::uuid,
                         pg_catalog.jsonb_build_object('origin', 'influx_proposal',
                                                       'proposal_batch_id', v_batch));
  end loop;
  if v_day_reached then
    perform audit.append('introduction.cap_reached', 'account', p_account,
                         pg_catalog.jsonb_build_object('cap_key', 'proposal_max_per_agent_day'));
  end if;
  -- RG59: once per batch; identifiers and codes, never the reason text (EC-L4A-07-5)
  perform audit.append('introduction.batch_created', 'introduction_batch', v_batch,
                       pg_catalog.jsonb_build_object('campaign_id', p_campaign_id,
                                                     'created', v_created,
                                                     'failures', v_failures));
  return pg_catalog.jsonb_build_object('state', 'batch', 'proposal_batch_id', v_batch,
                                       'created', v_created, 'failures', v_failures);
end
$$;

comment on function matching.open_proposal_batch(uuid, uuid, uuid[], text) is
  '0407 (13 RG35, RG52 to RG60, RG64): the body of the door for an INFLUXX proposal. 22023 '
  'introduction_arguments (campaign, distinct creators, reason of 10 to 1 000 characters); more '
  'creators than proposal_max_creators_per_batch: {state: cap_reached} and nothing created; 55000 '
  'campaign_unavailable (not published) or advertiser_unavailable; 42501 conflict_of_interest when '
  'the agent holds the brand. Per creator, in order: account_unavailable, conflict_of_interest, '
  'party_block, profile_not_published, active_introduction, declined_on_campaign, '
  'proposal_max_per_agent_day; otherwise an introduction approved at once, owned by its author, of '
  'the batch, its reference, the countries copied, two invitations. introduction.created per '
  'introduction, introduction.cap_reached at the daily reach, introduction.batch_created once. '
  '{state: batch, proposal_batch_id, created, failures}. SECURITY DEFINER owned by '
  'influx_intro_owner, empty search_path, NO EXECUTE for anyone.';

revoke all on function matching.open_proposal_batch(uuid, uuid, uuid[], text)
  from public, anon, authenticated, service_role;

-- 7. The door (avis S 2 and 5) ---------------------------------------------------------------------

create or replace function matching.open_introduction(
  p_origin               matching.introduction_origin,
  p_terms_version_id     uuid default null,
  p_campaign_id          uuid default null,
  p_creator_alias        text default null,
  p_creator_account_ids  uuid[] default null,
  p_origin_reason        text default null,
  p_pitch                text default null,
  p_concept              text default null,
  p_accepts_gift         boolean default null,
  p_available_on_period  boolean default null,
  p_formats              jsonb default null)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_account  uuid := influx.current_account_id();
  v_role     identity.account_role := influx.current_account_role();
begin
  -- the engaged account is the session's, never a parameter
  if v_account is null or v_role is null or p_origin is null then
    raise exception 'introduction_forbidden'
      using errcode = 'insufficient_privilege', detail = 'introduction_forbidden';
  end if;

  if p_origin = 'influx_proposal' then
    -- an agent or an admin in aal2 (avis S 2), its role held
    if v_role not in ('agent', 'admin') or not influx.has_aal2()
       or not exists (select 1 from identity.account_roles r
                       where r.account_id = v_account and r.role = v_role and r.is_internal) then
      raise exception 'introduction_forbidden'
        using errcode = 'insufficient_privilege', detail = 'introduction_forbidden';
    end if;
    if p_terms_version_id is not null or p_creator_alias is not null or p_pitch is not null
       or p_concept is not null or p_accepts_gift is not null or p_available_on_period is not null
       or p_formats is not null then
      raise exception 'introduction_arguments'
        using errcode = 'invalid_parameter_value', detail = 'introduction_arguments';
    end if;
    return matching.open_proposal_batch(v_account, p_campaign_id, p_creator_account_ids,
                                        p_origin_reason);
  end if;

  -- a member: the origin of its role, its role held
  if (p_origin = 'brand_contact_request' and v_role <> 'advertiser')
     or (p_origin = 'creator_application' and v_role <> 'creator')
     or not exists (select 1 from identity.account_roles r
                     where r.account_id = v_account and r.role = v_role) then
    raise exception 'introduction_forbidden'
      using errcode = 'insufficient_privilege', detail = 'introduction_forbidden';
  end if;
  if p_creator_account_ids is not null or p_origin_reason is not null then
    raise exception 'introduction_arguments'
      using errcode = 'invalid_parameter_value', detail = 'introduction_arguments';
  end if;
  return matching.open_member_introduction(v_account, v_role, p_origin, p_terms_version_id,
                                           p_campaign_id, p_creator_alias, p_pitch, p_concept,
                                           p_accepts_gift, p_available_on_period, p_formats);
end
$$;

comment on function matching.open_introduction(matching.introduction_origin, uuid, uuid, text,
    uuid[], text, text, text, boolean, boolean, jsonb) is
  '0407 (l4a/07.md; modele §4, §5, §12): the door that opens an introduction. The account and the '
  'role are the session''s (influx.current_account_id, influx.current_account_role); 42501 '
  'introduction_forbidden without them, for an origin that is not the role''s, or a proposal outside '
  'agent or admin in aal2; 22023 introduction_arguments for a field of the other kind of origin. '
  'brand_contact_request (advertiser: p_creator_alias, p_campaign_id optional, p_pitch, p_formats) '
  'and creator_application (creator: p_campaign_id, p_pitch, p_concept, p_accepts_gift, '
  'p_available_on_period, p_formats) need p_terms_version_id: matching.open_member_introduction. '
  'influx_proposal (p_campaign_id, p_creator_account_ids, p_origin_reason): '
  'matching.open_proposal_batch. SECURITY DEFINER owned by influx_intro_owner, empty search_path; '
  'EXECUTE for influx_advertiser, influx_creator, influx_agent and influx_admin.';

revoke all on function matching.open_introduction(matching.introduction_origin, uuid, uuid, text,
    uuid[], text, text, text, boolean, boolean, jsonb)
  from public, anon, authenticated, service_role;
grant execute on function matching.open_introduction(matching.introduction_origin, uuid, uuid,
    text, uuid[], text, text, text, boolean, boolean, jsonb)
  to influx_advertiser, influx_creator, influx_agent, influx_admin;

-- 8. The withdrawal, before the reveal (13 RG63; modele §4) ----------------------------------------

create or replace function matching.withdraw_introduction(p_introduction_id uuid)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_account  uuid := influx.current_account_id();
  v_role     identity.account_role := influx.current_account_role();
  v_intro    record;
  v_actor    text;
  v_allowed  boolean := false;
begin
  if v_account is null or v_role is null
     or (v_role in ('agent', 'admin') and not influx.has_aal2())
     or not exists (select 1 from identity.account_roles r
                     where r.account_id = v_account and r.role = v_role) then
    raise exception 'introduction_forbidden'
      using errcode = 'insufficient_privilege', detail = 'introduction_forbidden';
  end if;

  select i.id, i.origin, i.status, i.advertiser_account_id, i.creator_account_id, i.owner_agent_id,
         i.identity_revealed_at
    into v_intro
    from matching.introductions i
   where i.id = p_introduction_id
     for update;
  if found and v_intro.identity_revealed_at is null
     and v_intro.status in ('pending_review', 'in_review', 'approved') then
    if v_role = 'advertiser' then
      v_actor := 'initiator';
      v_allowed := v_intro.origin = 'brand_contact_request'
                   and v_intro.advertiser_account_id = v_account;
    elsif v_role = 'creator' then
      v_actor := 'initiator';
      v_allowed := v_intro.origin = 'creator_application'
                   and v_intro.creator_account_id = v_account;
    else
      -- a proposal: its owner agent or an admin, never on a party it holds (13 RG35)
      v_actor := 'agent';
      v_allowed := v_intro.origin = 'influx_proposal'
                   and (v_intro.owner_agent_id = v_account or v_role = 'admin')
                   and not exists (select 1
                                     from identity.lock_introduction_parties(
                                            array[v_intro.advertiser_account_id,
                                                  v_intro.creator_account_id]) l
                                    where l.owner_agent_id = v_account);
    end if;
    v_allowed := v_allowed
                 and exists (select 1 from matching.introduction_transitions t
                              where t.from_status = v_intro.status and t.to_status = 'withdrawn'
                                and t.allowed_actor = v_actor and t.is_active);
  end if;
  -- unknown, foreign, revealed or closed: one constant answer
  if not v_allowed then
    raise exception 'introduction_not_found'
      using errcode = 'no_data_found', detail = 'introduction_not_found';
  end if;

  update matching.introductions i set status = 'withdrawn' where i.id = v_intro.id;
  -- last: the chain lock; nothing to the other party, no e-mail (07.md: invisible to the target)
  perform audit.append('introduction.withdrawn', 'introduction', v_intro.id,
                       pg_catalog.jsonb_build_object('from_status', v_intro.status));
  return pg_catalog.jsonb_build_object('state', 'withdrawn', 'introduction_id', v_intro.id);
end
$$;

comment on function matching.withdraw_introduction(uuid) is
  '0407 (13 RG63; modele §4): withdraws an introduction before its reveal. The initiator of a '
  'brand_contact_request (advertiser) or of a creator_application (creator); for an influx_proposal, '
  'its owner agent or an admin in aal2, never on a party it holds (RG35); the transition to withdrawn '
  'active for that actor. Anything else (unknown, foreign, revealed, closed): P0002 '
  'introduction_not_found. 42501 introduction_forbidden without a session role. Nothing written for '
  'the other party; introduction.withdrawn {from_status}; {state: withdrawn, introduction_id}. '
  'SECURITY DEFINER owned by influx_intro_owner, empty search_path; EXECUTE for influx_advertiser, '
  'influx_creator, influx_agent and influx_admin.';

revoke all on function matching.withdraw_introduction(uuid)
  from public, anon, authenticated, service_role;
grant execute on function matching.withdraw_introduction(uuid)
  to influx_advertiser, influx_creator, influx_agent, influx_admin;

-- 9. The rights (03 I-4) ---------------------------------------------------------------------------

-- 9.1 the brand reaches the door; still no right on a table of matching (L3E-T6)
grant usage on schema matching to influx_advertiser;

-- 9.2 influx_intro_owner: schemas, helpers
grant usage on schema influx, reference, profiles, search, audit to influx_intro_owner;
grant execute on function influx.current_account_id(), influx.current_account_role(),
                          influx.current_aal(), influx.has_aal2()
  to influx_intro_owner;
grant execute on function backoffice.business_deadline(text, timestamptz, integer)
  to influx_intro_owner;

do $$
begin
  execute format('grant %I to %I with inherit false, set true',
                 'influx_audit_writer', current_user);
end
$$;
set role influx_audit_writer;
grant execute on function audit.append(text, text, uuid, jsonb) to influx_intro_owner;
reset role;
do $$
begin
  execute format('revoke %I from %I', 'influx_audit_writer', current_user);
end
$$;

-- 9.3 the introduction: its birth, its status and acceptances, the reads of its triggers
grant select (origin, status, campaign_id, rejection_reason_code)
  on matching.introductions to influx_intro_owner;
grant insert (id, reference, origin, origin_reason, proposal_batch_id, advertiser_account_id,
              creator_account_id, campaign_id, owner_agent_id, advertiser_country_at_intro,
              creator_country_at_intro, advertiser_terms_version_id, creator_terms_version_id,
              advertiser_accepted_at, creator_accepted_at, status, sla_due_at)
  on matching.introductions to influx_intro_owner;
grant update (status, advertiser_accepted_at, creator_accepted_at, advertiser_terms_version_id,
              creator_terms_version_id)
  on matching.introductions to influx_intro_owner;
drop policy if exists introductions_intro_owner_insert on matching.introductions;
create policy introductions_intro_owner_insert on matching.introductions
  for insert to influx_intro_owner
  with check (identity_revealed_at is null and status in ('pending_review', 'approved'));
-- FOR UPDATE reads under this USING: every row, revealed ones included (the triplet)
drop policy if exists introductions_intro_owner_update on matching.introductions;
create policy introductions_intro_owner_update on matching.introductions
  for update to influx_intro_owner using (true) with check (true);

-- 9.4 the reference counter, the transitions, the reasons of list A
grant select (year, last_value), insert (year, last_value), update (last_value)
  on matching.reference_counters to influx_intro_owner;
drop policy if exists reference_counters_intro_owner_select on matching.reference_counters;
create policy reference_counters_intro_owner_select on matching.reference_counters
  for select to influx_intro_owner using (true);
drop policy if exists reference_counters_intro_owner_insert on matching.reference_counters;
create policy reference_counters_intro_owner_insert on matching.reference_counters
  for insert to influx_intro_owner with check (true);
drop policy if exists reference_counters_intro_owner_update on matching.reference_counters;
create policy reference_counters_intro_owner_update on matching.reference_counters
  for update to influx_intro_owner using (true) with check (true);

grant select (from_status, to_status, allowed_actor, is_active)
  on matching.introduction_transitions to influx_intro_owner;
drop policy if exists introduction_transitions_intro_owner_select
  on matching.introduction_transitions;
create policy introduction_transitions_intro_owner_select on matching.introduction_transitions
  for select to influx_intro_owner using (true);

grant select (code, is_correctable) on matching.rejection_reasons to influx_intro_owner;
drop policy if exists rejection_reasons_intro_owner_select on matching.rejection_reasons;
create policy rejection_reasons_intro_owner_select on matching.rejection_reasons
  for select to influx_intro_owner using (true);

-- 9.5 the submission and its formats, written by their author's session
grant select (id, introduction_id, submitted_by_account_id, kind, campaign_id, attempt_no)
  on matching.interest_submissions to influx_intro_owner;
grant insert (id, introduction_id, submitted_by_account_id, submitted_by_role, kind, campaign_id,
              attempt_no, pitch, concept, accepts_gift, available_on_period, terms_version_id)
  on matching.interest_submissions to influx_intro_owner;
drop policy if exists interest_submissions_intro_owner_select on matching.interest_submissions;
create policy interest_submissions_intro_owner_select on matching.interest_submissions
  for select to influx_intro_owner using (true);
drop policy if exists interest_submissions_intro_owner_insert on matching.interest_submissions;
create policy interest_submissions_intro_owner_insert on matching.interest_submissions
  for insert to influx_intro_owner
  with check (submitted_by_account_id
              = nullif(pg_catalog.current_setting('influx.account', true), '')::uuid);

grant insert (submission_id, network_code, format_code)
  on matching.interest_submission_formats to influx_intro_owner;
drop policy if exists interest_submission_formats_intro_owner_insert
  on matching.interest_submission_formats;
create policy interest_submission_formats_intro_owner_insert
  on matching.interest_submission_formats
  for insert to influx_intro_owner
  with check (exists (select 1 from matching.interest_submissions s
                       where s.id = submission_id
                         and s.submitted_by_account_id
                             = nullif(pg_catalog.current_setting('influx.account', true), '')::uuid));

-- 9.6 the two new tables
grant select (agent_account_id, counted_on, proposals_count),
      insert (agent_account_id, counted_on, proposals_count),
      update (counted_on, proposals_count, updated_at)
  on matching.proposal_quotas to influx_intro_owner;
drop policy if exists proposal_quotas_intro_owner_select on matching.proposal_quotas;
create policy proposal_quotas_intro_owner_select on matching.proposal_quotas
  for select to influx_intro_owner
  using (agent_account_id = nullif(pg_catalog.current_setting('influx.account', true), '')::uuid);
drop policy if exists proposal_quotas_intro_owner_insert on matching.proposal_quotas;
create policy proposal_quotas_intro_owner_insert on matching.proposal_quotas
  for insert to influx_intro_owner
  with check (agent_account_id
              = nullif(pg_catalog.current_setting('influx.account', true), '')::uuid);
drop policy if exists proposal_quotas_intro_owner_update on matching.proposal_quotas;
create policy proposal_quotas_intro_owner_update on matching.proposal_quotas
  for update to influx_intro_owner
  using (agent_account_id = nullif(pg_catalog.current_setting('influx.account', true), '')::uuid)
  with check (agent_account_id
              = nullif(pg_catalog.current_setting('influx.account', true), '')::uuid);

grant select (account_id, refusal_code, last_journaled_at),
      insert (account_id, refusal_code, last_journaled_at),
      update (last_journaled_at)
  on matching.open_refusals to influx_intro_owner;
drop policy if exists open_refusals_intro_owner_select on matching.open_refusals;
create policy open_refusals_intro_owner_select on matching.open_refusals
  for select to influx_intro_owner
  using (account_id = nullif(pg_catalog.current_setting('influx.account', true), '')::uuid);
drop policy if exists open_refusals_intro_owner_insert on matching.open_refusals;
create policy open_refusals_intro_owner_insert on matching.open_refusals
  for insert to influx_intro_owner
  with check (account_id = nullif(pg_catalog.current_setting('influx.account', true), '')::uuid);
drop policy if exists open_refusals_intro_owner_update on matching.open_refusals;
create policy open_refusals_intro_owner_update on matching.open_refusals
  for update to influx_intro_owner
  using (account_id = nullif(pg_catalog.current_setting('influx.account', true), '')::uuid)
  with check (account_id = nullif(pg_catalog.current_setting('influx.account', true), '')::uuid);

-- 9.7 identity: the roles held, the version in force, the acceptance at the screen
grant select (account_id, role, is_internal) on identity.account_roles to influx_intro_owner;
drop policy if exists account_roles_intro_owner_select on identity.account_roles;
create policy account_roles_intro_owner_select on identity.account_roles
  for select to influx_intro_owner using (true);

grant select (id, content_hash, locale, effective_from, effective_to)
  on identity.terms_versions to influx_intro_owner;
drop policy if exists terms_versions_intro_owner_select on identity.terms_versions;
create policy terms_versions_intro_owner_select on identity.terms_versions
  for select to influx_intro_owner using (document_kind = 'terms_of_service');

grant insert (account_id, terms_version_id, channel, nature, locale, introduction_id)
  on identity.terms_acceptances to influx_intro_owner;
drop policy if exists terms_acceptances_intro_owner_insert on identity.terms_acceptances;
create policy terms_acceptances_intro_owner_insert on identity.terms_acceptances
  for insert to influx_intro_owner
  with check (channel = 'introduction_screen' and nature = 'acceptance'
              and introduction_id is not null
              and account_id = nullif(pg_catalog.current_setting('influx.account', true), '')::uuid);

-- 9.8 the references, the storefront, the queue's deadline, the settings, the campaign
grant select (code, network_code, retired_at) on reference.formats to influx_intro_owner;
drop policy if exists formats_intro_owner_select on reference.formats;
create policy formats_intro_owner_select on reference.formats
  for select to influx_intro_owner using (true);
grant select (code, retired_at) on reference.networks to influx_intro_owner;
drop policy if exists networks_intro_owner_select on reference.networks;
create policy networks_intro_owner_select on reference.networks
  for select to influx_intro_owner using (true);

grant select (account_id, alias, status) on profiles.creator_public_profiles to influx_intro_owner;
drop policy if exists creator_public_profiles_intro_owner_select
  on profiles.creator_public_profiles;
create policy creator_public_profiles_intro_owner_select on profiles.creator_public_profiles
  for select to influx_intro_owner using (status = 'published');

grant select (queue_code, is_active, business_hours, target_decision_minutes)
  on backoffice.sla_policies to influx_intro_owner;
drop policy if exists sla_policies_intro_owner_select on backoffice.sla_policies;
create policy sla_policies_intro_owner_select on backoffice.sla_policies
  for select to influx_intro_owner using (queue_code = 'introductions');

drop policy if exists operational_settings_intro_owner_select on backoffice.operational_settings;
create policy operational_settings_intro_owner_select on backoffice.operational_settings
  for select to influx_intro_owner
  using (key in ('application_max_active_per_creator', 'application_max_new_per_creator_24h',
                 'application_max_per_creator_campaign', 'application_max_active_per_campaign',
                 'proposal_max_creators_per_batch', 'proposal_max_per_agent_day'));

grant select (advertiser_account_id, status, erased_at)
  on campaigns.campaigns to influx_intro_owner;

-- 9.9 the four functions owned by influx_intro_owner (avis S 8)
do $$
begin
  execute format('grant %I to %I with inherit false, set true',
                 'influx_intro_owner', current_user);
end
$$;
grant create on schema matching to influx_intro_owner;
alter function matching.open_member_introduction(uuid, identity.account_role,
    matching.introduction_origin, uuid, uuid, text, text, text, boolean, boolean, jsonb)
  owner to influx_intro_owner;
alter function matching.open_proposal_batch(uuid, uuid, uuid[], text) owner to influx_intro_owner;
alter function matching.open_introduction(matching.introduction_origin, uuid, uuid, text, uuid[],
    text, text, text, boolean, boolean, jsonb)
  owner to influx_intro_owner;
alter function matching.withdraw_introduction(uuid) owner to influx_intro_owner;
revoke create on schema matching from influx_intro_owner;
do $$
begin
  execute format('revoke %I from %I', 'influx_intro_owner', current_user);
end
$$;

-- 10. End-state assertions -------------------------------------------------------------------------

do $$
declare
  v_bad   text;
  v_fn    record;
begin
  -- the two tables: RLS forced, no right for a member, an agent, an admin nor the Data API
  if exists (select 1 from pg_catalog.pg_class c
              where c.oid in ('matching.proposal_quotas'::regclass, 'matching.open_refusals'::regclass)
                and not (c.relrowsecurity and c.relforcerowsecurity)) then
    raise exception 'RLS is not forced on a table of 0407';
  end if;
  select string_agg(ro.rolname || ' ' || t, ', ') into v_bad
    from pg_catalog.pg_roles ro,
         pg_catalog.unnest(array['matching.proposal_quotas', 'matching.open_refusals']) t
   where ro.rolname in ('anon', 'authenticated', 'service_role', 'influx_app', 'influx_advertiser',
                        'influx_creator', 'influx_agent', 'influx_admin')
     and (pg_catalog.has_table_privilege(ro.oid, t,
                                         'SELECT, INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER')
          or pg_catalog.has_any_column_privilege(ro.oid, t, 'SELECT, INSERT, UPDATE, REFERENCES'));
  if v_bad is not null then
    raise exception 'a role holds a right on a table of 0407: %', v_bad;
  end if;

  -- the six functions: definer, their owner, empty search_path, their exact EXECUTE grantees
  for v_fn in
    select * from (values
      ('identity.lock_introduction_parties(uuid[])', 'influx_identity_definer', 'influx_intro_owner'),
      ('search.campaign_open_to_applicant(uuid)', 'influx_campaign_feed_definer',
       'influx_intro_owner'),
      ('matching.open_member_introduction(uuid, identity.account_role, '
       'matching.introduction_origin, uuid, uuid, text, text, text, boolean, boolean, jsonb)',
       'influx_intro_owner', ''),
      ('matching.open_proposal_batch(uuid, uuid, uuid[], text)', 'influx_intro_owner', ''),
      ('matching.open_introduction(matching.introduction_origin, uuid, uuid, text, uuid[], text, '
       'text, text, boolean, boolean, jsonb)', 'influx_intro_owner',
       'influx_admin,influx_advertiser,influx_agent,influx_creator'),
      ('matching.withdraw_introduction(uuid)', 'influx_intro_owner',
       'influx_admin,influx_advertiser,influx_agent,influx_creator')) f (signature, owner, grantees)
  loop
    if not exists (
         select 1 from pg_catalog.pg_proc p
          where p.oid = v_fn.signature::regprocedure
            and pg_catalog.pg_get_userbyid(p.proowner) = v_fn.owner
            and p.prosecdef
            and p.proconfig = array['search_path=""']
            and coalesce((select string_agg(pg_catalog.pg_get_userbyid(a.grantee), ','
                                            order by pg_catalog.pg_get_userbyid(a.grantee))
                            from pg_catalog.aclexplode(
                                   coalesce(p.proacl, pg_catalog.acldefault('f', p.proowner))) a
                           where a.privilege_type = 'EXECUTE' and a.grantee <> p.proowner), '')
                = v_fn.grantees) then
      raise exception '% is not SECURITY DEFINER of %, empty search_path, executed by % alone',
        v_fn.signature, v_fn.owner, v_fn.grantees;
    end if;
  end loop;

  -- avis S 2: nothing on commission_rates, no UPDATE on identity.accounts, never the reveal
  if pg_catalog.has_any_column_privilege('influx_intro_owner', 'billing.commission_rates',
                                         'SELECT, INSERT, UPDATE, REFERENCES')
     or pg_catalog.has_any_column_privilege('influx_intro_owner', 'identity.accounts',
                                            'INSERT, UPDATE, REFERENCES')
     or pg_catalog.has_column_privilege('influx_intro_owner', 'matching.introductions',
                                        'identity_revealed_at', 'INSERT, UPDATE')
     or pg_catalog.has_column_privilege('influx_intro_owner', 'matching.introductions',
                                        'claimed_by_agent_id', 'INSERT, UPDATE')
     or pg_catalog.has_column_privilege('influx_intro_owner', 'matching.introductions',
                                        'decided_at', 'INSERT, UPDATE')
     or pg_catalog.has_table_privilege('influx_intro_owner', 'matching.introductions',
                                       'INSERT, UPDATE, DELETE, TRUNCATE') then
    raise exception 'influx_intro_owner holds a right avis S 2 forbids';
  end if;

  -- the brand reaches the door, and no table of matching
  if exists (select 1 from pg_catalog.pg_class c
              where c.relnamespace = 'matching'::regnamespace and c.relkind in ('r', 'p', 'v', 'm')
                and (pg_catalog.has_table_privilege('influx_advertiser', c.oid,
                       'SELECT, INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER')
                     or pg_catalog.has_any_column_privilege('influx_advertiser', c.oid,
                          'SELECT, INSERT, UPDATE, REFERENCES'))) then
    raise exception 'influx_advertiser holds a right on a table of matching';
  end if;
end
$$;
