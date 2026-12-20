-- =============================================================================
-- 0402_matching_submissions_and_caps
-- -----------------------------------------------------------------------------
-- Lot 4 / L4A, line 02 (jalons/l4a/02.md; jalons/l4a/modele.md §3, §4, §6, §9, which PREVAILS for
-- every name; 04 §5.6 « interest_submissions », « application_drafts », « application_quotas »,
-- amended by this line; 11 RG47, RG52, RG62, RG65 to RG70; 03 P7). What each party wrote to ask for
-- an introduction, the draft of an application, and the caps of the applications, without any
-- gesture: the doors come with 0407 (open, withdraw), the purge of the drafts with L4B. Signalled
-- I-4 (03): GRANTs by column to the creator and to influx_intro_owner, policies, one SECURITY
-- DEFINER trigger owned by influx_intro_owner, one column added to campaigns.campaigns and the
-- freeze of a campaign recreated.
--
-- 1. Six keys of backoffice.operational_settings (modele §9, D113; the closed list recreated, motif
--    0314): application_max_active_per_creator 10 (P1), application_max_new_per_creator_24h 5 (P2),
--    application_max_per_creator_campaign 2 (RG67), application_max_active_per_campaign 30 (P3 when
--    max_applications is null), proposal_max_creators_per_batch 20, proposal_max_per_agent_day 60.
-- 2. The type matching.submission_kind (brand_contact_request, creator_application).
-- 3. campaigns.campaigns.active_applications_count (P3), written by the counter only: the freeze
--    (guard_campaign_member_write) lets influx_intro_owner change that column and nothing else, and
--    the touch of updated_at skips a change of the counter (an application never moves the date a
--    brand reads, 03 C(18)).
-- 4. matching.application_quotas (P1, P2): one row per creator, the active applications and the
--    instants of the submissions of the last 24 hours, pruned in the same UPDATE (modele §9).
-- 5. matching.interest_submissions and matching.interest_submission_formats (04 §5.6, modele §4,
--    §6): one row per party per introduction, append-only, WITHOUT any rate nor currency (D78); the
--    application carries its campaign and its attempt (1 or 2, RG67).
-- 6. matching.application_drafts and matching.application_draft_formats (04 §5.6, 11 RG52): the
--    draft of an application, the creator's alone; never a queue entry, never counted.
-- 7. Rights (modele §3, §12 avis 2): RLS enabled and forced on the five tables; NO member right on
--    a submission nor its formats (a restrictive policy, motif 0401: the member reads its own through
--    read_own_introductions(), 0408, EC-L4A-02-8); the creator reads and writes its own drafts; NO
--    agent nor admin right (the texts come through the claim, 0409); influx_intro_owner reads the
--    four application keys, writes the quotas and the counter of a campaign.
-- 8. The counter matching.count_application() (modele §9, 11 RG62, RG65, RG70): AFTER INSERT OR
--    UPDATE OF status, identity_revealed_at on matching.introductions, SECURITY DEFINER owned by
--    influx_intro_owner, reading NEW and OLD only. An application counts while it is pending_review,
--    in_review or approved and not revealed; its birth passes three conditional UPDATEs under the
--    row lock (P1, P2 on the creator's quota, P3 on the campaign), never a count(*) beforehand; a cap
--    reached raises 23514 application_cap_reached with the key in DETAIL (the door 0407 turns it into
--    a refusal and writes introduction.cap_reached); leaving the counted states gives the place back.
--    A proposal (RG70) and a contact request count nothing.
-- 9. The counters taken up from the existing introductions (none in production at 0402).
--
-- RIGHTS (03 I-4, signalled): USAGE on matching to influx_creator; SELECT, INSERT, UPDATE by column
-- and DELETE on application_drafts and application_draft_formats to influx_creator (own rows);
-- nothing to influx_advertiser (L3E-T6 unchanged: a brand holds no right on a table of matching); influx_intro_owner: USAGE on matching, campaigns, backoffice, SELECT (key, value) on
-- backoffice.operational_settings (four keys), SELECT (id, max_applications,
-- active_applications_count) and UPDATE (active_applications_count) on campaigns.campaigns, SELECT,
-- INSERT, UPDATE on matching.application_quotas; nothing to influx_agent nor influx_admin; nothing on
-- the five tables of 0401; nothing on billing.commission_rates (CLAUDE.md §2, D48, D78).
--
-- Not here: the doors (0407: who submits, the formats within the deliverables and the profile, the
-- campaign open, the proposals and their caps), the read of a submission by the other party (L4D),
-- the read of the counters by a member (L4B), the purge of the drafts (L4B), export and erasure
-- (0411).
--
-- EC-L4A-02 (micro-gaps, the safest choice):
--   EC-L4A-02-1  no CHECK binds a counter to its cap: an administrator may lower max_applications
--                or a key below the counter (RG65, a cap lowered closes the applications, it does
--                not expel one); the cap is the conditional UPDATE under the row lock (modele §9),
--                the counters never below zero (CHECK).
--   EC-L4A-02-2  application_drafts.expires_at and its retention key are left to the purge (L4B),
--                which owns the 30 days of 04 §5.6; a draft is deleted by its author meanwhile.
--   EC-L4A-02-3  the pitch of a submission is 120 to 2 000 trimmed characters for both kinds (04
--                §5.6); the concept, accepts_gift and available_on_period belong to an application
--                only (11 RG47), available_on_period true (the box is required).
--   EC-L4A-02-4  attempt 2 requires attempt 1 refused by INFLUXX with a correctable reason (RG67);
--                a withdrawn or expired attempt opens no second one; the campaign open is the door's.
--   EC-L4A-02-5  proposal_quotas and the two proposal caps (20 per batch, 60 per agent and day) are
--                the door of the proposals' (0407): the keys are loaded here, the counter is not.
--   EC-L4A-02-6  a creator may draft on any campaign id the foreign key knows; the route of L4B
--                serves the drafts of visible campaigns only.
--   EC-L4A-02-7  the ranges of the six keys: 1 to 100 (P1, P2, batch), 1 to 2 (attempts), 1 to 200
--                (P3, as max_applications), 1 to 1 000 (proposals per agent and day).
--   EC-L4A-02-8  « RLS to the author » (modele §3) read as the projection: a member reads its own
--                submission through read_own_introductions() (0408, « sa soumission »), never the
--                table, like the introductions (0401); the drafts alone are read and written by RLS.
--
-- ROLLBACK (before any submission exists): drop trigger introductions_count_application on
-- matching.introductions; drop function matching.count_application(); drop table
-- matching.application_draft_formats, matching.application_drafts,
-- matching.interest_submission_formats, matching.interest_submissions, matching.application_quotas;
-- drop function matching.check_submission_write(), matching.guard_submission_write(),
-- matching.check_offered_format(); drop type matching.submission_kind; recreate
-- campaigns.guard_campaign_member_write() and the trigger campaigns_touch_updated_at as in 0339 and
-- 0303; alter table campaigns.campaigns drop column active_applications_count; delete the six keys
-- and recreate operational_settings_key_closed as in 0314; revoke what §7 grants.
-- =============================================================================

-- 1. The six keys of the caps (modele §9, D113; motif 0314) ------------------------------------------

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
    'proposal_max_creators_per_batch', 'proposal_max_per_agent_day'));

