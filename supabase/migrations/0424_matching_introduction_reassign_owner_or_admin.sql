-- =============================================================================
-- 0422_matching_introduction_reassign_owner_or_admin
-- -----------------------------------------------------------------------------
-- L4C-fix-7 (L4CS-1, jalons/l4c/annexe.md § Revue; D50; 14 RG39 and l. 85; 03 l. 501; l4c-fiche
-- invariant 8): an introduction is reassigned by its owner or by an admin alone. 0410 asked a role and
-- the quality of a party only: an agent neither owner nor masked (13 RG35) could hand an approved
-- introduction, its deal and a seat in its conversation to himself or to a third, and 0421 served him
-- its candidates. D50: only the owner agent and the admin write; another agent reads and asks for the
-- reassignment.
--
-- 1. matching.reassign_introduction(uuid, uuid, text, text) recreated at equal signature (copy of 0410
--    §6): once the entry is known approved (55000 entry_closed first, unchanged: an entry that is not
--    approved has no owner, and its state is read in the queue), a caller who is neither its
--    owner_agent_id nor an admin is refused 42501 BEFORE the reason, the comment and the new owner are
--    judged (no oracle); the API answers it the one 404 of an unknown entry (introduction-queue/
--    refusals.ts). The reasons of 13 RG47, the history C(22), the deal, the conversation, the register,
--    the owner and the grants unchanged.
-- 2. matching.introduction_reassign_candidates(uuid) recreated at equal signature (copy of 0421 §6): the
--    same gate after entry_closed; the panel of the screen is drawn for the owner and an admin alone.
--
-- The admin is read from influx.current_account_role() once matching.require_introduction_agent(false)
-- has checked that role, its account_roles line, the active account and agent profile and aal2 (0409).
-- No new column, no new grant: CREATE OR REPLACE keeps the owner influx_intro_owner and the EXECUTE of
-- influx_agent and influx_admin.
--
-- ROLLBACK: recreate matching.reassign_introduction as in 0410 §6 and
-- matching.introduction_reassign_candidates as in 0421 §6, with their comments (as influx_intro_owner).
-- =============================================================================

do $$
begin
  execute format('grant %I to %I with inherit false, set true', 'influx_intro_owner', current_user);
end
$$;
grant create on schema matching to influx_intro_owner;
set role influx_intro_owner;

-- 1. Reassign (13 RG47, RG48; 03 C(22); 12 RG10; modele §2; D50): its owner or an admin alone ---------

create or replace function matching.reassign_introduction(
  p_introduction_id  uuid,
  p_new_owner_id     uuid,
  p_reason_code      text,
  p_comment          text
)
returns table (owner_agent_id uuid, deal_id uuid, conversation_id uuid)
language plpgsql
volatile
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  -- 13 RG47, EC-L4A-10-2
  c_reasons       constant text[] := array['absence', 'workload', 'conflict_of_interest', 'expertise',
                                           'portfolio_transfer', 'departure', 'other'];
  v_agent         uuid;
  v_intro         record;
  v_comment       text := nullif(pg_catalog.btrim(coalesce(p_comment, '')), '');
  v_deal          uuid;
  v_conversation  uuid;
