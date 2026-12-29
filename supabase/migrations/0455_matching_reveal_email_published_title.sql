-- =============================================================================
-- 0455_matching_reveal_email_published_title.sql
-- L4K line fix-3 (jalons/l4k/fix-3.md; annexe § Revue L4KS-1, veto production; l4k/modele.md §2, which
-- PREVAILS; 09 RG7, CA6, cas limite 940; 13 RG78; D45). Finding L4KS-1: the reveal e-mail
-- reveal_confirmation named the campaign by the title of its row, campaigns.campaigns (0430 §1). Since
-- 0452 the row of a published or paused campaign carries the values of a revision not yet validated
-- (the brand's autosave) and keeps those of a refused one: a title the queue 7 and the detector never
-- passed reached the creator, against invariant 1 of the jalon and modele §2 (no creator read of a
-- revalidation column on the row).
--
-- 1. influx_intro_owner gains one SELECT policy on campaigns.campaign_published_snapshots, outside a
--    member session and for the campaign of a REVEALED introduction only, bound as 0429 §1.1 binds the
--    brand's profile; it takes no parameter. Its column grants of 0419 (id, campaign_id, payload) and on
--    campaigns.campaigns (current_snapshot_id, 0419; title and internal_reference, 0421) are unchanged.
-- 2. matching.introduction_email_context(bigint, text) recreated at equal signature, owner and grants
--    (copy of 0430 §1): the campaign title is the title of the CURRENT snapshot, the version INFLUX
--    published (s.id = c.current_snapshot_id, payload ->> 'title'); NULL without a snapshot, which the
--    worker renders as noCampaign. The brand's internal reference (09 RG16, advertiser or agent
--    recipient only) is an immediate field of RG7 and still read on the row. Every other column as 0430.
-- 3. End-state assertions: the definer, its EXECUTE (influx_worker alone), no read of the row's title
--    left in its source, the policy and its bounds, no member role reading the snapshots more.
--
-- Signalled I-4 (03): one SELECT policy for influx_intro_owner (1.); one definer recreated at equal
-- signature, owner influx_intro_owner, empty search_path, EXECUTE for influx_worker alone. No table grant
-- is added; no member role gains a right.
--
-- ROLLBACK: rerun 0430 §1 (the function); drop policy
-- campaign_published_snapshots_intro_owner_revealed_system_select on campaigns.campaign_published_snapshots.
-- =============================================================================

-- 1. The policy of influx_intro_owner (03 I-4; as 0429 §1.1) -------------------------------------------

drop policy if exists campaign_published_snapshots_intro_owner_revealed_system_select
  on campaigns.campaign_published_snapshots;
create policy campaign_published_snapshots_intro_owner_revealed_system_select
  on campaigns.campaign_published_snapshots
  for select to influx_intro_owner
  using ((select influx.current_account_id()) is null
         and exists (select 1 from matching.introductions i
                      where i.campaign_id = campaign_published_snapshots.campaign_id
                        and i.identity_revealed_at is not null));

-- 2. The context function, recreated as its owner (03 P7 rule 5, window of 0004 §9) --------------------

do $$
begin
  execute format('grant %I to %I with inherit false, set true', 'influx_intro_owner', current_user);
end
$$;
grant create on schema matching to influx_intro_owner;
set role influx_intro_owner;