-- EC-L3C-02-4 (0307): a whole JSON number in its range; CASE keeps the cast behind the type test
do $$
declare
  k record;
begin
  for k in select * from (values ('application_max_active_per_creator', 100),
                                 ('application_max_new_per_creator_24h', 100),
                                 ('application_max_per_creator_campaign', 2),
                                 ('application_max_active_per_campaign', 200),
                                 ('proposal_max_creators_per_batch', 100),
                                 ('proposal_max_per_agent_day', 1000)) as v (key, upper_bound)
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
values ('application_max_active_per_creator', '10'::jsonb),
       ('application_max_new_per_creator_24h', '5'::jsonb),
       ('application_max_per_creator_campaign', '2'::jsonb),
       ('application_max_active_per_campaign', '30'::jsonb),
       ('proposal_max_creators_per_batch', '20'::jsonb),
       ('proposal_max_per_agent_day', '60'::jsonb)
on conflict (key) do nothing;

comment on column backoffice.operational_settings.key is
  'Closed list (operational_settings_key_closed), each key a whole number in the range of its own '
  'CHECK operational_settings_<key>, its meaning commented by the migration that added it (0206, '
  '0221, 0230, 0232, 0242, 0307, 0314). From 0402 (l4a/modele.md §9, D113): '
  'application_max_active_per_creator (1 to 100, P1, the active applications of a creator), '
  'application_max_new_per_creator_24h (1 to 100, P2, its new applications on 24 h sliding), '
  'application_max_per_creator_campaign (1 to 2, the attempts on one campaign, RG67), '
  'application_max_active_per_campaign (1 to 200, P3 when max_applications is null), '
  'proposal_max_creators_per_batch (1 to 100) and proposal_max_per_agent_day (1 to 1000), the caps '
  'of the proposals (0407).';

-- 2. The kind of a submission -----------------------------------------------------------------------

do $$
begin
  if not exists (select 1 from pg_catalog.pg_type t
                   join pg_catalog.pg_namespace n on n.oid = t.typnamespace
                  where n.nspname = 'matching' and t.typname = 'submission_kind') then
    create type matching.submission_kind as enum ('brand_contact_request', 'creator_application');
  end if;
end
$$;

comment on type matching.submission_kind is
  'What a party wrote to ask for an introduction (04 §5.6, modele §4): the contact request of a '
  'brand or the application of a creator; both may hang on the same introduction.';

-- 3. The counter of a campaign (P3) -------------------------------------------------------------------

alter table campaigns.campaigns
  add column if not exists active_applications_count integer not null default 0;

alter table campaigns.campaigns
  drop constraint if exists campaigns_active_applications_count_nonnegative;
alter table campaigns.campaigns
  add constraint campaigns_active_applications_count_nonnegative
      check (active_applications_count >= 0);

