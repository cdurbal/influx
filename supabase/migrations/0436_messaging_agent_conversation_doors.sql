-- =============================================================================
-- 0436_messaging_agent_conversation_doors.sql
-- L4G line 02 (jalons/l4g/02.md; l4g/modele.md §2, §3, §8; 12 RG16, RG35, RG40, RG51 to RG54,
-- RG116, RG133, RG153 to RG155; messaging-spec; 18 T16).
--
-- The agent's conversation list, the frame of a thread and the agent's send, through doors of
-- influx_intro_owner; X1 (0435) stays whole: an agent or an administrator has no right on a table
-- of a conversation, and no door of this migration serves a character of a message.
--
-- 1. Policies of influx_intro_owner in an internal session (an agent or an administrator in aal2):
--    the INSERT of the agent's own member message, as an active agent participant (modele §3, never
--    read back: the send uses no RETURNING); its send keys and its refusals of the caps; the read
--    cursor of a party, for the notification cycle of 0434 alone (EC-L4G-02-6).
-- 2. Three helpers of influx_read_definer, executed by influx_intro_owner alone, that never return
--    a body (modele §2): the metadata of each channel of the session's conversations (last message:
--    id, date, kind, author, agent's first name; member messages of others after the session's
--    cursor; the last member message when a party wrote it), the first names of agents, the counts
--    of the session's member messages over the windows of RG40.
-- 3. Doors of influx_intro_owner, EXECUTE for influx_agent and influx_admin alone:
--    list_agent_conversations (modele §2: active agent participant, 30 per page, key (last activity,
--    id), search on the brand, the creator, the campaign and the references, never the text; closed
--    and archived included; « À répondre »; unread by space in the selector's order; writes
--    nothing); read_agent_conversation (the frame: any agent in aal2, parties named without e-mail
--    nor telephone, active agents, state, is_participant, read_reason_required, a fresh
--    read_session_id; neither amount nor deal; not logged); read_agent_conversation_activity (the
--    dates of each channel, free (D132); for a participant its unread and its awaiting reply);
--    send_agent_message (modele §3: idempotent by channel, the caps of RG40 returned, never raised;
--    the triggers of 0405 and 0434 unchanged, open -> active on the first common message, RG16).
-- 4. End-state assertions (T16).
--
-- The agent's cursor is the one read_conversation() (0435) moves, forward only; no door here moves
-- it, serves it, nor serves a party's cursor (RG52, RG54, RG133).
--
-- Errors: 42501 forbidden (no agent nor administrator session, aal1, an account not active or not
-- holding the session's role); P0002 not_found (an unknown conversation, a direct exchange);
-- 22023 page_key_invalid, query_invalid, channel_required, idempotency_key_required, body_invalid;
-- 55000 not_participant, message_caps_missing; from the trigger of 0405: 55000
-- conversation_not_writable.
--
-- Micro-gaps:
--   EC-L4G-02-1  a direct exchange (L4J) is neither listed nor served (P0002 not_found): no such
--                conversation exists before L4J, and its object is not readable by the owner;
--                the search covers the brand, the creator's alias, the campaign title and
--                reference and the introduction's reference.
--   EC-L4G-02-2  the creator is named by the alias of its public profile and the brand by its
--                legal name, as the queues of 0421 (T1-R: the owner keeps ONE policy on the social
--                accounts); a deleted account gives a null name.
--   EC-L4G-02-3  « À répondre » of a conversation is the oldest channel whose last member message
--                came from a party (awaiting_since); the list keeps its order by last activity.
--   EC-L4G-02-4  the frame names the active agents (account ids and first names, by first name) and
--                the owner agent; write_refusal is not_participant or conversation_not_writable
--                (an agent writes during a pause and despite a block, 0405).
--   EC-L4G-02-5  the search is trimmed, case-insensitive, 1 to 100 characters (22023
--                query_invalid beyond); an empty one counts as none.
--   EC-L4G-02-6  in an agent session the owner reads the cursor of a party of a conversation where
--                the session is an active agent participant, so that the cycle of 0434 is the
--                recipient's (without it every agent message had the cycle never, and a party who
--                had read was never told again); no door serves it.
--   EC-L4G-02-7  the activity of a thread is its own door (the polling of D132), and the frame and
--                the list compute the last activity from the channel activity of 0405.
--
-- ROLLBACK: drop the four doors, messaging.require_internal_session() and the three helpers; drop
-- the policies of 1.
-- =============================================================================

-- 1. Policies of influx_intro_owner in an internal session -------------------------------------------

-- 1.1 the agent's own member message, as an active agent participant (modele §3); the trigger of
--     0405 judges the rest (closed or archived)
drop policy if exists messages_intro_owner_agent_insert on messaging.messages;
create policy messages_intro_owner_agent_insert on messaging.messages
  for insert to influx_intro_owner
  with check ((select influx.current_account_role()) in ('agent', 'admin')
              and (select influx.has_aal2())
              and kind = 'member'
              and sender_role = 'agent'
              and sender_account_id = (select influx.current_account_id())
              and system_event_code is null
              and exists (select 1
                            from messaging.conversation_participants p
                           where p.conversation_id = messages.conversation_id
                             and p.account_id = (select influx.current_account_id())
                             and p.participant_role = 'agent'
                             and p.left_at is null));

-- 1.2 the send keys and the refusals of the caps of the session's own account
drop policy if exists message_send_keys_intro_owner_agent_select on messaging.message_send_keys;
create policy message_send_keys_intro_owner_agent_select on messaging.message_send_keys
  for select to influx_intro_owner
  using ((select influx.current_account_role()) in ('agent', 'admin')
         and (select influx.has_aal2())
         and account_id = (select influx.current_account_id()));
