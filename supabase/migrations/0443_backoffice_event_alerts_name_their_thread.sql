-- =============================================================================
-- 0443_backoffice_event_alerts_name_their_thread.sql
-- L4H line fix-1 (jalons/l4h/fix-1.md; l4h/annexe.md § Revue L4HU-B1, L4HU-J1; l4h/modele.md §4;
-- 15 RG64, RG70, RG87; 03 C(27); 18 T16).
--
-- An event alert names the thread it concerns, by identifiers alone, so the agent opens what he
-- classifies (RG50, RG87):
-- 1. messaging.detection_message_facts(uuid[]) (influx_read_definer, 0439) also returns the channel of
--    the member message: same signature, same filter (agent or administrator in aal2, member messages
--    only), same single grantee influx_intro_owner; still never a body nor an author's account.
-- 2. backoffice.list_event_alerts() also returns conversation_id, introduction_reference and
--    message_channel:
--      AL9 (message)      the thread and the channel of the message;
--      AL11 (report)      the thread of the report (no channel), under the policies of
--                         messaging.reports (C(27): the same rows event_alert_visible lets through);
--      AL75 (party_block) the introduction of the pair the session sees (an agent: one he owns; an
--                         administrator: any), the one with a conversation first, then the most
--                         recent; its conversation, channel common;
--      AL36 and others    null.
--    The rows are those of 0439 and 0440: backoffice.event_alert_visible() is untouched.
-- 3. End-state assertions (T16).
--
-- No new column, no new table right, no new policy: influx_intro_owner already reads
-- messaging.conversations (id, introduction_id, kind), matching.introductions (id, reference,
-- owner_agent_id, the pair, created_at), matching.party_blocks (id, the pair) and messaging.reports
-- under their policies; influx_read_definer already reads messaging.messages.channel.
-- matching.party_blocks (0317) is untouched.
--
-- Micro-gaps:
--   EC-L4H-fix-1-1  the channel of an AL9 is read through detection_message_facts, the one read of a
--                   member message influx_intro_owner holds (it reads no row of messaging.messages
--                   as an agent or an administrator).
--   EC-L4H-fix-1-2  AL75: among the introductions of the pair the session sees, the one with a
--                   conversation wins over a more recent one without (the block is posed from a
--                   thread), then the most recent; no introduction seen: all three null.
--
-- ROLLBACK: drop backoffice.list_event_alerts() and messaging.detection_message_facts(uuid[]), then
-- recreate them from 0439 §5 and §6.8 (same owners, same comments) with their grants of 0439 §5 and
-- §6.10 (EXECUTE to influx_intro_owner; to influx_agent and influx_admin).
-- =============================================================================

-- 1. The facts of member messages, with their channel (influx_read_definer) --------------------------

do $$
begin
  execute format('grant %I to %I with inherit false, set true', 'influx_read_definer', current_user);
end
$$;
grant create on schema messaging to influx_read_definer;
set role influx_read_definer;

drop function if exists messaging.detection_message_facts(uuid[]);

create function messaging.detection_message_facts(p_message_ids uuid[])
returns table (
  message_id       uuid,
  conversation_id  uuid,
  sender_role      messaging.participant_role,
  channel          messaging.message_channel
)
language sql
stable
security definer
set search_path = ''
as $$
  select m.id, m.conversation_id, m.sender_role, m.channel
    from messaging.messages m
   where m.id = any (p_message_ids)
     and m.kind = 'member'
     and influx.current_account_role()::text in ('agent', 'admin')
     and influx.has_aal2()
$$;

comment on function messaging.detection_message_facts(uuid[]) is
  '0439, 0443 (l4h/modele.md §3; X1; l4h fix-1): the conversation, the author''s role and the channel '
  'of the given member messages, for an agent or an administrator in aal2, nothing otherwise; never '
  'a body nor an author''s account. SECURITY DEFINER owned by influx_read_definer, empty '
  'search_path; EXECUTE for influx_intro_owner alone.';

revoke all on function messaging.detection_message_facts(uuid[])
  from public, anon, authenticated, service_role;
grant execute on function messaging.detection_message_facts(uuid[]) to influx_intro_owner;

reset role;
revoke create on schema messaging from influx_read_definer;
do $$
begin
  execute format('revoke %I from %I', 'influx_read_definer', current_user);
end
$$;

-- 2. The event alerts with the thread they concern (influx_intro_owner) ------------------------------

do $$
begin
  execute format('grant %I to %I with inherit false, set true', 'influx_intro_owner', current_user);
end
$$;
grant create on schema backoffice to influx_intro_owner;
set role influx_intro_owner;

drop function if exists backoffice.list_event_alerts();

create function backoffice.list_event_alerts()
returns table (
  alert_id                    uuid,
  alert_code                  text,
  subject_type                text,
  subject_id                  text,
  opened_at                   timestamptz,
  acknowledged_by_account_id  uuid,
  acknowledged_at             timestamptz,
  conversation_id             uuid,
  introduction_reference      text,
  message_channel             messaging.message_channel
)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_role     identity.account_role := messaging.require_internal_session();
  v_account  uuid := influx.current_account_id();