begin
  v_agent := matching.require_introduction_agent(false);

  select i.id, i.status::text as status, i.origin::text as origin, i.advertiser_account_id,
         i.creator_account_id, i.owner_agent_id, i.identity_revealed_at, i.decided_at, i.created_at
    into v_intro
    from matching.introductions i
   where i.id = p_introduction_id
     for update;
  if not found or v_agent in (v_intro.advertiser_account_id, v_intro.creator_account_id) then
    raise exception 'forbidden' using errcode = 'insufficient_privilege';
  end if;
  -- an owner exists from the approval on (introductions_owner_when_approved)
  if v_intro.status <> 'approved' then
    raise exception 'entry_closed'
      using errcode = 'object_not_in_prerequisite_state', detail = 'entry_closed';
  end if;
  -- 0424 (L4CS-1; D50, 14 RG39): its owner or an admin alone, before any other check (no oracle);
  -- another agent asks for the reassignment
  if v_agent is distinct from v_intro.owner_agent_id
     and influx.current_account_role()::text is distinct from 'admin' then
    raise exception 'forbidden' using errcode = 'insufficient_privilege';
  end if;

  if p_reason_code is null or not (p_reason_code = any (c_reasons)) then
    raise exception 'reassignment_reason_invalid'
      using errcode = 'invalid_parameter_value', detail = 'reassignment_reason_invalid';
  end if;
  if p_reason_code = 'other' and v_comment is null then
    raise exception 'reassignment_comment_required'
      using errcode = 'invalid_parameter_value', detail = 'reassignment_comment_required';
  end if;
  if pg_catalog.length(v_comment) > 1000 then
    raise exception 'reassignment_comment_too_long'
      using errcode = 'invalid_parameter_value', detail = 'reassignment_comment_too_long';
  end if;
  if p_new_owner_id is null or p_new_owner_id = v_intro.owner_agent_id then
    raise exception 'new_owner_unchanged'
      using errcode = 'invalid_parameter_value', detail = 'new_owner_unchanged';
  end if;

  -- 15 RG36: never handed to a party nor to the owner agent of a party's account (parties FOR SHARE)
  if p_new_owner_id in (v_intro.advertiser_account_id, v_intro.creator_account_id)
     or exists (select 1
                  from identity.lock_introduction_parties(
                         array[v_intro.advertiser_account_id, v_intro.creator_account_id]) l
                 where l.owner_agent_id = p_new_owner_id) then
    raise exception 'new_owner_conflict'
      using errcode = 'invalid_parameter_value', detail = 'new_owner_conflict';
  end if;
  if not identity.lock_introduction_agent(p_new_owner_id) then
    raise exception 'new_owner_unavailable'
      using errcode = 'invalid_parameter_value', detail = 'new_owner_unavailable';
  end if;

  -- 03 C(22): the history kept, the open line closed, a new one opened (EC-L4A-10-6)
  if not exists (select 1 from backoffice.ownership_assignments o
                  where o.introduction_id = p_introduction_id and o.unassigned_at is null) then
    insert into backoffice.ownership_assignments
      (introduction_id, agent_account_id, assigned_at, assigned_by_account_id, reason_code)
    values (p_introduction_id, v_intro.owner_agent_id,
            least(coalesce(v_intro.decided_at, v_intro.created_at), pg_catalog.now()), null,
            case when v_intro.origin = 'influx_proposal' then 'influx_proposal'
                 else 'introduction_approved' end);
  end if;
  update backoffice.ownership_assignments o
     set unassigned_at = pg_catalog.now()
   where o.introduction_id = p_introduction_id and o.unassigned_at is null;
  insert into backoffice.ownership_assignments
    (introduction_id, agent_account_id, assigned_by_account_id, reason_code, reason_comment)
  values (p_introduction_id, p_new_owner_id, v_agent, p_reason_code, v_comment);

  update matching.introductions i
     set owner_agent_id = p_new_owner_id
   where i.id = p_introduction_id;

  if v_intro.identity_revealed_at is not null then
    -- modele §2: the deal and its line move in the same transaction (EC-L4A-10-7, EC-L4A-10-8)
    update billing.deals d
       set owner_agent_id = p_new_owner_id
     where d.introduction_id = p_introduction_id
    returning d.id into v_deal;
    if v_deal is not null then
      if not exists (select 1 from backoffice.ownership_assignments o
                      where o.deal_id = v_deal and o.unassigned_at is null) then
        insert into backoffice.ownership_assignments
          (deal_id, agent_account_id, assigned_at, assigned_by_account_id, reason_code)
        values (v_deal, v_intro.owner_agent_id,
                least(v_intro.identity_revealed_at, pg_catalog.now()), null, 'deal_created');
      end if;
      update backoffice.ownership_assignments o
         set unassigned_at = pg_catalog.now()
       where o.deal_id = v_deal and o.unassigned_at is null;
      insert into backoffice.ownership_assignments
        (deal_id, agent_account_id, assigned_by_account_id, reason_code, reason_comment)
      values (v_deal, p_new_owner_id, v_agent, p_reason_code, v_comment);
    end if;

    -- 12 RG10, 13 RG48: the new owner joins, the change told to both parties in the three channels;
    -- the previous owner stays (both kept)
    select c.id into v_conversation
      from messaging.conversations c
     where c.introduction_id = p_introduction_id and c.kind = 'introduction';
    if v_conversation is not null then
      if not exists (select 1 from messaging.conversation_participants p
                      where p.conversation_id = v_conversation
                        and p.account_id = p_new_owner_id
                        and p.left_at is null) then
        insert into messaging.conversation_participants
          (conversation_id, account_id, participant_role, added_by_account_id)
        values (v_conversation, p_new_owner_id, 'agent', v_agent);
      end if;
      insert into messaging.messages
        (id, conversation_id, channel, kind, system_event_code, system_params)
      select pg_catalog.gen_random_uuid(), v_conversation, ch.channel, 'system', 'agent.owner_changed',
             pg_catalog.jsonb_build_object('from_agent_id', v_intro.owner_agent_id,
                                           'to_agent_id', p_new_owner_id)
        from pg_catalog.unnest(array['common', 'advertiser_private', 'creator_private']
                                 ::messaging.message_channel[]) as ch(channel);
    end if;
  end if;

  -- last: identifiers and codes, never the comment
  perform audit.append('introduction.reassigned', 'introduction', p_introduction_id,
                       pg_catalog.jsonb_build_object('from_agent_id', v_intro.owner_agent_id,
                                                     'to_agent_id', p_new_owner_id,
                                                     'reason_code', p_reason_code,
                                                     'deal_id', v_deal,
                                                     'conversation_id', v_conversation));
  return query select p_new_owner_id, v_deal, v_conversation;
