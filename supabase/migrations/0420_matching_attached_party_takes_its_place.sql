-- =============================================================================
-- 0420_matching_attached_party_takes_its_place
-- -----------------------------------------------------------------------------
-- Lot 4 / L4B, line fix-3 (jalons/l4b/modele.md §10, which PREVAILS; findings L4BS-1 and L4BS-2 of
-- the L4B review; 03 C(18); 11 RG62 to RG70; 13 RG43, RG63, RG76; D45). A party attached in the queue
-- takes its place as its initiator would: the brand asking for a creator on a campaign reads the same
-- answer, counter and withdrawal whether or not the creator has an application queued there, and the
-- creator alike. The brand's withdrawal never consumes the creator's attempt (P4). Signalled I-4 (03):
-- one column granted to influx_intro_owner, six functions recreated at equal signature.
--
-- 1. matching.introductions.withdrawn_by_side (matching.party_side): not null if and only if the
--    introduction is withdrawn and not a proposal (CHECK), written once (new trigger, 55000
--    introduction_write_once); taken up as the initiator's side (withdraw_introduction alone wrote
--    withdrawn, for its initiator).
-- 2. interest_submissions_application_fields: attempt_no >= 1 (the rank of the creator's submissions
--    on the campaign; interest_submissions_one_attempt unique kept).
-- 3. matching.check_submission_write() (0402) RECREATED: P4 skips an application whose introduction
--    was withdrawn by the advertiser; the second COUNTED attempt follows a correctable refusal A of
--    the first counted one.
-- 4. matching.count_application() (0402) and matching.count_contact_request() (0418) RECREATED
--    (dropped by their owner, born again, handed back): each also counts the side accepted in the
--    queue on an introduction of the other origin (only the attachment writes it), with the same
--    conditional UPDATE under the row lock, fired also by creator_accepted_at, advertiser_accepted_at;
--    P2 dated now() for an attachment; given back when the queue is left (approved, refused,
--    withdrawn, expired), never counted once approved.
-- 5. matching.open_member_introduction(...) (0418), matching.withdraw_introduction(uuid) (0407) and
--    matching.introductions_of(uuid, matching.party_side, uuid) (0412) RECREATED as
--    influx_intro_owner: the door's acceptance in the queue rendered as a birth (23514 into
--    cap_reached or campaign_full, nothing written) and P4 as 3.; the withdrawal open to the party
--    attached in the queue (actor initiator), withdrawn_by_side written, the side in the journal;
--    the projection reads withdrawn to the side that withdrew, a neutral closed to the other, and
--    own_submission.counts_as_attempt for an application.
-- 6. P1, P3 and P5 recounted by the new rule (P2, a window of instants, kept).
-- 7. End-state assertions.
--
-- RIGHTS (03 I-4, signalled): influx_intro_owner gains SELECT and UPDATE (withdrawn_by_side) on
-- matching.introductions. No other grant changes: the owners, EXECUTE and policies of the six
-- functions are those of 0402, 0407, 0411, 0418. Nothing on billing.commission_rates; no amount (D78).
--
-- EC-L4B-fix-3 (micro-gaps, the safest choice):
--   EC-L4B-fix-3-1  the take-up of 1. touches updated_at of the withdrawn rows (touch trigger kept).
--   EC-L4B-fix-3-2  P2 is not recounted: its window is a list of instants, the attachments of the
--                   last 24 hours stay outside it until they leave it (at most 24 hours).
--   EC-L4B-fix-3-3  the party attached in the queue withdraws while in the queue only; once approved
--                   it reads a target's place (no withdrawal, P0002), as the screens' button already
--                   offers (unchanged, modele §10).
--   EC-L4B-fix-3-4  the withdrawal's journal payload of a member gains its side ({from_status,
--                   side}); an agent's stays {from_status}.
--
-- ROLLBACK: recreate check_submission_write, count_application, open_member_introduction,
-- withdraw_introduction and introductions_of as 0402, 0418, 0407, 0412 wrote them (the counters
-- dropped and born again with their triggers of 0402 and 0418, then handed to influx_intro_owner);
-- restore attempt_no in (1, 2) once no attempt beyond 2 exists; drop trigger
-- introductions_withdrawn_side_write_once and its function; revoke the grant of 1.; drop constraint
-- introductions_withdrawn_side and column withdrawn_by_side; recount P1, P3, P5 as 0402 §9 and 0418
-- §2.1.
-- =============================================================================

-- 1. Who withdrew (l4b/modele.md §10 point 2) -------------------------------------------------------

alter table matching.introductions
  add column if not exists withdrawn_by_side matching.party_side;

comment on column matching.introductions.withdrawn_by_side is
  '0420 (l4b/modele.md §10): the side of the member who withdrew it, its initiator or the party '
  'attached in the queue; not null if and only if withdrawn and not a proposal (an agent withdraws a '
  'proposal), written once. Never served to the other party (introductions_of: closed to it).';

-- 1.1 taken up: withdraw_introduction (0407) alone wrote withdrawn, for the initiator of its origin
update matching.introductions i
   set withdrawn_by_side = case i.origin when 'brand_contact_request'
                                         then 'advertiser'::matching.party_side
                                         else 'creator'::matching.party_side end
 where i.status = 'withdrawn' and i.origin <> 'influx_proposal' and i.withdrawn_by_side is null;

alter table matching.introductions drop constraint if exists introductions_withdrawn_side;
alter table matching.introductions
  add constraint introductions_withdrawn_side check (
    (withdrawn_by_side is not null)
      = coalesce(status = 'withdrawn' and origin <> 'influx_proposal', false));

