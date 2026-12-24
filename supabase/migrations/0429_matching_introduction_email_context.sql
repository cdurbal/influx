-- =============================================================================
-- 0429_matching_introduction_email_context
-- -----------------------------------------------------------------------------
-- Lot 4 / L4D, line 04 (jalons/l4d/04.md; jalons/l4d/modele.md §6, which PREVAILS for every name;
-- 13 RG78 to RG81, RG88, RG94, RG111; 16 RG93, RG100, RG101; D46, D48, D78; founder, 2026-12-24: a
-- SELECT policy of influx_intro_owner on advertiser_profiles limited to the parties of a revealed
-- introduction, read by a context function executed by influx_worker alone). What the worker reads to
-- write an introduction e-mail. Signalled I-4 (03): one new definer, grants by column, two policies.
--
-- 1. What influx_intro_owner reads OUTSIDE a member session (the worker), each under a policy whose
--    predicate carries the reveal (identity_revealed_at is not null), never a received parameter:
--    1.1 the brand's legal name, of a brand of a revealed introduction (RG78: the two names);
--    1.2 the first name of the owner agent of a revealed introduction (RG78: the agent who follows it).
--    And three column grants whose rows are already bounded by the policies of 0406 and 0428: the
--    recipient's time zone (identity.accounts, the parties and owners of an introduction), the language
--    recorded with the send (matching.introduction_emails, outside a member session), the state and the
--    holder of an introduction queue line (leads.outbox_events, its own kind of line).
-- 2. matching.introduction_email_context(bigint, text) (modele §6): for an introduction.email line of
--    brevo_transactional in processing for the calling worker (55000 otherwise), one row: the kind,
--    side, stage and language of the journal line, the recipient's time zone, the reference and origin
--    of the introduction; the typed reason of a refusal by INFLUXX (rejection_motivated alone, RG111);
--    for reveal_confirmation and agent_instruction of a revealed introduction: the campaign's title and
--    the brand's internal reference (to the brand and the agent alone, 09 RG16), the instant of the
--    reveal, the brand's legal name, the creator's public alias, the owner agent's first name (an
--    invitation, a reminder or a neutral message names nobody, RG88, RG94); for
--    reveal_confirmation: the CGU version label and the
--    acceptance instant OF THE RECIPIENT (RG78). Never an address, a phone, a page, an amount, a band,
--    a text of a party, a sub-reason of an expiry nor a decline reason. No row when the line has no
--    journal line. EXECUTE influx_worker alone.
-- 3. End-state assertions.
--
-- RIGHTS (03 I-4, signalled): influx_worker gains EXECUTE on matching.introduction_email_context(bigint,
-- text), no table right. influx_intro_owner: SELECT (timezone) on identity.accounts; SELECT (locale) on
-- matching.introduction_emails; SELECT (status, locked_by) on leads.outbox_events; the rows of
-- profiles.advertiser_profiles (legal_name, granted since 0419) and identity.agent_profiles (first_name,
-- granted since 0426) of a revealed introduction, outside a member session only. Nothing on
-- advertiser_contact_details, creator_identities, creator_social_accounts nor billing.commission_rates.
--
-- EC-L4D-04 (micro-gaps, the safest choice):
--   EC-L4D-04-1  the creator's name of RG78 ("pseudonyme", modele §6) is its public alias (07 RG23),
--                readable under creator_public_profiles_intro_owner_select (0407, a published
--                storefront): a network pseudonym would need a right on creator_social_accounts outside
--                a member session, which the founder did not grant. A storefront no longer published
--                serves no alias: the worker fails the e-mail visibly (AL10 for a confirmation).
--   EC-L4D-04-2  the brand's internal reference is never served to a creator (09 RG16): the creator's
--                confirmation names the campaign by its title alone.
--   EC-L4D-04-3  the read is journaled by the worker's elevated transaction on the recipient's account
--                (a privileged read of names, CLAUDE.md §5 rule 5).
--
-- ROLLBACK: drop function matching.introduction_email_context(bigint, text); drop the policies
-- advertiser_profiles_intro_owner_revealed_system_select and
-- agent_profiles_intro_owner_revealed_system_select; revoke the column grants of 1.
-- =============================================================================

