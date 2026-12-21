-- =============================================================================
-- 0401_matching_introductions
-- -----------------------------------------------------------------------------
-- Lot 4 / L4A, line 01 (jalons/l4a/01.md; jalons/l4a/modele.md §1, §2, §3, §5, §11, §12, which
-- PREVAILS for every name; 04 §5.6 « matching.introductions », « rejection_reasons »,
-- « decline_reasons », « introduction_transitions », § « reference_counters », §10.5; 13 RG20 to
-- RG27, RG82 to RG87, RG99; 11 RG92; 03 §3.4, C(21c), P7). The introduction, its two lists of
-- reasons, its transitions and its queue, without any gesture: the cycle functions come with
-- 0407 to 0410, the submissions and the caps with 0402. Signalled I-4 (03): a new NOLOGIN role,
-- GRANTs by column, policies, two foreign keys on existing tables, 18 register codes.
--
-- 1. The role influx_intro_owner (03 P7, 04 §12.1 point 7, modele §12 avis 8): NOLOGIN NOINHERIT,
--    no member, owner of the cycle functions to come (0401 to 0410). It holds NOTHING at 0401.
-- 2. Four types: matching.introduction_origin, matching.introduction_status,
--    matching.expiry_reason (seven values, 11 écart 4), matching.party_side.
-- 3. matching.reference_counters (04 § reference_counters): the yearly counter of MER-YYYY-NNNNNN.
-- 4. matching.rejection_reasons (list A, 13 RG83, 11 RG92): ONE table, the scope in applies_to
--    (brand_contact_request, creator_application, party); declined_by_party, the refusal B marker.
-- 5. matching.decline_reasons (list B, 13 RG82 to RG87): the reason of a party that declines, never
--    told to the other party; a separate table, so no code of A can ever be a reason of B.
-- 6. matching.introduction_transitions: the eleven rows of 04 §5.6, the only legal state changes.
-- 7. matching.introductions (04 §5.6, amended by modele §2): the lock of motif 0215
--    (claimed_by_agent_id, claimed_at written once, claim_expires_at), sla_due_at NULL for a
--    proposal only, three generated measures, the active-pair unique index and the 04 §10.5
--    indexes; three invoker triggers (accounts and birth, write-once, transitions).
-- 8. Rights (modele §3, §12 avis 2): RLS enabled and forced on the five tables, a RESTRICTIVE
--    policy refuses every row to influx_advertiser and influx_creator; NO member right at all (their
--    read is the projection read_own_introductions(), 0408); influx_agent and influx_admin read in
--    aal2 the 26 queue columns of introductions (never the accounts, the campaign, the texts, the
--    terms ids nor the search) and the two lists; nothing on transitions nor counters; NO write to
--    any execution role (03 T18 h).
-- 9. The queue introductions and its SLA (modele §2, motif 0325, D39, D49); the 18 introduction.*
--    codes with their export_class (modele §11 prevails over 04 §4.3 for claimed, claim_*,
--    reviewed); the foreign keys introduction_id of backoffice.ownership_assignments and of
--    identity.terms_acceptances (modele §2, §5).
--
-- RIGHTS (03 I-4, signalled): USAGE on matching, SELECT (26 columns) on matching.introductions,
-- SELECT on matching.rejection_reasons and matching.decline_reasons to influx_agent and
-- influx_admin, with their aal2 policies; nothing else to any role; nothing on
-- billing.commission_rates (CLAUDE.md §2, D48, D78: no rate, no amount in the cycle).
--
-- Not here: submissions, drafts, caps (0402), deals (0403), conversations (0404, 0405), e-mails
-- (0406), the doors open / withdraw (0407), accept / decline / reveal (0408), the claim (0409), the
-- decision (0410), export and erasure (0411).
--
-- EC-L4A-01 (micro-gaps, the safest choice):
--   EC-L4A-01-1  rejection_reasons is ONE table with a scope column applies_to: the contact request
--                list (13 RG83), the application list (11 RG92, codes prefixed application_) and
--                declined_by_party (party, the refusal B marker); a refusal must carry a reason of
--                the origin of the introduction (trigger).
--   EC-L4A-01-2  budget_mismatch (13 RG83, « tarifs ») and application_rate_mismatch (11 RG92) are
--                loaded INACTIVE: D78 suspends any rate; they stay listed so the codes are reserved.
--   EC-L4A-01-3  other / application_other: not correctable, comment required (case by case is a
--                comment, never a silent reason, 13 RG86).
--   EC-L4A-01-4  origin_reason is NULL outside a proposal, and 10 to 1 000 trimmed characters on a
--                proposal; decline_comment 1 to 1 000 trimmed characters, only with a refusal B.
--   EC-L4A-01-5  a refusal B carries its four columns together (side, reason of list B, instant,
--                author); the reason active and of that side or of any side.
--   EC-L4A-01-6  a forced release keeps its reason in the register (motif 0215), no column here.
--   EC-L4A-01-7  write-once and transitions bind every role, the migration role included (a direct
--                UPDATE is refused, TM2.3); only the DELETE guard and the birth rules exempt the
--                roles outside influx_% (fixtures, rollback).
--   EC-L4A-01-8  an introduction may be born with the acceptance of its initiator (modele §4: a
--                submission is an acceptance), never revealed, claimed, decided nor closed.
--   EC-L4A-01-9  the owner and the lock remain writable after the reveal (reassignment, 13 RG47);
--                the state is frozen, the accounts and the countries are immutable.
--
-- ROLLBACK (before any introduction exists): alter table identity.terms_acceptances drop
-- constraint terms_acceptances_introduction_fk; alter table backoffice.ownership_assignments drop
-- constraint ownership_assignments_introduction_fk; delete from audit.event_types where code like
-- 'introduction.%' (no line written); delete from backoffice.sla_policies where queue_code =
-- 'introductions'; delete from backoffice.queues where code = 'introductions'; drop table
-- matching.introductions, matching.introduction_transitions, matching.decline_reasons,
-- matching.rejection_reasons, matching.reference_counters; drop function
-- matching.check_introduction_write(), matching.assert_reveal_is_write_once(),
-- matching.assert_status_transition(); drop type matching.party_side, matching.expiry_reason,
-- matching.introduction_status, matching.introduction_origin; revoke usage on schema matching from
-- influx_agent, influx_admin; drop role influx_intro_owner.
-- =============================================================================