comment on column campaigns.campaigns.active_applications_count is
  'P3 (0402, l4a/modele.md §9, 11 RG62, RG65): the applications of this campaign pending_review, '
  'in_review or approved and not revealed. Written by matching.count_application() alone '
  '(influx_intro_owner), under the row lock, against max_applications or else '
  'application_max_active_per_campaign; never read by a member at 0402 (L4B).';

-- the counter never moves the date a brand reads (03 C(18): an unvalidated application is not seen)
drop trigger if exists campaigns_touch_updated_at on campaigns.campaigns;
create trigger campaigns_touch_updated_at
  before update on campaigns.campaigns
  for each row
  when (old.active_applications_count is not distinct from new.active_applications_count)
  execute function influx.touch_updated_at();

-- The freeze, recreated from 0339: one branch more, influx_intro_owner writes the counter of a
-- campaign and nothing else, whatever its state (a place given back on a closed campaign included).
-- Every other line as in 0339.

create or replace function campaigns.guard_campaign_member_write()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_role         text := current_user;
  v_campaign     uuid;
  v_status       text;
  v_next         text;
  v_withdrawing  boolean := false;
  v_allowed      boolean;
begin
  -- free: the erasure (0306) and the migration role (every role outside influx_%)
  if v_role = 'influx_privacy_definer' or v_role not like 'influx\_%' then
    if tg_op = 'DELETE' then
      return old;
    end if;
    return new;
  end if;

  -- 0402: the counter of the applications (matching.count_application()), that column alone; the
  -- stored generated column is null in NEW before the row is written, and follows owner_agent_id
  if v_role = 'influx_intro_owner' then
    if tg_table_name = 'campaigns' and tg_op = 'UPDATE'
       and (pg_catalog.to_jsonb(new) - 'active_applications_count' - 'owner_agent_is_internal')
           = (pg_catalog.to_jsonb(old) - 'active_applications_count' - 'owner_agent_is_internal') then
      return new;
    end if;
    raise exception 'campaign_not_editable'
      using errcode = 'object_not_in_prerequisite_state', detail = 'campaign_not_editable';
  end if;

  if tg_table_name = 'campaigns' then
    -- D99 (0339): a withdrawn campaign is written by nobody but the erasure
    if old.withdrawn_at is not null then
      raise exception 'campaign_not_editable'
        using errcode = 'object_not_in_prerequisite_state', detail = 'campaign_not_editable';
    end if;
    -- a BEFORE ROW trigger sees the latest version of the row it updates: its FORMER state
    v_status      := old.status::text;
    v_next        := new.status::text;
    v_withdrawing := new.withdrawn_at is not null;
  else
    if tg_op = 'DELETE' then
      v_campaign := old.campaign_id;
    else
      v_campaign := new.campaign_id;
    end if;
    -- FOR SHARE: a decision waits for this write, or this write waits for the decision. No row
    -- (a campaign not seen, a withdrawn one included): the policy of the table refuses it.
    select c.status::text into v_status
      from campaigns.campaigns c
     where c.id = v_campaign
       for share of c;
    v_next := v_status;  -- a list row moves no state
  end if;

  -- D99 (0339): the withdrawal is the brand's door's alone, of a draft, rejected or pending_review
  -- campaign, and moves no state
  if v_withdrawing
     and (v_role <> 'influx_campaign_definer' or v_next is distinct from v_status
          or v_status not in ('draft', 'rejected', 'pending_review')) then
    raise exception 'campaign_not_editable'
      using errcode = 'object_not_in_prerequisite_state', detail = 'campaign_not_editable';
  end if;

  if v_status is null and v_role in ('influx_advertiser', 'influx_campaign_definer',
                                     'influx_campaign_review_definer') then
    v_allowed := true;  -- the policy decides (0303)
  else
    v_allowed := case v_role
      -- the brand writes its draft or its rejected campaign (RG7, Q1)
      when 'influx_advertiser' then
        v_status in ('draft', 'rejected')
      -- the brand's doors: the submission (0305) and the brand's passages (0309); from draft or
      -- rejected, pending_review only (a member door never writes published but by a resumption);
      -- the withdrawal of a submitted campaign, its state kept (0339)
      when 'influx_campaign_definer' then
        (v_status in ('draft', 'rejected') and v_next in (v_status, 'pending_review'))
        or (tg_table_name = 'campaigns'
            and ((v_status, v_next) in (('published', 'paused'), ('paused', 'published'),
                                        ('published', 'closed'), ('paused', 'closed'))))
        or (v_withdrawing and v_status = 'pending_review')
      -- INFLUX: the decisions (0308), the agent's passages and corrections (0309)
      when 'influx_campaign_review_definer' then
        (v_next = v_status and v_status in ('draft', 'rejected', 'pending_review'))
        or (tg_table_name = 'campaigns'
            and ((v_status, v_next) in (('pending_review', 'published'),
                                        ('pending_review', 'rejected'),
                                        ('published', 'paused'), ('paused', 'published'),
                                        ('published', 'closed'), ('paused', 'closed'))))
      -- the automatic closure (RG9, 0309)
      when 'influx_maintenance_definer' then
        tg_table_name = 'campaigns' and v_next = 'closed' and v_status in ('published', 'paused')
      else false
    end;
  end if;

  if not coalesce(v_allowed, false) then
    raise exception 'campaign_not_editable'
      using errcode = 'object_not_in_prerequisite_state', detail = 'campaign_not_editable';
  end if;

  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end