-- 1.2 written once (motif 0410 §1)
create or replace function matching.assert_withdrawn_side_write_once()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if old.withdrawn_by_side is not null
     and new.withdrawn_by_side is distinct from old.withdrawn_by_side then
    raise exception 'introduction_write_once'
      using errcode = 'object_not_in_prerequisite_state', detail = 'introduction_write_once';
  end if;
  return new;
end
$$;

comment on function matching.assert_withdrawn_side_write_once() is
  '0420 (l4b/modele.md §10): BEFORE UPDATE OF withdrawn_by_side on matching.introductions. Who '
  'withdrew is written once: 55000 introduction_write_once otherwise. SECURITY INVOKER, empty '
  'search_path, NO EXECUTE for anyone.';

revoke all on function matching.assert_withdrawn_side_write_once()
  from public, anon, authenticated, service_role;

drop trigger if exists introductions_withdrawn_side_write_once on matching.introductions;
create trigger introductions_withdrawn_side_write_once
  before update of withdrawn_by_side on matching.introductions
  for each row execute function matching.assert_withdrawn_side_write_once();

-- 1.3 written by withdraw_introduction, read by introductions_of and check_submission_write (03 P7 rule 5)
grant select (withdrawn_by_side), update (withdrawn_by_side)
   on matching.introductions to influx_intro_owner;

-- 2. The rank of an attempt (l4b/modele.md §10 point 3) ----------------------------------------------

alter table matching.interest_submissions
  drop constraint if exists interest_submissions_application_fields;
alter table matching.interest_submissions
  add constraint interest_submissions_application_fields check (
    case when kind = 'creator_application'
         then campaign_id is not null and attempt_no >= 1
              and available_on_period is true
         else campaign_id is null and attempt_no is null and concept is null
              and accepts_gift is null and available_on_period is null
    end);

-- 3. The birth of a submission, P4 without the brand's withdrawals (0402 §6.2; modele §10 point 3) ---

create or replace function matching.check_submission_write()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_advertiser  uuid;
  v_creator     uuid;
  v_campaign    uuid;
  v_attempts    integer;
  v_uncounted   integer;