create or replace function matching.introduction_email_context(
  p_outbox_id  bigint,
  p_worker     text
)
returns table (
  introduction_id         uuid,
  email_kind              text,
  recipient_side          text,
  reminder_stage          smallint,
  locale                  text,
  time_zone               text,
  reference               text,
  origin                  text,
  campaign_title          text,
  campaign_reference      text,
  rejection_reason_code   text,
  revealed_at             timestamptz,
  brand_name              text,
  creator_alias           text,
  agent_first_name        text,
  terms_version_label     text,
  terms_accepted_at       timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_line            record;
  v_email           record;
  v_intro           record;
  v_reveal          boolean;
  v_refusal         boolean;
  v_refusal_origin  text;
  v_refusal_reason  text;
begin
  if p_worker is null or p_worker !~ '^[A-Za-z0-9][A-Za-z0-9._:-]{0,99}$' then
    raise exception 'a worker identifier is required: 1 to 100 characters among [A-Za-z0-9._:-]'
      using errcode = 'invalid_parameter_value';
  end if;
  -- the worker holds no member session; a session reads nothing here
  if (select influx.current_account_id()) is not null then
    raise exception 'introduction_email_context_forbidden'
      using errcode = 'insufficient_privilege', detail = 'introduction_email_context_forbidden';
  end if;

  -- Only an introduction line in processing for THIS worker (the rows of its own kind, 0406)
  select o.status, o.locked_by
    into v_line
    from leads.outbox_events o
   where o.id = p_outbox_id;
  if not found or v_line.status::text <> 'processing' or v_line.locked_by is distinct from p_worker then
    raise exception 'the queue line is not in processing for this worker'
      using errcode = 'object_not_in_prerequisite_state';
  end if;

  select e.introduction_id, e.recipient_account_id, e.recipient_side, e.email_kind,
         e.reminder_stage, e.locale
    into v_email
    from matching.introduction_emails e
   where e.outbox_event_id = p_outbox_id;
  if not found then
    return;
  end if;

  select i.reference, i.origin, i.campaign_id, i.advertiser_account_id, i.creator_account_id,
         i.owner_agent_id, i.identity_revealed_at, i.rejection_reason_code,
         i.advertiser_terms_version_id, i.creator_terms_version_id,
         i.advertiser_accepted_at, i.creator_accepted_at
    into v_intro
    from matching.introductions i
   where i.id = v_email.introduction_id;
  if not found then
    return;
  end if;

  -- D45, RG74: names only for what tells of a reveal that happened
  v_reveal := v_email.email_kind::text in ('reveal_confirmation', 'agent_instruction')
              and v_intro.identity_revealed_at is not null;

  -- 0430 (L4DS-1; 13 RG45, RG111; C(18)): a refusal by INFLUXX is told as the recipient's own
  -- projection tells it: the initiator its origin and typed reason, the party attached in the queue
  -- the origin of its own submission and the neutral reason of its list; no row, or a row that does
  -- not read rejected, leaves both NULL (EC-L4D-fix-5-1: a visible failure, never a guess)
  v_refusal := v_email.email_kind::text = 'rejection_motivated';
  if v_refusal and v_email.recipient_side::text in ('advertiser', 'creator') then
    select p.origin::text, p.reason_code
      into v_refusal_origin, v_refusal_reason
      from matching.introductions_of(v_email.recipient_account_id,
                                     v_email.recipient_side::text::matching.party_side,
                                     v_email.introduction_id) p
     where p.state = 'rejected';
  end if;

  -- 0455 (L4KS-1; modele §2): the campaign is named by the version INFLUX published, its current
  -- snapshot, never by the row, which holds the values of a revision pending or refused (0452)
  return query
  select v_email.introduction_id,
         v_email.email_kind::text,
         v_email.recipient_side::text,
         v_email.reminder_stage,
         v_email.locale::text,
         (select a.timezone from identity.accounts a where a.id = v_email.recipient_account_id),
         v_intro.reference,
         case when v_refusal then v_refusal_origin else v_intro.origin::text end,
         case when v_reveal then s.payload ->> 'title' end,
         case when v_reveal and v_email.recipient_side::text in ('advertiser', 'agent')
              then c.internal_reference end,
         case when v_refusal then v_refusal_reason end,
         case when v_reveal then v_intro.identity_revealed_at end,
         case when v_reveal then (select ap.legal_name from profiles.advertiser_profiles ap
                                   where ap.account_id = v_intro.advertiser_account_id) end,
         case when v_reveal then (select cp.alias from profiles.creator_public_profiles cp
                                   where cp.account_id = v_intro.creator_account_id) end,
         case when v_reveal then (select ag.first_name from identity.agent_profiles ag
                                   where ag.account_id = v_intro.owner_agent_id) end,
         case when v_reveal and v_email.email_kind::text = 'reveal_confirmation' then
           (select t.version_label from identity.terms_versions t
             where t.id = case v_email.recipient_side::text
                            when 'advertiser' then v_intro.advertiser_terms_version_id
                            when 'creator' then v_intro.creator_terms_version_id
                          end) end,
         case when v_reveal and v_email.email_kind::text = 'reveal_confirmation' then
           case v_email.recipient_side::text
             when 'advertiser' then v_intro.advertiser_accepted_at
             when 'creator' then v_intro.creator_accepted_at
           end end
    from (select 1) one
    left join campaigns.campaigns c on c.id = v_intro.campaign_id
    left join campaigns.campaign_published_snapshots s on s.id = c.current_snapshot_id;
end
$$;

comment on function matching.introduction_email_context(bigint, text) is
  'l4d/modele.md §6 (0429, 0430, 0455; 13 RG45, RG78, RG88, RG94, RG111; 16 RG101; 03 C(18); 09 RG7): the '
  'facts of an introduction e-mail, for an introduction.email line of brevo_transactional in processing '
  'for p_worker (55000 otherwise; 22023 for a malformed worker; 42501 inside a member session). One row: '
  'email_kind, recipient_side, reminder_stage and locale of its journal line, the recipient''s time '
  'zone, the reference and origin; for rejection_motivated (0430, L4DS-1), the origin and the reason '
  'code of the RECIPIENT''s own projection, matching.introductions_of (the initiator: its origin and '
  'typed reason; the party attached in the queue: the origin of its own submission and the neutral '
  'reason of its list), both NULL when the projection serves no rejected row; for '
  'reveal_confirmation and agent_instruction of a revealed introduction: the campaign title of its '
  'CURRENT published snapshot (0455, L4KS-1: never the row, which holds a revision pending or refused; '
  'NULL without a snapshot) and the brand''s internal reference (advertiser or agent recipient only, 09 '
  'RG16), revealed_at, the brand''s legal name, the creator''s public alias, the owner agent''s first '
  'name; for reveal_confirmation the CGU version label and acceptance instant of the recipient. Never '
  'an address, a phone, a page, an amount, a party''s text, a sub-reason, a decline reason nor the '
  'other party''s origin or reason. No row without a journal line. SECURITY DEFINER owned by '
  'influx_intro_owner, empty search_path; EXECUTE for influx_worker ONLY.';

revoke all on function matching.introduction_email_context(bigint, text)
  from public, anon, authenticated, service_role;
grant execute on function matching.introduction_email_context(bigint, text) to influx_worker;

reset role;
revoke create on schema matching from influx_intro_owner;
do $$
begin
  execute format('revoke %I from %I', 'influx_intro_owner', current_user);
end
$$;

-- 3. End-state assertions -----------------------------------------------------------------------------

do $$
declare
  v_bad  text;
begin
  -- 2.: the definer of influx_intro_owner, empty search_path, EXECUTE for influx_worker alone
  if not exists (
       select 1 from pg_catalog.pg_proc p
        where p.oid = 'matching.introduction_email_context(bigint, text)'::regprocedure
          and pg_catalog.pg_get_userbyid(p.proowner) = 'influx_intro_owner'
          and p.prosecdef
          and p.proconfig = array['search_path=""']
          and coalesce((select string_agg(pg_catalog.pg_get_userbyid(a.grantee), ','
                                          order by pg_catalog.pg_get_userbyid(a.grantee))
                          from pg_catalog.aclexplode(
                                 coalesce(p.proacl, pg_catalog.acldefault('f', p.proowner))) a
                         where a.privilege_type = 'EXECUTE' and a.grantee <> p.proowner), '')
              = 'influx_worker') then
    raise exception '0455: matching.introduction_email_context is not the definer of influx_intro_owner '
                    'executed by influx_worker alone';
  end if;

  -- 2.: the title read in the current snapshot, never on the row (L4KS-1)
  if exists (select 1 from pg_catalog.pg_proc p
              where p.oid = 'matching.introduction_email_context(bigint, text)'::regprocedure
                and (p.prosrc ~ '\mc\.title\M'
                     or p.prosrc !~ 's\.id = c\.current_snapshot_id'
                     or p.prosrc !~ 's\.payload ->> ''title''')) then
    raise exception '0455: matching.introduction_email_context still reads the title of the row';
  end if;

  -- 1.: the policy of the owner, outside a member session, for a revealed introduction only
  if (select count(*) from pg_catalog.pg_policies
       where schemaname = 'campaigns' and tablename = 'campaign_published_snapshots'
         and policyname = 'campaign_published_snapshots_intro_owner_revealed_system_select'
         and roles = array['influx_intro_owner']::name[] and cmd = 'SELECT'
         and permissive = 'PERMISSIVE'
         and qual like '%current_account_id%IS NULL%'
         and qual like '%identity_revealed_at IS NOT NULL%') <> 1 then
    raise exception '0455: the policy of §1 is missing or not bound to a revealed introduction outside a session';
  end if;

  -- 1.: no table grant added: the owner reads what 0419 granted, no member role reads the snapshots
  if not pg_catalog.has_column_privilege('influx_intro_owner', 'campaigns.campaign_published_snapshots',
                                         'payload', 'SELECT')
     or pg_catalog.has_any_column_privilege('influx_intro_owner',
                                            'campaigns.campaign_published_snapshots',
                                            'INSERT,UPDATE,REFERENCES')
     or pg_catalog.has_table_privilege('influx_intro_owner', 'campaigns.campaign_published_snapshots',
                                       'DELETE,TRUNCATE') then
    raise exception '0455: the rights of influx_intro_owner on the snapshots are not those of 0419';
  end if;
  select string_agg(r.rolname, ', ') into v_bad
    from pg_catalog.pg_roles r
   where r.rolname in ('anon', 'authenticated', 'influx_app', 'influx_advertiser', 'influx_creator')
     and pg_catalog.has_any_column_privilege(r.oid, 'campaigns.campaign_published_snapshots'::regclass,
                                             'SELECT');
  if v_bad is not null then
    raise exception '0455: a member role reads campaigns.campaign_published_snapshots: %', v_bad;
  end if;
end
$$;