$$;

comment on function campaigns.guard_campaign_member_write() is
  'modele §7, L3BS-2 (0307, recreated by 0309, 0339 and 0402): BEFORE trigger on a campaign and its '
  'nine lists, a CLOSED list of roles: influx_advertiser (draft, rejected), influx_campaign_definer '
  '(the same, leaving them for pending_review only, the brand''s passages, and the withdrawal of a '
  'draft, rejected or pending_review campaign, its state kept), influx_campaign_review_definer (the '
  'agent''s passages; a write in draft, rejected, pending_review), influx_maintenance_definer (-> '
  'closed), influx_intro_owner (active_applications_count of a campaign and nothing else, 0402); a '
  'withdrawn campaign written by none of them (D99); influx_privacy_definer and the migration role '
  'free; anything else 55000 campaign_not_editable. SECURITY INVOKER.';

revoke all on function campaigns.guard_campaign_member_write()
  from public, anon, authenticated, service_role;

-- 4. The quota of a creator (P1, P2) --------------------------------------------------------------------

create table if not exists matching.application_quotas (
  creator_account_id         uuid         not null primary key references identity.accounts (id),
  active_applications_count  integer      not null default 0,
  recent_submitted_at        timestamptz[] not null default '{}',
  updated_at                 timestamptz  not null default now(),
  constraint application_quotas_active_nonnegative check (active_applications_count >= 0),
  constraint application_quotas_recent_bounded check (cardinality(recent_submitted_at) <= 100)
);

comment on table matching.application_quotas is
  'P1 and P2 (0402, l4a/modele.md §9, 11 RG62 to RG64): one row per creator who applied. '
  'active_applications_count, its applications pending_review, in_review or approved and not '
  'revealed; recent_submitted_at, the instants of its applications of the last 24 hours, pruned in '
  'the UPDATE that adds one. Written by matching.count_application() alone (influx_intro_owner), '
  'never by a member nor an agent; applications_today_count, counted_on and max_active_applications '
  'of 04 are abandoned (modele §9).';

-- 5. The submissions (04 §5.6, modele §4, §6) -----------------------------------------------------------

create table if not exists matching.interest_submissions (
  id                       uuid         not null default gen_random_uuid() primary key,
  introduction_id          uuid         not null references matching.introductions (id),
  submitted_by_account_id  uuid         not null references identity.accounts (id),
  submitted_by_role        identity.account_role not null,
  kind                     matching.submission_kind not null,
  campaign_id              uuid         references campaigns.campaigns (id),
  attempt_no               smallint,
  pitch                    text,
  concept                  text,
  accepts_gift             boolean,
  available_on_period      boolean,
  terms_version_id         uuid         not null references identity.terms_versions (id),
  created_at               timestamptz  not null default now(),
  erased_at                timestamptz,
  constraint interest_submissions_one_per_kind unique (introduction_id, kind),
  constraint interest_submissions_one_attempt unique (submitted_by_account_id, campaign_id, attempt_no),
  constraint interest_submissions_role_of_kind check (
    (kind = 'creator_application' and submitted_by_role = 'creator')
    or (kind = 'brand_contact_request' and submitted_by_role = 'advertiser')),
  constraint interest_submissions_application_fields check (
    case when kind = 'creator_application'
         then campaign_id is not null and attempt_no in (1, 2)
              and available_on_period is true
         else campaign_id is null and attempt_no is null and concept is null
              and accepts_gift is null and available_on_period is null
    end),
  constraint interest_submissions_pitch check (
    case when erased_at is null
         then pitch is not null and length(btrim(pitch)) between 120 and 2000
         else pitch is null and concept is null
    end),
  constraint interest_submissions_concept check (concept is null or length(concept) <= 1000)
);

create index if not exists interest_submissions_author_idx
  on matching.interest_submissions (submitted_by_account_id);

comment on table matching.interest_submissions is
  'What each party wrote to ask for an introduction (0402, 04 §5.6 amended, l4a/modele.md §4, §6): '
  'one row per party per introduction (unique (introduction_id, kind)); the application of a '
  'creator and the contact request of a brand may hang on the SAME introduction, whose origin stays '
  'the first one (11 RG82). Append-only: only the erasure empties the texts (erased_at, 0411). NO '
  'rate nor currency (D78). An application carries its campaign and its attempt (1, or 2 after a '
  'correctable refusal, RG67). Read by its author (RLS); the agents read it through the claim (0409).';

create table if not exists matching.interest_submission_formats (
  submission_id  uuid  not null references matching.interest_submissions (id),
  network_code   text  not null references reference.networks (code),
  format_code    text  not null references reference.formats (code),
  primary key (submission_id, network_code, format_code)
);

comment on table matching.interest_submission_formats is
  'The formats offered by a submission (0402, 04 §5.6; replaces application_formats): a format of '
  'its network, or a ugc_* format with any network (motif campaign_deliverables). Append-only, read '
  'by the author of the submission.';

