-- =============================================================================
-- 0454_matching_own_campaign_revised_on.sql
-- L4K line fix-1 (jalons/l4k/fix-1.md; l4k/modele.md §3, which PREVAILS; 09 RG7, Q12; 17 C8; D45, D48,
-- D78). Finding of line 10: GET /v1/me/introductions never served campaignRevisedOn, so the line C8
-- « Campagne modifiée le {date} » of a creator's application could not appear.
--
-- The day of C8 is the day of the LAST line campaign_revised of matching.introduction_emails for the
-- application (modele §3), that is the e-mail the creator was sent itself (0452 §7.2). A new read door,
-- matching.read_own_campaign_revised_on(), answers for the session's own creator applications only: one
-- row per application with at least one such line, its id and that day (UTC), nothing else. Never the
-- text, a field, the regime nor an amount of the campaign; never a line sent to another account; nothing
-- for a brand, which is not granted the door and whose rows the door would not select anyway.
--
-- Signalled I-4: influx_intro_owner gains one SELECT policy on matching.introduction_emails, bound to the
-- session's account and to the kind campaign_revised (its column grants of 0426 are unchanged:
-- introduction_id, recipient_account_id, email_kind, created_at); the door is a SECURITY DEFINER owned by
-- influx_intro_owner, empty search_path, EXECUTE for influx_creator alone. No member role gains a right on
-- a table; the restrictive policy introduction_emails_no_member_access (0406) stays.
--
-- 1. The policy of influx_intro_owner.
-- 2. matching.read_own_campaign_revised_on() NEW.
-- 3. End-state assertions.
--
-- Micro-gaps:
--   EC-L4K-fix-1-1  the day is the UTC day of the journal line (the contract takes an ISO date); the
--                   e-mail itself states the day in the recipient's time zone, which may differ by one.
--   EC-L4K-fix-1-2  the door answers every own application holding such a line, closed or not; whether
--                   the line C8 shows is the screen's choice (applications-view.ts: a live application).
--
-- ROLLBACK: drop function matching.read_own_campaign_revised_on(); drop policy
-- introduction_emails_intro_owner_revised_select on matching.introduction_emails.
-- =============================================================================

-- 1. The policy of influx_intro_owner (03 I-4; modele §3) ---------------------------------------------

drop policy if exists introduction_emails_intro_owner_revised_select on matching.introduction_emails;
create policy introduction_emails_intro_owner_revised_select on matching.introduction_emails
  for select to influx_intro_owner
  using (email_kind = 'campaign_revised'
         and recipient_account_id = (select influx.current_account_id()));

-- 2. The member's door, as its owner (03 P7 rule 5, window of 0004 §9) --------------------------------

do $$
begin
  execute format('grant %I to %I with inherit false, set true', 'influx_intro_owner', current_user);
end
$$;
grant create on schema matching to influx_intro_owner;
set role influx_intro_owner;

create or replace function matching.read_own_campaign_revised_on()
returns table (
  introduction_id  uuid,
  revised_on       date
)
language sql
stable
security definer
set search_path = ''
as $$
  select e.introduction_id,
         (pg_catalog.max(e.created_at) at time zone 'UTC')::date
    from matching.introduction_emails e
    join matching.introductions i on i.id = e.introduction_id
   where (select influx.current_account_role())::text = 'creator'
     and e.email_kind = 'campaign_revised'
     and e.recipient_account_id = (select influx.current_account_id())
     and i.creator_account_id = (select influx.current_account_id())
     and i.origin = 'creator_application'
   group by e.introduction_id
   order by e.introduction_id
$$;

comment on function matching.read_own_campaign_revised_on() is
  '0454 (l4k/modele.md §3; 09 Q12; 17 C8): for the session''s own creator applications, the UTC day of '
  'the last line campaign_revised of matching.introduction_emails sent to the session''s account; one '
  'row per application holding one, none for a brand, another account or no session. Never a text, a '
  'field nor an amount of the campaign. SECURITY DEFINER owned by influx_intro_owner, empty '
  'search_path; EXECUTE for influx_creator alone.';

revoke all on function matching.read_own_campaign_revised_on()
  from public, anon, authenticated, service_role;
grant execute on function matching.read_own_campaign_revised_on() to influx_creator;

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
  -- 2.: a closed definer of influx_intro_owner, EXECUTE for influx_creator alone
  select string_agg(r.rolname, ', ') into v_bad
    from pg_catalog.pg_roles r
   where r.rolname in ('anon', 'authenticated', 'service_role', 'influx_app', 'influx_advertiser',
                       'influx_agent', 'influx_admin', 'influx_worker')
     and pg_catalog.has_function_privilege(r.oid, 'matching.read_own_campaign_revised_on()',
                                           'EXECUTE');
  if v_bad is not null then
    raise exception 'a role executes matching.read_own_campaign_revised_on(): %', v_bad;
  end if;
  if not exists (select 1 from pg_catalog.pg_proc p
                  where p.oid = 'matching.read_own_campaign_revised_on()'::regprocedure
                    and p.prosecdef
                    and pg_catalog.pg_get_userbyid(p.proowner) = 'influx_intro_owner'
                    and p.proconfig = array['search_path=""'])
     or not pg_catalog.has_function_privilege('influx_creator',
                                              'matching.read_own_campaign_revised_on()', 'EXECUTE') then
    raise exception 'the door of 0454 §2 is not a definer of influx_intro_owner executed by influx_creator';
  end if;

  -- 1.: no member role reads the journal of the e-mails, whatever the column
  select string_agg(r.rolname, ', ') into v_bad
    from pg_catalog.pg_roles r
   where r.rolname in ('anon', 'authenticated', 'influx_app', 'influx_advertiser', 'influx_creator')
     and pg_catalog.has_any_column_privilege(r.oid, 'matching.introduction_emails'::regclass, 'SELECT');
  if v_bad is not null then
    raise exception 'a member role reads matching.introduction_emails: %', v_bad;
  end if;

  -- 1.: the policy of the owner, bound to the session's account and to the kind
  if (select count(*) from pg_catalog.pg_policies
       where schemaname = 'matching' and tablename = 'introduction_emails'
         and policyname = 'introduction_emails_intro_owner_revised_select'
         and roles = array['influx_intro_owner']::name[] and cmd = 'SELECT'
         and qual like '%current_account_id()%' and qual like '%campaign_revised%') <> 1 then
    raise exception 'the policy of 0454 §1 is missing or not bound to the session''s account';
  end if;
end
$$;