-- 1. The owner of the cycle (03 P7 rule 5; motif 0210) ----------------------------------------------

set createrole_self_grant = '';

do $$
begin
  if not exists (select 1 from pg_catalog.pg_roles where rolname = 'influx_intro_owner') then
    create role influx_intro_owner with nologin noinherit;
  end if;
  alter role influx_intro_owner with nologin noinherit;
  if exists (select 1 from pg_catalog.pg_roles where rolname = 'influx_intro_owner' and rolsuper) then
    raise exception 'role influx_intro_owner is SUPERUSER: refuse to continue (03 P7)';
  end if;
  if exists (select 1 from pg_catalog.pg_roles where rolname = 'influx_intro_owner' and rolbypassrls) then
    alter role influx_intro_owner with nobypassrls;
  end if;
  if exists (select 1 from pg_catalog.pg_roles where rolname = 'influx_intro_owner' and rolreplication) then
    alter role influx_intro_owner with noreplication;
  end if;
  if exists (select 1 from pg_catalog.pg_roles where rolname = 'influx_intro_owner' and rolcreatedb) then
    alter role influx_intro_owner with nocreatedb;
  end if;
  if exists (select 1 from pg_catalog.pg_roles where rolname = 'influx_intro_owner' and rolcreaterole) then
    alter role influx_intro_owner with nocreaterole;
  end if;
end
$$;

reset createrole_self_grant;

comment on role influx_intro_owner is
  '0401 (03 P7, 04 §12.1 point 7, l4a/modele.md §12 avis 8): NOLOGIN NOINHERIT, no member; owner of '
  'the functions of 0401 to 0410 (cycle of an introduction, reveal_identity() without GRANT). No '
  'elevated operation.';

-- 2. Types (04 §5.6) ------------------------------------------------------------------------------------

do $$ begin
  create type matching.introduction_origin as enum
    ('brand_contact_request', 'creator_application', 'influx_proposal');
exception when duplicate_object then null; end $$;

do $$ begin
  create type matching.introduction_status as enum
    ('pending_review', 'in_review', 'approved', 'rejected', 'withdrawn', 'expired');
exception when duplicate_object then null; end $$;

-- 11 écart 4, RG77: the sub-reason of a closure without follow-up
do $$ begin
  create type matching.expiry_reason as enum
    ('campaign_closed', 'application_deadline_passed', 'advertiser_suspended',
     'creator_unavailable', 'no_advertiser_answer', 'no_creator_answer', 'no_answer_both_parties');
exception when duplicate_object then null; end $$;

do $$ begin
  create type matching.party_side as enum ('advertiser', 'creator');
exception when duplicate_object then null; end $$;

-- 3. The yearly counter of the references (04 § reference_counters) ---------------------------------

create table if not exists matching.reference_counters (
  year        integer  not null primary key,
  last_value  bigint   not null,

  constraint reference_counters_year check (year between 2000 and 9999),
  constraint reference_counters_last_value check (last_value between 0 and 999999)
);

comment on table matching.reference_counters is
  '0401 (04 § reference_counters): the last number given in a year to MER-YYYY-NNNNNN, incremented '
  'by UPDATE ... RETURNING under the row lock (never a count(*)). No execution role reads it.';

-- 4. List A: the typed reasons of a refusal by INFLUXX, and the refusal B marker -------------------

create table if not exists matching.rejection_reasons (
  code              text      not null primary key,
  label_key         text      not null unique,
  message_key       text      not null unique,
  applies_to        text      not null,
  is_correctable    boolean   not null,
  requires_comment  boolean   not null default false,
  position          smallint  not null unique,
  is_active         boolean   not null default true,

  constraint rejection_reasons_code check (code ~ '^[a-z][a-z_]{1,62}$'),
  constraint rejection_reasons_label_key check (label_key = 'reason.introduction.' || code),
  constraint rejection_reasons_message_key
    check (message_key = 'introductionDecision.reason.' || code),
  constraint rejection_reasons_applies_to
    check (applies_to in ('brand_contact_request', 'creator_application', 'party')),
  -- the refusal B marker is the single reason of a party, never correctable, never commented here
  constraint rejection_reasons_party_marker
    check ((applies_to = 'party') = (code = 'declined_by_party')),
  constraint rejection_reasons_party_shape
    check (applies_to <> 'party' or (not is_correctable and not requires_comment)),
  constraint rejection_reasons_position check (position > 0)
);

comment on table matching.rejection_reasons is
  '0401 (04 §5.6 list A; 13 RG83 contact request; 11 RG92 application; EC-L4A-01-1): the typed '
  'reason of a refusal by INFLUXX, of the origin of the introduction (applies_to), its correctability '
  '(13 RG67 second chance) and its comment requirement (13 RG86: a comment adds to a typed reason, '
  'never replaces it); declined_by_party marks the refusal B. budget_mismatch and '
  'application_rate_mismatch inactive (D78, EC-L4A-01-2). R8: keys, no label in base.';

insert into matching.rejection_reasons
  (code, label_key, message_key, applies_to, is_correctable, requires_comment, position, is_active)