-- 6. The drafts (04 §5.6 amended, 11 RG52) --------------------------------------------------------------

create table if not exists matching.application_drafts (
  creator_account_id   uuid         not null references identity.accounts (id),
  campaign_id          uuid         not null references campaigns.campaigns (id),
  pitch                text,
  concept              text,
  accepts_gift         boolean,
  available_on_period  boolean,
  created_at           timestamptz  not null default now(),
  updated_at           timestamptz  not null default now(),
  primary key (creator_account_id, campaign_id),
  constraint application_drafts_pitch check (pitch is null or length(pitch) <= 2000),
  constraint application_drafts_concept check (concept is null or length(concept) <= 1000)
);

create index if not exists application_drafts_campaign_idx
  on matching.application_drafts (campaign_id);

comment on table matching.application_drafts is
  'The draft of an application (0402, 04 §5.6 amended, 11 RG52): no lower bound, an incomplete '
  'draft is its purpose; NOT an introduction, so never claimed, decided nor counted. The creator''s '
  'alone (GRANT to influx_creator, own rows), no agent right. No rate nor currency (D78). Deleted by '
  'its author; the purge at the closure of the campaign or after inactivity comes with L4B.';

create table if not exists matching.application_draft_formats (
  creator_account_id  uuid  not null,
  campaign_id         uuid  not null,
  network_code        text  not null references reference.networks (code),
  format_code         text  not null references reference.formats (code),
  primary key (creator_account_id, campaign_id, network_code, format_code),
  constraint application_draft_formats_draft_fk foreign key (creator_account_id, campaign_id)
    references matching.application_drafts (creator_account_id, campaign_id) on delete cascade
);

comment on table matching.application_draft_formats is
  'The formats preselected in a draft (0402, 11 RG52): deleted with it; the creator''s alone.';

-- 6.1 A format of its network, or a ugc_* format with any network (motif 0303 deliverable_format)

create or replace function matching.check_offered_format()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_network  text;
begin
  select f.network_code into v_network
    from reference.formats f
   where f.code = new.format_code;
  -- an unknown format is the foreign key's
  if v_network is not null and v_network <> new.network_code then
    raise exception 'offered_format'
      using errcode = 'check_violation', detail = 'offered_format';
  end if;
  return new;
end
$$;

comment on function matching.check_offered_format() is
  '0402: BEFORE INSERT OR UPDATE on the formats of a submission or of a draft, a format of its '
  'network or a ugc_* format with any network; 23514 offered_format. SECURITY INVOKER, reads '
  'reference.formats.';

revoke all on function matching.check_offered_format() from public, anon, authenticated, service_role;

