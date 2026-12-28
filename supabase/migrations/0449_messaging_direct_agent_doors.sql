-- =============================================================================
-- 0449_messaging_direct_agent_doors.sql
-- L4J line 03, second of two migrations (jalons/l4j/03.md; l4j/modele.md §1, §2, §4; 12 RG147 to RG152;
-- D112).
--
-- The agent's doors serve the direct exchange with INFLUXX, in the rule of the aparté: the member's
-- private channel alone (the trigger of 0405 refuses common and the other aparté, 23514
-- direct_channel_forbidden). The list row of a direct exchange names its member and its subject
-- (« Hors campagne »: no campaign), never a text; the search reads the subject; the frame names the
-- direct's responsible agent; the gestures write their system message in the member's aparté; the pause
-- is refused (22023 pause_not_applicable); the closure takes demande_traitee; the responsible agent of a
-- direct exchange counts as the owner of an introduction (AL9). The subject reaches these doors through
-- messaging.direct_exchange_reads (0447, influx_read_definer) alone: influx_intro_owner never reads it.
-- Signalled I-4 (03): the UPDATE policy of the gestures (0437) widened to the direct exchange; one SELECT
-- policy of influx_intro_owner on profiles.creator_public_profiles (an internal session, the creator
-- member of a direct exchange); one SELECT policy of influx_intro_owner on identity.accounts (the member
-- of a direct exchange, as 0406 for the parties of an introduction: its status for the names and the
-- notification of 0448); one trigger on messaging.document_uploads; one invoker helper and thirteen
-- functions of influx_intro_owner recreated, two of them with trailing columns.
--
-- 1. Policies: conversations_intro_owner_agent_gesture_update (kind introduction or direct);
--    creator_public_profiles_intro_owner_direct_select; accounts_intro_owner_direct_member_select.
-- 2. messaging.document_uploads: a direct exchange takes a deposit in its member's aparté alone.
-- 3. messaging.thread_system_channel(uuid): the channel of a gesture's system message (common for an
--    introduction, the member's aparté for a direct exchange).
-- 4. list_agent_conversations, read_agent_conversation (trailing conversation_kind, subject; dormant on
--    the list), read_agent_conversation_activity, send_agent_message.
-- 5. lock_gesture_conversation, pause, close, reopen, add_conversation_agent (resume and archive serve
--    the direct exchange through the lock, unchanged).
-- 6. require_agent_deposit, list_agent_documents, open_agent_document.
-- 7. backoffice.event_alert_visible: the AL9 of a party message of a direct exchange to its responsible.
-- 8. End-state assertions (T16).
--
-- Untouched: the responses of the introduction conversations (same rows, trailing columns on two doors);
-- read_conversation (0435) and its journal (L4G); the detector of L4H; the block doors of 0440
-- (block_not_applicable on a direct exchange); begin_agent_document_upload and store_agent_document (the
-- deposit gate of 6 and the trigger of 2); resume_conversation and archive_conversation.
--
-- Micro-gaps:
--   EC-L4J-03-3  reopening a direct exchange while its member has another one open is refused 55000
--                direct_exchange_open (the unique index of 0404 on the open direct exchange).
--   EC-L4J-03-4  the list's dormant column is the AL77 rule of 0447 (direct_dormant_before) for a direct
--                exchange not closed nor archived, false otherwise; NULL for an introduction.
--   EC-L4J-03-5  the AL9 of a party message of a direct exchange is visible to its responsible agent
--                (modele §4: the direct's responsible counts as the owner of an introduction).
--
-- ROLLBACK: drop trigger document_uploads_direct_channel and its function; drop policies
-- creator_public_profiles_intro_owner_direct_select and accounts_intro_owner_direct_member_select; recreate the gesture policy of 0437 (kind
-- introduction); drop messaging.thread_system_channel(uuid); recreate the functions from 0436 (list,
-- frame, activity), 0439 (send_agent_message), 0437 (lock, pause, close, reopen, add), 0445
-- (require_agent_deposit, list_agent_documents, open_agent_document) and 0440 (event_alert_visible).
-- =============================================================================

-- 1. Policies ------------------------------------------------------------------------------------------

-- the gestures (0437): an introduction or a direct exchange (the take keeps its own policy, 0447)
drop policy if exists conversations_intro_owner_agent_gesture_update on messaging.conversations;
create policy conversations_intro_owner_agent_gesture_update on messaging.conversations
  for update to influx_intro_owner
  using ((select influx.current_account_role()) in ('agent', 'admin')
         and (select influx.has_aal2())
         and kind in ('introduction', 'direct'))
  with check ((select influx.current_account_role()) in ('agent', 'admin')
              and (select influx.has_aal2())
              and kind in ('introduction', 'direct'));

-- the alias of the creator member of a direct exchange, published or not, for an internal session
drop policy if exists creator_public_profiles_intro_owner_direct_select
  on profiles.creator_public_profiles;
create policy creator_public_profiles_intro_owner_direct_select on profiles.creator_public_profiles
  for select to influx_intro_owner
  using ((select influx.current_account_role())::text in ('agent', 'admin')
         and (select influx.has_aal2())
         and exists (select 1 from messaging.conversations c
                      where c.kind = 'direct'
                        and c.direct_account_id = creator_public_profiles.account_id));

-- the account of the member of a direct exchange (its status, its language), as 0406 for the parties of
-- an introduction: the names of the list and the frame, the recipient of a notification (0448)
drop policy if exists accounts_intro_owner_direct_member_select on identity.accounts;
create policy accounts_intro_owner_direct_member_select on identity.accounts
  for select to influx_intro_owner
  using (exists (select 1 from messaging.conversations c
                  where c.kind = 'direct'
                    and c.direct_account_id = accounts.id));

-- 2. A deposit of a direct exchange, in its member's aparté alone (avis S 6, D112) ---------------------

create or replace function messaging.check_document_upload_channel()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_kind    messaging.conversation_kind;
  v_member  uuid;
  v_role    messaging.participant_role;
begin
  select c.kind, c.direct_account_id into v_kind, v_member
    from messaging.conversations c
   where c.id = new.conversation_id;
  if v_kind = 'direct' then
    select p.participant_role into v_role
      from messaging.conversation_participants p
     where p.conversation_id = new.conversation_id
       and p.account_id = v_member
       and p.participant_role in ('advertiser', 'creator')
     order by p.participant_role
     limit 1;
    if new.channel is distinct from (case v_role
                                       when 'advertiser' then 'advertiser_private'
                                       when 'creator' then 'creator_private'
                                     end)::messaging.message_channel then
      raise exception 'direct_channel_forbidden'
        using errcode = 'check_violation', detail = 'direct_channel_forbidden';
    end if;
  end if;
  return new;
end
$$;

comment on function messaging.check_document_upload_channel() is
  '0449 (l4j/modele.md §4; D112): BEFORE INSERT on messaging.document_uploads. A deposit of a direct '
  'exchange is reserved in its member''s private channel alone (23514 direct_channel_forbidden, the '
  'rule of the messages, 0405); an introduction''s deposit passes. SECURITY INVOKER: the doors of '
  'influx_intro_owner insert, and read the conversation and its participants.';

revoke all on function messaging.check_document_upload_channel()
  from public, anon, authenticated, service_role;

drop trigger if exists document_uploads_direct_channel on messaging.document_uploads;
create trigger document_uploads_direct_channel
  before insert on messaging.document_uploads
  for each row execute function messaging.check_document_upload_channel();

-- 3. The doors of influx_intro_owner, created as their owner -------------------------------------------

do $$
begin
  execute format('grant %I to %I with inherit false, set true', 'influx_intro_owner', current_user);
end
$$;
grant create on schema messaging, backoffice to influx_intro_owner;
set role influx_intro_owner;

-- 3.1 the channel of a gesture's system message: common for an introduction, the member's aparté for a
--     direct exchange (the parties read the event where they write)
create or replace function messaging.thread_system_channel(p_conversation_id uuid)
returns messaging.message_channel
language sql
stable
security invoker
set search_path = ''
as $$
  select case when c.kind = 'introduction' then 'common'::messaging.message_channel
              else (select (p.participant_role::text || '_private')::messaging.message_channel
                      from messaging.conversation_participants p
                     where p.conversation_id = c.id
                       and p.account_id = c.direct_account_id
                       and p.participant_role in ('advertiser', 'creator')
                     order by p.participant_role
                     limit 1)
         end
    from messaging.conversations c
   where c.id = p_conversation_id
$$;

comment on function messaging.thread_system_channel(uuid) is
  '0449 (l4j/modele.md §4): the channel of a gesture''s system message: common for an introduction, the '
  'private channel of its member for a direct exchange. SECURITY INVOKER owned by influx_intro_owner, '
  'called by its doors alone.';

-- 4.1 the list (0436; modele §4): the conversations of introductions and the direct exchanges where the
--     session is an active agent participant; a direct row names its member and its subject, no campaign
drop function if exists messaging.list_agent_conversations(text, boolean, timestamptz, uuid);
create function messaging.list_agent_conversations(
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
  awaiting_since                 timestamptz,
  conversation_kind              messaging.conversation_kind,
  subject                        text,
  dormant                        boolean
)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_role     identity.account_role := messaging.require_internal_session();
  v_caller   uuid := influx.current_account_id();
  v_query    text := nullif(pg_catalog.btrim(p_query), '');
  v_dormant  timestamptz := messaging.direct_dormant_before();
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
      -- archived included (RG154); a direct exchange has no introduction nor campaign
      select c.id, c.kind, c.introduction_id, c.state, i.reference, i.campaign_id,
             k.title, k.internal_reference, b.legal_name, a.alias,
             -- EC-L4F-01-10: the key at the millisecond the API serves
             pg_catalog.date_trunc('milliseconds',
               coalesce((select pg_catalog.max(y.last_message_at)
                           from messaging.conversation_channel_activity y
                          where y.conversation_id = c.id),
                        c.opened_at)) as last_at
        from messaging.conversation_participants p
        join messaging.conversations c
          on c.id = p.conversation_id and c.kind in ('introduction', 'direct')
        left join matching.introductions i on i.id = c.introduction_id
        left join campaigns.campaigns k on k.id = i.campaign_id and k.erased_at is null
        left join lateral (select ap.legal_name
                             from profiles.advertiser_profiles ap
                             join identity.accounts u
                               on u.id = ap.account_id and u.status <> 'deleted'
                            where ap.account_id = case when c.kind = 'introduction'
                                                       then i.advertiser_account_id
                                                       else c.direct_account_id end) b on true
        left join lateral (select cp.alias
                             from profiles.creator_public_profiles cp
                             join identity.accounts u
                               on u.id = cp.account_id and u.status <> 'deleted'
                            where cp.account_id = case when c.kind = 'introduction'
                                                       then i.creator_account_id
                                                       else c.direct_account_id end) a on true
       where p.account_id = v_caller
         and p.participant_role = 'agent'
         and p.left_at is null),
    subjects as (
      -- the subject of a direct exchange, through influx_read_definer alone (0447)
      select s.conversation_id as id, s.subject
        from messaging.direct_exchange_reads(
               array(select x.id from mine x where x.kind = 'direct')) s),
    matched as (
      -- RG154, RG62: the names, the campaign, the references and the subject, never a message text
      select x.*, s.subject
        from mine x
        left join subjects s on s.id = x.id
       where v_query is null
          or pg_catalog.strpos(pg_catalog.lower(coalesce(x.reference, '')), v_query) > 0
          or pg_catalog.strpos(pg_catalog.lower(coalesce(x.legal_name, '')), v_query) > 0
          or pg_catalog.strpos(pg_catalog.lower(coalesce(x.alias, '')), v_query) > 0
          or pg_catalog.strpos(pg_catalog.lower(coalesce(x.title, '')), v_query) > 0
          or pg_catalog.strpos(pg_catalog.lower(coalesce(x.internal_reference, '')), v_query) > 0
          or pg_catalog.strpos(pg_catalog.lower(coalesce(s.subject, '')), v_query) > 0),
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
           f.awaiting_since is not null, f.awaiting_since,
           x.kind, x.subject,
           -- EC-L4J-03-4: AL77, the rule of 0447, read on the list
           case when x.kind = 'direct'
                then coalesce(v_dormant is not null
                              and x.state not in ('closed', 'archived')
                              and x.last_at <= v_dormant, false)
           end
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
  '0436, recreated by 0449 (l4g/modele.md §2; l4j/modele.md §4; 12 RG148, RG152 to RG155): the '
  'conversations of introductions and the direct exchanges where the session (an agent or an '
  'administrator in aal2, 42501 forbidden otherwise) is an active agent participant, closed and archived '
  'included, 30 per page by (last_activity_at, conversation_id) descending, strictly before the given '
  'key (both or none, 22023 page_key_invalid). A search (trimmed, 1 to 100 characters, 22023 '
  'query_invalid) on the reference, the brand, the creator''s alias, the campaign title and reference '
  'and the subject of a direct exchange, never the text; « À répondre » keeps the conversations whose '
  'last member message of a channel came from a party. Per row: the parties (a direct exchange: its '
  'member, no campaign), the state, the last activity, the author, space and date of the last message '
  'without any excerpt, the unread by space; then the kind, the subject (a direct exchange) and dormant '
  '(AL77, a direct exchange). Writes nothing. SECURITY DEFINER owned by influx_intro_owner, empty '
  'search_path; EXECUTE for influx_agent and influx_admin alone.';