-- 1. What influx_intro_owner reads outside a member session (modele §6) ---------------------------------

-- 1.1 the brand's legal name (granted by 0419), of a revealed introduction only
drop policy if exists advertiser_profiles_intro_owner_revealed_system_select
  on profiles.advertiser_profiles;
create policy advertiser_profiles_intro_owner_revealed_system_select on profiles.advertiser_profiles
  for select to influx_intro_owner
  using ((select influx.current_account_id()) is null
         and exists (select 1 from matching.introductions i
                      where i.advertiser_account_id = advertiser_profiles.account_id
                        and i.identity_revealed_at is not null));

-- 1.2 the first name of the owner agent (granted by 0426), of a revealed introduction only
drop policy if exists agent_profiles_intro_owner_revealed_system_select on identity.agent_profiles;
create policy agent_profiles_intro_owner_revealed_system_select on identity.agent_profiles
  for select to influx_intro_owner
  using ((select influx.current_account_id()) is null
         and exists (select 1 from matching.introductions i
                      where i.owner_agent_id = agent_profiles.account_id
                        and i.identity_revealed_at is not null));

-- 1.3 the recipient's time zone (rows: accounts_intro_owner_recipient_select of 0406)
grant select (timezone) on identity.accounts to influx_intro_owner;

-- 1.4 the language recorded with the send, 16 RG101 (rows: introduction_emails_intro_owner_system_select
-- of 0428)
grant select (locale) on matching.introduction_emails to influx_intro_owner;

-- 1.5 the state and the holder of an introduction queue line (rows: outbox_events_intro_owner_select of
-- 0406, its own kind of line)
grant select (status, locked_by) on leads.outbox_events to influx_intro_owner;

-- 2. The function, created as its owner (03 P7 rule 5, window of 0004 §9) ------------------------------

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
  v_line     record;
  v_email    record;
  v_intro    record;
  v_reveal   boolean;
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

  return query
  select v_email.introduction_id,
         v_email.email_kind::text,
         v_email.recipient_side::text,
         v_email.reminder_stage,
         v_email.locale::text,
         (select a.timezone from identity.accounts a where a.id = v_email.recipient_account_id),
         v_intro.reference,
         v_intro.origin::text,
         case when v_reveal then c.title end,
         case when v_reveal and v_email.recipient_side::text in ('advertiser', 'agent')
              then c.internal_reference end,
         case when v_email.email_kind::text = 'rejection_motivated'
              then v_intro.rejection_reason_code end,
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
    left join campaigns.campaigns c on c.id = v_intro.campaign_id;
end
$$;

comment on function matching.introduction_email_context(bigint, text) is
  'l4d/modele.md §6 (0429; 13 RG78, RG88, RG94, RG111; 16 RG101): the facts of an introduction e-mail, '
  'for an introduction.email line of brevo_transactional in processing for p_worker (55000 otherwise; '
  '22023 for a malformed worker; 42501 inside a member session). One row: email_kind, recipient_side, '
  'reminder_stage and locale of its journal line, the recipient''s time zone, the reference and origin; '
  'the rejection reason code (rejection_motivated only); for reveal_confirmation and agent_instruction '
  'of a revealed introduction: the campaign title and the brand''s internal reference (advertiser or '
  'agent recipient only, 09 RG16), revealed_at, the brand''s legal name, the creator''s public alias, '
  'the owner agent''s first name; for reveal_confirmation the '
  'CGU version label and acceptance instant of the recipient. Never an address, a phone, a page, an '
  'amount, a party''s text, a sub-reason nor a decline reason. No row without a journal line. SECURITY '
  'DEFINER owned by influx_intro_owner, empty search_path; EXECUTE for influx_worker ONLY.';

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

-- 3. End-state assertions ----------------------------------------------------------------------------

do $$
declare
  v_bad  text;