-- 6.2 The birth of a submission: its party, its campaign, its attempt (modele §4, §9, 11 RG67)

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
    if new.attempt_no > v_attempts then
      raise exception 'application_attempt'
        using errcode = 'check_violation', detail = 'application_max_per_creator_campaign';
    end if;
    -- RG67: a second and last application after a refusal by INFLUXX with a correctable reason
    if new.attempt_no = 2
       and not exists (select 1
                         from matching.interest_submissions s
                         join matching.introductions i on i.id = s.introduction_id
                         join matching.rejection_reasons r on r.code = i.rejection_reason_code
                        where s.submitted_by_account_id = new.submitted_by_account_id
                          and s.campaign_id = new.campaign_id
                          and s.kind = 'creator_application'
                          and s.attempt_no = 1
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
  '0402 (l4a/modele.md §4, §9, 11 RG67): BEFORE INSERT on interest_submissions. created_at now() '
  'and erased_at null for an influx_% role; the author is the party of the kind (the advertiser of '
  'the introduction for a contact request, its creator for an application, on its campaign), else '
  '23514 submission_party; an application attempt within application_max_per_creator_campaign, the '
  'second after a refusal by INFLUXX with a correctable reason, else 23514 application_attempt. '
  'SECURITY INVOKER: its caller reads the introduction (the door 0407).';

revoke all on function matching.check_submission_write() from public, anon, authenticated, service_role;

-- 6.3 Append-only: the erasure alone empties the texts (modele §11)

create or replace function matching.guard_submission_write()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_role  text := current_user;
begin
  -- nested: a field of the submission is resolved on a row of its formats otherwise (42703)
  if tg_table_name = 'interest_submissions' and tg_op = 'UPDATE'
     and (v_role = 'influx_privacy_definer' or v_role not like 'influx\_%') then
    if old.erased_at is null and new.erased_at is not null
       and new.pitch is null and new.concept is null
       and (pg_catalog.to_jsonb(new) - array['pitch', 'concept', 'erased_at'])
           = (pg_catalog.to_jsonb(old) - array['pitch', 'concept', 'erased_at']) then
      return new;
    end if;
  end if;
  -- the migration role deletes a fixture or rolls back
  if v_role not like 'influx\_%' and tg_op = 'DELETE' then
    return old;
  end if;
  raise exception 'submission_append_only'
    using errcode = 'object_not_in_prerequisite_state', detail = 'submission_append_only';
end
$$;

comment on function matching.guard_submission_write() is
  '0402 (04 §5.6, l4a/modele.md §11): BEFORE UPDATE OR DELETE on interest_submissions and its '
  'formats, append-only. One UPDATE only: the erasure (influx_privacy_definer, or the migration '
  'role) empties pitch and concept and stamps erased_at, nothing else; a DELETE by the migration '
  'role only; anything else 55000 submission_append_only. SECURITY INVOKER, reads nothing.';

revoke all on function matching.guard_submission_write() from public, anon, authenticated, service_role;

drop trigger if exists interest_submissions_check_write on matching.interest_submissions;
create trigger interest_submissions_check_write
  before insert on matching.interest_submissions
  for each row execute function matching.check_submission_write();

drop trigger if exists interest_submissions_append_only on matching.interest_submissions;
create trigger interest_submissions_append_only
  before update or delete on matching.interest_submissions
  for each row execute function matching.guard_submission_write();

drop trigger if exists interest_submission_formats_append_only on matching.interest_submission_formats;
create trigger interest_submission_formats_append_only
  before update or delete on matching.interest_submission_formats
  for each row execute function matching.guard_submission_write();

drop trigger if exists interest_submission_formats_check_format on matching.interest_submission_formats;
create trigger interest_submission_formats_check_format
  before insert or update on matching.interest_submission_formats
  for each row execute function matching.check_offered_format();

drop trigger if exists application_draft_formats_check_format on matching.application_draft_formats;
create trigger application_draft_formats_check_format
  before insert or update on matching.application_draft_formats
  for each row execute function matching.check_offered_format();

drop trigger if exists application_drafts_touch_updated_at on matching.application_drafts;
create trigger application_drafts_touch_updated_at
  before update on matching.application_drafts
  for each row execute function influx.touch_updated_at();

-- 7. Rights (modele §3, §12 avis 2) ---------------------------------------------------------------------

do $$
declare
  v_table text;
begin
  foreach v_table in array array['application_quotas', 'interest_submissions',
                                 'interest_submission_formats', 'application_drafts',
                                 'application_draft_formats'] loop
    execute format('alter table matching.%I enable row level security', v_table);
    execute format('alter table matching.%I force row level security', v_table);
    execute format('revoke all on matching.%I from public, anon, authenticated, service_role, '
                   'influx_app, influx_advertiser, influx_creator, influx_agent, influx_admin, '
                   'influx_intro_owner', v_table);
  end loop;
end
$$;

grant usage on schema matching to influx_creator;

-- 7.1 No member right on a submission nor its formats (EC-L4A-02-8, motif 0401): the member reads its
--     own through read_own_introductions() (0408); the restrictive policy holds even if a GRANT slips.
do $$
declare
  v_table text;
begin
  foreach v_table in array array['interest_submissions', 'interest_submission_formats'] loop
    execute format('drop policy if exists %I on matching.%I', v_table || '_no_member_access', v_table);
    execute format('create policy %I on matching.%I as restrictive for all '
                   'to influx_advertiser, influx_creator using (false) with check (false)',
                   v_table || '_no_member_access', v_table);
  end loop;
end
$$;

-- 7.2 The creator's drafts, its alone (04 §5.6: no agent right)
grant select (creator_account_id, campaign_id, pitch, concept, accepts_gift, available_on_period,
              created_at, updated_at),
      insert (creator_account_id, campaign_id, pitch, concept, accepts_gift, available_on_period),
      update (pitch, concept, accepts_gift, available_on_period),
      delete
   on matching.application_drafts to influx_creator;
drop policy if exists application_drafts_creator_own on matching.application_drafts;
create policy application_drafts_creator_own on matching.application_drafts
  for all to influx_creator
  using (creator_account_id = (select influx.current_account_id()))
  with check (creator_account_id = (select influx.current_account_id()));

grant select (creator_account_id, campaign_id, network_code, format_code),
      insert (creator_account_id, campaign_id, network_code, format_code),
      delete
   on matching.application_draft_formats to influx_creator;
drop policy if exists application_draft_formats_creator_own on matching.application_draft_formats;
create policy application_draft_formats_creator_own on matching.application_draft_formats
  for all to influx_creator
  using (creator_account_id = (select influx.current_account_id()))
  with check (creator_account_id = (select influx.current_account_id()));

-- 7.3 What the counter reads and writes, as influx_intro_owner (03 P7 rule 5)
grant usage on schema matching, campaigns, backoffice to influx_intro_owner;

grant select (key, value) on backoffice.operational_settings to influx_intro_owner;
drop policy if exists operational_settings_intro_owner_select on backoffice.operational_settings;
create policy operational_settings_intro_owner_select on backoffice.operational_settings
  for select to influx_intro_owner
  using (key in ('application_max_active_per_creator', 'application_max_new_per_creator_24h',
                 'application_max_per_creator_campaign', 'application_max_active_per_campaign'));

grant select (id, max_applications, active_applications_count),
      update (active_applications_count)
   on campaigns.campaigns to influx_intro_owner;
drop policy if exists campaigns_intro_owner_select on campaigns.campaigns;
create policy campaigns_intro_owner_select on campaigns.campaigns
  for select to influx_intro_owner
  using (true);
drop policy if exists campaigns_intro_owner_update on campaigns.campaigns;
create policy campaigns_intro_owner_update on campaigns.campaigns
  for update to influx_intro_owner
  using (true) with check (true);

grant select (creator_account_id, active_applications_count, recent_submitted_at),
      insert (creator_account_id),
      update (active_applications_count, recent_submitted_at, updated_at)
   on matching.application_quotas to influx_intro_owner;
drop policy if exists application_quotas_intro_owner_select on matching.application_quotas;
create policy application_quotas_intro_owner_select on matching.application_quotas
  for select to influx_intro_owner
  using (true);
drop policy if exists application_quotas_intro_owner_insert on matching.application_quotas;
create policy application_quotas_intro_owner_insert on matching.application_quotas
  for insert to influx_intro_owner
  with check (true);
drop policy if exists application_quotas_intro_owner_update on matching.application_quotas;
create policy application_quotas_intro_owner_update on matching.application_quotas
  for update to influx_intro_owner
  using (true) with check (true);

-- 8. The counter (modele §9, 11 RG62, RG65, RG70) -------------------------------------------------------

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
  -- 11 RG62, RG70: an application counts while it waits, is examined or approved, not revealed
  v_counts := new.origin = 'creator_application'
              and new.status in ('pending_review', 'in_review', 'approved')
              and new.identity_revealed_at is null;
  if tg_op = 'UPDATE' then
    v_counted := old.origin = 'creator_application'
                 and old.status in ('pending_review', 'in_review', 'approved')
                 and old.identity_revealed_at is null;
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

  update matching.application_quotas q
     set active_applications_count = q.active_applications_count + 1,
         recent_submitted_at = pg_catalog.array_append(
           array(select t from pg_catalog.unnest(q.recent_submitted_at) t
                  where t > pg_catalog.now() - interval '24 hours' order by t),
           new.created_at),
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
  -- of the introduction is not in its way)
  update campaigns.campaigns c
     set active_applications_count = c.active_applications_count + 1
   where c.id = new.campaign_id
     and c.active_applications_count < coalesce(c.max_applications::integer, v_campaign_max);
  if not found then
    raise exception 'application_cap_reached'
      using errcode = 'check_violation', detail = 'application_max_active_per_campaign';
  end if;

  return null;