end
$$;

comment on function matching.reassign_introduction(uuid, uuid, text, text) is
  '0410, 0424 (13 RG47, RG48; 03 C(22); 12 RG10; modele §2; D50, 14 RG39): an agent or an admin in '
  'aal2 (42501; a party neither) reaches an approved introduction (55000 entry_closed otherwise); since '
  '0424 (L4CS-1) its owner_agent_id or an admin alone hands it over, any other agent 42501 before any '
  'other check. To p_new_owner_id with a reason of 13 RG47 (22023 reassignment_reason_invalid), other '
  'with its comment (22023 reassignment_comment_required, _too_long); 22023 new_owner_unchanged, '
  'new_owner_conflict (a party or the owner agent of a party''s account), new_owner_unavailable (not an '
  'active agent or admin). The open ownership line closed, a new one opened; after the reveal the deal '
  'and its line too, the new owner a participant, agent.owner_changed {from_agent_id, to_agent_id} in '
  'common and both private channels. LAST introduction.reassigned {from_agent_id, to_agent_id, '
  'reason_code, deal_id, conversation_id}. Returns the new owner, the deal, the conversation. SECURITY '
  'DEFINER owned by influx_intro_owner, empty search_path; EXECUTE for influx_agent and influx_admin.';

-- 2. The candidates of a reassignment (modele §7; 13 RG47; D50): for its owner or an admin alone ------

create or replace function matching.introduction_reassign_candidates(p_introduction_id uuid)
returns table (account_id uuid, first_name text)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_caller    uuid := matching.require_introduction_agent(false);
  v_intro     record;
  v_excluded  uuid[];
