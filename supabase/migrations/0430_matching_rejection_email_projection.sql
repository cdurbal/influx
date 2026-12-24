-- =============================================================================
-- 0430_matching_rejection_email_projection
-- -----------------------------------------------------------------------------
-- Lot 4 / L4D, line fix-5 (jalons/l4d/fix-5.md; annexe § Revue L4DS-1, jalon, veto production, and
-- L4DS-2 joined; 13 RG45, RG68, RG70, RG111; 03 C(18); D45). Signalled I-4 (03): one definer
-- recreated at equal signature, owner and grants; one EXECUTE revoked from the two members.
--
-- 1. matching.introduction_email_context(bigint, text) recreated at equal signature, owner and grants
--    (copy of 0429 §2): for rejection_motivated, the origin and the reason are those the RECIPIENT's own
--    projection serves, matching.introductions_of(recipient, side, introduction) (0420), as 0412 b
--    promised ("the reason read at sending from the recipient's projection"). The initiator reads its
--    origin and the typed reason of its list (RG45); the party attached in the queue (0412 b) reads
--    the origin of its own submission and the neutral reason of its list (not_retained,
--    application_not_retained), never the other party's request nor the agent's judgement of it
--    (C(18), L4AS-1, L4DS-1). No row of the projection, or a row that does not read rejected: origin
--    and reason both NULL, and the worker fails the e-mail visibly (rejection_origin_unknown), nothing
--    sent. Every other kind is served as 0429 serves it.
-- 2. EXECUTE on matching.record_introduction_acceptance(uuid) (0408) revoked from influx_advertiser and
--    influx_creator (L4DS-2): matching.accept_introduction(uuid, boolean, uuid) (0426), of the same
--    owner, is the one door of an acceptance (the box ticked, RG70; the CGU version the screen showed,
--    RG68). The body of 0408 is unchanged; its owner keeps EXECUTE by ownership, no grant.
-- 3. End-state assertions.
--
-- RIGHTS (03 I-4, signalled): influx_worker keeps EXECUTE on matching.introduction_email_context(bigint,
-- text), alone; no table right is granted. influx_advertiser and influx_creator lose EXECUTE on
-- matching.record_introduction_acceptance(uuid) and keep it on matching.accept_introduction(uuid,
-- boolean, uuid). influx_intro_owner gains nothing: introductions_of (0420) is its own function and
-- reads, outside a member session, the rows its policies already open (introductions, submissions and
-- formats: using (true); accounts: accounts_intro_owner_recipient_select, 0406).
--
-- EC-L4D-fix-5 (micro-gaps, the safest choice):
--   EC-L4D-fix-5-1  a row of the projection whose state is not rejected (a line queued by hand, a
--                   state moved since) counts as no row: both NULL, the e-mail fails visibly, never a
--                   reason guessed from the introduction.
--
-- ROLLBACK: rerun 0429 §2 (the function); grant execute on function
-- matching.record_introduction_acceptance(uuid) to influx_advertiser, influx_creator.
-- =============================================================================

-- 1. The context function, recreated as its owner (03 P7 rule 5, window of 0004 §9) --------------------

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

  return query
  select v_email.introduction_id,
         v_email.email_kind::text,
         v_email.recipient_side::text,
         v_email.reminder_stage,
         v_email.locale::text,
         (select a.timezone from identity.accounts a where a.id = v_email.recipient_account_id),
         v_intro.reference,
         case when v_refusal then v_refusal_origin else v_intro.origin::text end,
         case when v_reveal then c.title end,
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
    left join campaigns.campaigns c on c.id = v_intro.campaign_id;
end
$$;

comment on function matching.introduction_email_context(bigint, text) is
  'l4d/modele.md §6 (0429, 0430; 13 RG45, RG78, RG88, RG94, RG111; 16 RG101; 03 C(18)): the facts of '
  'an introduction e-mail, for an introduction.email line of brevo_transactional in processing for '
  'p_worker (55000 otherwise; 22023 for a malformed worker; 42501 inside a member session). One row: '
  'email_kind, recipient_side, reminder_stage and locale of its journal line, the recipient''s time '
  'zone, the reference and origin; for rejection_motivated (0430, L4DS-1), the origin and the reason '
  'code of the RECIPIENT''s own projection, matching.introductions_of (the initiator: its origin and '
  'typed reason; the party attached in the queue: the origin of its own submission and the neutral '
  'reason of its list), both NULL when the projection serves no rejected row; for '
  'reveal_confirmation and agent_instruction of a revealed introduction: the campaign title and the '
  'brand''s internal reference (advertiser or agent recipient only, 09 RG16), revealed_at, the '
  'brand''s legal name, the creator''s public alias, the owner agent''s first name; for '
  'reveal_confirmation the CGU version label and acceptance instant of the recipient. Never an '
  'address, a phone, a page, an amount, a party''s text, a sub-reason, a decline reason nor the other '
  'party''s origin or reason. No row without a journal line. SECURITY DEFINER owned by '
  'influx_intro_owner, empty search_path; EXECUTE for influx_worker ONLY.';

revoke all on function matching.introduction_email_context(bigint, text)
  from public, anon, authenticated, service_role;
grant execute on function matching.introduction_email_context(bigint, text) to influx_worker;

-- 2. One door of an acceptance (L4DS-2; 13 RG68, RG70), as the owner, grantor of 0408 -------------

revoke execute on function matching.record_introduction_acceptance(uuid)
  from influx_advertiser, influx_creator;