-- 4.2 the frame (0436; modele §4): a direct exchange names its member, its subject and its responsible
drop function if exists messaging.read_agent_conversation(uuid);
create function messaging.read_agent_conversation(p_conversation_id uuid)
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
  write_refusal           text,
  conversation_kind       messaging.conversation_kind,
  subject                 text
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
  v_reference    text;
  v_campaign     uuid;
  v_advertiser   uuid;
  v_creator      uuid;
  v_owner        uuid;
  v_subject      text;
  v_participant  boolean;
  v_agents       uuid[];
begin
  select c.id, c.kind, c.introduction_id, c.state, c.opened_at, c.direct_account_id,
         c.owner_agent_id
    into v_conv
    from messaging.conversations c
   where c.id = p_conversation_id and c.kind in ('introduction', 'direct');
  if not found then
    raise exception 'not_found' using errcode = 'no_data_found', detail = 'not_found';
  end if;
  if v_conv.kind = 'introduction' then
    -- scalars, not a record: a direct exchange leaves them NULL
    select i.reference, i.campaign_id, i.owner_agent_id, i.advertiser_account_id,
           i.creator_account_id
      into v_reference, v_campaign, v_owner, v_advertiser, v_creator
      from matching.introductions i
     where i.id = v_conv.introduction_id;
  else
    -- a direct exchange: its member on his side, its responsible agent, its subject (0447)
    v_advertiser := v_conv.direct_account_id;
    v_creator := v_conv.direct_account_id;
    v_owner := v_conv.owner_agent_id;
    select s.subject into v_subject
      from messaging.direct_exchange_reads(array[v_conv.id]) s;
  end if;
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
    select v_conv.id, v_conv.introduction_id, v_reference, v_campaign,
           (select k.title from campaigns.campaigns k
             where k.id = v_campaign and k.erased_at is null),
           (select k.internal_reference from campaigns.campaigns k
             where k.id = v_campaign and k.erased_at is null),
           (select ap.legal_name
              from profiles.advertiser_profiles ap
              join identity.accounts u on u.id = ap.account_id and u.status <> 'deleted'
             where ap.account_id = v_advertiser),
           (select cp.alias
              from profiles.creator_public_profiles cp
              join identity.accounts u on u.id = cp.account_id and u.status <> 'deleted'
             where cp.account_id = v_creator),
           (select n.first_name
              from messaging.agent_first_names(array[v_owner]) n),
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
           end,
           v_conv.kind, v_subject;