drop policy if exists message_send_keys_intro_owner_agent_insert on messaging.message_send_keys;
create policy message_send_keys_intro_owner_agent_insert on messaging.message_send_keys
  for insert to influx_intro_owner
  with check ((select influx.current_account_role()) in ('agent', 'admin')
              and (select influx.has_aal2())
              and account_id = (select influx.current_account_id()));

drop policy if exists message_cap_refusals_intro_owner_agent_select
  on messaging.message_cap_refusals;
create policy message_cap_refusals_intro_owner_agent_select on messaging.message_cap_refusals
  for select to influx_intro_owner
  using ((select influx.current_account_role()) in ('agent', 'admin')
         and (select influx.has_aal2())
         and account_id = (select influx.current_account_id()));
drop policy if exists message_cap_refusals_intro_owner_agent_insert
  on messaging.message_cap_refusals;
create policy message_cap_refusals_intro_owner_agent_insert on messaging.message_cap_refusals
  for insert to influx_intro_owner
  with check ((select influx.current_account_role()) in ('agent', 'admin')
              and (select influx.has_aal2())
              and account_id = (select influx.current_account_id()));
drop policy if exists message_cap_refusals_intro_owner_agent_update
  on messaging.message_cap_refusals;
create policy message_cap_refusals_intro_owner_agent_update on messaging.message_cap_refusals
  for update to influx_intro_owner
  using ((select influx.current_account_role()) in ('agent', 'admin')
         and (select influx.has_aal2())
         and account_id = (select influx.current_account_id()))
  with check ((select influx.current_account_role()) in ('agent', 'admin')
              and (select influx.has_aal2())
              and account_id = (select influx.current_account_id()));

-- 1.3 EC-L4G-02-6: the cursor of a party, in a channel of its constant list, of a conversation where
--     the session is an active agent participant: read by messaging.message_notification_cycle()
--     (0434) when an agent's message is inserted, never by a door
drop policy if exists conversation_reads_intro_owner_agent_notification_select
  on messaging.conversation_reads;
create policy conversation_reads_intro_owner_agent_notification_select
  on messaging.conversation_reads
  for select to influx_intro_owner
  using ((select influx.current_account_role()) in ('agent', 'admin')
         and (select influx.has_aal2())
         and exists (select 1
                       from messaging.conversation_participants q
                      where q.conversation_id = conversation_reads.conversation_id
                        and q.account_id = conversation_reads.account_id
                        and q.participant_role in ('advertiser', 'creator')
                        and (conversation_reads.channel = 'common'
                             or conversation_reads.channel::text
                                = q.participant_role::text || '_private'))
         and exists (select 1
                       from messaging.conversation_participants g
                      where g.conversation_id = conversation_reads.conversation_id
                        and g.account_id = (select influx.current_account_id())
                        and g.participant_role = 'agent'
                        and g.left_at is null));

-- 2. The helpers of influx_read_definer, created as their owner (03 P7 rule 5) ------------------------

do $$
begin
  execute format('grant %I to %I with inherit false, set true', 'influx_read_definer', current_user);
end
$$;
grant create on schema messaging to influx_read_definer;
set role influx_read_definer;

