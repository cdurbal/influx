-- =============================================================================
-- 0448_messaging_direct_member_doors.sql
-- L4J line 03, first of two migrations (jalons/l4j/03.md; l4j/modele.md §2, §4; 04 §5.7.2 (1); 12
-- RG147, RG148; D112).
--
-- The member's doors serve his direct exchange with INFLUXX, in the rule of the aparté: one channel, his
-- own private channel, no common channel, no other member (direct_single_member, 0405). His interlocutor
-- is INFLUXX: the responsible agent's first name when that agent is an active participant, the active
-- agent participants' first names, never an agent who does not take part. The subject is the member's
-- own: it reaches his doors through a helper of influx_read_definer (influx_intro_owner never reads it,
-- L4A-T4) and goes nowhere else (no e-mail, no register, no journal).
-- Signalled I-4 (03): one column grant and one SELECT policy of influx_read_definer (the member's own
-- direct exchange), one helper of influx_read_definer; one SELECT policy of influx_intro_owner on
-- profiles.advertiser_profiles (an internal session, the member of a direct exchange); eight functions
-- of influx_intro_owner recreated, two of them with two trailing columns.
--
-- 1. influx_read_definer: messaging.member_direct_subject(uuid), the subject of the session member's own
--    direct exchange, for influx_intro_owner alone.
-- 2. messaging.require_member_conversation: a direct exchange of the session member passes for his
--    private channel; its common channel is refused as a conversation not found (EC-L4J-03-1).
-- 3. list_my_conversations and read_my_conversation gain conversation_kind and subject (last columns;
--    the rows of an introduction are served as before, subject NULL). A direct exchange: no
--    introduction, reference, campaign, reveal nor other party; common_write_refusal
--    direct_channel_forbidden (EC-L4J-03-2), unread_common 0, no other party's cursor.
-- 4. message_brand_context: an advertiser member reads his own brand in his direct exchange, a creator
--    none; an internal session reads the brand of the advertiser member of a direct exchange.
-- 5. list_my_documents and open_my_document: a direct exchange's documents, in its aparté, available at
--    their deposit (store_document, 0444: an aparté has no review queue).
-- 6. notify_member_message: a direct exchange notifies its member too (EC-L4F-02-3 lifted); the e-mail
--    names the agent « — INFLUXX » (message_notification_context, unchanged), never the subject.
-- 7. End-state assertions (T16).
--
-- Untouched: the responses of the introduction conversations (same rows, two trailing columns on two
-- doors); read_channel_messages, mark_channel_read, send_message, begin_document_upload, store_document
-- and the block doors (0440, still conversation_not_found for a direct exchange: block_not_applicable is
-- the agent's); the read journal of L4G; the detector of L4H; report_conversation (no kind filter).
--
-- Micro-gaps:
--   EC-L4J-03-1  the common channel of a direct exchange is refused to its member as 42501
--                conversation_not_found (not channel_forbidden): the block doors of 0440 keep their
--                refusal and the API logs no security event for a channel that does not exist.
--   EC-L4J-03-2  read_my_conversation of a direct exchange: common_write_refusal
--                direct_channel_forbidden (the detail of the trigger of 0405), unread_common 0.
--
-- ROLLBACK: drop policies conversations_read_definer_member_direct_select and
-- advertiser_profiles_intro_owner_direct_select; drop messaging.member_direct_subject(uuid); revoke
-- select (direct_account_id) on messaging.conversations from influx_read_definer; recreate the eight
-- functions from 0433 (require_member_conversation, list_my_conversations, read_my_conversation), 0442,
-- 0444 (list_my_documents, open_my_document) and 0445 (notify_member_message).
-- =============================================================================

-- 1. The helper of influx_read_definer (03 P7 rule 5) ----------------------------------------------------

grant select (direct_account_id) on messaging.conversations to influx_read_definer;

drop policy if exists conversations_read_definer_member_direct_select on messaging.conversations;
create policy conversations_read_definer_member_direct_select on messaging.conversations
  for select to influx_read_definer
  using ((select influx.current_account_role())::text in ('advertiser', 'creator')
         and kind = 'direct'
         and direct_account_id = (select influx.current_account_id()));

do $$
begin
  execute format('grant %I to %I with inherit false, set true', 'influx_read_definer', current_user);
end
$$;
grant create on schema messaging to influx_read_definer;
set role influx_read_definer;

create or replace function messaging.member_direct_subject(p_conversation_id uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select c.subject
    from messaging.conversations c
   where c.id = p_conversation_id
     and c.kind = 'direct'
     and c.direct_account_id = influx.current_account_id()
     and influx.current_account_role()::text in ('advertiser', 'creator')
$$;

comment on function messaging.member_direct_subject(uuid) is
  '0448 (l4j/modele.md §4; 12 RG148): the subject of a DIRECT exchange of the session member (an '
  'advertiser or a creator, the member of the exchange), else NULL. The subject reaches the member''s '
  'doors through here alone. SECURITY DEFINER owned by influx_read_definer, empty search_path; EXECUTE '
  'for influx_intro_owner alone.';

revoke all on function messaging.member_direct_subject(uuid)
  from public, anon, authenticated, service_role;
grant execute on function messaging.member_direct_subject(uuid) to influx_intro_owner;

reset role;
revoke create on schema messaging from influx_read_definer;
do $$
begin
  execute format('revoke %I from %I', 'influx_read_definer', current_user);
end
$$;

-- 2. The brand of the advertiser member of a direct exchange, in an internal session (4) ----------------

drop policy if exists advertiser_profiles_intro_owner_direct_select on profiles.advertiser_profiles;
create policy advertiser_profiles_intro_owner_direct_select on profiles.advertiser_profiles
  for select to influx_intro_owner
  using ((select influx.current_account_role())::text in ('agent', 'admin')
         and (select influx.has_aal2())
         and exists (select 1 from messaging.conversations c
                      where c.kind = 'direct'
                        and c.direct_account_id = advertiser_profiles.account_id));

-- 3. The doors of influx_intro_owner, created as their owner ------------------------------------------

do $$
begin
  execute format('grant %I to %I with inherit false, set true', 'influx_intro_owner', current_user);
end
$$;
grant create on schema messaging to influx_intro_owner;
set role influx_intro_owner;

-- 3.1 the gate: a revealed introduction's conversation, or the session member's direct exchange
create or replace function messaging.require_member_conversation(
  p_conversation_id uuid,
  p_channel         messaging.message_channel)
returns uuid
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
  v_side          messaging.participant_role := messaging.require_member_side();
  v_kind          messaging.conversation_kind;
  v_introduction  uuid;
begin
  select c.kind, c.introduction_id into v_kind, v_introduction
    from messaging.conversations c
    join messaging.conversation_participants p
      on p.conversation_id = c.id
     and p.account_id = influx.current_account_id()
     and p.participant_role = v_side
   where c.id = p_conversation_id
     and (c.kind = 'introduction' or c.direct_account_id = influx.current_account_id())
   limit 1;
  if v_kind is null then
    raise exception 'conversation_not_found'
      using errcode = 'insufficient_privilege', detail = 'conversation_not_found';
  end if;
  if p_channel is null then
    raise exception 'channel_required'
      using errcode = 'invalid_parameter_value', detail = 'channel_required';
  end if;
  -- EC-L4J-03-1: a direct exchange has no common channel
  if v_kind = 'direct' and p_channel = 'common' then
    raise exception 'conversation_not_found'
      using errcode = 'insufficient_privilege', detail = 'conversation_not_found';
  end if;
  -- the CONSTANT list of 0405: common and the session's own private channel
  if p_channel not in ('common', (v_side::text || '_private')::messaging.message_channel) then
    raise exception 'conversation_not_found'
      using errcode = 'insufficient_privilege', detail = 'channel_forbidden';
  end if;
  return v_introduction;
end
$$;

comment on function messaging.require_member_conversation(uuid, messaging.message_channel) is
  '0433, 0448 (l4f/modele.md §2; l4j/modele.md §4): the introduction of a conversation of kind '
  'introduction where the session is a party, for a channel of its constant list (common, its own '
  'private channel); NULL for the session member''s DIRECT exchange, in his private channel alone. '
  '42501 conversation_not_found otherwise (EC-L4J-03-1: the common channel of a direct exchange), '
  'detail channel_forbidden for the other party''s private channel; 22023 channel_required. SECURITY '
  'INVOKER owned by influx_intro_owner.';

-- 3.2 the list (l4f modele §2, l4j modele §4): 30 per page, by (last activity, id) descending
drop function if exists messaging.list_my_conversations(timestamptz, uuid);
create function messaging.list_my_conversations(
  p_before_activity_at      timestamptz default null,
  p_before_conversation_id  uuid default null)
returns table (
  conversation_id    uuid,
  introduction_id    uuid,
  reference          text,
  campaign_title     text,
  other_party_name   text,
  state              messaging.conversation_state,
  last_activity_at   timestamptz,
  unread_common      integer,
  unread_private     integer,
  conversation_kind  messaging.conversation_kind,
  subject            text
)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_side     messaging.participant_role := messaging.require_member_side();
  v_private  messaging.message_channel;
begin
  if (p_before_activity_at is null) <> (p_before_conversation_id is null) then
    raise exception 'page_key_invalid'
      using errcode = 'invalid_parameter_value', detail = 'page_key_invalid';
  end if;
  v_private := (v_side::text || '_private')::messaging.message_channel;

  return query
    with mine as (
      select c.id, c.kind, c.introduction_id, c.state,
             -- EC-L4F-01-1: the visible messages alone, the policies of 1.1 judging again
             pg_catalog.date_trunc('milliseconds',
               coalesce((select pg_catalog.max(m.created_at)
                           from messaging.messages m
                          where m.conversation_id = c.id
                            and m.channel in ('common', v_private)),
                        c.opened_at)) as last_at
        from messaging.conversation_participants p
        join messaging.conversations c
          on c.id = p.conversation_id
         and (c.kind = 'introduction' or c.direct_account_id = p.account_id)
       where p.account_id = influx.current_account_id()
         and p.participant_role = v_side)
    select x.id, x.introduction_id, i.reference,
           (select s.payload ->> 'title'
              from campaigns.campaigns k
              join campaigns.campaign_published_snapshots s on s.id = k.current_snapshot_id
             where k.id = i.campaign_id and k.erased_at is null),
           case when x.kind = 'introduction'
                then messaging.member_other_party_name(i.advertiser_account_id,
                                                       i.creator_account_id) end,
           x.state, x.last_at,
           messaging.member_unread_count(x.id, 'common'),
           messaging.member_unread_count(x.id, v_private),
           x.kind,
           -- l4j modele §4: the member's own subject, through influx_read_definer
           case when x.kind = 'direct' then messaging.member_direct_subject(x.id) end
      from mine x
      left join matching.introductions i on i.id = x.introduction_id
     where (x.kind = 'direct' or i.identity_revealed_at is not null)
       and (p_before_activity_at is null
            or (x.last_at, x.id) < (p_before_activity_at, p_before_conversation_id))
     order by x.last_at desc, x.id desc
     limit 30;
end
$$;

comment on function messaging.list_my_conversations(timestamptz, uuid) is
  '0433, 0448 (l4f/modele.md §2; l4j/modele.md §4; 12 RG28, RG51, RG148): the conversations of the '
  'session''s revealed introductions and its own direct exchanges, 30 per page by (last_activity_at, '
  'conversation_id) descending, strictly before the given key (both or none, 22023 page_key_invalid). '
  'Reference, campaign title, the other party''s name (none for a direct exchange), state, last '
  'activity, unread counts of the channels the session reads (EC-L4F-01-1, EC-L4F-01-8), the kind and '
  'the subject of a direct exchange; never a message text. SECURITY DEFINER owned by influx_intro_owner, '
  'empty search_path; EXECUTE for influx_advertiser and influx_creator alone.';

-- 3.3 the thread's frame (l4f modele §2, l4j modele §4; RG28, RG129, RG53)
drop function if exists messaging.read_my_conversation(uuid);
create function messaging.read_my_conversation(p_conversation_id uuid)
returns table (
  conversation_id              uuid,
  introduction_id              uuid,
  reference                    text,
  campaign_title               text,
  revealed_at                  timestamptz,
  other_party_name             text,
  owner_agent_first_name       text,
  agent_first_names            text[],
  state                        messaging.conversation_state,
  private_channel              messaging.message_channel,
  last_activity_at             timestamptz,
  unread_common                integer,
  unread_private               integer,
  common_write_refusal         text,
  private_write_refusal        text,
  other_party_read_message_id  uuid,
  notice_required              boolean,
  conversation_kind            messaging.conversation_kind,
  subject                      text
)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_side          messaging.participant_role := messaging.require_member_side();
  v_private       messaging.message_channel;
  v_introduction  uuid;
  v_intro         record;
  v_conv          record;
  v_other         uuid;
begin
  v_private := (v_side::text || '_private')::messaging.message_channel;
  -- the private channel passes for both kinds (the common one would refuse a direct exchange)
  v_introduction := messaging.require_member_conversation(p_conversation_id, v_private);
  select c.id, c.kind, c.state, c.opened_at, c.owner_agent_id into v_conv
    from messaging.conversations c where c.id = p_conversation_id;

  if v_conv.kind = 'direct' then
    -- l4j modele §4: INFLUXX as interlocutor, never a party, a campaign nor an absent agent
    return query
      select v_conv.id, null::uuid, null::text, null::text, null::timestamptz, null::text,
             (select messaging.member_agent_first_name(g.account_id)
                from messaging.conversation_participants g
               where g.conversation_id = v_conv.id
                 and g.account_id = v_conv.owner_agent_id
                 and g.participant_role = 'agent'
                 and g.left_at is null),
             array(select n.first_name
                     from (select messaging.member_agent_first_name(g.account_id) as first_name
                             from messaging.conversation_participants g
                            where g.conversation_id = v_conv.id
                              and g.participant_role = 'agent'
                              and g.left_at is null) n
                    where n.first_name is not null
                    order by n.first_name),
             v_conv.state, v_private,
             pg_catalog.date_trunc('milliseconds',
               coalesce((select pg_catalog.max(m.created_at)
                           from messaging.messages m
                          where m.conversation_id = v_conv.id
                            and m.channel = v_private),
                        v_conv.opened_at)),
             0,
             messaging.member_unread_count(v_conv.id, v_private),
             -- EC-L4J-03-2: the detail of the trigger of 0405
             'direct_channel_forbidden'::text,
             messaging.member_write_refusal(v_conv.id, v_private),
             null::uuid,
             messaging.supervision_notice_due() is not null,
             v_conv.kind,
             messaging.member_direct_subject(v_conv.id);
    return;
  end if;

  select i.reference, i.campaign_id, i.identity_revealed_at, i.owner_agent_id,
         i.advertiser_account_id, i.creator_account_id
    into v_intro
    from matching.introductions i
   where i.id = v_introduction and i.identity_revealed_at is not null;
  if not found then
    raise exception 'conversation_not_found'
      using errcode = 'insufficient_privilege', detail = 'conversation_not_found';
  end if;
  v_other := case when v_side = 'advertiser' then v_intro.creator_account_id
                  else v_intro.advertiser_account_id end;

  return query
    select v_conv.id, v_introduction, v_intro.reference,
           (select s.payload ->> 'title'
              from campaigns.campaigns k
              join campaigns.campaign_published_snapshots s on s.id = k.current_snapshot_id
             where k.id = v_intro.campaign_id and k.erased_at is null),
           v_intro.identity_revealed_at,
           messaging.member_other_party_name(v_intro.advertiser_account_id,
                                             v_intro.creator_account_id),
           messaging.member_agent_first_name(v_intro.owner_agent_id),
           -- RG129: the first names of the active agent participants, never their ids
           array(select n.first_name
                   from (select messaging.member_agent_first_name(g.account_id) as first_name
                           from messaging.conversation_participants g
                          where g.conversation_id = v_conv.id
                            and g.participant_role = 'agent'
                            and g.left_at is null) n
                  where n.first_name is not null
                  order by n.first_name),
           v_conv.state, v_private,
           pg_catalog.date_trunc('milliseconds',
             coalesce((select pg_catalog.max(m.created_at)
                         from messaging.messages m
                        where m.conversation_id = v_conv.id
                          and m.channel in ('common', v_private)),
                      v_conv.opened_at)),
           messaging.member_unread_count(v_conv.id, 'common'),
           messaging.member_unread_count(v_conv.id, v_private),
           messaging.member_write_refusal(v_conv.id, 'common'),
           messaging.member_write_refusal(v_conv.id, v_private),
           -- RG53, RG133: the other party's COMMON cursor, under its policy of 1.1
           (select r.last_read_message_id
              from messaging.conversation_reads r
             where r.conversation_id = v_conv.id
               and r.channel = 'common'
               and r.account_id = v_other),
           messaging.supervision_notice_due() is not null,
           v_conv.kind,
           null::text;
end
$$;

comment on function messaging.read_my_conversation(uuid) is
  '0433, 0448 (l4f/modele.md §2; l4j/modele.md §4; 12 RG28, RG53, RG129, RG133, RG148): the frame of a '
  'conversation of the session: reference, campaign title, reveal date, the other party''s name, the '
  'owner agent''s and the active agents'' first names, state, the session''s private channel, last '
  'activity, per channel the unread count and the refusal the trigger would raise (NULL: writable), '
  'the other party''s common cursor, whether the notice is due, the kind. A direct exchange of the '
  'session member: its subject, the responsible agent''s first name while an active participant, the '
  'active agents, its private channel alone (EC-L4J-03-2); no introduction, campaign nor party. 42501 '
  'conversation_not_found otherwise. SECURITY DEFINER owned by influx_intro_owner; EXECUTE for '
  'influx_advertiser and influx_creator.';

-- 3.4 the brand of a conversation for the contact detector (0442), a direct exchange included
create or replace function messaging.message_brand_context(p_conversation_id uuid)
returns table (
  website_domain  text,
  legal_name      text
)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_role  identity.account_role := influx.current_account_role();
  v_side  messaging.participant_role;
begin
  if influx.current_account_id() is null or v_role is null then
    raise exception 'forbidden' using errcode = 'insufficient_privilege', detail = 'forbidden';
  end if;
  if v_role::text in ('advertiser', 'creator') then
    v_side := messaging.require_member_side();
    -- an introduction: its advertiser; the session's direct exchange: an advertiser's own brand, a
    -- creator none (l4j modele §4)
    return query
      select ap.website_domain, ap.legal_name
        from messaging.conversations c
        join messaging.conversation_participants p
          on p.conversation_id = c.id
         and p.account_id = influx.current_account_id()
         and p.participant_role = v_side
        left join matching.introductions i on i.id = c.introduction_id
        join profiles.advertiser_profiles ap
          on ap.account_id = case when c.kind = 'introduction' then i.advertiser_account_id
                                  when v_side = 'advertiser' then c.direct_account_id end
       where c.id = p_conversation_id
         and (c.kind = 'introduction' or c.direct_account_id = influx.current_account_id());
    return;
  end if;
  perform messaging.require_internal_session();
  return query
    select ap.website_domain, ap.legal_name
      from messaging.conversations c
      left join matching.introductions i on i.id = c.introduction_id
      join profiles.advertiser_profiles ap
        on ap.account_id = case when c.kind = 'introduction' then i.advertiser_account_id
                                else c.direct_account_id end
     where c.id = p_conversation_id;
end
$$;

comment on function messaging.message_brand_context(uuid) is
  '0442, 0448 (l4h/modele.md §1, §2; l4j/modele.md §4; 12 RG47; 18 §6.4 N2, N3): the website domain and '
  'the legal name of the advertiser of the introduction of a conversation, or of the advertiser member '
  'of a direct exchange (none for a creator''s), for the contact detector of the send routes. A member '
  'party of the conversation, or an internal session in aal2 (42501 forbidden otherwise); no row for a '
  'conversation the session cannot see or an erased brand. Nothing written. SECURITY DEFINER owned by '
  'influx_intro_owner, empty search_path; EXECUTE for influx_advertiser, influx_creator, influx_agent '
  'and influx_admin alone.';

-- 3.5 the documents of the session's channels (0444), a direct exchange's aparté included
create or replace function messaging.list_my_documents(
  p_conversation_id  uuid,
  p_channel          messaging.message_channel default null)
returns table (
  document_id            uuid,
  channel                messaging.message_channel,
  uploader_role          messaging.participant_role,
  is_mine                boolean,
  state                  text,
  label_code             text,
  label_comment          text,
  rejection_reason_code  text,
  byte_size              integer,
  width                  integer,
  height                 integer,
  deposited_at           timestamptz,
  available_at           timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_side          messaging.participant_role := messaging.require_member_side();
  v_account       uuid := influx.current_account_id();
  v_private       messaging.message_channel;
  v_introduction  uuid;
begin
  v_private := (v_side::text || '_private')::messaging.message_channel;
  -- both channels when none is named: the conversation is checked on the session's private channel
  -- (both kinds have it), the named one otherwise
  v_introduction := messaging.require_member_conversation(p_conversation_id,
                                                          coalesce(p_channel, v_private));
  return query
    select d.id, d.channel, d.uploader_role, d.uploaded_by_account_id = v_account,
           case when d.available_at is not null then 'available'
                when d.moderation_status = 'rejected' then 'rejected'
                else 'pending' end,
           d.label_code, d.label_comment,
           case when d.uploaded_by_account_id = v_account then d.rejection_reason_code end,
           d.byte_size, d.width, d.height,
           case when d.uploaded_by_account_id = v_account then d.created_at end,
           d.available_at
      from messaging.documents d
     where d.conversation_id = p_conversation_id
       and d.channel in ('common', v_private)
       and (p_channel is null or d.channel = p_channel)
       and (d.uploaded_by_account_id = v_account or d.available_at is not null)
     -- another's document is ordered by its available_at alone
     order by coalesce(d.available_at, d.created_at) desc, d.id desc;
end
$$;

comment on function messaging.list_my_documents(uuid, messaging.message_channel) is
  '0444, 0448 (l4i/modele.md §5; l4j/modele.md §4; 12 RG69, RG72; CA37): the documents of a channel of '
  'the session (both when none is named) in a conversation of a revealed introduction it takes part in '
  'or in its own direct exchange (its aparté alone): its own deposits (state pending, rejected or '
  'available, the rejection reason, the deposit date) and another''s once its available_at is set, dated '
  'by it alone, without created_at, review, account nor original name. Ordered by (available_at, else the '
  'deposit of its own, id) descending. 42501 conversation_not_found (channel_forbidden for the other '
  'aparté). SECURITY DEFINER owned by influx_intro_owner; EXECUTE for influx_advertiser and '
  'influx_creator.';

-- 3.6 the read of one document (0444): the download line BEFORE the key
create or replace function messaging.open_my_document(p_document_id uuid)
returns table (
  object_key    text,
  content_type  text,
  byte_size     integer,
  width         integer,
  height        integer
)
language plpgsql
volatile
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_side     messaging.participant_role := messaging.require_member_side();
  v_account  uuid := influx.current_account_id();
  v_id       uuid;
  v_thread   uuid;
  v_channel  messaging.message_channel;
  v_key      text;
  v_size     integer;
  v_width    integer;
  v_height   integer;
begin
  -- the policies of 6.2 judge again: its own, or another's once available, in its two channels; a
  -- direct exchange of its own (l4j modele §4)
  select d.id, d.conversation_id, d.channel, d.object_key, d.byte_size, d.width, d.height
    into v_id, v_thread, v_channel, v_key, v_size, v_width, v_height
    from messaging.documents d
    join messaging.conversations c
      on c.id = d.conversation_id
     and (c.kind = 'introduction' or c.direct_account_id = v_account)
   where d.id = p_document_id
     and d.channel in ('common', (v_side::text || '_private')::messaging.message_channel)
     and (d.uploaded_by_account_id = v_account or d.available_at is not null);
  if v_id is null then
    raise exception 'document_not_found'
      using errcode = 'insufficient_privilege', detail = 'document_not_found';
  end if;

  -- logged, THEN served: if the line fails, nothing is returned
  insert into messaging.document_downloads
    (document_id, conversation_id, channel, downloaded_by_account_id, downloader_role, purpose,
     session_id, request_id)
  values (v_id, v_thread, v_channel, v_account, v_side, 'member', influx.current_session_id(),
          pg_catalog.left(nullif(pg_catalog.current_setting('influx.request_id', true), ''), 100));

  return query select v_key, 'image/webp'::text, v_size, v_width, v_height;
end
$$;

comment on function messaging.open_my_document(uuid) is
  '0444, 0448 (l4i/modele.md §5; l4j/modele.md §4; 04 messaging.document_downloads; 12 RG75): a document '
  'the session reads (its own, or another''s once available, in its two channels of a conversation of '
  'kind introduction, or in the aparté of its own direct exchange), its line of '
  'messaging.document_downloads written first (purpose member, the session and the request), then its '
  'object key, the type served (image/webp), size and dimensions. 42501 document_not_found otherwise. '
  'SECURITY DEFINER owned by influx_intro_owner; EXECUTE for influx_advertiser and influx_creator.';

-- 3.7 the trigger of the notifications (0434, 0445): a direct exchange notifies its member too
create or replace function messaging.notify_member_message()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_recipient       uuid;
  v_author          uuid;
  v_excluded_role   text;
begin
  if new.kind = 'member' then
    v_author := new.sender_account_id;
  elsif new.kind = 'system'
        and new.system_event_code in ('document.available', 'document.shared') then
    v_excluded_role := new.system_params ->> 'uploader_role';
  else
    return null;
  end if;
  -- 0448: EC-L4F-02-3 lifted, both kinds (a direct exchange has its member's aparté alone, 0405)
  -- the active parties whose CONSTANT list (0405) holds the channel, the author (or the depositor's
  -- role) excluded: common to both parties, an aparté to its party alone, an agent never (RG95)
  for v_recipient in
    select p.account_id
      from messaging.conversation_participants p
      join identity.accounts a on a.id = p.account_id and a.status = 'active'
     where p.conversation_id = new.conversation_id
       and p.left_at is null
       and p.participant_role in ('advertiser', 'creator')
       and p.account_id is distinct from v_author
       and p.participant_role::text is distinct from v_excluded_role
       and (new.channel = 'common'
            or new.channel::text = p.participant_role::text || '_private')
     order by p.account_id
  loop
    perform messaging.queue_message_notification(new.conversation_id, new.id, v_recipient,
                                                  new.channel, 'immediate');
  end loop;
  return null;
end
$$;

comment on function messaging.notify_member_message() is
  '0434 (l4f/modele.md §4; 12 RG93, RG135, RG136, RG138), 0445 (l4i/modele.md §6), 0448 (l4j/modele.md '
  '§4): AFTER INSERT on messaging.messages. A member message (a party''s or an agent''s), or a card '
  'document.available or document.shared, of a conversation of an introduction or of a direct exchange '
  'queues one immediate e-mail to each active party (left_at null, account active) whose constant list '
  'holds its channel, its author (a card: the depositor''s role) excluded; a second message of the same '
  'cycle queues nothing. Never a label, a subject nor a character of a message. SECURITY DEFINER owned by '
  'influx_intro_owner, empty search_path; executed by nobody.';

-- the grants: the doors to the members (and 0442's to the agents), the trigger to nobody
revoke all on function messaging.require_member_conversation(uuid, messaging.message_channel),
                       messaging.list_my_conversations(timestamptz, uuid),
                       messaging.read_my_conversation(uuid),
                       messaging.message_brand_context(uuid),
                       messaging.list_my_documents(uuid, messaging.message_channel),
                       messaging.open_my_document(uuid),
                       messaging.notify_member_message()
  from public, anon, authenticated, service_role;
grant execute on function messaging.list_my_conversations(timestamptz, uuid),
                          messaging.read_my_conversation(uuid),
                          messaging.list_my_documents(uuid, messaging.message_channel),
                          messaging.open_my_document(uuid)
   to influx_advertiser, influx_creator;
grant execute on function messaging.message_brand_context(uuid)
   to influx_advertiser, influx_creator, influx_agent, influx_admin;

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
  c_dynamic    constant text := '\mexecute\M|query_to_xml|query_to_json|dblink';
  c_forbidden  constant text :=
    'account|sender|email|phone|contact|address|postal|city|legal|amount|currency|budget|body';
  v_fn         record;
begin
  for v_fn in
    select f.signature, f.owner, f.definer, f.grantees
      from (values
        ('messaging.member_direct_subject(uuid)', 'influx_read_definer', true, 'influx_intro_owner'),
        ('messaging.require_member_conversation(uuid,messaging.message_channel)',
         'influx_intro_owner', false, ''),
        ('messaging.list_my_conversations(timestamp with time zone,uuid)', 'influx_intro_owner', true,
         'influx_advertiser,influx_creator'),
        ('messaging.read_my_conversation(uuid)', 'influx_intro_owner', true,
         'influx_advertiser,influx_creator'),
        ('messaging.message_brand_context(uuid)', 'influx_intro_owner', true,
         'influx_admin,influx_advertiser,influx_agent,influx_creator'),
        ('messaging.list_my_documents(uuid,messaging.message_channel)', 'influx_intro_owner', true,
         'influx_advertiser,influx_creator'),
        ('messaging.open_my_document(uuid)', 'influx_intro_owner', true,
         'influx_advertiser,influx_creator'),
        ('messaging.notify_member_message()', 'influx_intro_owner', true, ''))
           f (signature, owner, definer, grantees)
  loop
    if not exists (
         select 1 from pg_catalog.pg_proc p
          where p.oid = v_fn.signature::regprocedure
            and pg_catalog.pg_get_userbyid(p.proowner) = v_fn.owner
            and p.prosecdef = v_fn.definer
            and p.proconfig = array['search_path=""']
            and p.prosrc !~* c_dynamic
            and coalesce((select string_agg(pg_catalog.pg_get_userbyid(a.grantee), ','
                                            order by pg_catalog.pg_get_userbyid(a.grantee))
                            from pg_catalog.aclexplode(
                                   coalesce(p.proacl, pg_catalog.acldefault('f', p.proowner))) a
                           where a.privilege_type = 'EXECUTE' and a.grantee <> p.proowner), '')
                = v_fn.grantees) then
      raise exception 'T16 0448: % is not the static function of % executed by % alone',
        v_fn.signature, v_fn.owner, coalesce(nullif(v_fn.grantees, ''), 'its owner');
    end if;
  end loop;

  -- the two member doors never serve an account, an author, a contact field, an amount nor a text
  if exists (select 1
               from pg_catalog.pg_proc p,
                    rows from (pg_catalog.unnest(p.proargnames),
                               pg_catalog.unnest(p.proargmodes)) as a (name, mode)
              where p.oid in ('messaging.list_my_conversations(timestamptz,uuid)'::regprocedure,
                              'messaging.read_my_conversation(uuid)'::regprocedure)
                and a.mode = 't'
                and a.name ~* c_forbidden) then
    raise exception 'T16 0448: a member door serves an account, an author, a contact or a text';
  end if;

  -- L4A-T4: influx_intro_owner never reads the subject; influx_read_definer bypasses nothing
  if pg_catalog.has_column_privilege('influx_intro_owner', 'messaging.conversations', 'subject',
                                     'SELECT') then
    raise exception 'T16 0448: influx_intro_owner reads the subject of a direct exchange';
  end if;
  if exists (select 1 from pg_catalog.pg_roles r
              where r.rolname in ('influx_read_definer', 'influx_intro_owner')
                and (r.rolbypassrls or r.rolsuper)) then
    raise exception 'T16 0448: a definer role bypasses RLS';
  end if;
  if (select pg_catalog.count(*) from pg_catalog.pg_policies p
       where (p.schemaname, p.tablename, p.policyname) in
             (('messaging', 'conversations', 'conversations_read_definer_member_direct_select'),
              ('profiles', 'advertiser_profiles', 'advertiser_profiles_intro_owner_direct_select'))
         and p.cmd = 'SELECT' and p.permissive = 'PERMISSIVE') <> 2 then
    raise exception 'T16 0448: the two SELECT policies of 0448 are missing';
  end if;
end
$$;