end
$$;

comment on function messaging.read_agent_conversation(uuid) is
  '0436, recreated by 0449 (l4g/modele.md §2; l4j/modele.md §4; 12 RG53, RG57, RG129, RG133, RG148): '
  'the frame of a conversation of an introduction or of a direct exchange for any agent or '
  'administrator in aal2 (42501 forbidden otherwise; P0002 not_found): reference, campaign, the brand''s '
  'and the creator''s names (a direct exchange: its member''s, on his side; never an e-mail nor a '
  'telephone), the owner agent''s first name (a direct exchange: its responsible), the active agents, '
  'state, opening and last activity, whether the session is an active agent participant, whether a '
  'reason is required before reading, a fresh read_session_id, the refusal of an agent''s message '
  '(not_participant, conversation_not_writable, or NULL); then the kind and the subject (a direct '
  'exchange). Neither an amount nor a deal, nor a cursor; not logged. SECURITY DEFINER owned by '
  'influx_intro_owner, empty search_path; EXECUTE for influx_agent and influx_admin alone.';

-- 4.3 the activity of a thread (0436, D132): a direct exchange too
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
                  where c.id = p_conversation_id and c.kind in ('introduction', 'direct')) then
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
  '0436, recreated by 0449 (l4g/modele.md §2; l4j/modele.md §4; D132; 12 RG51, RG133): the three '
  'channels of a conversation of an introduction or of a direct exchange (its member''s aparté alone '
  'ever holds a message) in the selector''s order, for any agent or administrator in aal2 (42501 '
  'forbidden; P0002 not_found): the date of the last message of each, and for an active agent '
  'participant its unread member messages of others after its cursor and the date of a party''s '
  'unanswered message (NULL otherwise). Never a body nor a cursor; not logged. SECURITY DEFINER owned by '
  'influx_intro_owner, empty search_path; EXECUTE for influx_agent and influx_admin alone.';

-- 4.4 the agent's send (0439): a direct exchange too, its member's aparté alone (the trigger of 0405)
create or replace function messaging.send_agent_message(
  p_conversation_id  uuid,
  p_channel          messaging.message_channel,
  p_body             text,
  p_idempotency_key  uuid,
  p_detections       jsonb default '[]'::jsonb,
  p_warned           boolean default false)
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
  v_detections    jsonb;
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
                  where c.id = p_conversation_id and c.kind in ('introduction', 'direct')) then
    raise exception 'not_found' using errcode = 'no_data_found', detail = 'not_found';
  end if;
  -- RG116: an active agent participant writes in the three spaces (a direct exchange: its member's
  -- aparté alone, 23514 direct_channel_forbidden from the trigger of 0405)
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

  -- 0439 (modele §2): the detections of the api, rebased on the trimmed body; an agent is never
  -- warned (17b), its detections are (false, false)
  v_detections := messaging.rebase_detections(p_body, p_detections);
  if p_warned is distinct from false then
    raise exception 'detection_invalid'
      using errcode = 'invalid_parameter_value', detail = 'detection_invalid';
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
  -- internal session, X1); the trigger of 0405 judges closed and archived threads and the channel of a
  -- direct exchange and sets created_at to now(), makes an open thread active (RG16), the trigger of
  -- 0434 tells the parties; 0439: the detections and AL9 in the same transaction, on a message sent
  -- alone
  v_id := pg_catalog.gen_random_uuid();
  begin
    insert into messaging.messages
           (id, conversation_id, channel, kind, sender_account_id, sender_role, body)
    values (v_id, p_conversation_id, p_channel, 'member', v_account, 'agent', v_body);
    insert into messaging.message_send_keys
           (account_id, conversation_id, channel, idempotency_key, message_id)
    values (v_account, p_conversation_id, p_channel, p_idempotency_key, v_id);
    if pg_catalog.jsonb_array_length(v_detections) > 0 then
      insert into messaging.contact_detections
             (message_id, detection_type, match_start, match_end, detector_version,
              warned_before_send, sent_despite_warning)
      select v_id, d.type::messaging.detection_type, d.start, d."end", d.version, false, false
        from pg_catalog.jsonb_to_recordset(v_detections)
             as d (type text, start integer, "end" integer, version text);
      if exists (select 1 from backoffice.alert_definitions a
                  where a.code = 'AL9' and a.is_active) then
        insert into backoffice.alert_instances (alert_code, subject_type, subject_id)
        values ('AL9', 'message', v_id::text);
      end if;
    end if;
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

comment on function messaging.send_agent_message(uuid, messaging.message_channel, text, uuid, jsonb,
                                                 boolean) is
  '0436, recreated by 0439 and 0449 (l4g/modele.md §3; l4h/modele.md §2; l4j/modele.md §4; 12 RG16, '
  'RG35, RG40, RG45, RG116; EC-L4G-A-4): a member message of an agent or administrator in aal2 (42501 '
  'forbidden), active agent participant (55000 not_participant), in a channel of its choice (mandatory, '
  'the three spaces; a direct exchange its member''s aparté alone, 23514 direct_channel_forbidden) of a '
  'conversation of an introduction or of a direct exchange (P0002 not_found); one send at a time per '
  'account (the lock of send_message), the key of the channel (a replay: replayed, the first message), '
  'the body trimmed (1 to 10 000 code points), the detections of the api rebased on it, never warned '
  '(22023 detection_invalid), the caps message_max_per_minute and message_max_per_day of the members '
  '(rate_limited with retry_after_seconds, returned, journaled message.rate_limited at the first of 24 '
  'h), then the triggers of 0405 (55000 conversation_not_writable when closed or archived; open -> '
  'active) and 0434; on sent alone, the detections and AL9 in the same transaction. Outcome sent, '
  'replayed or rate_limited; the message is never read back. SECURITY DEFINER owned by '
  'influx_intro_owner, empty search_path; EXECUTE for influx_agent and influx_admin alone.';