-- 2.1 the metadata of the three channels of each conversation where the session is an active agent
--     participant, in the selector's order; never a body (modele §2; RG51, RG155)
create or replace function messaging.agent_channel_metadata(p_conversation_ids uuid[])
returns table (
  conversation_id        uuid,
  channel                messaging.message_channel,
  last_message_id        uuid,
  last_message_at        timestamptz,
  last_message_kind      messaging.message_kind,
  last_message_author    text,
  last_agent_first_name  text,
  unread_count           integer,
  awaiting_since         timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  with caller as (
    select influx.current_account_id() as account_id
     where influx.current_account_role()::text in ('agent', 'admin')
       and influx.has_aal2()),
  mine as (
    select distinct p.conversation_id, c.account_id as caller_id
      from caller c
      join messaging.conversation_participants p
        on p.account_id = c.account_id
       and p.participant_role = 'agent'
       and p.left_at is null
     where p.conversation_id = any (p_conversation_ids)),
  cursors as (
    select r.conversation_id, r.channel, s.created_at, s.id
      from mine x
      join messaging.conversation_reads r
        on r.conversation_id = x.conversation_id
       and r.account_id = x.caller_id
      join messaging.messages s
        on s.id = r.last_read_message_id
       and s.conversation_id = r.conversation_id
       and s.channel = r.channel)
  select x.conversation_id, k.channel, l.id, l.created_at, l.kind,
         case when l.id is null or l.kind = 'system' then null
              when l.sender_account_id = x.caller_id then 'self'
              else l.sender_role::text end,
         case when l.kind = 'member' and l.sender_role = 'agent'
              then (select ap.first_name from identity.agent_profiles ap
                     where ap.account_id = l.sender_account_id) end,
         (select pg_catalog.count(*)::integer
            from messaging.messages m
           where m.conversation_id = x.conversation_id
             and m.channel = k.channel
             and m.kind = 'member'
             and m.sender_account_id is distinct from x.caller_id
             and not exists (select 1 from cursors s
                              where s.conversation_id = x.conversation_id
                                and s.channel = k.channel
                                and (m.created_at, m.id) <= (s.created_at, s.id))),
         (select case when w.sender_role in ('advertiser', 'creator') then w.created_at end
            from messaging.messages w
           where w.conversation_id = x.conversation_id
             and w.channel = k.channel
             and w.kind = 'member'
           order by w.created_at desc, w.id desc
           limit 1)
    from mine x
   cross join (values ('advertiser_private'::messaging.message_channel, 1),
                      ('common'::messaging.message_channel, 2),
                      ('creator_private'::messaging.message_channel, 3)) k (channel, position)
    left join lateral (select m.id, m.created_at, m.kind, m.sender_account_id, m.sender_role
                         from messaging.messages m
                        where m.conversation_id = x.conversation_id
                          and m.channel = k.channel
                        order by m.created_at desc, m.id desc
                        limit 1) l on true
   order by x.conversation_id, k.position
$$;

comment on function messaging.agent_channel_metadata(uuid[]) is
  '0436 (l4g/modele.md §2; 12 RG51, RG133, RG155): for each given conversation where the session (an '
  'agent or an administrator in aal2) is an active agent participant, its three channels in the '
  'selector''s order (advertiser_private, common, creator_private): the last message''s id, date, '
  'kind, author (self, agent, advertiser, creator; null for a system message) and agent''s first '
  'name; the member messages of others after the session''s cursor of the channel; the date of the '
  'last member message when a party wrote it (« À répondre »). Never a body. SECURITY DEFINER owned '
  'by influx_read_definer, empty search_path; EXECUTE for influx_intro_owner alone.';

-- 2.2 the first names of agents, for an internal session (agents read agent_profiles in aal2)
create or replace function messaging.agent_first_names(p_account_ids uuid[])
returns table (
  account_id  uuid,
  first_name  text
)
language sql
stable
security definer
set search_path = ''
as $$
  select ap.account_id, ap.first_name
    from identity.agent_profiles ap
   where ap.account_id = any (p_account_ids)
     and influx.current_account_role()::text in ('agent', 'admin')
     and influx.has_aal2()
$$;

comment on function messaging.agent_first_names(uuid[]) is
  '0436 (l4g/modele.md §2; 12 RG129): the first names of the given agents, for an agent or an '
  'administrator in aal2 (who read identity.agent_profiles directly), nothing otherwise. SECURITY '
  'DEFINER owned by influx_read_definer, empty search_path; EXECUTE for influx_intro_owner alone.';

-- 2.3 the counts of RG40 over the session's member messages, and when a send is accepted again
create or replace function messaging.agent_message_cap_counts(
  p_minute_max  integer,
  p_day_max     integer)
returns table (
  minute_count    integer,
  day_count       integer,
  minute_free_at  timestamptz,
  day_free_at     timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_account      uuid := influx.current_account_id();
  v_role         identity.account_role := influx.current_account_role();
  v_minute       integer;
  v_day          integer;
  v_minute_free  timestamptz;
  v_day_free     timestamptz;
begin
  if v_account is null or v_role is null or v_role::text not in ('agent', 'admin')
     or not influx.has_aal2() or p_minute_max is null or p_day_max is null then
    raise exception 'forbidden' using errcode = 'insufficient_privilege', detail = 'forbidden';
  end if;
  select pg_catalog.count(*) filter (where m.created_at > pg_catalog.now() - interval '1 minute'),
         pg_catalog.count(*)
    into v_minute, v_day
    from messaging.messages m
   where m.sender_account_id = v_account
     and m.kind = 'member'
     and m.created_at > pg_catalog.now() - interval '24 hours';
  -- the oldest message whose exit brings the count under its cap (the rule of send_message, 0433)
  if v_minute >= p_minute_max then
    select m.created_at + interval '1 minute' into v_minute_free
      from messaging.messages m
     where m.sender_account_id = v_account
       and m.kind = 'member'
       and m.created_at > pg_catalog.now() - interval '1 minute'
     order by m.created_at, m.id
    offset v_minute - p_minute_max
     limit 1;
  end if;
  if v_day >= p_day_max then
    select m.created_at + interval '24 hours' into v_day_free
      from messaging.messages m
     where m.sender_account_id = v_account
       and m.kind = 'member'
       and m.created_at > pg_catalog.now() - interval '24 hours'
     order by m.created_at, m.id
    offset v_day - p_day_max
     limit 1;
  end if;
  return query select v_minute, v_day, v_minute_free, v_day_free;
end
$$;

comment on function messaging.agent_message_cap_counts(integer, integer) is
  '0436 (l4g/modele.md §3; 12 RG40; EC-L4G-A-4): the member messages of the session (an agent or an '
  'administrator in aal2) over the last minute and the last 24 hours, and, for each cap reached, the '
  'instant a send is accepted again (the rule of send_message, 0433). 42501 forbidden otherwise. '
  'SECURITY DEFINER owned by influx_read_definer, empty search_path; EXECUTE for influx_intro_owner '
  'alone.';

revoke all on function messaging.agent_channel_metadata(uuid[])
  from public, anon, authenticated, service_role;
revoke all on function messaging.agent_first_names(uuid[])
  from public, anon, authenticated, service_role;
revoke all on function messaging.agent_message_cap_counts(integer, integer)
  from public, anon, authenticated, service_role;
grant execute on function messaging.agent_channel_metadata(uuid[]) to influx_intro_owner;
grant execute on function messaging.agent_first_names(uuid[]) to influx_intro_owner;
grant execute on function messaging.agent_message_cap_counts(integer, integer)
  to influx_intro_owner;

reset role;
revoke create on schema messaging from influx_read_definer;
do $$
begin
  execute format('revoke %I from %I', 'influx_read_definer', current_user);
end
$$;

-- 3. The doors of influx_intro_owner, created as their owner -------------------------------------------

do $$
begin
  execute format('grant %I to %I with inherit false, set true', 'influx_intro_owner', current_user);
end
$$;
grant create on schema messaging to influx_intro_owner;
set role influx_intro_owner;

-- 3.1 the internal session: an agent or an administrator in aal2, its account active and holding
--     the session's role (the check of read_conversation, 0435)
create or replace function messaging.require_internal_session()
returns identity.account_role
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
  v_account  uuid := influx.current_account_id();
  v_role     identity.account_role := influx.current_account_role();
begin
  if v_account is null or v_role is null or v_role::text not in ('agent', 'admin')
     or not influx.has_aal2()
     or not exists (select 1
                      from identity.accounts a
                      join identity.account_roles r on r.account_id = a.id and r.role = v_role
                     where a.id = v_account and a.status = 'active') then
    raise exception 'forbidden' using errcode = 'insufficient_privilege', detail = 'forbidden';
  end if;
  return v_role;
end
$$;

comment on function messaging.require_internal_session() is
  '0436 (l4g/modele.md §2): the role of an agent or administrator session in aal2 whose account is '
  'active and holds it, or 42501 forbidden. SECURITY INVOKER owned by influx_intro_owner, called by '
  'its doors alone.';

-- 3.2 the list (modele §2; RG153 to RG155): 30 per page, by (last activity, id) descending
create or replace function messaging.list_agent_conversations(
  p_query                   text default null,
  p_awaiting_reply          boolean default false,
  p_before_activity_at      timestamptz default null,
  p_before_conversation_id  uuid default null)
returns table (
  conversation_id                uuid,
  introduction_id                uuid,
  reference                      text,
  campaign_id                    uuid,
  campaign_title                 text,
  campaign_reference             text,
  brand_name                     text,
  creator_alias                  text,
  state                          messaging.conversation_state,
  last_activity_at               timestamptz,
  last_message_at                timestamptz,
  last_message_channel           messaging.message_channel,
  last_message_author            text,
  last_message_agent_first_name  text,
  unread_advertiser_private      integer,
  unread_common                  integer,
  unread_creator_private         integer,
  awaiting_reply                 boolean,
  awaiting_since                 timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_role    identity.account_role := messaging.require_internal_session();
  v_caller  uuid := influx.current_account_id();
  v_query   text := nullif(pg_catalog.btrim(p_query), '');
begin
  if (p_before_activity_at is null) <> (p_before_conversation_id is null) then
    raise exception 'page_key_invalid'
      using errcode = 'invalid_parameter_value', detail = 'page_key_invalid';
  end if;
  if v_query is not null and pg_catalog.char_length(v_query) > 100 then
    raise exception 'query_invalid'
      using errcode = 'invalid_parameter_value', detail = 'query_invalid';
  end if;
  v_query := pg_catalog.lower(v_query);

  return query
    with mine as (
      -- RG153: the conversations where the session is an active agent participant, closed and
      -- archived included (RG154)
      select c.id, c.introduction_id, c.state, i.reference, i.campaign_id,
             k.title, k.internal_reference, b.legal_name, a.alias,
             -- EC-L4F-01-10: the key at the millisecond the API serves
             pg_catalog.date_trunc('milliseconds',
               coalesce((select pg_catalog.max(y.last_message_at)
                           from messaging.conversation_channel_activity y
                          where y.conversation_id = c.id),
                        c.opened_at)) as last_at
        from messaging.conversation_participants p
        join messaging.conversations c on c.id = p.conversation_id and c.kind = 'introduction'
        join matching.introductions i on i.id = c.introduction_id
        left join campaigns.campaigns k on k.id = i.campaign_id and k.erased_at is null
        left join lateral (select ap.legal_name
                             from profiles.advertiser_profiles ap
                             join identity.accounts u
                               on u.id = ap.account_id and u.status <> 'deleted'
                            where ap.account_id = i.advertiser_account_id) b on true
        left join lateral (select cp.alias
                             from profiles.creator_public_profiles cp
                             join identity.accounts u
                               on u.id = cp.account_id and u.status <> 'deleted'
                            where cp.account_id = i.creator_account_id) a on true
       where p.account_id = v_caller
         and p.participant_role = 'agent'
         and p.left_at is null),
    matched as (
      -- RG154, RG62: the names, the campaign and the references, never the text of a message
      select x.*
        from mine x
       where v_query is null
          or pg_catalog.strpos(pg_catalog.lower(x.reference), v_query) > 0
          or pg_catalog.strpos(pg_catalog.lower(coalesce(x.legal_name, '')), v_query) > 0
          or pg_catalog.strpos(pg_catalog.lower(coalesce(x.alias, '')), v_query) > 0
          or pg_catalog.strpos(pg_catalog.lower(coalesce(x.title, '')), v_query) > 0
          or pg_catalog.strpos(pg_catalog.lower(coalesce(x.internal_reference, '')), v_query) > 0),
    meta as (
      select * from messaging.agent_channel_metadata(array(select z.id from matched z))),
    folded as (
      select t.conversation_id as id,
             (pg_catalog.array_agg(t.last_message_at order by t.last_message_at desc,
                                   t.last_message_id desc)
                filter (where t.last_message_id is not null))[1] as last_message_at,
             (pg_catalog.array_agg(t.channel order by t.last_message_at desc, t.last_message_id desc)
                filter (where t.last_message_id is not null))[1] as last_channel,
             (pg_catalog.array_agg(t.last_message_author order by t.last_message_at desc,
                                   t.last_message_id desc)
                filter (where t.last_message_id is not null))[1] as last_author,
             (pg_catalog.array_agg(t.last_agent_first_name order by t.last_message_at desc,
                                   t.last_message_id desc)
                filter (where t.last_message_id is not null))[1] as last_agent_first_name,
             pg_catalog.max(t.unread_count) filter (where t.channel = 'advertiser_private')
               as unread_advertiser_private,
             pg_catalog.max(t.unread_count) filter (where t.channel = 'common') as unread_common,
             pg_catalog.max(t.unread_count) filter (where t.channel = 'creator_private')
               as unread_creator_private,
             pg_catalog.min(t.awaiting_since) as awaiting_since
        from meta t
       group by t.conversation_id)
    select x.id, x.introduction_id, x.reference, x.campaign_id, x.title, x.internal_reference,
           x.legal_name, x.alias, x.state, x.last_at,
           f.last_message_at, f.last_channel, f.last_author, f.last_agent_first_name,
           coalesce(f.unread_advertiser_private, 0), coalesce(f.unread_common, 0),
           coalesce(f.unread_creator_private, 0),
           f.awaiting_since is not null, f.awaiting_since
      from matched x
      left join folded f on f.id = x.id
     where (not coalesce(p_awaiting_reply, false) or f.awaiting_since is not null)
       and (p_before_activity_at is null
            or (x.last_at, x.id) < (p_before_activity_at, p_before_conversation_id))
     order by x.last_at desc, x.id desc
     limit 30;
end
$$;

comment on function messaging.list_agent_conversations(text, boolean, timestamptz, uuid) is
  '0436 (l4g/modele.md §2; 12 RG153 to RG155): the conversations of introductions where the session '
  '(an agent or an administrator in aal2, 42501 forbidden otherwise) is an active agent participant, '
  'closed and archived included, 30 per page by (last_activity_at, conversation_id) descending, '
  'strictly before the given key (both or none, 22023 page_key_invalid). A search (trimmed, 1 to 100 '
  'characters, 22023 query_invalid) on the reference, the brand, the creator''s alias, the campaign '
  'title and reference, never the text; « À répondre » keeps the conversations whose last member '
  'message of a channel came from a party. Per row: the parties, the campaign, the state, the last '
  'activity, the author, space and date of the last message without any excerpt, the unread by '
  'space in the selector''s order. Writes nothing. SECURITY DEFINER owned by influx_intro_owner, '
  'empty search_path; EXECUTE for influx_agent and influx_admin alone.';

-- 3.3 the frame of a thread (modele §2): any agent in aal2, not logged
create or replace function messaging.read_agent_conversation(p_conversation_id uuid)
returns table (
  conversation_id         uuid,
  introduction_id         uuid,
  reference               text,
  campaign_id             uuid,
  campaign_title          text,
  campaign_reference      text,
  brand_name              text,
  creator_alias           text,
  owner_agent_first_name  text,
  agent_account_ids       uuid[],
  agent_first_names       text[],
  state                   messaging.conversation_state,
  opened_at               timestamptz,
  last_activity_at        timestamptz,
  is_participant          boolean,
  read_reason_required    boolean,
  read_session_id         uuid,
  write_refusal           text
)
language plpgsql
volatile
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_role         identity.account_role := messaging.require_internal_session();
  v_caller       uuid := influx.current_account_id();
  v_conv         record;
  v_intro        record;
  v_participant  boolean;
  v_agents       uuid[];
begin
  select c.id, c.introduction_id, c.state, c.opened_at into v_conv
    from messaging.conversations c
   where c.id = p_conversation_id and c.kind = 'introduction';
  if not found then
    raise exception 'not_found' using errcode = 'no_data_found', detail = 'not_found';
  end if;
  select i.reference, i.campaign_id, i.owner_agent_id, i.advertiser_account_id,
         i.creator_account_id
    into v_intro
    from matching.introductions i
   where i.id = v_conv.introduction_id;
  v_participant := exists (select 1
                             from messaging.conversation_participants p
                            where p.conversation_id = v_conv.id
                              and p.account_id = v_caller
                              and p.participant_role = 'agent'
                              and p.left_at is null);
  select coalesce(pg_catalog.array_agg(p.account_id), array[]::uuid[]) into v_agents
    from messaging.conversation_participants p
   where p.conversation_id = v_conv.id
     and p.participant_role = 'agent'
     and p.left_at is null;

  return query
    with agents as (
      select g.id, n.first_name
        from pg_catalog.unnest(v_agents) g (id)
        left join messaging.agent_first_names(v_agents) n on n.account_id = g.id)
    select v_conv.id, v_conv.introduction_id, v_intro.reference, v_intro.campaign_id,
           (select k.title from campaigns.campaigns k
             where k.id = v_intro.campaign_id and k.erased_at is null),
           (select k.internal_reference from campaigns.campaigns k
             where k.id = v_intro.campaign_id and k.erased_at is null),
           (select ap.legal_name
              from profiles.advertiser_profiles ap
              join identity.accounts u on u.id = ap.account_id and u.status <> 'deleted'
             where ap.account_id = v_intro.advertiser_account_id),
           (select cp.alias
              from profiles.creator_public_profiles cp
              join identity.accounts u on u.id = cp.account_id and u.status <> 'deleted'
             where cp.account_id = v_intro.creator_account_id),
           (select n.first_name
              from messaging.agent_first_names(array[v_intro.owner_agent_id]) n),
           coalesce((select pg_catalog.array_agg(a.id order by a.first_name nulls last, a.id)
                       from agents a), array[]::uuid[]),
           coalesce((select pg_catalog.array_agg(a.first_name order by a.first_name nulls last,
                                                 a.id)
                       from agents a), array[]::text[]),
           v_conv.state, v_conv.opened_at,
           pg_catalog.date_trunc('milliseconds',
             coalesce((select pg_catalog.max(y.last_message_at)
                         from messaging.conversation_channel_activity y
                        where y.conversation_id = v_conv.id),
                      v_conv.opened_at)),
           v_participant,
           -- RG57, RG131: anyone but an active agent participant names a reason before reading
           not v_participant,
           pg_catalog.gen_random_uuid(),
           case when not v_participant then 'not_participant'
                when v_conv.state in ('closed', 'archived') then 'conversation_not_writable'
           end;
end
$$;

comment on function messaging.read_agent_conversation(uuid) is
  '0436 (l4g/modele.md §2; 12 RG53, RG57, RG129, RG133): the frame of a conversation of an '
  'introduction for any agent or administrator in aal2 (42501 forbidden otherwise; P0002 not_found): '
  'reference, campaign, the brand''s and the creator''s names (never an e-mail nor a telephone), the '
  'owner agent''s first name, the active agents, state, opening and last activity, whether the '
  'session is an active agent participant, whether a reason is required before reading, a fresh '
  'read_session_id, the refusal of an agent''s message (not_participant, conversation_not_writable, '
  'or NULL). Neither an amount nor a deal, nor a cursor; not logged. SECURITY DEFINER owned by '
  'influx_intro_owner, empty search_path; EXECUTE for influx_agent and influx_admin alone.';

-- 3.4 the activity of a thread (D132): the dates of each channel, free; for a participant its
--     unread and its awaiting reply
create or replace function messaging.read_agent_conversation_activity(p_conversation_id uuid)
returns table (
  channel          messaging.message_channel,
  last_message_at  timestamptz,
  unread_count     integer,
  awaiting_since   timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_role  identity.account_role := messaging.require_internal_session();
begin
  if not exists (select 1 from messaging.conversations c
                  where c.id = p_conversation_id and c.kind = 'introduction') then
    raise exception 'not_found' using errcode = 'no_data_found', detail = 'not_found';
  end if;

  return query
    select k.channel, y.last_message_at, t.unread_count, t.awaiting_since
      from (values ('advertiser_private'::messaging.message_channel, 1),
                   ('common'::messaging.message_channel, 2),
                   ('creator_private'::messaging.message_channel, 3)) k (channel, position)
      left join messaging.conversation_channel_activity y
        on y.conversation_id = p_conversation_id and y.channel = k.channel
      left join messaging.agent_channel_metadata(array[p_conversation_id]) t
        on t.channel = k.channel
     order by k.position;
end
$$;

comment on function messaging.read_agent_conversation_activity(uuid) is
  '0436 (l4g/modele.md §2; D132; 12 RG51, RG133): the three channels of a conversation of an '
  'introduction in the selector''s order, for any agent or administrator in aal2 (42501 forbidden; '
  'P0002 not_found): the date of the last message of each, and for an active agent participant its '
  'unread member messages of others after its cursor and the date of a party''s unanswered message '
  '(NULL otherwise). Never a body nor a cursor; not logged. SECURITY DEFINER owned by '
  'influx_intro_owner, empty search_path; EXECUTE for influx_agent and influx_admin alone.';

-- 3.5 the agent's send (modele §3; RG35, RG40, RG116, RG16)
create or replace function messaging.send_agent_message(
  p_conversation_id  uuid,
  p_channel          messaging.message_channel,
  p_body             text,
  p_idempotency_key  uuid)
returns table (
  outcome              text,
  message_id           uuid,
  created_at           timestamptz,
  retry_after_seconds  integer
)
language plpgsql
volatile
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_role          identity.account_role := messaging.require_internal_session();
  v_account       uuid := influx.current_account_id();
  v_body          text;
  v_found_id      uuid;
  v_found_at      timestamptz;
  v_minute_max    integer;
  v_day_max       integer;
  v_counts        record;
  v_scope         text;
  v_max           integer;
  v_retry         integer := 0;
  v_first         boolean;
  v_id            uuid;
begin
  if p_channel is null then
    raise exception 'channel_required'
      using errcode = 'invalid_parameter_value', detail = 'channel_required';
  end if;
  if p_idempotency_key is null then
    raise exception 'idempotency_key_required'
      using errcode = 'invalid_parameter_value', detail = 'idempotency_key_required';
  end if;
  if not exists (select 1 from messaging.conversations c
                  where c.id = p_conversation_id and c.kind = 'introduction') then
    raise exception 'not_found' using errcode = 'no_data_found', detail = 'not_found';
  end if;
  -- RG116: an active agent participant writes in the three spaces
  if not exists (select 1 from messaging.conversation_participants p
                  where p.conversation_id = p_conversation_id
                    and p.account_id = v_account
                    and p.participant_role = 'agent'
                    and p.left_at is null) then
    raise exception 'not_participant'
      using errcode = 'object_not_in_prerequisite_state', detail = 'not_participant';
  end if;

  -- one send at a time per account, the lock of send_message (L4FS-1): the replay, the count and
  -- the insert are one step
  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended('messaging.send_message:' || v_account::text, 0));

  -- RG35: a replay of the key in this channel serves the first message; its key was written with
  -- it, in the same transaction (the same now())
  select k.message_id, k.created_at into v_found_id, v_found_at
    from messaging.message_send_keys k
   where k.account_id = v_account
     and k.conversation_id = p_conversation_id
     and k.channel = p_channel
     and k.idempotency_key = p_idempotency_key;
  if v_found_id is not null then
    return query select 'replayed'::text, v_found_id, v_found_at, null::integer;
    return;
  end if;

  -- the body, trimmed, 1 to 10 000 code points (EC-L4F-01-5)
  v_body := pg_catalog.regexp_replace(coalesce(p_body, ''), '^[[:space:]]+|[[:space:]]+$', '',
                                      'g');
  if pg_catalog.char_length(v_body) < 1 or pg_catalog.char_length(v_body) > 10000 then
    raise exception 'body_invalid'
      using errcode = 'invalid_parameter_value', detail = 'body_invalid';
  end if;

  -- RG40, EC-L4G-A-4: the two caps of the members, over the session's member messages
  select (s.value #>> '{}')::integer into v_minute_max
    from backoffice.operational_settings s where s.key = 'message_max_per_minute';
  select (s.value #>> '{}')::integer into v_day_max
    from backoffice.operational_settings s where s.key = 'message_max_per_day';
  if v_minute_max is null or v_day_max is null then
    raise exception 'message_caps_missing'
      using errcode = 'object_not_in_prerequisite_state', detail = 'message_caps_missing';
  end if;
  select * into v_counts from messaging.agent_message_cap_counts(v_minute_max, v_day_max);

  if v_counts.minute_count >= v_minute_max or v_counts.day_count >= v_day_max then
    if v_counts.minute_count >= v_minute_max then
      v_retry := greatest(v_retry, ceil(extract(epoch from v_counts.minute_free_at
                                                         - pg_catalog.now()))::integer);
      v_scope := 'minute';
      v_max := v_minute_max;
    end if;
    if v_counts.day_count >= v_day_max then
      v_retry := greatest(v_retry, ceil(extract(epoch from v_counts.day_free_at
                                                         - pg_catalog.now()))::integer);
      v_scope := 'day';
      v_max := v_day_max;
    end if;
    v_retry := greatest(coalesce(v_retry, 1), 1);

    -- one row per account and scope; the first refusal of a window of 24 h is journaled (AL73)
    insert into messaging.message_cap_refusals as r
           (account_id, scope, first_refused_at, last_refused_at, refused_count)
    values (v_account, v_scope, pg_catalog.now(), pg_catalog.now(), 1)
    on conflict (account_id, scope) do update
       set first_refused_at = case when r.first_refused_at <= pg_catalog.now() - interval '24 hours'
                                   then pg_catalog.now() else r.first_refused_at end,
           refused_count    = case when r.first_refused_at <= pg_catalog.now() - interval '24 hours'
                                   then 1 else r.refused_count + 1 end,
           last_refused_at  = pg_catalog.now(),
           updated_at       = pg_catalog.now()
    returning r.refused_count = 1 into v_first;
    if v_first then
      perform audit.append('message.rate_limited', 'account', v_account,
                           pg_catalog.jsonb_build_object('scope', v_scope, 'cap', v_max));
    end if;
    -- returned, never raised: the refusal row and its audit line stay (modele §3)
    return query select 'rate_limited'::text, null::uuid, null::timestamptz, v_retry;
    return;
  end if;

  -- the message and its key, never read back (no RETURNING: the owner reads no message in an
  -- internal session, X1); the trigger of 0405 judges closed and archived threads and sets
  -- created_at to now(), the trigger of 0405 makes an open thread active on a common message
  -- (RG16), the trigger of 0434 tells the parties
  v_id := pg_catalog.gen_random_uuid();
  begin
    insert into messaging.messages
           (id, conversation_id, channel, kind, sender_account_id, sender_role, body)
    values (v_id, p_conversation_id, p_channel, 'member', v_account, 'agent', v_body);
    insert into messaging.message_send_keys
           (account_id, conversation_id, channel, idempotency_key, message_id)
    values (v_account, p_conversation_id, p_channel, p_idempotency_key, v_id);
  exception when unique_violation then
    select k.message_id, k.created_at into v_found_id, v_found_at
      from messaging.message_send_keys k
     where k.account_id = v_account
       and k.conversation_id = p_conversation_id
       and k.channel = p_channel
       and k.idempotency_key = p_idempotency_key;
    return query select 'replayed'::text, v_found_id, v_found_at, null::integer;
    return;
  end;

  return query select 'sent'::text, v_id, pg_catalog.now(), null::integer;
end
$$;

comment on function messaging.send_agent_message(uuid, messaging.message_channel, text, uuid) is
  '0436 (l4g/modele.md §3; 12 RG16, RG35, RG40, RG116; EC-L4G-A-4): a member message of an agent or '
  'administrator in aal2 (42501 forbidden), active agent participant (55000 not_participant), in a '
  'channel of its choice (mandatory, the three spaces) of a conversation of an introduction (P0002 '
  'not_found); one send at a time per account (the lock of send_message), the key of the channel (a '
  'replay: replayed, the first message), the body trimmed (1 to 10 000 code points), the caps '
  'message_max_per_minute and message_max_per_day of the members (rate_limited with '
  'retry_after_seconds, returned, journaled message.rate_limited at the first of 24 h), then the '
  'triggers of 0405 (55000 conversation_not_writable when closed or archived; open -> active on a '
  'common message) and 0434. Outcome sent, replayed or rate_limited; the message is never read back. '
  'SECURITY DEFINER owned by influx_intro_owner, empty search_path; EXECUTE for influx_agent and '
  'influx_admin alone.';

revoke all on function messaging.require_internal_session()
  from public, anon, authenticated, service_role;
revoke all on function messaging.list_agent_conversations(text, boolean, timestamptz, uuid)
  from public, anon, authenticated, service_role;
revoke all on function messaging.read_agent_conversation(uuid)
  from public, anon, authenticated, service_role;
revoke all on function messaging.read_agent_conversation_activity(uuid)
  from public, anon, authenticated, service_role;
revoke all on function messaging.send_agent_message(uuid, messaging.message_channel, text, uuid)
  from public, anon, authenticated, service_role;
grant execute on function messaging.list_agent_conversations(text, boolean, timestamptz, uuid)
  to influx_agent, influx_admin;
grant execute on function messaging.read_agent_conversation(uuid) to influx_agent, influx_admin;
grant execute on function messaging.read_agent_conversation_activity(uuid)
  to influx_agent, influx_admin;
grant execute on function messaging.send_agent_message(uuid, messaging.message_channel, text, uuid)
  to influx_agent, influx_admin;

reset role;
revoke create on schema messaging from influx_intro_owner;
do $$
begin
  execute format('revoke %I from %I', 'influx_intro_owner', current_user);
end
$$;

-- 4. End-state assertions (T16) ----------------------------------------------------------------------

do $$
declare
  c_dynamic  constant text := '\mexecute\M|query_to_xml|query_to_json|dblink';
  c_leak     constant text := 'body|email|phone|amount|currency|budget|excerpt|preview|snippet'
                              || '|read_message|cursor';
  v_role     text;
  v_table    text;
  v_fn       record;
  v_found    text;
begin
  -- X1 (0435) whole: no right of an agent nor an administrator on a conversation's tables
  foreach v_role in array array['influx_agent', 'influx_admin'] loop
    foreach v_table in array array['messaging.messages', 'messaging.conversations',
                                   'messaging.conversation_participants',
                                   'messaging.conversation_channel_activity',
                                   'messaging.conversation_reads',
                                   'messaging.conversation_access_log',
                                   'messaging.message_send_keys',
                                   'messaging.message_cap_refusals'] loop
      if pg_catalog.has_any_column_privilege(v_role, v_table, 'SELECT,INSERT,UPDATE,REFERENCES')
         or pg_catalog.has_table_privilege(v_role, v_table,
                                           'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,TRIGGER') then
        raise exception 'T16 0436: % holds a right on % (X1)', v_role, v_table;
      end if;
    end loop;
  end loop;

  -- the doors and the helpers: owner, definer, empty search_path, no dynamic SQL, exact grantees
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
           e.owner as expected_owner, e.definer as expected_definer, e.grantees as expected_grantees
      from (values
              ('messaging.agent_channel_metadata(uuid[])', 'influx_read_definer', true,
               'influx_intro_owner'),
              ('messaging.agent_first_names(uuid[])', 'influx_read_definer', true,
               'influx_intro_owner'),
              ('messaging.agent_message_cap_counts(integer,integer)', 'influx_read_definer', true,
               'influx_intro_owner'),
              ('messaging.require_internal_session()', 'influx_intro_owner', false, ''),
              ('messaging.list_agent_conversations(text,boolean,timestamp with time zone,uuid)',
               'influx_intro_owner', true, 'influx_admin,influx_agent'),
              ('messaging.read_agent_conversation(uuid)', 'influx_intro_owner', true,
               'influx_admin,influx_agent'),
              ('messaging.read_agent_conversation_activity(uuid)', 'influx_intro_owner', true,
               'influx_admin,influx_agent'),
              ('messaging.send_agent_message(uuid,messaging.message_channel,text,uuid)',
               'influx_intro_owner', true, 'influx_admin,influx_agent'))
           e (name, owner, definer, grantees)
      join pg_catalog.pg_proc p on p.oid = e.name::regprocedure
  loop
    if v_fn.definer <> v_fn.expected_definer or v_fn.owner <> v_fn.expected_owner
       or v_fn.config is distinct from array['search_path=""']
       or v_fn.source ~* c_dynamic
       or v_fn.grantees is distinct from v_fn.expected_grantees then
      raise exception 'T16 0436: % is not the function of modele §2, §3 (%, %)', v_fn.name,
        v_fn.owner, v_fn.grantees;
    end if;
  end loop;

  -- no output column of these functions names a body, a contact, an amount or a cursor (RG155)
  select pg_catalog.string_agg(p.proname || '.' || n.arg, ', ') into v_found
    from pg_catalog.pg_proc p
   cross join lateral rows from (pg_catalog.unnest(p.proargnames),
                                 pg_catalog.unnest(p.proargmodes)) n (arg, mode)
   where p.pronamespace = 'messaging'::regnamespace
     and p.proname in ('agent_channel_metadata', 'agent_first_names', 'agent_message_cap_counts',
                       'list_agent_conversations', 'read_agent_conversation',
                       'read_agent_conversation_activity', 'send_agent_message')
     and n.mode = 't'
     and n.arg ~* c_leak;
  if v_found is not null then
    raise exception 'T16 0436: an output column names what the doors never serve (%)', v_found;
  end if;

  -- T5.1: no function an agent or an administrator executes serves a body, but read_conversation
  select pg_catalog.string_agg(p.oid::regprocedure::text, ', ') into v_found
    from pg_catalog.pg_proc p
   where 'body' = any (p.proargnames)
     and (pg_catalog.has_function_privilege('influx_agent', p.oid, 'EXECUTE')
          or pg_catalog.has_function_privilege('influx_admin', p.oid, 'EXECUTE'))
     and p.pronamespace not in ('pg_catalog'::regnamespace, 'information_schema'::regnamespace)
     and p.oid <> ('messaging.read_conversation(uuid, messaging.message_channel, '
                   'messaging.access_surface, uuid, text, text, uuid, uuid, integer)')::regprocedure;
  if v_found is not null then
    raise exception 'T16 0436: a function of an agent serves a body (%)', v_found;
  end if;

  -- the policies of 1, on influx_intro_owner alone, none for an agent nor an administrator
  if (select count(*) from pg_catalog.pg_policies p
       where p.policyname in ('messages_intro_owner_agent_insert',
                              'message_send_keys_intro_owner_agent_select',
                              'message_send_keys_intro_owner_agent_insert',
                              'message_cap_refusals_intro_owner_agent_select',
                              'message_cap_refusals_intro_owner_agent_insert',
                              'message_cap_refusals_intro_owner_agent_update',
                              'conversation_reads_intro_owner_agent_notification_select')
         and p.schemaname = 'messaging'
         and p.roles = array['influx_intro_owner']::name[]) <> 7 then
    raise exception 'T16 0436: the policies of the internal session are not those of 1';
  end if;
  if exists (select 1 from pg_catalog.pg_policies p
              where p.schemaname = 'messaging'
                and p.tablename in ('messages', 'conversations', 'conversation_participants',
                                    'conversation_channel_activity', 'conversation_reads',
                                    'conversation_access_log', 'message_send_keys',
                                    'message_cap_refusals')
                and p.roles && array['influx_agent', 'influx_admin']::name[]) then
    raise exception 'T16 0436: a policy of influx_agent or influx_admin (X1)';
  end if;
end
$$;