comment on function matching.record_introduction_acceptance(uuid) is
  '0408, 0430 (13 RG68, RG74; modele §5; L4DS-2): the acceptance of the session''s member on its side of '
  'an approved introduction not revealed. The side and the CGU version in force of its language are '
  'read in base (55000 stale_terms when none); the parties and the owner FOR SHARE; 42501 '
  'account_suspended, 55000 introduction_unavailable when the other party is not active. Accepted '
  'under that version already: nothing written. Else the acceptance (or the re-acceptance of RG68, '
  'introduction.party_reaccepted), the acceptance at the screen, introduction.party_accepted {side, '
  'terms_version_id}; the reveal, through influx.reveal_ctx, when the other party''s acceptance is '
  'valid. 42501 introduction_forbidden otherwise. Returns its row of read_own_introductions(). '
  'SECURITY DEFINER owned by influx_intro_owner, empty search_path; NO EXECUTE granted since 0430: '
  'the members accept through matching.accept_introduction (0426), of the same owner, which checks '
  'the box and the CGU version shown first.';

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
  v_fn   record;
  v_bad  text;
begin
  -- the two doors and the acceptance body: influx_intro_owner, definer, empty search_path, their
  -- exact EXECUTE grantees (the owner apart)
  for v_fn in
    select * from (values
      ('matching.introduction_email_context(bigint, text)', 'influx_worker'),
      ('matching.accept_introduction(uuid, boolean, uuid)', 'influx_advertiser,influx_creator'),
      ('matching.record_introduction_acceptance(uuid)', '')) f (signature, grantees)
  loop
    if not exists (
         select 1 from pg_catalog.pg_proc p
          where p.oid = v_fn.signature::regprocedure
            and pg_catalog.pg_get_userbyid(p.proowner) = 'influx_intro_owner'
            and p.prosecdef
            and p.proconfig = array['search_path=""']
            and coalesce((select string_agg(pg_catalog.pg_get_userbyid(a.grantee), ','
                                            order by pg_catalog.pg_get_userbyid(a.grantee))
                            from pg_catalog.aclexplode(
                                   coalesce(p.proacl, pg_catalog.acldefault('f', p.proowner))) a
                           where a.privilege_type = 'EXECUTE' and a.grantee <> p.proowner), '')
                = v_fn.grantees) then
      raise exception '0430: % is not the definer of influx_intro_owner executed by [%] alone',
        v_fn.signature, v_fn.grantees;
    end if;
  end loop;

  -- no application role reaches the acceptance body, nor the context but the worker
  select string_agg(ro.rolname, ', ' order by ro.rolname) into v_bad
    from pg_catalog.pg_roles ro
   where ro.rolname in ('influx_advertiser', 'influx_creator', 'influx_agent', 'influx_admin',
                        'influx_app', 'influx_worker', 'anon', 'authenticated')
     and pg_catalog.has_function_privilege(ro.oid, 'matching.record_introduction_acceptance(uuid)',
                                           'EXECUTE');
  if v_bad is not null then
    raise exception '0430: a role executes record_introduction_acceptance directly: %', v_bad;
  end if;
  if exists (select 1 from pg_catalog.pg_roles ro
              where ro.rolname in ('influx_advertiser', 'influx_creator', 'influx_agent',
                                   'influx_admin', 'influx_app', 'anon', 'authenticated')
                and pg_catalog.has_function_privilege(ro.oid,
                      'matching.introduction_email_context(bigint, text)', 'EXECUTE')) then
    raise exception '0430: a member or a non-worker role reaches matching.introduction_email_context';
  end if;

  -- the door still calls the body of 0408, and the context reads the recipient's projection
  if position('matching.record_introduction_acceptance(p_introduction_id)'
              in pg_catalog.pg_get_functiondef(
                   'matching.accept_introduction(uuid, boolean, uuid)'::regprocedure)) = 0 then
    raise exception '0430: matching.accept_introduction does not call record_introduction_acceptance';
  end if;
  if position('matching.introductions_of(v_email.recipient_account_id'
              in pg_catalog.pg_get_functiondef(
                   'matching.introduction_email_context(bigint, text)'::regprocedure)) = 0 then
    raise exception '0430: introduction_email_context does not read the recipient''s projection';
  end if;

  -- the worker gains no table right
  if pg_catalog.has_any_column_privilege('influx_worker', 'matching.introductions',
                                         'SELECT, INSERT, UPDATE')
     or pg_catalog.has_any_column_privilege('influx_worker', 'matching.interest_submissions',
                                            'SELECT, INSERT, UPDATE')
     or pg_catalog.has_any_column_privilege('influx_worker', 'matching.introduction_emails',
                                            'SELECT, INSERT, UPDATE') then
    raise exception '0430: influx_worker holds a table right on matching';
  end if;

  -- no usable member left on the owner, no CREATE left, no BYPASSRLS nor SUPERUSER
  select string_agg(format('%s in %s', mem.rolname, grp.rolname), ', ') into v_bad
    from pg_catalog.pg_auth_members m
    join pg_catalog.pg_roles mem on mem.oid = m.member
    join pg_catalog.pg_roles grp on grp.oid = m.roleid
   where grp.rolname = 'influx_intro_owner'
     and (mem.rolname <> current_user or m.set_option or m.inherit_option);
  if v_bad is not null then
    raise exception '0430: function owner left with a usable member: %', v_bad;
  end if;
  if pg_catalog.has_schema_privilege('influx_intro_owner', 'matching', 'CREATE') then
    raise exception '0430: influx_intro_owner kept CREATE on matching';
  end if;
  if exists (select 1 from pg_catalog.pg_roles r
              where r.rolname = 'influx_intro_owner' and (r.rolbypassrls or r.rolsuper)) then
    raise exception '0430: influx_intro_owner holds BYPASSRLS or SUPERUSER';
  end if;
end
$$;