begin
  -- the function: influx_intro_owner, definer, empty search_path, executed by influx_worker alone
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
    raise exception 'matching.introduction_email_context is not SECURITY DEFINER of '
                    'influx_intro_owner, empty search_path, executed by influx_worker alone';
  end if;

  -- the two policies: influx_intro_owner alone, select, outside a member session, after a reveal
  if (select pg_catalog.count(*) from pg_catalog.pg_policy po
       where po.polname in ('advertiser_profiles_intro_owner_revealed_system_select',
                            'agent_profiles_intro_owner_revealed_system_select')
         and po.polcmd = 'r' and po.polpermissive
         and po.polroles = array['influx_intro_owner'::regrole::oid]
         and pg_catalog.pg_get_expr(po.polqual, po.polrelid) like '%current_account_id) IS NULL%'
         and pg_catalog.pg_get_expr(po.polqual, po.polrelid) like '%identity_revealed_at IS NOT NULL%')
     <> 2 then
    raise exception 'the two policies of 0429 are not select, intro_owner, sessionless and revealed';
  end if;

  -- the worker gains no table right; influx_intro_owner nothing of a contact
  if pg_catalog.has_any_column_privilege('influx_worker', 'profiles.advertiser_profiles',
                                         'SELECT, INSERT, UPDATE')
     or pg_catalog.has_any_column_privilege('influx_worker', 'identity.agent_profiles',
                                            'SELECT, INSERT, UPDATE')
     or pg_catalog.has_any_column_privilege('influx_worker', 'matching.introductions',
                                            'SELECT, INSERT, UPDATE')
     or pg_catalog.has_any_column_privilege('influx_worker', 'matching.introduction_emails',
                                            'SELECT, INSERT, UPDATE')
     or pg_catalog.has_column_privilege('influx_intro_owner', 'identity.accounts', 'email', 'SELECT')
     or pg_catalog.has_any_column_privilege('influx_intro_owner', 'billing.commission_rates',
                                            'SELECT, INSERT, UPDATE, REFERENCES')
     or pg_catalog.has_any_column_privilege('influx_intro_owner', 'profiles.creator_identities',
                                            'SELECT, INSERT, UPDATE, REFERENCES') then
    raise exception 'a role holds a table right 0429 forbids';
  end if;
  select string_agg(at.attname, ', ') into v_bad
    from pg_catalog.pg_attribute at
   where at.attrelid = 'profiles.advertiser_contact_details'::regclass and at.attnum > 0
     and not at.attisdropped
     and at.attname in ('contact_email', 'contact_phone', 'contact_url')
     and pg_catalog.has_column_privilege('influx_intro_owner', at.attrelid, at.attnum, 'SELECT');
  if v_bad is not null then
    raise exception 'influx_intro_owner reads a contact of a brand: %', v_bad;
  end if;

  -- no member reaches the door
  if exists (select 1 from pg_catalog.pg_roles ro
              where ro.rolname in ('influx_advertiser', 'influx_creator', 'influx_agent',
                                   'influx_admin', 'influx_app', 'anon', 'authenticated')
                and pg_catalog.has_function_privilege(ro.oid,
                      'matching.introduction_email_context(bigint, text)', 'EXECUTE')) then
    raise exception 'a member or a non-worker role reaches matching.introduction_email_context';
  end if;

  -- no usable member left on the owner, no CREATE left
  select string_agg(format('%s in %s', mem.rolname, grp.rolname), ', ') into v_bad
    from pg_catalog.pg_auth_members m
    join pg_catalog.pg_roles mem on mem.oid = m.member
    join pg_catalog.pg_roles grp on grp.oid = m.roleid
   where grp.rolname = 'influx_intro_owner'
     and (mem.rolname <> current_user or m.set_option or m.inherit_option);
  if v_bad is not null then
    raise exception 'function owner left with a usable member: %', v_bad;
  end if;
  if pg_catalog.has_schema_privilege('influx_intro_owner', 'matching', 'CREATE') then
    raise exception 'influx_intro_owner kept CREATE on matching';
  end if;
end
$$;