values
  -- 13 RG83: the contact request of a brand
  ('off_brief', 'reason.introduction.off_brief', 'introductionDecision.reason.off_brief',
   'brand_contact_request', true, false, 1, true),
  ('budget_mismatch', 'reason.introduction.budget_mismatch',
   'introductionDecision.reason.budget_mismatch', 'brand_contact_request', true, false, 2, false),
  ('motive_insufficient', 'reason.introduction.motive_insufficient',
   'introductionDecision.reason.motive_insufficient', 'brand_contact_request', true, false, 3, true),
  ('contact_details_in_text', 'reason.introduction.contact_details_in_text',
   'introductionDecision.reason.contact_details_in_text', 'brand_contact_request', true, false, 4, true),
  ('campaign_closed', 'reason.introduction.campaign_closed',
   'introductionDecision.reason.campaign_closed', 'brand_contact_request', true, false, 5, true),
  ('creator_unavailable', 'reason.introduction.creator_unavailable',
   'introductionDecision.reason.creator_unavailable', 'brand_contact_request', false, false, 6, true),
  ('duplicate', 'reason.introduction.duplicate', 'introductionDecision.reason.duplicate',
   'brand_contact_request', false, false, 7, true),
  ('account_unavailable', 'reason.introduction.account_unavailable',
   'introductionDecision.reason.account_unavailable', 'brand_contact_request', false, false, 8, true),
  ('suspected_circumvention', 'reason.introduction.suspected_circumvention',
   'introductionDecision.reason.suspected_circumvention', 'brand_contact_request', false, false, 9, true),
  ('other', 'reason.introduction.other', 'introductionDecision.reason.other',
   'brand_contact_request', false, true, 10, true),
  -- 11 RG92: the application of a creator
  ('application_off_brief', 'reason.introduction.application_off_brief',
   'introductionDecision.reason.application_off_brief', 'creator_application', true, false, 21, true),
  ('application_contact_details', 'reason.introduction.application_contact_details',
   'introductionDecision.reason.application_contact_details', 'creator_application', true, false, 22, true),
  ('application_motive_insufficient', 'reason.introduction.application_motive_insufficient',
   'introductionDecision.reason.application_motive_insufficient', 'creator_application', true, false, 23, true),
  ('application_formats_mismatch', 'reason.introduction.application_formats_mismatch',
   'introductionDecision.reason.application_formats_mismatch', 'creator_application', true, false, 24, true),
  ('application_rate_mismatch', 'reason.introduction.application_rate_mismatch',
   'introductionDecision.reason.application_rate_mismatch', 'creator_application', true, false, 25, false),
  ('application_profile_outdated', 'reason.introduction.application_profile_outdated',
   'introductionDecision.reason.application_profile_outdated', 'creator_application', true, false, 26, true),
  ('application_audience_mismatch', 'reason.introduction.application_audience_mismatch',
   'introductionDecision.reason.application_audience_mismatch', 'creator_application', false, false, 27, true),
  ('application_already_in_progress', 'reason.introduction.application_already_in_progress',
   'introductionDecision.reason.application_already_in_progress', 'creator_application', false, false, 28, true),
  ('application_unlawful_content', 'reason.introduction.application_unlawful_content',
   'introductionDecision.reason.application_unlawful_content', 'creator_application', false, false, 29, true),
  ('application_other', 'reason.introduction.application_other',
   'introductionDecision.reason.application_other', 'creator_application', false, true, 30, true),
  -- 13 RG82: the refusal B marker
  ('declined_by_party', 'reason.introduction.declined_by_party',
   'introductionDecision.reason.declined_by_party', 'party', false, false, 99, true)
on conflict (code) do nothing;

-- 5. List B: the reason of a party that declines (13 RG82 to RG87) -----------------------------------

create table if not exists matching.decline_reasons (
  code                  text         not null primary key,
  label_key             text         not null unique,
  available_to_side     text         not null,
  triggers_internal_task boolean     not null default false,
  requires_comment      boolean      not null default false,
  sort_order            smallint     not null unique,
  is_active             boolean      not null default true,
  introduced_at         timestamptz  not null default now(),
  retired_at            timestamptz,

  constraint decline_reasons_code check (code ~ '^[a-z][a-z_]{1,62}$'),
  constraint decline_reasons_label_key check (label_key = 'reason.introductionDecline.' || code),
  constraint decline_reasons_side check (available_to_side in ('advertiser', 'creator', 'any')),
  constraint decline_reasons_sort_order check (sort_order > 0),
  constraint decline_reasons_retired check (retired_at is null or not is_active)
);

comment on table matching.decline_reasons is
  '0401 (04 §5.6 list B; 13 RG82 to RG87): the reason of a party that declines an approved '
  'introduction, never told to the other party; pre_existing_relationship opens an internal task. A '
  'table apart from list A: no code of A is ever a reason of B (foreign keys). R8: keys only.';

insert into matching.decline_reasons
  (code, label_key, available_to_side, triggers_internal_task, requires_comment, sort_order)
values
  ('not_available', 'reason.introductionDecline.not_available', 'any', false, false, 1),
  ('not_relevant', 'reason.introductionDecline.not_relevant', 'any', false, false, 2),
  ('terms_not_suitable', 'reason.introductionDecline.terms_not_suitable', 'any', false, false, 3),
  ('pre_existing_relationship', 'reason.introductionDecline.pre_existing_relationship', 'any',
   true, false, 4),
  ('no_longer_interested', 'reason.introductionDecline.no_longer_interested', 'any', false, false, 5),
  ('other', 'reason.introductionDecline.other', 'any', false, false, 6)
on conflict (code) do nothing;

-- 6. The legal transitions (04 §5.6) ----------------------------------------------------------------

create table if not exists matching.introduction_transitions (
  from_status      matching.introduction_status  not null,
  to_status        matching.introduction_status  not null,
  allowed_actor    text                          not null,
  requires_reason  boolean                       not null,
  is_active        boolean                       not null default true,

  constraint introduction_transitions_pkey primary key (from_status, to_status, allowed_actor),
  constraint introduction_transitions_change check (to_status <> from_status),
  constraint introduction_transitions_actor
    check (allowed_actor in ('agent', 'party', 'initiator', 'system'))
);

comment on table matching.introduction_transitions is
  '0401 (04 §5.6): the only legal state changes of an introduction, read by the trigger '
  'matching.assert_status_transition(); the actor is checked by the door that acts (0407 to 0410). '
  'No execution role reads it.';

insert into matching.introduction_transitions
  (from_status, to_status, allowed_actor, requires_reason)
values
  ('pending_review', 'in_review', 'agent', false),
  ('pending_review', 'withdrawn', 'initiator', false),
  ('in_review', 'withdrawn', 'initiator', false),
  ('pending_review', 'expired', 'system', true),
  ('in_review', 'expired', 'system', true),
  ('in_review', 'approved', 'agent', false),
  ('in_review', 'rejected', 'agent', true),
  ('approved', 'rejected', 'party', true),
  ('approved', 'withdrawn', 'initiator', false),
  ('approved', 'withdrawn', 'agent', false),
  ('approved', 'expired', 'system', true)
on conflict on constraint introduction_transitions_pkey do nothing;

-- 7. The introduction (04 §5.6, modele §2) ------------------------------------------------------------