-- 5.1 the conversation of a gesture, locked (0437): an introduction or a direct exchange
create or replace function messaging.lock_gesture_conversation(
  p_conversation_id  uuid,
  p_role             identity.account_role,
  p_from_states      messaging.conversation_state[])
returns table (
  conversation_state   messaging.conversation_state,
  closure_reason_code  text
)
language plpgsql
volatile
security invoker
set search_path = ''
as $$
declare
  v_state    messaging.conversation_state;
  v_closure  text;
begin
  select c.state, c.closure_reason_code into v_state, v_closure
    from messaging.conversations c
   where c.id = p_conversation_id and c.kind in ('introduction', 'direct')
     for update;
  if not found then
    raise exception 'not_found' using errcode = 'no_data_found', detail = 'not_found';
  end if;
  -- modele §4: an agent participant or an administrator
  if p_role::text <> 'admin'
     and not exists (select 1 from messaging.conversation_participants p
                      where p.conversation_id = p_conversation_id
                        and p.account_id = influx.current_account_id()
                        and p.participant_role = 'agent'
                        and p.left_at is null) then
    raise exception 'not_participant'
      using errcode = 'object_not_in_prerequisite_state', detail = 'not_participant';
  end if;
  if p_from_states is not null and not (v_state = any (p_from_states)) then
    raise exception 'state_changed'
      using errcode = 'object_not_in_prerequisite_state', detail = 'state_changed';
  end if;
  return query select v_state, v_closure;
end
$$;

comment on function messaging.lock_gesture_conversation(uuid, identity.account_role,
                                                        messaging.conversation_state[]) is
  '0437, recreated by 0449 (l4g/modele.md §4; l4j/modele.md §4; 12 limit case 4): the conversation of a '
  'gesture, an introduction or a direct exchange, locked FOR UPDATE; P0002 not_found (unknown), 55000 '
  'not_participant (an agent not an active agent participant; an administrator passes), 55000 '
  'state_changed (a state the gesture does not leave). SECURITY INVOKER owned by influx_intro_owner, '
  'called by its doors alone.';

-- 5.2 pause (0437; RG17, CA69): an introduction alone; a direct exchange is never paused
create or replace function messaging.pause_conversation(
  p_conversation_id  uuid,
  p_reason_code      text,
  p_comment          text default null)
returns table (
  conversation_state  messaging.conversation_state,
  changed_at          timestamptz
)
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_role      identity.account_role := messaging.require_internal_session();
  v_account   uuid := influx.current_account_id();
  v_from      messaging.conversation_state;
  v_required  boolean;
  v_comment   text;
begin
  select l.conversation_state into v_from
    from messaging.lock_gesture_conversation(p_conversation_id, v_role, null) l;
  -- modele §4: a direct exchange is never paused
  if exists (select 1 from messaging.conversations c
              where c.id = p_conversation_id and c.kind = 'direct') then
    raise exception 'pause_not_applicable'
      using errcode = 'invalid_parameter_value', detail = 'pause_not_applicable';
  end if;
  if v_from not in ('open', 'active') then
    raise exception 'state_changed'
      using errcode = 'object_not_in_prerequisite_state', detail = 'state_changed';
  end if;
  select r.requires_comment into v_required
    from messaging.pause_reasons r where r.code = p_reason_code and r.is_active;
  if not found then
    raise exception 'reason_not_allowed'
      using errcode = 'invalid_parameter_value', detail = 'reason_not_allowed';
  end if;
  v_comment := messaging.gesture_comment(p_comment, v_required);

  update messaging.conversations c
     set state = 'paused', pause_reason_code = p_reason_code, paused_by_account_id = v_account,
         pause_comment = v_comment
   where c.id = p_conversation_id;
  insert into messaging.conversation_gestures
    (conversation_id, gesture, from_state, to_state, actor_account_id, reason_code, comment)
  values (p_conversation_id, 'paused', v_from, 'paused', v_account, p_reason_code, v_comment);
  -- EC-L4G-03-1: the parties read the neutral event, never the reason
  insert into messaging.messages (id, conversation_id, channel, kind, system_event_code, system_params)
  values (pg_catalog.gen_random_uuid(), p_conversation_id, 'common', 'system', 'conversation.paused',
          pg_catalog.jsonb_build_object('agent_id', v_account));

  -- last: identifiers and codes, never the comment
  perform audit.append('conversation.paused', 'conversation', p_conversation_id,
                       pg_catalog.jsonb_build_object('from_state', v_from, 'to_state', 'paused',
                                                     'reason_code', p_reason_code));
  return query select 'paused'::messaging.conversation_state, pg_catalog.now();
end
$$;

-- 5.3 close (0437; RG20, RG151, CA71): a reason of the conversation's kind (demande_traitee: a direct
--     exchange), the system message where its parties write
create or replace function messaging.close_conversation(
  p_conversation_id  uuid,
  p_reason_code      text,
  p_comment          text default null)
returns table (
  conversation_state  messaging.conversation_state,
  changed_at          timestamptz
)
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_role      identity.account_role := messaging.require_internal_session();
  v_account   uuid := influx.current_account_id();
  v_from      messaging.conversation_state;
  v_kind      messaging.conversation_kind;
  v_required  boolean;
  v_comment   text;
begin
  select l.conversation_state into v_from
    from messaging.lock_gesture_conversation(
           p_conversation_id, v_role,
           array['open', 'active', 'paused']::messaging.conversation_state[]) l;
  select c.kind into v_kind from messaging.conversations c where c.id = p_conversation_id;
  -- a reason reserved to the other kind is not allowed here
  select r.requires_comment into v_required
    from messaging.closure_reasons r
   where r.code = p_reason_code and r.is_active
     and (r.reserved_kind is null or r.reserved_kind = v_kind);
  if not found then
    raise exception 'reason_not_allowed'
      using errcode = 'invalid_parameter_value', detail = 'reason_not_allowed';
  end if;
  v_comment := messaging.gesture_comment(p_comment, v_required);

  update messaging.conversations c
     set state = 'closed', closure_reason_code = p_reason_code, closed_by_account_id = v_account,
         closure_comment = v_comment
   where c.id = p_conversation_id;
  insert into messaging.conversation_gestures
    (conversation_id, gesture, from_state, to_state, actor_account_id, reason_code, comment)
  values (p_conversation_id, 'closed', v_from, 'closed', v_account, p_reason_code, v_comment);
  insert into messaging.messages (id, conversation_id, channel, kind, system_event_code, system_params)
  values (pg_catalog.gen_random_uuid(), p_conversation_id,
          messaging.thread_system_channel(p_conversation_id), 'system', 'conversation.closed',
          pg_catalog.jsonb_build_object('agent_id', v_account));

  perform audit.append('conversation.closed', 'conversation', p_conversation_id,
                       pg_catalog.jsonb_build_object('from_state', v_from, 'to_state', 'closed',
                                                     'reason_code', p_reason_code));
  return query select 'closed'::messaging.conversation_state, pg_catalog.now();