end
$$;

comment on function matching.count_application() is
  '0402 (l4a/modele.md §9, 11 RG62, RG65, RG70): AFTER INSERT OR UPDATE OF status, '
  'identity_revealed_at on matching.introductions. An application counts while pending_review, '
  'in_review or approved and not revealed; a contact request and a proposal never. At its birth, '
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
  after insert or update of status, identity_revealed_at on matching.introductions
  for each row execute function matching.count_application();

-- 8.1 The counter to its owner (03 P7 rule 5, window of 0004 §9)
do $$
begin
  execute format('grant %I to %I with inherit false, set true', 'influx_intro_owner', current_user);
end
$$;
grant create on schema matching to influx_intro_owner;
alter function matching.count_application() owner to influx_intro_owner;
revoke create on schema matching from influx_intro_owner;
do $$
begin
  execute format('revoke %I from %I', 'influx_intro_owner', current_user);
end
$$;

-- 9. The counters taken up (the migration role, owner of the tables; none in production at 0402) -----

insert into matching.application_quotas (creator_account_id, active_applications_count,
                                         recent_submitted_at)
select i.creator_account_id,
       count(*) filter (where i.status in ('pending_review', 'in_review', 'approved')
                          and i.identity_revealed_at is null),
       coalesce(array_agg(i.created_at order by i.created_at)
                  filter (where i.created_at > now() - interval '24 hours'), '{}')
  from matching.introductions i
 where i.origin = 'creator_application'
 group by i.creator_account_id
on conflict (creator_account_id) do update
   set active_applications_count = excluded.active_applications_count,
       recent_submitted_at       = excluded.recent_submitted_at;

update campaigns.campaigns c
   set active_applications_count = coalesce(
         (select count(*) from matching.introductions i
           where i.campaign_id = c.id and i.origin = 'creator_application'
             and i.status in ('pending_review', 'in_review', 'approved')
             and i.identity_revealed_at is null), 0)
 where c.active_applications_count is distinct from coalesce(
         (select count(*) from matching.introductions i
           where i.campaign_id = c.id and i.origin = 'creator_application'
             and i.status in ('pending_review', 'in_review', 'approved')
             and i.identity_revealed_at is null), 0);

-- 10. End-state assertions ------------------------------------------------------------------------------

do $$
declare
  c_tables constant text[] := array['matching.application_quotas', 'matching.interest_submissions',
                                    'matching.interest_submission_formats',
                                    'matching.application_drafts',
                                    'matching.application_draft_formats'];
  v_bad    text;