create table if not exists matching.introductions (
  id                           uuid         not null default gen_random_uuid() primary key,
  reference                    text         not null,
  origin                       matching.introduction_origin not null,
  origin_reason                text,
  proposal_batch_id            uuid,
  advertiser_account_id        uuid         not null references identity.accounts (id),
  creator_account_id           uuid         not null references identity.accounts (id),
  campaign_id                  uuid         references campaigns.campaigns (id),
  owner_agent_id               uuid         references identity.accounts (id),
  advertiser_country_at_intro  char(2)      not null references reference.countries (code),
  creator_country_at_intro     char(2)      not null references reference.countries (code),
  advertiser_terms_version_id  uuid         references identity.terms_versions (id),
  creator_terms_version_id     uuid         references identity.terms_versions (id),
  advertiser_accepted_at       timestamptz,
  creator_accepted_at          timestamptz,
  identity_revealed_at         timestamptz,
  status                       matching.introduction_status not null default 'pending_review',
  rejection_reason_code        text         references matching.rejection_reasons (code),
  expiry_reason                matching.expiry_reason,
  declining_side               matching.party_side,
  decline_reason_code          text         references matching.decline_reasons (code),
  decline_comment              text,
  declined_at                  timestamptz,
  declined_by_account_id       uuid         references identity.accounts (id),
  sla_due_at                   timestamptz,
  claimed_by_agent_id          uuid         references identity.accounts (id),
  claimed_at                   timestamptz,
  claim_expires_at             timestamptz,
  decided_at                   timestamptz,
  seconds_to_claim             integer
    generated always as (extract(epoch from (claimed_at - created_at))::integer) stored,
  seconds_to_decision          integer
    generated always as (extract(epoch from (decided_at - created_at))::integer) stored,
  sla_breached                 boolean      not null
    generated always as (decided_at is not null and sla_due_at is not null
                         and decided_at > sla_due_at) stored,
  source_search_query_id       uuid         references search.search_queries (id) on delete set null,
  created_at                   timestamptz  not null default now(),
  updated_at                   timestamptz  not null default now(),

  constraint introductions_reference_key unique (reference),
  constraint introductions_reference check (reference ~ '^MER-[0-9]{4}-[0-9]{6}$'),
  constraint introductions_distinct_parties check (creator_account_id <> advertiser_account_id),
  constraint introductions_campaign_required
    check (origin = 'brand_contact_request' or campaign_id is not null),
  -- EC-L4A-01-4: the written reason of a proposal, never elsewhere
  constraint introductions_origin_reason
    check ((origin = 'influx_proposal') = (origin_reason is not null)
           and (origin_reason is null
                or length(btrim(origin_reason)) between 10 and 1000)),
  constraint introductions_batch_is_proposal
    check (proposal_batch_id is null or origin = 'influx_proposal'),
  -- modele §2: a proposal has no fake delay (D39), every queued entry has its deadline
  constraint introductions_sla_due
    check ((origin = 'influx_proposal') = (sla_due_at is null)),
  -- a proposal is born approved, never queued nor claimed (outside queue 8)
  constraint introductions_proposal_not_queued
    check (origin <> 'influx_proposal'
           or (status not in ('pending_review', 'in_review') and claimed_by_agent_id is null)),
  -- modele §2: the owner of an approved introduction, the lock of an entry in review
  constraint introductions_owner_when_approved
    check (status <> 'approved' or owner_agent_id is not null),
  constraint introductions_lock_in_review
    check (status <> 'in_review' or claimed_by_agent_id is not null),
  constraint introductions_lock_shape
    check (num_nulls(claimed_by_agent_id, claimed_at, claim_expires_at) in (0, 3)),
  constraint introductions_lock_expiry check (claim_expires_at >= claimed_at),
  constraint introductions_rejection_reason
    check ((status = 'rejected') = (rejection_reason_code is not null)),
  constraint introductions_expiry_reason
    check ((status = 'expired') = (expiry_reason is not null)),
  -- the refusal B (13 RG82, EC-L4A-01-5): its four columns together, only with declined_by_party
  constraint introductions_decline_marker
    check ((declining_side is not null)
           = coalesce(rejection_reason_code = 'declined_by_party', false)),
  constraint introductions_decline_shape
    check (num_nulls(declining_side, decline_reason_code, declined_at, declined_by_account_id)
           in (0, 4)),
  constraint introductions_decline_comment
    check (decline_comment is null
           or (declining_side is not null and length(btrim(decline_comment)) between 1 and 1000)),
  -- the three constraints that carry the proof (04 §5.6)
  constraint introductions_reveal_requires_approval
    check (identity_revealed_at is null or status = 'approved'),
  constraint introductions_reveal_requires_both_acceptances
    check (identity_revealed_at is null
           or (advertiser_accepted_at is not null and creator_accepted_at is not null)),
  constraint introductions_acceptance_requires_terms
    check ((advertiser_accepted_at is null) = (advertiser_terms_version_id is null)
       and (creator_accepted_at is null) = (creator_terms_version_id is null))
);

comment on table matching.introductions is
  '0401 (04 §5.6, l4a/modele.md §2, §3): the introduction: who, with whom, on whose initiative, '
  'decided by whom, revealed when. Written by the doors of influx_intro_owner only (0407 to 0410), '
  'never by an execution role; agents and admins read its queue columns in aal2; members read '
  'nothing (projection read_own_introductions(), 0408). No amount, no rate (D48, D78).';
comment on column matching.introductions.claimed_at is
  'modele §2 (motif 0215): the FIRST claim, written once (seconds_to_claim); the current lock is '
  'claimed_by_agent_id until claim_expires_at.';
comment on column matching.introductions.claim_expires_at is
  'modele §2: claim + claim_expiry_minutes; a release sets it to now(), the state in_review kept.';
comment on column matching.introductions.sla_due_at is
  'modele §2: backoffice.business_deadline() at the creation, stored once (R7); NULL for a proposal '
  'only (no fake delay, D39).';
comment on column matching.introductions.identity_revealed_at is
  'Write-once (trigger, no UPDATE grant to any role): the birth of the V2 claim, start of D29.';