end
$$;

-- 5.4 reopen (0437; RG22, P9): a direct exchange too, unless its member has another one open
create or replace function messaging.reopen_conversation(
  p_conversation_id  uuid,
  p_reason_code      text,
  p_comment          text default null)
returns table (
  conversation_state  messaging.conversation_state,
  changed_at          timestamptz
)
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_role      identity.account_role := messaging.require_internal_session();
  v_account   uuid := influx.current_account_id();
  v_previous  text;
  v_required  boolean;
  v_comment   text;
begin
  select l.closure_reason_code into v_previous
    from messaging.lock_gesture_conversation(p_conversation_id, v_role,
                                             array['closed']::messaging.conversation_state[]) l;
  if v_previous = 'compte_supprime' then
    raise exception 'reopen_forbidden'
      using errcode = 'object_not_in_prerequisite_state', detail = 'reopen_forbidden';
  end if;
  select r.requires_comment into v_required
    from messaging.reopen_reasons r
   where r.code = p_reason_code and r.is_active
     and (v_previous is distinct from 'affaire_signee' or r.allowed_after_signed);
  if not found then
    raise exception 'reason_not_allowed'
      using errcode = 'invalid_parameter_value', detail = 'reason_not_allowed';
  end if;
  v_comment := messaging.gesture_comment(p_comment, v_required);

  -- the trigger of 0404 clears the closure, dates the reopening and counts it; EC-L4J-03-3: one open
  -- direct exchange per member (the unique index of 0404)
  begin
    update messaging.conversations c
       set state = 'active', reopened_by_account_id = v_account
     where c.id = p_conversation_id;
  exception when unique_violation then
    raise exception 'direct_exchange_open'
      using errcode = 'object_not_in_prerequisite_state', detail = 'direct_exchange_open';
  end;
  insert into messaging.conversation_gestures
    (conversation_id, gesture, from_state, to_state, actor_account_id, reason_code, comment,
     previous_closure_reason_code)
  values (p_conversation_id, 'reopened', 'closed', 'active', v_account, p_reason_code, v_comment,
          v_previous);
  insert into messaging.messages (id, conversation_id, channel, kind, system_event_code, system_params)
  values (pg_catalog.gen_random_uuid(), p_conversation_id,
          messaging.thread_system_channel(p_conversation_id), 'system', 'conversation.reopened',
          pg_catalog.jsonb_build_object('agent_id', v_account));

  perform audit.append('conversation.reopened', 'conversation', p_conversation_id,
                       pg_catalog.jsonb_build_object('from_state', 'closed', 'to_state', 'active',
                                                     'reason_code', p_reason_code,
                                                     'previous_closure_reason', v_previous));
  return query select 'active'::messaging.conversation_state, pg_catalog.now();
end
$$;

-- 5.5 add an agent (0437; 12 RG8, RG9, 13 RG48): named to the member of a direct exchange in his aparté
create or replace function messaging.add_conversation_agent(
  p_conversation_id   uuid,
  p_agent_account_id  uuid,
  p_reason_code       text,
  p_comment           text default null)
returns table (
  agent_account_id  uuid,
  joined_at         timestamptz
)
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_role      identity.account_role := messaging.require_internal_session();
  v_account   uuid := influx.current_account_id();
  v_state     messaging.conversation_state;
  v_required  boolean;
  v_comment   text;
begin
  select l.conversation_state into v_state
    from messaging.lock_gesture_conversation(p_conversation_id, v_role, null) l;
  -- EC-L4G-03-4: an archived thread takes no one
  if v_state = 'archived' then
    raise exception 'conversation_not_writable'
      using errcode = 'object_not_in_prerequisite_state', detail = 'conversation_not_writable';
  end if;
  select r.requires_comment into v_required
    from messaging.agent_addition_reasons r where r.code = p_reason_code and r.is_active;
  if not found then
    raise exception 'reason_not_allowed'
      using errcode = 'invalid_parameter_value', detail = 'reason_not_allowed';
  end if;
  v_comment := messaging.gesture_comment(p_comment, v_required);
  -- the account judged under its lock (0410)
  if p_agent_account_id is null or not identity.lock_introduction_agent(p_agent_account_id) then
    raise exception 'agent_unavailable'
      using errcode = 'invalid_parameter_value', detail = 'agent_unavailable';
  end if;
  if exists (select 1 from messaging.conversation_participants p
              where p.conversation_id = p_conversation_id
                and p.account_id = p_agent_account_id
                and p.left_at is null) then
    raise exception 'already_participant'
      using errcode = 'object_not_in_prerequisite_state', detail = 'already_participant';
  end if;

  insert into messaging.conversation_participants
    (conversation_id, account_id, participant_role, added_by_account_id)
  values (p_conversation_id, p_agent_account_id, 'agent', v_account);
  insert into messaging.conversation_gestures
    (conversation_id, gesture, from_state, to_state, actor_account_id, reason_code, comment,
     added_account_id)
  values (p_conversation_id, 'agent_joined', v_state, v_state, v_account, p_reason_code, v_comment,
          p_agent_account_id);
  -- the parties read the added agent's first name (member_system_params, 0433), where they write
  insert into messaging.messages (id, conversation_id, channel, kind, system_event_code, system_params)
  values (pg_catalog.gen_random_uuid(), p_conversation_id,
          messaging.thread_system_channel(p_conversation_id), 'system', 'agent.joined',
          pg_catalog.jsonb_build_object('agent_id', p_agent_account_id));

  perform audit.append('conversation.agent_joined', 'conversation', p_conversation_id,
                       pg_catalog.jsonb_build_object('agent_id', p_agent_account_id,
                                                     'reason_code', p_reason_code,
                                                     'state', v_state));
  return query select p_agent_account_id, pg_catalog.now();
end
$$;

comment on function messaging.pause_conversation(uuid, text, text) is
  '0437, recreated by 0449 (l4g/modele.md §4; l4j/modele.md §4; 12 RG17, CA69): open or active -> paused '
  'by an active agent participant or an administrator in aal2, a reason of pause_reasons (autre with '
  'its comment); a direct exchange is never paused (22023 pause_not_applicable). The gesture kept, '
  'conversation.paused {agent_id} in common, LAST the register {from_state, to_state, reason_code}. '
  'SECURITY DEFINER owned by influx_intro_owner; EXECUTE for influx_agent and influx_admin alone.';