begin
  -- 05 (L4A-S avis 1): the instant is the base's, never the caller's; nothing erased at birth
  if current_user like 'influx\_%' then
    new.created_at := pg_catalog.now();
    new.erased_at  := null;
  end if;

  select i.advertiser_account_id, i.creator_account_id, i.campaign_id
    into v_advertiser, v_creator, v_campaign
    from matching.introductions i
   where i.id = new.introduction_id;
  -- an unknown introduction is the foreign key's

  -- the author is the party of that kind, the application on the campaign of the introduction
  if (new.kind = 'brand_contact_request' and new.submitted_by_account_id is distinct from v_advertiser)
     or (new.kind = 'creator_application'
         and (new.submitted_by_account_id is distinct from v_creator
              or new.campaign_id is distinct from v_campaign)) then
    raise exception 'submission_party'
      using errcode = 'check_violation', detail = 'submission_party';
  end if;

  if new.kind = 'creator_application' then
    select (s.value #>> '{}')::integer into v_attempts
      from backoffice.operational_settings s
     where s.key = 'application_max_per_creator_campaign';
    if v_attempts is null then
      raise exception 'application_cap_settings'
        using errcode = 'object_not_in_prerequisite_state', detail = 'application_cap_settings';
    end if;
    -- 0420 (modele §10 point 3): attempt_no is the rank; an application whose introduction the
    -- advertiser withdrew is not the creator's attempt (L4BS-2)
    select (pg_catalog.count(*))::integer into v_uncounted
      from matching.interest_submissions s
      join matching.introductions i on i.id = s.introduction_id
     where s.submitted_by_account_id = new.submitted_by_account_id
       and s.campaign_id = new.campaign_id
       and s.kind = 'creator_application'
       and i.status = 'withdrawn' and i.withdrawn_by_side = 'advertiser';
    if new.attempt_no - v_uncounted > v_attempts then
      raise exception 'application_attempt'
        using errcode = 'check_violation', detail = 'application_max_per_creator_campaign';
    end if;
    -- RG67: a second and last counted application after a refusal by INFLUXX with a correctable
    -- reason of the first counted one
    if new.attempt_no - v_uncounted = 2
       and not exists (select 1
                         from matching.interest_submissions s
                         join matching.introductions i on i.id = s.introduction_id
                         join matching.rejection_reasons r on r.code = i.rejection_reason_code
                        where s.submitted_by_account_id = new.submitted_by_account_id
                          and s.campaign_id = new.campaign_id
                          and s.kind = 'creator_application'
                          and s.attempt_no < new.attempt_no
                          and i.status = 'rejected'
                          and r.is_correctable) then
      raise exception 'application_attempt'
        using errcode = 'check_violation', detail = 'application_second_attempt';
    end if;
  end if;

  return new;
end
$$;

comment on function matching.check_submission_write() is
  '0402, 0420 (l4a/modele.md §4, §9; l4b/modele.md §10; 11 RG67): BEFORE INSERT on '
  'interest_submissions. created_at now() '
  'and erased_at null for an influx_% role; the author is the party of the kind (the advertiser of '
  'the introduction for a contact request, its creator for an application, on its campaign), else '
  '23514 submission_party; attempt_no is the rank of the application, the attempts counted without '
  'the applications whose introduction the advertiser withdrew (0420): within '
  'application_max_per_creator_campaign, the second counted after a refusal by INFLUXX with a '
  'correctable reason of the first counted, else 23514 application_attempt. SECURITY INVOKER: its '
  'caller reads the introduction and who withdrew it (the door 0407, 0418, 0420).';

revoke all on function matching.check_submission_write() from public, anon, authenticated, service_role;

-- 4. The two counters: the side attached in the queue counted (modele §10 point 1) -------------------

-- 4.1 their triggers dropped, then the functions by their owner; born again below as the migration
-- role's with their triggers, handed back to influx_intro_owner in 5. (motif 0402 §8, 0418 §3)
drop trigger if exists introductions_count_application on matching.introductions;
drop trigger if exists introductions_count_contact_request on matching.introductions;

do $$
begin
  execute format('grant %I to %I with inherit false, set true', 'influx_intro_owner', current_user);
end
$$;
set role influx_intro_owner;
drop function if exists matching.count_application();
drop function if exists matching.count_contact_request();
reset role;
do $$
begin
  execute format('revoke %I from %I', 'influx_intro_owner', current_user);
end
$$;

-- 4.2 P1, P2, P3 (0402 §8)

create or replace function matching.count_application()
returns trigger
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_counted      boolean := false;
  v_counts       boolean;
  v_creator_max  integer;
  v_new_max      integer;
  v_campaign_max integer;
  v_active       integer;
  v_recent       integer;
begin
  -- 11 RG62, RG70: an application counts while it waits, is examined or approved, not revealed;
  -- 0420 (modele §10 point 1): so does the creator attached in the queue to a contact request on a
  -- campaign (its acceptance, written by the attachment alone), until the queue is left
  v_counts := new.identity_revealed_at is null
              and ((new.origin = 'creator_application'
                    and new.status in ('pending_review', 'in_review', 'approved'))
                   or (new.origin = 'brand_contact_request'
                       and new.status in ('pending_review', 'in_review')
                       and new.creator_accepted_at is not null));
  if tg_op = 'UPDATE' then
    v_counted := old.identity_revealed_at is null
                 and ((old.origin = 'creator_application'
                       and old.status in ('pending_review', 'in_review', 'approved'))
                      or (old.origin = 'brand_contact_request'
                          and old.status in ('pending_review', 'in_review')
                          and old.creator_accepted_at is not null));
  end if;
  if v_counts = v_counted then
    return null;
  end if;

  -- a place given back (refused, withdrawn, expired, revealed): the creator, then the campaign
  if v_counted then
    update matching.application_quotas q
       set active_applications_count = q.active_applications_count - 1,
           updated_at = pg_catalog.now()
     where q.creator_account_id = old.creator_account_id;
    update campaigns.campaigns c
       set active_applications_count = c.active_applications_count - 1
     where c.id = old.campaign_id;
    return null;
  end if;

  select max((s.value #>> '{}')::integer) filter (where s.key = 'application_max_active_per_creator'),
         max((s.value #>> '{}')::integer) filter (where s.key = 'application_max_new_per_creator_24h'),
         max((s.value #>> '{}')::integer) filter (where s.key = 'application_max_active_per_campaign')
    into v_creator_max, v_new_max, v_campaign_max
    from backoffice.operational_settings s
   where s.key in ('application_max_active_per_creator', 'application_max_new_per_creator_24h',
                   'application_max_active_per_campaign');
  if v_creator_max is null or v_new_max is null or v_campaign_max is null then
    raise exception 'application_cap_settings'
      using errcode = 'object_not_in_prerequisite_state', detail = 'application_cap_settings';
  end if;

  -- P1, P2: the creator's row, under its lock; the window pruned in the same UPDATE (modele §9)
  insert into matching.application_quotas (creator_account_id)
  values (new.creator_account_id)
  on conflict (creator_account_id) do nothing;

  -- P2 dated by the birth, or now() for an attachment (0420)
  update matching.application_quotas q
     set active_applications_count = q.active_applications_count + 1,
         recent_submitted_at = pg_catalog.array_append(
           array(select t from pg_catalog.unnest(q.recent_submitted_at) t
                  where t > pg_catalog.now() - interval '24 hours' order by t),
           case when tg_op = 'INSERT' then new.created_at else pg_catalog.now() end),
         updated_at = pg_catalog.now()
   where q.creator_account_id = new.creator_account_id
     and q.active_applications_count < v_creator_max
     and (select count(*) from pg_catalog.unnest(q.recent_submitted_at) t
           where t > pg_catalog.now() - interval '24 hours') < v_new_max;
  if not found then
    select q.active_applications_count,
           (select count(*) from pg_catalog.unnest(q.recent_submitted_at) t
             where t > pg_catalog.now() - interval '24 hours')
      into v_active, v_recent
      from matching.application_quotas q
     where q.creator_account_id = new.creator_account_id;
    raise exception 'application_cap_reached'
      using errcode = 'check_violation',
            detail = case when v_active >= v_creator_max then 'application_max_active_per_creator'
                          else 'application_max_new_per_creator_24h' end;
  end if;

  -- P3: the campaign's row, under its lock (FOR NO KEY UPDATE: the key share of the foreign key
  -- of the introduction is not in its way); a contact request without campaign has none (0420)
  if new.campaign_id is not null then
    update campaigns.campaigns c
       set active_applications_count = c.active_applications_count + 1
     where c.id = new.campaign_id
       and c.active_applications_count < coalesce(c.max_applications::integer, v_campaign_max);
    if not found then
      raise exception 'application_cap_reached'
        using errcode = 'check_violation', detail = 'application_max_active_per_campaign';
    end if;
  end if;

  return null;
end
$$;

comment on function matching.count_application() is
  '0402, 0420 (l4a/modele.md §9, l4b/modele.md §10, 11 RG62, RG65, RG70): AFTER INSERT OR UPDATE OF '
  'status, identity_revealed_at, creator_accepted_at on matching.introductions. An application '
  'counts while pending_review, in_review or approved and not revealed; since 0420 so does the '
  'creator attached in the queue to a contact request (creator_accepted_at, written by the '
  'attachment alone), never once approved; a proposal never. At its birth or attachment (P2 dated '
  'now()), '
  'three conditional UPDATEs under the row lock, never a count(*) beforehand: P1 '
  '(application_max_active_per_creator) and P2 (application_max_new_per_creator_24h, the window '
  'pruned to 24 h) on matching.application_quotas, then P3 (max_applications, or else '
  'application_max_active_per_campaign) on campaigns.campaigns; a cap reached raises 23514 '
  'application_cap_reached, the key in DETAIL; a missing key 55000 application_cap_settings. Leaving '
  'the counted states gives both places back. Reads NEW and OLD only. SECURITY DEFINER owned by '
  'influx_intro_owner, empty search_path, NO EXECUTE for anyone.';

revoke all on function matching.count_application() from public, anon, authenticated, service_role;

drop trigger if exists introductions_count_application on matching.introductions;
create trigger introductions_count_application
  after insert or update of status, identity_revealed_at, creator_accepted_at
  on matching.introductions
  for each row execute function matching.count_application();

-- 4.3 P5 (0418 §3)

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
  -- modele §1: a contact request counts while it waits, is examined or approved, not revealed;
  -- 0420 (modele §10 point 1): so does the brand attached in the queue to an application (its
  -- acceptance, written by the attachment alone), until the queue is left
  v_counts := new.identity_revealed_at is null
              and ((new.origin = 'brand_contact_request'
                    and new.status in ('pending_review', 'in_review', 'approved'))
                   or (new.origin = 'creator_application'
                       and new.status in ('pending_review', 'in_review')
                       and new.advertiser_accepted_at is not null));
  if tg_op = 'UPDATE' then
    v_counted := old.identity_revealed_at is null
                 and ((old.origin = 'brand_contact_request'
                       and old.status in ('pending_review', 'in_review', 'approved'))
                      or (old.origin = 'creator_application'
                          and old.status in ('pending_review', 'in_review')
                          and old.advertiser_accepted_at is not null));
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
  '0418, 0420 (l4b/modele.md §1, §10): AFTER INSERT OR UPDATE OF status, identity_revealed_at, '
  'advertiser_accepted_at on matching.introductions. A brand_contact_request counts while '
  'pending_review, in_review or approved and not revealed; since 0420 so does the brand attached in '
  'the queue to an application (advertiser_accepted_at, written by the attachment alone), never once '
  'approved; a proposal never. At its birth or attachment, a conditional '
  'UPDATE under the row lock of matching.contact_request_quotas (contact_request_max_active_per_'
  'advertiser), else 23514 contact_request_cap_reached, the key in DETAIL; a missing key 55000 '
  'contact_request_cap_settings. Leaving the counted states gives the place back (never below '
  'zero). Reads NEW and OLD only. SECURITY DEFINER owned by influx_intro_owner, empty search_path, '
  'NO EXECUTE for anyone.';

revoke all on function matching.count_contact_request()
  from public, anon, authenticated, service_role;

drop trigger if exists introductions_count_contact_request on matching.introductions;
create trigger introductions_count_contact_request
  after insert or update of status, identity_revealed_at, advertiser_accepted_at
  on matching.introductions
  for each row execute function matching.count_contact_request();

-- 5. The counters to their owner, then the functions of influx_intro_owner as their owner -----------
-- (03 P7 rule 5, window of 0004 §9; motif 0402 §8.1, 0412 §2)

do $$
begin
  execute format('grant %I to %I with inherit false, set true', 'influx_intro_owner', current_user);
end
$$;
grant create on schema matching to influx_intro_owner;
alter function matching.count_application() owner to influx_intro_owner;
alter function matching.count_contact_request() owner to influx_intro_owner;
set role influx_intro_owner;

-- 5.1 The member's door (0418 §5): the attachment takes its place, P4 without the brand's withdrawals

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
  v_counted         integer;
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
    -- 0420 (modele §10 point 3): the rank written, the attempt counted without the applications
    -- whose introduction the advertiser withdrew (L4BS-2)
    select (pg_catalog.count(*))::integer + 1,
           (pg_catalog.count(*) filter (where not coalesce(i.status = 'withdrawn'
                                                           and i.withdrawn_by_side = 'advertiser',
                                                           false)))::integer + 1
      into v_attempt, v_counted
      from matching.interest_submissions s
      join matching.introductions i on i.id = s.introduction_id
     where s.submitted_by_account_id = p_account and s.campaign_id = p_campaign_id
       and s.kind = 'creator_application';
    if v_counted > v_attempt_max then
      v_cap := 'application_max_per_creator_campaign';
    elsif v_counted = 2
          and not exists (select 1
                            from matching.interest_submissions s
                            join matching.introductions i on i.id = s.introduction_id
                            join matching.rejection_reasons r on r.code = i.rejection_reason_code
                           where s.submitted_by_account_id = p_account
                             and s.campaign_id = p_campaign_id
                             and s.kind = 'creator_application'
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

  -- in the queue, the submission counts as the acceptance of its author (modele §4); since 0420
  -- the attachment takes its place as a birth would (modele §10 point 1): a place taken meanwhile
  -- refuses it alike, nothing written
  if v_mode = 'queued' then
    begin
      if v_side = 'advertiser' then
        update matching.introductions i
           set advertiser_accepted_at = pg_catalog.now(), advertiser_terms_version_id = v_terms_id
         where i.id = v_intro_id;
      else
        update matching.introductions i
           set creator_accepted_at = pg_catalog.now(), creator_terms_version_id = v_terms_id
         where i.id = v_intro_id;
      end if;
    exception
      when check_violation then
        get stacked diagnostics v_message = message_text, v_detail = pg_exception_detail;
        if v_message is null
           or v_message not in ('application_cap_reached', 'contact_request_cap_reached') then
          raise;
        end if;
        v_mode := null;
        v_intro_id := null;
        if v_detail = 'application_max_active_per_campaign' then
          v_refusal := 'campaign_full';
        else
          v_cap := v_detail;
        end if;
    end;
  end if;

  if v_mode is not null then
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
  '0407, 0418, 0420 (l4a/modele.md §4, §5, §9, §12 points 5 and 7; l4b/modele.md §1, §10; 11 RG47, '
  'RG62 to RG67): the body of the door '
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
  '(attached, no acceptance), revealed {state: open} (nothing written). Since 0420 the attachment in '
  'the queue takes its place in P1, P2, P3 or P5 as a birth does (a place taken meanwhile: '
  'cap_reached or campaign_full, nothing written), and the attempts are counted without the '
  'applications whose introduction the advertiser withdrew (attempt_no stays the rank). SECURITY '
  'DEFINER owned by influx_intro_owner, empty search_path, NO EXECUTE for anyone.';

revoke all on function matching.open_member_introduction(uuid, identity.account_role,
    matching.introduction_origin, uuid, uuid, text, text, text, boolean, boolean, jsonb)
  from public, anon, authenticated, service_role;

-- 5.2 The withdrawal (0407 §8): the party attached in the queue withdraws what it filed (RG76)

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
         i.identity_revealed_at, i.advertiser_accepted_at, i.creator_accepted_at
    into v_intro
    from matching.introductions i
   where i.id = p_introduction_id
     for update;
  if found and v_intro.identity_revealed_at is null
     and v_intro.status in ('pending_review', 'in_review', 'approved') then
    -- 0420 (modele §10 point 2, RG76): the initiator, or the party attached in the queue (its
    -- acceptance there written by the attachment alone), withdraws as an initiator
    if v_role = 'advertiser' then
      v_actor := 'initiator';
      v_allowed := v_intro.advertiser_account_id = v_account
                   and (v_intro.origin = 'brand_contact_request'
                        or (v_intro.origin = 'creator_application'
                            and v_intro.status in ('pending_review', 'in_review')
                            and v_intro.advertiser_accepted_at is not null));
    elsif v_role = 'creator' then
      v_actor := 'initiator';
      v_allowed := v_intro.creator_account_id = v_account
                   and (v_intro.origin = 'creator_application'
                        or (v_intro.origin = 'brand_contact_request'
                            and v_intro.status in ('pending_review', 'in_review')
                            and v_intro.creator_accepted_at is not null));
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

  -- 0420: who withdrew, a member's side (an agent withdraws a proposal: none)
  update matching.introductions i
     set status = 'withdrawn',
         withdrawn_by_side = case when v_role in ('advertiser', 'creator')
                                  then v_role::text::matching.party_side end
   where i.id = v_intro.id;
  -- last: the chain lock; nothing to the other party, no e-mail (07.md: invisible to the target)
  perform audit.append('introduction.withdrawn', 'introduction', v_intro.id,
                       case when v_role in ('advertiser', 'creator')
                            then pg_catalog.jsonb_build_object('from_status', v_intro.status,
                                                               'side', v_role::text)
                            else pg_catalog.jsonb_build_object('from_status', v_intro.status) end);
  return pg_catalog.jsonb_build_object('state', 'withdrawn', 'introduction_id', v_intro.id);
end
$$;

comment on function matching.withdraw_introduction(uuid) is
  '0407, 0420 (13 RG63, RG76; l4a/modele.md §4; l4b/modele.md §10): withdraws an introduction before '
  'its reveal. The initiator of a '
  'brand_contact_request (advertiser) or of a creator_application (creator), and since 0420 the party '
  'attached in the queue (its acceptance written by the attachment, pending_review or in_review); for '
  'an influx_proposal, '
  'its owner agent or an admin in aal2, never on a party it holds (RG35); the transition to withdrawn '
  'active for that actor. Anything else (unknown, foreign, revealed, closed): P0002 '
  'introduction_not_found. 42501 introduction_forbidden without a session role. Nothing written for '
  'the other party; withdrawn_by_side the member''s side; introduction.withdrawn {from_status, side} '
  '(an agent: {from_status}); {state: withdrawn, introduction_id}. '
  'SECURITY DEFINER owned by influx_intro_owner, empty search_path; EXECUTE for influx_advertiser, '
  'influx_creator, influx_agent and influx_admin.';

revoke all on function matching.withdraw_introduction(uuid)
  from public, anon, authenticated, service_role;
grant execute on function matching.withdraw_introduction(uuid)
  to influx_advertiser, influx_creator, influx_agent, influx_admin;

-- 5.3 The projection (0412 §2.1): withdrawn to the side that withdrew, closed to the other
create or replace function matching.introductions_of(
  p_account_id       uuid,
  p_side             matching.party_side,
  p_introduction_id  uuid default null
)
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
  own_submission      jsonb
)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_account   uuid := p_account_id;
  v_side      matching.party_side := p_side;
  v_language  char(2);
  v_terms     uuid;
begin
  if v_account is null or v_side is null then
    return;
  end if;

  -- whether its own acceptance is still under the version in force of its language (RG68)
  select a.preferred_language into v_language
    from identity.accounts a
   where a.id = v_account;
  select t.id into v_terms
    from identity.terms_in_force('terms_of_service', coalesce(v_language::text, 'en')) t;

  return query
    with own as (
      select i.id, i.reference, i.origin, i.campaign_id, i.status, i.identity_revealed_at,
             i.rejection_reason_code, i.expiry_reason, i.decided_at, i.declined_at,
             i.declined_by_account_id, i.withdrawn_by_side,
             case when v_side = 'advertiser' then i.advertiser_accepted_at
                  else i.creator_accepted_at end as own_accepted_at,
             case when v_side = 'advertiser' then i.advertiser_terms_version_id
                  else i.creator_terms_version_id end as own_terms,
             coalesce((i.origin = 'brand_contact_request' and v_side = 'advertiser')
                      or (i.origin = 'creator_application' and v_side = 'creator'),
                      false) as is_initiator
        from matching.introductions i
       where ((v_side = 'advertiser' and i.advertiser_account_id = v_account)
              or (v_side = 'creator' and i.creator_account_id = v_account))
         and (p_introduction_id is null or i.id = p_introduction_id)
    ),
    mine as (
      select o.*, s.id as submission_id, s.kind as submission_kind, s.pitch, s.concept,
             s.accepts_gift, s.available_on_period, s.created_at as submission_at
        from own o
        left join matching.interest_submissions s
          on s.introduction_id = o.id and s.submitted_by_account_id = v_account
    ),
    judged as (
      select m.*,
             -- it acted: it started it, accepted it, or submitted into it (an attached party)
             (m.is_initiator or m.own_accepted_at is not null or m.submission_id is not null)
               as has_acted,
             -- approved once: invited or open, declined by a party, or closed after a decision
             coalesce(m.status = 'approved'
                      or m.rejection_reason_code = 'declined_by_party'
                      or (m.status in ('withdrawn', 'expired')
                          and (m.decided_at is not null or m.origin = 'influx_proposal')),
                      false) as was_approved,
             -- 0412 (L4AS-1, modele §4 P4): attached in the queue, it submitted the other kind before
             -- any decision, its submission counting as its acceptance; an attachment to an approved
             -- introduction (invited) comes after the decision and stays a target's
             coalesce(m.origin <> 'influx_proposal'
                      and m.submission_kind::text <> m.origin::text
                      and (m.decided_at is null or m.submission_at <= m.decided_at),
                      false) as is_attached
        from mine m
    ),
    shown as (
      select j.*,
             case
               when j.status = 'approved' and j.identity_revealed_at is not null then 'open'
               when j.status = 'approved' then 'approved'
               -- RG101: the queue's mechanics are never shown
               when j.status in ('pending_review', 'in_review') then 'pending'
               when j.rejection_reason_code = 'declined_by_party' then 'not_opened'
               -- 0412: the attached party reads the refusal A as its initiator does
               when j.status = 'rejected' and (j.is_initiator or j.is_attached) then 'rejected'
               when j.status = 'withdrawn' and j.origin = 'influx_proposal'
                 then 'withdrawn_by_influx'
               -- 0420 (modele §10 point 2): withdrawn to the side that withdrew, its initiator or
               -- the party attached in the queue; a neutral closed to the other, as an expiry
               when j.status = 'withdrawn' and j.withdrawn_by_side = v_side then 'withdrawn'
               else 'closed'
             end as shown_state
        from judged j
       -- C(18): the target sees nothing before approval, no refusal A, no withdrawal of a member,
       -- unless it acted (then a neutral closed, or, attached in the queue, as an initiator)
       where j.is_initiator
          or j.has_acted
          or j.status = 'approved'
          or j.rejection_reason_code = 'declined_by_party'
          or j.origin = 'influx_proposal'
          or (j.status = 'expired' and j.was_approved)
    )
    select s.id,
           case when s.identity_revealed_at is not null then s.reference end,
           -- 0412: the attached party reads the origin of its own submission, never the other's
           case when s.is_attached then s.submission_kind::text::matching.introduction_origin
                when s.is_initiator or s.was_approved then s.origin end,
           s.campaign_id,
           v_side,
           s.shown_state,
           case
             -- 0412, a1: the neutral reason of its own list, never the initiator's real reason
             when s.shown_state = 'rejected' and s.is_attached then
               case s.submission_kind when 'brand_contact_request' then 'not_retained'
                                      else 'application_not_retained' end
             when s.shown_state = 'rejected' then s.rejection_reason_code
             when s.shown_state = 'closed' and s.status = 'expired'
                  and s.expiry_reason in ('campaign_closed', 'application_deadline_passed')
               then s.expiry_reason::text
           end,
           s.submission_at,
           s.own_accepted_at,
           coalesce(s.own_accepted_at is not null and s.own_terms = v_terms, false),
           case when s.declined_by_account_id = v_account then s.declined_at end,
           s.identity_revealed_at,
           case when s.submission_id is not null then
             pg_catalog.jsonb_build_object(
               'kind', s.submission_kind,
               'pitch', s.pitch,
               'concept', s.concept,
               'accepts_gift', s.accepts_gift,
               'available_on_period', s.available_on_period,
               -- 0420 (modele §10 point 3): whether an application is the creator's attempt (P4)
               'counts_as_attempt',
               case when s.submission_kind = 'creator_application' then
                 not coalesce(s.status = 'withdrawn' and s.withdrawn_by_side = 'advertiser', false)
               end,
               'formats', coalesce(
                 (select pg_catalog.jsonb_agg(
                           pg_catalog.jsonb_build_object('network_code', f.network_code,
                                                         'format_code', f.format_code)
                           order by f.network_code, f.format_code)
                    from matching.interest_submission_formats f
                   where f.submission_id = s.submission_id),
                 '[]'::jsonb))
           end
      from shown s
     order by s.reference desc;
end
$$;

comment on function matching.introductions_of(uuid, matching.party_side, uuid) is
  '0411, 0412, 0420 (modele §3, §4, §11; l4b/modele.md §10; 03 C(18); 13 RG100, RG101): the '
  'projection of the introductions of '
  'an explicit account on an explicit side, the rows of read_own_introductions (0408) without its '
  'session check: one row for p_introduction_id (none when unknown, foreign or invisible), all of '
  'them for NULL, ordered by reference. 0412 (L4AS-1): a party attached in the queue (a submission of '
  'the other kind written before any decision) reads the origin of its own submission and a refusal A '
  'as rejected with the neutral reason of its list (not_retained, application_not_retained), as its '
  'initiator would. 0420: withdrawn to the side that withdrew (withdrawn_by_side), a neutral closed '
  'to the other; own_submission.counts_as_attempt for an application (false once the advertiser '
  'withdrew its introduction, null for a contact request). Never the other party''s account, '
  'acceptance, submission, refusal B, lock or comment, never created_at nor sla_due_at. SECURITY '
  'DEFINER owned by influx_intro_owner, empty search_path; EXECUTE for influx_privacy_definer ONLY '
  '(the export, privacy.export_document); read_own_introductions, of the same owner, serves it to the '
  'session.';

comment on function matching.read_own_introductions(uuid) is
  '0408, 0411, 0412, 0420 (modele §3, §4; 03 C(18); 13 RG100, RG101; avis S 4): the introductions of the '
  'session''s member, on its side, as matching.introductions_of projects them; one row for '
  'p_introduction_id (42501 introduction_forbidden when unknown, foreign or invisible), all of them '
  'for NULL, ordered by reference. Its id, the reference once revealed, the origin to its initiator, '
  'to a party attached in the queue (the origin of its own submission) or once approved, the '
  'campaign, its side, the state (pending, approved, open, rejected, not_opened, withdrawn to the side '
  'that withdrew, withdrawn_by_influx, closed), the reason of a refusal A to its initiator (to an attached party, '
  'the neutral reason of its list) and campaign_closed or application_deadline_passed of an expiry, '
  'the dates of its own acts, whether its acceptance is under the CGU version in force, the instant '
  'of the reveal, its own submission and formats. Never the other party''s account, acceptance, '
  'refusal B, lock or comment, never created_at nor sla_due_at. SECURITY DEFINER owned by '
  'influx_intro_owner, empty search_path; EXECUTE for influx_advertiser and influx_creator.';

revoke all on function matching.introductions_of(uuid, matching.party_side, uuid)
  from public, anon, authenticated, service_role;

reset role;
revoke create on schema matching from influx_intro_owner;
do $$
begin
  execute format('revoke %I from %I', 'influx_intro_owner', current_user);
end
$$;

-- 6. P1, P3 and P5 recounted by the rule of 4. (the migration role, owner of the tables) ------------

-- 6.1 P1: a creator's applications and attachments in the queue
insert into matching.application_quotas (creator_account_id)
select distinct i.creator_account_id
  from matching.introductions i
 where i.identity_revealed_at is null
   and ((i.origin = 'creator_application' and i.status in ('pending_review', 'in_review', 'approved'))
        or (i.origin = 'brand_contact_request' and i.status in ('pending_review', 'in_review')
            and i.creator_accepted_at is not null))
on conflict (creator_account_id) do nothing;

update matching.application_quotas q
   set active_applications_count = r.counted, updated_at = now()
  from (select q2.creator_account_id,
               (select count(*)::integer
                  from matching.introductions i
                 where i.creator_account_id = q2.creator_account_id
                   and i.identity_revealed_at is null
                   and ((i.origin = 'creator_application'
                         and i.status in ('pending_review', 'in_review', 'approved'))
                        or (i.origin = 'brand_contact_request'
                            and i.status in ('pending_review', 'in_review')
                            and i.creator_accepted_at is not null))) as counted
          from matching.application_quotas q2) r
 where q.creator_account_id = r.creator_account_id
   and q.active_applications_count is distinct from r.counted;

-- 6.2 P3: a campaign's applications and attachments in the queue
update campaigns.campaigns c
   set active_applications_count = r.counted
  from (select c2.id,
               (select count(*)::integer
                  from matching.introductions i
                 where i.campaign_id = c2.id
                   and i.identity_revealed_at is null
                   and ((i.origin = 'creator_application'
                         and i.status in ('pending_review', 'in_review', 'approved'))
                        or (i.origin = 'brand_contact_request'
                            and i.status in ('pending_review', 'in_review')
                            and i.creator_accepted_at is not null))) as counted
          from campaigns.campaigns c2) r
 where c.id = r.id
   and c.active_applications_count is distinct from r.counted;

-- 6.3 P5: a brand's contact requests and attachments in the queue
insert into matching.contact_request_quotas (advertiser_account_id)
select distinct i.advertiser_account_id
  from matching.introductions i
 where i.identity_revealed_at is null
   and ((i.origin = 'brand_contact_request' and i.status in ('pending_review', 'in_review', 'approved'))
        or (i.origin = 'creator_application' and i.status in ('pending_review', 'in_review')
            and i.advertiser_accepted_at is not null))
on conflict (advertiser_account_id) do nothing;

update matching.contact_request_quotas q
   set active_count = r.counted, updated_at = now()
  from (select q2.advertiser_account_id,
               (select count(*)::integer
                  from matching.introductions i
                 where i.advertiser_account_id = q2.advertiser_account_id
                   and i.identity_revealed_at is null
                   and ((i.origin = 'brand_contact_request'
                         and i.status in ('pending_review', 'in_review', 'approved'))
                        or (i.origin = 'creator_application'
                            and i.status in ('pending_review', 'in_review')
                            and i.advertiser_accepted_at is not null))) as counted
          from matching.contact_request_quotas q2) r
 where q.advertiser_account_id = r.advertiser_account_id
   and q.active_count is distinct from r.counted;

comment on table matching.contact_request_quotas is
  'P5 (0418, 0420, l4b/modele.md §1, §10): the active contact requests of a brand (brand_contact_request '
  'in pending_review, in_review or approved, not revealed) and, since 0420, its attachments in the '
  'queue to an application, held by matching.count_contact_request() under the row lock. Read by its '
  'holder through matching.read_own_counters(); no right to any member, agent nor admin. No amount '
  '(D78).';

-- 7. End-state assertions ------------------------------------------------------------------------------

do $$
declare
  v_bad  text;
begin
  -- 1.: the column, its CHECK, its write-once trigger
  if not exists (select 1 from pg_catalog.pg_attribute
                  where attrelid = 'matching.introductions'::regclass
                    and attname = 'withdrawn_by_side' and not attisdropped
                    and atttypid = 'matching.party_side'::regtype)
     or not exists (select 1 from pg_catalog.pg_constraint
                     where conrelid = 'matching.introductions'::regclass
                       and conname = 'introductions_withdrawn_side' and contype = 'c')
     or not exists (select 1 from pg_catalog.pg_trigger
                     where tgrelid = 'matching.introductions'::regclass
                       and tgname = 'introductions_withdrawn_side_write_once'
                       and tgfoid = 'matching.assert_withdrawn_side_write_once()'::regprocedure) then
    raise exception 'withdrawn_by_side, its CHECK or its write-once trigger is missing (0420 §1)';
  end if;

  -- 4.: each counter fired by its side's acceptance, definer of influx_intro_owner, no EXECUTE
  select string_agg(t.tgname, ', ') into v_bad
    from pg_catalog.pg_trigger t
    join pg_catalog.pg_proc p on p.oid = t.tgfoid
   where t.tgrelid = 'matching.introductions'::regclass
     and t.tgname in ('introductions_count_application', 'introductions_count_contact_request')
     and (not p.prosecdef
          or pg_catalog.pg_get_userbyid(p.proowner) <> 'influx_intro_owner'
          or p.proconfig is distinct from array['search_path=""']
          or not exists (select 1 from pg_catalog.unnest(t.tgattr::smallint[]) a
                          join pg_catalog.pg_attribute at
                            on at.attrelid = t.tgrelid and at.attnum = a
                         where at.attname = case t.tgname
                                              when 'introductions_count_application'
                                                then 'creator_accepted_at'
                                              else 'advertiser_accepted_at' end)
          or exists (select 1 from pg_catalog.pg_roles r
                      where r.rolname in ('anon', 'authenticated', 'service_role', 'influx_app',
                                          'influx_advertiser', 'influx_creator', 'influx_agent',
                                          'influx_admin', 'influx_worker')
                        and pg_catalog.has_function_privilege(r.oid, p.oid, 'EXECUTE')));
  if v_bad is not null
     or (select count(*) from pg_catalog.pg_trigger
          where tgrelid = 'matching.introductions'::regclass
            and tgname in ('introductions_count_application',
                           'introductions_count_contact_request')) <> 2 then
    raise exception 'a counter of 0420 §4 is not as written: %', coalesce(v_bad, 'missing');
  end if;

  -- 5.: the three recreated definers kept by influx_intro_owner, search_path empty
  select string_agg(p.oid::regprocedure::text, ', ') into v_bad
    from pg_catalog.pg_proc p
   where p.oid in ('matching.open_member_introduction(uuid,identity.account_role,matching.introduction_origin,uuid,uuid,text,text,text,boolean,boolean,jsonb)'::regprocedure,
                   'matching.withdraw_introduction(uuid)'::regprocedure,
                   'matching.introductions_of(uuid,matching.party_side,uuid)'::regprocedure)
     and (not p.prosecdef or pg_catalog.pg_get_userbyid(p.proowner) <> 'influx_intro_owner'
          or p.proconfig is distinct from array['search_path=""']);
  if v_bad is not null then
    raise exception 'a function of 0420 §5 is not a definer of influx_intro_owner: %', v_bad;
  end if;

  -- D78: still no amount, rate nor currency on an introduction
  select string_agg(attname, ', ') into v_bad
    from pg_catalog.pg_attribute
   where attrelid = 'matching.introductions'::regclass and attnum > 0 and not attisdropped
     and (attname like '%amount%' or attname like '%currency%' or attname like '%rate%'
          or attname like '%budget%');
  if v_bad is not null then
    raise exception 'a column of amount, rate or currency exists (D78): %', v_bad;
  end if;
end
$$;