-- 7.1 Indexes (04 §5.6, §10.5)
-- intermediation-tracking rule 4, TM2.7: one active introduction per triplet
create unique index if not exists introductions_active_pair_idx
  on matching.introductions (
       advertiser_account_id,
       creator_account_id,
       coalesce(campaign_id, '00000000-0000-0000-0000-000000000000'::uuid))
  where status in ('pending_review', 'in_review', 'approved');
create index if not exists introductions_revealed_pair_idx
  on matching.introductions (advertiser_account_id, creator_account_id)
  where identity_revealed_at is not null;
create index if not exists introductions_breached_idx
  on matching.introductions (sla_due_at) where sla_breached;
create index if not exists introductions_queue_idx
  on matching.introductions (sla_due_at, created_at)
  where status in ('pending_review', 'in_review');
create index if not exists introductions_owner_idx
  on matching.introductions (owner_agent_id, status);
create index if not exists introductions_creator_idx
  on matching.introductions (creator_account_id, status);
create index if not exists introductions_campaign_applications_idx
  on matching.introductions (campaign_id, status) where origin = 'creator_application';
create index if not exists introductions_proposal_batch_idx
  on matching.introductions (proposal_batch_id) where proposal_batch_id is not null;

-- 7.2 The accounts of each column, and the birth of an introduction -----------------------------------

create or replace function matching.check_introduction_write()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    -- the advertiser column holds an advertiser, the creator column a creator
    if not exists (select 1 from identity.account_roles r
                    where r.account_id = new.advertiser_account_id and r.role = 'advertiser')
       or not exists (select 1 from identity.account_roles r
                       where r.account_id = new.creator_account_id and r.role = 'creator') then
      raise exception 'introduction_roles'
        using errcode = 'check_violation', detail = 'introduction_roles';
    end if;
  end if;
  -- the owner and the lock are internal accounts, at birth and at every reassignment
  if (new.owner_agent_id is not null
      and (tg_op = 'INSERT' or new.owner_agent_id is distinct from old.owner_agent_id)
      and not exists (select 1 from identity.account_roles r
                       where r.account_id = new.owner_agent_id and r.is_internal))
     or (new.claimed_by_agent_id is not null
         and (tg_op = 'INSERT' or new.claimed_by_agent_id is distinct from old.claimed_by_agent_id)
         and not exists (select 1 from identity.account_roles r
                          where r.account_id = new.claimed_by_agent_id and r.is_internal)) then
    raise exception 'introduction_roles'
      using errcode = 'check_violation', detail = 'introduction_roles';
  end if;
  -- EC-L4A-01-8: a door gives birth to an open introduction, dated by the base
  if tg_op = 'INSERT' and current_user like 'influx\_%' then
    new.created_at := pg_catalog.now();
    new.updated_at := new.created_at;
    if new.status is distinct from (case when new.origin = 'influx_proposal' then 'approved'
                                         else 'pending_review' end)::matching.introduction_status
       or new.identity_revealed_at is not null
       or new.claimed_by_agent_id is not null or new.claimed_at is not null
       or new.decided_at is not null
       or new.rejection_reason_code is not null or new.expiry_reason is not null
       or new.declining_side is not null or new.decline_comment is not null then
      raise exception 'introduction_born_open'
        using errcode = 'check_violation', detail = 'introduction_born_open';
    end if;
  end if;
  return new;
end
$$;

comment on function matching.check_introduction_write() is
  '0401 (04 §5.6): BEFORE INSERT OR UPDATE OF owner_agent_id, claimed_by_agent_id on '
  'matching.introductions; 23514 introduction_roles when the advertiser column does not hold an '
  'advertiser, the creator column a creator, or the owner or the lock an agent or an admin; for '
  'every influx_% role, the birth: dated by now(), pending_review (approved for a proposal), never '
  'revealed, claimed, decided nor closed (23514 introduction_born_open). SECURITY INVOKER.';

revoke all on function matching.check_introduction_write()
  from public, anon, authenticated, service_role;

drop trigger if exists introductions_check_write on matching.introductions;
create trigger introductions_check_write
  before insert or update of owner_agent_id, claimed_by_agent_id on matching.introductions
  for each row execute function matching.check_introduction_write();

-- 7.3 Write-once, immutables, kept (TM2.3, TM2.6) --------------------------------------------------------

create or replace function matching.assert_reveal_is_write_once()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' then
    -- an introduction is kept: expired, withdrawn or pseudonymised, never deleted (modele §11)
    if current_user like 'influx\_%' then
      raise exception 'introduction_kept'
        using errcode = 'object_not_in_prerequisite_state', detail = 'introduction_kept';
    end if;
    return old;
  end if;
  -- TM2.3: the reveal is written once, for every role (EC-L4A-01-7)
  if old.identity_revealed_at is not null
     and new.identity_revealed_at is distinct from old.identity_revealed_at then
    raise exception 'introduction_reveal_write_once'
      using errcode = 'object_not_in_prerequisite_state', detail = 'introduction_reveal_write_once';
  end if;
  -- TM2.6: what the introduction is never changes (the search link may only be lost, on delete set null)
  if new.id <> old.id
     or new.reference <> old.reference
     or new.origin <> old.origin
     or new.origin_reason is distinct from old.origin_reason
     or new.proposal_batch_id is distinct from old.proposal_batch_id
     or new.advertiser_account_id <> old.advertiser_account_id
     or new.creator_account_id <> old.creator_account_id
     or new.campaign_id is distinct from old.campaign_id
     or new.advertiser_country_at_intro <> old.advertiser_country_at_intro
     or new.creator_country_at_intro <> old.creator_country_at_intro
     or new.sla_due_at is distinct from old.sla_due_at
     or new.created_at <> old.created_at
     or (new.source_search_query_id is distinct from old.source_search_query_id
         and new.source_search_query_id is not null) then
    raise exception 'introduction_immutable'
      using errcode = 'object_not_in_prerequisite_state', detail = 'introduction_immutable';
  end if;
  -- the facts of the cycle, written once (the owner and the lock stay reassignable, EC-L4A-01-9)
  if (old.claimed_at is not null and new.claimed_at is distinct from old.claimed_at)
     or (old.decided_at is not null and new.decided_at is distinct from old.decided_at)
     or (old.advertiser_accepted_at is not null
         and new.advertiser_accepted_at is distinct from old.advertiser_accepted_at)
     or (old.creator_accepted_at is not null
         and new.creator_accepted_at is distinct from old.creator_accepted_at)
     or (old.advertiser_terms_version_id is not null
         and new.advertiser_terms_version_id is distinct from old.advertiser_terms_version_id)
     or (old.creator_terms_version_id is not null
         and new.creator_terms_version_id is distinct from old.creator_terms_version_id)
     or (old.rejection_reason_code is not null
         and new.rejection_reason_code is distinct from old.rejection_reason_code)
     or (old.expiry_reason is not null and new.expiry_reason is distinct from old.expiry_reason)
     or (old.declining_side is not null and new.declining_side is distinct from old.declining_side)
     or (old.decline_reason_code is not null
         and new.decline_reason_code is distinct from old.decline_reason_code)
     or (old.declined_at is not null and new.declined_at is distinct from old.declined_at)
     or (old.declined_by_account_id is not null
         and new.declined_by_account_id is distinct from old.declined_by_account_id)
     -- the comment of a refusal B: written with the refusal, then only emptied (erasure)
     or (new.decline_comment is distinct from old.decline_comment
         and new.decline_comment is not null and old.declining_side is not null) then
    raise exception 'introduction_write_once'
      using errcode = 'object_not_in_prerequisite_state', detail = 'introduction_write_once';
  end if;
  return new;