begin
  return query
    select a.id, a.alert_code, a.subject_type, a.subject_id, a.opened_at,
           a.acknowledged_by_account_id, a.acknowledged_at,
           coalesce(m.conversation_id, rp.conversation_id, bl.conversation_id),
           coalesce(i.reference, bl.reference),
           case
             when m.conversation_id is not null then m.channel
             when bl.conversation_id is not null then 'common'::messaging.message_channel
           end
      from backoffice.alert_instances a
      -- AL9: the thread and the channel of the member message (a null id elsewhere: no row)
      left join lateral (
             select f.conversation_id, f.channel
               from messaging.detection_message_facts(array[
                      case when a.alert_code = 'AL9' and a.subject_type = 'message'
                           then a.subject_id::uuid end]) f) m on true
      -- AL11: the thread of the report, under the policies of messaging.reports (C(27))
      left join lateral (
             select r.conversation_id
               from messaging.reports r
              where a.alert_code = 'AL11'
                and a.subject_type = 'report'
                and r.id::text = a.subject_id) rp on true
      -- AL75: the introduction of the pair the session sees, its conversation (EC-L4H-fix-1-2)
      left join lateral (
             select c.id as conversation_id, pi.reference
               from matching.party_blocks b
               join matching.introductions pi
                 on pi.advertiser_account_id = b.advertiser_account_id
                and pi.creator_account_id = b.creator_account_id
               left join messaging.conversations c on c.introduction_id = pi.id
              where a.alert_code = 'AL75'
                and a.subject_type = 'party_block'
                and b.id::text = a.subject_id
                and (v_role::text = 'admin' or pi.owner_agent_id = v_account)
              order by (c.id is not null) desc, pi.created_at desc, pi.id
              limit 1) bl on true
      left join messaging.conversations c on c.id = coalesce(m.conversation_id, rp.conversation_id)
      left join matching.introductions i on i.id = c.introduction_id
     where a.closed_at is null
       and backoffice.event_alert_visible(v_role, v_account, a.alert_code, a.subject_type,
                                          a.subject_id)
     order by a.opened_at desc, a.id
     limit 200;
end
$$;

comment on function backoffice.list_event_alerts() is
  '0439, 0443 (l4h/modele.md §4; 15 RG64, RG70, RG87; EC-L4H-02-5; l4h fix-1): the open event alerts '
  'an internal session receives (42501 forbidden), at most 200, the most recent first; the subject by '
  'its id, never its content; the thread it concerns by identifiers alone: AL9 the conversation, its '
  'reference and the channel of the message; AL11 the conversation of the report; AL75 the '
  'introduction of the pair the session sees (an agent: one he owns), its conversation, common; '
  'otherwise null. SECURITY DEFINER owned by influx_intro_owner, empty search_path; EXECUTE for '
  'influx_agent and influx_admin alone.';

revoke all on function backoffice.list_event_alerts()
  from public, anon, authenticated, service_role;
grant execute on function backoffice.list_event_alerts() to influx_agent, influx_admin;

reset role;
revoke create on schema backoffice from influx_intro_owner;
do $$
begin
  execute format('revoke %I from %I', 'influx_intro_owner', current_user);
end
$$;

-- 3. End-state assertions (T16) ----------------------------------------------------------------------

do $$
declare
  c_dynamic  constant text := '\mexecute\M|query_to_xml|query_to_json|dblink';
  c_leak     constant text := 'body|text_|excerpt|preview|snippet|extract|content|email|phone|author|account_id';
  v_fn       record;
  v_found    text;
begin
  for v_fn in
    select p.oid::regprocedure::text as name, p.prosecdef as definer,
           pg_catalog.pg_get_userbyid(p.proowner) as owner, p.proconfig as config,
           p.prosrc as source,
           coalesce((select pg_catalog.string_agg(coalesce(r.rolname, 'PUBLIC'), ','
                                                  order by r.rolname)
                       from pg_catalog.aclexplode(coalesce(p.proacl,
                                                           pg_catalog.acldefault('f', p.proowner))) a
                       left join pg_catalog.pg_roles r on r.oid = a.grantee
                      where a.privilege_type = 'EXECUTE' and a.grantee <> p.proowner), '') as grantees,
           e.owner as expected_owner, e.grantees as expected_grantees
      from (values
              ('messaging.detection_message_facts(uuid[])', 'influx_read_definer',
               'influx_intro_owner'),
              ('backoffice.list_event_alerts()', 'influx_intro_owner',
               'influx_admin,influx_agent'))
           e (name, owner, grantees)
      join pg_catalog.pg_proc p on p.oid = e.name::regprocedure
  loop
    if not v_fn.definer or v_fn.owner <> v_fn.expected_owner
       or v_fn.config is distinct from array['search_path=""']
       or v_fn.source ~* c_dynamic
       or v_fn.grantees is distinct from v_fn.expected_grantees then
      raise exception 'T16 0443: % is not the door of fix-1 (%, %)', v_fn.name, v_fn.owner,
        v_fn.grantees;
    end if;
  end loop;

  -- the thread by identifiers alone: no output column names a content, an author nor an account
  -- (but acknowledged_by_account_id, the agent who acknowledged the alert, served since 0439)
  select pg_catalog.string_agg(p.proname || '.' || n.arg, ', ') into v_found
    from pg_catalog.pg_proc p
   cross join lateral rows from (pg_catalog.unnest(p.proargnames),
                                 pg_catalog.unnest(p.proargmodes)) n (arg, mode)
   where p.oid in ('messaging.detection_message_facts(uuid[])'::regprocedure,
                   'backoffice.list_event_alerts()'::regprocedure)
     and n.mode = 't'
     and n.arg ~* c_leak
     and n.arg <> 'acknowledged_by_account_id';
  if v_found is not null then
    raise exception 'T16 0443: an output column names what the doors never serve (%)', v_found;
  end if;

  if pg_catalog.pg_get_function_result('backoffice.list_event_alerts()'::regprocedure)
       !~ 'conversation_id uuid, introduction_reference text, message_channel messaging\.message_channel\)$' then
    raise exception 'T16 0443: list_event_alerts() does not name the thread of its alerts';
  end if;
end
$$;