begin
  -- RLS enabled and forced, a policy on each table
  select string_agg(t, ', ') into v_bad
    from pg_catalog.unnest(c_tables) t
   where not (select relrowsecurity and relforcerowsecurity from pg_catalog.pg_class
               where oid = t::regclass)
      or not exists (select 1 from pg_catalog.pg_policy po where po.polrelid = t::regclass);
  if v_bad is not null then
    raise exception 'RLS not forced, or no policy, on: %', v_bad;
  end if;

  -- D78: no amount, rate nor currency in a submission or a draft
  select string_agg(attrelid::regclass::text || '.' || attname, ', ') into v_bad
    from pg_catalog.pg_attribute
   where attrelid in ('matching.interest_submissions'::regclass, 'matching.application_drafts'::regclass)
     and attnum > 0 and not attisdropped
     and (attname like '%amount%' or attname like '%currency%' or attname like '%rate%'
          or attname like '%budget%');
  if v_bad is not null then
    raise exception 'a column of amount, rate or currency exists (D78): %', v_bad;
  end if;

  -- 04 §5.6: no agent nor admin right on the six tables of the line (the five, and the counter)
  select string_agg(ro.rolname || ' ' || t, ', ') into v_bad
    from pg_catalog.unnest(c_tables) t, pg_catalog.pg_roles ro
   where ro.rolname in ('influx_agent', 'influx_admin', 'influx_app', 'anon', 'authenticated',
                        'service_role')
     and (pg_catalog.has_table_privilege(ro.oid, t::regclass,
                                         'SELECT, INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER')
          or pg_catalog.has_any_column_privilege(ro.oid, t::regclass,
                                                 'SELECT, INSERT, UPDATE, REFERENCES'));
  if v_bad is not null then
    raise exception 'an agent, admin or Data API role holds a right on a table of 0402: %', v_bad;
  end if;

  -- the drafts: influx_creator alone among the members; the quotas: no member
  if pg_catalog.has_any_column_privilege('influx_advertiser', 'matching.application_drafts',
                                         'SELECT, INSERT, UPDATE, REFERENCES')
     or pg_catalog.has_any_column_privilege('influx_advertiser', 'matching.application_draft_formats',
                                            'SELECT, INSERT, UPDATE, REFERENCES')
     or pg_catalog.has_any_column_privilege('influx_advertiser', 'matching.application_quotas',
                                            'SELECT, INSERT, UPDATE, REFERENCES')
     or pg_catalog.has_any_column_privilege('influx_creator', 'matching.application_quotas',
                                            'SELECT, INSERT, UPDATE, REFERENCES')
     or exists (select 1 from pg_catalog.unnest(array['influx_advertiser', 'influx_creator']) r,
                       pg_catalog.unnest(array['matching.interest_submissions',
                                               'matching.interest_submission_formats']) t
                 where pg_catalog.has_table_privilege(r, t::regclass,
                                         'SELECT, INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER')
                    or pg_catalog.has_any_column_privilege(r, t::regclass,
                                                           'SELECT, INSERT, UPDATE, REFERENCES'))
     or pg_catalog.has_schema_privilege('influx_advertiser', 'matching', 'USAGE') then
    raise exception 'a member right beyond modele §3 on a table of 0402';
  end if;

  -- the counter: influx_intro_owner, definer, empty search_path, executed by nobody
  if not exists (select 1 from pg_catalog.pg_proc p
                  where p.oid = 'matching.count_application()'::regprocedure
                    and pg_catalog.pg_get_userbyid(p.proowner) = 'influx_intro_owner'
                    and p.prosecdef and p.proconfig = array['search_path=""']
                    and not exists (select 1 from pg_catalog.aclexplode(
                                      coalesce(p.proacl, pg_catalog.acldefault('f', p.proowner))) a
                                     where a.privilege_type = 'EXECUTE'
                                       and a.grantee <> p.proowner)) then
    raise exception 'matching.count_application() is not SECURITY DEFINER of influx_intro_owner, '
                    'executed by nobody';
  end if;

  -- influx_intro_owner: still NOLOGIN NOINHERIT, member of nothing, nothing on the tables of 0401
  if exists (select 1 from pg_catalog.pg_auth_members m
              where (m.roleid = 'influx_intro_owner'::regrole and (m.inherit_option or m.set_option))
                 or m.member = 'influx_intro_owner'::regrole)
     or exists (select 1 from pg_catalog.unnest(array['matching.reference_counters',
                                                      'matching.rejection_reasons',
                                                      'matching.decline_reasons',
                                                      'matching.introduction_transitions',
                                                      'matching.introductions']) t
                 where pg_catalog.has_table_privilege('influx_intro_owner', t::regclass,
                         'SELECT, INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER')
                    or pg_catalog.has_any_column_privilege('influx_intro_owner', t::regclass,
                         'SELECT, INSERT, UPDATE, REFERENCES')) then
    raise exception 'influx_intro_owner holds a membership or a right on a table of 0401';
  end if;

  -- the six keys
  if (select count(*) from backoffice.operational_settings
       where key in ('application_max_active_per_creator', 'application_max_new_per_creator_24h',
                     'application_max_per_creator_campaign', 'application_max_active_per_campaign',
                     'proposal_max_creators_per_batch', 'proposal_max_per_agent_day')) <> 6 then
    raise exception 'the six keys of modele §9 are missing';
  end if;
end
$$;