end
$$;

comment on function matching.assert_reveal_is_write_once() is
  '0401 (04 §5.6, 18 TM2.3, TM2.6): BEFORE UPDATE OR DELETE on matching.introductions, for every '
  'role; 55000 introduction_reveal_write_once (identity_revealed_at), introduction_immutable (id, '
  'reference, origin and its reason, batch, accounts, campaign, countries, sla_due_at, created_at, '
  'the search link but its loss), introduction_write_once (first claim, decision, acceptances and '
  'their terms, reasons, refusal B); 55000 introduction_kept on a DELETE by an influx_% role. '
  'SECURITY INVOKER, reads nothing.';

revoke all on function matching.assert_reveal_is_write_once()
  from public, anon, authenticated, service_role;

drop trigger if exists introductions_write_once on matching.introductions;
create trigger introductions_write_once
  before update or delete on matching.introductions
  for each row execute function matching.assert_reveal_is_write_once();

-- 7.4 The transitions (04 §5.6, 13 RG82, RG83) ------------------------------------------------------------

create or replace function matching.assert_status_transition()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if new.status = old.status then
    return new;
  end if;
  -- 13 RG103: a revealed introduction is terminal
  if old.identity_revealed_at is not null then
    raise exception 'introduction_revealed_frozen'
      using errcode = 'object_not_in_prerequisite_state', detail = 'introduction_revealed_frozen';
  end if;
  if not exists (select 1 from matching.introduction_transitions t
                  where t.from_status = old.status and t.to_status = new.status and t.is_active) then
    raise exception 'introduction_transition_forbidden'
      using errcode = 'object_not_in_prerequisite_state', detail = 'introduction_transition_forbidden';
  end if;
  if new.status = 'rejected' and old.status = 'approved' then
    -- the refusal B of a party: its marker, its side, its reason of list B, its instant, its author
    if new.rejection_reason_code is distinct from 'declined_by_party'
       or new.declining_side is null or new.decline_reason_code is null
       or new.declined_at is null or new.declined_by_account_id is null then
      raise exception 'introduction_party_decline_incomplete'
        using errcode = 'check_violation', detail = 'introduction_party_decline_incomplete';
    end if;
    if not exists (select 1 from matching.decline_reasons d
                    where d.code = new.decline_reason_code and d.is_active
                      and d.available_to_side in (new.declining_side::text, 'any')) then
      raise exception 'introduction_decline_reason_not_available'
        using errcode = 'check_violation', detail = 'introduction_decline_reason_not_available';
    end if;
  elsif new.status = 'rejected' then
    -- the refusal A of INFLUXX: a reason of list A, active, of the origin of the introduction
    if not exists (select 1 from matching.rejection_reasons r
                    where r.code = new.rejection_reason_code and r.is_active
                      and r.applies_to = new.origin::text) then
      raise exception 'introduction_reason_not_available'
        using errcode = 'check_violation', detail = 'introduction_reason_not_available';
    end if;
    if new.decided_at is null then
      raise exception 'introduction_decision_undated'
        using errcode = 'check_violation', detail = 'introduction_decision_undated';
    end if;
  elsif new.status = 'approved' and new.decided_at is null then
    raise exception 'introduction_decision_undated'
      using errcode = 'check_violation', detail = 'introduction_decision_undated';
  end if;
  return new;
end
$$;

comment on function matching.assert_status_transition() is
  '0401 (04 §5.6): BEFORE UPDATE OF status on matching.introductions, for every role; 55000 '
  'introduction_revealed_frozen once revealed, introduction_transition_forbidden outside the active '
  'rows of matching.introduction_transitions; 23514 when a refusal B misses its marker, side, reason '
  'of list B (active, of its side or any), instant or author, when a refusal A carries no active '
  'reason of the origin, or when a decision is undated. SECURITY INVOKER.';

revoke all on function matching.assert_status_transition()
  from public, anon, authenticated, service_role;

drop trigger if exists introductions_status_transition on matching.introductions;
create trigger introductions_status_transition
  before update of status on matching.introductions
  for each row execute function matching.assert_status_transition();

drop trigger if exists introductions_touch_updated_at on matching.introductions;
create trigger introductions_touch_updated_at
  before update on matching.introductions
  for each row execute function influx.touch_updated_at();

-- 8. Rights (modele §3, §12 avis 2) ---------------------------------------------------------------------

do $$
declare
  v_table text;
begin
  foreach v_table in array array['reference_counters', 'rejection_reasons', 'decline_reasons',
                                 'introduction_transitions', 'introductions'] loop
    execute format('alter table matching.%I enable row level security', v_table);
    execute format('alter table matching.%I force row level security', v_table);
    execute format('revoke all on matching.%I from public, anon, authenticated, service_role, '
                   'influx_app, influx_advertiser, influx_creator, influx_agent, influx_admin, '
                   'influx_intro_owner', v_table);
    -- the second line of « no member right »: even a grant written by mistake sees no row
    execute format('drop policy if exists %I on matching.%I', v_table || '_no_member_access', v_table);
    execute format('create policy %I on matching.%I as restrictive for all '
                   'to influx_advertiser, influx_creator using (false) with check (false)',
                   v_table || '_no_member_access', v_table);
  end loop;