begin
  select i.status, i.owner_agent_id, i.advertiser_account_id, i.creator_account_id
    into v_intro
    from matching.introductions i
   where i.id = p_introduction_id;

  if not found then
    raise exception 'forbidden' using errcode = 'insufficient_privilege';
  end if;
  if matching.introduction_masked(v_intro.advertiser_account_id, v_intro.creator_account_id,
                                  v_caller) then
    raise exception 'forbidden' using errcode = 'insufficient_privilege';
  end if;
  -- 0410: an approved entry alone is reassigned
  if v_intro.status <> 'approved' then
    raise exception 'entry_closed'
      using errcode = 'object_not_in_prerequisite_state', detail = 'entry_closed';
  end if;
  -- 0424 (L4CS-1; D50, 14 RG39): the gate of matching.reassign_introduction, its owner or an admin
  if v_caller is distinct from v_intro.owner_agent_id
     and influx.current_account_role()::text is distinct from 'admin' then
    raise exception 'forbidden' using errcode = 'insufficient_privilege';
  end if;

  -- RG35 down to the list: the owner, the parties and the owner agents of their accounts
  select array_agg(x.id) filter (where x.id is not null)
    into v_excluded
    from (select v_intro.owner_agent_id as id
          union all select v_intro.advertiser_account_id
          union all select v_intro.creator_account_id
          union all
          select a.owner_agent_id
            from identity.accounts a
           where a.id in (v_intro.advertiser_account_id, v_intro.creator_account_id)) x;

  return query
  select c.account_id, c.first_name
    from identity.introduction_agent_candidates(v_excluded) c
   order by c.first_name, c.account_id;
end
$$;

comment on function matching.introduction_reassign_candidates(uuid) is
  'l4c/modele.md §7, 0424 (13 RG47; 15 RG35, RG36; D50): for the calling active agent or admin in aal2, '
  'the agents and admins a reassignment of the approved introduction p_introduction_id may name: '
  'active, with an active agent profile, minus its current owner, its parties and the owner agents of '
  'their accounts; id and first name, 200 at most. 42501 for an unknown one, a party and the mask (one '
  'answer); 55000 entry_closed outside approved; since 0424 (L4CS-1) 42501 for a caller neither its '
  'owner_agent_id nor an admin, the gate of matching.reassign_introduction. Writes nothing. SECURITY '
  'DEFINER owned by influx_intro_owner, empty search_path; EXECUTE for influx_agent, influx_admin.';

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
  v_fn  record;
begin
  -- owners, definers, empty search_path, exact EXECUTE grantees: unchanged by the replacement
  for v_fn in
    select * from (values
      ('matching.reassign_introduction(uuid, uuid, text, text)'),
      ('matching.introduction_reassign_candidates(uuid)')) f (signature)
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
                = 'influx_admin,influx_agent') then
      raise exception '0424: % is not the definer of influx_intro_owner executed by agents and admins alone',
        v_fn.signature;
    end if;
    -- the gate of the owner or the admin is in both bodies
    if position('influx.current_account_role()' in pg_catalog.pg_get_functiondef(
                  v_fn.signature::regprocedure)) = 0 then
      raise exception '0424: % lacks the gate of its owner or an admin', v_fn.signature;
    end if;
  end loop;

  -- no member reaches either door; no owner left with CREATE; no role with BYPASSRLS or SUPERUSER
  if exists (select 1 from pg_catalog.pg_roles ro
              where ro.rolname in ('influx_advertiser', 'influx_creator', 'influx_app', 'influx_worker',
                                   'anon', 'authenticated')
                and (pg_catalog.has_function_privilege(ro.oid,
                       'matching.reassign_introduction(uuid, uuid, text, text)', 'EXECUTE')
                     or pg_catalog.has_function_privilege(ro.oid,
                          'matching.introduction_reassign_candidates(uuid)', 'EXECUTE'))) then
    raise exception '0424: a member or a non-internal role reaches a reassignment';
  end if;
  if pg_catalog.has_schema_privilege('influx_intro_owner', 'matching', 'CREATE') then
    raise exception '0424: influx_intro_owner kept CREATE on matching';
  end if;
  if exists (select 1 from pg_catalog.pg_roles r
              where r.rolname = 'influx_intro_owner' and (r.rolbypassrls or r.rolsuper)) then
    raise exception '0424: influx_intro_owner holds BYPASSRLS or SUPERUSER';
  end if;
end
$$;