comment on function messaging.close_conversation(uuid, text, text) is
  '0437, recreated by 0449 (l4g/modele.md §4; l4j/modele.md §4; 12 RG20, RG151, CA71): open, active or '
  'paused -> closed, a reason of closure_reasons applicable to the conversation''s kind (demande_traitee '
  'a direct exchange alone; autre with its comment); conversation.closed {agent_id} in common (a direct '
  'exchange: its member''s aparté); LAST the register. SECURITY DEFINER owned by influx_intro_owner; '
  'EXECUTE for influx_agent and influx_admin alone.';
comment on function messaging.reopen_conversation(uuid, text, text) is
  '0437, recreated by 0449 (l4g/modele.md §4, P9; l4j/modele.md §4; 12 RG22, RG26): closed -> active '
  'with a reason of reopen_reasons (autre with its comment); after affaire_signee only nouvelle_affaire '
  'and autre; 55000 reopen_forbidden after compte_supprime; 55000 direct_exchange_open when the member '
  'of a direct exchange has another one open (EC-L4J-03-3). The deal untouched. conversation.reopened '
  '{agent_id} in common (a direct exchange: its member''s aparté); LAST the register {from_state, '
  'to_state, reason_code, previous_closure_reason}. SECURITY DEFINER owned by influx_intro_owner; '
  'EXECUTE for influx_agent and influx_admin alone.';
comment on function messaging.add_conversation_agent(uuid, uuid, text, text) is
  '0437, recreated by 0449 (l4g/modele.md §4; l4j/modele.md §4; 12 RG8, RG9; 13 RG48): an active '
  'internal account with an active agent profile, not an active participant (55000 '
  'already_participant; 22023 agent_unavailable), joins with a reason of agent_addition_reasons (autre '
  'with its comment); an administrator may add himself; agent.joined {agent_id} in common (a direct '
  'exchange: its member''s aparté), named to the parties; LAST the register {agent_id, reason_code, '
  'state}. SECURITY DEFINER owned by influx_intro_owner; EXECUTE for influx_agent and influx_admin '
  'alone.';

-- 6.1 the conversation an agent deposits in (0445): an introduction or a direct exchange
create or replace function messaging.require_agent_deposit(p_conversation_id uuid)
returns void
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
  v_state  messaging.conversation_state;
begin
  select c.state into v_state
    from messaging.conversations c
   where c.id = p_conversation_id and c.kind in ('introduction', 'direct');
  if v_state is null then
    raise exception 'not_found' using errcode = 'no_data_found', detail = 'not_found';
  end if;
  if not exists (select 1 from messaging.conversation_participants p
                  where p.conversation_id = p_conversation_id
                    and p.account_id = influx.current_account_id()
                    and p.participant_role = 'agent'
                    and p.left_at is null) then
    raise exception 'not_participant'
      using errcode = 'object_not_in_prerequisite_state', detail = 'not_participant';
  end if;
  if v_state in ('closed', 'archived') then
    raise exception 'conversation_not_writable'
      using errcode = 'object_not_in_prerequisite_state', detail = 'conversation_not_writable';
  end if;
end
$$;

comment on function messaging.require_agent_deposit(uuid) is
  '0445, recreated by 0449 (12 RG17, RG18, RG20, RG116; l4j/modele.md §4): the conversation an internal '
  'session deposits in: an introduction or a direct exchange (P0002 not_found; the channel of a direct '
  'exchange judged by the trigger of 0449 on messaging.document_uploads), the session an active agent '
  'participant (55000 not_participant), neither closed nor archived (55000 conversation_not_writable). '
  'SECURITY INVOKER owned by influx_intro_owner, called by its doors alone.';

-- 6.2 the agent's list of a conversation's documents in one channel (0445): a direct exchange too
create or replace function messaging.list_agent_documents(
  p_conversation_id  uuid,
  p_channel          messaging.message_channel,
  p_read_session_id  uuid default null)