end
$$;

grant usage on schema matching to influx_agent, influx_admin;

-- the queue columns: never the accounts, the campaign, the texts, the terms nor the search (0409)
grant select (id, reference, origin, status, proposal_batch_id, owner_agent_id,
              advertiser_country_at_intro, creator_country_at_intro,
              advertiser_accepted_at, creator_accepted_at, identity_revealed_at,
              rejection_reason_code, expiry_reason, declining_side, decline_reason_code,
              declined_at, sla_due_at, claimed_by_agent_id, claimed_at, claim_expires_at,
              decided_at, seconds_to_claim, seconds_to_decision, sla_breached,
              created_at, updated_at)
   on matching.introductions to influx_agent, influx_admin;

drop policy if exists introductions_internal_select on matching.introductions;
create policy introductions_internal_select on matching.introductions
  for select to influx_agent, influx_admin
  using ((select influx.has_aal2()));

grant select on matching.rejection_reasons, matching.decline_reasons to influx_agent, influx_admin;

drop policy if exists rejection_reasons_internal_select on matching.rejection_reasons;
create policy rejection_reasons_internal_select on matching.rejection_reasons
  for select to influx_agent, influx_admin
  using ((select influx.has_aal2()));

drop policy if exists decline_reasons_internal_select on matching.decline_reasons;
create policy decline_reasons_internal_select on matching.decline_reasons
  for select to influx_agent, influx_admin
  using ((select influx.has_aal2()));

-- 9. Queue, codes, foreign keys -------------------------------------------------------------------------

-- 9.1 The queue introductions (modele §2, motif 0325; D39: 1 business day; D49: overdue stays)
insert into backoffice.queues
  (code, label_key, spec_document, handled_by_roles, allows_bulk_action, has_lock)
values
  ('introductions', 'queue.introductions', '13 RG20-RG27, RG99', '{agent,admin}', false, true)
on conflict (code) do nothing;

insert into backoffice.sla_policies
  (queue_code, target_claim_minutes, target_decision_minutes, business_hours,
   escalate_after_minutes, is_provisional)
values
  -- claim within 4 business hours, decision within 1 business day, escalation J+1 (13 RG99)
  ('introductions', 240, 480, default, 480, false)
on conflict (queue_code) do nothing;

set constraints backoffice.queues_sla_policy_fk immediate;

-- 9.2 The 18 codes (modele §2; 04 §4.3; modele §11: claimed, claim_* and reviewed never exported)
insert into audit.event_types (code, domain, subject_type, severity, export_class) values
  ('introduction.created',          'matching', 'introduction',       'info',      'exported'),
  ('introduction.claimed',          'matching', 'introduction',       'info',      'excluded_third_party'),
  ('introduction.claim_released',   'matching', 'introduction',       'info',      'excluded_third_party'),
  ('introduction.claim_expired',    'matching', 'introduction',       'info',      'excluded_third_party'),
  ('introduction.reviewed',         'matching', 'introduction',       'sensitive', 'excluded_third_party'),
  ('introduction.approved',         'matching', 'introduction',       'sensitive', 'exported'),
  ('introduction.rejected',         'matching', 'introduction',       'sensitive', 'exported'),
  ('introduction.party_accepted',   'matching', 'introduction',       'sensitive', 'exported'),
  ('introduction.party_declined',   'matching', 'introduction',       'sensitive', 'exported'),
  ('introduction.identity_revealed','matching', 'introduction',       'critical',  'exported'),
  ('introduction.withdrawn',        'matching', 'introduction',       'info',      'exported'),
  ('introduction.expired',          'matching', 'introduction',       'info',      'exported'),
  ('introduction.reassigned',       'matching', 'introduction',       'sensitive', 'exported'),
  ('introduction.reminder_sent',    'matching', 'introduction',       'info',      'exported'),
  ('introduction.email_delivered',  'matching', 'introduction',       'info',      'exported'),
  ('introduction.email_failed',     'matching', 'introduction',       'sensitive', 'exported'),
  ('introduction.batch_created',    'matching', 'introduction_batch', 'info',      'exported'),
  ('introduction.cap_reached',      'matching', 'account',            'info',      'exported')
on conflict (code) do nothing;

-- 9.3 The introduction of an assignment and of an acceptance at the screen (modele §2, §5)
do $$
begin
  if not exists (select 1 from pg_catalog.pg_constraint
                  where conname = 'ownership_assignments_introduction_fk'
                    and conrelid = 'backoffice.ownership_assignments'::regclass) then
    alter table backoffice.ownership_assignments
      add constraint ownership_assignments_introduction_fk
      foreign key (introduction_id) references matching.introductions (id);
  end if;
  if not exists (select 1 from pg_catalog.pg_constraint
                  where conname = 'terms_acceptances_introduction_fk'
                    and conrelid = 'identity.terms_acceptances'::regclass) then
    alter table identity.terms_acceptances
      add constraint terms_acceptances_introduction_fk
      foreign key (introduction_id) references matching.introductions (id);
  end if;
end
$$;

-- 10. End-state assertions ------------------------------------------------------------------------------

do $$
declare
  c_tables  constant text[] := array['matching.reference_counters', 'matching.rejection_reasons',
                                     'matching.decline_reasons', 'matching.introduction_transitions',
                                     'matching.introductions'];
  c_columns constant text := 'advertiser_accepted_at, advertiser_country_at_intro, claim_expires_at, '
    'claimed_at, claimed_by_agent_id, created_at, creator_accepted_at, creator_country_at_intro, '
    'decided_at, decline_reason_code, declined_at, declining_side, expiry_reason, id, '
    'identity_revealed_at, origin, owner_agent_id, proposal_batch_id, reference, '
    'rejection_reason_code, seconds_to_claim, seconds_to_decision, sla_breached, sla_due_at, status, '
    'updated_at';
  v_bad     text;
  v_role    text;
begin
  -- RLS enabled and forced, the restrictive member policy on each table
  select string_agg(t, ', ') into v_bad
    from pg_catalog.unnest(c_tables) t
   where not (select relrowsecurity and relforcerowsecurity from pg_catalog.pg_class
               where oid = t::regclass)
      or not exists (select 1 from pg_catalog.pg_policy po
                      where po.polrelid = t::regclass and not po.polpermissive
                        and po.polname = split_part(t, '.', 2) || '_no_member_access');
  if v_bad is not null then
    raise exception 'RLS not forced, or no restrictive member policy, on: %', v_bad;
  end if;

  -- modele §3, 03 T18 h): no member, Data API nor other execution role holds a right on the five
  select string_agg(ro.rolname || ' ' || t, ', ') into v_bad
    from pg_catalog.unnest(c_tables) t, pg_catalog.pg_roles ro
   where ro.rolname in ('influx_app', 'influx_advertiser', 'influx_creator', 'influx_auth',
                        'influx_worker', 'influx_ops', 'influx_privacy', 'influx_intro_owner',
                        'anon', 'authenticated', 'service_role')
     and (pg_catalog.has_table_privilege(ro.oid, t::regclass,
                                         'SELECT, INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER')
          or pg_catalog.has_any_column_privilege(ro.oid, t::regclass,
                                                 'SELECT, INSERT, UPDATE, REFERENCES'));
  if v_bad is not null then
    raise exception 'a role holds a right on a table of 0401: %', v_bad;
  end if;

  -- modele §12 avis 2: agents and admins read the 26 queue columns and the two lists, write nothing
  foreach v_role in array array['influx_agent', 'influx_admin'] loop
    select string_agg(at.attname, ', ' order by at.attname) into v_bad
      from pg_catalog.pg_attribute at
     where at.attrelid = 'matching.introductions'::regclass and at.attnum > 0
       and not at.attisdropped
       and pg_catalog.has_column_privilege(v_role, at.attrelid, at.attnum, 'SELECT');
    if v_bad is distinct from c_columns
       or pg_catalog.has_table_privilege(v_role, 'matching.introductions', 'SELECT')
       or not pg_catalog.has_table_privilege(v_role, 'matching.rejection_reasons', 'SELECT')
       or not pg_catalog.has_table_privilege(v_role, 'matching.decline_reasons', 'SELECT')
       or exists (select 1 from pg_catalog.unnest(c_tables) t
                   where pg_catalog.has_table_privilege(v_role, t::regclass,
                                                        'INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER')
                      or pg_catalog.has_any_column_privilege(v_role, t::regclass,
                                                             'INSERT, UPDATE, REFERENCES'))
       or pg_catalog.has_any_column_privilege(v_role, 'matching.introduction_transitions', 'SELECT')
       or pg_catalog.has_any_column_privilege(v_role, 'matching.reference_counters', 'SELECT') then
      raise exception '% reads beyond the queue columns of 0401, or writes: %', v_role, v_bad;
    end if;
  end loop;

  -- the owner: NOLOGIN NOINHERIT, nothing elevated, no usable member (the ADMIN-only membership of
  -- the creating role, PostgreSQL 16, is neither inherited nor settable), member of nothing
  if exists (select 1 from pg_catalog.pg_roles
              where rolname = 'influx_intro_owner'
                and (rolcanlogin or rolinherit or rolsuper or rolbypassrls or rolcreaterole
                     or rolcreatedb or rolreplication))
     or exists (select 1 from pg_catalog.pg_auth_members m
                 where (m.roleid = 'influx_intro_owner'::regrole
                        and (m.inherit_option or m.set_option))
                    or m.member = 'influx_intro_owner'::regrole) then
    raise exception 'influx_intro_owner is not NOLOGIN NOINHERIT without member (03 P7)';
  end if;

  -- the three triggers: migration role, invoker, empty search_path, executed by nobody
  if exists (select 1
               from pg_catalog.pg_proc p
              where p.oid in ('matching.check_introduction_write()'::regprocedure,
                              'matching.assert_reveal_is_write_once()'::regprocedure,
                              'matching.assert_status_transition()'::regprocedure)
                and (pg_catalog.pg_get_userbyid(p.proowner) like 'influx\_%' or p.prosecdef
                     or p.proconfig is distinct from array['search_path=""']
                     or exists (select 1 from pg_catalog.aclexplode(
                                  coalesce(p.proacl, pg_catalog.acldefault('f', p.proowner))) a
                                 where a.privilege_type = 'EXECUTE' and a.grantee <> p.proowner))) then
    raise exception 'a trigger function of 0401 is not invoker, owned by the migration role, '
                    'executed by nobody';
  end if;

  -- the rows of 04 §5.6
  if (select count(*) from matching.introduction_transitions where is_active) <> 11
     or (select count(*) from matching.rejection_reasons) <> 21
     or (select count(*) from matching.decline_reasons) <> 6 then
    raise exception 'the transitions, list A or list B are not those of 04 §5.6';
  end if;

  -- the 18 codes, with their class
  if (select count(*) from audit.event_types where code like 'introduction.%') <> 18
     or (select array_agg(code order by code) from audit.event_types
          where code like 'introduction.%' and export_class <> 'exported')
        is distinct from array['introduction.claim_expired', 'introduction.claim_released',
                               'introduction.claimed', 'introduction.reviewed'] then
    raise exception 'the introduction.* codes are not the 18 of modele §2, §11';
  end if;

  -- the queue and its policy
  if not exists (select 1 from backoffice.queues q
                   join backoffice.sla_policies s on s.queue_code = q.code
                  where q.code = 'introductions' and q.has_lock and not q.allows_bulk_action
                    and s.target_claim_minutes = 240 and s.target_decision_minutes = 480
                    and s.escalate_after_minutes = 480 and not s.is_provisional) then
    raise exception 'the queue introductions is not that of modele §2';
  end if;

  -- the two foreign keys
  if (select count(*) from pg_catalog.pg_constraint
       where contype = 'f' and confrelid = 'matching.introductions'::regclass
         and conname in ('ownership_assignments_introduction_fk',
                         'terms_acceptances_introduction_fk')) <> 2 then
    raise exception 'the foreign keys introduction_id of modele §2, §5 are missing';
  end if;
end
$$;