returns table (
  document_id            uuid,
  channel                messaging.message_channel,
  uploader_role          messaging.participant_role,
  is_mine                boolean,
  state                  text,
  label_code             text,
  label_comment          text,
  original_filename      text,
  rejection_reason_code  text,
  content_type           text,
  byte_size              integer,
  width                  integer,
  height                 integer,
  deposited_at           timestamptz,
  moderated_at           timestamptz,
  moderated_by_first_name text,
  available_at           timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_role     identity.account_role := messaging.require_internal_session();
  v_caller   uuid := influx.current_account_id();
  v_ids      uuid[];
  v_agents   uuid[];
begin
  if p_channel is null then
    raise exception 'channel_required'
      using errcode = 'invalid_parameter_value', detail = 'channel_required';
  end if;
  if not exists (select 1 from messaging.conversations c
                  where c.id = p_conversation_id and c.kind in ('introduction', 'direct')) then
    raise exception 'not_found' using errcode = 'no_data_found', detail = 'not_found';
  end if;
  -- a participant follows his thread; a non-participant reads under his logged read (L4G)
  if not exists (select 1 from messaging.conversation_participants p
                  where p.conversation_id = p_conversation_id
                    and p.account_id = v_caller
                    and p.participant_role = 'agent'
                    and p.left_at is null)
     and (p_read_session_id is null
          or messaging.agent_read_reason(p_conversation_id, p_channel, p_read_session_id) is null)
  then
    raise exception 'read_log_required'
      using errcode = 'insufficient_privilege', detail = 'read_log_required';
  end if;

  select coalesce(pg_catalog.array_agg(d.id), '{}'),
         coalesce(pg_catalog.array_agg(d.moderated_by_agent_id)
                    filter (where d.moderated_by_agent_id is not null), '{}')
    into v_ids, v_agents
    from messaging.documents d
   where d.conversation_id = p_conversation_id and d.channel = p_channel;

  return query
    select d.id, d.channel, d.uploader_role, d.uploaded_by_account_id = v_caller,
           case when d.available_at is not null then 'available'
                when d.moderation_status = 'rejected' then 'rejected'
                else 'pending' end,
           d.label_code, d.label_comment, f.original_filename, d.rejection_reason_code,
           d.content_type, d.byte_size, d.width, d.height, d.created_at, d.moderated_at,
           n.first_name, d.available_at
      from messaging.documents d
      left join messaging.agent_document_filenames(v_ids) f on f.document_id = d.id
      left join messaging.agent_first_names(v_agents) n on n.account_id = d.moderated_by_agent_id
     where d.conversation_id = p_conversation_id and d.channel = p_channel
     order by d.created_at desc, d.id desc;
end
$$;

comment on function messaging.list_agent_documents(uuid, messaging.message_channel, uuid) is
  '0445, recreated by 0449 (l4i/modele.md §5; l4j/modele.md §4; 12 RG69): the documents of one channel '
  'of a conversation of an introduction or of a direct exchange for an internal session: an active '
  'agent participant, or a non-participant with a logged read of this conversation and channel in '
  'p_read_session_id (42501 read_log_required). Every state (pending, rejected, available), the '
  'original name, the review and its agent''s first name, the deposit; by (deposit, id) descending. '
  '22023 channel_required, P0002 not_found, 42501 forbidden. SECURITY DEFINER owned by '
  'influx_intro_owner, empty search_path; EXECUTE for influx_agent and influx_admin.';

-- 6.3 the agent's read of one document (0445): a direct exchange too; the line BEFORE the key
create or replace function messaging.open_agent_document(
  p_document_id      uuid,
  p_read_session_id  uuid default null)
returns table (
  object_key    text,
  content_type  text,
  byte_size     integer,
  width         integer,
  height        integer,
  purpose       text
)
language plpgsql
volatile
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_role     identity.account_role := messaging.require_internal_session();
  v_caller   uuid := influx.current_account_id();
  v_doc      record;
  v_purpose  text;
  v_reason   text;
  v_session  uuid;
begin
  select d.id, d.conversation_id, d.channel, d.object_key, d.byte_size, d.width, d.height,
         d.moderation_status, d.claimed_by_agent_id, d.claim_expires_at
    into v_doc
    from messaging.documents d
    join messaging.conversations c
      on c.id = d.conversation_id and c.kind in ('introduction', 'direct')
   where d.id = p_document_id;
  if not found then
    raise exception 'not_found' using errcode = 'no_data_found', detail = 'not_found';
  end if;

  if v_doc.moderation_status = 'pending' and v_doc.claimed_by_agent_id = v_caller
     and v_doc.claim_expires_at > pg_catalog.now() then
    -- the holder of the review (queue 11)
    v_purpose := 'review';
    v_session := influx.current_session_id();
  elsif exists (select 1 from messaging.conversation_participants p
                 where p.conversation_id = v_doc.conversation_id
                   and p.account_id = v_caller
                   and p.participant_role = 'agent'
                   and p.left_at is null) then
    v_purpose := 'participant';
    v_reason  := 'suivi_de_l_affaire';
    v_session := influx.current_session_id();
  else
    v_reason := case when p_read_session_id is not null
                     then messaging.agent_read_reason(v_doc.conversation_id, v_doc.channel,
                                                      p_read_session_id) end;
    if v_reason is null then
      raise exception 'read_log_required'
        using errcode = 'insufficient_privilege', detail = 'read_log_required';
    end if;
    v_purpose := 'non_participant';
    v_session := p_read_session_id;
  end if;

  -- logged, THEN served: if the line fails, nothing is returned
  insert into messaging.document_downloads
    (document_id, conversation_id, channel, downloaded_by_account_id, downloader_role, purpose,
     reason_code, session_id, request_id)
  values (v_doc.id, v_doc.conversation_id, v_doc.channel, v_caller, 'agent', v_purpose, v_reason,
          v_session,
          pg_catalog.left(nullif(pg_catalog.current_setting('influx.request_id', true), ''), 100));
  perform audit.append('document.downloaded', 'document', v_doc.id,
                       pg_catalog.jsonb_build_object('conversation_id', v_doc.conversation_id,
                                                     'channel', v_doc.channel::text,
                                                     'purpose', v_purpose,
                                                     'reason_code', v_reason));

  return query select v_doc.object_key, 'image/webp'::text, v_doc.byte_size, v_doc.width,
                      v_doc.height, v_purpose;
end
$$;

comment on function messaging.open_agent_document(uuid, uuid) is
  '0445, recreated by 0449 (l4i/modele.md §5; l4j/modele.md §4; 04 messaging.document_downloads; 12 '
  'RG75; EC-L4I-02-3): an internal session reads a document of a conversation of an introduction or of a '
  'direct exchange: the live holder of its review (purpose review), an active agent participant '
  '(participant, suivi_de_l_affaire), or a non-participant with a logged read of its conversation and '
  'channel (non_participant, the reason of that read; 42501 read_log_required otherwise). The download '
  'line and document.downloaded are written BEFORE the key is returned. P0002 not_found. SECURITY '
  'DEFINER owned by influx_intro_owner, empty search_path; EXECUTE for influx_agent and influx_admin.';

-- 7. who receives an open event alert (0440): the AL9 of a direct exchange to its responsible -----------
create or replace function backoffice.event_alert_visible(
  p_role          identity.account_role,
  p_account       uuid,
  p_alert_code    text,
  p_subject_type  text,
  p_subject_id    text)
returns boolean
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
  v_conversation  uuid;
  v_sender        messaging.participant_role;
begin
  -- 03 C(27): a report on an agent's message is read by the administrators but its author alone
  if p_alert_code = 'AL11' and p_subject_type = 'report' then
    return p_role::text in ('agent', 'admin')
       and exists (select 1 from messaging.reports r where r.id::text = p_subject_id);
  end if;
  if p_role::text = 'admin' then
    return true;
  end if;
  if p_role::text = 'agent' and p_alert_code = 'AL9' and p_subject_type = 'message' then
    select f.conversation_id, f.sender_role into v_conversation, v_sender
      from messaging.detection_message_facts(array[p_subject_id::uuid]) f;
    -- EC-L4J-03-5: the responsible of a direct exchange counts as the owner of an introduction
    return v_conversation is not null
       and v_sender::text in ('advertiser', 'creator')
       and exists (select 1
                     from messaging.conversations c
                     left join matching.introductions i on i.id = c.introduction_id
                    where c.id = v_conversation
                      and (i.owner_agent_id = p_account
                           or (c.kind = 'direct' and c.owner_agent_id = p_account)));
  end if;
  if p_role::text = 'agent' and p_alert_code = 'AL75' and p_subject_type = 'party_block' then
    return exists (select 1
                     from matching.party_blocks b
                     join matching.introductions i
                       on i.advertiser_account_id = b.advertiser_account_id
                      and i.creator_account_id = b.creator_account_id
                    where b.id::text = p_subject_id
                      and i.owner_agent_id = p_account);
  end if;
  return false;
end
$$;

comment on function backoffice.event_alert_visible(identity.account_role, uuid, text, text, text) is
  '0439, 0440, 0449 (l4h/modele.md §4; l4j/modele.md §4; 03 C(27)): whether the session receives an '
  'event alert: AL11, an agent or an administrator who may read its report (never an agent for an '
  'agent''s message, never its author); otherwise an administrator every one; an agent the AL9 of a '
  'party''s message of an introduction he owns or of a direct exchange he is responsible for '
  '(EC-L4J-03-5), and the AL75 of a pair of an introduction he owns. SECURITY INVOKER owned by '
  'influx_intro_owner, called by its doors alone.';

-- the grants: the doors to the internal sessions, the helpers to nobody
revoke all on function messaging.thread_system_channel(uuid),
                       messaging.list_agent_conversations(text, boolean, timestamptz, uuid),
                       messaging.read_agent_conversation(uuid),
                       messaging.read_agent_conversation_activity(uuid),
                       messaging.send_agent_message(uuid, messaging.message_channel, text, uuid, jsonb,
                                                    boolean),
                       messaging.lock_gesture_conversation(uuid, identity.account_role,
                                                           messaging.conversation_state[]),
                       messaging.pause_conversation(uuid, text, text),
                       messaging.close_conversation(uuid, text, text),
                       messaging.reopen_conversation(uuid, text, text),
                       messaging.add_conversation_agent(uuid, uuid, text, text),
                       messaging.require_agent_deposit(uuid),
                       messaging.list_agent_documents(uuid, messaging.message_channel, uuid),
                       messaging.open_agent_document(uuid, uuid),
                       backoffice.event_alert_visible(identity.account_role, uuid, text, text, text)
  from public, anon, authenticated, service_role;
grant execute on function messaging.list_agent_conversations(text, boolean, timestamptz, uuid),
                          messaging.read_agent_conversation(uuid),
                          messaging.read_agent_conversation_activity(uuid),
                          messaging.send_agent_message(uuid, messaging.message_channel, text, uuid,
                                                       jsonb, boolean),
                          messaging.pause_conversation(uuid, text, text),
                          messaging.close_conversation(uuid, text, text),
                          messaging.reopen_conversation(uuid, text, text),
                          messaging.add_conversation_agent(uuid, uuid, text, text),
                          messaging.list_agent_documents(uuid, messaging.message_channel, uuid),
                          messaging.open_agent_document(uuid, uuid)
   to influx_agent, influx_admin;

reset role;
revoke create on schema messaging, backoffice from influx_intro_owner;
do $$
begin
  execute format('revoke %I from %I', 'influx_intro_owner', current_user);
end
$$;

-- 8. End-state assertions (T16) ----------------------------------------------------------------------

do $$
declare
  c_dynamic    constant text := '\mexecute\M|query_to_xml|query_to_json|dblink';
  c_forbidden  constant text := 'body|excerpt|email|phone|contact|address|amount|currency|budget';
  c_agents     constant text := 'influx_admin,influx_agent';
  v_fn         record;
begin
  for v_fn in
    select f.signature, f.definer, f.grantees
      from (values
        ('messaging.thread_system_channel(uuid)', false, ''),
        ('messaging.list_agent_conversations(text,boolean,timestamp with time zone,uuid)', true,
         c_agents),
        ('messaging.read_agent_conversation(uuid)', true, c_agents),
        ('messaging.read_agent_conversation_activity(uuid)', true, c_agents),
        ('messaging.send_agent_message(uuid,messaging.message_channel,text,uuid,jsonb,boolean)', true,
         c_agents),
        ('messaging.lock_gesture_conversation(uuid,identity.account_role,'
         || 'messaging.conversation_state[])', false, ''),
        ('messaging.pause_conversation(uuid,text,text)', true, c_agents),
        ('messaging.resume_conversation(uuid)', true, c_agents),
        ('messaging.close_conversation(uuid,text,text)', true, c_agents),
        ('messaging.reopen_conversation(uuid,text,text)', true, c_agents),
        ('messaging.archive_conversation(uuid)', true, c_agents),
        ('messaging.add_conversation_agent(uuid,uuid,text,text)', true, c_agents),
        ('messaging.require_agent_deposit(uuid)', false, ''),
        ('messaging.list_agent_documents(uuid,messaging.message_channel,uuid)', true, c_agents),
        ('messaging.open_agent_document(uuid,uuid)', true, c_agents),
        ('backoffice.event_alert_visible(identity.account_role,uuid,text,text,text)', false, ''))
           f (signature, definer, grantees)
  loop
    if not exists (
         select 1 from pg_catalog.pg_proc p
          where p.oid = v_fn.signature::regprocedure
            and pg_catalog.pg_get_userbyid(p.proowner) = 'influx_intro_owner'
            and p.prosecdef = v_fn.definer
            and p.proconfig = array['search_path=""']
            and p.prosrc !~* c_dynamic
            and p.prosrc !~* '\mbilling\.'
            and coalesce((select string_agg(pg_catalog.pg_get_userbyid(a.grantee), ','
                                            order by pg_catalog.pg_get_userbyid(a.grantee))
                            from pg_catalog.aclexplode(
                                   coalesce(p.proacl, pg_catalog.acldefault('f', p.proowner))) a
                           where a.privilege_type = 'EXECUTE' and a.grantee <> p.proowner), '')
                = v_fn.grantees) then
      raise exception 'T16 0449: % is not the static function of influx_intro_owner executed by % alone',
        v_fn.signature, coalesce(nullif(v_fn.grantees, ''), 'its owner');
    end if;
  end loop;

  -- the list and the frame never serve a text, a contact field nor an amount
  if exists (select 1
               from pg_catalog.pg_proc p,
                    rows from (pg_catalog.unnest(p.proargnames),
                               pg_catalog.unnest(p.proargmodes)) as a (name, mode)
              where p.oid in ('messaging.list_agent_conversations(text,boolean,timestamptz,uuid)'
                                ::regprocedure,
                              'messaging.read_agent_conversation(uuid)'::regprocedure)
                and a.mode = 't'
                and a.name ~* c_forbidden) then
    raise exception 'T16 0449: an agent door serves a text, a contact or an amount';
  end if;

  -- L4A-T4: influx_intro_owner never reads the subject; no definer role bypasses RLS
  if pg_catalog.has_column_privilege('influx_intro_owner', 'messaging.conversations', 'subject',
                                     'SELECT') then
    raise exception 'T16 0449: influx_intro_owner reads the subject of a direct exchange';
  end if;
  if exists (select 1 from pg_catalog.pg_roles r
              where r.rolname in ('influx_read_definer', 'influx_intro_owner')
                and (r.rolbypassrls or r.rolsuper)) then
    raise exception 'T16 0449: a definer role bypasses RLS';
  end if;

  -- the policies of 1, on influx_intro_owner alone; the trigger of 2
  if (select pg_catalog.count(*) from pg_catalog.pg_policies p
       where (p.schemaname, p.tablename, p.policyname) in
             (('messaging', 'conversations', 'conversations_intro_owner_agent_gesture_update'),
              ('profiles', 'creator_public_profiles',
               'creator_public_profiles_intro_owner_direct_select'),
              ('identity', 'accounts', 'accounts_intro_owner_direct_member_select'))
         and p.roles = array['influx_intro_owner']::name[]
         and p.permissive = 'PERMISSIVE') <> 3 then
    raise exception 'T16 0449: the three policies of 0449 are missing';
  end if;
  if not exists (select 1 from pg_catalog.pg_trigger t
                  where t.tgrelid = 'messaging.document_uploads'::regclass
                    and t.tgname = 'document_uploads_direct_channel'
                    and not t.tgisinternal and t.tgenabled = 'O') then
    raise exception 'T16 0449: the channel of a direct deposit is not judged';
  end if;
  if exists (select 1 from pg_catalog.pg_policies p
              where p.schemaname = 'messaging'
                and p.tablename in ('messages', 'conversations', 'conversation_participants',
                                    'conversation_channel_activity', 'conversation_reads',
                                    'conversation_access_log', 'message_send_keys',
                                    'message_cap_refusals', 'conversation_gestures')
                and p.roles && array['influx_agent', 'influx_admin']::name[]) then
    raise exception 'T16 0449: a policy of influx_agent or influx_admin on messaging (X1)';
  end if;
end
$$;
